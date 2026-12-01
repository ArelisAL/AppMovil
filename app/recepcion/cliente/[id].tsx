import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../../src/api/auth";
import {
  editarCliente,
  eliminarCliente,
  listarMedidasCliente,
  obtenerCliente,
  type Cliente,
  type MedidaCliente,
} from "../../../src/api/mostrador";
import { useSesionPersonal } from "../../../src/auth/useSesionPersonal";
import { FormularioCliente, clienteVacio, type FormCliente } from "../../../src/components/FormularioCliente";
import { Paginacion } from "../../../src/components/ListaAdmin";
import { BotonMarca } from "../../../src/components/Marca";
import { Avisos, Tarjeta, Volver, piezas } from "../../../src/components/Mostrador";
import { PantallaMostrador } from "../../../src/components/PantallaAdmin";
import { fechaCorta } from "../../../src/components/formato";
import { estilos } from "../../../src/theme/estilos";
import { marca, radio, tema } from "../../../src/theme/marca";

/** Ficha del cliente: corregir datos, eliminar y ver el historial de medidas (solo lectura). */
export default function FichaCliente() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [edicion, setEdicion] = useState<FormCliente>(clienteVacio);
  const [tomas, setTomas] = useState<MedidaCliente[]>([]);
  const [totalTomas, setTotalTomas] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const [datos, medidas] = await Promise.all([obtenerCliente(Number(id)), listarMedidasCliente(Number(id), pagina)]);
      setCliente(datos);
      setEdicion({ nombre: datos.nombre, telefono: datos.telefono ?? "", correo: datos.correo ?? "", genero: datos.genero ?? null });
      setTomas(medidas.results);
      setTotalTomas(medidas.count);
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    }
  }, [id, pagina]);

  const { usuario, error } = useSesionPersonal(["recepcionista", "administradora"], cargar);

  const guardar = async () => {
    if (!cliente) return;
    setGuardando(true);
    setErrorCarga(null);
    setExito(null);
    try {
      const actualizado = await editarCliente(cliente.id, { ...edicion, nombre: edicion.nombre.trim(), telefono: edicion.telefono.trim(), correo: edicion.correo.trim() });
      setCliente(actualizado);
      setExito("Datos del cliente actualizados.");
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = () => {
    if (!cliente) return;
    Alert.alert(
      "Eliminar cliente",
      `¿Eliminar a ${cliente.nombre} y sus tomas de medidas? No se puede deshacer. Si tiene pedidos, el sistema no lo permitirá.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Sí, eliminar",
          style: "destructive",
          onPress: () => {
            void (async () => {
              setGuardando(true);
              try {
                await eliminarCliente(cliente.id);
                router.replace("/recepcion/clientes");
              } catch (e) {
                setErrorCarga(mensajeDeError(e));
              } finally {
                setGuardando(false);
              }
            })();
          },
        },
      ],
    );
  };

  return (
    <PantallaMostrador rol={usuario?.rol} recepcion="clientes" admin="resumen">
      <Volver texto="Clientes" ruta="/recepcion/clientes" />
      <Avisos error={errorCarga ?? error} exito={exito} />
      {cliente ? (
        <>
          <Text style={estilos.titulo}>{cliente.nombre}</Text>
          <Tarjeta icono="persona" titulo="Datos del cliente">
            <FormularioCliente valor={edicion} alCambiar={setEdicion} />
            <BotonMarca onPress={() => void guardar()} cargando={guardando} disabled={!edicion.nombre.trim()} accessibilityLabel="Guardar cambios del cliente">Guardar cambios</BotonMarca>
            <BotonMarca secundario onPress={eliminar} disabled={guardando} accessibilityLabel="Eliminar cliente">Eliminar cliente</BotonMarca>
          </Tarjeta>

          <Tarjeta icono="aguja" titulo="Historial de medidas" meta={`${totalTomas} toma${totalTomas === 1 ? "" : "s"}`}>
            <Text style={estilos.nota}>Solo la costurera toma medidas, desde el pedido que tiene asignado. Cada toma se guarda como un registro nuevo.</Text>
            {tomas.length === 0 ? <Text style={estilos.texto}>No hay tomas registradas.</Text> : null}
            {tomas.map((toma, i) => (
              <View key={toma.id} style={[vistas.toma, i > 0 && piezas.separador]}>
                <Text style={vistas.tomaTitulo}>{toma.categoria} · {toma.prenda ?? "Bebé"}</Text>
                <Text style={estilos.nota}>{fechaCorta(toma.fecha)} · {toma.tomada_por}</Text>
                <View style={vistas.medidas}>
                  {Object.entries(toma.valores_cm).map(([codigo, valor]) => (
                    <View key={codigo} style={vistas.medida}>
                      <Text style={vistas.medidaNombre}>{codigo.replace(/_/g, " ")}</Text>
                      <Text style={vistas.medidaValor}>{valor} cm</Text>
                    </View>
                  ))}
                </View>
              </View>
            ))}
            <Paginacion pagina={pagina} total={totalTomas} alCambiar={setPagina} />
          </Tarjeta>
        </>
      ) : !errorCarga && !error ? <Text style={estilos.texto}>Cargando ficha…</Text> : null}
    </PantallaMostrador>
  );
}

const vistas = StyleSheet.create({
  toma: { gap: 6 },
  tomaTitulo: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: tema.texto },
  medidas: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  medida: { width: "48%", flexGrow: 1, padding: 9, borderRadius: radio.campo, backgroundColor: marca.blancoLavanda },
  medidaNombre: { fontSize: 11, lineHeight: 16, color: tema.texto },
  medidaValor: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: tema.titulo },
});
