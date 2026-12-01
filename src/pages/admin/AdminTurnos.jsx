import { useEffect, useRef, useState } from "react";
import FichaPaciente from "../../components/FichaPaciente";
import SelectorDia from "../../components/SelectorDia";
import TablaTurnos from "../../components/TablaTurnos";
import { useAuth } from "../../context/auth";
import { mensajeError } from "../../lib/errores";
import { aISO } from "../../lib/fechas";
import { listarMedicos } from "../../services/medicos";
import { cambiarEstado, turnosDelDia } from "../../services/turnos";
import { buscarUsuarioPorDni } from "../../services/usuarios";

/** Turnos del día y fichas de pacientes. La usan el admin y la secretaría. */
export default function AdminTurnos() {
  const { usuario } = useAuth();
  const [fecha, setFecha] = useState(() => aISO(new Date()));
  const [medicoId, setMedicoId] = useState("");
  const [medicos, setMedicos] = useState([]);
  const [resultado, setResultado] = useState(null); // { clave, turnos }
  const [recargar, setRecargar] = useState(0);
  const [error, setError] = useState("");

  const [dniBuscado, setDniBuscado] = useState("");
  const [noEncontrado, setNoEncontrado] = useState(false);
  const [fichaId, setFichaId] = useState("");
  const refFicha = useRef(null);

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

  function abrirFicha(id) {
    setFichaId(id);
    setNoEncontrado(false);
    requestAnimationFrame(() => refFicha.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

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

  async function buscar(e) {
    e.preventDefault();
    setError("");
    try {
      const encontrado = await buscarUsuarioPorDni(dniBuscado);
      if (encontrado) abrirFicha(encontrado.id);
      else {
        setFichaId("");
        setNoEncontrado(true);
      }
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
          <TablaTurnos
            turnos={turnos}
            onCambiarEstado={onCambiarEstado}
            onVerPaciente={(t) => abrirFicha(t.pacienteId)}
            mostrarMedico
          />
        )}
      </section>

      <section className="tarjeta">
        <h2>Buscar paciente por DNI</h2>
        <form onSubmit={buscar} className="filtros">
          <input value={dniBuscado} onChange={(e) => setDniBuscado(e.target.value)} placeholder="DNI sin puntos" inputMode="numeric" required />
          <button className="boton">Buscar</button>
        </form>
        {noEncontrado && <p className="vacio">No hay ningún paciente registrado con ese DNI.</p>}
      </section>

      <div ref={refFicha}>
        {fichaId && (
          <FichaPaciente key={fichaId} pacienteId={fichaId} medicos={medicos} version={recargar} onCerrar={() => setFichaId("")} />
        )}
      </div>
    </>
  );
}
