import { createContext, useContext } from "react";

export const AuthContext = createContext(null);

/** { usuario, perfil, cargando } — perfil es el documento usuarios/{uid} (incluye `rol`). */
export function useAuth() {
  return useContext(AuthContext);
}
