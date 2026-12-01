const MENSAJES = {
  "auth/email-already-in-use": "Ya existe una cuenta con ese email.",
  "auth/invalid-email": "El email no es válido.",
  "auth/weak-password": "La contraseña debe tener al menos 6 caracteres.",
  "auth/invalid-credential": "Email o contraseña incorrectos.",
  "auth/wrong-password": "Email o contraseña incorrectos.",
  "auth/user-not-found": "Email o contraseña incorrectos.",
  "auth/too-many-requests": "Demasiados intentos. Probá de nuevo en unos minutos.",
  "auth/network-request-failed": "No hay conexión. Revisá tu internet.",
  "permission-denied": "No tenés permiso para realizar esta acción.",
  unavailable: "El servicio no está disponible. Probá de nuevo en un momento.",
  "resource-exhausted": "Se alcanzó el límite gratuito de la base de datos. Probá de nuevo mañana o liberá espacio.",
  "invalid-argument": "El archivo es demasiado grande para guardarlo.",
};

export function mensajeError(error) {
  if (!error) return "";
  return MENSAJES[error.code] || error.message || "Ocurrió un error inesperado.";
}
