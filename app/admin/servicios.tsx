import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import { crearServicio, editarServicio, listarServicios, type CambioServicio, type ServicioCatalogo } from "../../src/api/admin";
import { useSesionAdmin } from "../../src/auth/useSesionAdmin";
import { Paginacion, VolverResumen, vistasLista } from "../../src/components/ListaAdmin";
import { BotonMarca, CampoMarca, ChipMarca } from "../../src/components/Marca";
import { Avisos, Tarjeta } from "../../src/components/Mostrador";
import { PantallaAdmin } from "../../src/components/PantallaAdmin";
import { dinero } from "../../src/components/formato";
import { estilos } from "../../src/theme/estilos";
import { marca, tema, tipo } from "../../src/theme/marca";

const vacio: CambioServicio = { codigo: "", nombre: "", categoria: "", descripcion: "", unidad: "", tarifa_base: null, requiere_valoracion: false, activo: true };

const deServicio = (s: ServicioCatalogo): CambioServicio => ({
  codigo: s.codigo, nombre: s.nombre, categoria: s.categoria, descripcion: s.descripcion, unidad: s.unidad,
  tarifa_base: s.tarifa_base, requiere_valoracion: s.requiere_valoracion, activo: s.activo,
});

/** Servicios y tarifas: crear, editar, activar o desactivar (igual que AdminWeb). */
export default function ServiciosAdmin() {
  const [servicios, setServicios] = useState<ServicioCatalogo[]>([]);
  const [pagina, setPagina] = useState(1);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [formulario, setFormulario] = useState<CambioServicio | null>(null);
  const [edicion, setEdicion] = useState<number | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const datos = await listarServicios(pagina);
      setServicios(datos.results);
      setTotal(datos.count);
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  }, [pagina]);

  const { error } = useSesionAdmin(cargar);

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
    const datos = { ...formulario, tarifa_base: formulario.tarifa_base?.trim().replace(",", ".") || null };
    void ejecutar(async () => {
      if (edicion === null) await crearServicio(datos);
      else await editarServicio(edicion, datos);
      setFormulario(null);
      setEdicion(null);
    }, edicion === null ? "Servicio creado." : "Servicio actualizado.");
  };

  const campo = (clave: "codigo" | "nombre" | "categoria" | "unidad" | "descripcion") => (valor: string) => formulario && setFormulario({ ...formulario, [clave]: valor });

  return (
    <PantallaAdmin activa="resumen" titulo="Servicios y tarifas" descripcion="Catálogo de trabajos del taller. Deja la tarifa vacía mientras no esté aprobada.">
      <VolverResumen />
      <Avisos error={errorCarga ?? error} exito={exito} />
      {formulario ? (
        <Tarjeta icono="servicios" titulo={edicion === null ? "Nuevo servicio" : "Editar servicio"}>
          <CampoMarca etiqueta="Código" autoCapitalize="characters" maxLength={30} value={formulario.codigo} onChangeText={campo("codigo")} accessibilityLabel="Código del servicio" />
          <CampoMarca etiqueta="Nombre" maxLength={150} value={formulario.nombre} onChangeText={campo("nombre")} accessibilityLabel="Nombre del servicio" />
          <CampoMarca etiqueta="Categoría" maxLength={60} value={formulario.categoria} onChangeText={campo("categoria")} accessibilityLabel="Categoría del servicio" />
          <CampoMarca etiqueta="Unidad" placeholder="prenda, metro, hora…" maxLength={30} value={formulario.unidad} onChangeText={campo("unidad")} accessibilityLabel="Unidad del servicio" />
          <CampoMarca etiqueta="Tarifa base" keyboardType="decimal-pad" placeholder="Pendiente de configurar" value={formulario.tarifa_base ?? ""} onChangeText={(t) => setFormulario({ ...formulario, tarifa_base: t })} accessibilityLabel="Tarifa base" />
          <CampoMarca etiqueta="Descripción" multiline maxLength={1000} value={formulario.descripcion} onChangeText={campo("descripcion")} accessibilityLabel="Descripción del servicio" style={{ minHeight: 70, textAlignVertical: "top" }} />
          <View style={vistas.opciones}>
            <Pressable accessibilityRole="checkbox" accessibilityLabel="Requiere valoración" accessibilityState={{ checked: formulario.requiere_valoracion }} onPress={() => setFormulario({ ...formulario, requiere_valoracion: !formulario.requiere_valoracion })} style={[estilos.chip, vistas.opcion, formulario.requiere_valoracion && vistas.opcionActiva]}>
              <Text style={estilos.chipTexto}>{formulario.requiere_valoracion ? "✓ " : ""}Requiere valoración</Text>
            </Pressable>
            <Pressable accessibilityRole="checkbox" accessibilityLabel="Activo" accessibilityState={{ checked: formulario.activo }} onPress={() => setFormulario({ ...formulario, activo: !formulario.activo })} style={[estilos.chip, vistas.opcion, formulario.activo && vistas.opcionActiva]}>
              <Text style={estilos.chipTexto}>{formulario.activo ? "✓ " : ""}Activo</Text>
            </Pressable>
          </View>
          <BotonMarca onPress={guardar} cargando={guardando} disabled={!formulario.codigo.trim() || !formulario.nombre.trim()} accessibilityLabel="Guardar servicio">Guardar</BotonMarca>
          <BotonMarca secundario onPress={() => { setFormulario(null); setEdicion(null); }} accessibilityLabel="Cancelar">Cancelar</BotonMarca>
        </Tarjeta>
      ) : (
        <BotonMarca onPress={() => { setFormulario(vacio); setEdicion(null); setExito(null); }} accessibilityLabel="Nuevo servicio">Nuevo servicio</BotonMarca>
      )}
      {cargando ? <Text style={estilos.texto}>Cargando servicios…</Text> : null}
      {!cargando && servicios.length === 0 ? <Text style={estilos.texto}>Aún no hay servicios registrados.</Text> : null}
      {servicios.length > 0 ? (
        <View style={vistasLista.lista}>
          {servicios.map((s, i) => (
            <View key={s.id} style={[vistasLista.fila, i === servicios.length - 1 && vistasLista.filaUltima]} accessibilityLabel={`Servicio ${s.nombre}`}>
              <View style={vistasLista.linea}>
                <Text style={vistasLista.titulo}>{s.nombre}</Text>
                <ChipMarca fondo={s.activo ? marca.verdeMenta : marca.blancoLavanda}>{s.activo ? "Activo" : "Inactivo"}</ChipMarca>
              </View>
              <Text style={estilos.nota}>{s.codigo} · {s.categoria} · por {s.unidad}</Text>
              <Text style={estilos.texto}>
                {s.tarifa_base !== null ? `Tarifa base ${dinero(s.tarifa_base)}` : "Tarifa por configurar"}
                {s.requiere_valoracion ? " · requiere valoración" : ""}
              </Text>
              {s.descripcion ? <Text style={estilos.nota}>{s.descripcion}</Text> : null}
              <View style={vistas.acciones}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Editar ${s.nombre}`} onPress={() => { setFormulario(deServicio(s)); setEdicion(s.id); setExito(null); }} hitSlop={6}>
                  <Text style={vistas.enlace}>Editar</Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`${s.activo ? "Desactivar" : "Activar"} ${s.nombre}`} disabled={guardando} onPress={() => void ejecutar(async () => { await editarServicio(s.id, { activo: !s.activo }); }, s.activo ? "Servicio desactivado." : "Servicio activado.")} hitSlop={6}>
                  <Text style={s.activo ? vistas.peligro : vistas.enlace}>{s.activo ? "Desactivar" : "Activar"}</Text>
                </Pressable>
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
  opciones: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  opcion: { backgroundColor: marca.blanco, borderWidth: 1, borderColor: marca.lila },
  opcionActiva: { backgroundColor: marca.lila, borderColor: marca.moradoOscuro },
  acciones: { flexDirection: "row", gap: 18, paddingTop: 4 },
  enlace: { ...tipo.etiqueta, color: tema.titulo },
  peligro: { ...tipo.etiqueta, color: tema.error },
});
