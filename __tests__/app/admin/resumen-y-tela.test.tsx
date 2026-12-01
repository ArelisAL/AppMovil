import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";

import apiAuth from "../../../src/api/auth";
import {
  guardarColoresTela,
  listarPedidosTaller,
  listarServicios,
  listarTelasStockBajo,
  listarUsuarios,
  obtenerImagenTela,
  obtenerTela,
  subirImagenTela,
} from "../../../src/api/admin";
import { elegirImagen } from "../../../src/components/elegirImagen";
import ResumenAdmin from "../../../app/admin/index";
import FichaTela from "../../../app/admin/tela/[id]";

jest.mock("expo-router", () => {
  const React = jest.requireActual("react");
  return {
    router: { replace: jest.fn(), push: jest.fn(), back: jest.fn(), canGoBack: () => true },
    useLocalSearchParams: () => ({ id: "2" }),
    useFocusEffect: (callback: () => void | (() => void)) => React.useEffect(callback, [callback]),
  };
});

jest.mock("../../../src/api/admin", () => ({
  listarPedidosTaller: jest.fn(),
  listarUsuarios: jest.fn(),
  listarTelasStockBajo: jest.fn(),
  listarServicios: jest.fn(),
  obtenerTela: jest.fn(),
  obtenerImagenTela: jest.fn(),
  subirImagenTela: jest.fn(),
  quitarImagenTela: jest.fn(),
  guardarColoresTela: jest.fn(),
}));

// La cámara y la galería no existen en Jest: se simula la foto elegida.
jest.mock("../../../src/components/elegirImagen", () => ({ elegirImagen: jest.fn() }));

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

const pagina = <T,>(results: T[], count = results.length) => ({ count, next: null, previous: null, results });
const admin = { id: 9, nombre: "Francisca R.", email: "a@ejemplo.com", rol: "administradora" as const, activo: true, debe_cambiar_contraseña: false };
const lino = {
  id: 2, nombre: "Lino", color: "beige", metros_disponibles: "3.00", precio_metro: "8.20",
  proveedor: "Telas del Pacífico", stock_minimo: "5.00", stock_bajo: true,
  colores_disponibles: ["Beige"], tiene_imagen: false, imagen_actualizada_en: null,
};

describe("Administradora: resumen y ficha de tela", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(apiAuth.yo).mockResolvedValue(admin);
  });

  it("el resumen muestra las mismas cifras y accesos que AdminWeb", async () => {
    jest.mocked(listarPedidosTaller).mockResolvedValue(pagina([], 4));
    jest.mocked(listarUsuarios).mockResolvedValue(pagina([], 3));
    jest.mocked(listarTelasStockBajo).mockResolvedValue(pagina([lino]));
    jest.mocked(listarServicios).mockResolvedValue(pagina([], 6));
    await render(<ResumenAdmin />);
    expect(await screen.findByText("6")).toBeTruthy();
    expect(screen.getByText("Lino · beige")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Abrir Equipo" }));
    expect(router.push).toHaveBeenCalledWith("/admin/usuarios");
  });

  it("toma una foto con la cámara y la sube a la tela", async () => {
    jest.mocked(obtenerTela).mockResolvedValue(lino);
    jest.mocked(elegirImagen).mockResolvedValue({ uri: "file:///foto.jpg", mimeType: "image/jpeg", nombre: "foto.jpg" });
    jest.mocked(subirImagenTela).mockResolvedValue({ ...lino, tiene_imagen: true, imagen_actualizada_en: "2026-12-01T10:00:00Z" });
    jest.mocked(obtenerImagenTela).mockResolvedValue("data:image/jpeg;base64,AAAA");
    await render(<FichaTela />);
    await fireEvent.press(await screen.findByRole("button", { name: "Tomar foto" }));
    await waitFor(() => expect(elegirImagen).toHaveBeenCalledWith("camara"));
    expect(subirImagenTela).toHaveBeenCalledWith(2, { uri: "file:///foto.jpg", mimeType: "image/jpeg", nombre: "foto.jpg" });
    expect(await screen.findByText("Imagen guardada.")).toBeTruthy();
    expect(screen.getByLabelText("Foto de la tela Lino")).toBeTruthy();
  });

  it("muestra el aviso si se niega el permiso de cámara", async () => {
    jest.mocked(obtenerTela).mockResolvedValue(lino);
    jest.mocked(elegirImagen).mockRejectedValue(new Error("Permite el uso de la cámara en los ajustes del celular para tomar la foto."));
    await render(<FichaTela />);
    await fireEvent.press(await screen.findByRole("button", { name: "Tomar foto" }));
    expect(await screen.findByText(/Permite el uso de la cámara/)).toBeTruthy();
    expect(subirImagenTela).not.toHaveBeenCalled();
  });

  it("agrega un color y guarda la lista", async () => {
    jest.mocked(obtenerTela).mockResolvedValue(lino);
    jest.mocked(guardarColoresTela).mockResolvedValue({ ...lino, colores_disponibles: ["Beige", "Azul marino"] });
    await render(<FichaTela />);
    await fireEvent.changeText(await screen.findByLabelText("Nuevo color"), "Azul marino");
    await fireEvent.press(screen.getByRole("button", { name: "Añadir color" }));
    await fireEvent.press(screen.getByRole("button", { name: "Guardar colores" }));
    await waitFor(() => expect(guardarColoresTela).toHaveBeenCalledWith(2, ["Beige", "Azul marino"]));
    expect(await screen.findByText("Colores guardados.")).toBeTruthy();
  });
});
