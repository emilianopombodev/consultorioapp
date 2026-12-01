import { useEffect, useState } from "react";
import EstadoTurno from "../../components/EstadoTurno";
import SelectorDia from "../../components/SelectorDia";
import TablaTurnos from "../../components/TablaTurnos";
import { useAuth } from "../../context/auth";
import { mensajeError } from "../../lib/errores";
import { aISO, formatearFecha } from "../../lib/fechas";
import { listarMedicos } from "../../services/medicos";
import { cambiarEstado, turnosDelDia, turnosDelPaciente } from "../../services/turnos";
import { buscarUsuarioPorDni } from "../../services/usuarios";

export default function AdminTurnos() {
  const { usuario } = useAuth();
  const [fecha, setFecha] = useState(() => aISO(new Date()));
  const [medicoId, setMedicoId] = useState("");
  const [medicos, setMedicos] = useState([]);
  const [resultado, setResultado] = useState(null); // { clave, turnos }
  const [recargar, setRecargar] = useState(0);
  const [error, setError] = useState("");

  const [dniBuscado, setDniBuscado] = useState("");
  const [paciente, setPaciente] = useState(undefined); // undefined: sin buscar, null: no encontrado

  useEffect(() => {
    listarMedicos().then(setMedicos).catch((e) => setError(mensajeError(e)));
  }, []);

  const clave = `${fecha}|${medicoId}`;
  useEffect(() => {
    let vigente = true;
    turnosDelDia(fecha, medicoId)
      .then((turnos) => vigente && setResultado({ clave: `${fecha}|${medicoId}`, turnos }))
      .catch((e) => vigente && setError(mensajeError(e)));
    return () => {
      vigente = false;
    };
  }, [fecha, medicoId, recargar]);

  const turnos = resultado?.clave === clave ? resultado.turnos : null;

  async function onCambiarEstado(turno, estado) {
    if (estado === "cancelado" && !window.confirm(`¿Cancelar el turno de ${turno.pacienteNombre}?`)) return;
    setError("");
    try {
      await cambiarEstado(turno, estado, usuario.uid);
      setRecargar((n) => n + 1);
      if (paciente) buscar();
    } catch (e) {
      setError(mensajeError(e));
    }
  }

  async function buscar(e) {
    e?.preventDefault();
    setError("");
    try {
      const encontrado = await buscarUsuarioPorDni(dniBuscado);
      setPaciente(encontrado ? { ...encontrado, turnos: await turnosDelPaciente(encontrado.id) } : null);
    } catch (err) {
      setError(mensajeError(err));
    }
  }

  return (
    <>
      <h1>Turnos</h1>
      {error && <p className="alerta error">{error}</p>}

      <section className="tarjeta">
        <div className="filtros">
          <SelectorDia fecha={fecha} onChange={setFecha} />
          <select value={medicoId} onChange={(e) => setMedicoId(e.target.value)}>
            <option value="">Todos los profesionales</option>
            {medicos.map((m) => (
              <option key={m.id} value={m.id}>{m.apellido}, {m.nombre} — {m.especialidad}</option>
            ))}
          </select>
        </div>
        {!turnos ? <p className="cargando">Cargando…</p> : (
          <TablaTurnos turnos={turnos} onCambiarEstado={onCambiarEstado} mostrarMedico />
        )}
      </section>

      <section className="tarjeta">
        <h2>Buscar paciente por DNI</h2>
        <form onSubmit={buscar} className="filtros">
          <input value={dniBuscado} onChange={(e) => setDniBuscado(e.target.value)} placeholder="DNI sin puntos" inputMode="numeric" required />
          <button className="boton">Buscar</button>
        </form>
        {paciente === null && <p className="vacio">No hay ningún paciente registrado con ese DNI.</p>}
        {paciente && (
          <div className="ficha">
            <p>
              <strong>{paciente.apellido}, {paciente.nombre}</strong> · DNI {paciente.dni} · <span className="tenue">rol: {paciente.rol}</span>
              <br />
              {paciente.email} · {paciente.telefono}
              {paciente.fechaNacimiento && <> · Nac. {formatearFecha(paciente.fechaNacimiento, { day: "2-digit", month: "2-digit", year: "numeric" })}</>}
              <br />
              {paciente.obraSocial || "Particular"} {paciente.nroAfiliado && `· Afiliado ${paciente.nroAfiliado}`}
            </p>
            {paciente.turnos.length === 0 ? (
              <p className="vacio">No tiene turnos.</p>
            ) : (
              <table className="tabla">
                <thead><tr><th>Fecha</th><th>Hora</th><th>Profesional</th><th>Estado</th></tr></thead>
                <tbody>
                  {[...paciente.turnos].reverse().map((t) => (
                    <tr key={t.id}>
                      <td>{formatearFecha(t.fecha, { day: "2-digit", month: "2-digit", year: "numeric" })}</td>
                      <td>{t.hora}</td>
                      <td>{t.medicoNombre}</td>
                      <td><EstadoTurno estado={t.estado} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </section>
    </>
  );
}
