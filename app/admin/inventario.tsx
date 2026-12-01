import { router } from "expo-router";
import { useCallback, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import { ajustarStockTela, crearTela, listarTelas, listarTelasStockBajo, type Tela } from "../../src/api/admin";
import { useSesionAdmin } from "../../src/auth/useSesionAdmin";
import { BotonMarca, CampoMarca, IconoCostura } from "../../src/components/Marca";
import { PantallaAdmin } from "../../src/components/PantallaAdmin";
import { dinero, metros } from "../../src/components/formato";
import { estilos } from "../../src/theme/estilos";
import { espacio, marca, radio, sombraTarjeta, tema, tipo } from "../../src/theme/marca";

const TELA_VACIA = { nombre: "", color: "", metros: "", precio: "", proveedor: "", minimo: "5", colores: "" };

/** 11 · Inventario de telas, 14 · Ajustar stock y agregar tela (administradora). */
export default function InventarioAdmin() {
  const [telas, setTelas] = useState<Tela[]>([]);
  const [bajas, setBajas] = useState<Tela[]>([]);
  const [totalBajas, setTotalBajas] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [ajustando, setAjustando] = useState<Tela | null>(null);
  const [valor, setValor] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [errorAjuste, setErrorAjuste] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [nueva, setNueva] = useState(TELA_VACIA);
  const [errorNueva, setErrorNueva] = useState<string | null>(null);

  const cambiarNueva = (campo: keyof typeof TELA_VACIA) => (valor: string) => setNueva((a) => ({ ...a, [campo]: valor }));

  const guardarNueva = async () => {
    setGuardando(true);
    setErrorNueva(null);
    try {
      const tela = await crearTela({
        nombre: nueva.nombre,
        color: nueva.color,
        metros_disponibles: nueva.metros.trim().replace(",", "."),
        precio_metro: nueva.precio.trim().replace(",", "."),
        proveedor: nueva.proveedor,
        stock_minimo: nueva.minimo.trim().replace(",", "."),
        colores_disponibles: nueva.colores.split(",").map((c) => c.trim()).filter(Boolean),
      });
      setCreando(false);
      setNueva(TELA_VACIA);
      setExito(`${tela.nombre} agregada al inventario. Agrégale la foto desde su ficha.`);
      await cargar();
    } catch (e) {
      setErrorNueva(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  const cargar = useCallback(async () => {
    try {
      const [lista, stockBajo] = await Promise.all([listarTelas(pagina), listarTelasStockBajo()]);
      setTelas(lista.results);
      setTotal(lista.count);
      setBajas(stockBajo.results);
      setTotalBajas(stockBajo.count);
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  }, [pagina]);

  const { error } = useSesionAdmin(cargar);
  const aviso = errorCarga ?? error;
  const paginas = Math.max(1, Math.ceil(total / 20));

  const abrir = (tela: Tela) => { setAjustando(tela); setValor(""); setErrorAjuste(null); setExito(null); };
  const cerrar = () => { if (!guardando) setAjustando(null); };

  const guardar = async () => {
    if (!ajustando) return;
    const limpio = valor.trim().replace(",", ".");
    if (!limpio) { setErrorAjuste("Escribe los metros disponibles."); return; }
    setGuardando(true);
    setErrorAjuste(null);
    try {
      const actualizada = await ajustarStockTela(ajustando.id, limpio);
      setAjustando(null);
      setExito(`${actualizada.nombre} · ${actualizada.color}: ahora ${metros(actualizada.metros_disponibles)}.`);
      await cargar();
    } catch (e) {
      setErrorAjuste(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <PantallaAdmin activa="inventario" titulo="Inventario de telas" descripcion="Telas y alertas de existencias.">
      {aviso ? <Text accessibilityRole="alert" style={estilos.error}>{aviso}</Text> : null}
      {exito ? <Text accessibilityRole="alert" style={vistas.exito}>{exito}</Text> : null}

      {totalBajas > 0 ? (
        <View style={vistas.alerta} accessibilityRole="alert">
          <IconoCostura nombre="alerta" size={20} color={tema.error} />
          <View style={vistas.alertaTexto}>
            <Text style={vistas.alertaTitulo}>Stock bajo en {totalBajas} tela{totalBajas === 1 ? "" : "s"}</Text>
            <Text style={estilos.nota}>
              {bajas.map((t) => `${t.nombre} · ${t.color} (${metros(t.metros_disponibles)})`).join(", ")} en su mínimo o por debajo.
            </Text>
          </View>
        </View>
      ) : null}

      <BotonMarca secundario onPress={() => { setCreando(true); setErrorNueva(null); setExito(null); }} accessibilityLabel="Agregar tela">Agregar tela</BotonMarca>

      {cargando ? <Text style={estilos.texto}>Cargando telas…</Text> : null}
      {!cargando && !aviso && telas.length === 0 ? <Text style={estilos.texto}>Aún no hay telas registradas.</Text> : null}

      {telas.length > 0 ? (
        <View style={vistas.lista}>
          {telas.map((t, i) => (
            <View key={t.id} style={[vistas.fila, i === telas.length - 1 && vistas.filaUltima]}>
              <View style={vistas.filaTexto}>
                <Text style={vistas.tela}>{t.nombre}</Text>
                <Text style={estilos.nota}>{t.color}{t.proveedor ? ` · ${t.proveedor}` : ""} · mínimo {metros(t.stock_minimo)} · {dinero(t.precio_metro)}/m</Text>
                {t.colores_disponibles?.length ? <Text style={estilos.nota}>Colores: {t.colores_disponibles.join(", ")}</Text> : null}
                <Pressable accessibilityRole="button" accessibilityLabel={`Foto y colores de ${t.nombre}`} onPress={() => router.push({ pathname: "/admin/tela/[id]", params: { id: String(t.id) } })} hitSlop={6} style={vistas.ficha}>
                  <IconoCostura nombre="editar" size={14} />
                  <Text style={vistas.ajustarTexto}>{t.tiene_imagen ? "Ver foto y colores" : "Agregar foto y colores"}</Text>
                </Pressable>
              </View>
              <View style={vistas.filaDerecha}>
                <Text style={[vistas.metros, t.stock_bajo && vistas.metrosBajos]}>{metros(t.metros_disponibles)}</Text>
                <View style={[estilos.estado, { backgroundColor: t.stock_bajo ? tema.error : marca.verdeMenta }]}>
                  <Text style={[estilos.estadoTexto, t.stock_bajo && vistas.textoBlanco]}>{t.stock_bajo ? "STOCK BAJO" : "CON STOCK"}</Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={`Ajustar ${t.nombre} ${t.color}`} onPress={() => abrir(t)} hitSlop={6} style={vistas.ajustar}>
                  <Text style={vistas.ajustarTexto}>Ajustar</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {!cargando && total > 20 ? (
        <View style={vistas.paginacion}>
          <Pressable accessibilityRole="button" accessibilityLabel="Anterior" disabled={pagina <= 1} onPress={() => { setPagina((a) => a - 1); setCargando(true); }} hitSlop={8}>
            <Text style={[vistas.enlace, pagina <= 1 && vistas.inactivo]}>‹ Anterior</Text>
          </Pressable>
          <Text style={vistas.enlace}>{pagina} / {paginas}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Siguiente" disabled={pagina >= paginas} onPress={() => { setPagina((a) => a + 1); setCargando(true); }} hitSlop={8}>
            <Text style={[vistas.enlace, pagina >= paginas && vistas.inactivo]}>Siguiente ›</Text>
          </Pressable>
        </View>
      ) : null}

      <Modal visible={creando} transparent animationType="slide" onRequestClose={() => { if (!guardando) setCreando(false); }}>
        <KeyboardAvoidingView style={vistas.capa} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <Pressable style={vistas.capaToque} accessibilityLabel="Cerrar" onPress={() => { if (!guardando) setCreando(false); }} />
          <ScrollView style={vistas.hojaScroll} contentContainerStyle={vistas.hoja} keyboardShouldPersistTaps="handled">
            <View style={vistas.asa} />
            <Text style={vistas.hojaTitulo}>Agregar tela</Text>
            <CampoMarca etiqueta="Nombre" maxLength={120} value={nueva.nombre} onChangeText={cambiarNueva("nombre")} accessibilityLabel="Nombre de la tela" />
            <CampoMarca etiqueta="Color principal" maxLength={80} value={nueva.color} onChangeText={cambiarNueva("color")} accessibilityLabel="Color principal" />
            <CampoMarca etiqueta="Metros disponibles" keyboardType="decimal-pad" value={nueva.metros} onChangeText={cambiarNueva("metros")} accessibilityLabel="Metros de la tela nueva" />
            <CampoMarca etiqueta="Precio por metro" keyboardType="decimal-pad" value={nueva.precio} onChangeText={cambiarNueva("precio")} accessibilityLabel="Precio por metro" />
            <CampoMarca etiqueta="Proveedor" maxLength={150} value={nueva.proveedor} onChangeText={cambiarNueva("proveedor")} accessibilityLabel="Proveedor" />
            <CampoMarca etiqueta="Stock mínimo (m)" keyboardType="decimal-pad" value={nueva.minimo} onChangeText={cambiarNueva("minimo")} accessibilityLabel="Stock mínimo" />
            <CampoMarca etiqueta="Colores disponibles (opcional)" placeholder="Rojo, Azul marino, Beige" value={nueva.colores} onChangeText={cambiarNueva("colores")} accessibilityLabel="Colores disponibles" ayuda="Sepáralos con comas. La foto se agrega desde la ficha de la tela." />
            {errorNueva ? <Text accessibilityRole="alert" style={estilos.error}>{errorNueva}</Text> : null}
            <BotonMarca onPress={() => void guardarNueva()} cargando={guardando} accessibilityLabel="Guardar tela">Guardar tela</BotonMarca>
            <Pressable accessibilityRole="button" accessibilityLabel="Cancelar alta de tela" onPress={() => setCreando(false)} style={vistas.cancelar}>
              <Text style={vistas.enlace}>Cancelar</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={ajustando !== null} transparent animationType="slide" onRequestClose={cerrar}>
        <KeyboardAvoidingView style={vistas.capa} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <Pressable style={vistas.capaToque} accessibilityLabel="Cerrar" onPress={cerrar} />
          <View style={vistas.hoja}>
            <View style={vistas.asa} />
            <Text style={vistas.hojaTitulo}>Ajustar stock</Text>
            {ajustando ? (
              <Text style={estilos.texto}>
                {ajustando.nombre} · {ajustando.color} · mínimo {metros(ajustando.stock_minimo)} · hoy {metros(ajustando.metros_disponibles)}
              </Text>
            ) : null}
            <CampoMarca etiqueta="Metros disponibles" icono="aguja" placeholder="Ej. 25.0" keyboardType="decimal-pad" value={valor} onChangeText={setValor} accessibilityLabel="Metros disponibles" ayuda="Escribe los metros que hay ahora en el taller." />
            {errorAjuste ? <Text accessibilityRole="alert" style={estilos.error}>{errorAjuste}</Text> : null}
            <BotonMarca onPress={() => void guardar()} cargando={guardando} accessibilityLabel="Guardar ajuste">Guardar ajuste</BotonMarca>
            <Pressable accessibilityRole="button" accessibilityLabel="Cancelar" onPress={cerrar} style={vistas.cancelar}>
              <Text style={vistas.enlace}>Cancelar</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </PantallaAdmin>
  );
}

const vistas = StyleSheet.create({
  exito: { ...tipo.cuerpo, color: tema.exito, padding: 12, borderRadius: radio.campo, backgroundColor: marca.blanco, borderWidth: 1, borderColor: tema.exito },
  alerta: { flexDirection: "row", gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: tema.error, backgroundColor: marca.blanco },
  alertaTexto: { flex: 1, gap: 2 },
  alertaTitulo: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: tema.error },
  lista: { width: "100%", paddingVertical: 8, paddingHorizontal: espacio.tarjeta, borderRadius: radio.tarjeta, borderWidth: 1, borderColor: marca.lila, backgroundColor: marca.blanco, ...sombraTarjeta },
  fila: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: marca.lila },
  filaUltima: { borderBottomWidth: 0 },
  filaTexto: { flex: 1, gap: 2 },
  tela: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: tema.texto },
  filaDerecha: { alignItems: "flex-end", gap: 4 },
  metros: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: tema.texto },
  metrosBajos: { color: tema.error },
  textoBlanco: { color: marca.blanco },
  ajustar: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: radio.pastilla, borderWidth: 1, borderColor: marca.lila, backgroundColor: marca.blanco },
  ficha: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4, paddingVertical: 4, paddingHorizontal: 10, borderRadius: radio.pastilla, backgroundColor: marca.blancoLavanda },
  hojaScroll: { flexGrow: 0, maxHeight: "88%", borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: marca.blanco },
  ajustarTexto: { fontSize: 12, lineHeight: 16, fontWeight: "700", color: tema.titulo },
  paginacion: { minHeight: 32, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  enlace: { ...tipo.etiqueta, color: tema.titulo },
  inactivo: { fontWeight: "400", color: tema.texto, opacity: 0.5 },
  capa: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(69, 64, 90, 0.45)" },
  capaToque: { flex: 1 },
  hoja: { gap: 12, paddingTop: 12, paddingBottom: 28, paddingHorizontal: 20, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: marca.blanco },
  asa: { alignSelf: "center", width: 44, height: 4, borderRadius: 2, backgroundColor: marca.lila },
  hojaTitulo: { ...tipo.subtitulo, color: tema.titulo },
  cancelar: { alignItems: "center", paddingVertical: 6 },
});
