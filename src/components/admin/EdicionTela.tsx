import { useEffect, useState } from "react";
import { Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../api/auth";
import { editarTela, obtenerImagenColor, quitarImagenColor, subirImagenColor, type ColorTela, type Tela } from "../../api/admin";
import { estilos } from "../../theme/estilos";
import { marca, radio, tema, tipo } from "../../theme/marca";
import { elegirImagen, type OrigenImagen } from "../elegirImagen";
import { BotonMarca, CampoMarca } from "../Marca";
import { Avisos, Tarjeta, piezas } from "../Mostrador";

/** Corregir nombre, color, precio, proveedor y stock mínimo (PATCH /telas/{id}/). */
export function DatosTela({ tela, alActualizar }: { tela: Tela; alActualizar: (t: Tela) => void }) {
  const [abierto, setAbierto] = useState(false);
  const [datos, setDatos] = useState({ nombre: tela.nombre, color: tela.color, precio_metro: tela.precio_metro, proveedor: tela.proveedor, stock_minimo: tela.stock_minimo });
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    setGuardando(true);
    setError(null);
    try {
      alActualizar(await editarTela(tela.id, { ...datos, precio_metro: datos.precio_metro.trim().replace(",", "."), stock_minimo: datos.stock_minimo.trim().replace(",", ".") }));
      setAbierto(false);
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  const cambiar = (clave: keyof typeof datos) => (valor: string) => setDatos((d) => ({ ...d, [clave]: valor }));

  return (
    <Tarjeta icono="editar" titulo="Datos de la tela">
      <Avisos error={error} />
      {!abierto ? (
        <BotonMarca secundario onPress={() => setAbierto(true)} accessibilityLabel="Editar datos de la tela">Editar nombre, precio, proveedor o mínimo</BotonMarca>
      ) : (
        <>
          <CampoMarca etiqueta="Nombre" maxLength={150} value={datos.nombre} onChangeText={cambiar("nombre")} accessibilityLabel="Nombre de la tela" />
          <CampoMarca etiqueta="Color principal" maxLength={60} value={datos.color} onChangeText={cambiar("color")} accessibilityLabel="Color principal" />
          <CampoMarca etiqueta="Precio por metro" keyboardType="decimal-pad" value={datos.precio_metro} onChangeText={cambiar("precio_metro")} accessibilityLabel="Precio por metro de la tela" />
          <CampoMarca etiqueta="Proveedor" maxLength={150} value={datos.proveedor} onChangeText={cambiar("proveedor")} accessibilityLabel="Proveedor de la tela" />
          <CampoMarca etiqueta="Stock mínimo (m)" keyboardType="decimal-pad" value={datos.stock_minimo} onChangeText={cambiar("stock_minimo")} accessibilityLabel="Stock mínimo" />
          <Text style={estilos.nota}>Los metros disponibles se cambian con «Ajustar» en el inventario.</Text>
          <BotonMarca onPress={() => void guardar()} cargando={guardando} disabled={!datos.nombre.trim()} accessibilityLabel="Guardar datos de la tela">Guardar datos</BotonMarca>
          <BotonMarca secundario onPress={() => setAbierto(false)} accessibilityLabel="Cancelar edición de la tela">Cancelar</BotonMarca>
        </>
      )}
    </Tarjeta>
  );
}

function FilaColor({ tela, color, alActualizar }: { tela: Tela; color: ColorTela; alActualizar: (t: Tela) => void }) {
  const [imagen, setImagen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!color.tiene_imagen) return;
    let vigente = true;
    obtenerImagenColor(tela.id, color.id).then((i) => { if (vigente) setImagen(i); }).catch(() => undefined);
    return () => { vigente = false; };
  }, [tela.id, color.id, color.tiene_imagen, color.imagen_actualizada_en]);

  const subir = async (origen: OrigenImagen) => {
    setError(null);
    try {
      const archivo = await elegirImagen(origen, `color-${color.id}`);
      if (!archivo) return;
      setGuardando(true);
      alActualizar(await subirImagenColor(tela.id, color.id, archivo));
    } catch (e) {
      setError(e instanceof Error && !("isAxiosError" in e) ? e.message : mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  const quitar = () => {
    Alert.alert("Quitar foto", `¿Quitar la foto del color ${color.nombre}?`, [
      { text: "Cancelar", style: "cancel" },
      { text: "Quitar", style: "destructive", onPress: () => void (async () => {
        setGuardando(true);
        try { alActualizar(await quitarImagenColor(tela.id, color.id)); } catch (e) { setError(mensajeDeError(e)); } finally { setGuardando(false); }
      })() },
    ]);
  };

  return (
    <View style={vistas.color}>
      <View style={vistas.miniatura}>
        {color.tiene_imagen && imagen ? <Image source={{ uri: imagen }} style={vistas.imagen} accessibilityLabel={`Foto del color ${color.nombre}`} /> : <Text style={estilos.nota}>Sin foto</Text>}
      </View>
      <View style={piezas.flex}>
        <Text style={vistas.nombre}>{color.nombre}</Text>
        {error ? <Text accessibilityRole="alert" style={vistas.error}>{error}</Text> : null}
        <View style={vistas.acciones}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Tomar foto del color ${color.nombre}`} disabled={guardando} onPress={() => void subir("camara")} hitSlop={6}><Text style={vistas.enlace}>Cámara</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Elegir foto del color ${color.nombre}`} disabled={guardando} onPress={() => void subir("galeria")} hitSlop={6}><Text style={vistas.enlace}>Galería</Text></Pressable>
          {color.tiene_imagen ? <Pressable accessibilityRole="button" accessibilityLabel={`Quitar foto del color ${color.nombre}`} disabled={guardando} onPress={quitar} hitSlop={6}><Text style={vistas.peligro}>Quitar</Text></Pressable> : null}
        </View>
      </View>
    </View>
  );
}

/** Foto por color (igual que «Ficha de tela · Foto por color» de AdminWeb). */
export function FotosPorColor({ tela, alActualizar }: { tela: Tela; alActualizar: (t: Tela) => void }) {
  const colores = tela.colores ?? [];
  return (
    <Tarjeta icono="camara" titulo="Foto por color">
      <Text style={estilos.nota}>Cada color guardado puede tener su propia foto. JPG, PNG o WebP, máximo 2 MB.</Text>
      {colores.length === 0 ? <Text style={estilos.texto}>Guarda primero los colores disponibles.</Text> : null}
      {colores.map((c, i) => (
        <View key={c.id} style={i > 0 ? piezas.separador : undefined}>
          <FilaColor tela={tela} color={c} alActualizar={alActualizar} />
        </View>
      ))}
    </Tarjeta>
  );
}

const vistas = StyleSheet.create({
  color: { flexDirection: "row", alignItems: "center", gap: 10 },
  miniatura: { width: 64, height: 64, borderRadius: radio.campo, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: marca.blancoLavanda, borderWidth: 1, borderColor: marca.lila },
  imagen: { width: 64, height: 64 },
  nombre: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: tema.texto },
  acciones: { flexDirection: "row", gap: 16, paddingTop: 4 },
  enlace: { ...tipo.etiqueta, color: tema.titulo },
  peligro: { ...tipo.etiqueta, color: tema.error },
  error: { ...tipo.nota, color: tema.error },
});
