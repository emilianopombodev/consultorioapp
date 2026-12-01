import { useEffect, useState } from "react";
import ListaDocumentos from "../components/ListaDocumentos";
import { useAuth } from "../context/auth";
import { mensajeError } from "../lib/errores";
import { documentosDelPaciente } from "../services/documentos";

/** Recetas, estudios y notas que el consultorio le cargó al paciente. */
export default function MisDocumentos() {
  const { usuario } = useAuth();
  const [documentos, setDocumentos] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    documentosDelPaciente(usuario.uid)
      .then(setDocumentos)
      .catch((e) => setError(mensajeError(e)));
  }, [usuario.uid]);

  return (
    <>
      <h1>Mis documentos</h1>
      <p className="tenue">Recetas, estudios y notas que te cargó el consultorio. Podés verlos o descargarlos cuando quieras.</p>
      {error && <p className="alerta error">{error}</p>}
      {!documentos && !error && <p className="cargando">Cargando…</p>}
      {documentos && (
        <section className="tarjeta">
          <ListaDocumentos documentos={documentos} vacio="Todavía no tenés documentos cargados." />
        </section>
      )}
    </>
  );
}
