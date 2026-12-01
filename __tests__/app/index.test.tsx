import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import apiAuth from "../../src/api/auth";
import { cerrarSesion, inactividadExpirada } from "../../src/auth/sesion";
import PantallaPrincipal from "../../app/index";
import { listarMisPedidos } from "../../src/api/pedidos";

jest.mock("expo-router", () => {
  const React = jest.requireActual("react");
  return {
    router: { replace: jest.fn() },
    useFocusEffect: (callback: () => void | (() => void)) =>
      React.useEffect(callback, [callback]),
  };
});

jest.mock("../../src/api/pedidos", () => ({
  listarMisPedidos: jest.fn(async () => ({ count: 0, results: [] })),
  resumenMisPedidos: jest.fn(async () => ({ pendientes: 2, enProceso: 1, terminados: 3, proximos: [] })),
}));

jest.mock("../../src/api/auth", () => ({
  __esModule: true,
  ...jest.requireActual("../../src/api/auth"),
  default: {
    ...jest.requireActual("../../src/api/auth").default,
    login: jest.fn(),
    refresh: jest.fn(),
    yo: jest.fn(),
    logout: jest.fn(),
    cambiarContrasena: jest.fn(),
  },
}));

jest.mock("../../src/auth/sesion", () => ({
  guardarTokens: jest.fn(),
  leerTokens: jest.fn(async () => ({ acceso: "access", refresco: "refresh" })),
  marcarUso: jest.fn(),
  cerrarSesion: jest.fn(async () => undefined),
  inactividadExpirada: jest.fn(async () => false),
}));

const api = jest.mocked(apiAuth);
const cerrar = jest.mocked(cerrarSesion);
const expirada = jest.mocked(inactividadExpirada);

describe("PantallaPrincipal (pantalla principal de sesión, 2.2)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("muestra el nombre del usuario desde GET /api/v1/auth/yo/", async () => {
    api.yo.mockResolvedValue({
      id: 7,
      nombre: "María López",
      email: "maria@ejemplo.com",
      rol: "costurera",
      activo: true,
      debe_cambiar_contraseña: false,
    });
    await render(<PantallaPrincipal />);
    expect(await screen.findByText("Hola, María López")).toBeTruthy();
    expect(api.yo).toHaveBeenCalled();
  });

  it("comprueba expiración por inactividad antes de consultar la API", async () => {
    api.yo.mockResolvedValue({
      id: 7,
      nombre: "María López",
      email: "maria@ejemplo.com",
      rol: "costurera",
      activo: true,
      debe_cambiar_contraseña: false,
    });
    await render(<PantallaPrincipal />);
    await waitFor(() => expect(expirada).toHaveBeenCalled());
  });

  it("invoca cerrarSesion al presionar Salir", async () => {
    api.yo.mockResolvedValue({
      id: 7,
      nombre: "María López",
      email: "maria@ejemplo.com",
      rol: "costurera",
      activo: true,
      debe_cambiar_contraseña: false,
    });
    await render(<PantallaPrincipal />);
    const boton = await screen.findByRole("button", {
      name: "Salir de la sesión",
    });
    await fireEvent.press(boton);
    await waitFor(() => expect(cerrar).toHaveBeenCalled());
  });

  it("muestra el resumen de estados y busca por código o cliente como en la web", async () => {
    api.yo.mockResolvedValue({
      id: 7,
      nombre: "María López",
      email: "maria@ejemplo.com",
      rol: "costurera",
      activo: true,
      debe_cambiar_contraseña: false,
    });
    await render(<PantallaPrincipal />);
    expect(await screen.findByText("Esperan que los inicies")).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Buscar por código o nombre del cliente"), "FC-0007");
    await fireEvent.press(screen.getByRole("button", { name: "Buscar" }));
    await waitFor(() => expect(jest.mocked(listarMisPedidos)).toHaveBeenLastCalledWith(undefined, 1, "FC-0007"));
  });
});
