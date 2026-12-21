import { Stack } from "expo-router";
import { useEffect } from "react";
import { AppState, View } from "react-native";

import { cerrarSesion, inactividadExpirada, leerTokens, marcarUso } from "../src/auth/sesion";
import { marca } from "../src/theme/marca";

export default function RootLayout() {
  useEffect(() => {
    const revisar = async () => {
      const tokens = await leerTokens();
      if (tokens.refresco && (await inactividadExpirada())) await cerrarSesion();
    };
    const intervalo = setInterval(() => void revisar(), 30_000);
    const listener = AppState.addEventListener("change", (estado) => {
      if (estado === "active") void revisar();
    });
    return () => {
      clearInterval(intervalo);
      listener.remove();
    };
  }, []);

  return (
    <View style={{ flex: 1 }} onTouchStart={marcarUso}>
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: marca.blancoLavanda },
        headerTintColor: marca.moradoOscuro,
        headerTitleStyle: { color: marca.moradoOscuro },
      }}
    >
      <Stack.Screen name="login" options={{ title: "Iniciar sesión", headerShown: false }} />
      <Stack.Screen
        name="cambiar-contrasena"
        options={{ title: "Cambiar contraseña", headerShown: false }}
      />
      <Stack.Screen
        name="crear-cuenta"
        options={{ title: "Crear cuenta", headerShown: false }}
      />
      <Stack.Screen
        name="recuperar-contrasena"
        options={{ title: "Recuperar contraseña", headerShown: false }}
      />
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="pedido/[id]" options={{ title: "Detalle del pedido" }} />
      <Stack.Screen name="admin/index" options={{ headerShown: false, animation: "none" }} />
      <Stack.Screen name="admin/pedidos" options={{ headerShown: false, animation: "none" }} />
      <Stack.Screen name="admin/inventario" options={{ headerShown: false, animation: "none" }} />
      <Stack.Screen name="admin/usuarios" options={{ headerShown: false }} />
      <Stack.Screen name="admin/servicios" options={{ headerShown: false }} />
      <Stack.Screen name="admin/tela/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="admin/pagos" options={{ headerShown: false, animation: "none" }} />
      <Stack.Screen name="admin/pagos/[codigo]" options={{ headerShown: false }} />
      <Stack.Screen name="recepcion/index" options={{ headerShown: false, animation: "none" }} />
      <Stack.Screen name="recepcion/clientes" options={{ headerShown: false, animation: "none" }} />
      <Stack.Screen name="recepcion/cliente/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="recepcion/pedidos" options={{ headerShown: false, animation: "none" }} />
      <Stack.Screen name="recepcion/pedido-nuevo" options={{ headerShown: false }} />
      <Stack.Screen name="recepcion/pedido/[codigo]" options={{ headerShown: false }} />
      <Stack.Screen name="recepcion/entregas" options={{ headerShown: false, animation: "none" }} />
      <Stack.Screen name="recepcion/cuentas" options={{ headerShown: false }} />
      <Stack.Screen name="cliente/index" options={{ headerShown: false, animation: "none" }} />
      <Stack.Screen name="cliente/pedido/[codigo]" options={{ headerShown: false }} />
      <Stack.Screen name="cliente/comprobante" options={{ headerShown: false }} />
      <Stack.Screen name="cliente/medidas" options={{ headerShown: false, animation: "none" }} />
      <Stack.Screen name="cliente/servicios" options={{ headerShown: false, animation: "none" }} />
      <Stack.Screen name="cliente/solicitudes" options={{ headerShown: false, animation: "none" }} />
    </Stack>
    </View>
  );
}
