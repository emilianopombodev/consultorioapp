import { useState } from "react";
import { mensajeError } from "../lib/errores";
import { TIPOS_DOCUMENTO, descargarDocumento, formatearTamano, verDocumento } from "../services/documentos";

const fechaCorta = (ts) =>
  ts ? ts.toDate().toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "Recién cargado";

/**
 * Lista de documentos de un paciente con filtro por tipo y acciones Ver / Descargar.
 * Si se pasa `onEliminar`, muestra también el botón para borrar (solo secretaría/admin).
 */
export default function ListaDocumentos({ documentos, onEliminar, vacio = "No hay documentos cargados." }) {
  const [filtro, setFiltro] = useState("");
  const [ocupado, setOcupado] = useState("");
  const [error, setError] = useState("");

  async function accion(id, fn) {
    setError("");
    setOcupado(id);
    try {
      await fn();
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setOcupado("");
    }
  }

  if (documentos.length === 0) return <p className="vacio">{vacio}</p>;

  const cantidades = documentos.reduce((c, d) => ({ ...c, [d.tipo]: (c[d.tipo] || 0) + 1 }), {});
  const visibles = filtro ? documentos.filter((d) => d.tipo === filtro) : documentos;

  return (
    <>
      <div className="opciones filtro-documentos" role="group" aria-label="Filtrar por tipo">
        <button type="button" className={`opcion${filtro === "" ? " activa" : ""}`} onClick={() => setFiltro("")}>
          Todos ({documentos.length})
        </button>
        {Object.entries(TIPOS_DOCUMENTO).filter(([t]) => cantidades[t]).map(([t, texto]) => (
          <button key={t} type="button" className={`opcion${filtro === t ? " activa" : ""}`} onClick={() => setFiltro(t)}>
            {texto} ({cantidades[t]})
          </button>
        ))}
      </div>

      {error && <p className="alerta error">{error}</p>}

      <ul className="documentos">
        {visibles.map((d) => (
          <li key={d.id} className="documento">
            <span className={`documento-icono tipo-${d.tipo}`} aria-hidden="true">
              {d.archivo.tipoMime === "application/pdf" ? "PDF" : "IMG"}
            </span>
            <div className="documento-detalle">
              <strong>{d.titulo}</strong>
              <span className="chico tenue">
                <span className={`etiqueta tipo-${d.tipo}`}>{TIPOS_DOCUMENTO[d.tipo] || d.tipo}</span>
                {" "}{fechaCorta(d.creado)}
                {d.medicoNombre && <> · Dr/a. {d.medicoNombre}</>}
                {" "}· {formatearTamano(d.archivo.tamano)}
              </span>
              {d.descripcion && <span className="chico">{d.descripcion}</span>}
            </div>
            <div className="acciones-fila">
              <button className="boton secundario chico" disabled={ocupado === d.id} onClick={() => accion(d.id, () => verDocumento(d))}>
                Ver
              </button>
              <button className="boton chico" disabled={ocupado === d.id} onClick={() => accion(d.id, () => descargarDocumento(d))}>
                Descargar
              </button>
              {onEliminar && (
                <button
                  className="boton-link peligro chico"
                  disabled={ocupado === d.id}
                  onClick={() => window.confirm(`¿Eliminar “${d.titulo}”? No se puede deshacer.`) && accion(d.id, () => onEliminar(d))}
                >
                  Eliminar
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
