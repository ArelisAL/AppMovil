import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Text } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import { crearPedido, listarClientes, listarPrendas, type Cliente, type PrendaCatalogo } from "../../src/api/mostrador";
import { useSesionPersonal } from "../../src/auth/useSesionPersonal";
import { BotonMarca, CampoMarca } from "../../src/components/Marca";
import { Avisos, ListaOpciones, Nota, Tarjeta, Volver } from "../../src/components/Mostrador";
import { PantallaMostrador } from "../../src/components/PantallaAdmin";
import { estilos } from "../../src/theme/estilos";

const hoy = () => new Date().toLocaleDateString("en-CA");

/** Registrar pedido: cliente, prenda, fecha de entrega y descripción (igual que Frontend). */
export default function NuevoPedido() {
  const [busquedaCliente, setBusquedaCliente] = useState("");
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [prendas, setPrendas] = useState<PrendaCatalogo[]>([]);
  const [filtroPrenda, setFiltroPrenda] = useState("");
  const [prenda, setPrenda] = useState<PrendaCatalogo | null>(null);
  const [fecha, setFecha] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [listo, setListo] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setPrendas(await listarPrendas());
      setListo(true);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    }
  }, []);

  const { usuario, error } = useSesionPersonal(["recepcionista", "administradora"], cargar);

  useEffect(() => {
    if (!listo) return;
    let vigente = true;
    listarClientes(busquedaCliente, 1)
      .then((pagina) => { if (vigente) setClientes(pagina.results); })
      .catch((e: unknown) => { if (vigente) setErrorCarga(mensajeDeError(e)); });
    return () => { vigente = false; };
  }, [busquedaCliente, listo]);

  const filtro = filtroPrenda.trim().toLowerCase();
  const prendasFiltradas = filtro ? prendas.filter((p) => `${p.nombre} ${p.categoria}`.toLowerCase().includes(filtro)) : prendas;

  const guardar = async () => {
    if (!cliente || !prenda) return;
    setGuardando(true);
    setErrorCarga(null);
    try {
      const creado = await crearPedido({ cliente: cliente.id, prenda: prenda.id, fecha_entrega: fecha.trim(), descripcion });
      router.replace({ pathname: "/recepcion/pedido/[codigo]", params: { codigo: creado.codigo } });
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <PantallaMostrador rol={usuario?.rol} recepcion="pedidos" admin="pedidos" titulo="Nuevo pedido">
        <Volver texto="Pedidos" ruta="/recepcion/pedidos" />
        <Avisos error={errorCarga ?? error} />
        <Tarjeta icono="persona" titulo="Cliente" meta={cliente ? cliente.nombre : "Sin elegir"}>
          <CampoMarca icono="buscar" placeholder="Nombre, teléfono o correo" accessibilityLabel="Buscar cliente del pedido" value={busquedaCliente} onChangeText={setBusquedaCliente} />
          <ListaOpciones nombreLista="Clientes" opciones={clientes} clave={(c) => c.id} texto={(c) => c.nombre} detalle={(c) => [c.telefono, c.genero_nombre].filter(Boolean).join(" · ")} elegido={cliente?.id ?? null} alElegir={setCliente} vacio="No hay clientes que coincidan. Regístralo en Clientes." max={6} />
        </Tarjeta>
        <Tarjeta icono="prenda" titulo="Prenda" meta={prenda ? prenda.nombre : "Sin elegir"}>
          <CampoMarca icono="buscar" placeholder="Filtra por prenda o categoría" accessibilityLabel="Filtrar prendas" value={filtroPrenda} onChangeText={setFiltroPrenda} />
          <ListaOpciones nombreLista="Prendas" opciones={prendasFiltradas} clave={(p) => p.id} texto={(p) => p.nombre} detalle={(p) => p.categoria} elegido={prenda?.id ?? null} alElegir={setPrenda} vacio="No hay prendas que coincidan." />
        </Tarjeta>
        <Tarjeta icono="calendario" titulo="Entrega y descripción">
          <CampoMarca etiqueta="Fecha de entrega (AAAA-MM-DD)" placeholder={hoy()} keyboardType="numbers-and-punctuation" maxLength={10} value={fecha} onChangeText={setFecha} accessibilityLabel="Fecha de entrega" />
          <CampoMarca etiqueta="Descripción" multiline maxLength={2000} value={descripcion} onChangeText={setDescripcion} accessibilityLabel="Descripción del pedido" style={{ minHeight: 80, textAlignVertical: "top" }} />
          <Nota>La fecha no puede ser anterior a hoy. El código (FC-0000) se genera solo y todo pedido empieza en «Pendiente».</Nota>
        </Tarjeta>
        <BotonMarca onPress={() => void guardar()} cargando={guardando} disabled={!cliente || !prenda || !fecha.trim()} accessibilityLabel="Registrar pedido">Registrar pedido</BotonMarca>
        {!cliente || !prenda || !fecha.trim() ? <Text style={estilos.nota}>Cliente, prenda y fecha son obligatorios.</Text> : null}
    </PantallaMostrador>
  );
}
