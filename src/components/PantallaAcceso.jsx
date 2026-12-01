import { Link } from "react-router-dom";
import { CONSULTORIO } from "../config/consultorio";

/**
 * Pantalla de acceso a dos columnas: a la izquierda la marca y el formulario (children),
 * a la derecha un panel informativo con los pasos para sacar turno.
 * En pantallas chicas se apila: primero el formulario, después la información.
 */
export default function PantallaAcceso({ titulo, subtitulo, amplio = false, children }) {
  return (
    <div className={`acceso${amplio ? " amplio" : ""}`}>
      <section className="acceso-columna">
        <div className="acceso-contenido">
          <Link to="/" className="acceso-marca" aria-label={`${CONSULTORIO.nombre}, inicio`}>
            <span className="acceso-logo" aria-hidden="true">+</span>
            <span>
              <span className="acceso-marca-nombre">{CONSULTORIO.nombre}</span>
              <span className="acceso-marca-rubro">{CONSULTORIO.rubro}</span>
            </span>
          </Link>

          <header className="acceso-titulo">
            <h1>{titulo}</h1>
            {subtitulo && <p>{subtitulo}</p>}
          </header>

          {children}

          <footer className="acceso-pie">
            <strong>{CONSULTORIO.nombre}</strong>
            <span>{[CONSULTORIO.direccion, CONSULTORIO.ciudad].filter(Boolean).join(". ")}</span>
            {CONSULTORIO.telefono && <span>Tel: {CONSULTORIO.telefono}</span>}
            {CONSULTORIO.instagram && <span>Instagram: {CONSULTORIO.instagram}</span>}
            <span className="acceso-version">versión {CONSULTORIO.version}</span>
          </footer>
        </div>
      </section>

      <aside className="acceso-info">
        <div className="acceso-info-interno">
          <div className="telefono" aria-hidden="true">
            <div className="telefono-pantalla">
              <div className="telefono-marca">
                <span className="acceso-logo mini">+</span> {CONSULTORIO.nombre}
              </div>
              <div className="telefono-titulo">Turnos</div>
              <div className="telefono-dias">
                {["L", "M", "M", "J", "V"].map((d, i) => (
                  <span key={i} className={i === 2 ? "activo" : ""}>{d}</span>
                ))}
              </div>
              {["09:00", "09:30", "10:00", "10:30"].map((h, i) => (
                <div key={h} className={`telefono-horario${i === 1 ? " activo" : ""}`}>{h}</div>
              ))}
              <div className="telefono-boton">Confirmar</div>
            </div>
          </div>

          <h2 className="acceso-info-titulo">
            Sacá un turno<br />en 3 simples pasos.
          </h2>
          <ol className="acceso-pasos">
            <li>
              <strong>Registrate</strong> con tu DNI o <strong>ingresá</strong> si ya tenés cuenta.
            </li>
            <li>
              Elegí el <strong>profesional</strong>, el <strong>día</strong> y el <strong>horario</strong>.
            </li>
            <li>Confirmá los datos y ¡listo!</li>
          </ol>

          <h3 className="acceso-info-subtitulo">¿Ya tenés un turno?</h3>
          <ul className="acceso-notas">
            <li>Podés ver o <strong>cancelar tu turno</strong> desde este mismo lugar.</li>
            <li>Algunas prácticas o estudios requieren preparación previa: consultala al sacar el turno.</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
