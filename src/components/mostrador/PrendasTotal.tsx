import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../api/auth";
import {
  agregarServicioPedido,
  cerrarTotal,
  editarServicioPedido,
  listarServiciosCotizables,
  listarServiciosPedido,
  quitarServicioPedido,
  type LineaServicio,
  type PedidoMostrador,
  type ServicioCotizable,
} from "../../api/mostrador";
import { estilos } from "../../theme/estilos";
import { marca, radio, tema, tipo } from "../../theme/marca";
import { BotonMarca, CampoMarca } from "../Marca";
import { Avisos, ListaOpciones, Nota, Tarjeta, piezas } from "../Mostrador";
import { dinero } from "../formato";

/**
 * «Prendas y total» (decisión C1): el precio sale del catálogo de servicios y
 * solo recepción cierra el total. La suma y las reglas las aplica el Backend.
 */
export function PrendasTotal({ pedido, puedeCerrar, alCerrar }: { pedido: PedidoMostrador; puedeCerrar: boolean; alCerrar: (pedido: PedidoMostrador) => void }) {
  const [lineas, setLineas] = useState<LineaServicio[]>([]);
  const [catalogo, setCatalogo] = useState<ServicioCotizable[]>([]);
  const [filtro, setFiltro] = useState("");
  const [servicio, setServicio] = useState<ServicioCotizable | null>(null);
  const [cantidad, setCantidad] = useState("1");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const cerrado = Boolean(pedido.total_cerrado_en);

  useEffect(() => {
    let vigente = true;
    Promise.all([listarServiciosPedido(pedido.codigo), cerrado ? Promise.resolve(null) : listarServiciosCotizables()])
      .then(([datos, cat]) => {
        if (!vigente) return;
        setLineas(datos);
        if (cat) setCatalogo(cat);
      })
      .catch((e: unknown) => { if (vigente) setError(mensajeDeError(e)); });
    return () => { vigente = false; };
  }, [pedido.codigo, cerrado]);

  const totalAbierto = lineas.reduce((suma, l) => suma + Number(l.subtotal), 0);
  const prendas = lineas.reduce((suma, l) => suma + l.cantidad, 0);
  const texto = filtro.trim().toLowerCase();
  const opciones = texto ? catalogo.filter((s) => `${s.nombre} ${s.categoria} ${s.codigo}`.toLowerCase().includes(texto)) : catalogo;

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

  const agregar = () => ejecutar(async () => {
    if (!servicio) return;
    const linea = await agregarServicioPedido(pedido.codigo, servicio.id, Number(cantidad));
    setLineas((actuales) => [...actuales, linea]);
    setServicio(null);
    setCantidad("1");
    setFiltro("");
  });

  const cambiarCantidad = (linea: LineaServicio, nueva: number) => {
    if (nueva < 1) return;
    void ejecutar(async () => {
      const actualizada = await editarServicioPedido(pedido.codigo, linea.id, nueva);
      setLineas((actuales) => actuales.map((l) => (l.id === actualizada.id ? actualizada : l)));
    });
  };

  const confirmarCierre = () => {
    Alert.alert("Cerrar total", `¿Cierras el total de ${pedido.codigo} en ${dinero(totalAbierto)}? Después ya no se puede cambiar.`, [
      { text: "Cancelar", style: "cancel" },
      { text: "Cerrar total", onPress: () => void ejecutar(async () => { alCerrar(await cerrarTotal(pedido.codigo)); }) },
    ]);
  };

  return (
    <Tarjeta icono="prenda" titulo="Prendas y total">
      <Avisos error={error} />
      {lineas.length === 0 ? <Text style={estilos.texto}>Aún no hay prendas del catálogo en este pedido.</Text> : null}
      {lineas.map((l, i) => (
        <View key={l.id} style={[vistas.linea, i > 0 && piezas.separador]}>
          <View style={piezas.flex}>
            <Text style={vistas.nombre}>{l.servicio_nombre}</Text>
            <Text style={estilos.nota}>{dinero(l.precio_unitario)} c/u · subtotal {dinero(l.subtotal)}</Text>
          </View>
          {cerrado ? (
            <Text style={vistas.nombre}>× {l.cantidad}</Text>
          ) : (
            <View style={vistas.cantidad}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Restar uno a ${l.servicio_nombre}`} disabled={enviando || l.cantidad <= 1} onPress={() => cambiarCantidad(l, l.cantidad - 1)} style={vistas.paso}><Text style={vistas.pasoTexto}>−</Text></Pressable>
              <Text style={vistas.nombre} accessibilityLabel={`Cantidad de ${l.servicio_nombre}`}>{l.cantidad}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`Sumar uno a ${l.servicio_nombre}`} disabled={enviando} onPress={() => cambiarCantidad(l, l.cantidad + 1)} style={vistas.paso}><Text style={vistas.pasoTexto}>+</Text></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`Quitar ${l.servicio_nombre}`} disabled={enviando} onPress={() => void ejecutar(async () => { await quitarServicioPedido(pedido.codigo, l.id); setLineas((a) => a.filter((x) => x.id !== l.id)); })} hitSlop={6}><Text style={vistas.quitar}>Quitar</Text></Pressable>
            </View>
          )}
        </View>
      ))}
      <View style={[piezas.cifra, { backgroundColor: marca.amarilloSuave }]}>
        <Text style={piezas.cifraEtiqueta}>{cerrado ? "Total cerrado" : "Total abierto"} · {prendas} prenda{prendas === 1 ? "" : "s"}</Text>
        <Text style={piezas.cifraValor}>{dinero(cerrado ? pedido.total : totalAbierto)}</Text>
      </View>
      {!cerrado ? (
        <>
          <Text style={estilos.etiqueta}>Agregar prenda del catálogo</Text>
          <CampoMarca icono="buscar" placeholder="Busca el servicio (ej. basta, vestido)" accessibilityLabel="Buscar servicio" value={filtro} onChangeText={setFiltro} />
          <ListaOpciones nombreLista="Servicios" opciones={opciones} clave={(s) => s.id} texto={(s) => `${s.nombre} · ${dinero(s.tarifa_base)}`} detalle={(s) => s.categoria} elegido={servicio?.id ?? null} alElegir={setServicio} vacio="No hay servicios que coincidan." max={6} />
          <CampoMarca etiqueta="Cantidad" keyboardType="number-pad" maxLength={3} value={cantidad} onChangeText={setCantidad} accessibilityLabel="Cantidad del servicio" />
          <BotonMarca secundario onPress={() => void agregar()} cargando={enviando} disabled={!servicio || !(Number(cantidad) >= 1)} accessibilityLabel="Agregar servicio">Agregar</BotonMarca>
          <Nota>Cuando la clienta ya no tenga más prendas que añadir, recepción cierra el total: después ya no se puede cambiar y se habilitan los abonos.</Nota>
          {puedeCerrar ? <BotonMarca onPress={confirmarCierre} disabled={enviando || lineas.length === 0} accessibilityLabel="Cerrar total">{`Cerrar total · ${dinero(totalAbierto)}`}</BotonMarca> : null}
        </>
      ) : null}
    </Tarjeta>
  );
}

const vistas = StyleSheet.create({
  linea: { flexDirection: "row", alignItems: "center", gap: 8 },
  nombre: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: tema.texto },
  cantidad: { flexDirection: "row", alignItems: "center", gap: 6 },
  paso: { width: 32, height: 32, borderRadius: radio.campo, borderWidth: 1, borderColor: marca.lila, alignItems: "center", justifyContent: "center", backgroundColor: marca.blanco },
  pasoTexto: { fontSize: 18, lineHeight: 22, fontWeight: "700", color: tema.titulo },
  quitar: { ...tipo.etiqueta, color: tema.error },
});
