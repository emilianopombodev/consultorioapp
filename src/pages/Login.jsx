import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/auth";
import { mensajeError } from "../lib/errores";
import { iniciarSesion, recuperarContrasena } from "../services/usuarios";

export default function Login() {
  const { usuario, perfil } = useAuth();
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

  return (
    <div className="tarjeta angosta">
      <h1>Ingresar</h1>
      <form onSubmit={enviar} className="formulario">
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
        <button className="boton" disabled={enviando}>{enviando ? "Ingresando…" : "Ingresar"}</button>
        <button type="button" className="boton-link" onClick={olvide}>Olvidé mi contraseña</button>
      </form>
      <p className="ayuda">¿No tenés cuenta? <Link to="/registro">Registrate con tu DNI</Link></p>
    </div>
  );
}
