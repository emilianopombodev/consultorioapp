// Compresión de archivos en el navegador antes de guardarlos en Firestore.
//  - Imágenes: se reducen a un máximo de LADO_MAXIMO px y se pasan a JPEG.
//  - Resto (PDF): gzip, solo si ahorra al menos un 5 %.

const LADO_MAXIMO = 2000;
const CALIDAD_JPEG = 0.82;

async function comprimirImagen(archivo) {
  let imagen;
  try {
    imagen = await createImageBitmap(archivo);
  } catch {
    return null; // Formato que el navegador no puede leer (p. ej. HEIC en algunos navegadores): se guarda tal cual.
  }
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
  const ancho = Math.round(imagen.width * escala);
  const alto = Math.round(imagen.height * escala);

  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  const ctx = lienzo.getContext("2d");
  ctx.fillStyle = "#fff"; // JPEG no tiene transparencia: fondo blanco en lugar de negro.
  ctx.fillRect(0, 0, ancho, alto);
  ctx.drawImage(imagen, 0, 0, ancho, alto);
  imagen.close?.();

  const blob = await new Promise((resolver) => lienzo.toBlob(resolver, "image/jpeg", CALIDAD_JPEG));
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
}

async function gzip(bytes) {
  const flujo = new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(flujo).arrayBuffer());
}

export async function descomprimirGzip(bytes) {
  const flujo = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(flujo).arrayBuffer());
}

/**
 * Devuelve { bytes, tipoMime, compresion } con la versión más liviana del archivo.
 * compresion: "" (sin cambios), "imagen" (re-codificada a JPEG) o "gzip".
 */
export async function comprimirArchivo(archivo) {
  const original = new Uint8Array(await archivo.arrayBuffer());

  if (archivo.type.startsWith("image/") && archivo.type !== "image/gif") {
    const jpeg = await comprimirImagen(archivo);
    if (jpeg && jpeg.length < original.length) return { bytes: jpeg, tipoMime: "image/jpeg", compresion: "imagen" };
    return { bytes: original, tipoMime: archivo.type, compresion: "" };
  }

  if (typeof CompressionStream !== "undefined") {
    const comprimido = await gzip(original);
    if (comprimido.length < original.length * 0.95) return { bytes: comprimido, tipoMime: archivo.type, compresion: "gzip" };
  }
  return { bytes: original, tipoMime: archivo.type, compresion: "" };
}
