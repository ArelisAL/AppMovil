import { api } from "./client";
import apiAuth, { leerEnlaceRecuperacion } from "./auth";
import { restablecerContrasenaUsuario } from "./admin";

jest.mock("./client", () => ({
  api: { get: jest.fn(), post: jest.fn() },
}));

const post = jest.mocked(api.post);

describe("Recuperación y restablecimiento de contraseña", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    post.mockResolvedValue({ data: { detalle: "ok" } });
  });

  it("pide el enlace por correo y usa el uid y token para restablecer", async () => {
    await apiAuth.solicitarRecuperacion("admin@example.com");
    expect(post).toHaveBeenLastCalledWith("/auth/recuperar-contrasena/", {
      email: "admin@example.com",
    });
    await apiAuth.restablecerConEnlace("MQ", "abc-123", "Hilo_Nuevo_2026");
    expect(post).toHaveBeenLastCalledWith("/auth/restablecer-contrasena/", {
      uid: "MQ",
      token: "abc-123",
      nueva_contrasena: "Hilo_Nuevo_2026",
    });
  });

  it("la administradora asigna una contraseña temporal a otra cuenta", async () => {
    await restablecerContrasenaUsuario(7, "Temporal_2026x");
    expect(post).toHaveBeenLastCalledWith("/usuarios/7/restablecer-contrasena/", {
      password_temporal: "Temporal_2026x",
    });
  });

  it("lee uid y token del enlace pegado y rechaza un enlace incompleto", () => {
    expect(
      leerEnlaceRecuperacion(
        "Abre: https://fran-costuras-adminweb.vercel.app/restablecer-contrasena?uid=MQ&token=cz1-abc123 ",
      ),
    ).toEqual({ uid: "MQ", token: "cz1-abc123" });
    expect(leerEnlaceRecuperacion("https://ejemplo.com/?uid=MQ")).toBeNull();
    expect(leerEnlaceRecuperacion("")).toBeNull();
  });
});
