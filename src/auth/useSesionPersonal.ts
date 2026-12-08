import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import apiAuth, { inicioDelRol, mensajeDeError, type Usuario } from "../api/auth";
import { cerrarSesion, inactividadExpirada, leerTokens } from "./sesion";

type Rol = "administradora" | "recepcionista" | "costurera" | "cliente";

/**
 * Valida la sesión al entrar a cada pantalla y lleva a cada perfil a su espacio
 * si abre una pantalla que no le corresponde. Es solo comodidad: la seguridad
 * real (401/403) la aplica el Backend.
 */
export function useSesionPersonal(
  roles: Rol[],
  cargar: (usuario: Usuario) => Promise<void>,
): { usuario: Usuario | null; error: string | null } {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [error, setError] = useState<string | null>(null);
  const clave = roles.join(",");

  useFocusEffect(
    useCallback(() => {
      let activa = true;
      const validar = async () => {
        if (await inactividadExpirada()) { await cerrarSesion(); return; }
        const tokens = await leerTokens();
        if (!tokens.acceso || !tokens.refresco) { router.replace("/login"); return; }
        try {
          const actual = await apiAuth.yo();
          const inicio = inicioDelRol(actual.rol);
          if (!actual.activo || !inicio) { await cerrarSesion(); return; }
          if (actual["debe_cambiar_contraseña"]) { router.replace("/cambiar-contrasena"); return; }
          if (!clave.split(",").includes(actual.rol)) { router.replace(inicio); return; }
          if (!activa) return;
          setUsuario(actual);
          setError(null);
          await cargar(actual);
        } catch (e) {
          const codigo = (e as { response?: { status?: number } })?.response?.status;
          if (codigo === 401) await cerrarSesion();
          else if (activa) setError(mensajeDeError(e));
        }
      };
      void validar();
      return () => { activa = false; };
    }, [cargar, clave]),
  );

  return { usuario, error };
}
