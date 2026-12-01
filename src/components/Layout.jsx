import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/auth";
import { cerrarSesion } from "../services/usuarios";

const ENLACES = {
  paciente: [
    ["/profesionales", "Profesionales"],
    ["/turnos/nuevo", "Sacar turno"],
    ["/mis-turnos", "Mis turnos"],
    ["/mis-documentos", "Mis documentos"],
    ["/perfil", "Mi perfil"],
  ],
  medico: [
    ["/agenda", "Mi agenda"],
    ["/turnos/nuevo", "Sacar turno"],
    ["/mis-turnos", "Mis turnos"],
    ["/mis-documentos", "Mis documentos"],
    ["/perfil", "Mi perfil"],
  ],
  secretario: [
    ["/admin/turnos", "Turnos y pacientes"],
    ["/perfil", "Mi perfil"],
  ],
  admin: [
    ["/admin/turnos", "Turnos"],
    ["/admin/medicos", "Médicos"],
    ["/agenda", "Mi agenda"],
    ["/perfil", "Mi perfil"],
  ],
};

export default function Layout() {
  const { usuario, perfil } = useAuth();
  const navigate = useNavigate();

  async function salir() {
    await cerrarSesion();
    navigate("/");
  }

  return (
    <>
      <header className="encabezado">
        <div className="contenedor encabezado-interno">
          <NavLink to="/" className="marca">
            <span className="marca-icono" aria-hidden="true">+</span> Consultorio
          </NavLink>
          <nav className="menu">
            {usuario && perfil ? (
              <>
                {(ENLACES[perfil.rol] || ENLACES.paciente).map(([ruta, texto]) => (
                  <NavLink key={ruta} to={ruta}>{texto}</NavLink>
                ))}
                <button className="boton-link" onClick={salir}>Salir</button>
              </>
            ) : (
              <>
                <NavLink to="/profesionales">Profesionales</NavLink>
                <NavLink to="/login">Ingresar</NavLink>
                <NavLink to="/registro" className="boton chico">Crear cuenta</NavLink>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="contenedor principal">
        <Outlet />
      </main>
      <footer className="pie">
        <div className="contenedor">Consultorio · Turnos online</div>
      </footer>
    </>
  );
}
