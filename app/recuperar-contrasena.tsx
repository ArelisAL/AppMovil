import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { BotonMarca, CampoMarca, IconoCostura } from "../src/components/Marca";
import { PantallaConTeclado } from "../src/components/PantallaConTeclado";
import apiAuth, { mensajeDeError } from "../src/api/auth";
import { estilos } from "../src/theme/estilos";
import { espacio, marca, radio, tema, tipo } from "../src/theme/marca";

/**
 * Recuperación de contraseña de la administradora (igual que AdminWeb) y del
 * cliente del portal (igual que el portal del Frontend).
 * Solo pide el correo y envía el enlace (la API no revela si el correo existe).
 * La contraseña nueva se crea desde el enlace del correo, que se abre en el navegador.
 * El perfil llega desde el login: solo con el perfil Administradora se pide sin filtro;
 * con cualquier otro (o si falta) se envía `portal: true` y la API solo responde a clientes.
 */
export default function RecuperarContrasenaScreen() {
  const { perfil } = useLocalSearchParams<{ perfil?: string }>();
  const esAdministradora = perfil === "administradora";
  const [email, setEmail] = useState("");
  const [enviado, setEnviado] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pedirEnlace = async (): Promise<void> => {
    setCargando(true);
    setError(null);
    try {
      setEnviado(await apiAuth.solicitarRecuperacion(email.trim(), !esAdministradora));
    } catch (e) {
      const estado = (e as { response?: { status?: number } })?.response?.status;
      setError(estado === 429 ? "Hiciste demasiadas solicitudes. Espera un momento e inténtalo de nuevo." : mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  };

  return (
    <PantallaConTeclado contentContainerStyle={[estilos.contenedor, vistas.scroll]} desplazarAlFinal>
      <View style={vistas.cabecera}>
        <View style={vistas.iconoCaja}><IconoCostura nombre="tijeras" size={24} color={tema.titulo} /></View>
        <Text style={estilos.titulo}>¿Olvidaste tu contraseña?</Text>
        <Text style={estilos.texto}>{esAdministradora ? "Escribe el correo de tu cuenta de administración." : "Escribe el correo de tu cuenta de cliente."} Te enviaremos un enlace para crear una contraseña nueva.</Text>
      </View>

      <View style={[estilos.tarjetaBlanca, vistas.formulario]}>
        {error ? <Text accessibilityRole="alert" style={estilos.error}>{error}</Text> : null}
        {enviado ? (
          <View accessibilityRole="alert" style={vistas.aviso}><IconoCostura nombre="aguja" size={18} color={tema.titulo} /><Text style={vistas.avisoTexto}>{enviado}</Text></View>
        ) : (
          <>
            <CampoMarca etiqueta="Correo electrónico" icono="aguja" placeholder="Escribe tu correo" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="emailAddress" value={email} onChangeText={setEmail} accessibilityLabel="Correo electrónico" returnKeyType="send" onSubmitEditing={() => void pedirEnlace()} />
            <BotonMarca onPress={() => void pedirEnlace()} cargando={cargando} disabled={!email.trim()} accessibilityLabel="Enviar enlace">{cargando ? "Enviando…" : "Enviar enlace"}</BotonMarca>
          </>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel="Volver al inicio de sesión" onPress={() => router.replace("/login")} hitSlop={8}>
          <Text style={vistas.enlace}>Volver al inicio de sesión</Text>
        </Pressable>
      </View>

      <Text style={[estilos.nota, vistas.pie]}>Clientes: también puedes entrar con «Iniciar sesión con Google» o pedir en el taller una contraseña temporal. Recepción y costura: pide a la administradora que restablezca tu contraseña.</Text>
    </PantallaConTeclado>
  );
}

const vistas = StyleSheet.create({
  scroll: { alignItems: "center" },
  cabecera: { width: "100%", maxWidth: 430, gap: 8 },
  iconoCaja: { width: 46, height: 46, borderRadius: radio.boton, backgroundColor: marca.rosaPastel, alignItems: "center", justifyContent: "center" },
  formulario: { maxWidth: 430, gap: espacio.lista },
  aviso: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: marca.amarilloSuave },
  avisoTexto: { flex: 1, ...tipo.cuerpo, color: tema.texto },
  enlace: { ...tipo.etiqueta, color: tema.titulo, textAlign: "center" },
  pie: { maxWidth: 430, textAlign: "center" },
});
