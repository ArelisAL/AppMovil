import { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../api/auth";
import { listarConsumos, type UsoTelaMovil } from "../../api/pedidos";
import { listarOpcionesTela, obtenerImagenTela, registrarConsumos, type OpcionTelaConsumo, type PedidoMostrador } from "../../api/mostrador";
import { estilos } from "../../theme/estilos";
import { marca, radio, tema, tipo } from "../../theme/marca";
import { BotonMarca, CampoMarca, ChipMarca } from "../Marca";
import { Avisos, ListaOpciones, Nota, Tarjeta, piezas } from "../Mostrador";

type Fila = { tela: OpcionTelaConsumo | null; filtro: string; metros: string };
const filaVacia = (): Fila => ({ tela: null, filtro: "", metros: "" });

/** Foto de la tela elegida (la API la entrega como data URL, nunca pública). */
function FotoTela({ tela }: { tela: OpcionTelaConsumo }) {
  const [imagen, setImagen] = useState<string | null>(null);
  useEffect(() => {
    if (!tela.tiene_imagen) return;
    let vigente = true;
    obtenerImagenTela(tela.id).then((i) => { if (vigente) setImagen(i); }).catch(() => undefined);
    return () => { vigente = false; };
  }, [tela.id, tela.tiene_imagen, tela.imagen_actualizada_en]);
  return (
    <View style={vistas.elegida}>
      {imagen ? <Image source={{ uri: imagen }} style={vistas.foto} accessibilityLabel={`Foto de ${tela.nombre}`} /> : null}
      <View style={piezas.flex}>
        <Text style={vistas.nombre}>{tela.nombre} · {tela.color}</Text>
        <Text style={estilos.nota}>{tela.metros_disponibles} m disponibles{tela.colores_disponibles?.length ? ` · colores: ${tela.colores_disponibles.join(", ")}` : ""}</Text>
      </View>
    </View>
  );
}

/**
 * Consumos de tela del pedido (igual que «GestionConsumosPedido» de Frontend).
 * Recepción captura los metros; el inventario se descuenta al pasar a «En proceso».
 */
export function ConsumosTela({ pedido, puedeRegistrar }: { pedido: PedidoMostrador; puedeRegistrar: boolean }) {
  const [consumos, setConsumos] = useState<UsoTelaMovil[]>([]);
  const [telas, setTelas] = useState<OpcionTelaConsumo[]>([]);
  const [filas, setFilas] = useState<Fila[]>([filaVacia()]);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const editable = puedeRegistrar && pedido.estado === "PENDIENTE";

  useEffect(() => {
    let vigente = true;
    Promise.all([listarConsumos(pedido.codigo), editable ? listarOpcionesTela() : Promise.resolve(null)])
      .then(([usos, opciones]) => {
        if (!vigente) return;
        setConsumos(usos);
        if (opciones) setTelas(opciones);
      })
      .catch((e: unknown) => { if (vigente) setError(mensajeDeError(e)); });
    return () => { vigente = false; };
  }, [pedido.codigo, editable]);

  const cambiar = (i: number, cambio: Partial<Fila>) => setFilas((a) => a.map((f, j) => (j === i ? { ...f, ...cambio } : f)));
  const completas = filas.every((f) => f.tela && Number(f.metros.replace(",", ".")) > 0);

  const guardar = async () => {
    setGuardando(true);
    setError(null);
    setExito(null);
    try {
      await registrarConsumos(pedido.codigo, filas.map((f) => ({ tela: f.tela!.id, metros_usados: f.metros.trim().replace(",", ".") })));
      setConsumos(await listarConsumos(pedido.codigo));
      setFilas([filaVacia()]);
      setExito("Consumos registrados. El inventario se descontará al confirmar el inicio.");
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Tarjeta icono="carrete" titulo="Consumos de tela">
      <Avisos error={error} exito={exito} />
      {consumos.length === 0 ? <Text style={estilos.texto}>Aún no se han registrado consumos para este pedido.</Text> : null}
      {consumos.map((uso, i) => (
        <View key={uso.id} style={[vistas.consumo, i > 0 && piezas.separador]}>
          <Text style={vistas.nombre}>{uso.tela_nombre} · {uso.tela_color} · {uso.metros_usados} m</Text>
          <ChipMarca fondo={uso.confirmado ? marca.verdeMenta : uso.vigente ? marca.amarilloSuave : marca.blancoLavanda}>{uso.confirmado ? "Inventario descontado" : uso.vigente ? "Pendiente de confirmación" : "Registro reemplazado"}</ChipMarca>
          {uso.registrado_por_nombre ? <Text style={estilos.nota}>Capturó {uso.registrado_por_nombre}</Text> : null}
        </View>
      ))}
      {pedido.estado === "PENDIENTE" && consumos.length > 0 ? <Nota>Al confirmar «En proceso» se descuentan estos metros. Si no alcanza el stock, se rechaza todo el cambio.</Nota> : null}
      {editable ? (
        <>
          <Text style={estilos.nota}>La captura no descuenta inventario. Guardar reemplaza los consumos anteriores sin confirmar.</Text>
          {filas.map((fila, i) => {
            const texto = fila.filtro.trim().toLowerCase();
            const opciones = texto ? telas.filter((t) => `${t.nombre} ${t.color} ${t.colores_disponibles?.join(" ")}`.toLowerCase().includes(texto)) : telas;
            return (
              <View key={i} style={[vistas.fila, i > 0 && piezas.separador]}>
                <Text style={estilos.etiqueta}>Tela {i + 1}</Text>
                {fila.tela ? (
                  <>
                    <FotoTela key={fila.tela.id} tela={fila.tela} />
                    <Pressable accessibilityRole="button" accessibilityLabel={`Cambiar tela ${i + 1}`} onPress={() => cambiar(i, { tela: null })} hitSlop={6}><Text style={vistas.enlace}>Cambiar tela</Text></Pressable>
                  </>
                ) : (
                  <>
                    <CampoMarca icono="buscar" placeholder="Busca por nombre o color" accessibilityLabel={`Buscar tela ${i + 1}`} value={fila.filtro} onChangeText={(filtro) => cambiar(i, { filtro })} />
                    <ListaOpciones nombreLista={`Telas ${i + 1}`} opciones={opciones} clave={(t) => t.id} texto={(t) => `${t.nombre} · ${t.color}`} detalle={(t) => `${t.metros_disponibles} m disponibles`} elegido={null} alElegir={(t) => cambiar(i, { tela: t })} vacio="No hay telas disponibles." max={5} />
                  </>
                )}
                <CampoMarca etiqueta="Metros" keyboardType="decimal-pad" maxLength={8} value={fila.metros} onChangeText={(metros) => cambiar(i, { metros })} accessibilityLabel={`Metros de la tela ${i + 1}`} />
                {filas.length > 1 ? <Pressable accessibilityRole="button" accessibilityLabel={`Quitar consumo ${i + 1}`} onPress={() => setFilas((a) => a.filter((_, j) => j !== i))} hitSlop={6}><Text style={vistas.quitar}>Quitar esta tela</Text></Pressable> : null}
              </View>
            );
          })}
          <BotonMarca secundario onPress={() => setFilas((a) => [...a, filaVacia()])} accessibilityLabel="Agregar otra tela">Agregar otra tela</BotonMarca>
          <BotonMarca onPress={() => void guardar()} cargando={guardando} disabled={!completas || telas.length === 0} accessibilityLabel="Guardar consumos">Guardar consumos</BotonMarca>
        </>
      ) : null}
    </Tarjeta>
  );
}

const vistas = StyleSheet.create({
  consumo: { gap: 6 },
  fila: { gap: 8 },
  nombre: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: tema.texto },
  elegida: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: radio.campo, backgroundColor: marca.blancoLavanda },
  foto: { width: 56, height: 56, borderRadius: radio.campo },
  enlace: { ...tipo.etiqueta, color: tema.titulo },
  quitar: { ...tipo.etiqueta, color: tema.error },
});
