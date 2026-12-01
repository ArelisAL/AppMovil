import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";

import apiAuth from "../../../src/api/auth";
import { ajustarStockTela, listarTelas, listarTelasStockBajo } from "../../../src/api/admin";
import InventarioAdmin from "../../../app/admin/inventario";

jest.mock("expo-router", () => {
  const React = jest.requireActual("react");
  return {
    router: { replace: jest.fn(), push: jest.fn() },
    useFocusEffect: (callback: () => void | (() => void)) => React.useEffect(callback, [callback]),
  };
});

jest.mock("../../../src/api/admin", () => ({
  listarTelas: jest.fn(),
  listarTelasStockBajo: jest.fn(),
  ajustarStockTela: jest.fn(),
}));

jest.mock("../../../src/api/auth", () => ({
  __esModule: true,
  ...jest.requireActual("../../../src/api/auth"),
  default: { ...jest.requireActual("../../../src/api/auth").default, yo: jest.fn() },
}));

jest.mock("../../../src/auth/sesion", () => ({
  leerTokens: jest.fn(async () => ({ acceso: "a", refresco: "r" })),
  cerrarSesion: jest.fn(async () => undefined),
  inactividadExpirada: jest.fn(async () => false),
  marcarUso: jest.fn(),
}));

const lino = {
  id: 2, nombre: "Lino", color: "beige", metros_disponibles: "3.00", precio_metro: "8.20",
  proveedor: "Telas del Pacífico", stock_minimo: "5.00", stock_bajo: true,
};
const gabardina = {
  id: 1, nombre: "Gabardina", color: "azul marino", metros_disponibles: "24.00", precio_metro: "6.50",
  proveedor: "Textiles Andinos", stock_minimo: "5.00", stock_bajo: false,
};
const admin = { id: 9, nombre: "Francisca R.", email: "a@ejemplo.com", rol: "administradora", activo: true, debe_cambiar_contraseña: false };

describe("Inventario de la administradora (11 y 14)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(apiAuth.yo).mockResolvedValue(admin);
    jest.mocked(listarTelas).mockResolvedValue({ count: 2, next: null, previous: null, results: [lino, gabardina] });
    jest.mocked(listarTelasStockBajo).mockResolvedValue({ count: 1, next: null, previous: null, results: [lino] });
  });

  it("muestra la alerta de stock bajo y el estado de cada tela", async () => {
    await render(<InventarioAdmin />);
    expect(await screen.findByText("Stock bajo en 1 tela")).toBeTruthy();
    expect(screen.getByText("STOCK BAJO")).toBeTruthy();
    expect(screen.getByText("CON STOCK")).toBeTruthy();
  });

  it("ajusta los metros con la API y muestra el resultado", async () => {
    jest.mocked(ajustarStockTela).mockResolvedValue({ ...lino, metros_disponibles: "25.00", stock_bajo: false });
    await render(<InventarioAdmin />);
    await fireEvent.press(await screen.findByRole("button", { name: "Ajustar Lino beige" }));
    await fireEvent.changeText(screen.getByLabelText("Metros disponibles"), "25,0");
    await fireEvent.press(screen.getByRole("button", { name: "Guardar ajuste" }));
    await waitFor(() => expect(ajustarStockTela).toHaveBeenCalledWith(2, "25.0"));
    expect(await screen.findByText("Lino · beige: ahora 25.0 m.")).toBeTruthy();
  });

  it("muestra el error que devuelve la API al ajustar", async () => {
    jest.mocked(ajustarStockTela).mockRejectedValue({ response: { data: { detalle: "Los metros no pueden ser negativos." } } });
    await render(<InventarioAdmin />);
    await fireEvent.press(await screen.findByRole("button", { name: "Ajustar Lino beige" }));
    await fireEvent.changeText(screen.getByLabelText("Metros disponibles"), "-1");
    await fireEvent.press(screen.getByRole("button", { name: "Guardar ajuste" }));
    expect(await screen.findByText("Los metros no pueden ser negativos.")).toBeTruthy();
  });

  it("envía a la costurera a su espacio", async () => {
    jest.mocked(apiAuth.yo).mockResolvedValue({ ...admin, rol: "costurera" });
    await render(<InventarioAdmin />);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
    expect(listarTelas).not.toHaveBeenCalled();
  });
});
