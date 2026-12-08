import { api } from "./client";
import apiAuth from "./auth";
import { restablecerContrasenaUsuario } from "./admin";

jest.mock("./client", () => ({
  api: { get: jest.fn(), post: jest.fn() },
}));

const post = jest.mocked(api.post);

describe("Recuperación de contraseña", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    post.mockResolvedValue({ data: { detalle: "ok" } });
  });

  it("pide el enlace por correo (la contraseña nueva se crea desde el enlace)", async () => {
    await apiAuth.solicitarRecuperacion("admin@example.com");
    expect(post).toHaveBeenLastCalledWith("/auth/recuperar-contrasena/", {
      email: "admin@example.com",
    });
  });

  it("desde el perfil Cliente pide el enlace solo para cuentas de cliente (portal: true)", async () => {
    await apiAuth.solicitarRecuperacion("cliente@example.com", true);
    expect(post).toHaveBeenLastCalledWith("/auth/recuperar-contrasena/", {
      email: "cliente@example.com",
      portal: true,
    });
  });

  it("la administradora asigna una contraseña temporal a otra cuenta", async () => {
    await restablecerContrasenaUsuario(7, "Temporal_2026x");
    expect(post).toHaveBeenLastCalledWith("/usuarios/7/restablecer-contrasena/", {
      password_temporal: "Temporal_2026x",
    });
  });
});
