import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../../firebase";
import { mensajeError } from "../../lib/errores";
import { DIAS, resumenHorarios } from "../../lib/fechas";
import { guardarMedico, listarMedicos } from "../../services/medicos";

const VACIO = {
  nombre: "",
  apellido: "",
  especialidad: "",
  matricula: "",
  duracionTurno: 20,
  activo: true,
  horarios: [{ dia: 1, desde: "09:00", hasta: "13:00" }],
  ausencias: [],
};

export default function AdminMedicos() {
  const [medicos, setMedicos] = useState(null);
  const [recargar, setRecargar] = useState(0);
  const [editando, setEditando] = useState(null); // { id, uidAnterior, datos, dniCuenta }
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    listarMedicos().then(setMedicos).catch((e) => setError(mensajeError(e)));
  }, [recargar]);

  async function editar(medico) {
    setError("");
    if (!medico) {
      setEditando({ id: null, uidAnterior: null, datos: structuredClone(VACIO), dniCuenta: "" });
      return;
    }
    let dniCuenta = "";
    if (medico.uid) {
      const snap = await getDoc(doc(db, "usuarios", medico.uid)).catch(() => null);
      dniCuenta = snap?.exists() ? snap.data().dni : "";
    }
    const { id, uid, ...resto } = medico;
    setEditando({
      id,
      uidAnterior: uid || null,
      dniCuenta,
      datos: { ...structuredClone(VACIO), ...structuredClone({ ...resto, actualizado: undefined }) },
    });
  }

  const set = (campo, valor) => setEditando((e) => ({ ...e, datos: { ...e.datos, [campo]: valor } }));
  const setItem = (lista, i, campo, valor) =>
    set(lista, editando.datos[lista].map((item, j) => (j === i ? { ...item, [campo]: valor } : item)));
  const agregar = (lista, item) => set(lista, [...editando.datos[lista], item]);
  const quitar = (lista, i) => set(lista, editando.datos[lista].filter((_, j) => j !== i));

  async function guardar(e) {
    e.preventDefault();
    setError("");
    setGuardando(true);
    try {
      await guardarMedico(editando.id, editando.datos, editando.dniCuenta, editando.uidAnterior);
      setEditando(null);
      setRecargar((n) => n + 1);
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  }

  if (editando) {
    const d = editando.datos;
    return (
      <form onSubmit={guardar} className="tarjeta">
        <h1>{editando.id ? "Editar profesional" : "Nuevo profesional"}</h1>
        <div className="formulario columnas">
          <label>Nombre<input value={d.nombre} onChange={(e) => set("nombre", e.target.value)} required /></label>
          <label>Apellido<input value={d.apellido} onChange={(e) => set("apellido", e.target.value)} required /></label>
          <label>Especialidad<input value={d.especialidad} onChange={(e) => set("especialidad", e.target.value)} required placeholder="Ej: Clínica médica" /></label>
          <label>Matrícula<input value={d.matricula} onChange={(e) => set("matricula", e.target.value)} required /></label>
          <label>
            Duración del turno (minutos)
            <input type="number" min={5} max={180} step={5} value={d.duracionTurno} onChange={(e) => set("duracionTurno", e.target.value)} required />
          </label>
          <label>
            DNI de su cuenta de usuario <span className="tenue">(opcional, para que vea su agenda)</span>
            <input value={editando.dniCuenta} onChange={(e) => setEditando({ ...editando, dniCuenta: e.target.value })} inputMode="numeric" />
          </label>
          <label className="check-linea completo">
            <input type="checkbox" checked={d.activo} onChange={(e) => set("activo", e.target.checked)} />
            Activo (visible para sacar turnos)
          </label>
        </div>

        <h2>Horarios de atención</h2>
        {d.horarios.map((h, i) => (
          <div key={i} className="fila-editor">
            <select value={h.dia} onChange={(e) => setItem("horarios", i, "dia", Number(e.target.value))}>
              {DIAS.map((nombre, n) => <option key={n} value={n}>{nombre}</option>)}
            </select>
            <input type="time" value={h.desde} onChange={(e) => setItem("horarios", i, "desde", e.target.value)} required />
            <span>a</span>
            <input type="time" value={h.hasta} onChange={(e) => setItem("horarios", i, "hasta", e.target.value)} required />
            <button type="button" className="boton-link peligro" onClick={() => quitar("horarios", i)}>Quitar</button>
          </div>
        ))}
        <button type="button" className="boton secundario chico" onClick={() => agregar("horarios", { dia: 1, desde: "09:00", hasta: "13:00" })}>
          + Agregar franja
        </button>

        <h2>Ausencias, vacaciones y feriados</h2>
        {d.ausencias.length === 0 && <p className="tenue chico">Sin ausencias cargadas.</p>}
        {d.ausencias.map((a, i) => (
          <div key={i} className="fila-editor">
            <input type="date" value={a.desde} onChange={(e) => setItem("ausencias", i, "desde", e.target.value)} required />
            <span>a</span>
            <input type="date" value={a.hasta} onChange={(e) => setItem("ausencias", i, "hasta", e.target.value)} required />
            <input value={a.motivo || ""} onChange={(e) => setItem("ausencias", i, "motivo", e.target.value)} placeholder="Motivo" />
            <button type="button" className="boton-link peligro" onClick={() => quitar("ausencias", i)}>Quitar</button>
          </div>
        ))}
        <button type="button" className="boton secundario chico" onClick={() => agregar("ausencias", { desde: "", hasta: "", motivo: "" })}>
          + Agregar ausencia
        </button>
        <p className="tenue chico">Las ausencias bloquean turnos nuevos; los turnos ya reservados en esas fechas hay que cancelarlos desde “Turnos”.</p>

        {error && <p className="alerta error">{error}</p>}
        <div className="acciones">
          <button className="boton" disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</button>
          <button type="button" className="boton secundario" onClick={() => setEditando(null)}>Volver</button>
        </div>
      </form>
    );
  }

  return (
    <>
      <div className="titulo-con-accion">
        <h1>Profesionales</h1>
        <button className="boton" onClick={() => editar(null)}>+ Nuevo profesional</button>
      </div>
      {error && <p className="alerta error">{error}</p>}
      {!medicos && !error && <p className="cargando">Cargando…</p>}
      {medicos?.length === 0 && <p className="vacio">Todavía no cargaste profesionales.</p>}
      {medicos?.length > 0 && (
        <table className="tabla">
          <thead>
            <tr><th>Profesional</th><th>Especialidad</th><th>Horarios</th><th>Turno</th><th>Cuenta</th><th>Estado</th><th></th></tr>
          </thead>
          <tbody>
            {medicos.map((m) => (
              <tr key={m.id} className={m.activo ? "" : "atenuada"}>
                <td><strong>{m.apellido}, {m.nombre}</strong><br /><span className="tenue chico">Mat. {m.matricula}</span></td>
                <td>{m.especialidad}</td>
                <td className="chico">{resumenHorarios(m) || "—"}</td>
                <td>{m.duracionTurno} min</td>
                <td>{m.uid ? "Vinculada" : <span className="tenue">—</span>}</td>
                <td>{m.activo ? "Activo" : "Inactivo"}</td>
                <td><button className="boton secundario chico" onClick={() => editar(m)}>Editar</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
