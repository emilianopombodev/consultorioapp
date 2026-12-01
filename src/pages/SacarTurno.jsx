import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/auth";
import { mensajeError } from "../lib/errores";
import { DIAS_A_FUTURO, diasDeAtencion, fechaHora, formatearFecha, horariosDelDia } from "../lib/fechas";
import { listarMedicos } from "../services/medicos";
import { horariosOcupados, reservarTurno } from "../services/turnos";

export default function SacarTurno() {
  const { perfil } = useAuth();
  const [params] = useSearchParams();
  const [ahora] = useState(() => new Date());

  const [medicos, setMedicos] = useState(null);
  const [especialidad, setEspecialidad] = useState("");
  const [medicoId, setMedicoId] = useState(params.get("medico") || "");
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("");
  const [motivo, setMotivo] = useState("");
  const [ocupados, setOcupados] = useState(null); // { clave, horas: Set }
  const [recargar, setRecargar] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [confirmado, setConfirmado] = useState(null);

  useEffect(() => {
    listarMedicos({ soloActivos: true })
      .then(setMedicos)
      .catch((e) => setError(mensajeError(e)));
  }, []);

  const medico = medicos?.find((m) => m.id === medicoId);
  const especialidadActual = especialidad || medico?.especialidad || "";
  const especialidades = [...new Set((medicos || []).map((m) => m.especialidad))].sort();
  const medicosFiltrados = (medicos || []).filter((m) => !especialidadActual || m.especialidad === especialidadActual);
  const dias = useMemo(() => (medico ? diasDeAtencion(medico, ahora, DIAS_A_FUTURO) : []), [medico, ahora]);

  const clave = `${medicoId}|${fecha}`;
  useEffect(() => {
    if (!medicoId || !fecha) return;
    let vigente = true;
    horariosOcupados(medicoId, fecha)
      .then((horas) => vigente && setOcupados({ clave: `${medicoId}|${fecha}`, horas }))
      .catch((e) => vigente && setError(mensajeError(e)));
    return () => {
      vigente = false;
    };
  }, [medicoId, fecha, recargar]);

  const ocupadosActuales = ocupados?.clave === clave ? ocupados.horas : null;
  const libres =
    medico && fecha && ocupadosActuales
      ? horariosDelDia(medico, fecha).filter((h) => !ocupadosActuales.has(h) && fechaHora(fecha, h) > ahora)
      : [];

  function elegirEspecialidad(valor) {
    setEspecialidad(valor);
    setMedicoId("");
    setFecha("");
    setHora("");
  }

  function elegirMedico(valor) {
    setMedicoId(valor);
    setFecha("");
    setHora("");
  }

  function elegirFecha(valor) {
    setFecha(valor);
    setHora("");
    setError("");
  }

  async function confirmar() {
    setError("");
    setEnviando(true);
    try {
      await reservarTurno({ medico, fecha, hora, paciente: perfil, motivo });
      setConfirmado({ medico, fecha, hora });
    } catch (e) {
      if (e.message === "TURNO_TOMADO") {
        setError("Ese horario acaba de ser reservado por otra persona. Elegí otro.");
        setHora("");
        setRecargar((n) => n + 1);
      } else {
        setError(mensajeError(e));
      }
    } finally {
      setEnviando(false);
    }
  }

  if (confirmado) {
    return (
      <div className="tarjeta angosta centrado">
        <div className="check" aria-hidden="true">✓</div>
        <h1>¡Turno confirmado!</h1>
        <p>
          <strong>Dr/a. {confirmado.medico.nombre} {confirmado.medico.apellido}</strong> ({confirmado.medico.especialidad})
          <br />
          {formatearFecha(confirmado.fecha)} a las {confirmado.hora} h
        </p>
        <div className="acciones centradas">
          <Link to="/mis-turnos" className="boton">Ver mis turnos</Link>
          <button
            className="boton secundario"
            onClick={() => {
              setConfirmado(null);
              setFecha("");
              setHora("");
              setMotivo("");
            }}
          >
            Sacar otro turno
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <h1>Sacar turno</h1>
      {!medicos && !error && <p className="cargando">Cargando…</p>}

      {medicos && (
        <div className="pasos">
          <section className="tarjeta paso">
            <h2><span className="nro">1</span> Profesional</h2>
            <div className="formulario columnas">
              <label>
                Especialidad
                <select value={especialidadActual} onChange={(e) => elegirEspecialidad(e.target.value)}>
                  <option value="">Todas</option>
                  {especialidades.map((e) => <option key={e}>{e}</option>)}
                </select>
              </label>
              <label>
                Médico/a
                <select value={medicoId} onChange={(e) => elegirMedico(e.target.value)}>
                  <option value="">Elegí un profesional</option>
                  {medicosFiltrados.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.apellido}, {m.nombre} — {m.especialidad}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          {medico && (
            <section className="tarjeta paso">
              <h2><span className="nro">2</span> Día</h2>
              {dias.length === 0 ? (
                <p className="vacio">No hay días de atención disponibles en los próximos {DIAS_A_FUTURO} días.</p>
              ) : (
                <div className="opciones">
                  {dias.map((d) => (
                    <button key={d} className={`opcion ${d === fecha ? "activa" : ""}`} onClick={() => elegirFecha(d)}>
                      {formatearFecha(d, { weekday: "short", day: "numeric", month: "short" })}
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {medico && fecha && (
            <section className="tarjeta paso">
              <h2><span className="nro">3</span> Horario</h2>
              {!ocupadosActuales ? (
                <p className="cargando">Buscando horarios…</p>
              ) : libres.length === 0 ? (
                <p className="vacio">No quedan horarios libres para este día. Probá con otro.</p>
              ) : (
                <div className="opciones">
                  {libres.map((h) => (
                    <button key={h} className={`opcion ${h === hora ? "activa" : ""}`} onClick={() => setHora(h)}>
                      {h}
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {hora && (
            <section className="tarjeta paso">
              <h2><span className="nro">4</span> Confirmar</h2>
              <p>
                <strong>Dr/a. {medico.nombre} {medico.apellido}</strong> · {medico.especialidad}
                <br />
                {formatearFecha(fecha)} a las <strong>{hora} h</strong>
              </p>
              <label className="formulario">
                Motivo de la consulta <span className="tenue">(opcional)</span>
                <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={300} />
              </label>
              <button className="boton" onClick={confirmar} disabled={enviando}>
                {enviando ? "Reservando…" : "Confirmar turno"}
              </button>
            </section>
          )}
        </div>
      )}
      {error && <p className="alerta error">{error}</p>}
    </>
  );
}
