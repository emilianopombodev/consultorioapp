import { collection, deleteDoc, doc, getDocs, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import { db, storage } from "../firebase";

/*
 * Modelo:
 *  - documentos/{id}: metadatos (paciente, tipo, título, profesional, quién lo subió, archivo).
 *  - Storage documentos/{pacienteId}/{id}/{archivo}: el archivo en sí.
 * Los carga la secretaría o el admin; el paciente los ve y descarga desde "Mis documentos".
 */

/** Máximo de archivos por carga. No hay límite total por paciente. */
export const MAX_POR_CARGA = 6;

/** Tamaño máximo por archivo (debe coincidir con storage.rules). */
export const TAMANO_MAXIMO = 10 * 1024 * 1024;

export const TIPOS_DOCUMENTO = {
  receta: "Receta",
  estudio: "Estudio",
  nota: "Nota",
  otro: "Otro",
};

export const ACEPTA = "application/pdf,image/*";

export function archivoPermitido(archivo) {
  if (archivo.type !== "application/pdf" && !archivo.type.startsWith("image/")) {
    return "Solo se aceptan PDF o imágenes.";
  }
  if (archivo.size > TAMANO_MAXIMO) return "Supera los 10 MB.";
  return "";
}

export function formatearTamano(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Título sugerido a partir del nombre del archivo. */
export const tituloDesdeArchivo = (nombre) => nombre.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 120);

/** Nombre seguro para usar como ruta en Storage. */
function nombreSeguro(nombre) {
  const punto = nombre.lastIndexOf(".");
  const base = (punto > 0 ? nombre.slice(0, punto) : nombre)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "archivo";
  const extension = punto > 0 ? nombre.slice(punto + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  return extension ? `${base}.${extension}` : base;
}

/**
 * Sube un archivo y crea su registro. `alProgresar` recibe un número de 0 a 100.
 * Si falla el registro en Firestore, borra el archivo para no dejar huérfanos.
 */
export async function subirDocumento({ paciente, archivo, tipo, titulo, descripcion, medico, subidoPor }, alProgresar) {
  const refDoc = doc(collection(db, "documentos"));
  const nombre = nombreSeguro(archivo.name);
  const ruta = `documentos/${paciente.id}/${refDoc.id}/${nombre}`;
  const refArchivo = ref(storage, ruta);

  await new Promise((resolver, rechazar) => {
    const tarea = uploadBytesResumable(refArchivo, archivo, { contentType: archivo.type });
    tarea.on(
      "state_changed",
      (s) => alProgresar?.(Math.round((s.bytesTransferred / s.totalBytes) * 100)),
      rechazar,
      resolver,
    );
  });

  try {
    await setDoc(refDoc, {
      pacienteId: paciente.id,
      pacienteDni: paciente.dni || "",
      pacienteNombre: `${paciente.apellido || ""}, ${paciente.nombre || ""}`,
      tipo,
      titulo: titulo.trim().slice(0, 120),
      descripcion: (descripcion || "").trim(),
      medicoId: medico?.id || "",
      medicoNombre: medico ? `${medico.nombre} ${medico.apellido}` : "",
      archivo: { ruta, nombre, nombreOriginal: archivo.name, tipoMime: archivo.type, tamano: archivo.size },
      subidoPor: subidoPor.uid,
      subidoPorNombre: subidoPor.nombre,
      creado: serverTimestamp(),
    });
  } catch (error) {
    await deleteObject(refArchivo).catch(() => {});
    throw error;
  }
  return refDoc.id;
}

/** Todos los documentos de un paciente, del más nuevo al más viejo. */
export async function documentosDelPaciente(pacienteId) {
  const snap = await getDocs(query(collection(db, "documentos"), where("pacienteId", "==", pacienteId)));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.creado?.toMillis() ?? Date.now()) - (a.creado?.toMillis() ?? Date.now()));
}

export async function eliminarDocumento(documento) {
  await deleteObject(ref(storage, documento.archivo.ruta)).catch((e) => {
    if (e.code !== "storage/object-not-found") throw e;
  });
  await deleteDoc(doc(db, "documentos", documento.id));
}

const urlDe = (documento) => getDownloadURL(ref(storage, documento.archivo.ruta));

/** Abre el archivo en una pestaña nueva (la pestaña se abre antes del await para que no la bloquee el navegador). */
export async function verDocumento(documento) {
  const ventana = window.open("", "_blank");
  try {
    const url = await urlDe(documento);
    if (ventana) {
      ventana.opener = null;
      ventana.location.href = url;
    } else {
      window.location.href = url;
    }
  } catch (error) {
    ventana?.close();
    throw error;
  }
}

/** Descarga el archivo con su nombre original. Si el bucket no tiene CORS configurado, lo abre en otra pestaña. */
export async function descargarDocumento(documento) {
  const url = await urlDe(documento);
  try {
    const respuesta = await fetch(url);
    if (!respuesta.ok) throw new Error(String(respuesta.status));
    const blob = await respuesta.blob();
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(blob);
    enlace.download = documento.archivo.nombreOriginal || documento.archivo.nombre;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 10_000);
  } catch {
    window.open(url, "_blank", "noopener");
  }
}
