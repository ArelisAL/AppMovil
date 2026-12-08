import { router, type Href } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { IconoCostura } from "../Marca";
import type { NombreIcono } from "../Iconos";
import { espacio, marca, radio, sombraTarjeta, tema, tipo } from "../../theme/marca";

/** Enlace «Volver» de las pantallas internas del portal. */
export function Volver({ texto, ruta }: { texto: string; ruta: Href }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Volver a ${texto}`} onPress={() => (router.canGoBack() ? router.back() : router.replace(ruta))} hitSlop={8} style={piezas.volver}>
      <IconoCostura nombre="flecha" size={18} />
      <Text style={piezas.volverTexto}>{texto}</Text>
    </Pressable>
  );
}

/** Tarjeta blanca con título e ícono, como las del detalle del pedido. */
export function TarjetaPortal({ titulo, icono, children }: { titulo: string; icono: NombreIcono; children: ReactNode }) {
  return (
    <View style={piezas.tarjeta}>
      <View style={piezas.titulo}>
        <IconoCostura nombre={icono} size={20} />
        <Text style={piezas.tituloTexto} accessibilityRole="header">{titulo}</Text>
      </View>
      {children}
    </View>
  );
}

/** Fila «concepto … valor» (líneas de cotización, abonos, medidas). */
export function FilaValor({ concepto, detalle, valor, destacado = false, accion }: { concepto: string; detalle?: string; valor: string; destacado?: boolean; accion?: ReactNode }) {
  return (
    <View style={piezas.fila}>
      <View style={piezas.filaTexto}>
        <Text style={[piezas.concepto, destacado && piezas.destacado]}>{concepto}</Text>
        {detalle ? <Text style={piezas.detalle}>{detalle}</Text> : null}
      </View>
      <View style={piezas.filaValor}>
        <Text style={[piezas.valor, destacado && piezas.destacado]}>{valor}</Text>
        {accion}
      </View>
    </View>
  );
}

/** Aviso suave (amarillo) o de éxito (verde menta), siempre con texto gris violeta. */
export function AvisoPortal({ children, tono = "neutro" }: { children: ReactNode; tono?: "neutro" | "exito" }) {
  return (
    <View style={[piezas.aviso, tono === "exito" && piezas.avisoExito]}>
      <Text style={piezas.avisoTexto}>{children}</Text>
    </View>
  );
}

export const piezas = StyleSheet.create({
  volver: { minHeight: 32, flexDirection: "row", alignItems: "center", gap: 6 },
  volverTexto: { ...tipo.etiqueta, color: tema.titulo },
  tarjeta: { width: "100%", gap: 10, padding: espacio.tarjeta, borderRadius: radio.tarjeta, borderWidth: 1, borderColor: marca.lila, backgroundColor: marca.blanco, ...sombraTarjeta },
  titulo: { flexDirection: "row", alignItems: "center", gap: 8 },
  tituloTexto: { ...tipo.seccion, color: tema.titulo },
  fila: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: marca.blancoLavanda },
  filaTexto: { flex: 1, gap: 2 },
  filaValor: { alignItems: "flex-end", gap: 4 },
  concepto: { ...tipo.cuerpo, color: tema.texto },
  detalle: { ...tipo.nota, color: tema.texto },
  valor: { ...tipo.etiqueta, color: tema.texto },
  destacado: { fontWeight: "700", color: tema.titulo },
  aviso: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: marca.amarilloSuave },
  avisoExito: { backgroundColor: marca.verdeMenta },
  avisoTexto: { ...tipo.cuerpo, color: tema.texto },
  enlace: { ...tipo.etiqueta, color: tema.titulo },
});
