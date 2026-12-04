import { router } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import { listarPedidos, type PedidoMostrador } from "../../src/api/mostrador";
import { useSesionPersonal } from "../../src/auth/useSesionPersonal";
import { Paginacion, vistasLista } from "../../src/components/ListaAdmin";
import { BotonMarca, CampoMarca } from "../../src/components/Marca";
import { Avisos, FiltroEstados, TarjetaPedido } from "../../src/components/Mostrador";
import { PantallaMostrador } from "../../src/components/PantallaAdmin";
import { estilos } from "../../src/theme/estilos";

const ESTADOS = ["Activos", "PENDIENTE", "EN_PROCESO", "TERMINADO", "ENTREGADO"];

/** Tablero de pedidos (recepción y administradora): buscar, filtrar y abrir el detalle. */
export default function PedidosRecepcion() {
  const [pedidos, setPedidos] = useState<PedidoMostrador[]>([]);
  const [estado, setEstado] = useState("Activos");
  const [pagina, setPagina] = useState(1);
  const [total, setTotal] = useState(0);
  const [busqueda, setBusqueda] = useState("");
  const [buscado, setBuscado] = useState("");
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const datos = await listarPedidos(buscado, pagina, estado === "Activos" ? undefined : estado);
      setPedidos(datos.results);
      setTotal(datos.count);
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  }, [buscado, pagina, estado]);

  const { usuario, error } = useSesionPersonal(["recepcionista", "administradora"], cargar);
  const buscar = () => { setBuscado(busqueda); setPagina(1); setCargando(true); };

  return (
    <PantallaMostrador rol={usuario?.rol} recepcion="pedidos" admin="pedidos" titulo="Pedidos" descripcion="Tablero del taller: abre un pedido para editarlo, cotizar prendas, registrar consumos o abonos.">
      <BotonMarca onPress={() => router.push("/recepcion/pedido-nuevo")} accessibilityLabel="Nuevo pedido">Nuevo pedido</BotonMarca>
      <CampoMarca
        icono="buscar"
        placeholder="Código o nombre del cliente"
        accessibilityLabel="Buscar pedido"
        value={busqueda}
        onChangeText={setBusqueda}
        returnKeyType="search"
        onSubmitEditing={buscar}
        accion={<Pressable accessibilityRole="button" accessibilityLabel="Buscar" hitSlop={6} onPress={buscar}><Text style={vistasLista.enlace}>Buscar</Text></Pressable>}
      />
      <FiltroEstados estados={ESTADOS} activo={estado} alCambiar={(e) => { setEstado(e); setPagina(1); setCargando(true); }} />
      <Avisos error={errorCarga ?? error} />
      <Text style={estilos.nota}>{total} pedido{total === 1 ? "" : "s"}</Text>
      {cargando ? <Text style={estilos.texto}>Cargando pedidos…</Text> : null}
      {!cargando && pedidos.length === 0 ? <Text style={estilos.texto}>No hay pedidos que coincidan.</Text> : null}
      {pedidos.map((p) => (
        <TarjetaPedido key={p.id} pedido={p} accion="Abrir pedido" alPulsar={() => router.push({ pathname: "/recepcion/pedido/[codigo]", params: { codigo: p.codigo } })} />
      ))}
      <Paginacion pagina={pagina} total={total} alCambiar={(n) => { setPagina(n); setCargando(true); }} />
    </PantallaMostrador>
  );
}
