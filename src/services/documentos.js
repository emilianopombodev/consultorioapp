import { Bytes, collection, doc, getDoc, getDocs, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { auth, db } from "../firebase";
import { comprimirArchivo, descomprimirGzip } from "../lib/compresion";

/*
 * Los archivos se guardan dentro de Firestore (sin Firebase Storage, que requiere plan pago):
 *  - documentos/{id}: metadatos (paciente, tipo, título, profesional, quién lo subió, archivo).
 *  - documentos/{id}/partes/{n}: el archivo comprimido, partido en trozos binarios de hasta TAMANO_PARTE
 *    (Firestore admite documentos de hasta 1 MiB).
 * Todo se escribe en un único batch: o se guarda el documento completo, o nada.
 * Los carga la secretaría o el admin; el paciente los ve y descarga desde "Mis documentos".
 */

/** Máximo de archivos por carga. No hay límite total por paciente. */
export const MAX_POR_CARGA = 6;

/** Tamaño de cada parte (debe coincidir con firestore.rules). */
const TAMANO_PARTE = 900_000;

/** Máximo de partes por archivo (debe coincidir con firestore.rules): ~5 MB ya comprimido. */
const MAX_PARTES = 6;
export const TAMANO_MAXIMO_GUARDADO = TAMANO_PARTE * MAX_PARTES;

/** Límite del archivo original: las imágenes se achican al comprimir, los PDF casi nada. */
const MAXIMO_PDF = TAMANO_MAXIMO_GUARDADO;
const MAXIMO_IMAGEN = 25 * 1024 * 1024;

export const TIPOS_DOCUMENTO = {
  receta: "Receta",
  estudio: "Estudio",
  nota: "Nota",
  otro: "Otro",
};

export const ACEPTA = "application/pdf,image/*";

export function archivoPermitido(archivo) {
  const esImagen = archivo.type.startsWith("image/");
  if (archivo.type !== "application/pdf" && !esImagen) return "Solo se aceptan PDF o imágenes.";
  if (esImagen && archivo.size > MAXIMO_IMAGEN) return "La imagen supera los 25 MB.";
  if (!esImagen && archivo.size > MAXIMO_PDF) return "El PDF supera los 5 MB.";
  return "";
}

export function formatearTamano(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Título sugerido a partir del nombre del archivo. */
export const tituloDesdeArchivo = (nombre) => nombre.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 120);

/** Si la imagen se pasó a JPEG, ajusta la extensión del nombre para la descarga. */
function nombreFinal(nombre, tipoMime, compresion) {
  if (compresion !== "imagen") return nombre;
  const base = nombre.replace(/\.[^.]+$/, "");
  return `${base}.jpg`;
}

/**
 * Comprime el archivo y lo guarda con sus metadatos.
 * `alProgresar` recibe la etapa: "comprimiendo" | "subiendo".
 */
export async function subirDocumento({ paciente, archivo, tipo, titulo, descripcion, medico, subidoPor }, alProgresar) {
  alProgresar?.("comprimiendo");
  const { bytes, tipoMime, compresion } = await comprimirArchivo(archivo);
  if (bytes.length > TAMANO_MAXIMO_GUARDADO) {
    throw new Error(`“${archivo.name}” pesa ${formatearTamano(bytes.length)} aun comprimido; el máximo es ${formatearTamano(TAMANO_MAXIMO_GUARDADO)}.`);
  }

  alProgresar?.("subiendo");
  const refDoc = doc(collection(db, "documentos"));
  const partes = Math.max(1, Math.ceil(bytes.length / TAMANO_PARTE));
  const batch = writeBatch(db);

  batch.set(refDoc, {
    pacienteId: paciente.id,
    pacienteDni: paciente.dni || "",
    pacienteNombre: `${paciente.apellido || ""}, ${paciente.nombre || ""}`,
    tipo,
    titulo: titulo.trim().slice(0, 120),
    descripcion: (descripcion || "").trim(),
    medicoId: medico?.id || "",
    medicoNombre: medico ? `${medico.nombre} ${medico.apellido}` : "",
    archivo: {
      nombre: nombreFinal(archivo.name, tipoMime, compresion),
      tipoMime,
      compresion,
      tamano: archivo.size, // original
      tamanoGuardado: bytes.length,
      partes,
    },
    subidoPor: subidoPor.uid,
    subidoPorNombre: subidoPor.nombre,
    creado: serverTimestamp(),
  });

  for (let n = 0; n < partes; n++) {
    batch.set(doc(refDoc, "partes", String(n)), {
      pacienteId: paciente.id,
      n,
      datos: Bytes.fromUint8Array(bytes.subarray(n * TAMANO_PARTE, (n + 1) * TAMANO_PARTE)),
    });
  }

  await batch.commit();
  return refDoc.id;
}

/** URL del Google Apps Script que envía el documento por email (ver .env.local). */
const URL_EMAIL = import.meta.env.VITE_URL_EMAIL;

export const envioPorEmailActivo = Boolean(URL_EMAIL);

/**
 * Pide al Apps Script que le mande el documento por email al paciente, adjunto.
 * El script lee Firestore con la sesión del usuario (respeta las reglas) y envía
 * desde el Gmail del consultorio, una sola vez por documento.
 */
export async function enviarDocumentoPorEmail(documentoId) {
  if (!URL_EMAIL) return;
  const idToken = await auth.currentUser.getIdToken();
  // Cuerpo como texto plano: así el navegador no hace la consulta previa CORS, que Apps Script no admite.
  const respuesta = await fetch(URL_EMAIL, { method: "POST", body: JSON.stringify({ idToken, documentoId }) });
  const resultado = await respuesta.json().catch(() => ({ ok: false, error: "Respuesta inválida del servicio de email." }));
  if (!resultado.ok) throw new Error(resultado.error || "No se pudo enviar el email.");
}

/** Todos los documentos de un paciente (solo metadatos), del más nuevo al más viejo. */
export async function documentosDelPaciente(pacienteId) {
  const snap = await getDocs(query(collection(db, "documentos"), where("pacienteId", "==", pacienteId)));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.creado?.toMillis() ?? Date.now()) - (a.creado?.toMillis() ?? Date.now()));
}

export async function eliminarDocumento(documento) {
  const refDoc = doc(db, "documentos", documento.id);
  const batch = writeBatch(db);
  for (let n = 0; n < (documento.archivo.partes || 0); n++) batch.delete(doc(refDoc, "partes", String(n)));
  batch.delete(refDoc);
  await batch.commit();
}

/** Junta las partes, descomprime si hace falta y devuelve el archivo como Blob. */
async function obtenerArchivo(documento) {
  const refDoc = doc(db, "documentos", documento.id);
  const snaps = await Promise.all(
    Array.from({ length: documento.archivo.partes }, (_, n) => getDoc(doc(refDoc, "partes", String(n)))),
  );
  if (snaps.some((s) => !s.exists())) throw new Error("El archivo está incompleto o fue eliminado.");

  const trozos = snaps.map((s) => s.data().datos.toUint8Array());
  let bytes = new Uint8Array(trozos.reduce((total, t) => total + t.length, 0));
  let posicion = 0;
  for (const t of trozos) {
    bytes.set(t, posicion);
    posicion += t.length;
  }
  if (documento.archivo.compresion === "gzip") bytes = await descomprimirGzip(bytes);
  return new Blob([bytes], { type: documento.archivo.tipoMime });
}

/** Abre el archivo en una pestaña nueva (se abre antes de cargar para que el navegador no la bloquee). */
export async function verDocumento(documento) {
  const ventana = window.open("", "_blank");
  try {
    const url = URL.createObjectURL(await obtenerArchivo(documento));
    if (ventana) ventana.location.href = url;
    else window.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    ventana?.close();
    throw error;
  }
}

/** Descarga el archivo con su nombre. */
export async function descargarDocumento(documento) {
  const url = URL.createObjectURL(await obtenerArchivo(documento));
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = documento.archivo.nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
