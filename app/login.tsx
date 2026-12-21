import { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

import { BotonMarca, CampoMarca, ChipMarca, IconoCostura } from "../src/components/Marca";
import { BotonVerContrasena } from "../src/components/BotonVerContrasena";
import { PantallaConTeclado } from "../src/components/PantallaConTeclado";
import apiAuth, { esSolicitudEnviada, inicioDelRol, mensajeDeError, type PerfilMovil, type SolicitudEnviada } from "../src/api/auth";
import { cerrarSesion, guardarTokens, leerTokens, marcarUso } from "../src/auth/sesion";
import { credencialDeGoogle, ErrorGoogle, googleDisponible } from "../src/auth/google";
import type { NombreIcono } from "../src/components/Iconos";
import { estilos } from "../src/theme/estilos";
import { espacio, marca, radio, tema, tipo } from "../src/theme/marca";

/** Perfiles de la app (igual que «¿Cómo ingresas?» de la web). */
const PERFILES: { valor: PerfilMovil; nombre: string; detalle: string; icono: NombreIcono; acceso: string; instruccion: string }[] = [
  { valor: "administradora", nombre: "Administración", detalle: "Gestión del taller", icono: "tijeras", acceso: "Acceso de administradora", instruccion: "Ingresa con tu cuenta de administradora para gestionar el taller." },
  { valor: "recepcionista", nombre: "Recepción", detalle: "Clientes, pedidos y entregas", icono: "persona", acceso: "Acceso de recepción", instruccion: "Usa las credenciales que te entregó la administradora." },
  { valor: "costurera", nombre: "Costura", detalle: "Mis pedidos asignados", icono: "aguja", acceso: "Acceso de costurera", instruccion: "Usa las credenciales que te entregó la administradora." },
  // Portal del cliente (07/12/2026), igual que en el Frontend.
  { valor: "cliente", nombre: "Cliente", detalle: "Mis pedidos y saldo", icono: "prenda", acceso: "Portal del cliente", instruccion: "Entra con tu correo y contraseña o con Google. ¿Primera vez? Crea tu cuenta." },
];

/** Perfiles que recuperan su contraseña por correo (el resto la pide a la administradora). */
const CON_RECUPERACION: PerfilMovil[] = ["administradora", "cliente"];

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [eleccion, setEleccion] = useState<PerfilMovil>("administradora");
  const [perfil, setPerfil] = useState<PerfilMovil | null>(null);
  const opcionElegida = PERFILES.find((p) => p.valor === (perfil ?? eleccion)) ?? PERFILES[0];

  useEffect(() => {
    void (async () => {
      const { acceso } = await leerTokens();
      if (acceso) router.replace("/");
    })();
  }, []);

  const completarAcceso = async (obtenerTokens: () => Promise<{ access: string; refresh: string } | SolicitudEnviada | null>): Promise<void> => {
    if (!perfil) return;
    setCargando(true);
    setError(null);
    setAviso(null);
    try {
      const tokens = await obtenerTokens();
      if (!tokens) return; // Se canceló el selector de Google.
      if (esSolicitudEnviada(tokens)) {
        // Cuenta nueva con Google: queda en revisión hasta que recepción la apruebe.
        setAviso(tokens.detalle);
        return;
      }
      await guardarTokens(tokens.access, tokens.refresh);
      const usuario = await apiAuth.yo();
      if (!usuario.activo || usuario.rol !== perfil) {
        await cerrarSesion();
        setError("El perfil elegido no coincide con tu cuenta. Selecciona tu perfil e inténtalo de nuevo.");
      } else if (usuario["debe_cambiar_contraseña"]) {
        router.replace("/cambiar-contrasena");
      } else {
        router.replace(inicioDelRol(perfil) ?? "/");
      }
    } catch (e) {
      setError(e instanceof ErrorGoogle ? e.message : mensajeDeError(e));
    } finally {
      setCargando(false);
      marcarUso();
    }
  };

  const iniciarSesion = (): Promise<void> => completarAcceso(() => apiAuth.login(email, contrasena));

  const iniciarConGoogle = (): Promise<void> =>
    completarAcceso(async () => {
      const credencial = await credencialDeGoogle();
      return credencial ? apiAuth.loginConGoogle(credencial) : null;
    });

  return (
    <PantallaConTeclado contentContainerStyle={[estilos.contenedor, vistas.scroll]} desplazarAlFinal>
        <View style={vistas.hero}>
          <View style={vistas.logoCaja}>
            <Image source={require("../assets/logo-fran-costuras.png")} style={vistas.logo} resizeMode="contain" accessible accessibilityLabel="Fran-Costuras — Diseña, Cose, Crea" />
          </View>
          <Text style={[estilos.titulo, vistas.centrado]}>Tu taller, en orden</Text>
          <Text style={[estilos.texto, vistas.centrado]}>{perfil ? "Ingresa a tu espacio de trabajo y continúa creando." : "Elige tu perfil para entrar a tu espacio."}</Text>
        </View>

        {!perfil ? (
          <View style={[estilos.tarjetaBlanca, vistas.formulario]}>
            <Text style={vistas.saludo}>¿Cómo ingresas?</Text>
            <Text style={estilos.texto}>Selecciona el espacio que corresponde a tu cuenta.</Text>
            <View accessibilityRole="radiogroup" style={vistas.perfiles}>
              {PERFILES.map((opcion) => {
                const activo = opcion.valor === eleccion;
                return (
                  <Pressable
                    key={opcion.valor}
                    accessibilityRole="radio"
                    accessibilityLabel={`${opcion.nombre} · ${opcion.detalle}`}
                    accessibilityState={{ checked: activo }}
                    onPress={() => setEleccion(opcion.valor)}
                    style={[vistas.perfil, activo && vistas.perfilActivo]}
                  >
                    <View style={[vistas.perfilSello, { backgroundColor: activo ? marca.lila : marca.rosaPastel }]}>
                      <IconoCostura nombre={opcion.icono} size={20} />
                    </View>
                    <View style={vistas.perfilTexto}>
                      <Text style={[vistas.perfilNombre, activo && { color: tema.titulo }]}>{opcion.nombre}</Text>
                      <Text style={estilos.nota}>{opcion.detalle}</Text>
                    </View>
                    <View style={[vistas.radio, activo && vistas.radioActivo]}>{activo ? <View style={vistas.radioPunto} /> : null}</View>
                  </Pressable>
                );
              })}
            </View>
            <BotonMarca onPress={() => { setPerfil(eleccion); setError(null); }} accessibilityLabel={`Continuar como ${opcionElegida.nombre}`}>{`Continuar como ${opcionElegida.nombre}`}</BotonMarca>
            <View style={vistas.privacidad}><IconoCostura nombre="carrete" size={16} color={tema.titulo} /><Text style={[estilos.nota, vistas.privacidadTexto]}>Al iniciar sesión, el perfil se confirma con tu cuenta.</Text></View>
          </View>
        ) : (
        <View style={[estilos.tarjetaBlanca, vistas.formulario]}>
          <View style={vistas.perfilElegido}>
            <ChipMarca icono={opcionElegida.icono}>{opcionElegida.acceso}</ChipMarca>
            <Pressable accessibilityRole="button" accessibilityLabel="Cambiar perfil" onPress={() => { setPerfil(null); setError(null); }} hitSlop={8}>
              <Text style={vistas.mostrarTexto}>Cambiar</Text>
            </Pressable>
          </View>
          <Text style={vistas.saludo}>{perfil === "cliente" ? "¡Hola!" : "¡Bienvenida!"}</Text>
          <Text style={estilos.texto}>{opcionElegida.instruccion}</Text>
          {error ? <Text accessibilityRole="alert" style={estilos.error}>{error}</Text> : null}
          {aviso ? <Text accessibilityRole="alert" style={vistas.aviso}>Tu cuenta está en revisión. {aviso}</Text> : null}

          <CampoMarca etiqueta="Correo electrónico" icono="aguja" placeholder="Escribe tu correo" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="emailAddress" value={email} onChangeText={setEmail} accessibilityLabel="Correo electrónico" returnKeyType="next" />

          <CampoMarca etiqueta="Contraseña" icono="aguja" placeholder="Escribe tu contraseña" textContentType="password" secureTextEntry={!mostrarContrasena} value={contrasena} onChangeText={setContrasena} accessibilityLabel="Contraseña" returnKeyType="go" onSubmitEditing={() => void iniciarSesion()} accion={
            <BotonVerContrasena visible={mostrarContrasena} onPress={() => setMostrarContrasena((visible) => !visible)} />
          } />

          <BotonMarca onPress={() => void iniciarSesion()} cargando={cargando} accessibilityLabel="Iniciar sesión">{cargando ? "Iniciando…" : "Iniciar sesión"}</BotonMarca>
          {perfil === "cliente" && googleDisponible() ? (
            <>
              <Text style={[estilos.nota, vistas.centrado]}>o continúa con</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Iniciar sesión con Google" disabled={cargando} onPress={() => void iniciarConGoogle()} style={({ pressed }) => [vistas.google, (pressed || cargando) && vistas.googlePresionado]}>
                <Text style={vistas.googleG} accessibilityElementsHidden importantForAccessibility="no">G</Text>
                <Text style={vistas.googleTexto}>Iniciar sesión con Google</Text>
              </Pressable>
            </>
          ) : null}
          {CON_RECUPERACION.includes(perfil) ? (
            <Pressable accessibilityRole="button" accessibilityLabel="¿Olvidaste tu contraseña?" onPress={() => router.push({ pathname: "/recuperar-contrasena", params: { perfil } })} hitSlop={8}>
              <Text style={[vistas.mostrarTexto, vistas.centrado]}>¿Olvidaste tu contraseña?</Text>
            </Pressable>
          ) : (
            <Text style={[estilos.nota, vistas.centrado]}>¿Olvidaste tu contraseña? Pide a la administradora que la restablezca.</Text>
          )}
          {perfil === "cliente" ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Crear cuenta" onPress={() => router.push("/crear-cuenta")} hitSlop={8}>
              <Text style={[estilos.nota, vistas.centrado]}>¿Aún no tienes cuenta? <Text style={vistas.mostrarTexto}>Crear cuenta</Text></Text>
            </Pressable>
          ) : null}
          <View style={vistas.privacidad}><IconoCostura nombre="carrete" size={16} color={tema.titulo} /><Text style={[estilos.nota, vistas.privacidadTexto]}>Tu sesión se protege en este dispositivo.</Text></View>
        </View>
        )}
        <Text style={vistas.pie}>Fran-Costuras  ·  Diseña · Cose · Crea</Text>
    </PantallaConTeclado>
  );
}

const vistas = StyleSheet.create({
  aviso: { ...tipo.etiqueta, color: tema.texto, backgroundColor: marca.amarilloSuave, borderColor: marca.rosaIntenso, borderWidth: 1, borderRadius: radio.campo, padding: 12 },
  scroll: { alignItems: "center" },
  hero: { width: "100%", maxWidth: 430, alignItems: "center", gap: 8 },
  logoCaja: { width: 210, height: 140, borderRadius: 24, backgroundColor: marca.blanco, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  logo: { width: 210, height: 140 },
  centrado: { textAlign: "center" },
  formulario: { maxWidth: 430, gap: espacio.lista },
  saludo: { ...tipo.subtitulo, color: tema.titulo },
  mostrarTexto: { ...tipo.etiqueta, color: tema.titulo },
  privacidad: { flexDirection: "row", alignItems: "center", gap: 6 },
  perfiles: { gap: 8 },
  perfil: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: marca.lila, backgroundColor: marca.blanco },
  perfilActivo: { borderWidth: 2, borderColor: marca.moradoOscuro, backgroundColor: marca.blancoLavanda },
  perfilSello: { width: 40, height: 40, borderRadius: radio.campo, alignItems: "center", justifyContent: "center" },
  perfilTexto: { flex: 1, gap: 2 },
  perfilNombre: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: tema.texto },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: marca.lila, alignItems: "center", justifyContent: "center", backgroundColor: marca.blanco },
  radioActivo: { borderColor: marca.moradoOscuro },
  radioPunto: { width: 10, height: 10, borderRadius: 5, backgroundColor: marca.moradoOscuro },
  perfilElegido: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  privacidadTexto: { flex: 1 },
  google: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, borderRadius: 999, borderWidth: 1, borderColor: marca.lila, backgroundColor: marca.blanco, paddingHorizontal: 16 },
  googlePresionado: { backgroundColor: marca.blancoLavanda },
  googleG: { fontSize: 18, fontWeight: "700", color: tema.titulo },
  googleTexto: { ...tipo.etiqueta, color: tema.texto },
  pie: { width: "100%", maxWidth: 430, fontSize: 12, lineHeight: 16, fontWeight: "700", letterSpacing: 0.48, color: tema.encabezado },
});
