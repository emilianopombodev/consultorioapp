import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "../firebase";
import { AuthContext } from "./auth";

export default function AuthProvider({ children }) {
  const [estado, setEstado] = useState({ usuario: null, perfil: null, cargando: true });

  useEffect(() => {
    let dejarDeEscucharPerfil = () => {};

    const dejarDeEscucharAuth = onAuthStateChanged(auth, (usuario) => {
      dejarDeEscucharPerfil();
      if (!usuario) {
        setEstado({ usuario: null, perfil: null, cargando: false });
        return;
      }
      setEstado({ usuario, perfil: null, cargando: true });
      // Se escucha el perfil en tiempo real: durante el registro el documento
      // se crea un instante después que la cuenta, y el admin puede cambiar el rol.
      dejarDeEscucharPerfil = onSnapshot(
        doc(db, "usuarios", usuario.uid),
        (snap) =>
          setEstado({ usuario, perfil: snap.exists() ? { id: snap.id, ...snap.data() } : null, cargando: false }),
        () => setEstado({ usuario, perfil: null, cargando: false }),
      );
    });

    return () => {
      dejarDeEscucharPerfil();
      dejarDeEscucharAuth();
    };
  }, []);

  return <AuthContext.Provider value={estado}>{children}</AuthContext.Provider>;
}
