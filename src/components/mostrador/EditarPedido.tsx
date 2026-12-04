import { useEffect, useState } from "react";
import { Alert, Text } from "react-native";

import { mensajeDeError } from "../../api/auth";
import {
  asignarCosturera,
  editarPedido,
  eliminarPedido,
  listarClientes,
  listarCosturerasDisponibles,
  listarPrendas,
  type Cliente,
  type CostureraDisponible,
  type PedidoMostrador,
  type PrendaCatalogo,
} from "../../api/mostrador";
import { estilos } from "../../theme/estilos";
import { BotonMarca, CampoMarca } from "../Marca";
import { Avisos, ListaOpciones, Tarjeta } from "../Mostrador";

/**
 * Editar, asignar y eliminar un pedido (igual que «AccionesPedidoRecepcion» de
 * Frontend). La API decide qué se permite: entregado no se edita; prenda,
 * clienta y costurera solo en «Pendiente»; eliminar solo «Pendiente» sin abonos.
 * El padre lo vuelve a montar (key) cuando el pedido cambia en la API.
 */
export function EditarPedido({ pedido, alActualizar, alEliminar }: { pedido: PedidoMostrador; alActualizar: (mensaje: string) => Promise<void>; alEliminar: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [fecha, setFecha] = useState(pedido.fecha_entrega);
  const [descripcion, setDescripcion] = useState(pedido.descripcion);
  const [cliente, setCliente] = useState<number>(pedido.cliente);
  const [prenda, setPrenda] = useState<number>(pedido.prenda);
  const [costurera, setCosturera] = useState<number | null>(pedido.costurera);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [busquedaCliente, setBusquedaCliente] = useState("");
  const [prendas, setPrendas] = useState<PrendaCatalogo[]>([]);
  const [filtroPrenda, setFiltroPrenda] = useState("");
  const [costureras, setCostureras] = useState<CostureraDisponible[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const entregado = pedido.estado === "ENTREGADO";
  const pendiente = pedido.estado === "PENDIENTE";
  const sinAsignar = pedido.costurera === null;
  const necesitaCostureras = pendiente || (sinAsignar && !entregado);

  useEffect(() => {
    if (!necesitaCostureras) return;
    listarCosturerasDisponibles().then(setCostureras).catch((e: unknown) => setError(mensajeDeError(e)));
  }, [necesitaCostureras]);

  useEffect(() => {
    if (!pendiente || !abierto) return;
    listarPrendas().then(setPrendas).catch((e: unknown) => setError(mensajeDeError(e)));
  }, [pendiente, abierto]);

  useEffect(() => {
    if (!pendiente || !abierto) return;
    let vigente = true;
    listarClientes(busquedaCliente, 1)
      .then((p) => { if (vigente) setClientes(p.results); })
      .catch((e: unknown) => { if (vigente) setError(mensajeDeError(e)); });
    return () => { vigente = false; };
  }, [pendiente, abierto, busquedaCliente]);

  async function ejecutar(accion: () => Promise<void>) {
    setEnviando(true);
    setError(null);
    try {
      await accion();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setEnviando(false);
    }
  }

  function cambios() {
    const datos: Parameters<typeof editarPedido>[1] = { fecha_entrega: fecha.trim(), descripcion };
    if (!pendiente) return datos;
    if (prenda !== pedido.prenda) datos.prenda = prenda;
    if (cliente !== pedido.cliente) datos.cliente = cliente;
    if (costurera !== pedido.costurera) datos.costurera = costurera;
    return datos;
  }

  // La opción actual siempre aparece aunque no salga en la búsqueda.
  const opcionesCliente = clientes.some((c) => c.id === pedido.cliente) ? clientes : [{ id: pedido.cliente, nombre: pedido.cliente_nombre, telefono: "", correo: "" } as Cliente, ...clientes];
  const filtro = filtroPrenda.trim().toLowerCase();
  const prendasBase = prendas.some((p) => p.id === pedido.prenda) ? prendas : [{ id: pedido.prenda, nombre: pedido.prenda_nombre, codigo: "", categoria: pedido.categoria_codigo }, ...prendas];
  const opcionesPrenda = filtro ? prendasBase.filter((p) => `${p.nombre} ${p.categoria}`.toLowerCase().includes(filtro)) : prendasBase;
  const opcionesCosturera: (CostureraDisponible | { id: null; nombre: string })[] = [
    { id: null, nombre: "Sin asignar" },
    ...(pedido.costurera !== null && !costureras.some((c) => c.id === pedido.costurera) ? [{ id: pedido.costurera, nombre: pedido.costurera_nombre ?? "Costurera actual" }] : []),
    ...costureras,
  ];

  function confirmarEliminar() {
    Alert.alert("Eliminar pedido", `¿Eliminar ${pedido.codigo}? Se borran también sus prendas cotizadas y consumos sin confirmar. No se puede deshacer.`, [
      { text: "Cancelar", style: "cancel" },
      { text: "Sí, eliminar", style: "destructive", onPress: () => void ejecutar(async () => { await eliminarPedido(pedido.codigo); alEliminar(); }) },
    ]);
  }

  if (entregado) {
    return (
      <Tarjeta icono="editar" titulo="Editar pedido">
        <Text style={estilos.nota}>Un pedido entregado ya no se modifica.</Text>
      </Tarjeta>
    );
  }

  return (
    <Tarjeta icono="editar" titulo="Editar pedido">
      <Avisos error={error} />
      {!abierto ? (
        <BotonMarca secundario onPress={() => setAbierto(true)} accessibilityLabel="Editar pedido">{pendiente ? "Editar clienta, prenda, costurera o fecha" : "Editar fecha o descripción"}</BotonMarca>
      ) : (
        <>
          {pendiente ? (
            <>
              <Text style={estilos.etiqueta}>Clienta</Text>
              <CampoMarca icono="buscar" placeholder="Nombre, teléfono o correo" accessibilityLabel="Buscar clienta" value={busquedaCliente} onChangeText={setBusquedaCliente} />
              <ListaOpciones nombreLista="Clientas" opciones={opcionesCliente} clave={(c) => c.id} texto={(c) => c.nombre} elegido={cliente} alElegir={(c) => setCliente(c.id)} vacio="No hay clientes que coincidan." max={5} />
              <Text style={estilos.etiqueta}>Prenda</Text>
              <CampoMarca icono="buscar" placeholder="Filtra por prenda o categoría" accessibilityLabel="Filtrar prendas del pedido" value={filtroPrenda} onChangeText={setFiltroPrenda} />
              <ListaOpciones nombreLista="Prendas" opciones={opcionesPrenda} clave={(p) => p.id} texto={(p) => p.nombre} detalle={(p) => p.categoria} elegido={prenda} alElegir={(p) => setPrenda(p.id)} vacio="No hay prendas que coincidan." max={5} />
              <Text style={estilos.etiqueta}>Costurera</Text>
              <ListaOpciones nombreLista="Costureras" opciones={opcionesCosturera} clave={(c) => c.id ?? "ninguna"} texto={(c) => c.nombre} elegido={costurera ?? "ninguna"} alElegir={(c) => setCosturera(c.id)} vacio="No hay costureras activas." />
            </>
          ) : (
            <Text style={estilos.nota}>El pedido ya avanzó: la clienta, la prenda y la costurera ya no se cambian. Puedes corregir la fecha y la descripción.</Text>
          )}
          <CampoMarca etiqueta="Fecha de entrega (AAAA-MM-DD)" keyboardType="numbers-and-punctuation" maxLength={10} value={fecha} onChangeText={setFecha} accessibilityLabel="Nueva fecha de entrega" />
          <CampoMarca etiqueta="Descripción" multiline maxLength={2000} value={descripcion} onChangeText={setDescripcion} accessibilityLabel="Descripción" style={{ minHeight: 70, textAlignVertical: "top" }} />
          <BotonMarca onPress={() => void ejecutar(async () => { await editarPedido(pedido.codigo, cambios()); setAbierto(false); await alActualizar("Pedido actualizado."); })} cargando={enviando} accessibilityLabel="Guardar cambios del pedido">Guardar cambios</BotonMarca>
          <BotonMarca secundario onPress={() => setAbierto(false)} accessibilityLabel="Cancelar edición">Cancelar</BotonMarca>
        </>
      )}

      {sinAsignar && !pendiente ? (
        <>
          <Text style={estilos.etiqueta}>Asignar costurera</Text>
          <ListaOpciones nombreLista="Costureras para asignar" opciones={costureras} clave={(c) => c.id} texto={(c) => c.nombre} elegido={null} alElegir={(c) => void ejecutar(async () => { await asignarCosturera(pedido.codigo, c.id); await alActualizar(`Costurera ${c.nombre} asignada.`); })} vacio="No hay costureras activas." />
        </>
      ) : null}

      {pendiente ? <BotonMarca secundario onPress={confirmarEliminar} disabled={enviando} accessibilityLabel="Eliminar pedido">Eliminar pedido</BotonMarca> : null}
    </Tarjeta>
  );
}
