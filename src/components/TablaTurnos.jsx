import EstadoTurno from "./EstadoTurno";

/** Tabla de turnos de un día, usada en la agenda del médico y en el panel del admin. */
export default function TablaTurnos({ turnos, onCambiarEstado, onVerPaciente, mostrarMedico = false }) {
  if (turnos.length === 0) return <p className="vacio">No hay turnos para este día.</p>;

  return (
    <table className="tabla">
      <thead>
        <tr>
          <th>Hora</th>
          {mostrarMedico && <th>Profesional</th>}
          <th>Paciente</th>
          <th>DNI</th>
          <th>Contacto / Obra social</th>
          <th>Motivo</th>
          <th>Estado</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        {turnos.map((t) => (
          <tr key={t.id} className={t.estado === "cancelado" ? "atenuada" : ""}>
            <td><strong>{t.hora}</strong></td>
            {mostrarMedico && <td>{t.medicoNombre}</td>}
            <td>{t.pacienteNombre}</td>
            <td>{t.pacienteDni}</td>
            <td className="chico">
              {t.pacienteTelefono}
              {t.pacienteObraSocial && <><br /><span className="tenue">{t.pacienteObraSocial}</span></>}
            </td>
            <td className="chico">{t.motivo}</td>
            <td><EstadoTurno estado={t.estado} /></td>
            <td className="acciones-fila">
              {onVerPaciente && (
                <button className="boton-link chico" onClick={() => onVerPaciente(t)}>Ficha</button>
              )}
              {t.estado !== "cancelado" && (
                <>
                  {t.estado !== "atendido" && (
                    <button className="boton chico" onClick={() => onCambiarEstado(t, "atendido")}>Atendido</button>
                  )}
                  {t.estado !== "ausente" && (
                    <button className="boton secundario chico" onClick={() => onCambiarEstado(t, "ausente")}>Ausente</button>
                  )}
                  {t.estado === "reservado" && (
                    <button className="boton peligro chico" onClick={() => onCambiarEstado(t, "cancelado")}>Cancelar</button>
                  )}
                </>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
