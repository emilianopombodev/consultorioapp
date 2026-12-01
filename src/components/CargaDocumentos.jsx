import { useRef, useState } from "react";
import { useAuth } from "../context/auth";
import { mensajeError } from "../lib/errores";
import {
  ACEPTA,
  MAX_POR_CARGA,
  TIPOS_DOCUMENTO,
  archivoPermitido,
  enviarDocumentoPorEmail,
  envioPorEmailActivo,
  formatearTamano,
  subirDocumento,
  tituloDesdeArchivo,
} from "../services/documentos";

let siguienteId = 0;

/**
 * Carga de documentos para un paciente: hasta MAX_POR_CARGA archivos por vez,
 * cada uno con su tipo y título, y datos comunes (profesional y nota).
 */
export default function CargaDocumentos({ paciente, medicos, onCargados }) {
  const { usuario, perfil } = useAuth();
  const entrada = useRef(null);
  const [items, setItems] = useState([]); // { id, archivo, tipo, titulo, progreso, estado, error }
  const [medicoId, setMedicoId] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [aviso, setAviso] = useState("");
  const [error, setError] = useState("");
  const [subiendo, setSubiendo] = useState(false);
  const [arrastrando, setArrastrando] = useState(false);

  function agregar(lista) {
    setError("");
    setAviso("");
    const nuevos = [];
    const rechazados = [];
    for (const archivo of lista) {
      const problema = archivoPermitido(archivo);
      if (problema) rechazados.push(`${archivo.name}: ${problema}`);
      else nuevos.push({ id: ++siguienteId, archivo, tipo: "estudio", titulo: tituloDesdeArchivo(archivo.name), etapa: "", estado: "pendiente" });
    }
    const pendientes = items.filter((i) => i.estado !== "ok");
    const lugar = MAX_POR_CARGA - pendientes.length;
    if (nuevos.length > lugar) {
      rechazados.push(`Se pueden cargar hasta ${MAX_POR_CARGA} archivos por vez; ${nuevos.length - Math.max(lugar, 0)} quedaron afuera.`);
    }
    setItems([...pendientes, ...nuevos.slice(0, Math.max(lugar, 0))]);
    if (rechazados.length) setError(rechazados.join(" "));
    if (entrada.current) entrada.current.value = "";
  }

  const cambiar = (id, campo, valor) => setItems((lista) => lista.map((i) => (i.id === id ? { ...i, [campo]: valor } : i)));
  const quitar = (id) => setItems((lista) => lista.filter((i) => i.id !== id));

  async function subir(e) {
    e.preventDefault();
    const pendientes = items.filter((i) => i.estado !== "ok");
    if (pendientes.length === 0) return;
    if (pendientes.some((i) => !i.titulo.trim())) return setError("Todos los documentos necesitan un título.");

    setError("");
    setAviso("");
    setSubiendo(true);
    const medico = medicos.find((m) => m.id === medicoId);
    const subidoPor = { uid: usuario.uid, nombre: `${perfil.nombre || ""} ${perfil.apellido || ""}`.trim() || usuario.email };

    // De a uno: comprimir varias fotos grandes a la vez puede trabar el navegador.
    let ok = 0;
    const subidos = [];
    for (const item of pendientes) {
      cambiar(item.id, "estado", "subiendo");
      try {
        const documentoId = await subirDocumento(
          { paciente, archivo: item.archivo, tipo: item.tipo, titulo: item.titulo, descripcion, medico, subidoPor },
          (etapa) => cambiar(item.id, "etapa", etapa),
        );
        cambiar(item.id, "estado", "ok");
        subidos.push(documentoId);
        ok++;
      } catch (err) {
        setItems((lista) => lista.map((i) => (i.id === item.id ? { ...i, estado: "error", error: mensajeError(err) } : i)));
      }
    }

    setSubiendo(false);
    const fallidos = pendientes.length - ok;
    if (ok) onCargados?.();
    if (fallidos) {
      setError(`${fallidos} archivo(s) no se pudieron subir. Revisalos y volvé a intentar.`);
      setItems((lista) => lista.filter((i) => i.estado !== "ok"));
    } else {
      setItems([]);
      setDescripcion("");
    }
    if (ok) await enviarPorEmail(subidos, ok);
  }

  /** Envía por email los documentos ya guardados. Si falla, quedan igual en "Mis documentos". */
  async function enviarPorEmail(ids, cantidad) {
    const cargados = `Se cargaron ${cantidad} documento(s) a ${paciente.nombre} ${paciente.apellido}.`;
    if (!envioPorEmailActivo) return setAviso(cargados);

    setAviso(`${cargados} Enviando por email…`);
    const resultados = await Promise.allSettled(ids.map((id) => enviarDocumentoPorEmail(id)));
    const fallidos = resultados.filter((r) => r.status === "rejected");
    if (fallidos.length === 0) {
      setAviso(`${cargados} También se enviaron a ${paciente.email || "su email"}.`);
    } else {
      setAviso(cargados);
      const problema = `No se pudo enviar por email ${fallidos.length} documento(s): ${mensajeError(fallidos[0].reason)} El paciente igual los ve en "Mis documentos".`;
      setError((anterior) => (anterior ? `${anterior} ${problema}` : problema));
    }
  }

  const pendientes = items.filter((i) => i.estado !== "ok");
  const lleno = pendientes.length >= MAX_POR_CARGA;

  return (
    <form onSubmit={subir} className="carga-documentos">
      <label
        className={`zona-archivos${arrastrando ? " arrastrando" : ""}${lleno || subiendo ? " deshabilitada" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          if (!lleno && !subiendo) setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastrando(false);
          if (!lleno && !subiendo) agregar([...e.dataTransfer.files]);
        }}
      >
        <input
          ref={entrada}
          type="file"
          accept={ACEPTA}
          multiple
          disabled={lleno || subiendo}
          onChange={(e) => agregar([...e.target.files])}
        />
        <strong>{lleno ? `Máximo ${MAX_POR_CARGA} archivos por carga` : "Elegí o arrastrá archivos"}</strong>
        <span className="chico tenue">
          PDF (hasta 5 MB) o imágenes (se comprimen solas) · {pendientes.length}/{MAX_POR_CARGA}
        </span>
      </label>

      {pendientes.length > 0 && (
        <>
          <ul className="archivos-a-subir">
            {pendientes.map((item) => (
              <li key={item.id} className={`archivo-a-subir estado-${item.estado}`}>
                <div className="archivo-nombre chico">
                  <span className="tenue">{item.archivo.name} · {formatearTamano(item.archivo.size)}</span>
                  {item.estado === "error" && <span className="texto-error">{item.error}</span>}
                </div>
                <select
                  value={item.tipo}
                  onChange={(e) => cambiar(item.id, "tipo", e.target.value)}
                  disabled={subiendo}
                  aria-label="Tipo de documento"
                >
                  {Object.entries(TIPOS_DOCUMENTO).map(([t, texto]) => <option key={t} value={t}>{texto}</option>)}
                </select>
                <input
                  value={item.titulo}
                  onChange={(e) => cambiar(item.id, "titulo", e.target.value)}
                  disabled={subiendo}
                  maxLength={120}
                  placeholder="Título"
                  aria-label="Título del documento"
                  required
                />
                {item.estado === "subiendo" ? (
                  <span className="chico tenue etapa-subida">
                    <progress aria-label="Subiendo" />
                    {item.etapa === "comprimiendo" ? "Comprimiendo…" : "Guardando…"}
                  </span>
                ) : (
                  <button type="button" className="boton-link peligro chico" onClick={() => quitar(item.id)} disabled={subiendo}>
                    Quitar
                  </button>
                )}
              </li>
            ))}
          </ul>

          <div className="formulario columnas">
            <label>
              Profesional <span className="tenue">(opcional)</span>
              <select value={medicoId} onChange={(e) => setMedicoId(e.target.value)} disabled={subiendo}>
                <option value="">Sin indicar</option>
                {medicos.map((m) => <option key={m.id} value={m.id}>{m.apellido}, {m.nombre} — {m.especialidad}</option>)}
              </select>
            </label>
            <label>
              Nota para el paciente <span className="tenue">(opcional)</span>
              <input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} disabled={subiendo} maxLength={300} placeholder="Ej.: traer en ayunas al próximo control" />
            </label>
          </div>
        </>
      )}

      {error && <p className="alerta error">{error}</p>}
      {aviso && <p className="alerta ok">{aviso}</p>}

      {pendientes.length > 0 && (
        <div className="acciones">
          <button className="boton" disabled={subiendo}>
            {subiendo ? "Subiendo…" : `Cargar ${pendientes.length} documento${pendientes.length > 1 ? "s" : ""}`}
          </button>
          <button type="button" className="boton secundario" disabled={subiendo} onClick={() => setItems([])}>Limpiar</button>
        </div>
      )}
    </form>
  );
}
