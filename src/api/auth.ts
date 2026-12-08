import { api } from "./client";

/** Campos devueltos por POST /api/v1/auth/login/ y POST /api/v1/auth/refresh/ (DERCAS §7.2). */
/** Respuesta 202: la cuenta quedó pendiente de aprobación de recepción (08/12/2026). */
export interface SolicitudEnviada {
  estado: "PENDIENTE";
  detalle: string;
}

export function esSolicitudEnviada(respuesta: unknown): respuesta is SolicitudEnviada {
  return Boolean(respuesta && typeof respuesta === "object" && (respuesta as SolicitudEnviada).estado === "PENDIENTE");
}

export interface Tokens {
  access: string;
  refresh: string;
}

/** Datos del usuario autenticado devueltos por GET /api/v1/auth/yo/. */
export interface Usuario {
  id: number;
  nombre: string;
  email: string;
  rol: string;
  activo: boolean;
  debe_cambiar_contraseña: boolean;
}

export const esCosturera = (usuario: Usuario): boolean => usuario.rol === "costurera";

export const esAdministradora = (usuario: Usuario): boolean =>
  usuario.rol === "administradora";

export const esRecepcionista = (usuario: Usuario): boolean => usuario.rol === "recepcionista";

export const esCliente = (usuario: Usuario): boolean => usuario.rol === "cliente";

/** Perfiles que pueden entrar a la app (01/12/2026: recepción; 07/12/2026: portal del cliente). */
export type PerfilMovil = "administradora" | "recepcionista" | "costurera" | "cliente";

/** Pantalla de inicio de cada perfil; null si el rol no entra a la app. */
export function inicioDelRol(rol: string): "/admin" | "/recepcion" | "/cliente" | "/" | null {
  if (rol === "administradora") return "/admin";
  if (rol === "cliente") return "/cliente";
  if (rol === "recepcionista") return "/recepcion";
  if (rol === "costurera") return "/";
  return null;
}

/** Devuelve el mensaje en español del campo "detalle" que devuelve la API. */
export function mensajeDeError(error: unknown): string {
  if (error instanceof Error && error.message.startsWith("Configura EXPO_PUBLIC_API_URL")) {
    return error.message;
  }
  const anyError = error as {
    response?: { data?: { detalle?: string } };
    request?: unknown;
  };
  const detalle = anyError?.response?.data?.detalle;
  if (typeof detalle === "string" && detalle.length > 0) return detalle;
  // Sin respuesta del servidor: no hay conexión (AGENTS.md §4.2.7).
  if (anyError && typeof anyError === "object" && anyError.request && !anyError.response) {
    return "Revisa tu conexión a internet e intenta de nuevo.";
  }
  return "Hubo un error al contactar con la API.";
}

export const apiAuth = {
  /** POST /api/v1/auth/login/ — {email, password} → {access, refresh} (2.2, 2.3). */
  async login(email: string, contrasena: string): Promise<Tokens> {
    const { data } = await api.post<Tokens>("/auth/login/", {
      email,
      password: contrasena,
    });
    return data;
  },

  /** POST /api/v1/auth/registro/ — el cliente pide su cuenta; recepción la aprueba (08/12/2026). */
  async registrarCliente(nombre: string, email: string, contrasena: string): Promise<SolicitudEnviada> {
    const { data } = await api.post<SolicitudEnviada>("/auth/registro/", {
      nombre,
      email,
      password: contrasena,
    });
    return data;
  },

  /** POST /api/v1/auth/google/ — solo clientes: {credential} (ID token de Google)
   * → {access, refresh}. Si el cliente no tiene cuenta, la API crea su solicitud
   * (202, pendiente de aprobación de recepción) y no hay tokens. */
  async loginConGoogle(credential: string): Promise<Tokens | SolicitudEnviada> {
    const { data } = await api.post<Tokens | SolicitudEnviada>("/auth/google/", { credential });
    return data;
  },

  /** POST /api/v1/auth/refresh/ — {refresh} → {access, refresh} (2.2). */
  async refresh(refresco: string): Promise<Tokens> {
    const { data } = await api.post<Tokens>("/auth/refresh/", { refresh: refresco });
    return data;
  },

  /** GET /api/v1/auth/yo/ — datos del usuario autenticado (2.2). */
  async yo(): Promise<Usuario> {
    const { data } = await api.get<Usuario>("/auth/yo/");
    return data;
  },

  /** POST /api/v1/auth/logout/ — {refresh}; invalida el refresco (2.2, 2.4, SEG-01). */
  async logout(refresco: string): Promise<void> {
    await api.post("/auth/logout/", { refresh: refresco });
  },

  /** POST /api/v1/auth/cambiar-contraseña/ — {nueva_contrasena} (RF-M0-05, 2.2, SEG-03). */
  async cambiarContrasena(contrasenaActual: string, nuevaContrasena: string): Promise<Tokens> {
    const { data } = await api.post<Tokens>("/auth/cambiar-contraseña/", {
      contrasena_actual: contrasenaActual,
      nueva_contrasena: nuevaContrasena,
    });
    return data;
  },

  /** POST /api/v1/auth/recuperar-contrasena/ — enlace por correo (administradora y cliente del portal).
   * Con `soloClientes` (perfil Cliente) se envía `portal: true` y la API solo manda el enlace a
   * cuentas de cliente (08/12/2026). La API responde igual exista o no el correo. */
  async solicitarRecuperacion(email: string, soloClientes = false): Promise<string> {
    const cuerpo = soloClientes ? { email, portal: true } : { email };
    const { data } = await api.post<{ detalle: string }>("/auth/recuperar-contrasena/", cuerpo);
    return data.detalle;
  },

};

export default apiAuth;
