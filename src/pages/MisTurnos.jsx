import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import EstadoTurno from "../components/EstadoTurno";
import { useAuth } from "../context/auth";
import { mensajeError } from "../lib/errores";
import { HORAS_MIN_CANCELACION, formatearFecha } from "../lib/fechas";
import { cambiarEstado, turnosDelPaciente } from "../services/turnos";

export default function MisTurnos() {
  const { usuario } = useAuth();
  const [ahora] = useState(() => Date.now());
  const [turnos, setTurnos] = useState(null);
  const [recargar, setRecargar] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    turnosDelPaciente(usuario.uid)
      .then(setTurnos)
      .catch((e) => setError(mensajeError(e)));
  }, [usuario.uid, recargar]);

  const proximos = (turnos || []).filter((t) => t.estado === "reservado" && t.inicio.toMillis() > ahora);
  const historial = (turnos || []).filter((t) => !proximos.includes(t)).reverse();
  const limiteCancelacion = ahora + HORAS_MIN_CANCELACION * 3600 * 1000;

  async function cancelar(turno) {
    if (!window.confirm(`¿Cancelar el turno del ${formatearFecha(turno.fecha)} a las ${turno.hora}?`)) return;
    setError("");
    try {
      await cambiarEstado(turno, "cancelado", usuario.uid);
      setRecargar((n) => n + 1);
    } catch (e) {
      setError(mensajeError(e));
    }
  }

  return (
    <>
      <div className="titulo-con-accion">
        <h1>Mis turnos</h1>
        <Link to="/turnos/nuevo" className="boton">Sacar turno</Link>
      </div>
      {error && <p className="alerta error">{error}</p>}
      {!turnos && !error && <p className="cargando">Cargando…</p>}

      {turnos && (
        <>
          <h2>Próximos</h2>
          {proximos.length === 0 ? (
            <p className="vacio">No tenés turnos próximos.</p>
          ) : (
            <div className="lista">
              {proximos.map((t) => (
                <article key={t.id} className="tarjeta turno">
                  <div className="turno-fecha">
                    <strong>{formatearFecha(t.fecha)}</strong>
                    <span className="turno-hora">{t.hora} h</span>
                  </div>
                  <div className="turno-detalle">
                    <strong>Dr/a. {t.medicoNombre}</strong>
                    <span className="tenue">{t.especialidad}</span>
                    {t.motivo && <span className="chico">Motivo: {t.motivo}</span>}
                  </div>
                  <div className="turno-acciones">
                    {t.inicio.toMillis() > limiteCancelacion ? (
                      <button className="boton peligro chico" onClick={() => cancelar(t)}>Cancelar</button>
                    ) : (
                      <span className="chico tenue">
                        Para cancelar con menos de {HORAS_MIN_CANCELACION} h de anticipación, llamá al consultorio.
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}

          <h2>Historial</h2>
          {historial.length === 0 ? (
            <p className="vacio">Todavía no hay turnos anteriores.</p>
          ) : (
            <table className="tabla">
              <thead>
                <tr><th>Fecha</th><th>Hora</th><th>Profesional</th><th>Estado</th></tr>
              </thead>
              <tbody>
                {historial.map((t) => (
                  <tr key={t.id}>
                    <td>{formatearFecha(t.fecha, { day: "2-digit", month: "2-digit", year: "numeric" })}</td>
                    <td>{t.hora}</td>
                    <td>{t.medicoNombre} <span className="tenue">· {t.especialidad}</span></td>
                    <td><EstadoTurno estado={t.estado} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </>
  );
}
