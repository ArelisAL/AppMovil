import { useCallback, useState } from "react";
import { Text, View } from "react-native";

import { mensajeDeError } from "../../src/api/auth";
import { listarServicios, type ServicioCatalogo } from "../../src/api/admin";
import { useSesionAdmin } from "../../src/auth/useSesionAdmin";
import { Paginacion, VolverResumen, vistasLista } from "../../src/components/ListaAdmin";
import { ChipMarca } from "../../src/components/Marca";
import { PantallaAdmin } from "../../src/components/PantallaAdmin";
import { dinero } from "../../src/components/formato";
import { estilos } from "../../src/theme/estilos";
import { marca } from "../../src/theme/marca";

/** Servicios y tarifas (consulta; el catálogo se edita en AdminWeb). */
export default function ServiciosAdmin() {
  const [servicios, setServicios] = useState<ServicioCatalogo[]>([]);
  const [pagina, setPagina] = useState(1);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const datos = await listarServicios(pagina);
      setServicios(datos.results);
      setTotal(datos.count);
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  }, [pagina]);

  const { error } = useSesionAdmin(cargar);
  const aviso = errorCarga ?? error;

  return (
    <PantallaAdmin activa="resumen" titulo="Servicios y tarifas" descripcion="Catálogo de trabajos del taller con sus tarifas aprobadas. Se edita desde AdminWeb.">
      <VolverResumen />
      {aviso ? <Text accessibilityRole="alert" style={estilos.error}>{aviso}</Text> : null}
      {cargando ? <Text style={estilos.texto}>Cargando servicios…</Text> : null}
      {!cargando && !aviso && servicios.length === 0 ? <Text style={estilos.texto}>Aún no hay servicios registrados.</Text> : null}
      {servicios.length > 0 ? (
        <View style={vistasLista.lista}>
          {servicios.map((s, i) => (
            <View key={s.id} style={[vistasLista.fila, i === servicios.length - 1 && vistasLista.filaUltima]} accessibilityLabel={`Servicio ${s.nombre}`}>
              <View style={vistasLista.linea}>
                <Text style={vistasLista.titulo}>{s.nombre}</Text>
                <ChipMarca fondo={s.activo ? marca.verdeMenta : marca.blancoLavanda}>{s.activo ? "Activo" : "Inactivo"}</ChipMarca>
              </View>
              <Text style={estilos.nota}>{s.codigo} · {s.categoria} · por {s.unidad}</Text>
              <Text style={estilos.texto}>
                {s.tarifa_base !== null ? `Tarifa base ${dinero(s.tarifa_base)}` : "Tarifa por configurar"}
                {s.requiere_valoracion ? " · requiere valoración" : ""}
              </Text>
              {s.descripcion ? <Text style={estilos.nota}>{s.descripcion}</Text> : null}
            </View>
          ))}
        </View>
      ) : null}
      <Paginacion pagina={pagina} total={total} alCambiar={(n) => { setPagina(n); setCargando(true); }} />
    </PantallaAdmin>
  );
}
