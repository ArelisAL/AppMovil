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
  cliente_genero?: string | null;
  prenda_nombre: string;
  fecha_entrega: string;
  estado: string;
  costurera: number | null;
  costurera_nombre: string | null;
  total: string;
  nota_interna?: string;
  descripcion?: string;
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
  colores_disponibles: string[];
  /** Un registro por color, con su propia foto (01/12/2026). */
  colores?: ColorTela[];
  tiene_imagen: boolean;
  imagen_actualizada_en: string | null;
}

export interface ColorTela {
  id: number;
  nombre: string;
  tiene_imagen: boolean;
  imagen_actualizada_en: string | null;
}

export interface UsuarioTaller {
  id: number;
  nombre: string;
  email: string;
  rol: "administradora" | "recepcionista" | "costurera";
  activo: boolean;
  debe_cambiar_contraseña: boolean;
}

export interface ServicioCatalogo {
  id: number;
  codigo: string;
  nombre: string;
  categoria: string;
  descripcion: string;
  unidad: string;
  tarifa_base: string | null;
  requiere_valoracion: boolean;
  configuracion_pendiente: boolean;
  activo: boolean;
}

export interface UsoTelaPedido {
  id: number;
  tela_nombre: string;
  tela_color: string;
  metros_usados: string;
  registrado_por_nombre: string | null;
  confirmado: boolean;
  vigente: boolean;
}

export interface NuevaTela {
  nombre: string;
  color: string;
  metros_disponibles: string;
  precio_metro: string;
  proveedor: string;
  stock_minimo: string;
  colores_disponibles: string[];
}

/** Archivo elegido en el celular, listo para subirse con FormData. */
export interface ArchivoImagen {
  uri: string;
  mimeType: string;
  nombre: string;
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

/** GET /usuarios/ — cuentas del taller (mismo listado que AdminWeb). */
export async function listarUsuarios(page = 1): Promise<Pagina<UsuarioTaller>> {
  const { data } = await api.get<Pagina<UsuarioTaller>>("/usuarios/", { params: { page } });
  return data;
}

/** GET /servicios/ — catálogo de servicios y tarifas. */
export async function listarServicios(page = 1): Promise<Pagina<ServicioCatalogo>> {
  const { data } = await api.get<Pagina<ServicioCatalogo>>("/servicios/", { params: { page } });
  return data;
}

/** GET /pedidos/{codigo}/consumos/ — telas capturadas para el pedido. */
export async function listarConsumosPedido(codigo: string): Promise<UsoTelaPedido[]> {
  const { data } = await api.get<Pagina<UsoTelaPedido>>(`/pedidos/${codigo}/consumos/`);
  return data.results;
}

/** GET /telas/{id}/ — una tela. */
export async function obtenerTela(id: number): Promise<Tela> {
  const { data } = await api.get<Tela>(`/telas/${id}/`);
  return data;
}

/** POST /telas/ — agrega una tela al inventario (igual que AdminWeb). */
export async function crearTela(datos: NuevaTela): Promise<Tela> {
  const { data } = await api.post<Tela>("/telas/", datos);
  return data;
}

/** PATCH /telas/{id}/ — guarda los colores en que se consigue la tela. */
export async function guardarColoresTela(id: number, colores: string[]): Promise<Tela> {
  const { data } = await api.patch<Tela>(`/telas/${id}/`, { colores_disponibles: colores });
  return data;
}

/** GET /telas/{id}/imagen/ — la foto llega como data URL (privada, solo administradora). */
export async function obtenerImagenTela(id: number): Promise<string> {
  const { data } = await api.get<{ imagen: string }>(`/telas/${id}/imagen/`);
  return data.imagen;
}

/** PUT /telas/{id}/imagen/ — sube o reemplaza la foto (JPG, PNG o WebP, máx. 2 MB). */
export async function subirImagenTela(id: number, archivo: ArchivoImagen): Promise<Tela> {
  const formulario = new FormData();
  // React Native acepta { uri, name, type } como archivo de FormData.
  formulario.append("imagen", { uri: archivo.uri, name: archivo.nombre, type: archivo.mimeType } as unknown as Blob);
  const { data } = await api.put<Tela>(`/telas/${id}/imagen/`, formulario, {
    headers: { "Content-Type": "multipart/form-data" },
    transformRequest: (cuerpo) => cuerpo,
  });
  return data;
}

/** DELETE /telas/{id}/imagen/ — quita la foto. */
export async function quitarImagenTela(id: number): Promise<Tela> {
  const { data } = await api.delete<Tela>(`/telas/${id}/imagen/`);
  return data;
}

/** PATCH /telas/{id}/ — corrige los datos de la tela (igual que AdminWeb). */
export async function editarTela(
  id: number,
  datos: Partial<Pick<Tela, "nombre" | "color" | "precio_metro" | "proveedor" | "stock_minimo">>,
): Promise<Tela> {
  const { data } = await api.patch<Tela>(`/telas/${id}/`, datos);
  return data;
}

function formularioImagen(archivo: ArchivoImagen): FormData {
  const formulario = new FormData();
  formulario.append("imagen", { uri: archivo.uri, name: archivo.nombre, type: archivo.mimeType } as unknown as Blob);
  return formulario;
}

/** GET /telas/{id}/colores/{color}/imagen/ — foto de un color (data URL). */
export async function obtenerImagenColor(telaId: number, colorId: number): Promise<string> {
  const { data } = await api.get<{ imagen: string }>(`/telas/${telaId}/colores/${colorId}/imagen/`);
  return data.imagen;
}

/** PUT /telas/{id}/colores/{color}/imagen/ — sube o reemplaza la foto del color. */
export async function subirImagenColor(telaId: number, colorId: number, archivo: ArchivoImagen): Promise<Tela> {
  const { data } = await api.put<Tela>(`/telas/${telaId}/colores/${colorId}/imagen/`, formularioImagen(archivo), {
    headers: { "Content-Type": "multipart/form-data" },
    transformRequest: (cuerpo) => cuerpo,
  });
  return data;
}

/** DELETE /telas/{id}/colores/{color}/imagen/ — quita la foto del color. */
export async function quitarImagenColor(telaId: number, colorId: number): Promise<Tela> {
  const { data } = await api.delete<Tela>(`/telas/${telaId}/colores/${colorId}/imagen/`);
  return data;
}

// --- Usuarios (igual que la pantalla «Usuarios» de AdminWeb) -------------------

export interface DatosUsuarioNuevo {
  nombre: string;
  email: string;
  rol: UsuarioTaller["rol"];
  /** Contraseña temporal: la persona debe cambiarla en su primer ingreso. */
  password: string;
}

export async function crearUsuario(datos: DatosUsuarioNuevo): Promise<UsuarioTaller> {
  const { data } = await api.post<UsuarioTaller>("/usuarios/", datos);
  return data;
}

export async function editarUsuario(
  id: number,
  datos: Partial<Pick<UsuarioTaller, "nombre" | "email" | "rol">>,
): Promise<UsuarioTaller> {
  const { data } = await api.patch<UsuarioTaller>(`/usuarios/${id}/`, datos);
  return data;
}

/** POST /usuarios/{id}/restablecer-contrasena/ — contraseña temporal para recepción o costura. */
export async function restablecerContrasenaUsuario(id: number, passwordTemporal: string): Promise<UsuarioTaller> {
  const { data } = await api.post<UsuarioTaller>(`/usuarios/${id}/restablecer-contrasena/`, {
    password_temporal: passwordTemporal,
  });
  return data;
}

/** DELETE /usuarios/{id}/ — desactiva la cuenta (no la borra). */
export async function desactivarUsuario(id: number): Promise<void> {
  await api.delete(`/usuarios/${id}/`);
}

// --- Servicios y tarifas -------------------------------------------------------

export interface CambioServicio {
  codigo: string;
  nombre: string;
  categoria: string;
  descripcion: string;
  unidad: string;
  tarifa_base: string | null;
  requiere_valoracion: boolean;
  activo: boolean;
}

export async function crearServicio(datos: CambioServicio): Promise<ServicioCatalogo> {
  const { data } = await api.post<ServicioCatalogo>("/servicios/", datos);
  return data;
}

export async function editarServicio(id: number, datos: Partial<CambioServicio>): Promise<ServicioCatalogo> {
  const { data } = await api.patch<ServicioCatalogo>(`/servicios/${id}/`, datos);
  return data;
}
