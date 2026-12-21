import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";
import { router } from "expo-router";

import { __resetMockFileSystem } from "../../../node_modules/expo-file-system/mocks/FileSystem";
import apiAuth from "../../../src/api/auth";
import * as portal from "../../../src/api/portal";
import { elegirImagen } from "../../../src/components/elegirImagen";
import MisPedidosCliente from "../../../app/cliente/index";
import PedidoCliente from "../../../app/cliente/pedido/[codigo]";
import MedidasCliente from "../../../app/cliente/medidas";
import ServiciosCliente from "../../../app/cliente/servicios";
import SolicitudesCliente from "../../../app/cliente/solicitudes";
import ComprobanteCliente from "../../../app/cliente/comprobante";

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

const api = jest.mocked(portal);
const pagina = <T,>(results: T[]) => ({ count: results.length, next: null, previous: null, results });
const cliente = { id: 40, nombre: "Ana Pérez", email: "ana@ejemplo.com", rol: "cliente", activo: true, debe_cambiar_contraseña: false };

const pedido: portal.PedidoPortal = {
  codigo: "FC-0007", prenda: "Vestido de fiesta", descripcion: "Ajustar cintura", estado: "TERMINADO",
  estado_display: "Terminado", fecha_entrega: "2026-12-20", creado_en: "2026-12-01T10:00:00Z", entregado_en: null,
};

const cotizacion: portal.Cotizacion = {
  codigo: "FC-0007",
  lineas: [{ servicio: "Vestido", detalle: "Con forro", cantidad: 1, precio_unitario: "40.00", subtotal: "40.00" }],
  total: "40.00", cerrada: true, puede_responder: true, respuesta: null, nota: "Precio sin IVA.",
};

const cuenta: portal.EstadoCuenta = {
  codigo: "FC-0007", total_cerrado: true, total: "40.00", pagado: "15.00", saldo: "25.00", anticipo_definido: false,
  abonos: [{ id: 21, monto: "15.00", fecha: "2026-12-02T10:00:00Z" }],
};

beforeEach(() => {
  jest.clearAllMocks();
  __resetMockFileSystem();
  jest.mocked(apiAuth.yo).mockResolvedValue(cliente);
  api.obtenerPerfilCliente.mockResolvedValue({ nombre: "Ana Pérez", correo: "ana@ejemplo.com", telefono: null });
  api.listarMisPedidosCliente.mockResolvedValue(pagina([pedido]));
  api.obtenerMiPedido.mockResolvedValue({
    ...pedido,
    historial: [{ estado_anterior: "EN_PROCESO", estado_nuevo: "TERMINADO", fecha_hora: "2026-12-05T10:00:00Z" }],
    fotos: [{ id: 3, estado_pedido: "TERMINADO", creada_en: "2026-12-05T10:00:00Z" }],
  });
  api.obtenerFotoMiPedido.mockResolvedValue({ imagen: "data:image/jpeg;base64,AAA", tipo: "image/jpeg" });
  api.obtenerCotizacion.mockResolvedValue(cotizacion);
  api.obtenerEstadoCuenta.mockResolvedValue(cuenta);
  api.listarServiciosReferenciales.mockResolvedValue([]);
});

describe("Portal del cliente en la app (07/12/2026)", () => {
  it("lista mis pedidos con estado y fecha prometida y abre el detalle", async () => {
    await render(<MisPedidosCliente />);
    expect(await screen.findByText("Vestido de fiesta")).toBeTruthy();
    expect(screen.getByText("Hola, Ana Pérez")).toBeTruthy();
    expect(screen.getByText("Listo para retirar")).toBeTruthy();
    expect(screen.getByText("Fecha prometida: 20 dic 2026")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Ver pedido FC-0007" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/cliente/pedido/[codigo]", params: { codigo: "FC-0007" } });
  });

  it("lleva a otro perfil a su propio espacio", async () => {
    jest.mocked(apiAuth.yo).mockResolvedValue({ ...cliente, rol: "costurera" });
    await render(<MisPedidosCliente />);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
    expect(api.listarMisPedidosCliente).not.toHaveBeenCalled();
  });

  it("muestra estado, historial, fotos, cotización y saldo del pedido", async () => {
    await render(<PedidoCliente />);
    expect(await screen.findByText("PEDIDO FC-0007")).toBeTruthy();
    expect(screen.getByText("Listo para retirar · 05 dic 2026")).toBeTruthy();
    expect(await screen.findByLabelText("Foto de tu prenda, pedido FC-0007")).toBeTruthy();
    expect(screen.getByText("1 × Vestido")).toBeTruthy();
    expect(screen.getByText("Pendiente")).toBeTruthy();
    expect(screen.getByText("$ 25.00")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Ver comprobante del abono 1" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/cliente/comprobante", params: { codigo: "FC-0007", pago: "21" } });
  });

  it("acepta la cotización tras confirmar, con el comentario", async () => {
    const alerta = jest.spyOn(Alert, "alert").mockImplementation((_t, _m, botones) => botones?.[1]?.onPress?.());
    api.responderCotizacion.mockResolvedValue({
      ...cotizacion, puede_responder: false,
      respuesta: { decision: "ACEPTADA", comentario: "Gracias", total_respondido: "40.00", respondida_en: "2026-12-06T10:00:00Z" },
    });
    await render(<PedidoCliente />);
    await fireEvent.changeText(await screen.findByLabelText("Comentario para el taller"), "Gracias");
    await fireEvent.press(screen.getByRole("button", { name: "Aceptar cotización" }));
    await waitFor(() => expect(api.responderCotizacion).toHaveBeenCalledWith("FC-0007", "ACEPTADA", "Gracias"));
    expect(await screen.findByText(/Aceptaste esta cotización el 06 dic 2026/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Aceptar cotización" })).toBeNull();
    alerta.mockRestore();
  });

  it("no deja responder mientras el total no esté cerrado", async () => {
    api.obtenerCotizacion.mockResolvedValue({ ...cotizacion, cerrada: false, puede_responder: false });
    await render(<PedidoCliente />);
    expect(await screen.findByText("Total provisional")).toBeTruthy();
    expect(screen.getByText(/cuando recepción cierre el total/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Aceptar cotización" })).toBeNull();
  });

  it("muestra el comprobante de un abono", async () => {
    api.obtenerComprobante.mockResolvedValue({
      numero: "C-21", codigo_pedido: "FC-0007", cliente: "Ana Pérez", prenda: "Vestido de fiesta", monto: "15.00",
      fecha: "2026-12-02T10:00:00Z", total_pedido: "40.00", pagado_a_la_fecha: "15.00", saldo_despues: "25.00",
    });
    await render(<ComprobanteCliente />);
    expect(await screen.findByText("Comprobante de abono")).toBeTruthy();
    expect(api.obtenerComprobante).toHaveBeenCalledWith("FC-0007", 21);
    expect(screen.getByText("Saldo después de este abono")).toBeTruthy();
  });

  it("muestra mis medidas en centímetros, solo lectura", async () => {
    api.listarMisMedidas.mockResolvedValue([
      { id: 1, fecha: "2026-11-30T10:00:00Z", categoria: "Mujer", prenda: "Vestido", valores: [{ codigo: "contorno_busto", nombre: "Contorno de busto", valor_cm: 88.5 }] },
    ]);
    await render(<MedidasCliente />);
    expect(await screen.findByText("Vestido · Mujer")).toBeTruthy();
    expect(screen.getByText("88.5 cm")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Guardar/ })).toBeNull();
  });

  it("muestra el catálogo con precios referenciales y busca por nombre", async () => {
    api.listarServiciosReferenciales.mockResolvedValue([
      { id: 1, codigo: "ARR-001", nombre: "Basta de pantalón", categoria: "Arreglos", descripcion: "", unidad: "prenda", tarifa_base: "4.00", requiere_valoracion: false },
      { id: 2, codigo: "MUJ-001", nombre: "Vestido de novia", categoria: "Mujer", descripcion: "", unidad: "prenda", tarifa_base: "150.00", requiere_valoracion: true },
    ]);
    await render(<ServiciosCliente />);
    expect(await screen.findByText("$ 4.00")).toBeTruthy();
    expect(screen.getByText("Desde $ 150.00")).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Buscar servicio"), "basta");
    expect(screen.queryByText("Vestido de novia")).toBeNull();
  });

  it("envía una solicitud de pedido nuevo con foto de referencia", async () => {
    api.listarMisSolicitudes.mockResolvedValue(pagina([]));
    const foto = { uri: "file:///ref.jpg", mimeType: "image/jpeg", nombre: "ref.jpg" };
    jest.mocked(elegirImagen).mockResolvedValue(foto);
    api.crearSolicitud.mockResolvedValue({
      id: 9, tipo: "NUEVO_PEDIDO", descripcion: "Vestido azul", fecha_preferida: null, estado: "PENDIENTE",
      respuesta: "", revisada_en: null, creada_en: "2026-12-07T10:00:00Z", tiene_foto: true,
    });
    await render(<SolicitudesCliente />);
    expect(await screen.findByText("Todavía no has enviado solicitudes.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("radio", { name: "Un pedido nuevo" }));
    await fireEvent.changeText(screen.getByLabelText("Cuéntanos qué necesitas"), "Vestido azul");
    await fireEvent.press(screen.getByRole("button", { name: "Elegir de la galería" }));
    expect(await screen.findByLabelText("Imagen 1 elegida")).toBeTruthy();
    expect(elegirImagen).toHaveBeenCalledWith("galeria", "diseno-1");
    await fireEvent.press(screen.getByRole("button", { name: "Enviar solicitud" }));
    await waitFor(() => expect(api.crearSolicitud).toHaveBeenCalledWith({ tipo: "NUEVO_PEDIDO", descripcion: "Vestido azul", fecha_preferida: undefined, servicio: null, fotos: [foto] }));
    expect(await screen.findByText("Recibimos tu solicitud. El taller te responderá pronto.")).toBeTruthy();
    expect(screen.getByText("En revisión")).toBeTruthy();
  });

  it("muestra el mensaje de la API si la solicitud se rechaza", async () => {
    api.listarMisSolicitudes.mockResolvedValue(pagina([]));
    api.crearSolicitud.mockRejectedValue({ response: { data: { detalle: "La foto debe pesar menos de 2 MB." } } });
    await render(<SolicitudesCliente />);
    await fireEvent.press(await screen.findByRole("radio", { name: "Una cita" }));
    await fireEvent.changeText(screen.getByLabelText("Cuéntanos qué necesitas"), "Cita");
    await fireEvent.press(screen.getByRole("button", { name: "Enviar solicitud" }));
    expect(await screen.findByText("La foto debe pesar menos de 2 MB.")).toBeTruthy();
  });

  it("envía a recepción el diseño con varias imágenes para cotizar (08/12/2026)", async () => {
    api.listarMisSolicitudes.mockResolvedValue(pagina([]));
    const a = { uri: "file:///a.jpg", mimeType: "image/jpeg", nombre: "a.jpg" };
    const b = { uri: "file:///b.jpg", mimeType: "image/jpeg", nombre: "b.jpg" };
    jest.mocked(elegirImagen).mockResolvedValueOnce(a).mockResolvedValueOnce(b);
    api.listarServiciosReferenciales.mockResolvedValue([
      { id: 5, codigo: "MUJ-010", nombre: "Vestido de fiesta", categoria: "Mujer", descripcion: "", unidad: "prenda", tarifa_base: "60.00", requiere_valoracion: true },
    ]);
    api.crearSolicitud.mockResolvedValue({
      id: 11, tipo: "COTIZACION", descripcion: "Este vestido en azul", fecha_preferida: null, estado: "PENDIENTE",
      respuesta: "", revisada_en: null, creada_en: "2026-12-08T10:00:00Z", tiene_foto: true,
      fotos: [{ id: 1, creada_en: "2026-12-08T10:00:00Z" }, { id: 2, creada_en: "2026-12-08T10:00:00Z" }],
      servicio: 5, servicio_nombre: "Vestido de fiesta", monto_cotizado: null,
    });
    await render(<SolicitudesCliente />);
    // «Cotizar un diseño» viene elegido y pide al menos una imagen antes de enviar.
    expect(await screen.findByRole("radio", { name: "Cotizar un diseño" })).toHaveProp("accessibilityState", { checked: true });
    await fireEvent.changeText(screen.getByLabelText("Cuéntanos qué necesitas"), "Este vestido en azul");
    expect(screen.getByRole("button", { name: "Enviar a cotizar" })).toBeDisabled();
    await fireEvent.press(screen.getByRole("button", { name: "Tomar foto" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Elegir de la galería" }));
    expect(await screen.findByLabelText("Imagen 2 elegida")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Quitar imagen 1" }));
    expect(screen.queryByLabelText("Imagen 2 elegida")).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("Buscar servicio de referencia"), "fiesta");
    await fireEvent.press(screen.getByRole("button", { name: "Elegir Vestido de fiesta" }));
    await fireEvent.press(screen.getByRole("button", { name: "Enviar a cotizar" }));
    await waitFor(() => expect(api.crearSolicitud).toHaveBeenCalledWith({ tipo: "COTIZACION", descripcion: "Este vestido en azul", fecha_preferida: undefined, servicio: 5, fotos: [b] }));
    expect(await screen.findByText(/Enviamos tu diseño a recepción/)).toBeTruthy();
    expect(screen.getByText("Cotización de diseño")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ver imagen 2" })).toBeTruthy();
  });

  it("ofrece «Cotizar un diseño» desde Mis pedidos", async () => {
    await render(<MisPedidosCliente />);
    await fireEvent.press(await screen.findByRole("button", { name: "Cotizar un diseño" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/cliente/solicitudes", params: { tipo: "COTIZACION" } });
  });

  it("muestra el monto que cotizó recepción", async () => {
    api.listarMisSolicitudes.mockResolvedValue(pagina([{
      id: 12, tipo: "COTIZACION", descripcion: "Chaqueta", fecha_preferida: null, estado: "APROBADA", respuesta: "Lista en 10 días",
      revisada_en: "2026-12-08T12:00:00Z", creada_en: "2026-12-08T10:00:00Z", tiene_foto: true, fotos: [{ id: 4, creada_en: "2026-12-08T10:00:00Z" }],
      servicio: null, servicio_nombre: null, monto_cotizado: "85.50",
    }]));
    await render(<SolicitudesCliente />);
    expect(await screen.findByText("Cotización de recepción: $ 85.50")).toBeTruthy();
    expect(screen.getByText("Respuesta de recepción: Lista en 10 días")).toBeTruthy();
    expect(screen.getByText("Aprobada")).toBeTruthy();
  });
});
