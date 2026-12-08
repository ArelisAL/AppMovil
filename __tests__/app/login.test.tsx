import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { router } from "expo-router";

import apiAuth from "../../src/api/auth";
import { guardarTokens, leerTokens, marcarUso } from "../../src/auth/sesion";
import { credencialDeGoogle, googleDisponible } from "../../src/auth/google";
import LoginScreen from "../../app/login";

jest.mock("expo-router", () => ({ router: { replace: jest.fn(), push: jest.fn() } }));

jest.mock("../../src/api/auth", () => ({
  __esModule: true,
  ...jest.requireActual("../../src/api/auth"),
  default: {
    ...jest.requireActual("../../src/api/auth").default,
    login: jest.fn(),
    loginConGoogle: jest.fn(),
    refresh: jest.fn(),
    yo: jest.fn(),
    logout: jest.fn(),
    cambiarContrasena: jest.fn(),
  },
}));

jest.mock("../../src/auth/sesion", () => ({
  guardarTokens: jest.fn(),
  leerTokens: jest.fn(async () => ({ acceso: null, refresco: null })),
  marcarUso: jest.fn(),
  cerrarSesion: jest.fn(),
  cerradoPorInactividad: jest.fn(() => false),
}));

jest.mock("../../src/auth/google", () => ({
  googleDisponible: jest.fn(() => true),
  credencialDeGoogle: jest.fn(),
  ErrorGoogle: class ErrorGoogle extends Error {},
}));

const api = jest.mocked(apiAuth);
const guardar = jest.mocked(guardarTokens);
const leer = jest.mocked(leerTokens);
const marcar = jest.mocked(marcarUso);
const replace = jest.mocked(router.replace);

describe("LoginScreen (Pantalla inicial de sesión, 2.2/2.3)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    leer.mockResolvedValue({ acceso: null, refresco: null });
  });

  it("llama a la API con email y contraseña al ingresar y guarda los tokens", async () => {
    api.login.mockResolvedValue({
      access: "token-acceso",
      refresh: "token-refresco",
    });
    api.yo.mockResolvedValue({
      id: 1,
      nombre: "María López",
      email: "costurera@ejemplo.com",
      rol: "costurera",
      activo: true,
      debe_cambiar_contraseña: false,
    });
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByRole("radio", { name: "Costura · Mis pedidos asignados" }));
    await fireEvent.press(screen.getByRole("button", { name: "Continuar como Costura" }));

    await fireEvent.changeText(
      screen.getByPlaceholderText("Escribe tu correo"),
      "costurera@ejemplo.com",
    );
    await fireEvent.changeText(
      screen.getByPlaceholderText("Escribe tu contraseña"),
      "contrasena123",
    );
    await fireEvent.press(screen.getByRole("button", { name: "Iniciar sesión" }));

    await waitFor(() =>
      expect(api.login).toHaveBeenCalledWith(
        "costurera@ejemplo.com",
        "contrasena123",
      ),
    );
    await waitFor(() =>
      expect(guardar).toHaveBeenCalledWith("token-acceso", "token-refresco"),
    );
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    expect(marcar).toHaveBeenCalled();
  });

  it("muestra el mensaje de error devuelto por la API", async () => {
    api.login.mockRejectedValue({
      response: { data: { detalle: "Credenciales inválidas" } },
    });
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByRole("button", { name: "Continuar como Administración" }));

    await fireEvent.press(screen.getByRole("button", { name: "Iniciar sesión" }));

    expect(await screen.findByText("Credenciales inválidas")).toBeTruthy();
  });

  it("ofrece Administración, Recepción y Costura (01/12/2026)", async () => {
    await render(<LoginScreen />);
    expect(screen.getByRole("radio", { name: "Administración · Gestión del taller" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Recepción · Clientes, pedidos y entregas" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Costura · Mis pedidos asignados" })).toBeTruthy();
  });

  it("lleva a la recepcionista a su espacio cuando el perfil coincide", async () => {
    api.login.mockResolvedValue({ access: "a", refresh: "r" });
    api.yo.mockResolvedValue({
      id: 3,
      nombre: "Rosa M.",
      email: "recepcion@ejemplo.com",
      rol: "recepcionista",
      activo: true,
      debe_cambiar_contraseña: false,
    });
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByRole("radio", { name: "Recepción · Clientes, pedidos y entregas" }));
    await fireEvent.press(screen.getByRole("button", { name: "Continuar como Recepción" }));
    expect(screen.getByText("Acceso de recepción")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Iniciar sesión" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/recepcion"));
  });

  it("lleva a la administradora a su panel cuando el perfil coincide", async () => {
    api.login.mockResolvedValue({ access: "a", refresh: "r" });
    api.yo.mockResolvedValue({
      id: 2,
      nombre: "Francisca R.",
      email: "admin@ejemplo.com",
      rol: "administradora",
      activo: true,
      debe_cambiar_contraseña: false,
    });
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByRole("button", { name: "Continuar como Administración" }));
    expect(screen.getByText("Acceso de administradora")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Iniciar sesión" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin"));
  });

  it("rechaza el ingreso si el perfil elegido no coincide con la cuenta", async () => {
    api.login.mockResolvedValue({ access: "a", refresh: "r" });
    api.yo.mockResolvedValue({
      id: 1,
      nombre: "María López",
      email: "costurera@ejemplo.com",
      rol: "costurera",
      activo: true,
      debe_cambiar_contraseña: false,
    });
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByRole("button", { name: "Continuar como Administración" }));
    await fireEvent.press(screen.getByRole("button", { name: "Iniciar sesión" }));
    expect(
      await screen.findByText(
        "El perfil elegido no coincide con tu cuenta. Selecciona tu perfil e inténtalo de nuevo.",
      ),
    ).toBeTruthy();
    expect(replace).not.toHaveBeenCalledWith("/admin");
  });

  it("muestra y oculta la contraseña con el botón de ojo", async () => {
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByRole("button", { name: "Continuar como Administración" }));
    const campo = screen.getByLabelText("Contraseña");
    expect(campo.props.secureTextEntry).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "Mostrar contraseña" }));
    expect(screen.getByLabelText("Contraseña").props.secureTextEntry).toBe(false);
    await fireEvent.press(screen.getByRole("button", { name: "Ocultar contraseña" }));
    expect(screen.getByLabelText("Contraseña").props.secureTextEntry).toBe(true);
  });

  it("permite volver a elegir el perfil con «Cambiar»", async () => {
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByRole("button", { name: "Continuar como Administración" }));
    await fireEvent.press(screen.getByRole("button", { name: "Cambiar perfil" }));
    expect(screen.getByText("¿Cómo ingresas?")).toBeTruthy();
  });

  it("redirige a principal si ya hay sesión activa", async () => {
    leer.mockResolvedValue({
      acceso: "ya-tiene-token",
      refresco: "ya-tiene-refresco",
    });
    await render(<LoginScreen />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    expect(api.login).not.toHaveBeenCalled();
  });

  it("lleva al cliente a su portal y le ofrece recuperar la contraseña (07/12/2026)", async () => {
    api.login.mockResolvedValue({ access: "a", refresh: "r" });
    api.yo.mockResolvedValue({
      id: 40,
      nombre: "Ana Pérez",
      email: "ana@ejemplo.com",
      rol: "cliente",
      activo: true,
      debe_cambiar_contraseña: false,
    });
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByRole("radio", { name: "Cliente · Mis pedidos y saldo" }));
    await fireEvent.press(screen.getByRole("button", { name: "Continuar como Cliente" }));
    expect(screen.getByText("Portal del cliente")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "¿Olvidaste tu contraseña?" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/recuperar-contrasena", params: { perfil: "cliente" } });
    await fireEvent.press(screen.getByRole("button", { name: "Iniciar sesión" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/cliente"));
  });

  it("no deja entrar al portal con una cuenta del personal", async () => {
    api.login.mockResolvedValue({ access: "a", refresh: "r" });
    api.yo.mockResolvedValue({
      id: 3,
      nombre: "Rosa M.",
      email: "recepcion@ejemplo.com",
      rol: "recepcionista",
      activo: true,
      debe_cambiar_contraseña: false,
    });
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByRole("radio", { name: "Cliente · Mis pedidos y saldo" }));
    await fireEvent.press(screen.getByRole("button", { name: "Continuar como Cliente" }));
    await fireEvent.press(screen.getByRole("button", { name: "Iniciar sesión" }));
    expect(await screen.findByText(/El perfil elegido no coincide/)).toBeTruthy();
    expect(replace).not.toHaveBeenCalledWith("/cliente");
  });
});


describe("LoginScreen · Iniciar sesión con Google (cliente, 08/12/2026)", () => {
  const credencial = jest.mocked(credencialDeGoogle);
  const disponible = jest.mocked(googleDisponible);

  beforeEach(() => {
    jest.clearAllMocks();
    leer.mockResolvedValue({ acceso: null, refresco: null });
    disponible.mockReturnValue(true);
  });

  async function elegirPerfil(radio: string, boton: string) {
    await render(<LoginScreen />);
    await fireEvent.press(screen.getByRole("radio", { name: radio }));
    await fireEvent.press(screen.getByRole("button", { name: boton }));
  }

  it("el cliente entra con Google y va a su portal", async () => {
    credencial.mockResolvedValue("id-token-ficticio");
    api.loginConGoogle.mockResolvedValue({ access: "a", refresh: "r" });
    api.yo.mockResolvedValue({
      id: 9,
      nombre: "Ana Ficticia",
      email: "ana@correo.test",
      rol: "cliente",
      activo: true,
      debe_cambiar_contraseña: false,
    });
    await elegirPerfil("Cliente · Mis pedidos y saldo", "Continuar como Cliente");
    await fireEvent.press(screen.getByRole("button", { name: "Iniciar sesión con Google" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/cliente"));
    expect(api.loginConGoogle).toHaveBeenCalledWith("id-token-ficticio");
    expect(guardar).toHaveBeenCalledWith("a", "r");
  });

  it("una cuenta nueva con Google queda en revisión y no guarda sesión", async () => {
    credencial.mockResolvedValue("id-token-ficticio");
    api.loginConGoogle.mockResolvedValue({ estado: "PENDIENTE", detalle: "Recepción revisará tu cuenta." });
    await elegirPerfil("Cliente · Mis pedidos y saldo", "Continuar como Cliente");
    await fireEvent.press(screen.getByRole("button", { name: "Iniciar sesión con Google" }));
    expect(await screen.findByText(/Tu cuenta está en revisión/)).toBeTruthy();
    expect(guardar).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("si cancela el selector de Google no llama a la API", async () => {
    credencial.mockResolvedValue(null);
    await elegirPerfil("Cliente · Mis pedidos y saldo", "Continuar como Cliente");
    await fireEvent.press(screen.getByRole("button", { name: "Iniciar sesión con Google" }));
    await waitFor(() => expect(credencial).toHaveBeenCalled());
    expect(api.loginConGoogle).not.toHaveBeenCalled();
    expect(guardar).not.toHaveBeenCalled();
  });

  it("muestra el error de la API si el correo no tiene cuenta", async () => {
    credencial.mockResolvedValue("id-token-ficticio");
    api.loginConGoogle.mockRejectedValue({
      response: { data: { detalle: "Credenciales inválidas" } },
    });
    await elegirPerfil("Cliente · Mis pedidos y saldo", "Continuar como Cliente");
    await fireEvent.press(screen.getByRole("button", { name: "Iniciar sesión con Google" }));
    expect(await screen.findByText("Credenciales inválidas")).toBeTruthy();
  });

  it.each([
    ["Administración · Gestión del taller", "Continuar como Administración"],
    ["Recepción · Clientes, pedidos y entregas", "Continuar como Recepción"],
    ["Costura · Mis pedidos asignados", "Continuar como Costura"],
  ])("Google y «Crear cuenta» no aparecen para el personal (%s)", async (radio, boton) => {
    await elegirPerfil(radio, boton);
    expect(screen.queryByRole("button", { name: "Iniciar sesión con Google" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Crear cuenta" })).toBeNull();
  });

  it("el cliente puede ir a «Crear cuenta» (08/12/2026)", async () => {
    await elegirPerfil("Cliente · Mis pedidos y saldo", "Continuar como Cliente");
    await fireEvent.press(screen.getByRole("button", { name: "Crear cuenta" }));
    expect(jest.mocked(router.push)).toHaveBeenCalledWith("/crear-cuenta");
  });
});
