import { Pressable, StyleSheet, Text, View } from "react-native";

import { GENEROS_CLIENTE, type DatosCliente } from "../api/mostrador";
import { estilos } from "../theme/estilos";
import { marca } from "../theme/marca";
import { CampoMarca } from "./Marca";

export type FormCliente = DatosCliente;

export const clienteVacio: FormCliente = { nombre: "", telefono: "", correo: "", genero: null };

/** Campos del cliente: nombre, teléfono, correo y género (Niño/Bebé es edad, no género). */
export function FormularioCliente({ valor, alCambiar }: { valor: FormCliente; alCambiar: (v: FormCliente) => void }) {
  return (
    <View style={vistas.grupo}>
      <CampoMarca etiqueta="Nombre" maxLength={200} value={valor.nombre} onChangeText={(nombre) => alCambiar({ ...valor, nombre })} accessibilityLabel="Nombre del cliente" />
      <CampoMarca etiqueta="Teléfono" keyboardType="phone-pad" value={valor.telefono} onChangeText={(telefono) => alCambiar({ ...valor, telefono })} accessibilityLabel="Teléfono" />
      <CampoMarca etiqueta="Correo" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} value={valor.correo} onChangeText={(correo) => alCambiar({ ...valor, correo })} accessibilityLabel="Correo" />
      <Text style={estilos.etiqueta}>Género</Text>
      <View style={vistas.chips} accessibilityRole="radiogroup">
        {GENEROS_CLIENTE.map((g) => {
          const activo = valor.genero === g.valor;
          return (
            <Pressable key={g.nombre} accessibilityRole="radio" accessibilityLabel={`Género ${g.nombre}`} accessibilityState={{ checked: activo }} onPress={() => alCambiar({ ...valor, genero: g.valor })} style={[estilos.chip, vistas.chip, activo && vistas.chipActivo]}>
              <Text style={estilos.chipTexto}>{g.nombre}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const vistas = StyleSheet.create({
  grupo: { gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { backgroundColor: marca.blanco, borderWidth: 1, borderColor: marca.lila },
  chipActivo: { backgroundColor: marca.lila, borderColor: marca.moradoOscuro },
});
