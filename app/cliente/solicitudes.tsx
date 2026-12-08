import { useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import type { ArchivoImagen } from "../../src/api/admin";
import { mensajeDeError } from "../../src/api/auth";
import {
  crearSolicitud,
  listarMisSolicitudes,
  listarServiciosReferenciales,
  obtenerFotoDeSolicitud,
  obtenerFotoMiSolicitud,
  type ServicioReferencial,
  type Solicitud,
  type TipoSolicitud,
} from "../../src/api/portal";
import { useSesionCliente } from "../../src/auth/useSesionCliente";
import { BotonMarca, CampoMarca } from "../../src/components/Marca";
import { PantallaCliente } from "../../src/components/PantallaAdmin";
import { elegirImagen, type OrigenImagen } from "../../src/components/elegirImagen";
import { dineroONada, fechaCorta } from "../../src/components/formato";
import { AvisoPortal, TarjetaPortal, piezas } from "../../src/components/portal/PiezasPortal";
import { estilos } from "../../src/theme/estilos";
import { marca, radio, tema, tipo } from "../../src/theme/marca";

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
  const [solicitudes, setSolicitudes] = useState<Solicitud[] | null>(null);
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
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const [lista, catalogo] = await Promise.all([
        listarMisSolicitudes(),
        listarServiciosReferenciales().catch(() => [] as ServicioReferencial[]),
      ]);
      setSolicitudes(lista.results);
      setServicios(catalogo);
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    }
  }, []);

  const { error } = useSesionCliente(cargar);
  const aviso = errorCarga ?? error;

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
    setEnviando(true);
    setErrorEnvio(null);
    setExito(null);
    try {
      const nueva = await crearSolicitud({
        tipo: tipoSolicitud,
        descripcion: descripcion.trim(),
        fecha_preferida: fechaPreferida.trim() || undefined,
        servicio: servicio?.id ?? null,
        fotos,
      });
      setSolicitudes((actuales) => [nueva, ...(actuales ?? [])]);
      setDescripcion("");
      setFechaPreferida("");
      setServicio(null);
      setBuscarServicio("");
      setFotos([]);
      setExito(tipoSolicitud === "COTIZACION" ? "Enviamos tu diseño a recepción. Verás aquí la cotización cuando te respondan." : "Recibimos tu solicitud. El taller te responderá pronto.");
    } catch (e) {
      setErrorEnvio(mensajeDeError(e));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <PantallaCliente activa="solicitudes" titulo="Solicitudes" descripcion="Envía la imagen del diseño que deseas para que recepción lo cotice, o pide una cita.">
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
        <BotonMarca onPress={() => void enviar()} cargando={enviando} disabled={!descripcion.trim() || (tipoSolicitud === "COTIZACION" && fotos.length === 0)} accessibilityLabel={tipoSolicitud === "COTIZACION" ? "Enviar a cotizar" : "Enviar solicitud"}>{tipoSolicitud === "COTIZACION" ? "Enviar a cotizar" : "Enviar solicitud"}</BotonMarca>
      </TarjetaPortal>

      <TarjetaPortal titulo="Mis solicitudes" icono="calendario">
        {solicitudes === null && !aviso ? <Text style={estilos.texto}>Cargando…</Text> : null}
        {solicitudes?.length === 0 ? <Text style={estilos.texto}>Todavía no has enviado solicitudes.</Text> : null}
        {solicitudes?.map((s) => {
          const estado = ESTADO[s.estado] ?? { nombre: s.estado, fondo: marca.lila };
          return (
            <View key={s.id} style={vistas.solicitud}>
              <View style={vistas.linea}>
                <Text style={vistas.tipoNombre}>{NOMBRE_TIPO[s.tipo] ?? s.tipo}</Text>
                <View style={[vistas.estado, { backgroundColor: estado.fondo }]}><Text style={vistas.estadoTexto}>{estado.nombre}</Text></View>
              </View>
              <Text style={estilos.nota}>
                {`Enviada el ${fechaCorta(s.creada_en)}`}
                {s.fecha_preferida ? ` · fecha preferida ${fechaCorta(s.fecha_preferida)}` : ""}
              </Text>
              <Text style={estilos.texto}>{s.descripcion}</Text>
              {s.servicio_nombre ? <Text style={estilos.nota}>{`Servicio: ${s.servicio_nombre}`}</Text> : null}
              {s.monto_cotizado ? <AvisoPortal tono="exito">{`Cotización de recepción: ${dineroONada(s.monto_cotizado)}`}</AvisoPortal> : null}
              {s.respuesta ? <AvisoPortal tono={s.estado === "APROBADA" ? "exito" : "neutro"}>{`Respuesta de recepción: ${s.respuesta}`}</AvisoPortal> : null}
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
