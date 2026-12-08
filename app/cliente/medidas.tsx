import { useCallback, useState } from "react";
import { Text } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import { listarMisMedidas, type TomaMedidaPortal } from "../../src/api/portal";
import { useSesionCliente } from "../../src/auth/useSesionCliente";
import { PantallaCliente } from "../../src/components/PantallaAdmin";
import { fechaCorta } from "../../src/components/formato";
import { AvisoPortal, FilaValor, TarjetaPortal } from "../../src/components/portal/PiezasPortal";
import { estilos } from "../../src/theme/estilos";

/** Portal del cliente · Mis medidas (solo lectura; las toma el taller). */
export default function MedidasCliente() {
  const [tomas, setTomas] = useState<TomaMedidaPortal[] | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setTomas(await listarMisMedidas());
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    }
  }, []);

  const { error } = useSesionCliente(cargar);
  const aviso = errorCarga ?? error;

  return (
    <PantallaCliente activa="medidas" titulo="Mis medidas" descripcion="Medidas tomadas en el taller, en centímetros. Si algo cambió, avísanos en recepción.">
      {aviso ? <Text accessibilityRole="alert" style={estilos.error}>{aviso}</Text> : null}
      {tomas === null && !aviso ? <Text style={estilos.texto}>Cargando…</Text> : null}
      {tomas?.length === 0 ? <AvisoPortal>Aún no tenemos medidas registradas.</AvisoPortal> : null}
      {tomas?.map((toma) => (
        <TarjetaPortal key={toma.id} titulo={`${toma.prenda ?? "Medidas generales"} · ${toma.categoria}`} icono="aguja">
          <Text style={estilos.nota}>Tomadas el {fechaCorta(toma.fecha)}</Text>
          {toma.valores.map((valor) => (
            <FilaValor key={valor.codigo} concepto={valor.nombre} valor={`${valor.valor_cm} cm`} />
          ))}
        </TarjetaPortal>
      ))}
    </PantallaCliente>
  );
}
