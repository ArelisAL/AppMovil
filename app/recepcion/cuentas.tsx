import { useCallback, useState } from "react";
import { Text, View } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import {
  aprobarSolicitudCuenta,
  listarSolicitudesCuenta,
  rechazarSolicitudCuenta,
  type EstadoSolicitudCuenta,
  type SolicitudCuenta,
} from "../../src/api/portal";
import { useSesionPersonal } from "../../src/auth/useSesionPersonal";
import { BotonMarca, CampoMarca } from "../../src/components/Marca";
import { Avisos, FiltroEstados, Nota, Tarjeta, piezas } from "../../src/components/Mostrador";
import { PantallaMostrador } from "../../src/components/PantallaAdmin";
import { estilos } from "../../src/theme/estilos";

const ESTADOS: Record<string, EstadoSolicitudCuenta | undefined> = {
  Pendientes: "PENDIENTE",
  Aprobadas: "APROBADA",
  Rechazadas: "RECHAZADA",
  Todas: undefined,
};
const TEXTO_ESTADO: Record<EstadoSolicitudCuenta, string> = { PENDIENTE: "Pendiente", APROBADA: "Aprobada", RECHAZADA: "Rechazada" };

/**
 * Cuentas nuevas del portal (pedido de Arelis, 08/12/2026), igual que
 * «Cuentas nuevas» del Frontend: el cliente creó su cuenta y recepción la
 * aprueba o la rechaza. Al aprobar, la API la liga a la ficha con ese correo
 * o crea una ficha nueva.
 */
export default function CuentasNuevas() {
  const [filtro, setFiltro] = useState("Pendientes");
  const [cuentas, setCuentas] = useState<SolicitudCuenta[] | null>(null);
  const [pendientes, setPendientes] = useState(0);
  const [motivos, setMotivos] = useState<Record<number, string>>({});
  const [trabajando, setTrabajando] = useState<number | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const datos = await listarSolicitudesCuenta(ESTADOS[filtro]);
      setCuentas(datos.results);
      setPendientes(datos.pendientes);
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    }
  }, [filtro]);

  const { usuario, error } = useSesionPersonal(["recepcionista", "administradora"], cargar);

  const decidir = async (cuenta: SolicitudCuenta, aprobar: boolean) => {
    setTrabajando(cuenta.id);
    setErrorCarga(null);
    setExito(null);
    try {
      const nueva = aprobar ? await aprobarSolicitudCuenta(cuenta.id) : await rechazarSolicitudCuenta(cuenta.id, motivos[cuenta.id] ?? "");
      setCuentas((actuales) => (actuales ?? []).map((c) => (c.id === nueva.id ? nueva : c)));
      setPendientes((n) => Math.max(0, n - 1));
      setExito(aprobar ? `Aprobaste la cuenta de ${cuenta.nombre}. Ya puede entrar a su portal.` : `Rechazaste la cuenta de ${cuenta.nombre}.`);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    } finally {
      setTrabajando(null);
    }
  };

  return (
    <PantallaMostrador rol={usuario?.rol} recepcion="inicio" admin="resumen" titulo="Cuentas nuevas" descripcion="Clientes que crearon su cuenta. No entran a su portal hasta que apruebes su cuenta.">
      <Avisos error={errorCarga ?? error} exito={exito} />
      {pendientes > 0 ? <Nota>{pendientes === 1 ? "Tienes 1 cuenta esperando tu aprobación." : `Tienes ${pendientes} cuentas esperando tu aprobación.`}</Nota> : null}
      <FiltroEstados estados={Object.keys(ESTADOS)} activo={filtro} alCambiar={(e) => { setFiltro(e); setCuentas(null); }} />
      {cuentas === null && !errorCarga && !error ? <Text style={estilos.texto}>Cargando cuentas…</Text> : null}
      {cuentas?.length === 0 ? <Text style={estilos.texto}>No hay cuentas en esta lista.</Text> : null}
      {cuentas?.map((cuenta) => (
        <Tarjeta key={cuenta.id} icono="persona" titulo={cuenta.nombre} meta={TEXTO_ESTADO[cuenta.estado]}>
          <Text style={estilos.texto}>{cuenta.correo}</Text>
          <Text style={estilos.nota}>{cuenta.metodo === "GOOGLE" ? "Se registró con Google (correo verificado por Google)" : "Se registró con correo y contraseña"}</Text>
          <Text style={estilos.texto}>
            {cuenta.ficha_existente
              ? `Ficha del taller con este correo: ${cuenta.ficha_existente.nombre}. Al aprobar, verá los pedidos de esa ficha.`
              : "No hay ficha con este correo: al aprobar se crea una ficha nueva."}
          </Text>
          {cuenta.estado === "PENDIENTE" ? (
            <View style={piezas.flex}>
              <CampoMarca etiqueta="Motivo si la rechazas (opcional)" icono="aguja" placeholder="Escribe el motivo" value={motivos[cuenta.id] ?? ""} onChangeText={(t) => setMotivos((m) => ({ ...m, [cuenta.id]: t }))} accessibilityLabel={`Motivo para rechazar a ${cuenta.nombre}`} maxLength={300} />
              <BotonMarca onPress={() => void decidir(cuenta, true)} cargando={trabajando === cuenta.id} accessibilityLabel={`Aprobar cuenta de ${cuenta.nombre}`}>Aprobar cuenta</BotonMarca>
              <BotonMarca secundario disabled={trabajando === cuenta.id} onPress={() => void decidir(cuenta, false)} accessibilityLabel={`Rechazar cuenta de ${cuenta.nombre}`}>Rechazar</BotonMarca>
            </View>
          ) : (
            <Text style={estilos.nota}>
              {TEXTO_ESTADO[cuenta.estado]}
              {cuenta.revisada_por_nombre ? ` por ${cuenta.revisada_por_nombre}` : ""}
              {cuenta.motivo ? ` · Motivo: ${cuenta.motivo}` : ""}
            </Text>
          )}
        </Tarjeta>
      ))}
    </PantallaMostrador>
  );
}
