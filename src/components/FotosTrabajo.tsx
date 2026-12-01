import { useCallback, useEffect, useState } from "react";
import { Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../api/auth";
import {
  listarFotos,
  obtenerFoto,
  quitarFoto,
  subirFoto,
  type FotoPedidoMovil,
} from "../api/pedidos";
import { elegirImagen, type OrigenImagen } from "./elegirImagen";
import { BotonMarca, EtiquetaSeccion, IconoCostura } from "./Marca";
import { estilos } from "../theme/estilos";
import { marca, radio, tema, tipo } from "../theme/marca";

const ETIQUETA_ESTADO: Record<string, string> = { EN_PROCESO: "En proceso", TERMINADO: "Terminado" };
export const MAX_FOTOS = 6;

/**
 * Fotos del trabajo del pedido (pedido de la cliente, 01/12/2026).
 * La costurera las toma con la cámara mientras el pedido está «En proceso» o
 * «Terminado»; la API decide si se permiten y las guarda en privado.
 */
export function useFotosPedido(codigo: string | undefined) {
  const [fotos, setFotos] = useState<FotoPedidoMovil[]>([]);
  const [imagenes, setImagenes] = useState<Record<number, string>>({});
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Cada foto se pide aparte (data URL privada); «version» vuelve a cargar la lista.
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!codigo) return;
    let vigente = true;
    void (async () => {
      try {
        const lista = await listarFotos(codigo);
        if (!vigente) return;
        setFotos(lista);
        for (const foto of lista) {
          const imagen = await obtenerFoto(codigo, foto.id);
          if (!vigente) return;
          setImagenes((actuales) => (actuales[foto.id] ? actuales : { ...actuales, [foto.id]: imagen }));
        }
      } catch (e) {
        if (vigente) setError(`No se pudieron cargar las fotos. ${mensajeDeError(e)}`);
      }
    })();
    return () => {
      vigente = false;
    };
  }, [codigo, version]);

  /** Devuelve true si se guardó una foto. */
  const agregar = useCallback(
    async (origen: OrigenImagen): Promise<boolean> => {
      if (!codigo) return false;
      setError(null);
      try {
        const archivo = await elegirImagen(origen, `pedido-${codigo}`);
        if (!archivo) return false;
        setSubiendo(true);
        await subirFoto(codigo, archivo);
        setVersion((v) => v + 1);
        return true;
      } catch (e) {
        setError(e instanceof Error && !("isAxiosError" in e) ? e.message : `No se pudo guardar la foto. ${mensajeDeError(e)}`);
        return false;
      } finally {
        setSubiendo(false);
      }
    },
    [codigo],
  );

  const quitar = useCallback(
    async (id: number) => {
      if (!codigo) return;
      setError(null);
      try {
        await quitarFoto(codigo, id);
        setFotos((actuales) => actuales.filter((foto) => foto.id !== id));
      } catch (e) {
        setError(`No se pudo quitar la foto. ${mensajeDeError(e)}`);
      }
    },
    [codigo],
  );

  return { fotos, imagenes, subiendo, error, agregar, quitar };
}

export function FotosTrabajo({
  estado,
  usuarioId,
  datos,
  soloLectura = false,
}: {
  estado: string;
  usuarioId: number | null;
  datos: ReturnType<typeof useFotosPedido>;
  /** Recepción y administración solo consultan: las fotos las toma la costurera. */
  soloLectura?: boolean;
}) {
  const { fotos, imagenes, subiendo, error, agregar, quitar } = datos;
  const puedeAgregar = !soloLectura && (estado === "EN_PROCESO" || estado === "TERMINADO") && fotos.length < MAX_FOTOS;

  function confirmarQuitar(foto: FotoPedidoMovil) {
    Alert.alert("Quitar foto", "¿Quitas esta foto del pedido?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Quitar", style: "destructive", onPress: () => void quitar(foto.id) },
    ]);
  }

  return (
    <View style={[estilos.tarjetaBlanca, vistas.tarjeta]}>
      <EtiquetaSeccion icono="camara">Fotos del trabajo</EtiquetaSeccion>
      <Text style={estilos.nota}>
        {soloLectura
          ? "Las fotos las toma la costurera asignada mientras trabaja el pedido."
          : estado === "PENDIENTE"
          ? "Podrás tomar fotos cuando el pedido esté «En proceso»."
          : `Toma fotos del trabajo terminado para que el taller vea cómo quedó. Máximo ${MAX_FOTOS}.`}
      </Text>
      {error ? <Text accessibilityRole="alert" style={estilos.error}>{error}</Text> : null}
      {fotos.length > 0 ? (
        <View style={vistas.rejilla}>
          {fotos.map((foto) => (
            <View key={foto.id} style={vistas.foto}>
              {imagenes[foto.id] ? (
                <Image source={{ uri: imagenes[foto.id] }} style={vistas.imagen} accessible accessibilityLabel={`Foto del trabajo tomada por ${foto.subida_por_nombre}`} />
              ) : (
                <View style={[vistas.imagen, vistas.vacia]}><Text style={estilos.nota}>Cargando…</Text></View>
              )}
              <Text style={estilos.nota}>{ETIQUETA_ESTADO[foto.estado_pedido] ?? foto.estado_pedido} · {new Date(foto.creada_en).toLocaleDateString("es-EC")}</Text>
              {!soloLectura && foto.subida_por === usuarioId && estado !== "ENTREGADO" ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Quitar foto" onPress={() => confirmarQuitar(foto)} hitSlop={8}>
                  <Text style={vistas.quitar}>Quitar</Text>
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>
      ) : estado !== "PENDIENTE" ? (
        <View style={vistas.sinFotos}><IconoCostura nombre="camara" size={20} color={tema.titulo} /><Text style={estilos.nota}>Aún no hay fotos.</Text></View>
      ) : null}
      {puedeAgregar ? (
        <View style={vistas.acciones}>
          <BotonMarca onPress={() => void agregar("camara")} cargando={subiendo} accessibilityLabel="Tomar foto con la cámara">Tomar foto</BotonMarca>
          <BotonMarca secundario onPress={() => void agregar("galeria")} disabled={subiendo} accessibilityLabel="Elegir foto de la galería">Elegir de la galería</BotonMarca>
        </View>
      ) : null}
    </View>
  );
}

const vistas = StyleSheet.create({
  tarjeta: { gap: 10 },
  rejilla: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  foto: { width: "47%", flexGrow: 1, gap: 4 },
  imagen: { width: "100%", aspectRatio: 4 / 3, borderRadius: radio.campo, borderWidth: 2, borderStyle: "dashed", borderColor: marca.lila, backgroundColor: marca.blancoLavanda },
  vacia: { alignItems: "center", justifyContent: "center" },
  quitar: { ...tipo.etiqueta, color: tema.error },
  sinFotos: { flexDirection: "row", alignItems: "center", gap: 8 },
  acciones: { gap: 8 },
});
