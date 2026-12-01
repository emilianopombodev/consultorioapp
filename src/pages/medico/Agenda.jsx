import { useEffect, useState } from "react";
import SelectorDia from "../../components/SelectorDia";
import TablaTurnos from "../../components/TablaTurnos";
import { useAuth } from "../../context/auth";
import { mensajeError } from "../../lib/errores";
import { aISO } from "../../lib/fechas";
import { cambiarEstado, turnosDelMedico } from "../../services/turnos";

export default function Agenda() {
  const { usuario } = useAuth();
  const [fecha, setFecha] = useState(() => aISO(new Date()));
  const [resultado, setResultado] = useState(null); // { fecha, turnos }
  const [recargar, setRecargar] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    let vigente = true;
    turnosDelMedico(usuario.uid, fecha)
      .then((turnos) => vigente && setResultado({ fecha, turnos }))
      .catch((e) => vigente && setError(mensajeError(e)));
    return () => {
      vigente = false;
    };
  }, [usuario.uid, fecha, recargar]);

  async function onCambiarEstado(turno, estado) {
    if (estado === "cancelado" && !window.confirm(`¿Cancelar el turno de ${turno.pacienteNombre}?`)) return;
    setError("");
    try {
      await cambiarEstado(turno, estado, usuario.uid);
      setRecargar((n) => n + 1);
    } catch (e) {
      setError(mensajeError(e));
    }
  }

  const turnos = resultado?.fecha === fecha ? resultado.turnos : null;
  const activos = turnos?.filter((t) => t.estado !== "cancelado").length ?? 0;

  return (
    <>
      <h1>Mi agenda</h1>
      <SelectorDia fecha={fecha} onChange={setFecha} />
      {error && <p className="alerta error">{error}</p>}
      {!turnos ? (
        <p className="cargando">Cargando…</p>
      ) : (
        <>
          <p className="tenue">{activos} turno(s) para este día.</p>
          <TablaTurnos turnos={turnos} onCambiarEstado={onCambiarEstado} />
        </>
      )}
    </>
  );
}
