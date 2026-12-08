import { router } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import { listarMisPedidosCliente, obtenerPerfilCliente, type PedidoPortal } from "../../src/api/portal";
import { useSesionCliente } from "../../src/auth/useSesionCliente";
import { BotonMarca, IconoCostura, colorEstado } from "../../src/components/Marca";
import { PantallaCliente } from "../../src/components/PantallaAdmin";
import { ESTADO_PARA_CLIENTE, fechaCorta } from "../../src/components/formato";
import { piezas } from "../../src/components/portal/PiezasPortal";
import { estilos } from "../../src/theme/estilos";
import { espacio, marca, radio, tema, tipo } from "../../src/theme/marca";

/** Portal del cliente · Mis pedidos (mismo contenido que /portal del Frontend). */
export default function MisPedidosCliente() {
  const [nombre, setNombre] = useState<string | null>(null);
  const [pedidos, setPedidos] = useState<PedidoPortal[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const [perfil, datos] = await Promise.all([obtenerPerfilCliente(), listarMisPedidosCliente(pagina)]);
      setNombre(perfil.nombre);
      setPedidos(datos.results);
      setTotal(datos.count);
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  }, [pagina]);

  const { error } = useSesionCliente(cargar);
  const aviso = errorCarga ?? error;
  const paginas = Math.max(1, Math.ceil(total / 20));

  return (
    <PantallaCliente activa="pedidos" titulo="Mis pedidos" descripcion="Sigue el avance de tus prendas, tu cotización y tu saldo.">
      {nombre ? <Text style={vistas.saludo}>Hola, {nombre}</Text> : null}
      <BotonMarca onPress={() => router.push({ pathname: "/cliente/solicitudes", params: { tipo: "COTIZACION" } })} accessibilityLabel="Cotizar un diseño">Cotizar un diseño</BotonMarca>
      {aviso ? <Text accessibilityRole="alert" style={estilos.error}>{aviso}</Text> : null}
      {cargando ? <Text style={estilos.texto}>Cargando tus pedidos…</Text> : null}

      {!cargando && !aviso && pedidos.length === 0 ? (
        <View style={vistas.vacio}>
          <IconoCostura nombre="carrete" size={28} color={tema.encabezado} />
          <Text style={estilos.seccion}>Aún no tienes pedidos</Text>
          <Text style={[estilos.texto, vistas.centrado]}>Cuando el taller registre un pedido a tu nombre, aparecerá aquí. También puedes enviarnos la imagen de un diseño para que lo cotice recepción.</Text>
        </View>
      ) : null}

      {pedidos.map((pedido) => (
        <Pressable
          key={pedido.codigo}
          accessibilityRole="button"
          accessibilityLabel={`Ver pedido ${pedido.codigo}`}
          onPress={() => router.push({ pathname: "/cliente/pedido/[codigo]", params: { codigo: pedido.codigo } })}
          style={piezas.tarjeta}
        >
          <View style={vistas.encabezado}>
            <View style={vistas.icono}><IconoCostura nombre="prenda" size={22} /></View>
            <View style={vistas.nombre}>
              <Text style={vistas.codigo}>PEDIDO {pedido.codigo}</Text>
              <Text style={vistas.prenda} numberOfLines={2}>{pedido.prenda}</Text>
            </View>
            <View style={[estilos.estado, { backgroundColor: colorEstado(pedido.estado) }]}>
              <Text style={estilos.estadoTexto}>{ESTADO_PARA_CLIENTE[pedido.estado] ?? pedido.estado_display}</Text>
            </View>
          </View>
          <View style={vistas.fila}>
            <IconoCostura nombre="calendario" size={16} />
            <Text style={vistas.filaTexto}>
              {pedido.estado === "ENTREGADO" && pedido.entregado_en ? `Entregado el ${fechaCorta(pedido.entregado_en)}` : `Fecha prometida: ${fechaCorta(pedido.fecha_entrega)}`}
            </Text>
          </View>
          <View style={vistas.fila}>
            <Text style={[piezas.enlace, vistas.flex]}>Ver estado, fotos y saldo</Text>
            <IconoCostura nombre="flecha" size={18} />
          </View>
        </Pressable>
      ))}

      {total > 20 ? (
        <View style={vistas.paginacion}>
          <Pressable accessibilityRole="button" accessibilityLabel="Anterior" disabled={pagina <= 1} onPress={() => { setPagina((p) => p - 1); setCargando(true); }} hitSlop={8}>
            <Text style={[piezas.enlace, pagina <= 1 && vistas.inactivo]}>‹ Anterior</Text>
          </Pressable>
          <Text style={piezas.enlace}>{pagina} / {paginas}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Siguiente" disabled={pagina >= paginas} onPress={() => { setPagina((p) => p + 1); setCargando(true); }} hitSlop={8}>
            <Text style={[piezas.enlace, pagina >= paginas && vistas.inactivo]}>Siguiente ›</Text>
          </Pressable>
        </View>
      ) : null}
    </PantallaCliente>
  );
}

const vistas = StyleSheet.create({
  saludo: { fontSize: 15, lineHeight: 20, fontWeight: "500", color: tema.encabezado },
  centrado: { textAlign: "center" },
  vacio: { alignItems: "center", gap: 6, padding: espacio.tarjeta, borderRadius: radio.tarjeta, borderWidth: 2, borderColor: marca.lila, borderStyle: "dashed", backgroundColor: marca.blanco },
  encabezado: { minHeight: 42, flexDirection: "row", alignItems: "center", gap: 8 },
  icono: { width: 40, height: 40, borderRadius: radio.campo, backgroundColor: marca.rosaPastel, alignItems: "center", justifyContent: "center" },
  nombre: { flex: 1, minWidth: 0, gap: 2 },
  codigo: { ...tipo.mini, color: tema.encabezado },
  prenda: { ...tipo.seccion, color: tema.titulo },
  fila: { minHeight: 22, flexDirection: "row", alignItems: "center", gap: 8 },
  filaTexto: { flexShrink: 1, fontSize: 13, lineHeight: 18, color: tema.texto },
  flex: { flex: 1 },
  paginacion: { minHeight: 32, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  inactivo: { fontWeight: "400", color: tema.texto, opacity: 0.5 },
});
