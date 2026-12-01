import { Pressable, StyleSheet, Text } from "react-native";

import { IconoCostura } from "./Marca";
import { tema, tipo } from "../theme/marca";

/** Botón de ojo para mostrar u ocultar la contraseña (01/12/2026). */
export function BotonVerContrasena({ visible, onPress, etiqueta = "contraseña" }: { visible: boolean; onPress: () => void; etiqueta?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${visible ? "Ocultar" : "Mostrar"} ${etiqueta}`}
      accessibilityState={{ checked: visible }}
      onPress={onPress}
      hitSlop={10}
      style={vistas.boton}
    >
      <IconoCostura nombre={visible ? "ojoTachado" : "ojo"} size={20} color={tema.titulo} />
      <Text style={vistas.texto}>{visible ? "Ocultar" : "Mostrar"}</Text>
    </Pressable>
  );
}

const vistas = StyleSheet.create({
  boton: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 4, paddingLeft: 6 },
  texto: { ...tipo.etiqueta, color: tema.titulo },
});
