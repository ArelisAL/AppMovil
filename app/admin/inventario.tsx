import { useCallback, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import { ajustarStockTela, listarTelas, listarTelasStockBajo, type Tela } from "../../src/api/admin";
import { useSesionAdmin } from "../../src/auth/useSesionAdmin";
import { BotonMarca, CampoMarca, IconoCostura } from "../../src/components/Marca";
import { PantallaAdmin } from "../../src/components/PantallaAdmin";
import { metros } from "../../src/components/formato";
import { estilos } from "../../src/theme/estilos";
import { espacio, marca, radio, sombraTarjeta, tema, tipo } from "../../src/theme/marca";

/** 11 · Inventario de telas y 14 · Ajustar stock (administradora). */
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

      {cargando ? <Text style={estilos.texto}>Cargando telas…</Text> : null}
      {!cargando && !aviso && telas.length === 0 ? <Text style={estilos.texto}>Aún no hay telas registradas.</Text> : null}

      {telas.length > 0 ? (
        <View style={vistas.lista}>
          {telas.map((t, i) => (
            <View key={t.id} style={[vistas.fila, i === telas.length - 1 && vistas.filaUltima]}>
              <View style={vistas.filaTexto}>
                <Text style={vistas.tela}>{t.nombre}</Text>
                <Text style={estilos.nota}>{t.color}{t.proveedor ? ` · ${t.proveedor}` : ""} · mínimo {metros(t.stock_minimo)}</Text>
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
