import { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../api/auth";
import { anularAbono, listarAbonos, registrarAbono, type Abono, type PedidoMostrador } from "../../api/mostrador";
import { estilos } from "../../theme/estilos";
import { marca, tema, tipo } from "../../theme/marca";
import { Paginacion } from "../ListaAdmin";
import { BotonMarca, CampoMarca } from "../Marca";
import { Avisos, Tarjeta, piezas } from "../Mostrador";
import { dinero, fechaCorta } from "../formato";

/**
 * Pagos y saldo del pedido. Recepción y administradora registran abonos;
 * solo la administradora los anula (sin borrarlos). La API calcula el saldo.
 */
export function AbonosPedido({ pedido, puedeAnular, version }: { pedido: PedidoMostrador; puedeAnular: boolean; version: number }) {
  const [abonos, setAbonos] = useState<Abono[]>([]);
  const [saldo, setSaldo] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [monto, setMonto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(async () => {
    const datos = await listarAbonos(pedido.codigo, pagina);
    setAbonos(datos.results);
    setSaldo(datos.saldo);
    setTotal(datos.count);
  }, [pedido.codigo, pagina]);

  useEffect(() => {
    let vigente = true;
    listarAbonos(pedido.codigo, pagina)
      .then((datos) => {
        if (!vigente) return;
        setAbonos(datos.results);
        setSaldo(datos.saldo);
        setTotal(datos.count);
      })
      .catch((e: unknown) => { if (vigente) setError(mensajeDeError(e)); });
    return () => { vigente = false; };
  }, [pedido.codigo, pagina, version, pedido.total]);

  async function ejecutar(accion: () => Promise<void>, mensaje: string) {
    setEnviando(true);
    setError(null);
    setExito(null);
    try {
      await accion();
      await cargar();
      setExito(mensaje);
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setEnviando(false);
    }
  }

  const confirmarAnular = (abono: Abono) => {
    Alert.alert("Anular abono", `¿Anulas el abono de ${dinero(abono.monto)}? Queda en el historial como anulado y el saldo vuelve a subir.`, [
      { text: "Cancelar", style: "cancel" },
      { text: "Anular", style: "destructive", onPress: () => void ejecutar(() => anularAbono(abono.id), "Abono anulado.") },
    ]);
  };

  const totalDefinido = Number(pedido.total) > 0;
  const conSaldo = saldo !== null && Number(saldo) > 0;

  return (
    <Tarjeta icono="pagos" titulo="Pagos y saldo">
      <Avisos error={error} exito={exito} />
      <View style={piezas.cifras}>
        <View style={[piezas.cifra, { backgroundColor: marca.blancoLavanda }]}>
          <Text style={piezas.cifraEtiqueta}>TOTAL</Text>
          <Text style={piezas.cifraValor}>{dinero(pedido.total)}</Text>
        </View>
        <View style={[piezas.cifra, { backgroundColor: marca.amarilloSuave }]}>
          <Text style={piezas.cifraEtiqueta}>SALDO</Text>
          <Text style={piezas.cifraValor}>{saldo === null ? "…" : dinero(saldo)}</Text>
        </View>
      </View>
      {pedido.estado === "TERMINADO" && conSaldo ? <Text style={estilos.error}>Este pedido tiene saldo pendiente de {dinero(saldo!)}. Registra el abono antes de entregarlo.</Text> : null}
      {totalDefinido && conSaldo ? (
        <>
          <CampoMarca etiqueta="Nuevo abono" keyboardType="decimal-pad" maxLength={10} placeholder={`Hasta ${saldo}`} value={monto} onChangeText={setMonto} accessibilityLabel="Monto del abono" />
          <BotonMarca onPress={() => void ejecutar(async () => { await registrarAbono(pedido.codigo, monto.trim().replace(",", ".")); setMonto(""); }, "Abono registrado.")} cargando={enviando} disabled={!(Number(monto.replace(",", ".")) > 0)} accessibilityLabel="Registrar abono">Registrar abono</BotonMarca>
        </>
      ) : (
        <Text style={estilos.nota}>{!totalDefinido ? "El total del pedido aún no está cerrado: primero recepción cierra el total." : saldo === null ? "" : "El pedido no tiene saldo pendiente."}</Text>
      )}
      {abonos.length === 0 ? <Text style={estilos.nota}>No hay abonos registrados.</Text> : null}
      {abonos.map((a, i) => (
        <View key={a.id} style={[vistas.abono, i > 0 && piezas.separador]}>
          <View style={piezas.flex}>
            <Text style={[vistas.monto, a.anulado && vistas.anulado]}>{dinero(a.monto)}{a.anulado ? " · ANULADO" : ""}</Text>
            <Text style={estilos.nota}>{fechaCorta(a.fecha)} · {a.registrado_por_nombre}</Text>
          </View>
          {puedeAnular && !a.anulado ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Anular abono de ${dinero(a.monto)}`} disabled={enviando} onPress={() => confirmarAnular(a)} hitSlop={6}>
              <Text style={vistas.accion}>Anular</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
      <Paginacion pagina={pagina} total={total} alCambiar={setPagina} />
    </Tarjeta>
  );
}

const vistas = StyleSheet.create({
  abono: { flexDirection: "row", alignItems: "center", gap: 10 },
  monto: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: tema.texto },
  anulado: { color: tema.error },
  accion: { ...tipo.etiqueta, color: tema.error },
});
