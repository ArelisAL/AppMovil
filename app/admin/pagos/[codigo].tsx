import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../../src/api/auth";
import { listarPagosPedido, obtenerPedidoTaller, type Pago, type PedidoTaller } from "../../../src/api/admin";
import { useSesionAdmin } from "../../../src/auth/useSesionAdmin";
import { BotonMarca, EstadoPedido, IconoCostura } from "../../../src/components/Marca";
import { PantallaAdmin } from "../../../src/components/PantallaAdmin";
import { dinero, fechaCorta } from "../../../src/components/formato";
import { estilos } from "../../../src/theme/estilos";
import { espacio, marca, radio, sombraTarjeta, tema, tipo } from "../../../src/theme/marca";

/** 13 · Historial de abonos de un pedido (registrar o anular se hace en el detalle del pedido). */
export default function HistorialAbonos() {
  const { codigo } = useLocalSearchParams<{ codigo: string }>();
  const [pedido, setPedido] = useState<PedidoTaller | null>(null);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [saldo, setSaldo] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!codigo) return;
    try {
      const [datos, abonos] = await Promise.all([obtenerPedidoTaller(codigo), listarPagosPedido(codigo)]);
      setPedido(datos);
      setPagos(abonos.results);
      setSaldo(abonos.saldo);
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  }, [codigo]);

  const { error } = useSesionAdmin(cargar);
  const aviso = errorCarga ?? error;
  const totalDefinido = pedido !== null && Number(pedido.total) > 0;

  return (
    <PantallaAdmin activa="pagos">
      <Pressable accessibilityRole="button" accessibilityLabel="Volver a Pagos y saldos" onPress={() => (router.canGoBack() ? router.back() : router.replace("/admin/pagos"))} hitSlop={8} style={vistas.volver}>
        <IconoCostura nombre="flecha" size={18} />
        <Text style={vistas.volverTexto}>Pagos y saldos</Text>
      </Pressable>

      {aviso ? <Text accessibilityRole="alert" style={estilos.error}>{aviso}</Text> : null}
      {cargando ? <Text style={estilos.texto}>Cargando abonos…</Text> : null}

      {pedido ? (
        <View style={vistas.tarjeta}>
          <View style={vistas.linea}>
            <Text style={vistas.codigo}>PEDIDO {pedido.codigo}</Text>
            <EstadoPedido estado={pedido.estado} />
          </View>
          <View style={vistas.titulo}>
            <IconoCostura nombre="pagos" size={20} />
            <Text style={vistas.tituloTexto}>Historial de abonos</Text>
          </View>
          <Text style={estilos.texto}>{pedido.cliente_nombre} · {pedido.prenda_nombre}</Text>

          {totalDefinido && saldo !== null ? (
            <View style={vistas.resumen}>
              <View style={[vistas.cifra, { backgroundColor: marca.blancoLavanda }]}>
                <Text style={vistas.cifraEtiqueta}>TOTAL</Text>
                <Text style={vistas.cifraValor}>{dinero(pedido.total)}</Text>
              </View>
              <View style={[vistas.cifra, { backgroundColor: marca.verdeMenta }]}>
                <Text style={vistas.cifraEtiqueta}>PAGADO</Text>
                <Text style={vistas.cifraValor}>{dinero(Number(pedido.total) - Number(saldo))}</Text>
              </View>
              <View style={[vistas.cifra, { backgroundColor: marca.amarilloSuave }]}>
                <Text style={vistas.cifraEtiqueta}>SALDO</Text>
                <Text style={vistas.cifraValor}>{dinero(saldo)}</Text>
              </View>
            </View>
          ) : (
            <Text style={estilos.nota}>El total del pedido aún no está definido.</Text>
          )}

          {pagos.length === 0 && !cargando ? <Text style={estilos.texto}>Este pedido aún no tiene abonos.</Text> : null}
          <View>
            {pagos.map((p, i) => (
              <View key={p.id} style={[vistas.abono, i === pagos.length - 1 && vistas.abonoUltimo]}>
                <View style={vistas.abonoTexto}>
                  <Text style={[vistas.monto, p.anulado && vistas.montoAnulado]}>{dinero(p.monto)}</Text>
                  <Text style={estilos.nota}>{fechaCorta(p.fecha)} · {p.registrado_por_nombre}</Text>
                </View>
                <View style={[estilos.estado, p.anulado ? vistas.anulado : { backgroundColor: marca.verdeMenta }]}>
                  <Text style={[estilos.estadoTexto, p.anulado && vistas.anuladoTexto]}>{p.anulado ? "ANULADO" : "VIGENTE"}</Text>
                </View>
              </View>
            ))}
          </View>

          <View style={vistas.nota}>
            <IconoCostura nombre="carrete" size={16} />
            <Text style={[estilos.nota, vistas.flex]}>Los abonos anulados quedan en el historial; nunca se borran.</Text>
          </View>
          <BotonMarca secundario onPress={() => router.push({ pathname: "/recepcion/pedido/[codigo]", params: { codigo: pedido.codigo } })} accessibilityLabel="Registrar o anular abonos">Registrar o anular abonos</BotonMarca>
        </View>
      ) : null}
    </PantallaAdmin>
  );
}

const vistas = StyleSheet.create({
  volver: { minHeight: 32, flexDirection: "row", alignItems: "center", gap: 6 },
  volverTexto: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: tema.titulo },
  tarjeta: { width: "100%", gap: 12, padding: espacio.tarjeta, borderRadius: radio.tarjeta, borderWidth: 1, borderColor: marca.lila, backgroundColor: marca.blanco, ...sombraTarjeta },
  linea: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  codigo: { ...tipo.mini, color: tema.encabezado },
  titulo: { flexDirection: "row", alignItems: "center", gap: 8 },
  tituloTexto: { ...tipo.subtitulo, color: tema.titulo },
  resumen: { flexDirection: "row", gap: 6 },
  cifra: { flex: 1, gap: 2, padding: 10, borderRadius: radio.campo },
  cifraEtiqueta: { fontSize: 10, lineHeight: 12, fontWeight: "700", letterSpacing: 0.4, color: tema.texto },
  cifraValor: { fontSize: 16, lineHeight: 20, fontWeight: "700", color: tema.texto },
  abono: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: marca.lila },
  abonoUltimo: { borderBottomWidth: 0 },
  abonoTexto: { flex: 1, gap: 2 },
  monto: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: tema.texto },
  montoAnulado: { color: tema.error },
  anulado: { backgroundColor: marca.blanco, borderWidth: 1, borderColor: tema.error },
  anuladoTexto: { color: tema.error },
  nota: { flexDirection: "row", alignItems: "center", gap: 6 },
  flex: { flex: 1 },
});
