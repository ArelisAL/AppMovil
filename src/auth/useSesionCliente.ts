import type { Usuario } from "../api/auth";
import { useSesionPersonal } from "./useSesionPersonal";

/**
 * Valida la sesión del cliente del portal al entrar a cada pantalla.
 * La seguridad real está en el Backend (el rol cliente solo accede a /portal/).
 */
export function useSesionCliente(cargar: (usuario: Usuario) => Promise<void>): {
  usuario: Usuario | null;
  error: string | null;
} {
  return useSesionPersonal(["cliente"], cargar);
}
