import { useCallback, useState } from "react";
import { Text, View } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import { listarUsuarios, type UsuarioTaller } from "../../src/api/admin";
import { useSesionAdmin } from "../../src/auth/useSesionAdmin";
import { Paginacion, VolverResumen, vistasLista } from "../../src/components/ListaAdmin";
import { ChipMarca } from "../../src/components/Marca";
import { PantallaAdmin } from "../../src/components/PantallaAdmin";
import { estilos } from "../../src/theme/estilos";
import { marca, tema } from "../../src/theme/marca";

const ROL: Record<UsuarioTaller["rol"], { texto: string; fondo: string }> = {
  administradora: { texto: "Administradora", fondo: marca.lila },
  recepcionista: { texto: "Recepcionista", fondo: marca.celestePastel },
  costurera: { texto: "Costurera", fondo: marca.rosaPastel },
};

/** Usuarios del taller (consulta; las cuentas se crean y editan en AdminWeb). */
export default function UsuariosAdmin() {
  const [usuarios, setUsuarios] = useState<UsuarioTaller[]>([]);
  const [pagina, setPagina] = useState(1);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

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

  const { error } = useSesionAdmin(cargar);
  const aviso = errorCarga ?? error;

  return (
    <PantallaAdmin activa="resumen" titulo="Usuarios del taller" descripcion={`${total} cuenta${total === 1 ? "" : "s"}. Crear, editar o desactivar se hace desde AdminWeb.`}>
      <VolverResumen />
      {aviso ? <Text accessibilityRole="alert" style={estilos.error}>{aviso}</Text> : null}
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
            </View>
          ))}
        </View>
      ) : null}
      <Paginacion pagina={pagina} total={total} alCambiar={(n) => { setPagina(n); setCargando(true); }} />
    </PantallaAdmin>
  );
}
