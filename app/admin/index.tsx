import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import { listarPedidosTaller, type PedidoTaller } from "../../src/api/admin";
import { useSesionAdmin } from "../../src/auth/useSesionAdmin";
import { EstadoPedido, IconoCostura, colorEstado } from "../../src/components/Marca";
import { PantallaAdmin } from "../../src/components/PantallaAdmin";
import { fechaCorta } from "../../src/components/formato";
import { estilos } from "../../src/theme/estilos";
import { marca, radio, tema, tipo } from "../../src/theme/marca";

const ESTADOS = ["Activos", "PENDIENTE", "EN_PROCESO", "TERMINADO", "ENTREGADO"];

/** 10 · Pedidos (administradora, solo consulta). */
export default function PedidosAdmin() {
  const [pedidos, setPedidos] = useState<PedidoTaller[]>([]);
  const [estado, setEstado] = useState("Activos");
  const [pagina, setPagina] = useState(1);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const datos = await listarPedidosTaller(estado === "Activos" ? undefined : estado, pagina);
      setPedidos(datos.results);
      setTotal(datos.count);
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  }, [estado, pagina]);

  const { error } = useSesionAdmin(cargar);
  const paginas = Math.max(1, Math.ceil(total / 20));
  const aviso = errorCarga ?? error;

  return (
    <PantallaAdmin activa="pedidos" titulo="Pedidos" descripcion="Todos los pedidos del taller, su estado y quién los cose.">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={vistas.filtros}>
        {ESTADOS.map((opcion) => {
          const activo = estado === opcion;
          const etiqueta = opcion === "Activos" ? "Activos" : opcion.replace(/_/g, " ");
          return (
            <Pressable
              key={opcion}
              accessibilityRole="button"
              accessibilityLabel={`Filtrar ${etiqueta}`}
              accessibilityState={{ selected: activo }}
              onPress={() => { setEstado(opcion); setPagina(1); setCargando(true); }}
              style={[estilos.chip, { backgroundColor: opcion === "Activos" ? marca.blanco : colorEstado(opcion) }, opcion === "Activos" && vistas.filtroBorde, activo && vistas.filtroActivo]}
            >
              <Text style={[estilos.chipTexto, activo && vistas.filtroTextoActivo]}>{etiqueta}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {aviso ? <Text accessibilityRole="alert" style={estilos.error}>{aviso}</Text> : null}
      {cargando ? <Text style={estilos.texto}>Cargando pedidos…</Text> : null}
      {!cargando && !aviso && pedidos.length === 0 ? <Text style={estilos.texto}>No hay pedidos en este estado.</Text> : null}

      {pedidos.map((p) => (
        <View key={p.id} style={vistas.pedido} accessibilityLabel={`Pedido ${p.codigo}`}>
          <View style={vistas.encabezado}>
            <View style={vistas.icono}><IconoCostura nombre="prenda" size={22} /></View>
            <View style={vistas.nombre}>
              <Text style={vistas.codigo}>{p.codigo}</Text>
              <Text style={vistas.prenda} numberOfLines={2}>{p.prenda_nombre}</Text>
            </View>
            <EstadoPedido estado={p.estado} />
          </View>
          <View style={vistas.fila}>
            <IconoCostura nombre="persona" size={16} />
            <Text style={vistas.detalle}>Cliente · {p.cliente_nombre}</Text>
          </View>
          <View style={vistas.fila}>
            <IconoCostura nombre="calendario" size={16} />
            <Text style={vistas.detalle}>
              {fechaCorta(p.fecha_entrega)} · {p.costurera_nombre ? `Costurera ${p.costurera_nombre}` : "Sin costurera asignada"}
            </Text>
          </View>
        </View>
      ))}

      {!cargando && total > 20 ? (
        <View style={vistas.paginacion}>
          <Pressable accessibilityRole="button" accessibilityLabel="Anterior" disabled={pagina <= 1} onPress={() => { setPagina((a) => a - 1); setCargando(true); }} hitSlop={8}>
            <Text style={[vistas.enlace, pagina <= 1 && vistas.inactivo]}>‹ Anterior</Text>
          </Pressable>
          <Text style={vistas.enlace}>{pagina} / {paginas}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Siguiente" disabled={pagina >= paginas} onPress={() => { setPagina((a) => a + 1); setCargando(true); }} hitSlop={8}>
            <Text style={[vistas.enlace, pagina >= paginas && vistas.inactivo]}>Siguiente ›</Text>
          </Pressable>
        </View>
      ) : null}
    </PantallaAdmin>
  );
}

const vistas = StyleSheet.create({
  filtros: { gap: 8, paddingVertical: 2 },
  filtroBorde: { borderWidth: 1, borderColor: marca.lila, paddingVertical: 6 },
  filtroActivo: { backgroundColor: marca.moradoOscuro, borderColor: marca.moradoOscuro },
  filtroTextoActivo: { color: marca.blanco },
  pedido: { width: "100%", gap: 8, padding: 14, borderRadius: radio.tarjeta, borderWidth: 1, borderColor: marca.lila, backgroundColor: marca.blanco },
  encabezado: { minHeight: 42, flexDirection: "row", alignItems: "center", gap: 8 },
  icono: { width: 40, height: 40, borderRadius: radio.campo, backgroundColor: marca.rosaPastel, alignItems: "center", justifyContent: "center" },
  nombre: { flex: 1, minWidth: 0, gap: 2 },
  codigo: { ...tipo.mini, color: tema.encabezado },
  prenda: { ...tipo.seccion, color: tema.titulo },
  fila: { minHeight: 22, flexDirection: "row", alignItems: "center", gap: 8 },
  detalle: { flexShrink: 1, fontSize: 13, lineHeight: 18, color: tema.texto },
  paginacion: { minHeight: 32, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  enlace: { ...tipo.etiqueta, color: tema.titulo },
  inactivo: { fontWeight: "400", color: tema.texto, opacity: 0.5 },
});
