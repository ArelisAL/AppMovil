import { router } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import { listarPedidos, type PedidoMostrador } from "../../src/api/mostrador";
import { listarSolicitudesCuenta } from "../../src/api/portal";
import { useSesionPersonal } from "../../src/auth/useSesionPersonal";
import type { NombreIcono } from "../../src/components/Iconos";
import { IconoCostura } from "../../src/components/Marca";
import { Avisos, TarjetaPedido, piezas } from "../../src/components/Mostrador";
import { PantallaRecepcion } from "../../src/components/PantallaAdmin";
import { estilos } from "../../src/theme/estilos";
import { marca, radio, sombraTarjeta, tema, tipo } from "../../src/theme/marca";

type Resumen = { pendientes: number; enProceso: number; terminados: number; proximos: PedidoMostrador[]; cuentasNuevas: number };

const ACCESOS: { ruta: "/recepcion/pedido-nuevo" | "/recepcion/clientes" | "/recepcion/entregas" | "/recepcion/cuentas"; titulo: string; texto: string; icono: NombreIcono; fondo: string }[] = [
  { ruta: "/recepcion/pedido-nuevo", titulo: "Nuevo pedido", texto: "Registra la prenda y la fecha de entrega.", icono: "mas", fondo: marca.rosaPastel },
  { ruta: "/recepcion/clientes", titulo: "Clientes", texto: "Registra, corrige o busca clientes.", icono: "persona", fondo: marca.celestePastel },
  { ruta: "/recepcion/entregas", titulo: "Entregas", texto: "Pedidos terminados listos para retirar.", icono: "calendario", fondo: marca.verdeMenta },
  { ruta: "/recepcion/cuentas", titulo: "Cuentas nuevas", texto: "Aprueba o rechaza las cuentas que crean los clientes.", icono: "persona", fondo: marca.amarilloSuave },
];

/** Inicio de recepción: mismas cifras y próximas entregas que «ResumenRecepcion» de Frontend. */
export default function InicioRecepcion() {
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const [pendientes, enProceso, terminados, todos, cuentas] = await Promise.all([
        listarPedidos("", 1, "PENDIENTE"),
        listarPedidos("", 1, "EN_PROCESO"),
        listarPedidos("", 1, "TERMINADO"),
        listarPedidos("", 1),
        listarSolicitudesCuenta("PENDIENTE").catch(() => ({ pendientes: 0 })),
      ]);
      setResumen({ pendientes: pendientes.count, enProceso: enProceso.count, terminados: terminados.count, proximos: todos.results.slice(0, 5), cuentasNuevas: cuentas.pendientes });
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    }
  }, []);

  const { usuario, error } = useSesionPersonal(["recepcionista"], cargar);

  return (
    <PantallaRecepcion activa="inicio" titulo={`Hola, ${usuario?.nombre || "recepción"}`} descripcion="Clientes, pedidos, cobros y entregas del taller.">
      <Avisos error={errorCarga ?? error} />
      {resumen ? (
        <View style={piezas.cifras} accessibilityLabel="Resumen de pedidos">
          {[
            { titulo: "Por entregar", cifra: resumen.terminados, fondo: marca.verdeMenta },
            { titulo: "Pendientes", cifra: resumen.pendientes, fondo: marca.amarilloSuave },
            { titulo: "En proceso", cifra: resumen.enProceso, fondo: marca.celestePastel },
          ].map((m) => (
            <View key={m.titulo} style={[piezas.cifra, { backgroundColor: m.fondo }]}>
              <Text style={piezas.cifraEtiqueta}>{m.titulo}</Text>
              <Text style={piezas.cifraValor}>{m.cifra}</Text>
            </View>
          ))}
        </View>
      ) : !errorCarga && !error ? <Text style={estilos.texto}>Cargando resumen…</Text> : null}

      <View style={vistas.accesos}>
        {ACCESOS.map((a) => (
          <Pressable key={a.ruta} accessibilityRole="button" accessibilityLabel={`Abrir ${a.titulo}`} onPress={() => router.push(a.ruta)} style={vistas.acceso}>
            <View style={[vistas.sello, { backgroundColor: a.fondo }]}><IconoCostura nombre={a.icono} size={20} /></View>
            <View style={piezas.flex}>
              <Text style={vistas.accesoTitulo}>{a.titulo}</Text>
              <Text style={estilos.nota}>{a.texto}</Text>
            </View>
            {a.ruta === "/recepcion/cuentas" && resumen?.cuentasNuevas ? (
              <Text style={vistas.contador} accessibilityLabel={`${resumen.cuentasNuevas} por revisar`}>{resumen.cuentasNuevas}</Text>
            ) : null}
            <IconoCostura nombre="flecha" size={16} />
          </Pressable>
        ))}
      </View>

      {resumen ? (
        <>
          <Text style={estilos.seccion}>Próximas entregas</Text>
          {resumen.proximos.length === 0 ? <Text style={estilos.texto}>No hay pedidos activos para mostrar.</Text> : null}
          {resumen.proximos.map((p) => (
            <TarjetaPedido key={p.id} pedido={p} accion="Abrir pedido" alPulsar={() => router.push({ pathname: "/recepcion/pedido/[codigo]", params: { codigo: p.codigo } })} />
          ))}
        </>
      ) : null}
    </PantallaRecepcion>
  );
}

const vistas = StyleSheet.create({
  accesos: { gap: 8 },
  acceso: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: radio.tarjeta, borderWidth: 1, borderColor: marca.lila, backgroundColor: marca.blanco, ...sombraTarjeta },
  sello: { width: 40, height: 40, borderRadius: radio.campo, alignItems: "center", justifyContent: "center" },
  accesoTitulo: { ...tipo.etiqueta, color: tema.titulo },
  contador: { ...tipo.etiqueta, minWidth: 26, textAlign: "center", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1, borderColor: marca.rosaIntenso, backgroundColor: marca.amarilloSuave, color: tema.texto },
});
