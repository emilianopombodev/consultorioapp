import { useState } from "react";
import { useAuth } from "../context/auth";
import { mensajeError } from "../lib/errores";
import { CAMPOS_EDITABLES, actualizarPerfil } from "../services/usuarios";

const ETIQUETAS = {
  nombre: "Nombre",
  apellido: "Apellido",
  fechaNacimiento: "Fecha de nacimiento",
  telefono: "Teléfono",
  obraSocial: "Obra social / prepaga",
  nroAfiliado: "N.º de afiliado",
};

export default function Perfil() {
  const { perfil } = useAuth();
  const [datos, setDatos] = useState(() => Object.fromEntries(CAMPOS_EDITABLES.map((c) => [c, perfil[c] || ""])));
  const [mensaje, setMensaje] = useState(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    setMensaje(null);
    try {
      await actualizarPerfil(perfil.id, datos);
      setMensaje({ tipo: "ok", texto: "Datos guardados." });
    } catch (err) {
      setMensaje({ tipo: "error", texto: mensajeError(err) });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="tarjeta media">
      <h1>Mi perfil</h1>
      <form onSubmit={guardar} className="formulario columnas">
        <label>
          DNI
          <input value={perfil.dni} disabled />
        </label>
        <label>
          Email
          <input value={perfil.email} disabled />
        </label>
        {CAMPOS_EDITABLES.map((campo) => (
          <label key={campo}>
            {ETIQUETAS[campo]}
            <input
              type={campo === "fechaNacimiento" ? "date" : campo === "telefono" ? "tel" : "text"}
              value={datos[campo]}
              onChange={(e) => setDatos({ ...datos, [campo]: e.target.value })}
              required={["nombre", "apellido", "telefono"].includes(campo)}
            />
          </label>
        ))}
        {mensaje && <p className={`alerta ${mensaje.tipo} completo`}>{mensaje.texto}</p>}
        <button className="boton completo" disabled={guardando}>{guardando ? "Guardando…" : "Guardar cambios"}</button>
      </form>
      <p className="ayuda">Para corregir tu DNI o email, comunicate con el consultorio.</p>
    </div>
  );
}
