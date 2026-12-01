import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import PantallaAcceso from "../components/PantallaAcceso";
import { useAuth } from "../context/auth";
import { mensajeError } from "../lib/errores";
import { dniValido, registrarPaciente } from "../services/usuarios";

const INICIAL = {
  nombre: "",
  apellido: "",
  dni: "",
  fechaNacimiento: "",
  telefono: "",
  email: "",
  obraSocial: "",
  nroAfiliado: "",
  password: "",
  password2: "",
};

export default function Registro() {
  const { usuario, perfil } = useAuth();
  const [datos, setDatos] = useState(INICIAL);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (usuario && perfil) return <Navigate to="/panel" replace />;

  const cambiar = (e) => setDatos({ ...datos, [e.target.name]: e.target.value });

  async function enviar(e) {
    e.preventDefault();
    setError("");
    if (!dniValido(datos.dni)) return setError("El DNI debe tener 7 u 8 dígitos (sin puntos).");
    if (datos.password !== datos.password2) return setError("Las contraseñas no coinciden.");
    setEnviando(true);
    try {
      await registrarPaciente(datos);
    } catch (err) {
      setError(mensajeError(err));
      setEnviando(false);
    }
  }

  return (
    <PantallaAcceso amplio titulo="Crear cuenta" subtitulo="Con tu cuenta vas a poder sacar y administrar tus turnos.">
      <form onSubmit={enviar} className="formulario columnas acceso-form">
        <label>
          Nombre
          <input name="nombre" value={datos.nombre} onChange={cambiar} required autoComplete="given-name" />
        </label>
        <label>
          Apellido
          <input name="apellido" value={datos.apellido} onChange={cambiar} required autoComplete="family-name" />
        </label>
        <label>
          DNI
          <input name="dni" value={datos.dni} onChange={cambiar} required inputMode="numeric" placeholder="Sin puntos" maxLength={10} />
        </label>
        <label>
          Fecha de nacimiento
          <input type="date" name="fechaNacimiento" value={datos.fechaNacimiento} onChange={cambiar} required />
        </label>
        <label>
          Teléfono
          <input type="tel" name="telefono" value={datos.telefono} onChange={cambiar} required autoComplete="tel" />
        </label>
        <label>
          Email
          <input type="email" name="email" value={datos.email} onChange={cambiar} required autoComplete="email" />
        </label>
        <label>
          Obra social / prepaga <span className="tenue">(opcional)</span>
          <input name="obraSocial" value={datos.obraSocial} onChange={cambiar} placeholder="Particular" />
        </label>
        <label>
          N.º de afiliado <span className="tenue">(opcional)</span>
          <input name="nroAfiliado" value={datos.nroAfiliado} onChange={cambiar} />
        </label>
        <label>
          Contraseña
          <input type="password" name="password" value={datos.password} onChange={cambiar} required minLength={6} autoComplete="new-password" />
        </label>
        <label>
          Repetir contraseña
          <input type="password" name="password2" value={datos.password2} onChange={cambiar} required minLength={6} autoComplete="new-password" />
        </label>
        {error && <p className="alerta error completo">{error}</p>}
        <button className="boton grande completo" disabled={enviando}>{enviando ? "Creando cuenta…" : "Crear cuenta"}</button>
        <p className="acceso-enlaces completo">
          <span className="tenue">¿Ya tenés cuenta?</span> <Link to="/login">Ingresá</Link>
        </p>
      </form>
    </PantallaAcceso>
  );
}
