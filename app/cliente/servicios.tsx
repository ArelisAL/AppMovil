import { useCallback, useMemo, useState } from "react";
import { Text } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import { listarServiciosReferenciales, type ServicioReferencial } from "../../src/api/portal";
import { useSesionCliente } from "../../src/auth/useSesionCliente";
import { CampoMarca } from "../../src/components/Marca";
import { PantallaCliente } from "../../src/components/PantallaAdmin";
import { dineroONada } from "../../src/components/formato";
import { AvisoPortal, FilaValor, TarjetaPortal } from "../../src/components/portal/PiezasPortal";
import { estilos } from "../../src/theme/estilos";

/** Texto del precio tal como lo muestra el portal web (el valor viene de la API). */
function precioReferencial(servicio: ServicioReferencial): string {
  if (!servicio.requiere_valoracion) return dineroONada(servicio.tarifa_base);
  return servicio.tarifa_base ? `Desde ${dineroONada(servicio.tarifa_base)}` : "Según valoración";
}

/** Portal del cliente · Servicios y precios referenciales. */
export default function ServiciosCliente() {
  const [servicios, setServicios] = useState<ServicioReferencial[] | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setServicios(await listarServiciosReferenciales());
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    }
  }, []);

  const { error } = useSesionCliente(cargar);
  const aviso = errorCarga ?? error;

  // Solo agrupa y filtra para mostrar; no decide precios.
  const grupos = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    const mapa = new Map<string, ServicioReferencial[]>();
    for (const servicio of servicios ?? []) {
      if (termino && !servicio.nombre.toLowerCase().includes(termino)) continue;
      mapa.set(servicio.categoria, [...(mapa.get(servicio.categoria) ?? []), servicio]);
    }
    return [...mapa.entries()];
  }, [servicios, busqueda]);

  return (
    <PantallaCliente activa="servicios" titulo="Servicios y precios" descripcion="Precios de referencia del taller. El valor final se confirma en tu cotización.">
      <CampoMarca icono="buscar" placeholder="Ej.: basta, vestido…" accessibilityLabel="Buscar servicio" value={busqueda} onChangeText={setBusqueda} returnKeyType="search" />
      {aviso ? <Text accessibilityRole="alert" style={estilos.error}>{aviso}</Text> : null}
      {servicios === null && !aviso ? <Text style={estilos.texto}>Cargando…</Text> : null}
      {servicios !== null && grupos.length === 0 ? <AvisoPortal>No encontramos servicios con ese nombre.</AvisoPortal> : null}
      {grupos.map(([categoria, lista]) => (
        <TarjetaPortal key={categoria} titulo={categoria} icono="servicios">
          {lista.map((servicio) => (
            <FilaValor key={servicio.id} concepto={servicio.nombre} detalle={servicio.descripcion || undefined} valor={precioReferencial(servicio)} />
          ))}
        </TarjetaPortal>
      ))}
    </PantallaCliente>
  );
}
