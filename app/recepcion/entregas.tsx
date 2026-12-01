import { router } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import { avanzarEstado, listarAbonos, listarPedidos, type PedidoMostrador } from "../../src/api/mostrador";
import { useSesionPersonal } from "../../src/auth/useSesionPersonal";
import { Paginacion, vistasLista } from "../../src/components/ListaAdmin";
import { BotonMarca, CampoMarca } from "../../src/components/Marca";
import { Avisos, Tarjeta, TarjetaPedido, piezas } from "../../src/components/Mostrador";
import { PantallaMostrador } from "../../src/components/PantallaAdmin";
import { dinero } from "../../src/components/formato";
import { estilos } from "../../src/theme/estilos";
import { marca } from "../../src/theme/marca";

/**
 * Entregas (igual que «07 · Entregas» de Frontend): pedidos «Terminado», saldo y
 * confirmación. El bloqueo por saldo o total sin cerrar lo decide el Backend (C3).
 */
export default function EntregasRecepcion() {
  const [pedidos, setPedidos] = useState<PedidoMostrador[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [busqueda, setBusqueda] = useState("");
  const [buscado, setBuscado] = useState("");
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [elegido, setElegido] = useState<PedidoMostrador | null>(null);
  const [saldo, setSaldo] = useState<string | null>(null);
  const [entregando, setEntregando] = useState(false);
  const solicitud = useRef(0);

  const cargar = useCallback(async () => {
    try {
      const datos = await listarPedidos(buscado, pagina, "TERMINADO");
      setPedidos(datos.results);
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

  const revisar = async (pedido: PedidoMostrador) => {
    const actual = ++solicitud.current;
    setElegido(pedido);
    setSaldo(null);
    setExito(null);
    try {
      const abonos = await listarAbonos(pedido.codigo);
      if (actual === solicitud.current) setSaldo(abonos.saldo);
    } catch (e) {
      if (actual === solicitud.current) setErrorCarga(mensajeDeError(e));
    }
  };

  const entregar = () => {
    if (!elegido) return;
    Alert.alert("Confirmar entrega", `¿Entregas ${elegido.codigo} a ${elegido.cliente_nombre}? Se guarda la fecha real de entrega y no se puede deshacer.`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Confirmar entrega",
        onPress: () => {
          void (async () => {
            setEntregando(true);
            setErrorCarga(null);
            try {
              await avanzarEstado(elegido.codigo);
              setExito(`${elegido.codigo} se entregó.`);
              solicitud.current++;
              setElegido(null);
              setSaldo(null);
              await cargar();
            } catch (e) {
              setErrorCarga(mensajeDeError(e));
            } finally {
              setEntregando(false);
            }
          })();
        },
      },
    ]);
  };

  const conSaldo = saldo !== null && Number(saldo) > 0;

  return (
    <PantallaMostrador rol={usuario?.rol} recepcion="entregas" admin="pedidos" titulo="Entregas" descripcion="Pedidos terminados listos para retirar. Revisa el saldo con la clienta antes de entregar.">
      <Avisos error={errorCarga ?? error} exito={exito} />
      {elegido ? (
        <Tarjeta icono="calendario" titulo="Confirmar entrega" meta={elegido.codigo}>
          <Text style={estilos.texto}>{elegido.cliente_nombre} · {elegido.prenda_nombre}</Text>
          <View style={piezas.cifras}>
            <View style={[piezas.cifra, { backgroundColor: marca.blancoLavanda }]}>
              <Text style={piezas.cifraEtiqueta}>TOTAL</Text>
              <Text style={piezas.cifraValor}>{dinero(elegido.total)}</Text>
            </View>
            <View style={[piezas.cifra, { backgroundColor: marca.amarilloSuave }]}>
              <Text style={piezas.cifraEtiqueta}>SALDO</Text>
              <Text style={piezas.cifraValor}>{saldo === null ? "…" : dinero(saldo)}</Text>
            </View>
          </View>
          {!elegido.total_cerrado_en ? <Text style={estilos.error}>El total de este pedido aún no está cerrado. Ciérralo en el pedido antes de entregar.</Text> : null}
          {conSaldo ? <Text style={estilos.error}>Tiene saldo pendiente de {dinero(saldo!)}. Registra el abono antes de entregarlo.</Text> : null}
          {conSaldo || !elegido.total_cerrado_en ? (
            <BotonMarca secundario onPress={() => router.push({ pathname: "/recepcion/pedido/[codigo]", params: { codigo: elegido.codigo } })} accessibilityLabel="Abrir pedido para cobrar">Abrir pedido para cobrar</BotonMarca>
          ) : null}
          <BotonMarca onPress={entregar} cargando={entregando} disabled={!elegido.total_cerrado_en || saldo === null || conSaldo} accessibilityLabel="Confirmar entrega">Confirmar entrega</BotonMarca>
          <BotonMarca secundario onPress={() => { solicitud.current++; setElegido(null); setSaldo(null); }} accessibilityLabel="Cancelar entrega">Cancelar</BotonMarca>
        </Tarjeta>
      ) : null}
      <CampoMarca
        icono="buscar"
        placeholder="Código o nombre del cliente"
        accessibilityLabel="Buscar entrega"
        value={busqueda}
        onChangeText={setBusqueda}
        returnKeyType="search"
        onSubmitEditing={buscar}
        accion={<Pressable accessibilityRole="button" accessibilityLabel="Buscar" hitSlop={6} onPress={buscar}><Text style={vistasLista.enlace}>Buscar</Text></Pressable>}
      />
      <Text style={estilos.nota}>{total} listo{total === 1 ? "" : "s"} para entregar</Text>
      {cargando ? <Text style={estilos.texto}>Cargando entregas…</Text> : null}
      {!cargando && pedidos.length === 0 ? <Text style={estilos.texto}>No hay pedidos terminados por entregar.</Text> : null}
      {pedidos.map((p) => <TarjetaPedido key={p.id} pedido={p} accion="Entregar" alPulsar={() => void revisar(p)} />)}
      <Paginacion pagina={pagina} total={total} alCambiar={(n) => { setPagina(n); setCargando(true); }} />
    </PantallaMostrador>
  );
}
