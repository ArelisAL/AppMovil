/**
 * Portal del cliente (07/12/2026) — una función por endpoint (AGENTS.md §4.2).
 * Mismos endpoints que el portal del Frontend, bajo /api/v1/portal/.
 * Ninguna regla de negocio vive aquí: la API decide y devuelve los importes ya calculados.
 */
import type { ArchivoImagen } from "./admin";
import { api } from "./client";

export interface Pagina<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface PerfilCliente {
  nombre: string;
  correo: string | null;
  telefono: string | null;
}

export interface PedidoPortal {
  codigo: string;
  prenda: string;
  descripcion: string;
  estado: string;
  estado_display: string;
  fecha_entrega: string;
  creado_en: string;
  entregado_en: string | null;
}

export interface CambioEstadoPortal {
  estado_anterior: string;
  estado_nuevo: string;
  fecha_hora: string;
}

export interface FotoPortal {
  id: number;
  estado_pedido: string;
  creada_en: string;
}

export interface PedidoPortalDetalle extends PedidoPortal {
  historial: CambioEstadoPortal[];
  fotos: FotoPortal[];
}

export interface Imagen {
  imagen: string;
  tipo: string;
}

export interface LineaCotizacion {
  servicio: string;
  detalle: string;
  cantidad: number;
  precio_unitario: string;
  subtotal: string;
}

export type DecisionCotizacion = "ACEPTADA" | "RECHAZADA";

export interface RespuestaCotizacion {
  decision: DecisionCotizacion;
  comentario: string;
  total_respondido: string;
  respondida_en: string;
}

export interface Cotizacion {
  codigo: string;
  lineas: LineaCotizacion[];
  total: string;
  cerrada: boolean;
  puede_responder: boolean;
  respuesta: RespuestaCotizacion | null;
  nota: string;
}

export interface Abono {
  id: number;
  monto: string;
  fecha: string;
}

export interface EstadoCuenta {
  codigo: string;
  total_cerrado: boolean;
  total: string | null;
  pagado: string;
  saldo: string | null;
  anticipo_definido: boolean;
  abonos: Abono[];
}

export interface Comprobante {
  numero: string;
  codigo_pedido: string;
  cliente: string;
  prenda: string;
  monto: string;
  fecha: string;
  total_pedido: string;
  pagado_a_la_fecha: string;
  saldo_despues: string;
}

export interface TomaMedidaPortal {
  id: number;
  fecha: string;
  categoria: string;
  prenda: string | null;
  valores: { codigo: string; nombre: string; valor_cm: number }[];
}

export interface ServicioReferencial {
  id: number;
  codigo: string;
  nombre: string;
  categoria: string;
  descripcion: string;
  unidad: string;
  tarifa_base: string | null;
  requiere_valoracion: boolean;
}

/** COTIZACION (08/12/2026): el cliente envía la imagen del diseño para que recepción lo cotice. */
export type TipoSolicitud = "CITA" | "NUEVO_PEDIDO" | "COTIZACION";
export type EstadoSolicitud = "PENDIENTE" | "APROBADA" | "RECHAZADA" | "COMPLETADA";

export interface Solicitud {
  id: number;
  tipo: TipoSolicitud;
  descripcion: string;
  fecha_preferida: string | null;
  estado: EstadoSolicitud;
  respuesta: string;
  revisada_en: string | null;
  creada_en: string;
  tiene_foto: boolean;
  /** Imágenes del diseño (varias); puede faltar en solicitudes antiguas. */
  fotos?: { id: number; creada_en: string }[];
  /** Servicio del catálogo elegido como referencia (opcional). */
  servicio?: number | null;
  servicio_nombre?: string | null;
  /** Monto que recepción cotizó al aprobar una COTIZACION; null mientras no responda. */
  monto_cotizado?: string | null;
}

export interface NuevaSolicitud {
  tipo: TipoSolicitud;
  descripcion: string;
  fecha_preferida?: string;
  /** id de un servicio activo de /portal/servicios/ (opcional). */
  servicio?: number | null;
  /** Imágenes de referencia o del diseño deseado (cámara o galería). */
  fotos?: ArchivoImagen[];
}

const ruta = (codigo: string) => `/portal/pedidos/${encodeURIComponent(codigo)}`;

/** GET /portal/perfil/ */
export async function obtenerPerfilCliente(): Promise<PerfilCliente> {
  return (await api.get<PerfilCliente>("/portal/perfil/")).data;
}

/** GET /portal/pedidos/ — paginado. */
export async function listarMisPedidosCliente(pagina = 1): Promise<Pagina<PedidoPortal>> {
  return (await api.get<Pagina<PedidoPortal>>("/portal/pedidos/", { params: { page: pagina } })).data;
}

/** GET /portal/pedidos/{codigo}/ — con historial y fotos. */
export async function obtenerMiPedido(codigo: string): Promise<PedidoPortalDetalle> {
  return (await api.get<PedidoPortalDetalle>(`${ruta(codigo)}/`)).data;
}

/** GET /portal/pedidos/{codigo}/fotos/{id}/ — imagen como data URL. */
export async function obtenerFotoMiPedido(codigo: string, fotoId: number): Promise<Imagen> {
  return (await api.get<Imagen>(`${ruta(codigo)}/fotos/${fotoId}/`)).data;
}

/** GET /portal/pedidos/{codigo}/cotizacion/ */
export async function obtenerCotizacion(codigo: string): Promise<Cotizacion> {
  return (await api.get<Cotizacion>(`${ruta(codigo)}/cotizacion/`)).data;
}

/** POST /portal/pedidos/{codigo}/cotizacion/respuesta/ — {decision, comentario}. */
export async function responderCotizacion(codigo: string, decision: DecisionCotizacion, comentario: string): Promise<Cotizacion> {
  return (await api.post<Cotizacion>(`${ruta(codigo)}/cotizacion/respuesta/`, { decision, comentario })).data;
}

/** GET /portal/pedidos/{codigo}/pagos/ — total, pagado, saldo y abonos. */
export async function obtenerEstadoCuenta(codigo: string): Promise<EstadoCuenta> {
  return (await api.get<EstadoCuenta>(`${ruta(codigo)}/pagos/`)).data;
}

/** GET /portal/pedidos/{codigo}/pagos/{id}/comprobante/ */
export async function obtenerComprobante(codigo: string, pagoId: number): Promise<Comprobante> {
  return (await api.get<Comprobante>(`${ruta(codigo)}/pagos/${pagoId}/comprobante/`)).data;
}

/** GET /portal/medidas/ — solo lectura. */
export async function listarMisMedidas(): Promise<TomaMedidaPortal[]> {
  return (await api.get<TomaMedidaPortal[]>("/portal/medidas/")).data;
}

/** GET /portal/servicios/ — recorre todas las páginas del catálogo referencial. */
export async function listarServiciosReferenciales(): Promise<ServicioReferencial[]> {
  const todos: ServicioReferencial[] = [];
  for (let pagina = 1; pagina <= 50; pagina += 1) {
    const { data } = await api.get<Pagina<ServicioReferencial>>("/portal/servicios/", { params: { page: pagina } });
    todos.push(...data.results);
    if (!data.next) break;
  }
  return todos;
}

/** GET /portal/solicitudes/ */
export async function listarMisSolicitudes(): Promise<Pagina<Solicitud>> {
  return (await api.get<Pagina<Solicitud>>("/portal/solicitudes/")).data;
}

/** POST /portal/solicitudes/ — multipart con foto de referencia opcional. */
export async function crearSolicitud(datos: NuevaSolicitud): Promise<Solicitud> {
  const formulario = new FormData();
  formulario.append("tipo", datos.tipo);
  formulario.append("descripcion", datos.descripcion);
  if (datos.fecha_preferida) formulario.append("fecha_preferida", datos.fecha_preferida);
  if (datos.servicio) formulario.append("servicio", String(datos.servicio));
  for (const foto of datos.fotos ?? []) {
    // React Native acepta { uri, name, type } como archivo de FormData.
    formulario.append("fotos", { uri: foto.uri, name: foto.nombre, type: foto.mimeType } as unknown as Blob);
  }
  const { data } = await api.post<Solicitud>("/portal/solicitudes/", formulario, {
    headers: { "Content-Type": "multipart/form-data" },
    transformRequest: (cuerpo) => cuerpo,
  });
  return data;
}

/** GET /portal/solicitudes/{id}/fotos/{foto_id}/ — una imagen del diseño. */
export async function obtenerFotoDeSolicitud(id: number, fotoId: number): Promise<Imagen> {
  return (await api.get<Imagen>(`/portal/solicitudes/${id}/fotos/${fotoId}/`)).data;
}

/** GET /portal/solicitudes/{id}/foto/ — foto única de solicitudes antiguas. */
export async function obtenerFotoMiSolicitud(id: number): Promise<Imagen> {
  return (await api.get<Imagen>(`/portal/solicitudes/${id}/foto/`)).data;
}

/* Cuentas nuevas del portal (08/12/2026): el cliente crea su cuenta y recepción
 * (o la administradora) la aprueba o rechaza. Mismos endpoints que el Frontend. */
export type EstadoSolicitudCuenta = "PENDIENTE" | "APROBADA" | "RECHAZADA";

export interface SolicitudCuenta {
  id: number;
  nombre: string;
  correo: string;
  metodo: "CORREO" | "GOOGLE";
  estado: EstadoSolicitudCuenta;
  creada_en: string;
  revisada_en: string | null;
  revisada_por_nombre: string | null;
  motivo: string;
  ficha_existente: { id: number; nombre: string; telefono: string | null } | null;
}

/** GET /solicitudes-cuenta/ — incluye cuántas esperan aprobación. */
export async function listarSolicitudesCuenta(estado?: EstadoSolicitudCuenta): Promise<Pagina<SolicitudCuenta> & { pendientes: number }> {
  return (await api.get<Pagina<SolicitudCuenta> & { pendientes: number }>("/solicitudes-cuenta/", { params: estado ? { estado } : {} })).data;
}

/** POST /solicitudes-cuenta/{id}/aprobar/ */
export async function aprobarSolicitudCuenta(id: number): Promise<SolicitudCuenta> {
  return (await api.post<SolicitudCuenta>(`/solicitudes-cuenta/${id}/aprobar/`)).data;
}

/** POST /solicitudes-cuenta/{id}/rechazar/ — {motivo} */
export async function rechazarSolicitudCuenta(id: number, motivo: string): Promise<SolicitudCuenta> {
  return (await api.post<SolicitudCuenta>(`/solicitudes-cuenta/${id}/rechazar/`, { motivo })).data;
}

/** DELETE /portal/solicitudes/{id}/ — cancela mi solicitud mientras recepción no la revise. */
export async function cancelarSolicitud(id: number): Promise<void> {
  await api.delete(`/portal/solicitudes/${id}/`);
}

/** POST /portal/solicitudes/{id}/completar/ — marco como completa una solicitud aprobada. */
export async function completarSolicitud(id: number): Promise<Solicitud> {
  return (await api.post<Solicitud>(`/portal/solicitudes/${id}/completar/`)).data;
}
