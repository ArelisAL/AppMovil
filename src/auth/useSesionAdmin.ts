import type { Usuario } from "../api/auth";
import { useSesionPersonal } from "./useSesionPersonal";

/**
 * Valida la sesión de la administradora al entrar a cada pantalla.
 * La seguridad real está en el Backend; esto solo lleva a cada perfil a su espacio.
 */
export function useSesionAdmin(cargar: () => Promise<void>): {
  usuario: Usuario | null;
  error: string | null;
} {
  return useSesionPersonal(["administradora"], cargar);
}
