import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../../src/api/auth";
import { avanzarEstado, obtenerPedido, type PedidoMostrador } from "../../../src/api/mostrador";
import { guardarNotaInterna, listarHistorial, type HistorialMovil } from "../../../src/api/pedidos";
import { useSesionPersonal } from "../../../src/auth/useSesionPersonal";
import { FotosTrabajo, useFotosPedido } from "../../../src/components/FotosTrabajo";
import { BotonMarca, CampoMarca, EstadoPedido, IconoCostura } from "../../../src/components/Marca";
import { Avisos, Tarjeta, Volver, piezas } from "../../../src/components/Mostrador";
import { PantallaMostrador } from "../../../src/components/PantallaAdmin";
import { fechaCorta } from "../../../src/components/formato";
import { AbonosPedido } from "../../../src/components/mostrador/AbonosPedido";
import { ConsumosTela } from "../../../src/components/mostrador/ConsumosTela";
import { EditarPedido } from "../../../src/components/mostrador/EditarPedido";
import { PrendasTotal } from "../../../src/components/mostrador/PrendasTotal";
import { estilos } from "../../../src/theme/estilos";
import { marca, radio, tema, tipo } from "../../../src/theme/marca";

const SIGUIENTE: Record<string, string> = { PENDIENTE: "En proceso", EN_PROCESO: "Terminado", TERMINADO: "Entregado" };

/**
 * Detalle del pedido para recepción y administradora: todo lo que ofrece el
 * detalle de Frontend (editar, asignar, eliminar, prendas y total, consumos,
 * abonos, nota, historial, fotos y medidas). Las reglas las decide la API.
 */
export default function DetallePedidoMostrador() {
  const { codigo } = useLocalSearchParams<{ codigo: string }>();
  const [pedido, setPedido] = useState<PedidoMostrador | null>(null);
  const [historial, setHistorial] = useState<HistorialMovil[]>([]);
  const [nota, setNota] = useState("");
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [version, setVersion] = useState(0);
  const fotos = useFotosPedido(pedido?.codigo);

  const refrescar = useCallback(async () => {
    if (!codigo) return;
    const [datos, cambios] = await Promise.all([obtenerPedido(String(codigo)), listarHistorial(String(codigo))]);
    setPedido(datos);
    setNota(datos.nota_interna ?? "");
    setHistorial(cambios);
  }, [codigo]);

  const cargar = useCallback(async () => {
    try {
      await refrescar();
      setErrorCarga(null);
    } catch (e) {
      const estado = (e as { response?: { status?: number } })?.response?.status;
      setErrorCarga(estado === 404 ? "El pedido no existe o fue eliminado." : mensajeDeError(e));
    }
  }, [refrescar]);

  const { usuario, error } = useSesionPersonal(["recepcionista", "administradora"], cargar);
  const esAdmin = usuario?.rol === "administradora";
  const esRecepcion = usuario?.rol === "recepcionista";

  async function ejecutar(accion: () => Promise<void>, mensaje: string) {
    setEnviando(true);
    setErrorCarga(null);
    setExito(null);
    try {
      await accion();
      await refrescar();
      setVersion((v) => v + 1);
      setExito(mensaje);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    } finally {
      setEnviando(false);
    }
  }

  // C2: recepción solo marca «Entregado»; la administradora conserva todo el flujo.
  const puedeAvanzar = pedido !== null && pedido.estado !== "ENTREGADO" && (esAdmin || (esRecepcion && pedido.estado === "TERMINADO"));
  const confirmarAvance = () => {
    if (!pedido) return;
    const siguiente = SIGUIENTE[pedido.estado];
    const extra = pedido.estado === "PENDIENTE"
      ? " Se descontará la tela del inventario; si no alcanza, el cambio se rechaza completo."
      : pedido.estado === "TERMINADO" ? " Se guarda la fecha real de entrega. No se puede deshacer." : "";
    Alert.alert(siguiente === "Entregado" ? "Registrar entrega" : "Avanzar pedido", `¿Confirmas pasar ${pedido.codigo} a «${siguiente}»?${extra}`, [
      { text: "Cancelar", style: "cancel" },
      { text: "Confirmar", onPress: () => void ejecutar(() => avanzarEstado(pedido.codigo), `Estado actualizado: ${siguiente}.`) },
    ]);
  };

  return (
    <PantallaMostrador rol={usuario?.rol} recepcion="pedidos" admin="pedidos">
      <Volver texto="Pedidos" ruta="/recepcion/pedidos" />
      <Avisos error={errorCarga ?? error} exito={exito} />
      {!pedido && !errorCarga && !error ? <Text style={estilos.texto}>Cargando pedido…</Text> : null}
      {pedido ? (
        <>
          <View style={[estilos.tarjetaBlanca, piezas.tarjeta]}>
            <View style={piezas.linea}>
              <Text style={vistas.codigo}>PEDIDO {pedido.codigo}</Text>
              <EstadoPedido estado={pedido.estado} />
            </View>
            <Text style={estilos.titulo}>{pedido.prenda_nombre}</Text>
            <Dato icono="persona" texto={`${pedido.cliente_nombre}${pedido.cliente_genero ? ` · ${pedido.cliente_genero}` : ""}`} />
            <Dato icono="prenda" texto={pedido.categoria_nombre ?? pedido.categoria_codigo} />
            <Dato icono="calendario" texto={`Entrega ${fechaCorta(pedido.fecha_entrega)}`} />
            <Dato icono="tijeras" texto={pedido.costurera_nombre ? `Costurera ${pedido.costurera_nombre}` : "Sin costurera asignada"} />
            {pedido.descripcion ? <Text style={estilos.texto}>{pedido.descripcion}</Text> : null}
            {puedeAvanzar ? (
              <>
                <BotonMarca onPress={confirmarAvance} cargando={enviando} disabled={pedido.estado === "TERMINADO" && !pedido.total_cerrado_en} accessibilityLabel={`Pasar a ${SIGUIENTE[pedido.estado]}`}>
                  {pedido.estado === "TERMINADO" ? "Registrar entrega" : `Pasar a «${SIGUIENTE[pedido.estado]}»`}
                </BotonMarca>
                {pedido.estado === "TERMINADO" && !pedido.total_cerrado_en ? <Text style={estilos.nota}>Para entregar, primero se cierra el total y se cobra el saldo.</Text> : null}
              </>
            ) : null}
            {esRecepcion && (pedido.estado === "PENDIENTE" || pedido.estado === "EN_PROCESO") ? <Text style={estilos.nota}>La costurera asignada (o la administradora) inicia y termina el trabajo.</Text> : null}
          </View>

          <PrendasTotal pedido={pedido} puedeCerrar={esRecepcion} alCerrar={(actualizado) => { setPedido(actualizado); setVersion((v) => v + 1); setExito("Total cerrado. Ya puedes registrar abonos."); }} />
          <AbonosPedido pedido={pedido} puedeAnular={esAdmin} version={version} />
          <ConsumosTela key={`consumos-${pedido.estado}`} pedido={pedido} puedeRegistrar />
          <EditarPedido
            key={[pedido.estado, pedido.fecha_entrega, pedido.descripcion, pedido.cliente, pedido.prenda, pedido.costurera].join("|")}
            pedido={pedido}
            alActualizar={async (mensaje) => { await refrescar(); setExito(mensaje); }}
            alEliminar={() => router.replace("/recepcion/pedidos")}
          />

          <Tarjeta icono="editar" titulo="Nota interna">
            <Text style={estilos.nota}>Visible para el personal del taller.</Text>
            <CampoMarca accessibilityLabel="Nota interna" multiline maxLength={5000} value={nota} onChangeText={setNota} placeholder="Escribe una nota para el taller" style={{ minHeight: 80, textAlignVertical: "top" }} />
            <BotonMarca secundario onPress={() => void ejecutar(async () => { await guardarNotaInterna(pedido.codigo, nota); }, "Nota interna guardada.")} disabled={enviando || nota === (pedido.nota_interna ?? "")} accessibilityLabel="Guardar nota">Guardar nota</BotonMarca>
          </Tarjeta>

          {pedido.estado !== "PENDIENTE" ? <FotosTrabajo estado={pedido.estado} usuarioId={usuario?.id ?? null} datos={fotos} soloLectura /> : null}

          <Tarjeta icono="aguja" titulo="Medidas más recientes">
            {pedido.medidas_ultima_toma ? (
              <>
                <Text style={estilos.nota}>{pedido.medidas_ultima_toma.categoria} · {fechaCorta(pedido.medidas_ultima_toma.fecha)}</Text>
                <View style={vistas.medidas}>
                  {Object.entries(pedido.medidas_ultima_toma.valores_cm).map(([c, v]) => (
                    <View key={c} style={vistas.medida}><Text style={vistas.medidaNombre}>{c.replace(/_/g, " ")}</Text><Text style={vistas.medidaValor}>{v} cm</Text></View>
                  ))}
                </View>
              </>
            ) : <Text style={estilos.texto}>No hay medidas registradas. Las toma la costurera asignada.</Text>}
          </Tarjeta>

          <Tarjeta icono="calendario" titulo="Historial de estados">
            {historial.length === 0 ? <Text style={estilos.texto}>Aún no hay cambios de estado.</Text> : null}
            {historial.map((h) => (
              <View key={h.id}>
                <Text style={vistas.historial}>{h.estado_anterior.replace(/_/g, " ")} → {h.estado_nuevo.replace(/_/g, " ")}</Text>
                <Text style={estilos.nota}>{new Date(h.fecha_hora).toLocaleString("es-EC")} · {h.usuario_nombre}</Text>
              </View>
            ))}
          </Tarjeta>
        </>
      ) : null}
    </PantallaMostrador>
  );
}

function Dato({ icono, texto }: { icono: "persona" | "prenda" | "calendario" | "tijeras"; texto: string }) {
  return (
    <View style={piezas.fila}>
      <IconoCostura nombre={icono} size={16} />
      <Text style={piezas.detalle}>{texto}</Text>
    </View>
  );
}

const vistas = StyleSheet.create({
  codigo: { ...tipo.mini, color: tema.encabezado },
  medidas: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  medida: { width: "48%", flexGrow: 1, padding: 9, borderRadius: radio.campo, backgroundColor: marca.blancoLavanda },
  medidaNombre: { fontSize: 11, lineHeight: 16, color: tema.texto },
  medidaValor: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: tema.titulo },
  historial: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: tema.texto },
});
