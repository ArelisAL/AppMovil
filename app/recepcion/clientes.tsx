import { router } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import { crearCliente, listarClientes, type Cliente } from "../../src/api/mostrador";
import { useSesionPersonal } from "../../src/auth/useSesionPersonal";
import { FormularioCliente, clienteVacio, type FormCliente } from "../../src/components/FormularioCliente";
import { Paginacion, vistasLista } from "../../src/components/ListaAdmin";
import { BotonMarca, CampoMarca, IconoCostura } from "../../src/components/Marca";
import { Avisos, Tarjeta } from "../../src/components/Mostrador";
import { PantallaMostrador } from "../../src/components/PantallaAdmin";
import { estilos } from "../../src/theme/estilos";

/** Clientes (recepción y administradora): buscar, registrar y abrir la ficha. */
export default function ClientesRecepcion() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [busqueda, setBusqueda] = useState("");
  const [buscado, setBuscado] = useState("");
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [registrando, setRegistrando] = useState(false);
  const [nuevo, setNuevo] = useState<FormCliente>(clienteVacio);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const datos = await listarClientes(buscado, pagina);
      setClientes(datos.results);
      setTotal(datos.count);
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  }, [buscado, pagina]);

  const { usuario, error } = useSesionPersonal(["recepcionista", "administradora"], cargar);

  const buscar = () => { setBuscado(busqueda); setPagina(1); setCargando(true); };

  const guardar = async () => {
    setGuardando(true);
    setErrorCarga(null);
    setExito(null);
    try {
      const creado = await crearCliente({ ...nuevo, nombre: nuevo.nombre.trim(), telefono: nuevo.telefono.trim(), correo: nuevo.correo.trim() });
      setClientes((actuales) => [creado, ...actuales]);
      setTotal((t) => t + 1);
      setNuevo(clienteVacio);
      setRegistrando(false);
      setExito(`Cliente ${creado.nombre} registrado.`);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <PantallaMostrador rol={usuario?.rol} recepcion="clientes" admin="resumen" titulo="Clientes" descripcion="Registra, corrige o elimina clientes. Las medidas las toma la costurera desde el pedido.">
      <Avisos error={errorCarga ?? error} exito={exito} />
      {registrando ? (
        <Tarjeta icono="persona" titulo="Registrar cliente">
          <Text style={estilos.nota}>Solo pedimos los datos necesarios. El teléfono y el correo no se pueden repetir.</Text>
          <FormularioCliente valor={nuevo} alCambiar={setNuevo} />
          <BotonMarca onPress={() => void guardar()} cargando={guardando} disabled={!nuevo.nombre.trim()} accessibilityLabel="Guardar cliente">Guardar cliente</BotonMarca>
          <BotonMarca secundario onPress={() => { setRegistrando(false); setNuevo(clienteVacio); }} accessibilityLabel="Cancelar registro">Cancelar</BotonMarca>
        </Tarjeta>
      ) : (
        <BotonMarca onPress={() => { setRegistrando(true); setExito(null); }} accessibilityLabel="Registrar cliente">Registrar cliente</BotonMarca>
      )}

      <CampoMarca
        icono="buscar"
        placeholder="Nombre, teléfono o correo"
        accessibilityLabel="Buscar cliente"
        value={busqueda}
        onChangeText={setBusqueda}
        returnKeyType="search"
        onSubmitEditing={buscar}
        accion={<Pressable accessibilityRole="button" accessibilityLabel="Buscar" hitSlop={6} onPress={buscar}><Text style={vistasLista.enlace}>Buscar</Text></Pressable>}
      />
      <Text style={estilos.nota}>{total} cliente{total === 1 ? "" : "s"}</Text>
      {cargando ? <Text style={estilos.texto}>Cargando clientes…</Text> : null}
      {!cargando && clientes.length === 0 ? <Text style={estilos.texto}>{buscado ? "Ningún cliente coincide con la búsqueda." : "Aún no hay clientes registrados."}</Text> : null}
      {clientes.length > 0 ? (
        <View style={vistasLista.lista}>
          {clientes.map((c, i) => (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              accessibilityLabel={`Ver ficha de ${c.nombre}`}
              onPress={() => router.push({ pathname: "/recepcion/cliente/[id]", params: { id: String(c.id) } })}
              style={[vistasLista.fila, i === clientes.length - 1 && vistasLista.filaUltima]}
            >
              <View style={vistasLista.linea}>
                <Text style={vistasLista.titulo}>{c.nombre}</Text>
                <IconoCostura nombre="flecha" size={16} />
              </View>
              <Text style={estilos.nota}>{[c.telefono, c.correo, c.genero_nombre].filter(Boolean).join(" · ") || "Sin datos de contacto"}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <Paginacion pagina={pagina} total={total} alCambiar={(n) => { setPagina(n); setCargando(true); }} />
    </PantallaMostrador>
  );
}
