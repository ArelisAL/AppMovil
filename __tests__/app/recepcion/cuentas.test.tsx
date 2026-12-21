import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import apiAuth from "../../../src/api/auth";
import * as portal from "../../../src/api/portal";
import CuentasNuevas from "../../../app/recepcion/cuentas";

jest.mock("expo-router", () => {
  const React = jest.requireActual("react");
  return {
    router: { replace: jest.fn(), push: jest.fn(), back: jest.fn(), canGoBack: () => true },
    useFocusEffect: (callback: () => void | (() => void)) => React.useEffect(callback, [callback]),
  };
});

jest.mock("../../../src/api/portal", () => ({
  ...jest.requireActual("../../../src/api/portal"),
  listarSolicitudesCuenta: jest.fn(),
  aprobarSolicitudCuenta: jest.fn(),
  rechazarSolicitudCuenta: jest.fn(),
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
const recepcionista = { id: 3, nombre: "Rosa M.", email: "r@ejemplo.com", rol: "recepcionista", activo: true, debe_cambiar_contraseña: false };
const solicitud: portal.SolicitudCuenta = {
  id: 11, nombre: "Lucía Torres", correo: "lucia@correo.test", metodo: "CORREO", estado: "PENDIENTE",
  creada_en: "2026-12-08T15:00:00Z", revisada_por_nombre: null, revisada_en: null, motivo: "",
  ficha_existente: { id: 4, nombre: "Lucía Torres" },
} as portal.SolicitudCuenta;

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(apiAuth.yo).mockResolvedValue(recepcionista);
  api.listarSolicitudesCuenta.mockResolvedValue({ count: 1, next: null, previous: null, results: [solicitud], pendientes: 1 });
});

describe("Cuentas nuevas en la app de recepción", () => {
  it("lista las cuentas pendientes y aprueba una", async () => {
    api.aprobarSolicitudCuenta.mockResolvedValue({ ...solicitud, estado: "APROBADA", revisada_por_nombre: "Rosa M." });
    await render(<CuentasNuevas />);
    expect(await screen.findByText("Lucía Torres")).toBeTruthy();
    expect(screen.getByText("Tienes 1 cuenta esperando tu aprobación.")).toBeTruthy();
    expect(screen.getByText(/Ficha del taller con este correo/)).toBeTruthy();
    expect(api.listarSolicitudesCuenta).toHaveBeenCalledWith("PENDIENTE");
    await fireEvent.press(screen.getByLabelText("Aprobar cuenta de Lucía Torres"));
    await waitFor(() => expect(api.aprobarSolicitudCuenta).toHaveBeenCalledWith(11));
    expect(await screen.findByText(/Aprobaste la cuenta de Lucía Torres/)).toBeTruthy();
  });

  it("rechaza una cuenta con motivo", async () => {
    api.rechazarSolicitudCuenta.mockResolvedValue({ ...solicitud, estado: "RECHAZADA", motivo: "No es clienta" });
    await render(<CuentasNuevas />);
    await screen.findByText("Lucía Torres");
    await fireEvent.changeText(screen.getByLabelText("Motivo para rechazar a Lucía Torres"), "No es clienta");
    await fireEvent.press(screen.getByLabelText("Rechazar cuenta de Lucía Torres"));
    await waitFor(() => expect(api.rechazarSolicitudCuenta).toHaveBeenCalledWith(11, "No es clienta"));
    expect(await screen.findByText(/Rechazaste la cuenta de Lucía Torres/)).toBeTruthy();
  });
});
