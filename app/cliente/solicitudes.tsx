import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";

import type { ArchivoImagen } from "../../src/api/admin";
import {
  listarServiciosReferenciales,
  obtenerFotoDeSolicitud,
  obtenerFotoMiSolicitud,
  type ServicioReferencial,
  type TipoSolicitud,
} from "../../src/api/portal";
import type { Usuario } from "../../src/api/auth";
import { useSesionCliente } from "../../src/auth/useSesionCliente";
import { BotonMarca, CampoMarca } from "../../src/components/Marca";
import { PantallaCliente } from "../../src/components/PantallaAdmin";
import { elegirImagen, type OrigenImagen } from "../../src/components/elegirImagen";
import { dineroONada, fechaCorta } from "../../src/components/formato";
import { AvisoPortal, TarjetaPortal, piezas } from "../../src/components/portal/PiezasPortal";
import { estilos } from "../../src/theme/estilos";
import { marca, radio, tema, tipo } from "../../src/theme/marca";
import { type VistaSolicitud } from "../../src/offline/cola";
import { useSolicitudes } from "../../src/offline/useSolicitudes";

const TIPOS: { valor: TipoSolicitud; nombre: string; detalle: string }[] = [
  { valor: "COTIZACION", nombre: "Cotizar un diseño", detalle: "Envía la imagen del diseño que deseas y recepción te cotiza" },
  { valor: "CITA", nombre: "Una cita", detalle: "Para tomar medidas, probarte o consultar" },
  { valor: "NUEVO_PEDIDO", nombre: "Un pedido nuevo", detalle: "Cuéntanos qué prenda quieres" },
];

const NOMBRE_TIPO: Record<string, string> = { CITA: "Cita", NUEVO_PEDIDO: "Pedido nuevo", COTIZACION: "Cotización de diseño" };

/** Máximo de imágenes por solicitud; la API vuelve a validar cantidad, tipo y tamaño. */
const MAX_FOTOS = 5;

const ESTADO: Record<string, { nombre: string; fondo: string }> = {
  PENDIENTE: { nombre: "En revisión", fondo: marca.amarilloSuave },
  APROBADA: { nombre: "Aprobada", fondo: marca.verdeMenta },
  RECHAZADA: { nombre: "No aprobada", fondo: marca.lila },
  COMPLETADA: { nombre: "Completa", fondo: marca.celestePastel },
};

/** Una imagen guardada de la solicitud; se pide a la API al tocar «Ver». */
function FotoSolicitud({ id, fotoId, numero }: { id: number; fotoId?: number; numero?: number }) {
  const [src, setSrc] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [fallo, setFallo] = useState(false);
  if (src) return <Image source={{ uri: src }} style={vistas.foto} accessible accessibilityLabel={`Imagen ${numero ?? 1} de tu solicitud`} />;
  if (fallo) return <Text style={estilos.nota}>Foto no disponible</Text>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Ver imagen ${numero ?? 1}`}
      hitSlop={8}
      disabled={cargando}
      onPress={() => {
        setCargando(true);
        (fotoId === undefined ? obtenerFotoMiSolicitud(id) : obtenerFotoDeSolicitud(id, fotoId))
          .then((datos) => setSrc(datos.imagen))
          .catch(() => setFallo(true))
          .finally(() => setCargando(false));
      }}
    >
      <Text style={piezas.enlace}>{cargando ? "Cargando imagen…" : `Ver imagen ${numero ?? 1}`}</Text>
    </Pressable>
  );
}

/**
 * Portal del cliente · Solicitar cotización de un diseño (con sus imágenes), una cita
 * o un pedido nuevo, y ver la respuesta de recepción.
 */
export default function SolicitudesCliente() {
  const { tipo: tipoInicial } = useLocalSearchParams<{ tipo?: string }>();
  const lista = useSolicitudes();
  const { solicitudes, enLinea, pendientes, borrador, setBorrador, iniciar } = lista;
  const [tipoSolicitud, setTipoSolicitud] = useState<TipoSolicitud>(
    tipoInicial === "CITA" || tipoInicial === "NUEVO_PEDIDO" ? tipoInicial : "COTIZACION",
  );
  const [descripcion, setDescripcion] = useState("");
  const [fechaPreferida, setFechaPreferida] = useState("");
  const [servicios, setServicios] = useState<ServicioReferencial[]>([]);
  const [servicio, setServicio] = useState<ServicioReferencial | null>(null);
  const [buscarServicio, setBuscarServicio] = useState("");
  const [fotos, setFotos] = useState<ArchivoImagen[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  const restaurado = useRef(false);
  const cargar = useCallback(
    async (usuario: Usuario) => {
      const [guardado, catalogo] = await Promise.all([
        iniciar(usuario),
        listarServiciosReferenciales().catch(() => [] as ServicioReferencial[]),
      ]);
      if (!restaurado.current) {
        restaurado.current = true;
        if (guardado) {
          if (guardado.tipo === "CITA" || guardado.tipo === "NUEVO_PEDIDO" || guardado.tipo === "COTIZACION") setTipoSolicitud(guardado.tipo);
          setDescripcion(guardado.descripcion);
          setFechaPreferida(guardado.fechaPreferida);
        }
      }
      setServicios((actuales) => (catalogo.length > 0 ? catalogo : actuales));
    },
    [iniciar],
  );

  const { error } = useSesionCliente(cargar);
  const aviso = errorAccion ?? lista.errorCarga ?? error;

  // Conserva el borrador: se restaura al abrir (ver «cargar») y se guarda mientras se escribe.
  useEffect(() => {
    if (!restaurado.current) return;
    if (!descripcion && !fechaPreferida) {
      if (borrador) setBorrador(null);
      return;
    }
    if (borrador?.descripcion === descripcion && borrador?.fechaPreferida === fechaPreferida && borrador?.tipo === tipoSolicitud) return;
    setBorrador({ tipo: tipoSolicitud, descripcion, fechaPreferida });
  }, [descripcion, fechaPreferida, tipoSolicitud, borrador, setBorrador]);

  // Solo filtra para mostrar sugerencias; la API valida que el servicio esté activo.
  const sugerencias = useMemo(() => {
    const termino = buscarServicio.trim().toLowerCase();
    if (!termino) return [];
    return servicios.filter((x) => x.nombre.toLowerCase().includes(termino)).slice(0, 5);
  }, [servicios, buscarServicio]);

  const tomarFoto = async (origen: OrigenImagen) => {
    setErrorEnvio(null);
    try {
      const archivo = await elegirImagen(origen, `diseno-${fotos.length + 1}`);
      if (archivo) setFotos((actuales) => [...actuales, archivo].slice(0, MAX_FOTOS));
    } catch (e) {
      setErrorEnvio(e instanceof Error ? e.message : "No se pudo abrir la foto.");
    }
  };

  const enviar = async () => {
    setErrorEnvio(null);
    setExito(null);
    // Validación de ayuda; la decisión final es de la API.
    if (!descripcion.trim()) {
      setErrorEnvio("Escribe qué necesitas antes de enviar la solicitud.");
      return;
    }
    setEnviando(true);
    try {
      const resultado = await lista.enviar({
        tipo: tipoSolicitud,
        descripcion: descripcion.trim(),
        fecha_preferida: fechaPreferida.trim() || undefined,
        servicio: servicio?.id ?? null,
        fotos,
      });
      if (typeof resultado === "object") {
        setErrorEnvio(resultado.error);
        return;
      }
      setDescripcion("");
      setFechaPreferida("");
      setServicio(null);
      setBuscarServicio("");
      setFotos([]);
      setBorrador(null);
      if (resultado === "guardada") {
        setExito("Sin conexión: guardamos tu solicitud en el teléfono y la enviaremos sola cuando vuelva internet.");
      } else {
        setExito(tipoSolicitud === "COTIZACION" ? "Enviamos tu diseño a recepción. Verás aquí la cotización cuando te respondan." : "Recibimos tu solicitud. El taller te responderá pronto.");
      }
    } finally {
      setEnviando(false);
    }
  };

  const accion = async (s: VistaSolicitud, cual: "cancelar" | "completar") => {
    setErrorAccion(null);
    const mensaje = await (cual === "cancelar" ? lista.cancelar(s) : lista.completar(s));
    if (mensaje) setErrorAccion(mensaje);
  };

  const confirmar = (s: VistaSolicitud, cual: "cancelar" | "completar") =>
    Alert.alert(
      cual === "cancelar" ? "¿Cancelar esta solicitud?" : "¿Marcar como completa?",
      cual === "cancelar" ? "Se eliminará y recepción ya no la verá." : "Confirmas que el taller ya te atendió esta solicitud.",
      [
        { text: "Volver", style: "cancel" },
        { text: cual === "cancelar" ? "Sí, cancelar" : "Sí, completa", style: cual === "cancelar" ? "destructive" : "default", onPress: () => void accion(s, cual) },
      ],
    );

  return (
    <PantallaCliente activa="solicitudes" titulo="Solicitudes" descripcion="Envía la imagen del diseño que deseas para que recepción lo cotice, o pide una cita.">
      {!enLinea ? <AvisoPortal tono="neutro">Sin conexión a internet. Puedes seguir viendo y guardando solicitudes: se enviarán solas cuando vuelva la conexión.</AvisoPortal> : null}
      {pendientes > 0 ? <AvisoPortal tono="neutro">{`${pendientes} cambio(s) guardado(s) en tu teléfono esperando para enviarse.`}</AvisoPortal> : null}
      {lista.aviso ? <AvisoPortal tono="exito">{lista.aviso}</AvisoPortal> : null}
      {aviso ? <Text accessibilityRole="alert" style={estilos.error}>{aviso}</Text> : null}

      <TarjetaPortal titulo="Nueva solicitud" icono="mas">
        <Text style={estilos.etiqueta}>¿Qué necesitas?</Text>
        <View accessibilityRole="radiogroup" style={vistas.tipos}>
          {TIPOS.map((opcion) => {
            const activo = opcion.valor === tipoSolicitud;
            return (
              <Pressable key={opcion.valor} accessibilityRole="radio" accessibilityLabel={opcion.nombre} accessibilityState={{ checked: activo }} onPress={() => setTipoSolicitud(opcion.valor)} style={[vistas.tipo, activo && vistas.tipoActivo]}>
                <Text style={[vistas.tipoNombre, activo && { color: tema.titulo }]}>{opcion.nombre}</Text>
                <Text style={estilos.nota}>{opcion.detalle}</Text>
              </Pressable>
            );
          })}
        </View>
        <CampoMarca etiqueta="Cuéntanos qué necesitas" placeholder={tipoSolicitud === "COTIZACION" ? "Ej.: este vestido en color azul, talla M, para marzo" : "Ej.: quiero un vestido para una boda en marzo"} multiline maxLength={1000} value={descripcion} onChangeText={setDescripcion} accessibilityLabel="Cuéntanos qué necesitas" />
        {tipoSolicitud !== "CITA" && servicios.length > 0 ? (
          <View style={vistas.servicio}>
            {servicio ? (
              <View style={vistas.linea}>
                <Text style={[estilos.texto, vistas.flex]}>{`Servicio: ${servicio.nombre}`}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Quitar servicio" hitSlop={8} onPress={() => setServicio(null)}>
                  <Text style={piezas.enlace}>Quitar</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <CampoMarca etiqueta="Servicio de referencia (opcional)" icono="buscar" placeholder="Ej.: vestido, basta…" value={buscarServicio} onChangeText={setBuscarServicio} accessibilityLabel="Buscar servicio de referencia" />
                {sugerencias.map((x) => (
                  <Pressable key={x.id} accessibilityRole="button" accessibilityLabel={`Elegir ${x.nombre}`} onPress={() => { setServicio(x); setBuscarServicio(""); }} style={vistas.sugerencia}>
                    <Text style={estilos.texto}>{x.nombre}</Text>
                    <Text style={estilos.nota}>{x.categoria}</Text>
                  </Pressable>
                ))}
              </>
            )}
          </View>
        ) : null}
        <CampoMarca etiqueta="Fecha preferida (opcional)" icono="calendario" placeholder="AAAA-MM-DD" ayuda="Por ejemplo 2026-12-20." keyboardType="numbers-and-punctuation" maxLength={10} value={fechaPreferida} onChangeText={setFechaPreferida} accessibilityLabel="Fecha preferida" />
        <Text style={estilos.etiqueta}>{tipoSolicitud === "COTIZACION" ? "Imágenes del diseño" : "Fotos de referencia (opcional)"}</Text>
        {fotos.length > 0 ? (
          <View style={vistas.galeria}>
            {fotos.map((f, indice) => (
              <View key={`${f.uri}-${indice}`} style={vistas.vista}>
                <Image source={{ uri: f.uri }} style={vistas.miniatura} accessible accessibilityLabel={`Imagen ${indice + 1} elegida`} />
                <Pressable accessibilityRole="button" accessibilityLabel={`Quitar imagen ${indice + 1}`} hitSlop={8} onPress={() => setFotos((actuales) => actuales.filter((_, i) => i !== indice))}>
                  <Text style={piezas.enlace}>Quitar</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
        {fotos.length < MAX_FOTOS ? (
          <View style={vistas.botonesFoto}>
            <BotonMarca secundario style={vistas.flex} onPress={() => void tomarFoto("camara")} accessibilityLabel="Tomar foto">Tomar foto</BotonMarca>
            <BotonMarca secundario style={vistas.flex} onPress={() => void tomarFoto("galeria")} accessibilityLabel="Elegir de la galería">Galería</BotonMarca>
          </View>
        ) : null}
        <Text style={estilos.nota}>{`Hasta ${MAX_FOTOS} imágenes JPG, PNG o WebP de hasta 2 MB cada una.`}</Text>
        {errorEnvio ? <Text accessibilityRole="alert" style={estilos.error}>{errorEnvio}</Text> : null}
        {exito ? <AvisoPortal tono="exito">{exito}</AvisoPortal> : null}
        <BotonMarca onPress={() => void enviar()} cargando={enviando} disabled={tipoSolicitud === "COTIZACION" && fotos.length === 0} accessibilityLabel={tipoSolicitud === "COTIZACION" ? "Enviar a cotizar" : "Enviar solicitud"}>{tipoSolicitud === "COTIZACION" ? "Enviar a cotizar" : "Enviar solicitud"}</BotonMarca>
      </TarjetaPortal>

      <TarjetaPortal titulo="Mis solicitudes" icono="calendario">
        {solicitudes === null && !aviso ? <Text style={estilos.texto}>Cargando…</Text> : null}
        {solicitudes?.length === 0 ? <Text style={estilos.texto}>Todavía no has enviado solicitudes.</Text> : null}
        {solicitudes?.map((s) => {
          const estado = ESTADO[s.estado] ?? { nombre: s.estado, fondo: marca.lila };
          return (
            <View key={s.idLocal ?? s.id} style={vistas.solicitud}>
              <View style={vistas.linea}>
                <Text style={vistas.tipoNombre}>{NOMBRE_TIPO[s.tipo] ?? s.tipo}</Text>
                <View style={[vistas.estado, { backgroundColor: estado.fondo }]}><Text style={vistas.estadoTexto}>{estado.nombre}</Text></View>
              </View>
              <Text style={estilos.nota}>
                {`Enviada el ${fechaCorta(s.creada_en)}`}
                {s.fecha_preferida ? ` · fecha preferida ${fechaCorta(s.fecha_preferida)}` : ""}
              </Text>
              {s.sinSincronizar ? <AvisoPortal tono="neutro">Guardada en tu teléfono · aún sin enviar</AvisoPortal> : null}
              <Text style={estilos.texto}>{s.descripcion}</Text>
              {s.servicio_nombre ? <Text style={estilos.nota}>{`Servicio: ${s.servicio_nombre}`}</Text> : null}
              {s.monto_cotizado ? <AvisoPortal tono="exito">{`Cotización de recepción: ${dineroONada(s.monto_cotizado)}`}</AvisoPortal> : null}
              {s.respuesta ? <AvisoPortal tono={s.estado === "APROBADA" ? "exito" : "neutro"}>{`Respuesta de recepción: ${s.respuesta}`}</AvisoPortal> : null}
              {s.estado === "PENDIENTE" ? (
                <BotonMarca secundario onPress={() => confirmar(s, "cancelar")} accessibilityLabel="Cancelar solicitud">Cancelar solicitud</BotonMarca>
              ) : null}
              {s.estado === "APROBADA" && !s.sinSincronizar ? (
                <BotonMarca secundario onPress={() => confirmar(s, "completar")} accessibilityLabel="Marcar como completa">Marcar como completa</BotonMarca>
              ) : null}
              {s.fotos && s.fotos.length > 0
                ? s.fotos.map((f, indice) => <FotoSolicitud key={f.id} id={s.id} fotoId={f.id} numero={indice + 1} />)
                : s.tiene_foto ? <FotoSolicitud id={s.id} /> : null}
            </View>
          );
        })}
      </TarjetaPortal>
    </PantallaCliente>
  );
}

const vistas = StyleSheet.create({
  tipos: { gap: 8 },
  tipo: { gap: 2, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: marca.lila, backgroundColor: marca.blanco },
  tipoActivo: { borderWidth: 2, borderColor: marca.moradoOscuro, backgroundColor: marca.blancoLavanda },
  tipoNombre: { ...tipo.etiqueta, color: tema.texto },
  vista: { gap: 6 },
  foto: { width: 160, height: 120, borderRadius: radio.campo },
  servicio: { gap: 6 },
  sugerencia: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: radio.campo, borderWidth: 1, borderColor: marca.lila, backgroundColor: marca.blanco },
  galeria: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  miniatura: { width: 96, height: 96, borderRadius: radio.campo },
  botonesFoto: { flexDirection: "row", gap: 8 },
  flex: { flex: 1 },
  solicitud: { gap: 6, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: marca.blancoLavanda },
  linea: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  estado: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radio.pastilla },
  estadoTexto: { fontSize: 11, lineHeight: 14, fontWeight: "700", color: tema.texto },
});
