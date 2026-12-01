import { Link, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import RutaProtegida from "./components/RutaProtegida";
import AdminMedicos from "./pages/admin/AdminMedicos";
import AdminTurnos from "./pages/admin/AdminTurnos";
import Inicio from "./pages/Inicio";
import Login from "./pages/Login";
import Agenda from "./pages/medico/Agenda";
import MisTurnos from "./pages/MisTurnos";
import Panel from "./pages/Panel";
import Perfil from "./pages/Perfil";
import Registro from "./pages/Registro";
import SacarTurno from "./pages/SacarTurno";
import "./App.css";

const protegida = (elemento, roles) => <RutaProtegida roles={roles}>{elemento}</RutaProtegida>;

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="login" element={<Login />} />
        <Route path="registro" element={<Registro />} />

        <Route path="panel" element={protegida(<Panel />)} />
        <Route path="turnos/nuevo" element={protegida(<SacarTurno />)} />
        <Route path="mis-turnos" element={protegida(<MisTurnos />)} />
        <Route path="perfil" element={protegida(<Perfil />)} />

        <Route path="agenda" element={protegida(<Agenda />, ["medico", "admin"])} />

        <Route path="admin/medicos" element={protegida(<AdminMedicos />, ["admin"])} />
        <Route path="admin/turnos" element={protegida(<AdminTurnos />, ["admin"])} />

        <Route
          path="*"
          element={
            <div className="tarjeta angosta centrado">
              <h1>Página no encontrada</h1>
              <Link to="/" className="boton">Volver al inicio</Link>
            </div>
          }
        />
      </Route>
    </Routes>
  );
}
