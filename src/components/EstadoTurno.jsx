const TEXTOS = {
  reservado: "Reservado",
  atendido: "Atendido",
  ausente: "Ausente",
  cancelado: "Cancelado",
};

export default function EstadoTurno({ estado }) {
  return <span className={`estado estado-${estado}`}>{TEXTOS[estado] || estado}</span>;
}
