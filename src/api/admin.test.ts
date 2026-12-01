import { api } from "./client";
import {
  ajustarStockTela,
  listarPagosPedido,
  listarPedidosParaPagos,
  listarPedidosTaller,
  listarTelas,
  listarTelasStockBajo,
  guardarColoresTela,
  subirImagenTela,
} from "./admin";

jest.mock("./client", () => ({
  api: { get: jest.fn(), patch: jest.fn(), put: jest.fn() },
}));

const get = jest.mocked(api.get);
const patch = jest.mocked(api.patch);

describe("API de la administradora (mismos endpoints que AdminWeb)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    get.mockResolvedValue({ data: { count: 0, results: [] } });
  });

  it("lista los pedidos activos y filtra por estado", async () => {
    await listarPedidosTaller();
    expect(get).toHaveBeenLastCalledWith("/pedidos/", { params: { page: 1 } });
    await listarPedidosTaller("ENTREGADO", 2);
    expect(get).toHaveBeenLastCalledWith("/pedidos/", {
      params: { page: 2, estado: "ENTREGADO", incluir_entregados: true },
    });
  });

  it("incluye los entregados al revisar pagos", async () => {
    await listarPedidosParaPagos();
    expect(get).toHaveBeenCalledWith("/pedidos/", { params: { page: 1, incluir_entregados: true } });
  });

  it("consulta los abonos y el saldo de un pedido", async () => {
    get.mockResolvedValueOnce({ data: { count: 0, results: [], saldo: "35.00" } });
    await expect(listarPagosPedido("FC-2041")).resolves.toMatchObject({ saldo: "35.00" });
    expect(get).toHaveBeenCalledWith("/pedidos/FC-2041/pagos/", { params: { page: 1 } });
  });

  it("lista telas y las de stock bajo", async () => {
    await listarTelas(3);
    expect(get).toHaveBeenCalledWith("/telas/", { params: { page: 3 } });
    await listarTelasStockBajo();
    expect(get).toHaveBeenCalledWith("/telas/stock-bajo/");
  });

  it("ajusta el stock con PATCH /telas/{id}/", async () => {
    patch.mockResolvedValueOnce({ data: { id: 4, metros_disponibles: "25.00" } });
    await ajustarStockTela(4, "25.0");
    expect(patch).toHaveBeenCalledWith("/telas/4/", { metros_disponibles: "25.0" });
  });

  it("sube la foto con FormData y guarda los colores con PATCH", async () => {
    const put = jest.mocked(api.put);
    put.mockResolvedValue({ data: { id: 2 } });
    patch.mockResolvedValue({ data: { id: 2 } });
    await subirImagenTela(2, { uri: "file:///foto.jpg", mimeType: "image/jpeg", nombre: "foto.jpg" });
    const [ruta, cuerpo, config] = put.mock.calls[0];
    expect(ruta).toBe("/telas/2/imagen/");
    expect(cuerpo).toBeInstanceOf(FormData);
    expect(config?.headers).toEqual({ "Content-Type": "multipart/form-data" });
    await guardarColoresTela(2, ["Rojo"]);
    expect(patch).toHaveBeenLastCalledWith("/telas/2/", { colores_disponibles: ["Rojo"] });
  });
});
