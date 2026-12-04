import { api } from "./client";

export interface PedidoMovil {
  id: number;
  codigo: string;
  cliente: number;
  prenda: number;
  cliente_nombre: string;
  cliente_genero?: string | null;
  prenda_nombre: string;
  categoria_codigo: string;
  categoria_nombre?: string;
  fecha_entrega: string;
  estado: string;
  descripcion: string;
  nota_interna: string;
  medidas_ultima_toma: {
    categoria: string;
    fecha: string;
    valores_cm: Record<string, number>;
  } | null;
}

export interface HistorialMovil {
  id: number;
  estado_anterior: string;
  estado_nuevo: string;
  fecha_hora: string;
  usuario_nombre: string;
}

export interface UsoTelaMovil {
  id: number;
  tela: number;
  tela_nombre: string;
  tela_color: string;
  metros_usados: string;
  registrado_por_nombre: string | null;
  confirmado: boolean;
  vigente: boolean;
  reemplazado_en: string | null;
  reemplazado_por_nombre: string | null;
  fecha: string;
}

interface Pagina<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export async function listarMisPedidos(
  estado?: string,
  page = 1,
  q = "",
): Promise<Pagina<PedidoMovil>> {
  const busqueda = q.trim() ? { q: q.trim() } : {};
  const { data } = await api.get<Pagina<PedidoMovil>>("/mis-pedidos/", {
    params: estado
      ? {
          estado,
          page,
          ...busqueda,
          ...(estado === "ENTREGADO" ? { incluir_entregados: true } : {}),
        }
      : { page, ...busqueda, incluir_entregados: true },
  });
  return data;
}

/** Cifras de «Inicio · Mi resumen» (mismo cálculo que ResumenTaller en Frontend). */
export async function resumenMisPedidos(): Promise<{
  pendientes: number;
  enProceso: number;
  terminados: number;
  proximos: PedidoMovil[];
}> {
  const activos = (estado?: string) =>
    api
      .get<Pagina<PedidoMovil>>("/mis-pedidos/", { params: estado ? { estado, page: 1 } : { page: 1 } })
      .then(({ data }) => data);
  const [pendientes, enProceso, terminados, todos] = await Promise.all([
    activos("PENDIENTE"),
    activos("EN_PROCESO"),
    activos("TERMINADO"),
    activos(),
  ]);
  return {
    pendientes: pendientes.count,
    enProceso: enProceso.count,
    terminados: terminados.count,
    proximos: todos.results.slice(0, 5),
  };
}

/** PATCH /pedidos/{codigo}/notas/ — la costurera también escribe la nota interna, igual que en la web. */
/** Foto del trabajo que toma la costurera (01/12/2026). La imagen se pide aparte. */
export interface FotoPedidoMovil {
  id: number;
  estado_pedido: string;
  nota: string;
  subida_por: number;
  subida_por_nombre: string;
  creada_en: string;
}

export async function listarFotos(codigo: string): Promise<FotoPedidoMovil[]> {
  const { data } = await api.get<FotoPedidoMovil[]>(`/pedidos/${codigo}/fotos/`);
  return data;
}

/** La foto llega como data URL: no hay enlaces públicos a las fotos. */
export async function obtenerFoto(codigo: string, id: number): Promise<string> {
  const { data } = await api.get<{ imagen: string }>(`/pedidos/${codigo}/fotos/${id}/`);
  return data.imagen;
}

/** POST multipart: solo la costurera asignada, con el pedido En proceso o Terminado. */
export async function subirFoto(
  codigo: string,
  archivo: { uri: string; mimeType: string; nombre: string },
  nota = "",
): Promise<FotoPedidoMovil> {
  const formulario = new FormData();
  // React Native acepta { uri, name, type } como archivo de FormData.
  formulario.append("imagen", { uri: archivo.uri, name: archivo.nombre, type: archivo.mimeType } as unknown as Blob);
  if (nota) formulario.append("nota", nota);
  const { data } = await api.post<FotoPedidoMovil>(`/pedidos/${codigo}/fotos/`, formulario, {
    headers: { "Content-Type": "multipart/form-data" },
    transformRequest: (cuerpo) => cuerpo,
  });
  return data;
}

export async function quitarFoto(codigo: string, id: number): Promise<void> {
  await api.delete(`/pedidos/${codigo}/fotos/${id}/`);
}

export async function guardarNotaInterna(codigo: string, nota_interna: string): Promise<PedidoMovil> {
  const { data } = await api.patch<PedidoMovil>(`/pedidos/${codigo}/notas/`, { nota_interna });
  return data;
}

export async function obtenerPedido(codigo: string): Promise<PedidoMovil> {
  const { data } = await api.get<PedidoMovil>(`/pedidos/${codigo}/`);
  return data;
}

export async function cambiarEstado(codigo: string): Promise<HistorialMovil> {
  const { data } = await api.post<HistorialMovil>(
    `/pedidos/${codigo}/estado/`,
    { confirmar: true },
  );
  return data;
}

export async function listarHistorial(
  codigo: string,
): Promise<HistorialMovil[]> {
  const { data } = await api.get<Pagina<HistorialMovil>>(
    `/pedidos/${codigo}/historial/`,
  );
  return data.results;
}

export async function listarConsumos(codigo: string): Promise<UsoTelaMovil[]> {
  const { data } = await api.get<Pagina<UsoTelaMovil>>(
    `/pedidos/${codigo}/consumos/`,
  );
  return data.results;
}
