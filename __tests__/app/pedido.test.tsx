import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import apiAuth from "../../src/api/auth";
import { guardarNotaInterna, obtenerPedido } from "../../src/api/pedidos";
import DetallePedido from "../../app/pedido/[id]";

jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => ({ id: "FC-0007" }),
}));

const pedido = {
  id: 7,
  codigo: "FC-0007",
  cliente: 3,
  prenda: 4,
  cliente_nombre: "Clienta ficticia",
  prenda_nombre: "Blusa",
  categoria_codigo: "MUJER",
  categoria_nombre: "Mujer",
  fecha_entrega: "2026-12-10",
  estado: "PENDIENTE",
  descripcion: "",
  nota_interna: "",
  medidas_ultima_toma: null,
};

jest.mock("../../src/api/pedidos", () => ({
  obtenerPedido: jest.fn(),
  listarHistorial: jest.fn(async () => [
    { id: 1, estado_anterior: "PENDIENTE", estado_nuevo: "EN_PROCESO", fecha_hora: "2026-12-01T10:00:00Z", usuario_nombre: "Ana Costurera" },
  ]),
  listarConsumos: jest.fn(async () => [
    { id: 1, tela: 2, tela_nombre: "Lino", tela_color: "beige", metros_usados: "2.00", registrado_por_nombre: "Recepción", confirmado: false, vigente: true, reemplazado_en: null, reemplazado_por_nombre: null, fecha: "2026-12-01" },
  ]),
  cambiarEstado: jest.fn(),
  guardarNotaInterna: jest.fn(),
}));

jest.mock("../../src/api/catalogo", () => ({
  listarCategorias: jest.fn(async () => [{ id: 1, codigo: "MUJER", nombre: "Mujer", tipos_medida: [] }]),
  listarPrendas: jest.fn(async () => []),
  listarMedidasPrenda: jest.fn(async () => []),
}));

jest.mock("../../src/api/clientes", () => ({ registrarMedidas: jest.fn() }));

jest.mock("../../src/api/auth", () => ({
  __esModule: true,
  ...jest.requireActual("../../src/api/auth"),
  default: { ...jest.requireActual("../../src/api/auth").default, yo: jest.fn() },
}));

jest.mock("../../src/auth/sesion", () => ({
  leerTokens: jest.fn(async () => ({ acceso: "a", refresco: "r" })),
  cerrarSesion: jest.fn(async () => undefined),
  inactividadExpirada: jest.fn(async () => false),
  marcarUso: jest.fn(),
}));

describe("Detalle del pedido de la costurera (paridad con la web)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(apiAuth.yo).mockResolvedValue({ id: 5, nombre: "Ana", email: "ana@ejemplo.com", rol: "costurera", activo: true, debe_cambiar_contraseña: false });
    jest.mocked(obtenerPedido).mockResolvedValue(pedido);
  });

  it("muestra quién hizo cada cambio y el siguiente estado en el botón", async () => {
    await render(<DetallePedido />);
    expect(await screen.findByText(/Ana Costurera/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pasar a En proceso" })).toBeTruthy();
    expect(screen.getAllByText("Mujer").length).toBeGreaterThan(0);
  });

  it("la costurera escribe y guarda la nota interna", async () => {
    jest.mocked(guardarNotaInterna).mockResolvedValue({ ...pedido, nota_interna: "Falta el botón" });
    await render(<DetallePedido />);
    await fireEvent.changeText(await screen.findByLabelText("Nota interna"), "Falta el botón");
    await fireEvent.press(screen.getByRole("button", { name: "Guardar nota" }));
    await waitFor(() => expect(guardarNotaInterna).toHaveBeenCalledWith("FC-0007", "Falta el botón"));
    expect(await screen.findByText("Nota interna guardada.")).toBeTruthy();
  });
});
