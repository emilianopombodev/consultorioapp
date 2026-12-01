import {
  createUserWithEmailAndPassword,
  deleteUser,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import { doc, getDoc, runTransaction, serverTimestamp, updateDoc } from "firebase/firestore";
import { auth, db } from "../firebase";

export const limpiarDni = (dni) => String(dni ?? "").replace(/\D/g, "");
export const dniValido = (dni) => /^\d{7,8}$/.test(limpiarDni(dni));

/** Campos del perfil que el propio paciente puede modificar. */
export const CAMPOS_EDITABLES = ["nombre", "apellido", "fechaNacimiento", "telefono", "obraSocial", "nroAfiliado"];

/**
 * Crea la cuenta en Firebase Auth y, en una transacción, el perfil en
 * `usuarios/{uid}` y la reserva del DNI en `dnis/{dni}` (DNI único).
 * Si el DNI ya está en uso se borra la cuenta recién creada.
 */
export async function registrarPaciente(datos) {
  const dni = limpiarDni(datos.dni);
  if (!dniValido(dni)) throw new Error("El DNI debe tener 7 u 8 dígitos.");
  const email = datos.email.trim().toLowerCase();

  const { user } = await createUserWithEmailAndPassword(auth, email, datos.password);
  try {
    await runTransaction(db, async (tx) => {
      const refDni = doc(db, "dnis", dni);
      if ((await tx.get(refDni)).exists()) throw new Error("DNI_EN_USO");

      const perfil = { dni, email, rol: "paciente", creado: serverTimestamp() };
      for (const campo of CAMPOS_EDITABLES) perfil[campo] = (datos[campo] ?? "").trim();

      tx.set(doc(db, "usuarios", user.uid), perfil);
      tx.set(refDni, { uid: user.uid });
    });
  } catch (error) {
    await deleteUser(user).catch(() => {});
    if (error.message === "DNI_EN_USO") throw new Error("Ya existe una cuenta registrada con ese DNI.", { cause: error });
    throw error;
  }
  await updateProfile(user, { displayName: `${datos.nombre} ${datos.apellido}`.trim() }).catch(() => {});
}

export const iniciarSesion = (email, password) =>
  signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);

export const cerrarSesion = () => signOut(auth);

export const recuperarContrasena = (email) => sendPasswordResetEmail(auth, email.trim().toLowerCase());

export async function actualizarPerfil(uid, datos) {
  const cambios = {};
  for (const campo of CAMPOS_EDITABLES) {
    if (campo in datos) cambios[campo] = (datos[campo] ?? "").trim();
  }
  await updateDoc(doc(db, "usuarios", uid), cambios);
}

/** Busca un usuario por DNI (para el admin). Devuelve null si no existe. */
export async function buscarUsuarioPorDni(dni) {
  const snapDni = await getDoc(doc(db, "dnis", limpiarDni(dni)));
  if (!snapDni.exists()) return null;
  const snap = await getDoc(doc(db, "usuarios", snapDni.data().uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/** Perfil de un usuario por su uid (para secretaría y admin). Devuelve null si no existe. */
export async function obtenerUsuario(uid) {
  const snap = await getDoc(doc(db, "usuarios", uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/**
 * Roles que el admin asigna a mano desde la ficha. El rol "medico" no está acá:
 * se asigna al vincular la cuenta desde la pantalla de Profesionales.
 */
export const ROLES_ASIGNABLES = {
  paciente: "Paciente",
  secretario: "Secretario/a",
  admin: "Administrador/a",
};

export const cambiarRol = (uid, rol) => updateDoc(doc(db, "usuarios", uid), { rol });
