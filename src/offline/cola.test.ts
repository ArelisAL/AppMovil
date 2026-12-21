import {
  aplicarCola,
  descartarLocal,
  encolar,
  esErrorDeRed,
  sincronizar,
  type ApiSolicitudes,
  type Operacion,
} from "./cola";
import type { Solicitud } from "../api/portal";

const base = (id: number, estado: Solicitud["estado"] = "PENDIENTE"): Solicitud => ({
  id, tipo: "CITA", descripcion: `Solicitud ${id}`, fecha_preferida: null, estado, respuesta: "",
  revisada_en: null, creada_en: "2026-12-20T10:00:00Z", tiene_foto: false,
});
const crear = (idLocal: string): Operacion => ({
  tipo: "crear", idLocal, creadaEn: "2026-12-21T10:00:00Z", datos: { tipo: "CITA", descripcion: `Local ${idLocal}` },
});
const mensaje = (e: unknown) => String((e as { message?: string }).message ?? e);
const apiOk = (): jest.Mocked<ApiSolicitudes> => ({
  crear: jest.fn().mockResolvedValue({}), cancelar: jest.fn().mockResolvedValue({}), completar: jest.fn().mockResolvedValue({}),
});

describe("cola de envío sin conexión", () => {
  it("distingue un corte de red de una respuesta del servidor", () => {
    expect(esErrorDeRed({ request: {} })).toBe(true);
    expect(esErrorDeRed({ code: "ECONNABORTED" })).toBe(true);
    expect(esErrorDeRed({ request: {}, response: { status: 400 } })).toBe(false);
    expect(esErrorDeRed(new Error("otra cosa"))).toBe(false);
    expect(esErrorDeRed(null)).toBe(false);
  });

  it("no repite «completar» y cancelar lo anula", () => {
    let cola = encolar([], { tipo: "completar", id: 3 });
    cola = encolar(cola, { tipo: "completar", id: 3 });
    expect(cola).toHaveLength(1);
    cola = encolar(cola, { tipo: "cancelar", id: 3 });
    expect(cola).toEqual([{ tipo: "cancelar", id: 3 }]);
  });

  it("descarta una solicitud creada sin red antes de enviarla", () => {
    const cola = descartarLocal([crear("a"), crear("b")], "a");
    expect(cola).toEqual([crear("b")]);
  });

  it("muestra la lista del servidor con los cambios pendientes aplicados", () => {
    const vista = aplicarCola(
      [base(1, "APROBADA"), base(2), base(3)],
      [crear("a"), { tipo: "cancelar", id: 2 }, { tipo: "completar", id: 1 }],
    );
    expect(vista.map((s) => s.idLocal ?? s.id)).toEqual(["a", 1, 3]);
    expect(vista[0]).toMatchObject({ sinSincronizar: true, estado: "PENDIENTE", descripcion: "Local a" });
    expect(vista[1]).toMatchObject({ id: 1, estado: "COMPLETADA", sinSincronizar: true });
  });

  it("sincroniza todo en orden cuando vuelve la conexión", async () => {
    const api = apiOk();
    const r = await sincronizar([crear("a"), { tipo: "cancelar", id: 2 }, { tipo: "completar", id: 1 }], api, mensaje);
    expect(r).toEqual({ pendientes: [], enviadas: 3, rechazadas: [] });
    expect(api.crear).toHaveBeenCalledWith({ tipo: "CITA", descripcion: "Local a" });
    expect(api.cancelar).toHaveBeenCalledWith(2);
    expect(api.completar).toHaveBeenCalledWith(1);
  });

  it("se detiene si se corta la red y conserva lo que falta", async () => {
    const api = apiOk();
    api.cancelar.mockRejectedValueOnce({ request: {} });
    const cola: Operacion[] = [crear("a"), { tipo: "cancelar", id: 2 }, { tipo: "completar", id: 1 }];
    const r = await sincronizar(cola, api, mensaje);
    expect(r.enviadas).toBe(1);
    expect(r.pendientes).toEqual(cola.slice(1));
    expect(api.completar).not.toHaveBeenCalled();
  });

  it("descarta lo que el servidor rechaza sin bloquear lo demás", async () => {
    const api = apiOk();
    api.cancelar.mockRejectedValueOnce({ response: { status: 409 }, message: "Recepción ya la revisó" });
    const r = await sincronizar([{ tipo: "cancelar", id: 2 }, { tipo: "completar", id: 1 }], api, mensaje);
    expect(r.pendientes).toEqual([]);
    expect(r.enviadas).toBe(1);
    expect(r.rechazadas).toEqual([{ op: { tipo: "cancelar", id: 2 }, motivo: "Recepción ya la revisó" }]);
  });
});
