import { router, type Href } from "expo-router";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { cerrarSesion } from "../auth/sesion";
import { estilos } from "../theme/estilos";
import { espacio, marca, radio, sombraTarjeta, tema, tipo } from "../theme/marca";
import { IconoCostura } from "./Marca";
import type { NombreIcono } from "./Iconos";

export type SeccionAdmin = "resumen" | "pedidos" | "inventario" | "pagos";
export type SeccionRecepcion = "inicio" | "clientes" | "pedidos" | "entregas";
export type SeccionCliente = "pedidos" | "medidas" | "servicios" | "solicitudes";

type Seccion<C extends string> = { clave: C; nombre: string; icono: NombreIcono; ruta: Href };

// Mismas secciones que la barra lateral de AdminWeb; Usuarios y Servicios se
// abren desde «Resumen» (accesos directos), como en el panel web.
const SECCIONES_ADMIN: Seccion<SeccionAdmin>[] = [
  { clave: "resumen", nombre: "Resumen", icono: "resumen", ruta: "/admin" },
  { clave: "pedidos", nombre: "Pedidos", icono: "prenda", ruta: "/admin/pedidos" },
  { clave: "inventario", nombre: "Inventario", icono: "inventario", ruta: "/admin/inventario" },
  { clave: "pagos", nombre: "Pagos", icono: "pagos", ruta: "/admin/pagos" },
];

// Mismas secciones que la barra lateral de recepción en Frontend (01/12/2026).
const SECCIONES_RECEPCION: Seccion<SeccionRecepcion>[] = [
  { clave: "inicio", nombre: "Inicio", icono: "resumen", ruta: "/recepcion" },
  { clave: "clientes", nombre: "Clientes", icono: "persona", ruta: "/recepcion/clientes" },
  { clave: "pedidos", nombre: "Pedidos", icono: "prenda", ruta: "/recepcion/pedidos" },
  { clave: "entregas", nombre: "Entregas", icono: "calendario", ruta: "/recepcion/entregas" },
];

// Mismas secciones que la barra del portal del cliente en Frontend (07/12/2026).
const SECCIONES_CLIENTE: Seccion<SeccionCliente>[] = [
  { clave: "pedidos", nombre: "Pedidos", icono: "prenda", ruta: "/cliente" },
  { clave: "medidas", nombre: "Medidas", icono: "aguja", ruta: "/cliente/medidas" },
  { clave: "servicios", nombre: "Servicios", icono: "servicios", ruta: "/cliente/servicios" },
  { clave: "solicitudes", nombre: "Solicitar", icono: "mas", ruta: "/cliente/solicitudes" },
];

function Navegacion<C extends string>({ secciones, activa }: { secciones: Seccion<C>[]; activa: C }) {
  return (
    <View style={vistas.nav} accessibilityRole="tablist">
      {secciones.map((s) => {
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

/** Barra inferior «Navegación inferior · Administradora» del Figma. */
export function NavegacionAdmin({ activa }: { activa: SeccionAdmin }) {
  return <Navegacion secciones={SECCIONES_ADMIN} activa={activa} />;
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
  return <Marco saludo="Panel de administración" titulo={titulo} descripcion={descripcion} nav={<NavegacionAdmin activa={activa} />}>{children}</Marco>;
}

/** Marco de las pantallas de recepción, con su barra inferior. */
export function PantallaRecepcion({ activa, titulo, descripcion, children }: Omit<Props, "activa"> & { activa: SeccionRecepcion }) {
  return <Marco saludo="Recepción" titulo={titulo} descripcion={descripcion} nav={<Navegacion secciones={SECCIONES_RECEPCION} activa={activa} />}>{children}</Marco>;
}

/** Marco del portal del cliente, con su barra inferior. */
export function PantallaCliente({ activa, titulo, descripcion, children }: Omit<Props, "activa"> & { activa: SeccionCliente }) {
  return <Marco saludo="Mi portal" titulo={titulo} descripcion={descripcion} nav={<Navegacion secciones={SECCIONES_CLIENTE} activa={activa} />}>{children}</Marco>;
}

/**
 * Pantallas de mostrador que comparten recepción y administradora (clientes,
 * pedidos, entregas): muestra la barra inferior del perfil que entró.
 */
export function PantallaMostrador({ rol, recepcion, admin, titulo, descripcion, children }: { rol: string | undefined; recepcion: SeccionRecepcion; admin: SeccionAdmin; titulo?: string; descripcion?: string; children: ReactNode }) {
  return rol === "administradora"
    ? <PantallaAdmin activa={admin} titulo={titulo} descripcion={descripcion}>{children}</PantallaAdmin>
    : <PantallaRecepcion activa={recepcion} titulo={titulo} descripcion={descripcion}>{children}</PantallaRecepcion>;
}

function Marco({ saludo, titulo, descripcion, nav, children }: { saludo: string; titulo?: string; descripcion?: string; nav: ReactNode; children: ReactNode }) {
  return (
    // Sube el contenido cuando aparece el teclado (formularios de mostrador).
    <KeyboardAvoidingView style={vistas.raiz} behavior="padding">
      <ScrollView contentContainerStyle={[estilos.contenedor, vistas.contenido]} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <BarraFranCosturas />
        {titulo ? (
          <View style={vistas.cabecera}>
            <Text style={vistas.saludo}>{saludo}</Text>
            <Text style={estilos.titulo}>{titulo}</Text>
            {descripcion ? <Text style={estilos.texto}>{descripcion}</Text> : null}
          </View>
        ) : null}
        {children}
      </ScrollView>
      <View style={vistas.navZona}>
        {nav}
      </View>
    </KeyboardAvoidingView>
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
