import {
  Timestamp,
  collection,
  doc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebase";
import { fechaHora, idHorario } from "../lib/fechas";

/*
 * Modelo:
 *  - turnos/{autoId}: datos completos del turno (solo lo ven el paciente, su médico y el admin).
 *  - ocupados/{medicoId_fecha_HHmm}: "candado" del horario, sin datos personales.
 *    Lo puede leer cualquier usuario logueado para calcular los horarios libres.
 *    Como el ID es determinístico, dos reservas del mismo horario no pueden coexistir.
 */

const aLista = (snap) =>
  snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => a.inicio.toMillis() - b.inicio.toMillis());

export async function horariosOcupados(medicoId, fecha) {
  const q = query(collection(db, "ocupados"), where("medicoId", "==", medicoId), where("fecha", "==", fecha));
  const snap = await getDocs(q);
  return new Set(snap.docs.map((d) => d.data().hora));
}

export async function reservarTurno({ medico, fecha, hora, paciente, motivo }) {
  const horarioId = idHorario(medico.id, fecha, hora);
  const refHorario = doc(db, "ocupados", horarioId);
  const refTurno = doc(collection(db, "turnos"));

  await runTransaction(db, async (tx) => {
    if ((await tx.get(refHorario)).exists()) throw new Error("TURNO_TOMADO");

    tx.set(refHorario, { medicoId: medico.id, fecha, hora, turnoId: refTurno.id });
    tx.set(refTurno, {
      horarioId,
      medicoId: medico.id,
      medicoUid: medico.uid ?? null,
      medicoNombre: `${medico.nombre} ${medico.apellido}`,
      especialidad: medico.especialidad,
      pacienteId: paciente.id,
      pacienteNombre: `${paciente.apellido}, ${paciente.nombre}`,
      pacienteDni: paciente.dni,
      pacienteTelefono: paciente.telefono || "",
      pacienteObraSocial: [paciente.obraSocial, paciente.nroAfiliado].filter(Boolean).join(" · "),
      fecha,
      hora,
      inicio: Timestamp.fromDate(fechaHora(fecha, hora)),
      motivo: (motivo || "").trim(),
      estado: "reservado",
      creado: serverTimestamp(),
    });
  });
  return refTurno.id;
}

/** Cambia el estado de un turno. Si se cancela, libera el horario. */
export async function cambiarEstado(turno, estado, uid) {
  const batch = writeBatch(db);
  const cambios = { estado };
  if (estado === "cancelado") {
    cambios.canceladoEn = serverTimestamp();
    cambios.canceladoPor = uid;
    batch.delete(doc(db, "ocupados", turno.horarioId));
  }
  batch.update(doc(db, "turnos", turno.id), cambios);
  await batch.commit();
}

export async function turnosDelPaciente(uid) {
  return aLista(await getDocs(query(collection(db, "turnos"), where("pacienteId", "==", uid))));
}

export async function turnosDelMedico(uid, fecha) {
  const q = query(collection(db, "turnos"), where("medicoUid", "==", uid), where("fecha", "==", fecha));
  return aLista(await getDocs(q));
}

export async function turnosDelDia(fecha, medicoId = "") {
  const filtros = [where("fecha", "==", fecha)];
  if (medicoId) filtros.push(where("medicoId", "==", medicoId));
  return aLista(await getDocs(query(collection(db, "turnos"), ...filtros)));
}
