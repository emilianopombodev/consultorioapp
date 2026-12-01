import { collection, doc, getDoc, getDocs, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { limpiarDni } from "./usuarios";

const ordenar = (a, b) =>
  a.especialidad.localeCompare(b.especialidad) || a.apellido.localeCompare(b.apellido);

export async function listarMedicos({ soloActivos = false } = {}) {
  const ref = collection(db, "medicos");
  const snap = await getDocs(soloActivos ? query(ref, where("activo", "==", true)) : ref);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort(ordenar);
}

/**
 * Crea o actualiza un médico. Si se indica `dniCuenta`, vincula la cuenta de
 * usuario con ese DNI (el médico tiene que haberse registrado antes) y le
 * asigna el rol "medico" para que pueda ver su agenda.
 */
export async function guardarMedico(id, datos, dniCuenta, uidAnterior = null) {
  const ref = id ? doc(db, "medicos", id) : doc(collection(db, "medicos"));
  const batch = writeBatch(db);

  let uid = null;
  const dni = limpiarDni(dniCuenta);
  if (dni) {
    const snapDni = await getDoc(doc(db, "dnis", dni));
    if (!snapDni.exists()) {
      throw new Error(`No hay ninguna cuenta registrada con el DNI ${dni}. El médico primero tiene que registrarse en la web.`);
    }
    uid = snapDni.data().uid;
  }

  if (uidAnterior && uidAnterior !== uid) {
    const anterior = await getDoc(doc(db, "usuarios", uidAnterior));
    if (anterior.exists() && anterior.data().rol === "medico") {
      batch.update(anterior.ref, { rol: "paciente" });
    }
  }
  if (uid && uid !== uidAnterior) {
    const nuevo = await getDoc(doc(db, "usuarios", uid));
    // No se le quita el rol a un admin: un admin también puede atender.
    if (nuevo.exists() && nuevo.data().rol === "paciente") {
      batch.update(nuevo.ref, { rol: "medico" });
    }
  }

  batch.set(ref, {
    nombre: datos.nombre.trim(),
    apellido: datos.apellido.trim(),
    especialidad: datos.especialidad.trim(),
    matricula: datos.matricula.trim(),
    duracionTurno: Number(datos.duracionTurno) || 20,
    activo: Boolean(datos.activo),
    horarios: datos.horarios.filter((h) => h.desde && h.hasta && h.desde < h.hasta).map((h) => ({ ...h, dia: Number(h.dia) })),
    ausencias: datos.ausencias.filter((a) => a.desde && a.hasta && a.desde <= a.hasta),
    uid,
    actualizado: serverTimestamp(),
  });
  await batch.commit();
  return ref.id;
}
