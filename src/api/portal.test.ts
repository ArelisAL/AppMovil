import { api } from "./client";
import {
  crearSolicitud,
  listarMisPedidosCliente,
  listarServiciosReferenciales,
  obtenerComprobante,
  obtenerEstadoCuenta,
  responderCotizacion,
} from "./portal";

jest.mock("./client", () => ({
  api: { get: jest.fn(), post: jest.fn() },
}));

const get = jest.mocked(api.get);
const post = jest.mocked(api.post);

describe("API del portal del cliente (mismos endpoints que el Frontend)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    get.mockResolvedValue({ data: { count: 0, next: null, previous: null, results: [] } });
  });

  it("lista mis pedidos con paginación", async () => {
    await listarMisPedidosCliente(2);
    expect(get).toHaveBeenCalledWith("/portal/pedidos/", { params: { page: 2 } });
  });

  it("responde la cotización con la decisión y el comentario", async () => {
    post.mockResolvedValueOnce({ data: { codigo: "FC-1" } });
    await responderCotizacion("FC-1", "ACEPTADA", "Gracias");
    expect(post).toHaveBeenCalledWith("/portal/pedidos/FC-1/cotizacion/respuesta/", { decision: "ACEPTADA", comentario: "Gracias" });
  });

  it("consulta el saldo y el comprobante de un abono", async () => {
    get.mockResolvedValueOnce({ data: {} }).mockResolvedValueOnce({ data: {} });
    await obtenerEstadoCuenta("FC-1");
    await obtenerComprobante("FC-1", 8);
    expect(get).toHaveBeenNthCalledWith(1, "/portal/pedidos/FC-1/pagos/");
    expect(get).toHaveBeenNthCalledWith(2, "/portal/pedidos/FC-1/pagos/8/comprobante/");
  });

  it("recorre todas las páginas del catálogo referencial", async () => {
    get
      .mockResolvedValueOnce({ data: { count: 2, next: "p2", previous: null, results: [{ id: 1 }] } })
      .mockResolvedValueOnce({ data: { count: 2, next: null, previous: "p1", results: [{ id: 2 }] } });
    await expect(listarServiciosReferenciales()).resolves.toHaveLength(2);
    expect(get).toHaveBeenLastCalledWith("/portal/servicios/", { params: { page: 2 } });
  });

  it("envía la solicitud de cotización como multipart con varias imágenes del diseño", async () => {
    post.mockResolvedValueOnce({ data: { id: 3 } });
    const append = jest.spyOn(FormData.prototype, "append");
    await crearSolicitud({
      tipo: "COTIZACION",
      descripcion: "Este vestido",
      servicio: 5,
      fotos: [
        { uri: "file:///a.jpg", mimeType: "image/jpeg", nombre: "a.jpg" },
        { uri: "file:///b.png", mimeType: "image/png", nombre: "b.png" },
      ],
    });
    const [ruta, cuerpo, config] = post.mock.calls[0];
    expect(ruta).toBe("/portal/solicitudes/");
    expect(cuerpo).toBeInstanceOf(FormData);
    expect(append).toHaveBeenCalledWith("tipo", "COTIZACION");
    expect(append).toHaveBeenCalledWith("servicio", "5");
    expect(append.mock.calls.filter(([campo]) => campo === "fotos")).toHaveLength(2);
    append.mockRestore();
    expect(config?.headers).toEqual({ "Content-Type": "multipart/form-data" });
  });
});
