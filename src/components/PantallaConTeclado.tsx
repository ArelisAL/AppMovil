import { useEffect, useRef, type ComponentRef, type ReactNode } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { tema } from "../theme/marca";

/**
 * Pantalla con desplazamiento que sube cuando aparece el teclado (01/12/2026).
 *
 * Expo actual dibuja Android de borde a borde y el sistema ya no encoge la
 * ventana al abrir el teclado: el campo de contraseña quedaba tapado. Aquí se
 * agrega relleno con el alto del teclado en Android e iOS y, si se pide, se
 * desplaza hasta el final para que el campo enfocado y el botón queden a la
 * vista.
 */
export function PantallaConTeclado({
  children,
  contentContainerStyle,
  desplazarAlFinal = false,
}: {
  children: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  desplazarAlFinal?: boolean;
}) {
  const desplazamiento = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (!desplazarAlFinal) return;
    const suscripcion = Keyboard.addListener("keyboardDidShow", () => {
      desplazamiento.current?.scrollToEnd({ animated: true });
    });
    return () => suscripcion.remove();
  }, [desplazarAlFinal]);

  return (
    <KeyboardAvoidingView style={vistas.flex} behavior="padding">
      <ScrollView
        ref={desplazamiento}
        contentContainerStyle={contentContainerStyle}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const vistas = StyleSheet.create({
  flex: { flex: 1, backgroundColor: tema.fondo },
});
