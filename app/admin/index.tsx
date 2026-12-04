import { router } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import {
  listarPedidosTaller,
  listarServicios,
  listarTelasStockBajo,
  listarUsuarios,
  type PedidoTaller,
  type Tela,
} from "../../src/api/admin";
import { useSesionAdmin } from "../../src/auth/useSesionAdmin";
import { EstadoPedido, IconoCostura } from "../../src/components/Marca";
import type { NombreIcono } from "../../src/components/Iconos";
import { PantallaAdmin } from "../../src/components/PantallaAdmin";
import { fechaCorta, metros } from "../../src/components/formato";
import { estilos } from "../../src/theme/estilos";
import { espacio, marca, radio, sombraTarjeta, tema, tipo } from "../../src/theme/marca";

type Resumen = { pedidos: number; equipo: number; servicios: number; alertas: number };

type Ruta = "/admin/usuarios" | "/admin/pedidos" | "/admin/inventario" | "/admin/servicios" | "/admin/pagos" | "/recepcion/clientes" | "/recepcion/entregas";

// Mismos accesos directos que el inicio de AdminWeb.
const ACCESOS: { ruta: Ruta; titulo: string; texto: string; icono: NombreIcono; fondo: string }[] = [
  { ruta: "/admin/usuarios", titulo: "Equipo", texto: "Cuentas del taller.", icono: "equipo", fondo: marca.celestePastel },
  { ruta: "/admin/pedidos", titulo: "Producción", texto: "Pedidos y fechas de entrega.", icono: "tijeras", fondo: marca.rosaPastel },
  { ruta: "/admin/inventario", titulo: "Inventario", texto: "Telas, fotos, colores y alertas.", icono: "inventario", fondo: marca.verdeMenta },
  { ruta: "/admin/servicios", titulo: "Servicios", texto: "Catálogo y tarifas.", icono: "servicios", fondo: marca.amarilloSuave },
  { ruta: "/admin/pagos", titulo: "Pagos", texto: "Abonos y saldos.", icono: "pagos", fondo: marca.lila },
  { ruta: "/recepcion/clientes", titulo: "Clientes", texto: "Registrar, corregir o eliminar clientes.", icono: "persona", fondo: marca.rosaPastel },
  { ruta: "/recepcion/entregas", titulo: "Entregas", texto: "Pedidos terminados listos para retirar.", icono: "calendario", fondo: marca.verdeMenta },
];

/** Resumen del taller (equivale al inicio de AdminWeb). */
export default function ResumenAdmin() {
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [telasBajas, setTelasBajas] = useState<Tela[]>([]);
  const [entregas, setEntregas] = useState<PedidoTaller[]>([]);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const [pedidos, equipo, alertas, servicios] = await Promise.all([
        listarPedidosTaller(),
        listarUsuarios(),
        listarTelasStockBajo(),
        listarServicios(),
      ]);
      setResumen({ pedidos: pedidos.count, equipo: equipo.count, alertas: alertas.count, servicios: servicios.count });
      setTelasBajas(alertas.results.slice(0, 3));
      setEntregas(pedidos.results.slice(0, 3));
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(`No se pudo cargar el resumen del taller. ${mensajeDeError(e)}`);
    }
  }, []);

  const { usuario, error } = useSesionAdmin(cargar);
  const aviso = errorCarga ?? error;

  const cifras: { etiqueta: string; valor?: number; icono: NombreIcono }[] = [
    { etiqueta: "Pedidos activos", valor: resumen?.pedidos, icono: "tijeras" },
    { etiqueta: "Personas del equipo", valor: resumen?.equipo, icono: "equipo" },
    { etiqueta: "Servicios registrados", valor: resumen?.servicios, icono: "servicios" },
    { etiqueta: "Alertas de inventario", valor: resumen?.alertas, icono: "alerta" },
  ];

  return (
    <PantallaAdmin
      activa="resumen"
      titulo="Todo el taller, en orden."
      descripcion={usuario ? `Hola, ${usuario.nombre}. Una vista rápida del equipo, la producción y los recursos.` : "Una vista rápida del equipo, la producción y los recursos."}
    >
      {aviso ? <Text accessibilityRole="alert" style={estilos.error}>{aviso}</Text> : null}

      <View style={vistas.cifras} accessibilityLabel="Resumen del taller">
        {cifras.map((c) => (
          <View key={c.etiqueta} style={vistas.cifra}>
            <View style={vistas.cifraCabeza}>
              <View style={vistas.burbuja}><IconoCostura nombre={c.icono} size={18} /></View>
              <Text style={vistas.cifraEtiqueta}>{c.etiqueta}</Text>
            </View>
            <Text style={vistas.cifraValor}>{c.valor ?? "—"}</Text>
          </View>
        ))}
      </View>

      <Text style={estilos.seccion}>¿Qué necesitas revisar?</Text>
      <View style={vistas.accesos}>
        {ACCESOS.map((a) => (
          <Pressable key={a.ruta} accessibilityRole="button" accessibilityLabel={`Abrir ${a.titulo}`} onPress={() => router.push(a.ruta)} style={vistas.acceso}>
            <View style={[vistas.burbujaGrande, { backgroundColor: a.fondo }]}><IconoCostura nombre={a.icono} size={22} /></View>
            <View style={vistas.flex}>
              <Text style={vistas.accesoTitulo}>{a.titulo}</Text>
              <Text style={estilos.nota}>{a.texto}</Text>
            </View>
            <IconoCostura nombre="flecha" size={16} />
          </Pressable>
        ))}
      </View>

      <View style={[estilos.tarjetaBlanca, vistas.panel]}>
        <View style={vistas.panelTitulo}><IconoCostura nombre="alerta" size={18} color={tema.error} /><Text style={vistas.panelTexto}>Alertas de inventario</Text></View>
        {telasBajas.length === 0 ? <Text style={estilos.texto}>No hay telas con stock bajo.</Text> : telasBajas.map((t) => (
          <View key={t.id} style={vistas.linea}>
            <View style={vistas.flex}>
              <Text style={vistas.lineaTitulo}>{t.nombre} · {t.color}</Text>
              <Text style={estilos.nota}>{metros(t.metros_disponibles)} · mínimo {metros(t.stock_minimo)}</Text>
            </View>
            <View style={[estilos.estado, { backgroundColor: tema.error }]}><Text style={[estilos.estadoTexto, vistas.blanco]}>STOCK BAJO</Text></View>
          </View>
        ))}
      </View>

      <View style={[estilos.tarjetaBlanca, vistas.panel]}>
        <View style={vistas.panelTitulo}><IconoCostura nombre="calendario" size={18} /><Text style={vistas.panelTexto}>Fechas de entrega</Text></View>
        {entregas.length === 0 ? <Text style={estilos.texto}>No hay pedidos activos.</Text> : entregas.map((p) => (
          <View key={p.id} style={vistas.linea}>
            <View style={vistas.flex}>
              <Text style={vistas.lineaTitulo}>{p.codigo} · {p.prenda_nombre}</Text>
              <Text style={estilos.nota}>{fechaCorta(p.fecha_entrega)} · {p.cliente_nombre}</Text>
            </View>
            <EstadoPedido estado={p.estado} />
          </View>
        ))}
      </View>
    </PantallaAdmin>
  );
}

const vistas = StyleSheet.create({
  cifras: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  cifra: { width: "48%", flexGrow: 1, gap: 6, padding: 12, borderRadius: radio.tarjeta, borderWidth: 1, borderColor: marca.lila, backgroundColor: marca.blanco },
  cifraCabeza: { flexDirection: "row", alignItems: "center", gap: 6 },
  cifraEtiqueta: { flex: 1, fontSize: 12, lineHeight: 16, color: tema.texto },
  cifraValor: { fontSize: 26, lineHeight: 32, fontWeight: "700", color: tema.titulo },
  burbuja: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: marca.blancoLavanda },
  burbujaGrande: { width: 42, height: 42, borderRadius: radio.campo, alignItems: "center", justifyContent: "center" },
  accesos: { gap: 8 },
  acceso: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: radio.tarjeta, borderWidth: 1, borderColor: marca.lila, backgroundColor: marca.blanco, ...sombraTarjeta },
  accesoTitulo: { ...tipo.etiqueta, color: tema.titulo },
  flex: { flex: 1 },
  panel: { gap: espacio.lista },
  panelTitulo: { flexDirection: "row", alignItems: "center", gap: 8 },
  panelTexto: { ...tipo.seccion, color: tema.titulo },
  linea: { flexDirection: "row", alignItems: "center", gap: 8 },
  lineaTitulo: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: tema.texto },
  blanco: { color: marca.blanco },
});
