import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import PantallaAcceso from "../components/PantallaAcceso";
import { useAuth } from "../context/auth";
import { mensajeError } from "../lib/errores";
import { iniciarSesion, recuperarContrasena } from "../services/usuarios";

export default function Login() {
  const { usuario, perfil, cargando } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (usuario && perfil) return <Navigate to={location.state?.desde || "/panel"} replace />;

  async function enviar(e) {
    e.preventDefault();
    setError("");
    setAviso("");
    setEnviando(true);
    try {
      await iniciarSesion(email, password);
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setEnviando(false);
    }
  }

  async function olvide() {
    setError("");
    setAviso("");
    if (!email) {
      setError("Escribí tu email y volvé a tocar “Olvidé mi contraseña”.");
      return;
    }
    try {
      await recuperarContrasena(email);
      setAviso("Te enviamos un email para restablecer la contraseña.");
    } catch (err) {
      setError(mensajeError(err));
    }
  }

  // Mientras se resuelve la sesión guardada no mostramos el formulario (evita un parpadeo antes de ir al panel).
  if (cargando && !enviando) return <p className="cargando acceso-cargando">Cargando…</p>;

  return (
    <PantallaAcceso titulo="Turnos" subtitulo="Sistema de reservas de turnos online">
      <form onSubmit={enviar} className="formulario acceso-form">
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label>
          Contraseña
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </label>
        {error && <p className="alerta error">{error}</p>}
        {aviso && <p className="alerta ok">{aviso}</p>}
        <button className="boton grande" disabled={enviando}>{enviando ? "Ingresando…" : "Ingresar"}</button>
        <div className="acceso-enlaces">
          <Link to="/registro">Registrarse</Link>
          <button type="button" className="boton-link" onClick={olvide}>Olvidé mi contraseña</button>
        </div>
      </form>
    </PantallaAcceso>
  );
}
