import { router } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import { listarPedidosParaPagos, type PedidoTaller } from "../../src/api/admin";
import { useSesionAdmin } from "../../src/auth/useSesionAdmin";
import { EstadoPedido } from "../../src/components/Marca";
import { PantallaAdmin } from "../../src/components/PantallaAdmin";
import { dinero } from "../../src/components/formato";
import { estilos } from "../../src/theme/estilos";
import { espacio, marca, radio, sombraTarjeta, tema, tipo } from "../../src/theme/marca";

/** 12 · Pagos y saldos (administradora, solo consulta). */
export default function PagosAdmin() {
  const [pedidos, setPedidos] = useState<PedidoTaller[]>([]);
  const [pagina, setPagina] = useState(1);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const datos = await listarPedidosParaPagos(pagina);
      setPedidos(datos.results);
      setTotal(datos.count);
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  }, [pagina]);

  const { error } = useSesionAdmin(cargar);
  const aviso = errorCarga ?? error;
  const paginas = Math.max(1, Math.ceil(total / 20));

  return (
    <PantallaAdmin activa="pagos" titulo="Pagos y saldos" descripcion="Toca un pedido para ver sus abonos y su saldo.">
      {aviso ? <Text accessibilityRole="alert" style={estilos.error}>{aviso}</Text> : null}
      {cargando ? <Text style={estilos.texto}>Cargando pedidos…</Text> : null}
      {!cargando && !aviso && pedidos.length === 0 ? <Text style={estilos.texto}>Aún no hay pedidos.</Text> : null}

      {pedidos.length > 0 ? (
        <View style={vistas.lista}>
          {pedidos.map((p, i) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel={`Ver saldo de ${p.codigo}`}
              onPress={() => router.push({ pathname: "/admin/pagos/[codigo]", params: { codigo: p.codigo } })}
              style={[vistas.fila, i === pedidos.length - 1 && vistas.filaUltima]}
            >
              <View style={vistas.linea}>
                <Text style={vistas.codigo}>{p.codigo}</Text>
                <EstadoPedido estado={p.estado} />
              </View>
              <Text style={vistas.pedido}>{p.cliente_nombre} · {p.prenda_nombre}</Text>
              <View style={vistas.linea}>
                <Text style={estilos.nota}>{Number(p.total) > 0 ? `Total ${dinero(p.total)}` : "Total por definir"}</Text>
                <Text style={vistas.ver}>Ver saldo ›</Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      {!cargando && total > 20 ? (
        <View style={vistas.paginacion}>
          <Pressable accessibilityRole="button" accessibilityLabel="Anterior" disabled={pagina <= 1} onPress={() => { setPagina((a) => a - 1); setCargando(true); }} hitSlop={8}>
            <Text style={[vistas.ver, pagina <= 1 && vistas.inactivo]}>‹ Anterior</Text>
          </Pressable>
          <Text style={vistas.ver}>{pagina} / {paginas}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Siguiente" disabled={pagina >= paginas} onPress={() => { setPagina((a) => a + 1); setCargando(true); }} hitSlop={8}>
            <Text style={[vistas.ver, pagina >= paginas && vistas.inactivo]}>Siguiente ›</Text>
          </Pressable>
        </View>
      ) : null}
    </PantallaAdmin>
  );
}

const vistas = StyleSheet.create({
  lista: { width: "100%", paddingVertical: 8, paddingHorizontal: espacio.tarjeta, borderRadius: radio.tarjeta, borderWidth: 1, borderColor: marca.lila, backgroundColor: marca.blanco, ...sombraTarjeta },
  fila: { gap: 4, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: marca.lila },
  filaUltima: { borderBottomWidth: 0 },
  linea: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  codigo: { ...tipo.mini, color: tema.encabezado },
  pedido: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: tema.texto },
  ver: { ...tipo.etiqueta, color: tema.titulo },
  paginacion: { minHeight: 32, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  inactivo: { fontWeight: "400", color: tema.texto, opacity: 0.5 },
});
