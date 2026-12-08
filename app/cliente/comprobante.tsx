import { useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Image, Share, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import { obtenerComprobante, type Comprobante } from "../../src/api/portal";
import { useSesionCliente } from "../../src/auth/useSesionCliente";
import { BotonMarca } from "../../src/components/Marca";
import { PantallaCliente } from "../../src/components/PantallaAdmin";
import { dineroONada, fechaCorta } from "../../src/components/formato";
import { FilaValor, Volver, piezas } from "../../src/components/portal/PiezasPortal";
import { estilos } from "../../src/theme/estilos";
import { marca } from "../../src/theme/marca";

/** Portal del cliente · Comprobante de un abono (documento informativo, no factura). */
export default function ComprobanteCliente() {
  const { codigo = "", pago = "" } = useLocalSearchParams<{ codigo: string; pago: string }>();
  const [comprobante, setComprobante] = useState<Comprobante | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!codigo || !pago) return;
    try {
      setComprobante(await obtenerComprobante(codigo, Number(pago)));
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    }
  }, [codigo, pago]);

  const { error } = useSesionCliente(cargar);
  const aviso = errorCarga ?? error;

  const compartir = () => {
    if (!comprobante) return;
    void Share.share({
      title: `Comprobante ${comprobante.numero}`,
      message: [
        `Fran-Costuras · Comprobante de abono ${comprobante.numero}`,
        `Pedido ${comprobante.codigo_pedido} · ${comprobante.prenda}`,
        `Fecha: ${fechaCorta(comprobante.fecha)}`,
        `Monto abonado: ${dineroONada(comprobante.monto)}`,
        `Total del pedido: ${dineroONada(comprobante.total_pedido)}`,
        `Pagado a la fecha: ${dineroONada(comprobante.pagado_a_la_fecha)}`,
        `Saldo después de este abono: ${dineroONada(comprobante.saldo_despues)}`,
        "Documento informativo del taller; no reemplaza una factura.",
      ].join("\n"),
    }).catch(() => undefined);
  };

  return (
    <PantallaCliente activa="pedidos">
      <Volver texto="Volver al pedido" ruta={{ pathname: "/cliente/pedido/[codigo]", params: { codigo } }} />
      {aviso ? <Text accessibilityRole="alert" style={estilos.error}>{aviso}</Text> : null}
      {!comprobante && !aviso ? <Text style={estilos.texto}>Cargando comprobante…</Text> : null}
      {comprobante ? (
        <View style={piezas.tarjeta}>
          <View style={vistas.logoCaja}>
            <Image source={require("../../assets/logo-fran-costuras.png")} style={vistas.logo} resizeMode="contain" accessible accessibilityLabel="Fran-Costuras — Diseña, Cose, Crea" />
          </View>
          <Text style={estilos.titulo}>Comprobante de abono</Text>
          <Text style={estilos.nota}>N.º {comprobante.numero}</Text>
          <FilaValor concepto="Cliente" valor={comprobante.cliente} />
          <FilaValor concepto="Pedido" valor={`${comprobante.codigo_pedido} · ${comprobante.prenda}`} />
          <FilaValor concepto="Fecha" valor={fechaCorta(comprobante.fecha)} />
          <FilaValor concepto="Monto abonado" valor={dineroONada(comprobante.monto)} destacado />
          <FilaValor concepto="Total del pedido" valor={dineroONada(comprobante.total_pedido)} />
          <FilaValor concepto="Pagado a la fecha" valor={dineroONada(comprobante.pagado_a_la_fecha)} />
          <FilaValor concepto="Saldo después de este abono" valor={dineroONada(comprobante.saldo_despues)} destacado />
          <Text style={estilos.nota}>Documento informativo del taller; no reemplaza una factura.</Text>
          <BotonMarca secundario onPress={compartir} accessibilityLabel="Compartir comprobante">Compartir</BotonMarca>
        </View>
      ) : null}
    </PantallaCliente>
  );
}

const vistas = StyleSheet.create({
  // Logo oficial sobre blanco, ≥ 120 px y sin deformar (AGENTS.md §12.5).
  logoCaja: { alignSelf: "center", backgroundColor: marca.blanco, padding: 12 },
  logo: { width: 150, height: 100 },
});
