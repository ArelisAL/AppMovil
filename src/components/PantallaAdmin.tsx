import { router } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { cerrarSesion } from "../auth/sesion";
import { estilos } from "../theme/estilos";
import { espacio, marca, radio, sombraTarjeta, tema, tipo } from "../theme/marca";
import { IconoCostura } from "./Marca";
import type { NombreIcono } from "./Iconos";

export type SeccionAdmin = "resumen" | "pedidos" | "inventario" | "pagos";

type RutaAdmin = "/admin" | "/admin/pedidos" | "/admin/inventario" | "/admin/pagos";

// Mismas secciones que la barra lateral de AdminWeb; Usuarios y Servicios se
// abren desde «Resumen» (accesos directos), como en el panel web.
const SECCIONES: { clave: SeccionAdmin; nombre: string; icono: NombreIcono; ruta: RutaAdmin }[] = [
  { clave: "resumen", nombre: "Resumen", icono: "resumen", ruta: "/admin" },
  { clave: "pedidos", nombre: "Pedidos", icono: "prenda", ruta: "/admin/pedidos" },
  { clave: "inventario", nombre: "Inventario", icono: "inventario", ruta: "/admin/inventario" },
  { clave: "pagos", nombre: "Pagos", icono: "pagos", ruta: "/admin/pagos" },
];

/** Barra inferior «Navegación inferior · Administradora» del Figma. */
export function NavegacionAdmin({ activa }: { activa: SeccionAdmin }) {
  return (
    <View style={vistas.nav} accessibilityRole="tablist">
      {SECCIONES.map((s) => {
        const on = s.clave === activa;
        return (
          <Pressable
            key={s.clave}
            accessibilityRole="tab"
            accessibilityLabel={s.nombre}
            accessibilityState={{ selected: on }}
            onPress={() => { if (!on) router.replace(s.ruta); }}
            style={vistas.pestana}
          >
            <View style={[vistas.indicador, on && vistas.indicadorActivo]}>
              <IconoCostura nombre={s.icono} size={20} />
            </View>
            <Text style={[vistas.pestanaTexto, on && vistas.pestanaTextoActivo]}>{s.nombre}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Barra de marca con «Salir», igual que en «Mis pedidos». */
export function BarraFranCosturas() {
  return (
    <View style={vistas.barra}>
      <View style={vistas.marcaApp}>
        <IconoCostura nombre="tijeras" size={25} color={tema.titulo} />
        <Text style={vistas.marcaTexto}>Fran-Costuras</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={() => void cerrarSesion()} accessibilityLabel="Salir de la sesión" hitSlop={8} style={vistas.salir}>
        <Text style={vistas.salirTexto}>Salir</Text>
        <IconoCostura nombre="flecha" size={15} />
      </Pressable>
    </View>
  );
}

type Props = {
  activa: SeccionAdmin;
  titulo?: string;
  descripcion?: string;
  children: ReactNode;
};

/** Marco común de las pantallas de la administradora: barra, encabezado, contenido y navegación. */
export function PantallaAdmin({ activa, titulo, descripcion, children }: Props) {
  return (
    <View style={vistas.raiz}>
      <ScrollView contentContainerStyle={[estilos.contenedor, vistas.contenido]} keyboardShouldPersistTaps="handled">
        <BarraFranCosturas />
        {titulo ? (
          <View style={vistas.cabecera}>
            <Text style={vistas.saludo}>Panel de administración</Text>
            <Text style={estilos.titulo}>{titulo}</Text>
            {descripcion ? <Text style={estilos.texto}>{descripcion}</Text> : null}
          </View>
        ) : null}
        {children}
      </ScrollView>
      <View style={vistas.navZona}>
        <NavegacionAdmin activa={activa} />
      </View>
    </View>
  );
}

const vistas = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: tema.fondo },
  contenido: { paddingBottom: espacio.bloque },
  barra: { minHeight: 38, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  marcaApp: { flexDirection: "row", alignItems: "center", gap: 7 },
  marcaTexto: { ...tipo.seccion, color: tema.titulo },
  salir: { minHeight: 32, flexDirection: "row", alignItems: "center", gap: 4 },
  salirTexto: { ...tipo.etiqueta, color: tema.titulo },
  cabecera: { gap: 4 },
  saludo: { fontSize: 15, lineHeight: 20, fontWeight: "500", color: tema.encabezado },
  navZona: { paddingHorizontal: espacio.pantallaX, paddingTop: 8, paddingBottom: espacio.pantallaY, backgroundColor: tema.fondo },
  nav: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 4, padding: 8, borderRadius: radio.tarjeta, borderWidth: 1, borderColor: marca.lila, backgroundColor: marca.blanco, ...sombraTarjeta },
  pestana: { flex: 1, alignItems: "center", gap: 2, minHeight: 48, justifyContent: "center" },
  indicador: { width: 52, height: 28, borderRadius: radio.pastilla, alignItems: "center", justifyContent: "center" },
  indicadorActivo: { backgroundColor: marca.lila },
  pestanaTexto: { fontSize: 12, lineHeight: 16, fontWeight: "700", color: tema.texto },
  pestanaTextoActivo: { color: tema.titulo },
});
