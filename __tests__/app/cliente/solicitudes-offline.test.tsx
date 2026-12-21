import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";

import { __resetMockFileSystem } from "../../../node_modules/expo-file-system/mocks/FileSystem";
import apiAuth from "../../../src/api/auth";
import * as portal from "../../../src/api/portal";
import SolicitudesCliente from "../../../app/cliente/solicitudes";

jest.mock("expo-router", () => {
  const React = jest.requireActual("react");
  return {
    router: { replace: jest.fn(), push: jest.fn(), back: jest.fn(), canGoBack: () => true },
    useLocalSearchParams: () => ({ codigo: "FC-0007", pago: "21" }),
    useFocusEffect: (callback: () => void | (() => void)) => React.useEffect(callback, [callback]),
  };
});

jest.mock("../../../src/api/portal", () => ({
  ...jest.requireActual("../../../src/api/portal"),
  obtenerPerfilCliente: jest.fn(),
  listarMisPedidosCliente: jest.fn(),
  obtenerMiPedido: jest.fn(),
  obtenerFotoMiPedido: jest.fn(),
  obtenerCotizacion: jest.fn(),
  responderCotizacion: jest.fn(),
  obtenerEstadoCuenta: jest.fn(),
  obtenerComprobante: jest.fn(),
  listarMisMedidas: jest.fn(),
  listarServiciosReferenciales: jest.fn(),
  listarMisSolicitudes: jest.fn(),
  crearSolicitud: jest.fn(),
  obtenerFotoMiSolicitud: jest.fn(),
  obtenerFotoDeSolicitud: jest.fn(),
  cancelarSolicitud: jest.fn(),
  completarSolicitud: jest.fn(),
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

const api = jest.mocked(portal);
const pagina = <T,>(results: T[]) => ({ count: results.length, next: null, previous: null, results });
const cliente = { id: 40, nombre: "Ana Pérez", email: "ana@ejemplo.com", rol: "cliente", activo: true, debe_cambiar_contraseña: false };
const sinRed = () => ({ request: {}, message: "Network Error" });
const solicitud = (id: number, estado: portal.Solicitud["estado"], descripcion: string): portal.Solicitud => ({
  id, tipo: "CITA", descripcion, fecha_preferida: null, estado, respuesta: "", revisada_en: null,
  creada_en: "2026-12-20T10:00:00Z", tiene_foto: false,
});

beforeEach(() => {
  jest.clearAllMocks();
  __resetMockFileSystem();
  jest.mocked(apiAuth.yo).mockResolvedValue(cliente);
  api.listarServiciosReferenciales.mockResolvedValue([]);
  api.listarMisSolicitudes.mockResolvedValue(pagina([]));
});

afterEach(() => {
  jest.useRealTimers();
});

/** Pulsa el botón de un diálogo de confirmación abierto con Alert.alert. */
const confirmarDialogo = async (boton: string) => {
  const botones = jest.mocked(Alert.alert).mock.calls.at(-1)?.[2] ?? [];
  const elegido = botones.find((b) => b.text === boton);
  await act(async () => { elegido?.onPress?.(); });
};

describe("Actividad Formativa #1 · mis solicitudes sin conexión", () => {
  beforeEach(() => { jest.spyOn(Alert, "alert").mockImplementation(() => undefined); });

  it("rechaza una descripción vacía con un mensaje claro y no llama a la API", async () => {
    await render(<SolicitudesCliente />);
    await fireEvent.press(await screen.findByRole("radio", { name: "Una cita" }));
    await fireEvent.press(screen.getByRole("button", { name: "Enviar solicitud" }));
    expect(await screen.findByText("Escribe qué necesitas antes de enviar la solicitud.")).toBeTruthy();
    expect(api.crearSolicitud).not.toHaveBeenCalled();
  });

  it("en modo avión avisa, guarda la solicitud en el teléfono y la envía al volver la red", async () => {
    jest.useFakeTimers();
    api.crearSolicitud.mockRejectedValueOnce(sinRed());
    await render(<SolicitudesCliente />);
    await fireEvent.press(await screen.findByRole("radio", { name: "Una cita" }));
    await fireEvent.changeText(screen.getByLabelText("Cuéntanos qué necesitas"), "Medir vestido");
    await fireEvent.press(screen.getByRole("button", { name: "Enviar solicitud" }));
    expect(await screen.findByText(/Sin conexión: guardamos tu solicitud/)).toBeTruthy();
    expect(screen.getByText(/Sin conexión a internet\. Puedes seguir viendo y guardando/)).toBeTruthy();
    expect(screen.getByText("Guardada en tu teléfono · aún sin enviar")).toBeTruthy();
    expect(screen.getByText("Medir vestido")).toBeTruthy();
    expect(screen.getByText(/1 cambio\(s\) guardado\(s\)/)).toBeTruthy();

    // Vuelve internet: el reintento automático envía lo guardado.
    api.crearSolicitud.mockResolvedValueOnce(solicitud(30, "PENDIENTE", "Medir vestido"));
    api.listarMisSolicitudes.mockResolvedValue(pagina([solicitud(30, "PENDIENTE", "Medir vestido")]));
    await act(async () => { jest.advanceTimersByTime(10000); });
    expect(await screen.findByText(/Conexión recuperada: se enviaron 1 cambio/)).toBeTruthy();
    expect(screen.queryByText("Guardada en tu teléfono · aún sin enviar")).toBeNull();
    expect(screen.queryByText(/Sin conexión a internet/)).toBeNull();
    expect(api.crearSolicitud).toHaveBeenCalledTimes(2);
  });

  it("abre sin conexión mostrando las solicitudes guardadas en el teléfono", async () => {
    api.listarMisSolicitudes.mockResolvedValue(pagina([solicitud(5, "APROBADA", "Basta de pantalón")]));
    const primera = await render(<SolicitudesCliente />);
    expect(await screen.findByText("Basta de pantalón")).toBeTruthy();
    await primera.unmount();

    api.listarMisSolicitudes.mockRejectedValue(sinRed());
    await render(<SolicitudesCliente />);
    expect(await screen.findByText("Basta de pantalón")).toBeTruthy();
    expect(await screen.findByText(/Sin conexión a internet/)).toBeTruthy();
  });

  it("conserva el borrador al cerrar y abrir la pantalla", async () => {
    const primera = await render(<SolicitudesCliente />);
    await fireEvent.press(await screen.findByRole("radio", { name: "Una cita" }));
    await fireEvent.changeText(screen.getByLabelText("Cuéntanos qué necesitas"), "Probar chaqueta");
    await primera.unmount();

    await render(<SolicitudesCliente />);
    await waitFor(() => expect(screen.getByLabelText("Cuéntanos qué necesitas")).toHaveProp("value", "Probar chaqueta"));
    expect(screen.getByRole("radio", { name: "Una cita" })).toHaveProp("accessibilityState", expect.objectContaining({ checked: true }));
  });

  it("cancela una solicitud pendiente solo después de confirmar", async () => {
    api.listarMisSolicitudes.mockResolvedValue(pagina([solicitud(7, "PENDIENTE", "Cita de prueba")]));
    api.cancelarSolicitud.mockResolvedValue(undefined);
    await render(<SolicitudesCliente />);
    await fireEvent.press(await screen.findByRole("button", { name: "Cancelar solicitud" }));
    expect(Alert.alert).toHaveBeenCalledWith("¿Cancelar esta solicitud?", expect.any(String), expect.any(Array));
    expect(api.cancelarSolicitud).not.toHaveBeenCalled();
    await confirmarDialogo("Sí, cancelar");
    await waitFor(() => expect(api.cancelarSolicitud).toHaveBeenCalledWith(7));
    await waitFor(() => expect(screen.queryByText("Cita de prueba")).toBeNull());
    expect(screen.getByText("Todavía no has enviado solicitudes.")).toBeTruthy();
  });

  it("cancelar sin conexión se guarda y se envía al volver la red", async () => {
    jest.useFakeTimers();
    api.listarMisSolicitudes.mockResolvedValue(pagina([solicitud(7, "PENDIENTE", "Cita de prueba")]));
    api.cancelarSolicitud.mockRejectedValueOnce(sinRed());
    await render(<SolicitudesCliente />);
    await fireEvent.press(await screen.findByRole("button", { name: "Cancelar solicitud" }));
    await confirmarDialogo("Sí, cancelar");
    await waitFor(() => expect(screen.queryByText("Cita de prueba")).toBeNull());
    expect(screen.getByText(/Sin conexión a internet/)).toBeTruthy();

    api.cancelarSolicitud.mockResolvedValueOnce(undefined);
    api.listarMisSolicitudes.mockResolvedValue(pagina([]));
    await act(async () => { jest.advanceTimersByTime(10000); });
    expect(await screen.findByText(/Conexión recuperada/)).toBeTruthy();
    expect(api.cancelarSolicitud).toHaveBeenCalledTimes(2);
  });

  it("muestra el mensaje de la API si ya no se puede cancelar", async () => {
    api.listarMisSolicitudes.mockResolvedValue(pagina([solicitud(7, "PENDIENTE", "Cita de prueba")]));
    api.cancelarSolicitud.mockRejectedValue({ response: { data: { detalle: "Solo puedes cancelar solicitudes que recepción aún no revisa." } } });
    await render(<SolicitudesCliente />);
    await fireEvent.press(await screen.findByRole("button", { name: "Cancelar solicitud" }));
    await confirmarDialogo("Sí, cancelar");
    expect(await screen.findByText("Solo puedes cancelar solicitudes que recepción aún no revisa.")).toBeTruthy();
    expect(screen.getByText("Cita de prueba")).toBeTruthy();
  });

  it("marca como completa una solicitud aprobada, con confirmación", async () => {
    api.listarMisSolicitudes.mockResolvedValue(pagina([solicitud(8, "APROBADA", "Ajuste de falda")]));
    api.completarSolicitud.mockResolvedValue(solicitud(8, "COMPLETADA", "Ajuste de falda"));
    await render(<SolicitudesCliente />);
    expect(screen.queryByRole("button", { name: "Cancelar solicitud" })).toBeNull();
    await fireEvent.press(await screen.findByRole("button", { name: "Marcar como completa" }));
    await confirmarDialogo("Sí, completa");
    await waitFor(() => expect(api.completarSolicitud).toHaveBeenCalledWith(8));
    expect(await screen.findByText("Completa")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Marcar como completa" })).toBeNull();
  });
});
