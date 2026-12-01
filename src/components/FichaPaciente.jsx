import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/auth";
import { mensajeError } from "../lib/errores";
import { formatearFecha } from "../lib/fechas";
import { documentosDelPaciente, eliminarDocumento } from "../services/documentos";
import { turnosDelPaciente } from "../services/turnos";
import { ROLES_ASIGNABLES, cambiarRol, obtenerUsuario } from "../services/usuarios";
import CargaDocumentos from "./CargaDocumentos";
import EstadoTurno from "./EstadoTurno";
import ListaDocumentos from "./ListaDocumentos";

const fechaNum = (iso) => formatearFecha(iso, { day: "2-digit", month: "2-digit", year: "numeric" });

function edad(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const hoy = new Date();
  let anios = hoy.getFullYear() - y;
  if (hoy.getMonth() + 1 < m || (hoy.getMonth() + 1 === m && hoy.getDate() < d)) anios--;
  return anios;
}

/**
 * Ficha completa de un paciente para secretaría y admin: datos para verificar en recepción,
 * historial de turnos y documentos (con carga de nuevos).
 */
export default function FichaPaciente({ pacienteId, medicos, onCerrar, version = 0 }) {
  const { perfil: miPerfil } = useAuth();
  const [datos, setDatos] = useState(null); // { id, paciente, turnos }
  const [documentos, setDocumentos] = useState(null);
  const [error, setError] = useState("");
  const [rol, setRol] = useState("");

  useEffect(() => {
    let vigente = true;
    Promise.all([obtenerUsuario(pacienteId), turnosDelPaciente(pacienteId)])
      .then(([paciente, turnos]) => {
        if (!vigente) return;
        setDatos({ id: pacienteId, paciente, turnos });
        setRol(paciente?.rol || "");
      })
      .catch((e) => vigente && setError(mensajeError(e)));
    return () => {
      vigente = false;
    };
  }, [pacienteId, version]);

  const cargarDocumentos = useCallback(() => {
    documentosDelPaciente(pacienteId)
      .then(setDocumentos)
      .catch((e) => setError(mensajeError(e)));
  }, [pacienteId]);

  useEffect(cargarDocumentos, [cargarDocumentos]);

  async function guardarRol() {
    if (!window.confirm(`¿Cambiar el rol a “${ROLES_ASIGNABLES[rol]}”?`)) return;
    setError("");
    try {
      await cambiarRol(pacienteId, rol);
      setDatos((d) => ({ ...d, paciente: { ...d.paciente, rol } }));
    } catch (e) {
      setError(mensajeError(e));
    }
  }

  async function eliminar(documento) {
    await eliminarDocumento(documento);
    cargarDocumentos();
  }

  const actual = datos?.id === pacienteId ? datos : null;
  const p = actual?.paciente;

  return (
    <section className="tarjeta ficha-paciente" aria-label="Ficha del paciente">
      <div className="titulo-con-accion">
        <h2>Ficha del paciente</h2>
        {onCerrar && <button className="boton-link" onClick={onCerrar}>Cerrar ficha</button>}
      </div>

      {error && <p className="alerta error">{error}</p>}
      {!actual && !error && <p className="cargando">Cargando…</p>}
      {actual && !p && <p className="vacio">No se encontró el perfil de este paciente.</p>}

      {p && (
        <>
          <dl className="datos-paciente">
            <div className="dato-destacado">
              <dt>Paciente</dt>
              <dd>{p.apellido}, {p.nombre}</dd>
            </div>
            <div className="dato-destacado">
              <dt>DNI</dt>
              <dd>{p.dni}</dd>
            </div>
            <div>
              <dt>Fecha de nacimiento</dt>
              <dd>{p.fechaNacimiento ? `${fechaNum(p.fechaNacimiento)} (${edad(p.fechaNacimiento)} años)` : "—"}</dd>
            </div>
            <div>
              <dt>Obra social / prepaga</dt>
              <dd>{p.obraSocial || "Particular"}{p.nroAfiliado && ` · N.º ${p.nroAfiliado}`}</dd>
            </div>
            <div>
              <dt>Teléfono</dt>
              <dd>{p.telefono || "—"}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{p.email || "—"}</dd>
            </div>
          </dl>

          {miPerfil?.rol === "admin" && (
            <div className="filtros rol-usuario">
              <span className="chico tenue">Rol de la cuenta:</span>
              {p.rol === "medico" ? (
                <span className="chico">Médico/a <span className="tenue">(se gestiona desde Profesionales)</span></span>
              ) : (
                <>
                  <select value={rol} onChange={(e) => setRol(e.target.value)} aria-label="Rol de la cuenta">
                    {Object.entries(ROLES_ASIGNABLES).map(([r, texto]) => <option key={r} value={r}>{texto}</option>)}
                  </select>
                  {rol !== p.rol && <button className="boton chico" onClick={guardarRol}>Guardar rol</button>}
                </>
              )}
            </div>
          )}

          <h3 className="ficha-subtitulo">Documentos</h3>
          <CargaDocumentos paciente={p} medicos={medicos} onCargados={cargarDocumentos} />
          <div className="ficha-documentos">
            {!documentos ? <p className="cargando">Cargando documentos…</p> : (
              <ListaDocumentos documentos={documentos} onEliminar={eliminar} vacio="Este paciente todavía no tiene documentos." />
            )}
          </div>

          <h3 className="ficha-subtitulo">Turnos</h3>
          {actual.turnos.length === 0 ? (
            <p className="vacio">No tiene turnos.</p>
          ) : (
            <table className="tabla">
              <thead><tr><th>Fecha</th><th>Hora</th><th>Profesional</th><th>Motivo</th><th>Estado</th></tr></thead>
              <tbody>
                {[...actual.turnos].reverse().map((t) => (
                  <tr key={t.id}>
                    <td>{fechaNum(t.fecha)}</td>
                    <td>{t.hora}</td>
                    <td>{t.medicoNombre}</td>
                    <td className="chico">{t.motivo}</td>
                    <td><EstadoTurno estado={t.estado} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </section>
  );
}
