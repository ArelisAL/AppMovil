import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";

import apiAuth from "../../src/api/auth";
import { cerrarSesion, guardarTokens } from "../../src/auth/sesion";
import { credencialDeGoogle, googleDisponible } from "../../src/auth/google";
import CrearCuentaScreen from "../../app/crear-cuenta";

jest.mock("expo-router", () => ({ router: { replace: jest.fn(), push: jest.fn() } }));

jest.mock("../../src/api/auth", () => ({
  __esModule: true,
  ...jest.requireActual("../../src/api/auth"),
  default: {
    ...jest.requireActual("../../src/api/auth").default,
    registrarCliente: jest.fn(),
    loginConGoogle: jest.fn(),
    yo: jest.fn(),
  },
}));

jest.mock("../../src/auth/sesion", () => ({
  guardarTokens: jest.fn(),
  marcarUso: jest.fn(),
  cerrarSesion: jest.fn(),
}));

jest.mock("../../src/auth/google", () => ({
  googleDisponible: jest.fn(() => true),
  credencialDeGoogle: jest.fn(),
  ErrorGoogle: class ErrorGoogle extends Error {},
}));

const api = jest.mocked(apiAuth);
const replace = jest.mocked(router.replace);
const cliente = {
  id: 4,
  nombre: "Lucía",
  email: "lucia@correo.test",
  rol: "cliente",
  activo: true,
  debe_cambiar_contraseña: false,
};

async function llenar(clave = "Aguja-Lila-2026", repetida = clave) {
  await fireEvent.changeText(screen.getByLabelText("Nombre completo"), "Lucía");
  await fireEvent.changeText(screen.getByLabelText("Correo electrónico"), "lucia@correo.test");
  await fireEvent.changeText(screen.getByLabelText("Contraseña"), clave);
  await fireEvent.changeText(screen.getByLabelText("Repite la contraseña"), repetida);
  await fireEvent.press(screen.getByRole("button", { name: "Crear cuenta" }));
}

describe("CrearCuentaScreen (cuenta propia del cliente, 08/12/2026)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(googleDisponible).mockReturnValue(true);
  });

  it("crea la cuenta con correo y queda en revisión de recepción", async () => {
    api.registrarCliente.mockResolvedValue({ estado: "PENDIENTE", detalle: "Recepción revisará tu cuenta." });
    await render(<CrearCuentaScreen />);
    await llenar();
    expect(await screen.findByText("Tu cuenta está en revisión")).toBeTruthy();
    expect(screen.getByText("Recepción revisará tu cuenta.")).toBeTruthy();
    expect(api.registrarCliente).toHaveBeenCalledWith("Lucía", "lucia@correo.test", "Aguja-Lila-2026");
    expect(guardarTokens).not.toHaveBeenCalled();
    expect(api.yo).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Volver a iniciar sesión" }));
    expect(replace).toHaveBeenCalledWith("/login");
  });

  it("con Google nuevo también queda en revisión", async () => {
    jest.mocked(credencialDeGoogle).mockResolvedValue("id-token");
    api.loginConGoogle.mockResolvedValue({ estado: "PENDIENTE", detalle: "Recepción revisará tu cuenta." });
    await render(<CrearCuentaScreen />);
    await fireEvent.press(screen.getByRole("button", { name: "Registrarme con Google" }));
    expect(await screen.findByText("Tu cuenta está en revisión")).toBeTruthy();
    expect(guardarTokens).not.toHaveBeenCalled();
  });

  it("no envía si las contraseñas no coinciden o son cortas", async () => {
    await render(<CrearCuentaScreen />);
    await llenar("Aguja-Lila-2026", "Otra-Clave-2026");
    expect(await screen.findByText("Las dos contraseñas no coinciden.")).toBeTruthy();
    await llenar("corta", "corta");
    expect(await screen.findByText("La contraseña debe tener al menos 10 caracteres.")).toBeTruthy();
    expect(api.registrarCliente).not.toHaveBeenCalled();
  });

  it("muestra el aviso de la API si el correo ya está en una ficha del taller", async () => {
    api.registrarCliente.mockRejectedValue({
      response: { data: { detalle: "Ese correo ya está registrado en el taller." } },
    });
    await render(<CrearCuentaScreen />);
    await llenar();
    expect(await screen.findByText("Ese correo ya está registrado en el taller.")).toBeTruthy();
  });

  it("con Google ya aprobado entra a su portal", async () => {
    jest.mocked(credencialDeGoogle).mockResolvedValue("id-token");
    api.loginConGoogle.mockResolvedValue({ access: "a", refresh: "r" });
    api.yo.mockResolvedValue(cliente);
    await render(<CrearCuentaScreen />);
    await fireEvent.press(screen.getByRole("button", { name: "Registrarme con Google" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/cliente"));
    expect(api.loginConGoogle).toHaveBeenCalledWith("id-token");
  });

  it("si la cuenta no es de cliente, cierra la sesión", async () => {
    jest.mocked(credencialDeGoogle).mockResolvedValue("id-token");
    api.loginConGoogle.mockResolvedValue({ access: "a", refresh: "r" });
    api.yo.mockResolvedValue({ ...cliente, rol: "recepcionista" });
    await render(<CrearCuentaScreen />);
    await fireEvent.press(screen.getByRole("button", { name: "Registrarme con Google" }));
    expect(await screen.findByText(/solo para clientes/)).toBeTruthy();
    expect(cerrarSesion).toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });
});
