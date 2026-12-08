import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";
import { router } from "expo-router";

import apiAuth from "../../../src/api/auth";
import * as mostrador from "../../../src/api/mostrador";
import { listarConsumos, listarHistorial } from "../../../src/api/pedidos";
import InicioRecepcion from "../../../app/recepcion/index";
import ClientesRecepcion from "../../../app/recepcion/clientes";
import NuevoPedido from "../../../app/recepcion/pedido-nuevo";
import DetallePedidoMostrador from "../../../app/recepcion/pedido/[codigo]";
import EntregasRecepcion from "../../../app/recepcion/entregas";

jest.mock("expo-router", () => {
  const React = jest.requireActual("react");
  return {
    router: { replace: jest.fn(), push: jest.fn(), back: jest.fn(), canGoBack: () => true },
    useLocalSearchParams: () => ({ codigo: "FC-0007" }),
    useFocusEffect: (callback: () => void | (() => void)) => React.useEffect(callback, [callback]),
  };
});

jest.mock("../../../src/api/mostrador", () => ({
  ...jest.requireActual("../../../src/api/mostrador"),
  listarPedidos: jest.fn(),
  listarClientes: jest.fn(),
  crearCliente: jest.fn(),
  listarPrendas: jest.fn(),
  crearPedido: jest.fn(),
  obtenerPedido: jest.fn(),
  avanzarEstado: jest.fn(),
  listarAbonos: jest.fn(),
  registrarAbono: jest.fn(),
  anularAbono: jest.fn(),
  listarServiciosPedido: jest.fn(),
  listarServiciosCotizables: jest.fn(),
  cerrarTotal: jest.fn(),
  listarOpcionesTela: jest.fn(),
  registrarConsumos: jest.fn(),
  listarCosturerasDisponibles: jest.fn(),
}));

jest.mock("../../../src/api/pedidos", () => ({
  ...jest.requireActual("../../../src/api/pedidos"),
  listarHistorial: jest.fn(),
  listarConsumos: jest.fn(),
  listarFotos: jest.fn(async () => []),
  guardarNotaInterna: jest.fn(),
}));

jest.mock("../../../src/api/portal", () => ({
  ...jest.requireActual("../../../src/api/portal"),
  listarSolicitudesCuenta: jest.fn(async () => ({ count: 0, next: null, previous: null, results: [], pendientes: 2 })),
}));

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

const api = jest.mocked(mostrador);
const pagina = <T,>(results: T[], count = results.length) => ({ count, next: null, previous: null, results });
const recepcionista = { id: 3, nombre: "Rosa M.", email: "r@ejemplo.com", rol: "recepcionista", activo: true, debe_cambiar_contraseña: false };
const administradora = { ...recepcionista, id: 9, nombre: "Francisca R.", rol: "administradora" };

const pedido: mostrador.PedidoMostrador = {
  id: 7, codigo: "FC-0007", cliente: 4, prenda: 12, cliente_nombre: "Ana Pérez", cliente_genero: "Femenino",
  prenda_nombre: "Vestido de fiesta", categoria_codigo: "MUJER", categoria_nombre: "Mujer", fecha_entrega: "2026-12-20",
  estado: "TERMINADO", descripcion: "Ajustar cintura", nota_interna: "", medidas_ultima_toma: null,
  costurera: 5, costurera_nombre: "Lucía", total: "40.00", total_cerrado_en: "2026-12-01T10:00:00Z",
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(apiAuth.yo).mockResolvedValue(recepcionista);
  jest.mocked(listarHistorial).mockResolvedValue([]);
  jest.mocked(listarConsumos).mockResolvedValue([]);
  api.listarServiciosPedido.mockResolvedValue([]);
  api.listarServiciosCotizables.mockResolvedValue([]);
  api.listarCosturerasDisponibles.mockResolvedValue([]);
  api.listarAbonos.mockResolvedValue({ ...pagina([]), saldo: "15.00" });
});

describe("Recepción en la app", () => {
  it("muestra el resumen de pedidos en el inicio", async () => {
    api.listarPedidos.mockImplementation(async (_q, _p, estado) =>
      estado === "TERMINADO" ? pagina([pedido], 1) : estado ? pagina([], estado === "PENDIENTE" ? 4 : 2) : pagina([pedido]),
    );
    await render(<InicioRecepcion />);
    expect(await screen.findByText("Hola, Rosa M.")).toBeTruthy();
    expect(screen.getByText("Por entregar")).toBeTruthy();
    expect(screen.getByText("4")).toBeTruthy();
    expect(screen.getByLabelText("Pedido FC-0007")).toBeTruthy();
    expect(screen.getByLabelText("Abrir Cuentas nuevas")).toBeTruthy();
    expect(screen.getByLabelText("2 por revisar")).toBeTruthy();
  });

  it("envía a la costurera a su espacio", async () => {
    jest.mocked(apiAuth.yo).mockResolvedValue({ ...recepcionista, rol: "costurera" });
    await render(<InicioRecepcion />);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
    expect(api.listarPedidos).not.toHaveBeenCalled();
  });

  it("registra un cliente con género y muestra el error de la API", async () => {
    api.listarClientes.mockResolvedValue(pagina([]));
    api.crearCliente.mockRejectedValueOnce({ response: { data: { detalle: "Ya existe un cliente con ese teléfono." } } });
    api.crearCliente.mockResolvedValueOnce({ id: 1, nombre: "Ana Pérez", telefono: "0991", correo: "", genero: "FEMENINO", genero_nombre: "Femenino" });
    await render(<ClientesRecepcion />);
    await fireEvent.press(await screen.findByRole("button", { name: "Registrar cliente" }));
    await fireEvent.changeText(screen.getByLabelText("Nombre del cliente"), " Ana Pérez ");
    await fireEvent.changeText(screen.getByLabelText("Teléfono"), "0991");
    await fireEvent.press(screen.getByRole("radio", { name: "Género Femenino" }));
    await fireEvent.press(screen.getByRole("button", { name: "Guardar cliente" }));
    expect(await screen.findByText("Ya existe un cliente con ese teléfono.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Guardar cliente" }));
    await waitFor(() => expect(api.crearCliente).toHaveBeenLastCalledWith({ nombre: "Ana Pérez", telefono: "0991", correo: "", genero: "FEMENINO" }));
    expect(await screen.findByText("Cliente Ana Pérez registrado.")).toBeTruthy();
  });

  it("registra un pedido y abre su detalle", async () => {
    api.listarPrendas.mockResolvedValue([{ id: 12, codigo: "vestidos", nombre: "Vestido de fiesta", categoria: "MUJER" }]);
    api.listarClientes.mockResolvedValue(pagina([{ id: 4, nombre: "Ana Pérez", telefono: "0991", correo: "" }]));
    api.crearPedido.mockResolvedValue({ ...pedido, estado: "PENDIENTE" });
    await render(<NuevoPedido />);
    await fireEvent.press(await screen.findByRole("radio", { name: "Ana Pérez" }));
    await fireEvent.press(screen.getByRole("radio", { name: "Vestido de fiesta" }));
    await fireEvent.changeText(screen.getByLabelText("Fecha de entrega"), "2026-12-20");
    await fireEvent.press(screen.getByRole("button", { name: "Registrar pedido" }));
    await waitFor(() => expect(api.crearPedido).toHaveBeenCalledWith({ cliente: 4, prenda: 12, fecha_entrega: "2026-12-20", descripcion: "" }));
    expect(router.replace).toHaveBeenCalledWith({ pathname: "/recepcion/pedido/[codigo]", params: { codigo: "FC-0007" } });
  });

  it("registra un abono desde el detalle del pedido", async () => {
    api.obtenerPedido.mockResolvedValue(pedido);
    api.registrarAbono.mockResolvedValue(undefined);
    await render(<DetallePedidoMostrador />);
    expect(await screen.findByText("Vestido de fiesta")).toBeTruthy();
    expect(screen.getByText("Este pedido tiene saldo pendiente de $ 15.00. Registra el abono antes de entregarlo.")).toBeTruthy();
    // La recepcionista no anula abonos: eso es solo de la administradora.
    expect(screen.queryByText("Anular")).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("Monto del abono"), "15,00");
    await fireEvent.press(screen.getByRole("button", { name: "Registrar abono" }));
    await waitFor(() => expect(api.registrarAbono).toHaveBeenCalledWith("FC-0007", "15.00"));
    expect(await screen.findByText("Abono registrado.")).toBeTruthy();
  });

  it("la administradora puede anular un abono", async () => {
    jest.mocked(apiAuth.yo).mockResolvedValue(administradora);
    api.obtenerPedido.mockResolvedValue(pedido);
    api.listarAbonos.mockResolvedValue({ ...pagina([{ id: 31, monto: "25.00", fecha: "2026-12-01", registrado_por_nombre: "Rosa M.", anulado: false }]), saldo: "15.00" });
    api.anularAbono.mockResolvedValue(undefined);
    const alerta = jest.spyOn(Alert, "alert").mockImplementation((_t, _m, botones) => botones?.[1]?.onPress?.());
    await render(<DetallePedidoMostrador />);
    await fireEvent.press(await screen.findByRole("button", { name: "Anular abono de $ 25.00" }));
    await waitFor(() => expect(api.anularAbono).toHaveBeenCalledWith(31));
    alerta.mockRestore();
  });

  it("no deja entregar con saldo y entrega cuando está pagado", async () => {
    api.listarPedidos.mockResolvedValue(pagina([pedido]));
    api.avanzarEstado.mockResolvedValue(undefined);
    await render(<EntregasRecepcion />);
    await fireEvent.press(await screen.findByRole("button", { name: "Entregar FC-0007" }));
    expect(await screen.findByText("Tiene saldo pendiente de $ 15.00. Registra el abono antes de entregarlo.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Confirmar entrega" })).toBeDisabled();

    api.listarAbonos.mockResolvedValue({ ...pagina([]), saldo: "0.00" });
    const alerta = jest.spyOn(Alert, "alert").mockImplementation((_t, _m, botones) => botones?.[1]?.onPress?.());
    await fireEvent.press(screen.getByRole("button", { name: "Entregar FC-0007" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Confirmar entrega" })).toBeEnabled());
    await fireEvent.press(screen.getByRole("button", { name: "Confirmar entrega" }));
    await waitFor(() => expect(api.avanzarEstado).toHaveBeenCalledWith("FC-0007"));
    expect(await screen.findByText("FC-0007 se entregó.")).toBeTruthy();
    alerta.mockRestore();
  });
});
