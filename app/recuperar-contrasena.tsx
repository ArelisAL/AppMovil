import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

import { BotonMarca, CampoMarca, IconoCostura } from "../src/components/Marca";
import { BotonVerContrasena } from "../src/components/BotonVerContrasena";
import { PantallaConTeclado } from "../src/components/PantallaConTeclado";
import apiAuth, { leerEnlaceRecuperacion, mensajeDeError } from "../src/api/auth";
import { estilos } from "../src/theme/estilos";
import { espacio, marca, radio, tema, tipo } from "../src/theme/marca";

/**
 * Recuperación de contraseña de la administradora.
 * 1) Pide el enlace al correo registrado (la API no revela si el correo existe).
 * 2) La administradora abre el enlace en el navegador o lo pega aquí y crea
 *    su contraseña nueva. El enlace vence y solo sirve una vez.
 */
export default function RecuperarContrasenaScreen() {
  const [email, setEmail] = useState("");
  const [enviado, setEnviado] = useState<string | null>(null);
  const [enlace, setEnlace] = useState("");
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState<string | null>(null);

  const pedirEnlace = async (): Promise<void> => {
    setCargando(true);
    setError(null);
    try {
      setEnviado(await apiAuth.solicitarRecuperacion(email.trim()));
    } catch (e) {
      const estado = (e as { response?: { status?: number } })?.response?.status;
      setError(estado === 429 ? "Hiciste demasiadas solicitudes. Espera un momento e inténtalo de nuevo." : mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  };

  const guardar = async (): Promise<void> => {
    setError(null);
    const datos = leerEnlaceRecuperacion(enlace);
    if (!datos) { setError("Pega el enlace completo que llegó a tu correo."); return; }
    if (nueva !== confirmar) { setError("Las contraseñas deben coincidir."); return; }
    setCargando(true);
    try {
      setListo(await apiAuth.restablecerConEnlace(datos.uid, datos.token, nueva));
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  };

  const campoClave = (etiqueta: string, valor: string, cambiar: (v: string) => void) => (
    <CampoMarca etiqueta={etiqueta} icono="aguja" placeholder={etiqueta} secureTextEntry={!mostrar} autoCapitalize="none" textContentType="newPassword" value={valor} onChangeText={cambiar} accessibilityLabel={etiqueta} accion={
      <BotonVerContrasena visible={mostrar} etiqueta={etiqueta.toLowerCase()} onPress={() => setMostrar((v) => !v)} />
    } />
  );

  return (
    <PantallaConTeclado contentContainerStyle={[estilos.contenedor, vistas.scroll]} desplazarAlFinal>
      <View style={vistas.cabecera}>
        <View style={vistas.iconoCaja}><IconoCostura nombre="tijeras" size={24} color={tema.titulo} /></View>
        <Text style={estilos.titulo}>Recupera tu acceso</Text>
        <Text style={estilos.texto}>Solo para la cuenta de administración. Recepción y costura: pide a la administradora que restablezca tu contraseña.</Text>
      </View>

      <View style={[estilos.tarjetaBlanca, vistas.formulario]}>
        {error ? <Text accessibilityRole="alert" style={estilos.error}>{error}</Text> : null}
        {listo ? (
          <>
            <View style={vistas.aviso}><IconoCostura nombre="aguja" size={18} color={tema.titulo} /><Text style={vistas.avisoTexto}>{listo}</Text></View>
            <BotonMarca onPress={() => router.replace("/login")} accessibilityLabel="Ir a iniciar sesión">Iniciar sesión</BotonMarca>
          </>
        ) : !enviado ? (
          <>
            <CampoMarca etiqueta="Correo electrónico" icono="aguja" placeholder="Correo de la administradora" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="emailAddress" value={email} onChangeText={setEmail} accessibilityLabel="Correo electrónico" returnKeyType="send" onSubmitEditing={() => void pedirEnlace()} />
            <BotonMarca onPress={() => void pedirEnlace()} cargando={cargando} disabled={!email.trim()} accessibilityLabel="Enviar enlace">{cargando ? "Enviando…" : "Enviar enlace"}</BotonMarca>
          </>
        ) : (
          <>
            <View style={vistas.aviso}><IconoCostura nombre="aguja" size={18} color={tema.titulo} /><Text style={vistas.avisoTexto}>{enviado}</Text></View>
            <Text style={estilos.texto}>Abre el enlace del correo (se abre en el navegador) o cópialo y pégalo aquí para crear tu contraseña nueva en la app.</Text>
            <CampoMarca etiqueta="Enlace del correo" icono="aguja" placeholder="https://…" autoCapitalize="none" autoCorrect={false} value={enlace} onChangeText={setEnlace} accessibilityLabel="Enlace del correo" />
            {campoClave("Nueva contraseña", nueva, setNueva)}
            {campoClave("Confirmar nueva contraseña", confirmar, setConfirmar)}
            <BotonMarca onPress={() => void guardar()} cargando={cargando} disabled={!enlace.trim() || nueva.length < 10} accessibilityLabel="Guardar contraseña">{cargando ? "Guardando…" : "Guardar contraseña"}</BotonMarca>
            <Text style={estilos.nota}>Mínimo 10 caracteres. El enlace vence en 30 minutos y solo sirve una vez.</Text>
          </>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel="Volver al inicio de sesión" onPress={() => router.replace("/login")} hitSlop={8}>
          <Text style={vistas.enlace}>Volver al inicio de sesión</Text>
        </Pressable>
      </View>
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
});
