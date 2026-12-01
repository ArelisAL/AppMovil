import { useEffect, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";

import { BotonMarca, CampoMarca, ChipMarca, IconoCostura } from "../src/components/Marca";
import apiAuth, { mensajeDeError, type PerfilMovil } from "../src/api/auth";
import { cerrarSesion, guardarTokens, leerTokens, marcarUso } from "../src/auth/sesion";
import type { NombreIcono } from "../src/components/Iconos";
import { estilos } from "../src/theme/estilos";
import { espacio, marca, radio, tema, tipo } from "../src/theme/marca";

/** Perfiles de la app (igual que «¿Cómo ingresas?» de la web, sin recepción). */
const PERFILES: { valor: PerfilMovil; nombre: string; detalle: string; icono: NombreIcono; acceso: string; instruccion: string }[] = [
  { valor: "administradora", nombre: "Administración", detalle: "Gestión del taller", icono: "tijeras", acceso: "Acceso de administradora", instruccion: "Ingresa con tu cuenta de administradora para gestionar el taller." },
  { valor: "costurera", nombre: "Costura", detalle: "Mis pedidos asignados", icono: "aguja", acceso: "Acceso de costurera", instruccion: "Usa las credenciales que te entregó la administradora." },
];

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [eleccion, setEleccion] = useState<PerfilMovil>("administradora");
  const [perfil, setPerfil] = useState<PerfilMovil | null>(null);
  const opcionElegida = PERFILES.find((p) => p.valor === (perfil ?? eleccion)) ?? PERFILES[0];

  useEffect(() => {
    void (async () => {
      const { acceso } = await leerTokens();
      if (acceso) router.replace("/");
    })();
  }, []);

  const iniciarSesion = async (): Promise<void> => {
    if (!perfil) return;
    setCargando(true);
    setError(null);
    try {
      const { access, refresh } = await apiAuth.login(email, contrasena);
      await guardarTokens(access, refresh);
      const usuario = await apiAuth.yo();
      if (!usuario.activo || usuario.rol !== perfil) {
        await cerrarSesion();
        setError("El perfil elegido no coincide con tu cuenta. Selecciona tu perfil e inténtalo de nuevo.");
      } else if (usuario["debe_cambiar_contraseña"]) {
        router.replace("/cambiar-contrasena");
      } else {
        router.replace(perfil === "administradora" ? "/admin" : "/");
      }
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setCargando(false);
      marcarUso();
    }
  };

  return (
    <KeyboardAvoidingView style={vistas.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={[estilos.contenedor, vistas.scroll]} keyboardShouldPersistTaps="handled">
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
          <Text style={vistas.saludo}>¡Bienvenida!</Text>
          <Text style={estilos.texto}>{opcionElegida.instruccion}</Text>
          {error ? <Text accessibilityRole="alert" style={estilos.error}>{error}</Text> : null}

          <CampoMarca etiqueta="Correo electrónico" icono="aguja" placeholder="Escribe tu correo" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="emailAddress" value={email} onChangeText={setEmail} accessibilityLabel="Correo electrónico" returnKeyType="next" />

          <CampoMarca etiqueta="Contraseña" icono="aguja" placeholder="Escribe tu contraseña" textContentType="password" secureTextEntry={!mostrarContrasena} value={contrasena} onChangeText={setContrasena} accessibilityLabel="Contraseña" returnKeyType="go" onSubmitEditing={() => void iniciarSesion()} accion={
            <Pressable accessibilityRole="button" accessibilityLabel={mostrarContrasena ? "Ocultar contraseña" : "Mostrar contraseña"} onPress={() => setMostrarContrasena((visible) => !visible)} hitSlop={8} style={vistas.mostrar}>
              <Text style={vistas.mostrarTexto}>{mostrarContrasena ? "Ocultar" : "Mostrar"}</Text>
            </Pressable>
          } />

          <BotonMarca onPress={() => void iniciarSesion()} cargando={cargando} accessibilityLabel="Iniciar sesión">{cargando ? "Iniciando…" : "Iniciar sesión"}</BotonMarca>
          <View style={vistas.privacidad}><IconoCostura nombre="carrete" size={16} color={tema.titulo} /><Text style={[estilos.nota, vistas.privacidadTexto]}>Tu sesión se protege en este dispositivo.</Text></View>
        </View>
        )}
        <Text style={vistas.pie}>Fran-Costuras  ·  Diseña · Cose · Crea</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const vistas = StyleSheet.create({
  flex: { flex: 1, backgroundColor: tema.fondo },
  scroll: { alignItems: "center" },
  hero: { width: "100%", maxWidth: 430, alignItems: "center", gap: 8 },
  logoCaja: { width: 210, height: 140, borderRadius: 24, backgroundColor: marca.blanco, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  logo: { width: 210, height: 140 },
  centrado: { textAlign: "center" },
  formulario: { maxWidth: 430, gap: espacio.lista },
  saludo: { ...tipo.subtitulo, color: tema.titulo },
  mostrar: { paddingVertical: 8, paddingLeft: 4 },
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
  pie: { width: "100%", maxWidth: 430, fontSize: 12, lineHeight: 16, fontWeight: "700", letterSpacing: 0.48, color: tema.encabezado },
});
