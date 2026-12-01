import { Navigate } from "react-router-dom";
import { useAuth } from "../context/auth";

/** Redirige a la pantalla principal según el rol. */
export default function Panel() {
  const { perfil } = useAuth();
  const destino = { admin: "/admin/turnos", secretario: "/admin/turnos", medico: "/agenda" }[perfil?.rol] || "/mis-turnos";
  return <Navigate to={destino} replace />;
}
