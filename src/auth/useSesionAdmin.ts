import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import apiAuth, { esAdministradora, esCosturera, mensajeDeError, type Usuario } from "../api/auth";
import { cerrarSesion, inactividadExpirada, leerTokens } from "./sesion";

/**
 * Valida la sesión de la administradora al entrar a cada pantalla.
 * La seguridad real está en el Backend; esto solo lleva a cada perfil a su espacio.
 */
export function useSesionAdmin(cargar: () => Promise<void>): {
  usuario: Usuario | null;
  error: string | null;
} {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let activa = true;
      const validar = async () => {
        if (await inactividadExpirada()) { await cerrarSesion(); return; }
        const tokens = await leerTokens();
        if (!tokens.acceso || !tokens.refresco) { router.replace("/login"); return; }
        try {
          const actual = await apiAuth.yo();
          if (esCosturera(actual)) { router.replace("/"); return; }
          if (!esAdministradora(actual) || !actual.activo) { await cerrarSesion(); return; }
          if (actual["debe_cambiar_contraseña"]) { router.replace("/cambiar-contrasena"); return; }
          if (!activa) return;
          setUsuario(actual);
          setError(null);
          await cargar();
        } catch (e) {
          const codigo = (e as { response?: { status?: number } })?.response?.status;
          if (codigo === 401) await cerrarSesion();
          else if (activa) setError(mensajeDeError(e));
        }
      };
      void validar();
      return () => { activa = false; };
    }, [cargar]),
  );

  return { usuario, error };
}
