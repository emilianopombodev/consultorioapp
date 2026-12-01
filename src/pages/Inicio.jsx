import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/auth";
import { resumenHorarios } from "../lib/fechas";
import { mensajeError } from "../lib/errores";
import { listarMedicos } from "../services/medicos";

export default function Inicio() {
  const { usuario } = useAuth();
  const [medicos, setMedicos] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    listarMedicos({ soloActivos: true })
      .then(setMedicos)
      .catch((e) => setError(mensajeError(e)));
  }, []);

  const porEspecialidad = (medicos || []).reduce((grupos, m) => {
    (grupos[m.especialidad] ||= []).push(m);
    return grupos;
  }, {});

  return (
    <>
      <section className="portada">
        <h1>Sacá tu turno online</h1>
        <p>Elegí el profesional, el día y el horario que te quede mejor. Sin llamadas ni esperas.</p>
        <Link to={usuario ? "/turnos/nuevo" : "/registro"} className="boton grande">
          {usuario ? "Sacar un turno" : "Crear mi cuenta con DNI"}
        </Link>
        {!usuario && (
          <p className="ayuda">¿Ya tenés cuenta? <Link to="/login">Ingresá</Link></p>
        )}
      </section>

      <section>
        <h2>Nuestros profesionales</h2>
        {error && <p className="alerta error">{error}</p>}
        {!medicos && !error && <p className="cargando">Cargando…</p>}
        {medicos?.length === 0 && <p className="vacio">Todavía no hay profesionales cargados.</p>}
        {Object.entries(porEspecialidad).map(([especialidad, lista]) => (
          <div key={especialidad} className="grupo">
            <h3 className="grupo-titulo">{especialidad}</h3>
            <div className="grilla">
              {lista.map((m) => (
                <article key={m.id} className="tarjeta medico">
                  <h4>Dr/a. {m.nombre} {m.apellido}</h4>
                  <p className="tenue">Mat. {m.matricula}</p>
                  <p className="chico">{resumenHorarios(m) || "Sin horarios cargados"}</p>
                  <Link to={`/turnos/nuevo?medico=${m.id}`} className="boton secundario chico">Sacar turno</Link>
                </article>
              ))}
            </div>
          </div>
        ))}
      </section>
    </>
  );
}
