import { router } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { estilos } from "../theme/estilos";
import { espacio, marca, radio, sombraTarjeta, tema, tipo } from "../theme/marca";
import type { NombreIcono } from "./Iconos";
import { EstadoPedido, EtiquetaSeccion, IconoCostura, colorEstado } from "./Marca";
import { fechaCorta } from "./formato";

/** Piezas compartidas por las pantallas de recepción (y la administradora en mostrador). */

export function Tarjeta({ icono, titulo, children, meta }: { icono: NombreIcono; titulo: string; children: ReactNode; meta?: string }) {
  return (
    <View style={[estilos.tarjetaBlanca, piezas.tarjeta]}>
      <View style={piezas.linea}>
        <EtiquetaSeccion icono={icono}>{titulo}</EtiquetaSeccion>
        {meta ? <Text style={estilos.nota}>{meta}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export function Avisos({ error, exito }: { error?: string | null; exito?: string | null }) {
  return (
    <>
      {error ? <Text accessibilityRole="alert" style={estilos.error}>{error}</Text> : null}
      {exito ? <Text accessibilityRole="alert" style={piezas.exito}>{exito}</Text> : null}
    </>
  );
}

/** Aviso informativo (fondo amarillo suave, texto gris violeta). */
export function Nota({ children }: { children: string }) {
  return (
    <View style={piezas.nota}>
      <IconoCostura nombre="carrete" size={16} />
      <Text style={[estilos.nota, piezas.flex]}>{children}</Text>
    </View>
  );
}

export function Volver({ texto, ruta }: { texto: string; ruta: Parameters<typeof router.replace>[0] }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Volver a ${texto}`} onPress={() => (router.canGoBack() ? router.back() : router.replace(ruta))} hitSlop={8} style={piezas.volver}>
      <IconoCostura nombre="flecha" size={18} />
      <Text style={piezas.enlace}>{texto}</Text>
    </Pressable>
  );
}

/** Lista de opciones para elegir con el dedo (sustituye a los <select> de la web). */
export function ListaOpciones<T>({
  opciones,
  clave,
  texto,
  detalle,
  elegido,
  alElegir,
  vacio,
  max = 8,
  nombreLista,
}: {
  opciones: T[];
  clave: (o: T) => number | string;
  texto: (o: T) => string;
  detalle?: (o: T) => string | null | undefined;
  elegido: number | string | null;
  alElegir: (o: T) => void;
  vacio: string;
  max?: number;
  nombreLista: string;
}) {
  if (opciones.length === 0) return <Text style={estilos.nota}>{vacio}</Text>;
  const visibles = opciones.slice(0, max);
  return (
    <View style={piezas.opciones} accessibilityLabel={nombreLista}>
      {visibles.map((o) => {
        const activo = clave(o) === elegido;
        const extra = detalle?.(o);
        return (
          <Pressable
            key={clave(o)}
            accessibilityRole="radio"
            accessibilityLabel={texto(o)}
            accessibilityState={{ checked: activo }}
            onPress={() => alElegir(o)}
            style={[piezas.opcion, activo && piezas.opcionActiva]}
          >
            <View style={[piezas.radio, activo && piezas.radioActivo]}>{activo ? <View style={piezas.radioPunto} /> : null}</View>
            <View style={piezas.flex}>
              <Text style={piezas.opcionTexto}>{texto(o)}</Text>
              {extra ? <Text style={estilos.nota}>{extra}</Text> : null}
            </View>
          </Pressable>
        );
      })}
      {opciones.length > max ? <Text style={estilos.nota}>Hay {opciones.length - max} opciones más: escribe para filtrar.</Text> : null}
    </View>
  );
}

/** Chips de filtro por estado del pedido. */
export function FiltroEstados({ estados, activo, alCambiar }: { estados: string[]; activo: string; alCambiar: (estado: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={piezas.filtros}>
      {estados.map((opcion) => {
        const on = activo === opcion;
        const neutro = !["PENDIENTE", "EN_PROCESO", "TERMINADO", "ENTREGADO"].includes(opcion);
        const etiqueta = opcion.replace(/_/g, " ");
        return (
          <Pressable
            key={opcion}
            accessibilityRole="button"
            accessibilityLabel={`Filtrar ${etiqueta}`}
            accessibilityState={{ selected: on }}
            onPress={() => alCambiar(opcion)}
            style={[estilos.chip, { backgroundColor: neutro ? marca.blanco : colorEstado(opcion) }, neutro && piezas.filtroBorde, on && piezas.filtroActivo]}
          >
            <Text style={[estilos.chipTexto, on && piezas.filtroTextoActivo]}>{etiqueta}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

type PedidoResumen = { id: number; codigo: string; prenda_nombre: string; cliente_nombre: string; cliente_genero?: string | null; fecha_entrega: string; estado: string; costurera_nombre?: string | null };

/** Tarjeta de un pedido en los listados de recepción. */
export function TarjetaPedido({ pedido, accion, alPulsar }: { pedido: PedidoResumen; accion: string; alPulsar: () => void }) {
  return (
    <View style={piezas.pedido} accessibilityLabel={`Pedido ${pedido.codigo}`}>
      <View style={piezas.encabezado}>
        <View style={piezas.icono}><IconoCostura nombre="prenda" size={22} /></View>
        <View style={piezas.nombre}>
          <Text style={piezas.codigo}>{pedido.codigo}</Text>
          <Text style={piezas.prenda} numberOfLines={2}>{pedido.prenda_nombre}</Text>
        </View>
        <EstadoPedido estado={pedido.estado} />
      </View>
      <View style={piezas.fila}>
        <IconoCostura nombre="persona" size={16} />
        <Text style={piezas.detalle}>{pedido.cliente_nombre}{pedido.cliente_genero ? ` · ${pedido.cliente_genero}` : ""}</Text>
      </View>
      <View style={piezas.fila}>
        <IconoCostura nombre="calendario" size={16} />
        <Text style={piezas.detalle}>Entrega {fechaCorta(pedido.fecha_entrega)}{pedido.costurera_nombre !== undefined ? ` · ${pedido.costurera_nombre ? pedido.costurera_nombre : "Sin costurera"}` : ""}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`${accion} ${pedido.codigo}`} onPress={alPulsar} hitSlop={6} style={piezas.verMas}>
        <Text style={piezas.enlace}>{accion}</Text>
        <IconoCostura nombre="flecha" size={16} />
      </Pressable>
    </View>
  );
}

export const piezas = StyleSheet.create({
  tarjeta: { gap: 10 },
  linea: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" },
  flex: { flex: 1 },
  exito: { ...tipo.cuerpo, color: tema.exito, padding: 12, borderRadius: radio.campo, backgroundColor: marca.verdeMenta },
  nota: { flexDirection: "row", alignItems: "center", gap: 6, padding: 10, borderRadius: radio.campo, backgroundColor: marca.amarilloSuave },
  volver: { minHeight: 32, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6 },
  enlace: { ...tipo.etiqueta, color: tema.titulo },
  opciones: { gap: 6 },
  opcion: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, paddingHorizontal: 12, borderRadius: radio.campo, borderWidth: 1, borderColor: marca.lila, backgroundColor: marca.blanco },
  opcionActiva: { borderWidth: 2, borderColor: marca.moradoOscuro, backgroundColor: marca.blancoLavanda },
  opcionTexto: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: tema.texto },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: marca.lila, alignItems: "center", justifyContent: "center", backgroundColor: marca.blanco },
  radioActivo: { borderColor: marca.moradoOscuro },
  radioPunto: { width: 10, height: 10, borderRadius: 5, backgroundColor: marca.moradoOscuro },
  filtros: { gap: 8, paddingVertical: 2 },
  filtroBorde: { borderWidth: 1, borderColor: marca.lila, paddingVertical: 6 },
  filtroActivo: { backgroundColor: marca.moradoOscuro, borderColor: marca.moradoOscuro },
  filtroTextoActivo: { color: marca.blanco },
  pedido: { width: "100%", gap: 8, padding: 14, borderRadius: radio.tarjeta, borderWidth: 1, borderColor: marca.lila, backgroundColor: marca.blanco, ...sombraTarjeta },
  encabezado: { minHeight: 42, flexDirection: "row", alignItems: "center", gap: 8 },
  icono: { width: 40, height: 40, borderRadius: radio.campo, backgroundColor: marca.rosaPastel, alignItems: "center", justifyContent: "center" },
  nombre: { flex: 1, minWidth: 0, gap: 2 },
  codigo: { ...tipo.mini, color: tema.encabezado },
  prenda: { ...tipo.seccion, color: tema.titulo },
  fila: { minHeight: 22, flexDirection: "row", alignItems: "center", gap: 8 },
  detalle: { flexShrink: 1, fontSize: 13, lineHeight: 18, color: tema.texto },
  verMas: { minHeight: 32, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  cifras: { flexDirection: "row", gap: 6 },
  cifra: { flex: 1, gap: 2, padding: 10, borderRadius: radio.campo },
  cifraEtiqueta: { fontSize: 11, lineHeight: 14, fontWeight: "700", color: tema.texto },
  cifraValor: { fontSize: 20, lineHeight: 26, fontWeight: "700", color: tema.texto },
  separador: { borderTopWidth: 1, borderTopColor: marca.lila, paddingTop: 10 },
  acciones: { flexDirection: "row", gap: 8 },
  espacio: { height: espacio.campo },
});
