import { useCallback, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import { crearUsuario, desactivarUsuario, editarUsuario, listarUsuarios, restablecerContrasenaUsuario, type UsuarioTaller } from "../../src/api/admin";
import { useSesionAdmin } from "../../src/auth/useSesionAdmin";
import { BotonVerContrasena } from "../../src/components/BotonVerContrasena";
import { Paginacion, VolverResumen, vistasLista } from "../../src/components/ListaAdmin";
import { BotonMarca, CampoMarca, ChipMarca } from "../../src/components/Marca";
import { Avisos, Tarjeta } from "../../src/components/Mostrador";
import { PantallaAdmin } from "../../src/components/PantallaAdmin";
import { estilos } from "../../src/theme/estilos";
import { marca, tema, tipo } from "../../src/theme/marca";

type Rol = UsuarioTaller["rol"];

const ROL: Record<Rol, { texto: string; fondo: string }> = {
  administradora: { texto: "Administradora", fondo: marca.lila },
  recepcionista: { texto: "Recepcionista", fondo: marca.celestePastel },
  costurera: { texto: "Costurera", fondo: marca.rosaPastel },
};
const ROLES = Object.keys(ROL) as Rol[];

type Formulario = { nombre: string; email: string; rol: Rol; password: string };
const vacio: Formulario = { nombre: "", email: "", rol: "costurera", password: "" };

/** Usuarios del taller: crear, editar y desactivar cuentas (igual que AdminWeb). */
export default function UsuariosAdmin() {
  const [usuarios, setUsuarios] = useState<UsuarioTaller[]>([]);
  const [pagina, setPagina] = useState(1);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [formulario, setFormulario] = useState<Formulario | null>(null);
  const [edicion, setEdicion] = useState<number | null>(null);
  const [verContrasena, setVerContrasena] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [restablecer, setRestablecer] = useState<UsuarioTaller | null>(null);
  const [temporal, setTemporal] = useState("");
  const [verTemporal, setVerTemporal] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const datos = await listarUsuarios(pagina);
      setUsuarios(datos.results);
      setTotal(datos.count);
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  }, [pagina]);

  const { usuario: actual, error } = useSesionAdmin(cargar);

  async function ejecutar(accion: () => Promise<void>, mensaje: string) {
    setGuardando(true);
    setErrorCarga(null);
    setExito(null);
    try {
      await accion();
      await cargar();
      setExito(mensaje);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  }

  const guardar = () => {
    if (!formulario) return;
    const datos = { nombre: formulario.nombre.trim(), email: formulario.email.trim(), rol: formulario.rol };
    void ejecutar(async () => {
      if (edicion === null) await crearUsuario({ ...datos, password: formulario.password });
      else await editarUsuario(edicion, datos);
      setFormulario(null);
      setEdicion(null);
    }, edicion === null ? "Cuenta creada. Comparte la contraseña temporal en persona: deberá cambiarla al entrar." : "Cuenta actualizada.");
  };

  const puedeRestablecer = (u: UsuarioTaller) =>
    u.id !== actual?.id && (u.rol === "recepcionista" || u.rol === "costurera");

  const guardarTemporal = () => {
    if (!restablecer) return;
    const cuenta = restablecer;
    void ejecutar(async () => {
      await restablecerContrasenaUsuario(cuenta.id, temporal);
      setRestablecer(null);
      setTemporal("");
      setVerTemporal(false);
    }, `Contraseña temporal asignada a ${cuenta.nombre}. Compártela en persona: deberá cambiarla al entrar y sus sesiones abiertas se cerraron.`);
  };

  const desactivar = (u: UsuarioTaller) => {
    Alert.alert("Desactivar cuenta", `¿Desactivas la cuenta de ${u.nombre}? Ya no podrá iniciar sesión.`, [
      { text: "Cancelar", style: "cancel" },
      { text: "Desactivar", style: "destructive", onPress: () => void ejecutar(() => desactivarUsuario(u.id), "Cuenta desactivada.") },
    ]);
  };

  return (
    <PantallaAdmin activa="resumen" titulo="Usuarios del taller" descripcion={`${total} cuenta${total === 1 ? "" : "s"}. Crea cuentas con contraseña temporal; cada persona la cambia en su primer ingreso.`}>
      <VolverResumen />
      <Avisos error={errorCarga ?? error} exito={exito} />
      {formulario ? (
        <Tarjeta icono="equipo" titulo={edicion === null ? "Nueva cuenta" : "Editar cuenta"}>
          <CampoMarca etiqueta="Nombre" maxLength={150} value={formulario.nombre} onChangeText={(nombre) => setFormulario({ ...formulario, nombre })} accessibilityLabel="Nombre de la cuenta" />
          <CampoMarca etiqueta="Correo" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} value={formulario.email} onChangeText={(email) => setFormulario({ ...formulario, email })} accessibilityLabel="Correo de la cuenta" />
          <Text style={estilos.etiqueta}>Rol</Text>
          <View style={vistas.roles} accessibilityRole="radiogroup">
            {ROLES.map((r) => (
              <Pressable key={r} accessibilityRole="radio" accessibilityLabel={`Rol ${ROL[r].texto}`} accessibilityState={{ checked: formulario.rol === r }} onPress={() => setFormulario({ ...formulario, rol: r })} style={[estilos.chip, vistas.rol, formulario.rol === r && { backgroundColor: ROL[r].fondo, borderColor: marca.moradoOscuro }]}>
                <Text style={estilos.chipTexto}>{ROL[r].texto}</Text>
              </Pressable>
            ))}
          </View>
          {edicion === null ? (
            <CampoMarca etiqueta="Contraseña temporal" ayuda="Mínimo 10 caracteres." secureTextEntry={!verContrasena} autoCapitalize="none" value={formulario.password} onChangeText={(password) => setFormulario({ ...formulario, password })} accessibilityLabel="Contraseña temporal" accion={<BotonVerContrasena visible={verContrasena} onPress={() => setVerContrasena((v) => !v)} />} />
          ) : null}
          <BotonMarca onPress={guardar} cargando={guardando} disabled={!formulario.nombre.trim() || !formulario.email.trim() || (edicion === null && formulario.password.length < 10)} accessibilityLabel="Guardar cuenta">Guardar</BotonMarca>
          <BotonMarca secundario onPress={() => { setFormulario(null); setEdicion(null); }} accessibilityLabel="Cancelar">Cancelar</BotonMarca>
        </Tarjeta>
      ) : restablecer ? (
        <Tarjeta icono="equipo" titulo={`Restablecer contraseña de ${restablecer.nombre}`}>
          <Text style={estilos.texto}>Asigna una contraseña temporal. {restablecer.nombre} deberá cambiarla en su próximo ingreso.</Text>
          <CampoMarca etiqueta="Nueva contraseña temporal" ayuda="Mínimo 10 caracteres." secureTextEntry={!verTemporal} autoCapitalize="none" value={temporal} onChangeText={setTemporal} accessibilityLabel="Nueva contraseña temporal" accion={<BotonVerContrasena visible={verTemporal} onPress={() => setVerTemporal((v) => !v)} />} />
          <BotonMarca onPress={guardarTemporal} cargando={guardando} disabled={temporal.length < 10} accessibilityLabel="Restablecer contraseña">Restablecer contraseña</BotonMarca>
          <BotonMarca secundario onPress={() => { setRestablecer(null); setTemporal(""); setVerTemporal(false); }} accessibilityLabel="Cancelar restablecimiento">Cancelar</BotonMarca>
        </Tarjeta>
      ) : (
        <BotonMarca onPress={() => { setFormulario(vacio); setEdicion(null); setExito(null); }} accessibilityLabel="Nueva cuenta">Nueva cuenta</BotonMarca>
      )}
      {cargando ? <Text style={estilos.texto}>Cargando usuarios…</Text> : null}
      {usuarios.length > 0 ? (
        <View style={vistasLista.lista}>
          {usuarios.map((u, i) => (
            <View key={u.id} style={[vistasLista.fila, i === usuarios.length - 1 && vistasLista.filaUltima]} accessibilityLabel={`Usuario ${u.nombre}`}>
              <View style={vistasLista.linea}>
                <Text style={vistasLista.titulo}>{u.nombre}</Text>
                <ChipMarca fondo={ROL[u.rol].fondo}>{ROL[u.rol].texto}</ChipMarca>
              </View>
              <View style={vistasLista.linea}>
                <Text style={[estilos.nota, { flex: 1 }]}>{u.email}</Text>
                <View style={[estilos.estado, u.activo ? { backgroundColor: marca.verdeMenta } : { backgroundColor: marca.blanco, borderWidth: 1, borderColor: tema.error }]}>
                  <Text style={[estilos.estadoTexto, !u.activo && { color: tema.error }]}>{u.activo ? "ACTIVA" : "INACTIVA"}</Text>
                </View>
              </View>
              {u.debe_cambiar_contraseña ? <Text style={estilos.nota}>Debe cambiar su contraseña temporal.</Text> : null}
              <View style={vistas.acciones}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Editar ${u.nombre}`} onPress={() => { setFormulario({ nombre: u.nombre, email: u.email, rol: u.rol, password: "" }); setEdicion(u.id); setRestablecer(null); setExito(null); }} hitSlop={6}>
                  <Text style={vistas.enlace}>Editar</Text>
                </Pressable>
                {puedeRestablecer(u) ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Restablecer contraseña de ${u.nombre}`} disabled={guardando} onPress={() => { setRestablecer(u); setFormulario(null); setEdicion(null); setTemporal(""); setExito(null); }} hitSlop={6}>
                    <Text style={vistas.enlace}>Restablecer contraseña</Text>
                  </Pressable>
                ) : null}
                {u.activo && u.id !== actual?.id ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Desactivar ${u.nombre}`} disabled={guardando} onPress={() => desactivar(u)} hitSlop={6}>
                    <Text style={vistas.peligro}>Desactivar</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      ) : null}
      <Paginacion pagina={pagina} total={total} alCambiar={(n) => { setPagina(n); setCargando(true); }} />
    </PantallaAdmin>
  );
}

const vistas = StyleSheet.create({
  roles: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  rol: { backgroundColor: marca.blanco, borderWidth: 1, borderColor: marca.lila },
  acciones: { flexDirection: "row", flexWrap: "wrap", gap: 18, paddingTop: 4 },
  enlace: { ...tipo.etiqueta, color: tema.titulo },
  peligro: { ...tipo.etiqueta, color: tema.error },
});
