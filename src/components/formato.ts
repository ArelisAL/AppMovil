/** Formatos de presentación (no son reglas de negocio: los valores vienen de la API). */
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export const dinero = (valor: string | number): string => `$ ${Number(valor).toFixed(2)}`;

export const metros = (valor: string | number): string => `${Number(valor).toFixed(1)} m`;

/** «2026-11-20» o «2026-11-20T10:00:00Z» → «20 nov 2026». */
export function fechaCorta(valor: string): string {
  const [anio, mes, dia] = valor.slice(0, 10).split("-").map(Number);
  if (!anio || !mes || !dia) return valor;
  return `${String(dia).padStart(2, "0")} ${MESES[mes - 1]} ${anio}`;
}
