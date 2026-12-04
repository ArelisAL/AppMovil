import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";

import apiAuth from "../../src/api/auth";
import { cambiarEstado, guardarNotaInterna, listarFotos, obtenerFoto, obtenerPedido, subirFoto } from "../../src/api/pedidos";
import { elegirImagen } from "../../src/components/elegirImagen";
import { listarCategorias, listarMedidasPrenda, listarPrendas } from "../../src/api/catalogo";
import { registrarMedidas } from "../../src/api/clientes";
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
  cliente_genero: "Femenino",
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
  listarFotos: jest.fn(async () => []),
  obtenerFoto: jest.fn(),
  subirFoto: jest.fn(),
  quitarFoto: jest.fn(),
}));

jest.mock("../../src/components/elegirImagen", () => ({ elegirImagen: jest.fn() }));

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
    jest.mocked(listarFotos).mockResolvedValue([]);
  });

  it("muestra quién hizo cada cambio y el siguiente estado en el botón", async () => {
    await render(<DetallePedido />);
    expect(await screen.findByText(/Ana Costurera/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pasar a En proceso" })).toBeTruthy();
    expect(screen.getAllByText("Mujer").length).toBeGreaterThan(0);
    expect(screen.getByText("Clienta ficticia · Femenino")).toBeTruthy();
  });

  it("la costurera cambia la categoría a Hombre al tomar medidas", async () => {
    jest.mocked(listarCategorias).mockResolvedValue([
      { id: 1, codigo: "MUJER", nombre: "Mujer", tipos_medida: [] },
      { id: 2, codigo: "HOMBRE", nombre: "Hombre", tipos_medida: [] },
    ]);
    jest.mocked(listarPrendas).mockImplementation(async (categoria: string) =>
      categoria === "HOMBRE" ? [{ id: 20, codigo: "camisas", nombre: "Camisa", categoria: "HOMBRE" }] : [],
    );
    jest.mocked(listarMedidasPrenda).mockImplementation(async (id: number) =>
      id === 20 ? [{ codigo: "contorno_pecho", nombre: "Contorno de pecho", como_se_toma: "Alrededor del pecho.", opcional: false }] : [],
    );
    jest.mocked(registrarMedidas).mockResolvedValue({} as never);
    await render(<DetallePedido />);
    await fireEvent.press(await screen.findByRole("button", { name: "Hombre" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Camisa" }));
    await fireEvent.changeText(await screen.findByLabelText("Medida Contorno de pecho en centimetros"), "98,5");
    await fireEvent.press(screen.getByRole("button", { name: "Guardar medidas" }));
    await waitFor(() => expect(registrarMedidas).toHaveBeenCalledWith(3, "HOMBRE", 20, { contorno_pecho: 98.5 }));
    expect(await screen.findByText("Toma de medidas guardada.")).toBeTruthy();
  });

  it("la costurera escribe y guarda la nota interna", async () => {
    jest.mocked(guardarNotaInterna).mockResolvedValue({ ...pedido, nota_interna: "Falta el botón" });
    await render(<DetallePedido />);
    await fireEvent.changeText(await screen.findByLabelText("Nota interna"), "Falta el botón");
    await fireEvent.press(screen.getByRole("button", { name: "Guardar nota" }));
    await waitFor(() => expect(guardarNotaInterna).toHaveBeenCalledWith("FC-0007", "Falta el botón"));
    expect(await screen.findByText("Nota interna guardada.")).toBeTruthy();
  });

  it("en proceso: toma una foto con la cámara y la sube al pedido", async () => {
    jest.mocked(obtenerPedido).mockResolvedValue({ ...pedido, estado: "EN_PROCESO" });
    jest.mocked(elegirImagen).mockResolvedValue({ uri: "file:///foto.jpg", mimeType: "image/jpeg", nombre: "pedido-FC-0007.jpg" });
    jest.mocked(subirFoto).mockResolvedValue({ id: 3, estado_pedido: "EN_PROCESO", nota: "", subida_por: 5, subida_por_nombre: "Ana", creada_en: "2026-12-01T10:00:00Z" });
    await render(<DetallePedido />);
    expect(await screen.findByText("Fotos del trabajo")).toBeTruthy();
    jest.mocked(listarFotos).mockResolvedValue([{ id: 3, estado_pedido: "EN_PROCESO", nota: "", subida_por: 5, subida_por_nombre: "Ana", creada_en: "2026-12-01T10:00:00Z" }]);
    jest.mocked(obtenerFoto).mockResolvedValue("data:image/jpeg;base64,AAAA");
    await fireEvent.press(screen.getByRole("button", { name: "Tomar foto con la cámara" }));
    await waitFor(() => expect(subirFoto).toHaveBeenCalledWith("FC-0007", expect.objectContaining({ uri: "file:///foto.jpg" })));
    expect(elegirImagen).toHaveBeenCalledWith("camara", "pedido-FC-0007");
    expect(await screen.findByLabelText("Foto del trabajo tomada por Ana")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Quitar foto" })).toBeTruthy();
  });

  it("al pasar a Terminado sin fotos ofrece tomar una o terminar sin foto", async () => {
    jest.mocked(obtenerPedido).mockResolvedValue({ ...pedido, estado: "EN_PROCESO" });
    const alerta = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    await render(<DetallePedido />);
    await fireEvent.press(await screen.findByRole("button", { name: "Pasar a Terminado" }));
    expect(alerta).toHaveBeenCalledWith(
      "Pasar a «Terminado»",
      expect.stringContaining("Aún no agregaste fotos"),
      expect.arrayContaining([expect.objectContaining({ text: "Tomar foto" }), expect.objectContaining({ text: "Terminar sin foto" })]),
    );
    const botones = alerta.mock.calls[0][2] as { text: string; onPress?: () => void }[];
    jest.mocked(cambiarEstado).mockResolvedValue({ id: 2, estado_anterior: "EN_PROCESO", estado_nuevo: "TERMINADO", fecha_hora: "2026-12-01T11:00:00Z", usuario_nombre: "Ana" });
    botones.find((b) => b.text === "Terminar sin foto")?.onPress?.();
    await waitFor(() => expect(cambiarEstado).toHaveBeenCalledWith("FC-0007"));
    alerta.mockRestore();
  });

  it("pendiente: aún no ofrece fotos del trabajo", async () => {
    await render(<DetallePedido />);
    await screen.findByText(/Ana Costurera/);
    expect(screen.queryByText("Fotos del trabajo")).toBeNull();
  });
});
