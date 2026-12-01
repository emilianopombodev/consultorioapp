import { aISO, formatearFecha, sumarDias } from "../lib/fechas";

export default function SelectorDia({ fecha, onChange }) {
  return (
    <div className="selector-dia">
      <button className="boton secundario chico" onClick={() => onChange(sumarDias(fecha, -1))} aria-label="Día anterior">‹</button>
      <input type="date" value={fecha} onChange={(e) => e.target.value && onChange(e.target.value)} />
      <button className="boton secundario chico" onClick={() => onChange(sumarDias(fecha, 1))} aria-label="Día siguiente">›</button>
      <button className="boton-link" onClick={() => onChange(aISO(new Date()))}>Hoy</button>
      <strong className="selector-dia-texto">{formatearFecha(fecha)}</strong>
    </div>
  );
}
