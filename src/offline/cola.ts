import type { NuevaSolicitud, Solicitud } from "../api/portal";

/**
 * Cambios que el cliente hizo SIN conexión y que se envían al volver internet
 * (Actividad Formativa #1: guardar sin red y sincronizar después).
 * Es solo una cola de envío: la decisión final de cada cambio sigue siendo del Backend.
 */
export type Operacion =
  | { tipo: "crear"; idLocal: string; creadaEn: string; datos: NuevaSolicitud }
  | { tipo: "cancelar"; id: number }
  | { tipo: "completar"; id: number };

/** Solicitud tal como se muestra: puede existir solo en el teléfono. */
export type VistaSolicitud = Solicitud & { sinSincronizar?: boolean; idLocal?: string };

export interface ApiSolicitudes {
  crear(datos: NuevaSolicitud): Promise<unknown>;
  cancelar(id: number): Promise<unknown>;
  completar(id: number): Promise<unknown>;
}

/** true si la petición no llegó al servidor (modo avión, sin señal, tiempo agotado). */
export function esErrorDeRed(error: unknown): boolean {
  const e = error as { response?: unknown; request?: unknown; code?: string } | null;
  if (!e || typeof e !== "object") return false;
  if (e.response) return false;
  return Boolean(e.request) || e.code === "ECONNABORTED" || e.code === "ERR_NETWORK";
}

/** Agrega un cambio a la cola evitando envíos innecesarios. */
export function encolar(cola: Operacion[], op: Operacion): Operacion[] {
  if (op.tipo === "crear") return [...cola, op];
  if (op.tipo === "completar") {
    return cola.some((o) => o.tipo !== "crear" && o.id === op.id) ? cola : [...cola, op];
  }
  // Cancelar anula un «completar» pendiente de la misma solicitud.
  return [...cola.filter((o) => !(o.tipo === "completar" && o.id === op.id)), op];
}

/** Descarta una solicitud creada sin conexión que aún no se envió (no hay nada que enviar). */
export function descartarLocal(cola: Operacion[], idLocal: string): Operacion[] {
  return cola.filter((o) => !(o.tipo === "crear" && o.idLocal === idLocal));
}

/** Muestra la lista del servidor con los cambios pendientes ya aplicados. */
export function aplicarCola(servidor: Solicitud[], cola: Operacion[]): VistaSolicitud[] {
  const canceladas = new Set(cola.filter((o) => o.tipo === "cancelar").map((o) => (o as { id: number }).id));
  const completas = new Set(cola.filter((o) => o.tipo === "completar").map((o) => (o as { id: number }).id));
  const remotas: VistaSolicitud[] = servidor
    .filter((s) => !canceladas.has(s.id))
    .map((s) => (completas.has(s.id) ? { ...s, estado: "COMPLETADA", sinSincronizar: true } : s));
  const locales: VistaSolicitud[] = cola
    .filter((o): o is Extract<Operacion, { tipo: "crear" }> => o.tipo === "crear")
    .map((o) => ({
      id: 0,
      idLocal: o.idLocal,
      sinSincronizar: true,
      tipo: o.datos.tipo,
      descripcion: o.datos.descripcion,
      fecha_preferida: o.datos.fecha_preferida ?? null,
      estado: "PENDIENTE",
      respuesta: "",
      revisada_en: null,
      creada_en: o.creadaEn,
      tiene_foto: (o.datos.fotos?.length ?? 0) > 0,
    }));
  return [...locales.reverse(), ...remotas];
}

export interface ResultadoSync {
  pendientes: Operacion[];
  enviadas: number;
  rechazadas: { op: Operacion; motivo: string }[];
}

/**
 * Envía la cola en orden. Si se corta la red se detiene y conserva lo que falta.
 * Si el servidor rechaza un cambio (p. ej. la solicitud ya fue revisada) lo descarta
 * y lo informa, para que no bloquee a los demás.
 */
export async function sincronizar(
  cola: Operacion[],
  api: ApiSolicitudes,
  mensaje: (e: unknown) => string,
): Promise<ResultadoSync> {
  const rechazadas: ResultadoSync["rechazadas"] = [];
  let enviadas = 0;
  for (let i = 0; i < cola.length; i++) {
    const op = cola[i];
    try {
      if (op.tipo === "crear") await api.crear(op.datos);
      else if (op.tipo === "cancelar") await api.cancelar(op.id);
      else await api.completar(op.id);
      enviadas++;
    } catch (e) {
      if (esErrorDeRed(e)) return { pendientes: cola.slice(i), enviadas, rechazadas };
      rechazadas.push({ op, motivo: mensaje(e) });
    }
  }
  return { pendientes: [], enviadas, rechazadas };
}
