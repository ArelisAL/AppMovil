import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";

import { mensajeDeError, type Usuario } from "../api/auth";
import {
  cancelarSolicitud,
  completarSolicitud,
  crearSolicitud,
  listarMisSolicitudes,
  type NuevaSolicitud,
  type Solicitud,
} from "../api/portal";
import { guardarLocal, leerLocal, type Borrador } from "./almacen";
import {
  aplicarCola,
  descartarLocal,
  encolar,
  esErrorDeRed,
  sincronizar,
  type ApiSolicitudes,
  type Operacion,
  type VistaSolicitud,
} from "./cola";

const api: ApiSolicitudes = { crear: crearSolicitud, cancelar: cancelarSolicitud, completar: completarSolicitud };
const REINTENTO_MS = 10000;

export type ResultadoEnvio = "enviada" | "guardada" | { error: string };

/**
 * «Mis solicitudes» con copia local: abre sin internet, avisa cuando no hay conexión,
 * guarda lo que el cliente hace sin red y lo sincroniza al volver (reintenta solo).
 * Primero se intenta en línea; solo si la petición no llega al servidor se guarda en la cola.
 */
export function useSolicitudes() {
  const [servidor, setServidor] = useState<Solicitud[] | null>(null);
  const [cola, setCola] = useState<Operacion[]>([]);
  const [borrador, setBorradorEstado] = useState<Borrador | null>(null);
  const [enLinea, setEnLinea] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const uid = useRef<number | null>(null);
  const colaRef = useRef<Operacion[]>([]);
  const servidorRef = useRef<Solicitud[] | null>(null);
  const borradorRef = useRef<Borrador | null>(null);
  const ocupado = useRef(false);

  const persistir = useCallback(async () => {
    if (uid.current === null) return;
    await guardarLocal(uid.current, { solicitudes: servidorRef.current ?? [], cola: colaRef.current, borrador: borradorRef.current });
  }, []);

  const fijarCola = useCallback(
    async (nueva: Operacion[]) => {
      colaRef.current = nueva;
      setCola(nueva);
      await persistir();
    },
    [persistir],
  );

  /** Sube lo pendiente y vuelve a leer la lista del servidor. */
  const refrescar = useCallback(async () => {
    if (ocupado.current || uid.current === null) return;
    ocupado.current = true;
    try {
      if (colaRef.current.length > 0) {
        const r = await sincronizar(colaRef.current, api, mensajeDeError);
        await fijarCola(r.pendientes);
        if (r.rechazadas.length > 0) setErrorCarga(`No se pudo enviar un cambio: ${r.rechazadas[0].motivo}`);
        if (r.enviadas > 0 && r.pendientes.length === 0) setAviso(`Conexión recuperada: se enviaron ${r.enviadas} cambio(s) que estaban guardados en tu teléfono.`);
        if (r.pendientes.length > 0) {
          setEnLinea(false);
          return;
        }
      }
      const pagina = await listarMisSolicitudes();
      servidorRef.current = pagina.results;
      setServidor(pagina.results);
      setEnLinea(true);
      setErrorCarga(null);
      await persistir();
    } catch (e) {
      if (esErrorDeRed(e)) setEnLinea(false);
      else setErrorCarga(mensajeDeError(e));
    } finally {
      ocupado.current = false;
    }
  }, [fijarCola, persistir]);

  /** Se llama al entrar a la pantalla: muestra lo guardado y luego consulta la nube. */
  const iniciar = useCallback(
    async (usuario: Usuario): Promise<Borrador | null> => {
      if (uid.current !== usuario.id) {
        uid.current = usuario.id;
        const local = await leerLocal(usuario.id);
        servidorRef.current = local.solicitudes.length > 0 || local.cola.length > 0 ? local.solicitudes : null;
        colaRef.current = local.cola;
        borradorRef.current = local.borrador;
        setServidor(servidorRef.current);
        setCola(local.cola);
        setBorradorEstado(local.borrador);
      }
      await refrescar();
      return borradorRef.current;
    },
    [refrescar],
  );

  // Reintento automático mientras no haya conexión o queden cambios por enviar.
  useEffect(() => {
    if (enLinea && cola.length === 0) return undefined;
    const reloj = setInterval(() => void refrescar(), REINTENTO_MS);
    const suscripcion = AppState.addEventListener("change", (e) => {
      if (e === "active") void refrescar();
    });
    return () => {
      clearInterval(reloj);
      suscripcion.remove();
    };
  }, [enLinea, cola.length, refrescar]);

  const setBorrador = useCallback(
    (b: Borrador | null) => {
      borradorRef.current = b;
      setBorradorEstado(b);
      void persistir();
    },
    [persistir],
  );

  const enviar = useCallback(
    async (datos: NuevaSolicitud): Promise<ResultadoEnvio> => {
      try {
        const nueva = await crearSolicitud(datos);
        servidorRef.current = [nueva, ...(servidorRef.current ?? [])];
        setServidor(servidorRef.current);
        setEnLinea(true);
        await persistir();
        return "enviada";
      } catch (e) {
        if (!esErrorDeRed(e)) return { error: mensajeDeError(e) };
        const idLocal = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        await fijarCola(encolar(colaRef.current, { tipo: "crear", idLocal, creadaEn: new Date().toISOString(), datos }));
        setEnLinea(false);
        return "guardada";
      }
    },
    [fijarCola, persistir],
  );

  /** Cancela: una solicitud creada sin red se descarta; una del servidor se elimina allá. */
  const cancelar = useCallback(
    async (s: VistaSolicitud): Promise<string | null> => {
      if (s.idLocal) {
        await fijarCola(descartarLocal(colaRef.current, s.idLocal));
        return null;
      }
      try {
        await cancelarSolicitud(s.id);
        servidorRef.current = (servidorRef.current ?? []).filter((x) => x.id !== s.id);
        setServidor(servidorRef.current);
        await persistir();
        return null;
      } catch (e) {
        if (!esErrorDeRed(e)) return mensajeDeError(e);
        await fijarCola(encolar(colaRef.current, { tipo: "cancelar", id: s.id }));
        setEnLinea(false);
        return null;
      }
    },
    [fijarCola, persistir],
  );

  const completar = useCallback(
    async (s: VistaSolicitud): Promise<string | null> => {
      try {
        const nueva = await completarSolicitud(s.id);
        servidorRef.current = (servidorRef.current ?? []).map((x) => (x.id === s.id ? nueva : x));
        setServidor(servidorRef.current);
        await persistir();
        return null;
      } catch (e) {
        if (!esErrorDeRed(e)) return mensajeDeError(e);
        await fijarCola(encolar(colaRef.current, { tipo: "completar", id: s.id }));
        setEnLinea(false);
        return null;
      }
    },
    [fijarCola, persistir],
  );

  const solicitudes = useMemo(() => (servidor === null && cola.length === 0 ? null : aplicarCola(servidor ?? [], cola)), [servidor, cola]);

  return {
    solicitudes,
    enLinea,
    pendientes: cola.length,
    errorCarga,
    aviso,
    borrador,
    setBorrador,
    iniciar,
    refrescar,
    enviar,
    cancelar,
    completar,
    cerrarAviso: () => setAviso(null),
  };
}
