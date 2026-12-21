import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

import { BotonMarca, CampoMarca, IconoCostura } from "../src/components/Marca";
import { BotonVerContrasena } from "../src/components/BotonVerContrasena";
import { PantallaConTeclado } from "../src/components/PantallaConTeclado";
import apiAuth, { esSolicitudEnviada, inicioDelRol, mensajeDeError, type SolicitudEnviada } from "../src/api/auth";
import { cerrarSesion, guardarTokens, marcarUso } from "../src/auth/sesion";
import { credencialDeGoogle, ErrorGoogle, googleDisponible } from "../src/auth/google";
import { estilos } from "../src/theme/estilos";
import { espacio, marca, radio, tema, tipo } from "../src/theme/marca";

/**
 * «Crear cuenta» del cliente (pedido de Arelis, 08/12/2026), igual que el
 * portal del Frontend: con correo y contraseña, o con Google (solo clientes).
 * Desde el 08/12/2026 toda cuenta nueva queda «en revisión» hasta que
 * recepción la apruebe (Recepción → Cuentas nuevas); aquí solo se avisa.
 */
export default function CrearCuentaScreen() {
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [confirmacion, setConfirmacion] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enRevision, setEnRevision] = useState<string | null>(null);

  const entrar = async (obtenerTokens: () => Promise<{ access: string; refresh: string } | SolicitudEnviada | null>): Promise<void> => {
    setCargando(true);
    setError(null);
    try {
      const tokens = await obtenerTokens();
      if (!tokens) return; // Se canceló el selector de Google.
      if (esSolicitudEnviada(tokens)) {
        setEnRevision(tokens.detalle);
        return;
      }
      await guardarTokens(tokens.access, tokens.refresh);
      const usuario = await apiAuth.yo();
      if (usuario.rol !== "cliente" || !usuario.activo) {
        await cerrarSesion();
        setError("El acceso con Google es solo para clientes. El personal del taller entra con su correo y contraseña.");
        return;
      }
      router.replace(inicioDelRol("cliente") ?? "/");
    } catch (e) {
      setError(e instanceof ErrorGoogle ? e.message : mensajeDeError(e));
    } finally {
      setCargando(false);
      marcarUso();
    }
  };

  const crearConCorreo = (): Promise<void> => {
    if (!nombre.trim() || !email.trim()) {
      setError("Escribe tu nombre y tu correo.");
      return Promise.resolve();
    }
    if (contrasena.length < 10) {
      setError("La contraseña debe tener al menos 10 caracteres.");
      return Promise.resolve();
    }
    if (contrasena !== confirmacion) {
      setError("Las dos contraseñas no coinciden.");
      return Promise.resolve();
    }
    return entrar(() => apiAuth.registrarCliente(nombre.trim(), email.trim(), contrasena));
  };

  const crearConGoogle = (): Promise<void> =>
    entrar(async () => {
      const credencial = await credencialDeGoogle();
      return credencial ? apiAuth.loginConGoogle(credencial) : null;
    });

  if (enRevision) {
    return (
      <PantallaConTeclado contentContainerStyle={[estilos.contenedor, vistas.scroll]}>
        <View style={[estilos.tarjetaBlanca, vistas.formulario]} accessibilityLabel="Cuenta en revisión">
          <View style={[vistas.iconoCaja, vistas.iconoRevision]}><IconoCostura nombre="calendario" size={24} color={tema.titulo} /></View>
          <Text style={estilos.titulo}>Tu cuenta está en revisión</Text>
          <Text accessibilityRole="alert" style={estilos.texto}>{enRevision}</Text>
          <Text style={estilos.nota}>Recepción del taller revisa cada cuenta nueva. Cuando la apruebe podrás iniciar sesión con el mismo correo o con Google.</Text>
          <BotonMarca onPress={() => router.replace("/login")} accessibilityLabel="Volver a iniciar sesión">Volver a iniciar sesión</BotonMarca>
        </View>
      </PantallaConTeclado>
    );
  }

  return (
    <PantallaConTeclado contentContainerStyle={[estilos.contenedor, vistas.scroll]} desplazarAlFinal>
      <View style={vistas.cabecera}>
        <View style={vistas.iconoCaja}><IconoCostura nombre="prenda" size={24} color={tema.titulo} /></View>
        <Text style={estilos.titulo}>Crear mi cuenta</Text>
        <Text style={estilos.texto}>Sigue tus pedidos, revisa tus medidas y pide cotizaciones desde tu espacio de cliente.</Text>
      </View>

      <View style={[estilos.tarjetaBlanca, vistas.formulario]}>
        {error ? <Text accessibilityRole="alert" style={estilos.error}>{error}</Text> : null}
        {googleDisponible() ? (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel="Registrarme con Google" disabled={cargando} onPress={() => void crearConGoogle()} style={({ pressed }) => [vistas.google, (pressed || cargando) && vistas.googlePresionado]}>
              <Text style={vistas.googleG} accessibilityElementsHidden importantForAccessibility="no">G</Text>
              <Text style={vistas.googleTexto}>Registrarme con Google</Text>
            </Pressable>
            <Text style={[estilos.nota, vistas.centrado]}>o con tu correo</Text>
          </>
        ) : null}

        <CampoMarca etiqueta="Nombre completo" icono="persona" placeholder="Escribe tu nombre" autoCapitalize="words" textContentType="name" value={nombre} onChangeText={setNombre} accessibilityLabel="Nombre completo" maxLength={100} returnKeyType="next" />
        <CampoMarca etiqueta="Correo electrónico" icono="aguja" placeholder="Escribe tu correo" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="emailAddress" value={email} onChangeText={setEmail} accessibilityLabel="Correo electrónico" returnKeyType="next" />
        <CampoMarca etiqueta="Contraseña" ayuda="Mínimo 10 caracteres." icono="aguja" placeholder="Crea tu contraseña" textContentType="newPassword" secureTextEntry={!mostrar} value={contrasena} onChangeText={setContrasena} accessibilityLabel="Contraseña" returnKeyType="next" accion={
          <BotonVerContrasena visible={mostrar} onPress={() => setMostrar((visible) => !visible)} />
        } />
        <CampoMarca etiqueta="Repite la contraseña" icono="aguja" placeholder="Repite tu contraseña" textContentType="newPassword" secureTextEntry={!mostrar} value={confirmacion} onChangeText={setConfirmacion} accessibilityLabel="Repite la contraseña" returnKeyType="go" onSubmitEditing={() => void crearConCorreo()} />

        <BotonMarca onPress={() => void crearConCorreo()} cargando={cargando} accessibilityLabel="Crear cuenta">{cargando ? "Creando tu cuenta…" : "Crear cuenta"}</BotonMarca>
        <Pressable accessibilityRole="button" accessibilityLabel="Ya tengo cuenta, iniciar sesión" onPress={() => router.replace("/login")} hitSlop={8}>
          <Text style={[estilos.nota, vistas.centrado]}>¿Ya tienes cuenta? <Text style={vistas.enlace}>Iniciar sesión</Text></Text>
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
  iconoRevision: { backgroundColor: marca.amarilloSuave },
  centrado: { textAlign: "center" },
  enlace: { ...tipo.etiqueta, color: tema.titulo },
  google: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, borderRadius: 999, borderWidth: 1, borderColor: marca.lila, backgroundColor: marca.blanco, paddingHorizontal: 16 },
  googlePresionado: { backgroundColor: marca.blancoLavanda },
  googleG: { fontSize: 18, fontWeight: "700", color: tema.titulo },
  googleTexto: { ...tipo.etiqueta, color: tema.texto },
});
