import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../../src/api/auth";
import {
  obtenerCotizacion,
  obtenerEstadoCuenta,
  obtenerFotoMiPedido,
  obtenerMiPedido,
  responderCotizacion,
  type Cotizacion,
  type DecisionCotizacion,
  type EstadoCuenta,
  type PedidoPortalDetalle,
} from "../../../src/api/portal";
import { useSesionCliente } from "../../../src/auth/useSesionCliente";
import { BotonMarca, CampoMarca, IconoCostura, colorEstado } from "../../../src/components/Marca";
import { PantallaCliente } from "../../../src/components/PantallaAdmin";
import { ESTADO_PARA_CLIENTE, dineroONada, fechaCorta } from "../../../src/components/formato";
import { AvisoPortal, FilaValor, TarjetaPortal, Volver, piezas } from "../../../src/components/portal/PiezasPortal";
import { estilos } from "../../../src/theme/estilos";
import { radio, tema, tipo } from "../../../src/theme/marca";

const nombreEstado = (estado: string) => ESTADO_PARA_CLIENTE[estado] ?? estado.replace(/_/g, " ");

/** Foto del trabajo: se pide a la API como data URL al mostrarse. */
function FotoTrabajo({ codigo, fotoId }: { codigo: string; fotoId: number }) {
  const [src, setSrc] = useState<string | null>(null);
  const [fallo, setFallo] = useState(false);
  useEffect(() => {
    let activa = true;
    obtenerFotoMiPedido(codigo, fotoId)
      .then((datos) => { if (activa) setSrc(datos.imagen); })
      .catch(() => { if (activa) setFallo(true); });
    return () => { activa = false; };
  }, [codigo, fotoId]);
  if (fallo) return <Text style={estilos.nota}>Foto no disponible</Text>;
  if (!src) return <Text style={estilos.nota}>Cargando foto…</Text>;
  return <Image source={{ uri: src }} style={vistas.foto} accessible accessibilityLabel={`Foto de tu prenda, pedido ${codigo}`} />;
}

function SeccionCotizacion({ codigo, cotizacion, onRespondida }: { codigo: string; cotizacion: Cotizacion; onRespondida: (nueva: Cotizacion) => void }) {
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enviar = async (decision: DecisionCotizacion) => {
    setEnviando(true);
    setError(null);
    try {
      onRespondida(await responderCotizacion(codigo, decision, comentario.trim()));
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setEnviando(false);
    }
  };

  const confirmar = (decision: DecisionCotizacion) => {
    const acepta = decision === "ACEPTADA";
    Alert.alert(acepta ? "Aceptar cotización" : "Rechazar cotización", acepta ? "¿Confirmas que aceptas esta cotización?" : "¿Confirmas que rechazas esta cotización?", [
      { text: "Cancelar", style: "cancel" },
      { text: acepta ? "Aceptar" : "Rechazar", style: acepta ? "default" : "destructive", onPress: () => void enviar(decision) },
    ]);
  };

  return (
    <TarjetaPortal titulo="Cotización" icono="servicios">
      {cotizacion.lineas.length === 0 ? (
        <Text style={estilos.texto}>El taller todavía está preparando tu cotización.</Text>
      ) : (
        <>
          {cotizacion.lineas.map((linea, indice) => (
            <FilaValor key={indice} concepto={`${linea.cantidad} × ${linea.servicio}`} detalle={linea.detalle || undefined} valor={dineroONada(linea.subtotal)} />
          ))}
          <FilaValor concepto={cotizacion.cerrada ? "Total" : "Total provisional"} valor={dineroONada(cotizacion.total)} destacado />
          {cotizacion.nota ? <Text style={estilos.nota}>{cotizacion.nota}</Text> : null}
        </>
      )}
      {!cotizacion.cerrada && cotizacion.lineas.length > 0 ? (
        <AvisoPortal>Podrás aceptar o rechazar la cotización cuando recepción cierre el total.</AvisoPortal>
      ) : null}
      {cotizacion.respuesta ? (
        <AvisoPortal tono={cotizacion.respuesta.decision === "ACEPTADA" ? "exito" : "neutro"}>
          {`${cotizacion.respuesta.decision === "ACEPTADA" ? "Aceptaste" : "Rechazaste"} esta cotización el ${fechaCorta(cotizacion.respuesta.respondida_en)}.`}
          {cotizacion.respuesta.comentario ? ` Tu comentario: «${cotizacion.respuesta.comentario}».` : ""}
        </AvisoPortal>
      ) : null}
      {cotizacion.puede_responder ? (
        <View style={vistas.responder}>
          <CampoMarca etiqueta="Comentario para el taller (opcional)" placeholder="Escribe un comentario" multiline maxLength={500} value={comentario} onChangeText={setComentario} editable={!enviando} accessibilityLabel="Comentario para el taller" />
          {error ? <Text accessibilityRole="alert" style={estilos.error}>{error}</Text> : null}
          <BotonMarca onPress={() => confirmar("ACEPTADA")} cargando={enviando} accessibilityLabel="Aceptar cotización">Aceptar cotización</BotonMarca>
          <BotonMarca secundario onPress={() => confirmar("RECHAZADA")} disabled={enviando} accessibilityLabel="Rechazar cotización">Rechazar</BotonMarca>
        </View>
      ) : null}
    </TarjetaPortal>
  );
}

function SeccionPagos({ codigo, cuenta }: { codigo: string; cuenta: EstadoCuenta }) {
  return (
    <TarjetaPortal titulo="Saldo y pagos" icono="pagos">
      {!cuenta.total_cerrado ? (
        <Text style={estilos.texto}>El total de tu pedido todavía no está cerrado.</Text>
      ) : (
        <View style={vistas.cifras}>
          {[
            { titulo: "Total", valor: cuenta.total },
            { titulo: "Pagado", valor: cuenta.pagado },
            { titulo: "Pendiente", valor: cuenta.saldo },
          ].map((c) => (
            <View key={c.titulo} style={vistas.cifra}>
              <Text style={vistas.cifraTitulo}>{c.titulo}</Text>
              <Text style={vistas.cifraValor}>{dineroONada(c.valor)}</Text>
            </View>
          ))}
        </View>
      )}
      {!cuenta.anticipo_definido ? (
        <Text style={estilos.nota}>El taller aún no ha definido un anticipo obligatorio; los abonos se registran en recepción.</Text>
      ) : null}
      {cuenta.abonos.map((abono, indice) => (
        <FilaValor
          key={abono.id}
          concepto={indice === 0 ? "Primer abono" : "Abono"}
          detalle={fechaCorta(abono.fecha)}
          valor={dineroONada(abono.monto)}
          accion={
            <Pressable accessibilityRole="button" accessibilityLabel={`Ver comprobante del abono ${indice + 1}`} hitSlop={8} onPress={() => router.push({ pathname: "/cliente/comprobante", params: { codigo, pago: String(abono.id) } })}>
              <Text style={piezas.enlace}>Comprobante</Text>
            </Pressable>
          }
        />
      ))}
    </TarjetaPortal>
  );
}

/** Portal del cliente · Detalle del pedido: estado, fecha prometida, fotos, historial, cotización y saldo. */
export default function PedidoCliente() {
  const { codigo = "" } = useLocalSearchParams<{ codigo: string }>();
  const [pedido, setPedido] = useState<PedidoPortalDetalle | null>(null);
  const [cotizacion, setCotizacion] = useState<Cotizacion | null>(null);
  const [cuenta, setCuenta] = useState<EstadoCuenta | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!codigo) return;
    try {
      const [p, c, s] = await Promise.all([obtenerMiPedido(codigo), obtenerCotizacion(codigo), obtenerEstadoCuenta(codigo)]);
      setPedido(p);
      setCotizacion(c);
      setCuenta(s);
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    }
  }, [codigo]);

  const { error } = useSesionCliente(cargar);
  const aviso = errorCarga ?? error;

  return (
    <PantallaCliente activa="pedidos">
      <Volver texto="Mis pedidos" ruta="/cliente" />
      {aviso ? <Text accessibilityRole="alert" style={estilos.error}>{aviso}</Text> : null}
      {!pedido && !aviso ? <Text style={estilos.texto}>Cargando pedido…</Text> : null}

      {pedido ? (
        <>
          <View style={vistas.cabecera}>
            <Text style={vistas.codigo}>PEDIDO {pedido.codigo}</Text>
            <Text style={estilos.titulo}>{pedido.prenda}</Text>
            {pedido.descripcion ? <Text style={estilos.texto}>{pedido.descripcion}</Text> : null}
          </View>

          <TarjetaPortal titulo="Estado" icono="calendario">
            <View style={[vistas.estado, { backgroundColor: colorEstado(pedido.estado) }]}>
              <Text style={vistas.estadoTexto}>{nombreEstado(pedido.estado)}</Text>
            </View>
            <Text style={estilos.texto}>
              {pedido.estado === "ENTREGADO" && pedido.entregado_en ? `Entregado el ${fechaCorta(pedido.entregado_en)}` : `Fecha prometida: ${fechaCorta(pedido.fecha_entrega)}`}
            </Text>
            {pedido.historial.length > 0 ? (
              <View accessibilityLabel="Historial del pedido" style={vistas.historial}>
                {pedido.historial.map((cambio, indice) => (
                  <View key={indice} style={vistas.paso}>
                    <View style={[vistas.punto, { backgroundColor: colorEstado(cambio.estado_nuevo) }]} />
                    <Text style={estilos.texto}>{`${nombreEstado(cambio.estado_nuevo)} · ${fechaCorta(cambio.fecha_hora)}`}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </TarjetaPortal>

          <TarjetaPortal titulo="Fotos de tu prenda" icono="camara">
            {pedido.fotos.length === 0 ? (
              <Text style={estilos.texto}>Aquí verás las fotos cuando el taller avance con tu prenda.</Text>
            ) : (
              <View style={vistas.fotos}>
                {pedido.fotos.map((foto) => <FotoTrabajo key={foto.id} codigo={pedido.codigo} fotoId={foto.id} />)}
              </View>
            )}
          </TarjetaPortal>

          {cotizacion ? <SeccionCotizacion codigo={pedido.codigo} cotizacion={cotizacion} onRespondida={setCotizacion} /> : null}
          {cuenta ? <SeccionPagos codigo={pedido.codigo} cuenta={cuenta} /> : null}
          <View style={vistas.pie}>
            <IconoCostura nombre="carrete" size={16} />
            <Text style={[estilos.nota, vistas.flex]}>¿Tienes dudas sobre tu pedido? Escríbenos desde «Solicitar» o acércate a recepción.</Text>
          </View>
        </>
      ) : null}
    </PantallaCliente>
  );
}

const vistas = StyleSheet.create({
  cabecera: { gap: 4 },
  codigo: { ...tipo.mini, color: tema.encabezado },
  estado: { alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 6, borderRadius: radio.pastilla },
  estadoTexto: { ...tipo.etiqueta, color: tema.texto },
  historial: { gap: 6 },
  paso: { flexDirection: "row", alignItems: "center", gap: 8 },
  punto: { width: 12, height: 12, borderRadius: 6 },
  fotos: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  foto: { width: 140, height: 105, borderRadius: radio.campo },
  responder: { gap: 10 },
  cifras: { flexDirection: "row", gap: 6 },
  cifra: { flex: 1, gap: 2, padding: 10, borderRadius: radio.campo, backgroundColor: tema.fondo },
  cifraTitulo: { fontSize: 12, lineHeight: 16, fontWeight: "700", color: tema.texto },
  cifraValor: { fontSize: 17, lineHeight: 22, fontWeight: "700", color: tema.titulo },
  pie: { flexDirection: "row", alignItems: "center", gap: 6 },
  flex: { flex: 1 },
});
