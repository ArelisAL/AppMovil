import { api } from "./client";

/**
 * Endpoints que usa la administradora en la app. Son los mismos que usa AdminWeb
 * (AGENTS.md §4.2.6): no hay endpoints exclusivos para el celular.
 */
export interface Pagina<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface PedidoTaller {
  id: number;
  codigo: string;
  cliente_nombre: string;
  prenda_nombre: string;
  fecha_entrega: string;
  estado: string;
  costurera: number | null;
  costurera_nombre: string | null;
  total: string;
}

export interface Tela {
  id: number;
  nombre: string;
  color: string;
  metros_disponibles: string;
  precio_metro: string;
  proveedor: string;
  stock_minimo: string;
  stock_bajo: boolean;
}

export interface Pago {
  id: number;
  pedido: number;
  monto: string;
  fecha: string;
  registrado_por_nombre: string;
  anulado: boolean;
}

export interface PaginaPagos extends Pagina<Pago> {
  saldo: string;
}

/** GET /pedidos/ — pedidos del taller (activos o por estado). */
export async function listarPedidosTaller(
  estado?: string,
  page = 1,
): Promise<Pagina<PedidoTaller>> {
  const params: Record<string, string | number | boolean> = { page };
  if (estado) params.estado = estado;
  if (estado === "ENTREGADO") params.incluir_entregados = true;
  const { data } = await api.get<Pagina<PedidoTaller>>("/pedidos/", { params });
  return data;
}

/** GET /pedidos/ incluyendo entregados, para revisar pagos y saldos. */
export async function listarPedidosParaPagos(
  page = 1,
): Promise<Pagina<PedidoTaller>> {
  const { data } = await api.get<Pagina<PedidoTaller>>("/pedidos/", {
    params: { page, incluir_entregados: true },
  });
  return data;
}

/** GET /pedidos/{codigo}/ — datos del pedido (incluye el total). */
export async function obtenerPedidoTaller(codigo: string): Promise<PedidoTaller> {
  const { data } = await api.get<PedidoTaller>(`/pedidos/${codigo}/`);
  return data;
}

/** GET /pedidos/{codigo}/pagos/ — abonos del pedido y su saldo. */
export async function listarPagosPedido(
  codigo: string,
  page = 1,
): Promise<PaginaPagos> {
  const { data } = await api.get<PaginaPagos>(`/pedidos/${codigo}/pagos/`, {
    params: { page },
  });
  return data;
}

/** GET /telas/ — inventario de telas. */
export async function listarTelas(page = 1): Promise<Pagina<Tela>> {
  const { data } = await api.get<Pagina<Tela>>("/telas/", { params: { page } });
  return data;
}

/** GET /telas/stock-bajo/ — telas en su mínimo o por debajo. */
export async function listarTelasStockBajo(): Promise<Pagina<Tela>> {
  const { data } = await api.get<Pagina<Tela>>("/telas/stock-bajo/");
  return data;
}

/** PATCH /telas/{id}/ — ajusta los metros disponibles (igual que «Ajustar» en AdminWeb). */
export async function ajustarStockTela(id: number, metros: string): Promise<Tela> {
  const { data } = await api.patch<Tela>(`/telas/${id}/`, {
    metros_disponibles: metros,
  });
  return data;
}
