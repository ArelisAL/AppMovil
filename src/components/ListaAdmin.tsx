import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { estilos } from "../theme/estilos";
import { espacio, marca, radio, sombraTarjeta, tema, tipo } from "../theme/marca";
import { IconoCostura } from "./Marca";

/** Enlace «‹ Resumen» de las pantallas que se abren desde los accesos directos. */
export function VolverResumen() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Volver al resumen"
      onPress={() => (router.canGoBack() ? router.back() : router.replace("/admin"))}
      hitSlop={8}
      style={vistasLista.volver}
    >
      <IconoCostura nombre="flecha" size={18} />
      <Text style={vistasLista.enlace}>Resumen</Text>
    </Pressable>
  );
}

/** Paginación de 20 en 20, igual que los listados de la API. */
export function Paginacion({ pagina, total, alCambiar }: { pagina: number; total: number; alCambiar: (pagina: number) => void }) {
  const paginas = Math.max(1, Math.ceil(total / 20));
  if (total <= 20) return null;
  return (
    <View style={vistasLista.paginacion}>
      <Pressable accessibilityRole="button" accessibilityLabel="Anterior" disabled={pagina <= 1} onPress={() => alCambiar(pagina - 1)} hitSlop={8}>
        <Text style={[vistasLista.enlace, pagina <= 1 && vistasLista.inactivo]}>‹ Anterior</Text>
      </Pressable>
      <Text style={vistasLista.enlace}>{pagina} / {paginas}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Siguiente" disabled={pagina >= paginas} onPress={() => alCambiar(pagina + 1)} hitSlop={8}>
        <Text style={[vistasLista.enlace, pagina >= paginas && vistasLista.inactivo]}>Siguiente ›</Text>
      </Pressable>
    </View>
  );
}

export const vistasLista = StyleSheet.create({
  volver: { minHeight: 32, flexDirection: "row", alignItems: "center", gap: 6 },
  enlace: { ...tipo.etiqueta, color: tema.titulo },
  inactivo: { fontWeight: "400", color: tema.texto, opacity: 0.5 },
  paginacion: { minHeight: 32, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  lista: { width: "100%", paddingVertical: 8, paddingHorizontal: espacio.tarjeta, borderRadius: radio.tarjeta, borderWidth: 1, borderColor: marca.lila, backgroundColor: marca.blanco, ...sombraTarjeta },
  fila: { gap: 4, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: marca.lila },
  filaUltima: { borderBottomWidth: 0 },
  linea: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  titulo: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: "700", color: tema.texto },
  vacio: { ...estilos.texto },
});
