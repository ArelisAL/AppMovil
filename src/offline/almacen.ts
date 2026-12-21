import { File, Paths } from "expo-file-system";

import type { Solicitud } from "../api/portal";
import type { Operacion } from "./cola";

/** Borrador del formulario «Nueva solicitud» (sin las fotos). */
export interface Borrador {
  tipo: string;
  descripcion: string;
  fechaPreferida: string;
}

export interface DatosLocales {
  solicitudes: Solicitud[];
  cola: Operacion[];
  borrador: Borrador | null;
}

const VACIO: DatosLocales = { solicitudes: [], cola: [], borrador: null };

/**
 * Copia local en el almacenamiento PRIVADO de la app (un archivo por cliente), para
 * abrir sin internet y no perder lo escrito. Los tokens siguen solo en expo-secure-store.
 */
const archivo = (usuarioId: number) => new File(Paths.document, `solicitudes-cliente-${usuarioId}.json`);

export async function leerLocal(usuarioId: number): Promise<DatosLocales> {
  try {
    const f = archivo(usuarioId);
    if (!f.exists) return { ...VACIO };
    const datos = JSON.parse(await f.text()) as Partial<DatosLocales>;
    return {
      solicitudes: Array.isArray(datos.solicitudes) ? datos.solicitudes : [],
      cola: Array.isArray(datos.cola) ? datos.cola : [],
      borrador: datos.borrador ?? null,
    };
  } catch {
    return { ...VACIO };
  }
}

export async function guardarLocal(usuarioId: number, datos: DatosLocales): Promise<void> {
  try {
    const f = archivo(usuarioId);
    if (!f.exists) f.create();
    await f.write(JSON.stringify(datos));
  } catch {
    // Si el teléfono no deja escribir, la app sigue funcionando en línea.
  }
}
