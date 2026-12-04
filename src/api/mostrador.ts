import { api } from "./client";
import type { PedidoMovil } from "./pedidos";

/**
 * Endpoints de recepción (y de la administradora en mostrador). Son los mismos
 * que usan Frontend y AdminWeb (AGENTS.md §4.2.6): no hay endpoints solo para
 * el celular. Todas las reglas (duplicados, estados, saldos, permisos) las
 * decide el Backend; aquí solo se envían y muestran los datos.
 */
export interface Pagina<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

// --- Clientes -----------------------------------------------------------------

export type GeneroCliente = "FEMENINO" | "MASCULINO";

/** Opciones que acepta la API; null = «Sin indicar». */
export const GENEROS_CLIENTE: { valor: GeneroCliente | null; nombre: string }[] = [
  { valor: null, nombre: "Sin indicar" },
  { valor: "FEMENINO", nombre: "Femenino" },
  { valor: "MASCULINO", nombre: "Masculino" },
];

export interface Cliente {
  id: number;
  nombre: string;
  telefono: string;
  correo: string;
  genero?: GeneroCliente | null;
  genero_nombre?: string | null;
}

export interface DatosCliente {
  nombre: string;
  telefono: string;
  correo: string;
  genero: GeneroCliente | null;
}

export interface MedidaCliente {
  id: number;
  cliente: number;
  categoria: string;
  prenda: string | null;
  valores_cm: Record<string, number>;
  fecha: string;
  tomada_por: string;
}

export async function listarClientes(q = "", page = 1): Promise<Pagina<Cliente>> {
  const { data } = await api.get<Pagina<Cliente>>("/clientes/", {
    params: { ...(q.trim() ? { q: q.trim() } : {}), page },
  });
  return data;
}

export async function obtenerCliente(id: number): Promise<Cliente> {
  const { data } = await api.get<Cliente>(`/clientes/${id}/`);
  return data;
}

export async function crearCliente(datos: DatosCliente): Promise<Cliente> {
  const { data } = await api.post<Cliente>("/clientes/", datos);
  return data;
}

export async function editarCliente(id: number, datos: Partial<DatosCliente>): Promise<Cliente> {
  const { data } = await api.patch<Cliente>(`/clientes/${id}/`, datos);
  return data;
}

/** La API rechaza (409) si el cliente tiene pedidos. */
export async function eliminarCliente(id: number): Promise<void> {
  await api.delete(`/clientes/${id}/`);
}

/** Historial de tomas (solo consulta: las medidas las toma la costurera). */
export async function listarMedidasCliente(id: number, page = 1): Promise<Pagina<MedidaCliente>> {
  const { data } = await api.get<Pagina<MedidaCliente>>(`/clientes/${id}/medidas/`, { params: { page } });
  return data;
}

// --- Pedidos ------------------------------------------------------------------

export interface PedidoMostrador extends PedidoMovil {
  costurera: number | null;
  costurera_nombre: string | null;
  total: string;
  total_cerrado_en?: string | null;
  creado_en?: string;
  entregado_en?: string | null;
}

export interface PrendaCatalogo {
  id: number;
  codigo: string;
  nombre: string;
  categoria: string;
}

/** Recorre todas las páginas de un listado (catálogos que superan 20 filas). */
async function todasLasPaginas<T>(ruta: string, params: Record<string, unknown> = {}): Promise<T[]> {
  const resultados: T[] = [];
  let page = 1;
  let data: Pagina<T>;
  do {
    ({ data } = await api.get<Pagina<T>>(ruta, { params: { ...params, page } }));
    resultados.push(...data.results);
    page += 1;
  } while (data.next && page <= 50);
  return resultados;
}

export async function listarPedidos(q = "", page = 1, estado?: string): Promise<Pagina<PedidoMostrador>> {
  const { data } = await api.get<Pagina<PedidoMostrador>>("/pedidos/", {
    params: {
      ...(q.trim() ? { q: q.trim() } : {}),
      page,
      ...(estado ? { estado, ...(estado === "ENTREGADO" ? { incluir_entregados: true } : {}) } : {}),
    },
  });
  return data;
}

export async function obtenerPedido(codigo: string): Promise<PedidoMostrador> {
  const { data } = await api.get<PedidoMostrador>(`/pedidos/${codigo}/`);
  return data;
}

export async function listarPrendas(): Promise<PrendaCatalogo[]> {
  return todasLasPaginas<PrendaCatalogo>("/catalogo/prendas/");
}

export async function crearPedido(datos: {
  cliente: number;
  prenda: number;
  fecha_entrega: string;
  descripcion: string;
}): Promise<PedidoMostrador> {
  const { data } = await api.post<PedidoMostrador>("/pedidos/", datos);
  return data;
}

/** Prenda, clienta y costurera solo cambian en «Pendiente»; lo decide la API. */
export async function editarPedido(
  codigo: string,
  datos: { fecha_entrega?: string; descripcion?: string; prenda?: number; cliente?: number; costurera?: number | null },
): Promise<PedidoMostrador> {
  const { data } = await api.patch<PedidoMostrador>(`/pedidos/${codigo}/`, datos);
  return data;
}

/** Solo «Pendiente» sin abonos ni movimientos (si no, 409). */
export async function eliminarPedido(codigo: string): Promise<void> {
  await api.delete(`/pedidos/${codigo}/`);
}

export interface CostureraDisponible {
  id: number;
  nombre: string;
}

export async function listarCosturerasDisponibles(): Promise<CostureraDisponible[]> {
  const { data } = await api.get<CostureraDisponible[]>("/costureras-disponibles/");
  return data;
}

export async function asignarCosturera(codigo: string, costurera: number): Promise<void> {
  await api.post(`/pedidos/${codigo}/asignar/`, { costurera });
}

/** Avanza al siguiente estado (la API valida rol, consumos, saldo y total). */
export async function avanzarEstado(codigo: string): Promise<void> {
  await api.post(`/pedidos/${codigo}/estado/`, { confirmar: true });
}

// --- Consumos de tela -----------------------------------------------------------

export interface OpcionTelaConsumo {
  id: number;
  nombre: string;
  color: string;
  metros_disponibles: string;
  colores_disponibles: string[];
  tiene_imagen: boolean;
  imagen_actualizada_en: string | null;
}

export async function listarOpcionesTela(): Promise<OpcionTelaConsumo[]> {
  return todasLasPaginas<OpcionTelaConsumo>("/telas/opciones-consumo/");
}

/** Foto de la tela como data URL (administradora y recepción). */
export async function obtenerImagenTela(id: number): Promise<string> {
  const { data } = await api.get<{ imagen: string }>(`/telas/${id}/imagen/`);
  return data.imagen;
}

export async function registrarConsumos(codigo: string, usos: { tela: number; metros_usados: string }[]): Promise<void> {
  await api.post(`/pedidos/${codigo}/consumos/`, { usos });
}

// --- Prendas cotizadas y total (decisión C1) ------------------------------------

export interface ServicioCotizable {
  id: number;
  codigo: string;
  nombre: string;
  categoria: string;
  unidad: string;
  tarifa_base: string;
}

export interface LineaServicio {
  id: number;
  servicio: number;
  servicio_nombre: string;
  cantidad: number;
  precio_unitario: string;
  subtotal: string;
  detalle: string;
}

export async function listarServiciosCotizables(): Promise<ServicioCotizable[]> {
  return todasLasPaginas<ServicioCotizable>("/servicios/cotizables/");
}

export async function listarServiciosPedido(codigo: string): Promise<LineaServicio[]> {
  const { data } = await api.get<LineaServicio[]>(`/pedidos/${codigo}/servicios/`);
  return data;
}

export async function agregarServicioPedido(codigo: string, servicio: number, cantidad: number): Promise<LineaServicio> {
  const { data } = await api.post<LineaServicio>(`/pedidos/${codigo}/servicios/`, { servicio, cantidad });
  return data;
}

export async function editarServicioPedido(codigo: string, linea: number, cantidad: number): Promise<LineaServicio> {
  const { data } = await api.patch<LineaServicio>(`/pedidos/${codigo}/servicios/${linea}/`, { cantidad });
  return data;
}

export async function quitarServicioPedido(codigo: string, linea: number): Promise<void> {
  await api.delete(`/pedidos/${codigo}/servicios/${linea}/`);
}

/** Solo recepción cierra el total (decisión C1). */
export async function cerrarTotal(codigo: string): Promise<PedidoMostrador> {
  const { data } = await api.post<PedidoMostrador>(`/pedidos/${codigo}/cerrar-total/`);
  return data;
}

// --- Abonos -----------------------------------------------------------------------

export interface Abono {
  id: number;
  monto: string;
  fecha: string;
  registrado_por_nombre: string;
  anulado: boolean;
  anulado_por_nombre?: string | null;
}

export interface PaginaAbonos extends Pagina<Abono> {
  saldo: string;
}

export async function listarAbonos(codigo: string, page = 1): Promise<PaginaAbonos> {
  const { data } = await api.get<PaginaAbonos>(`/pedidos/${codigo}/pagos/`, { params: { page } });
  return data;
}

export async function registrarAbono(codigo: string, monto: string): Promise<void> {
  await api.post(`/pedidos/${codigo}/pagos/`, { monto });
}

/** Solo la administradora anula; el abono queda en el historial. */
export async function anularAbono(id: number): Promise<void> {
  await api.post(`/pagos/${id}/anular/`);
}
