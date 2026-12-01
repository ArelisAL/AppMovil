import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import apiAuth from "../../../src/api/auth";
import { crearServicio, crearUsuario, editarServicio, listarServicios, listarUsuarios } from "../../../src/api/admin";
import UsuariosAdmin from "../../../app/admin/usuarios";
import ServiciosAdmin from "../../../app/admin/servicios";

jest.mock("expo-router", () => {
  const React = jest.requireActual("react");
  return {
    router: { replace: jest.fn(), push: jest.fn(), back: jest.fn(), canGoBack: () => true },
    useFocusEffect: (callback: () => void | (() => void)) => React.useEffect(callback, [callback]),
  };
});

jest.mock("../../../src/api/admin", () => ({
  listarUsuarios: jest.fn(),
  crearUsuario: jest.fn(),
  editarUsuario: jest.fn(),
  desactivarUsuario: jest.fn(),
  listarServicios: jest.fn(),
  crearServicio: jest.fn(),
  editarServicio: jest.fn(),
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

const pagina = <T,>(results: T[]) => ({ count: results.length, next: null, previous: null, results });
const admin = { id: 9, nombre: "Francisca R.", email: "a@ejemplo.com", rol: "administradora" as const, activo: true, debe_cambiar_contraseña: false };

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(apiAuth.yo).mockResolvedValue(admin);
});

describe("Administradora: usuarios y servicios en la app", () => {
  it("crea una cuenta de recepción con contraseña temporal", async () => {
    jest.mocked(listarUsuarios).mockResolvedValue(pagina([admin]));
    jest.mocked(crearUsuario).mockResolvedValue({ ...admin, id: 10, nombre: "Rosa M.", rol: "recepcionista", debe_cambiar_contraseña: true });
    await render(<UsuariosAdmin />);
    await fireEvent.press(await screen.findByRole("button", { name: "Nueva cuenta" }));
    await fireEvent.changeText(screen.getByLabelText("Nombre de la cuenta"), "Rosa M.");
    await fireEvent.changeText(screen.getByLabelText("Correo de la cuenta"), "rosa@ejemplo.com");
    await fireEvent.press(screen.getByRole("radio", { name: "Rol Recepcionista" }));
    await fireEvent.changeText(screen.getByLabelText("Contraseña temporal"), "Temporal12345");
    await fireEvent.press(screen.getByRole("button", { name: "Guardar cuenta" }));
    await waitFor(() => expect(crearUsuario).toHaveBeenCalledWith({ nombre: "Rosa M.", email: "rosa@ejemplo.com", rol: "recepcionista", password: "Temporal12345" }));
    // Su propia cuenta no se puede desactivar.
    expect(screen.queryByRole("button", { name: "Desactivar Francisca R." })).toBeNull();
  });

  it("crea un servicio sin tarifa y desactiva otro", async () => {
    const basta = { id: 1, codigo: "ARR-001", nombre: "Basta de pantalón", categoria: "Arreglos", descripcion: "", unidad: "prenda", tarifa_base: "3.00", requiere_valoracion: false, configuracion_pendiente: false, activo: true };
    jest.mocked(listarServicios).mockResolvedValue(pagina([basta]));
    jest.mocked(crearServicio).mockResolvedValue({ ...basta, id: 2 });
    jest.mocked(editarServicio).mockResolvedValue({ ...basta, activo: false });
    await render(<ServiciosAdmin />);
    await fireEvent.press(await screen.findByRole("button", { name: "Nuevo servicio" }));
    await fireEvent.changeText(screen.getByLabelText("Código del servicio"), "ARR-200");
    await fireEvent.changeText(screen.getByLabelText("Nombre del servicio"), "Cierre nuevo");
    await fireEvent.press(screen.getByRole("button", { name: "Guardar servicio" }));
    await waitFor(() => expect(crearServicio).toHaveBeenCalledWith(expect.objectContaining({ codigo: "ARR-200", nombre: "Cierre nuevo", tarifa_base: null, activo: true })));
    await fireEvent.press(screen.getByRole("button", { name: "Desactivar Basta de pantalón" }));
    await waitFor(() => expect(editarServicio).toHaveBeenCalledWith(1, { activo: false }));
  });
});
