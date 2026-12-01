import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/auth";
import { cerrarSesion } from "../services/usuarios";

/** Exige sesión iniciada y, opcionalmente, alguno de los roles indicados. */
export default function RutaProtegida({ roles, children }) {
  const { usuario, perfil, cargando } = useAuth();
  const location = useLocation();

  if (cargando) return <p className="cargando">Cargando…</p>;
  if (!usuario) return <Navigate to="/login" replace state={{ desde: location.pathname + location.search }} />;
  if (!perfil) {
    return (
      <div className="tarjeta angosta">
        <h2>Cuenta incompleta</h2>
        <p>Tu cuenta no tiene un perfil asociado. Comunicate con el consultorio.</p>
        <button className="boton secundario" onClick={cerrarSesion}>Cerrar sesión</button>
      </div>
    );
  }
  if (roles && !roles.includes(perfil.rol)) return <Navigate to="/" replace />;
  return children;
}
