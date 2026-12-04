import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../../src/api/auth";
import {
  guardarColoresTela,
  obtenerImagenTela,
  obtenerTela,
  quitarImagenTela,
  subirImagenTela,
  type Tela,
} from "../../../src/api/admin";
import { useSesionAdmin } from "../../../src/auth/useSesionAdmin";
import { DatosTela, FotosPorColor } from "../../../src/components/admin/EdicionTela";
import { elegirImagen, type OrigenImagen } from "../../../src/components/elegirImagen";
import { BotonMarca, CampoMarca, IconoCostura } from "../../../src/components/Marca";
import { PantallaAdmin } from "../../../src/components/PantallaAdmin";
import { dinero, metros } from "../../../src/components/formato";
import { estilos } from "../../../src/theme/estilos";
import { espacio, marca, radio, sombraTarjeta, tema, tipo } from "../../../src/theme/marca";

/** Ficha de una tela: datos, foto (cámara o galería), colores y foto por color. */
export default function FichaTela() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [tela, setTela] = useState<Tela | null>(null);
  const [imagen, setImagen] = useState<string | null>(null);
  const [colores, setColores] = useState<string[]>([]);
  const [nuevoColor, setNuevoColor] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const mostrarTela = async (actual: Tela) => {
    setTela(actual);
    setColores(actual.colores_disponibles);
    setImagen(actual.tiene_imagen ? await obtenerImagenTela(actual.id) : null);
  };

  const cargar = useCallback(async () => {
    try {
      await mostrarTela(await obtenerTela(Number(id)));
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  }, [id]);

  const { error } = useSesionAdmin(cargar);
  const aviso = errorCarga ?? error;

  const subir = async (origen: OrigenImagen) => {
    if (!tela) return;
    setMensaje(null);
    setErrorCarga(null);
    try {
      const archivo = await elegirImagen(origen);
      if (!archivo) return;
      setGuardando(true);
      const actualizada = await subirImagenTela(tela.id, archivo);
      await mostrarTela(actualizada);
      setMensaje("Imagen guardada.");
    } catch (e) {
      // Los avisos de permisos o tamaño vienen de elegirImagen; los de la API, de axios.
      setErrorCarga(e instanceof Error && !("isAxiosError" in e) ? e.message : mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  const quitar = () => {
    if (!tela) return;
    Alert.alert("Quitar imagen", `¿Quitar la imagen de ${tela.nombre}?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Quitar",
        style: "destructive",
        onPress: () => {
          void (async () => {
            setGuardando(true);
            setMensaje(null);
            try {
              await mostrarTela(await quitarImagenTela(tela.id));
              setMensaje("Imagen quitada.");
            } catch (e) {
              setErrorCarga(mensajeDeError(e));
            } finally {
              setGuardando(false);
            }
          })();
        },
      },
    ]);
  };

  const anadirColor = () => {
    const limpio = nuevoColor.trim();
    if (!limpio) return;
    if (!colores.some((c) => c.toLowerCase() === limpio.toLowerCase())) setColores((a) => [...a, limpio]);
    setNuevoColor("");
  };

  const guardarColores = async () => {
    if (!tela) return;
    setGuardando(true);
    setMensaje(null);
    try {
      const actualizada = await guardarColoresTela(tela.id, colores);
      setTela(actualizada);
      setColores(actualizada.colores_disponibles);
      setMensaje("Colores guardados.");
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  const coloresCambiaron = tela !== null && colores.join("|") !== tela.colores_disponibles.join("|");

  return (
    <PantallaAdmin activa="inventario">
      <Pressable accessibilityRole="button" accessibilityLabel="Volver al inventario" onPress={() => (router.canGoBack() ? router.back() : router.replace("/admin/inventario"))} hitSlop={8} style={vistas.volver}>
        <IconoCostura nombre="flecha" size={18} />
        <Text style={vistas.enlace}>Inventario</Text>
      </Pressable>

      {aviso ? <Text accessibilityRole="alert" style={estilos.error}>{aviso}</Text> : null}
      {mensaje ? <Text accessibilityRole="alert" style={vistas.exito}>{mensaje}</Text> : null}
      {cargando ? <Text style={estilos.texto}>Cargando tela…</Text> : null}

      {tela ? (
        <>
          <View style={[estilos.tarjetaBlanca, vistas.tarjeta]}>
            <Text style={vistas.codigo}>FICHA DE TELA</Text>
            <Text style={estilos.titulo}>{tela.nombre}</Text>
            <Text style={estilos.texto}>
              Color principal {tela.color} · {metros(tela.metros_disponibles)} · mínimo {metros(tela.stock_minimo)}
            </Text>
            <Text style={estilos.nota}>{dinero(tela.precio_metro)} por metro · {tela.proveedor}</Text>
          </View>

          <DatosTela key={[tela.nombre, tela.color, tela.precio_metro, tela.proveedor, tela.stock_minimo].join("|")} tela={tela} alActualizar={(t) => { void mostrarTela(t); setMensaje("Datos de la tela guardados."); }} />

          <View style={[estilos.tarjetaBlanca, vistas.tarjeta]}>
            <Text style={estilos.seccion}>Imagen de la tela</Text>
            <View style={vistas.foto}>
              {imagen ? (
                <Image source={{ uri: imagen }} style={vistas.imagen} resizeMode="contain" accessibilityLabel={`Foto de la tela ${tela.nombre}`} />
              ) : (
                <Text style={estilos.nota}>Sin imagen todavía.</Text>
              )}
            </View>
            <BotonMarca onPress={() => void subir("camara")} cargando={guardando} accessibilityLabel="Tomar foto">Tomar foto</BotonMarca>
            <BotonMarca secundario onPress={() => void subir("galeria")} disabled={guardando} accessibilityLabel="Elegir de la galería">Elegir de la galería</BotonMarca>
            {tela.tiene_imagen ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Quitar imagen" onPress={quitar} disabled={guardando} style={vistas.quitar}>
                <Text style={vistas.quitarTexto}>Quitar imagen</Text>
              </Pressable>
            ) : null}
            <Text style={estilos.nota}>JPG, PNG o WebP. Máximo 2 MB.</Text>
          </View>

          <View style={[estilos.tarjetaBlanca, vistas.tarjeta]}>
            <Text style={estilos.seccion}>Colores disponibles</Text>
            {colores.length === 0 ? <Text style={estilos.texto}>Aún no hay colores registrados.</Text> : (
              <View style={vistas.colores}>
                {colores.map((c) => (
                  <Pressable key={c} accessibilityRole="button" accessibilityLabel={`Quitar color ${c}`} onPress={() => setColores((a) => a.filter((x) => x !== c))} style={[estilos.chip, vistas.color]}>
                    <Text style={estilos.chipTexto}>{c}</Text>
                    <Text style={vistas.equis}>×</Text>
                  </Pressable>
                ))}
              </View>
            )}
            <CampoMarca
              etiqueta="Nuevo color"
              icono="mas"
              placeholder="Ej. Azul marino"
              maxLength={40}
              value={nuevoColor}
              onChangeText={setNuevoColor}
              onSubmitEditing={anadirColor}
              accessibilityLabel="Nuevo color"
              accion={<Pressable accessibilityRole="button" accessibilityLabel="Añadir color" onPress={anadirColor} hitSlop={6}><Text style={vistas.enlace}>Añadir</Text></Pressable>}
            />
            <BotonMarca onPress={() => void guardarColores()} disabled={!coloresCambiaron || guardando} accessibilityLabel="Guardar colores">Guardar colores</BotonMarca>
          </View>

          <FotosPorColor tela={tela} alActualizar={(t) => { void mostrarTela(t); setMensaje("Foto del color actualizada."); }} />
        </>
      ) : null}
    </PantallaAdmin>
  );
}

const vistas = StyleSheet.create({
  volver: { minHeight: 32, flexDirection: "row", alignItems: "center", gap: 6 },
  enlace: { ...tipo.etiqueta, color: tema.titulo },
  exito: { ...tipo.cuerpo, color: tema.exito, padding: 12, borderRadius: radio.campo, backgroundColor: marca.blanco, borderWidth: 1, borderColor: tema.exito },
  tarjeta: { gap: espacio.lista },
  codigo: { ...tipo.mini, color: tema.encabezado },
  foto: { minHeight: 180, alignItems: "center", justifyContent: "center", overflow: "hidden", borderRadius: radio.campo, borderWidth: 2, borderStyle: "dashed", borderColor: marca.lila, backgroundColor: marca.blancoLavanda, ...sombraTarjeta },
  imagen: { width: "100%", aspectRatio: 4 / 3 },
  quitar: { alignItems: "center", paddingVertical: 8 },
  quitarTexto: { ...tipo.etiqueta, color: tema.error },
  colores: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  color: { backgroundColor: marca.blanco, borderWidth: 1, borderColor: marca.lila, paddingVertical: 6 },
  equis: { fontSize: 14, fontWeight: "700", color: tema.texto },
});
