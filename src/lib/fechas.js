// Utilidades de fechas y cálculo de horarios. Las fechas se manejan como
// strings "YYYY-MM-DD" y las horas como "HH:mm" (hora local del navegador).

export const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

/** Cuántos días hacia adelante se pueden sacar turnos. */
export const DIAS_A_FUTURO = 30;

/** Horas mínimas de anticipación para que un paciente cancele (debe coincidir con firestore.rules). */
export const HORAS_MIN_CANCELACION = 2;

const pad = (n) => String(n).padStart(2, "0");

export function aISO(fecha) {
  return `${fecha.getFullYear()}-${pad(fecha.getMonth() + 1)}-${pad(fecha.getDate())}`;
}

export function deISO(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function sumarDias(iso, dias) {
  const d = deISO(iso);
  d.setDate(d.getDate() + dias);
  return aISO(d);
}

export function aMinutos(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function deMinutos(minutos) {
  return `${pad(Math.floor(minutos / 60))}:${pad(minutos % 60)}`;
}

/** Date local correspondiente a una fecha y hora. */
export function fechaHora(fecha, hora) {
  const d = deISO(fecha);
  const [h, m] = hora.split(":").map(Number);
  d.setHours(h, m, 0, 0);
  return d;
}

export function formatearFecha(iso, opciones = { weekday: "long", day: "numeric", month: "long" }) {
  const texto = deISO(iso).toLocaleDateString("es-AR", opciones);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function estaAusente(medico, fecha) {
  return (medico.ausencias || []).some((a) => a.desde && a.hasta && fecha >= a.desde && fecha <= a.hasta);
}

/** Todos los horarios de atención de un médico para una fecha (sin descontar ocupados). */
export function horariosDelDia(medico, fecha) {
  if (!medico || !medico.activo || estaAusente(medico, fecha)) return [];
  const dia = deISO(fecha).getDay();
  const duracion = Number(medico.duracionTurno) || 20;
  const horarios = new Set();
  for (const franja of medico.horarios || []) {
    if (Number(franja.dia) !== dia || !franja.desde || !franja.hasta) continue;
    const fin = aMinutos(franja.hasta);
    for (let t = aMinutos(franja.desde); t + duracion <= fin; t += duracion) {
      horarios.add(deMinutos(t));
    }
  }
  return [...horarios].sort();
}

/** Próximos días (desde `desde`, inclusive) en los que el médico atiende. */
export function diasDeAtencion(medico, desde, cantidad = DIAS_A_FUTURO) {
  const dias = [];
  for (let i = 0; i < cantidad; i++) {
    const fecha = sumarDias(aISO(desde), i);
    if (horariosDelDia(medico, fecha).length > 0) dias.push(fecha);
  }
  return dias;
}

/** Resumen legible de los días de atención, ej. "Lunes 09:00–13:00 · Jueves 15:00–19:00". */
export function resumenHorarios(medico) {
  return [...(medico.horarios || [])]
    .sort((a, b) => Number(a.dia) - Number(b.dia) || a.desde.localeCompare(b.desde))
    .map((f) => `${DIAS[Number(f.dia)]} ${f.desde}–${f.hasta}`)
    .join(" · ");
}

/** ID determinístico del horario: evita que dos pacientes reserven el mismo turno. */
export function idHorario(medicoId, fecha, hora) {
  return `${medicoId}_${fecha}_${hora.replace(":", "")}`;
}
