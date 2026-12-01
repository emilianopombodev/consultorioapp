# Consultorio — Turnos online

Web para consultorios médicos: los pacientes se registran con su DNI y sacan turnos con los profesionales de la cartera. Los médicos ven su agenda y el consultorio (admin) administra profesionales, horarios y turnos.

**Stack:** React 19 + Vite + React Router, Firebase Authentication (email y contraseña), Cloud Firestore y Firebase Hosting.

## Puesta en marcha

1. Instalar dependencias (se agregaron `firebase` y `react-router-dom`):
   ```bash
   npm install
   ```
2. En la consola de Firebase del proyecto:
   - **Authentication → Sign-in method:** habilitar *Correo electrónico/contraseña*.
   - **Firestore Database:** crear la base (modo producción).
3. Publicar las reglas de seguridad (`firestore.rules`):
   ```bash
   firebase deploy --only firestore:rules
   ```
4. Levantar en desarrollo: `npm run dev`.

Todo funciona en el plan gratuito (Spark): no se usa Firebase Storage, que exige el plan Blaze.

> ⚠️ `.firebaserc` apunta a `consultorioapp-1738`, pero `src/firebase.js` usa la configuración de `consultoriov1`. Tienen que ser el mismo proyecto.

### Crear el primer administrador

1. Registrarse normalmente desde la web.
2. En la consola de Firebase → Firestore → `usuarios/{uid}` de esa cuenta, cambiar `rol` de `"paciente"` a `"admin"`.

Desde ahí, el admin carga los profesionales en **Médicos**.

### Dar acceso a un médico

El médico se registra en la web como cualquier paciente. Después, el admin edita al profesional y completa **"DNI de su cuenta de usuario"**. Eso vincula la cuenta y le asigna el rol `medico`, con lo que ve **Mi agenda**.

### Dar acceso a un secretario/a

La persona se registra en la web. El admin la busca por DNI en **Turnos**, y en la ficha cambia el **Rol de la cuenta** a *Secretario/a*.

## Roles y pantallas

| Rol | Pantallas |
|---|---|
| Público | Ingresar (página principal), Crear cuenta, Profesionales |
| Paciente | Sacar turno, Mis turnos (con cancelación), Mis documentos (ver y descargar), Mi perfil |
| Secretario/a | Turnos del día de todos los profesionales (marcar atendido / ausente / cancelar), ficha del paciente para verificar datos en recepción, carga de documentos (recetas, estudios, notas; hasta 6 por vez, sin límite total) |
| Médico | Mi agenda (por día; marcar atendido / ausente / cancelar), y también puede sacar turnos como paciente |
| Admin | Todo lo de secretaría, más alta y edición de profesionales, horarios y ausencias, y asignación de roles |

## Modelo de datos (Firestore)

| Colección | Contenido |
|---|---|
| `usuarios/{uid}` | `dni`, `nombre`, `apellido`, `fechaNacimiento`, `telefono`, `email`, `obraSocial`, `nroAfiliado`, `rol` |
| `dnis/{dni}` | `{ uid }`. Garantiza que el DNI sea único. |
| `medicos/{id}` | `nombre`, `apellido`, `especialidad`, `matricula`, `duracionTurno` (min), `activo`, `horarios: [{dia 0-6, desde, hasta}]`, `ausencias: [{desde, hasta, motivo}]`, `uid` (cuenta vinculada) |
| `turnos/{id}` | médico, paciente (datos copiados para la agenda), `fecha`, `hora`, `inicio`, `motivo`, `estado` (`reservado` / `atendido` / `ausente` / `cancelado`), `horarioId` |
| `ocupados/{medicoId_fecha_HHmm}` | `{ medicoId, fecha, hora, turnoId }`. Candado del horario, sin datos personales. |
| `documentos/{id}` | `pacienteId`, `tipo` (`receta` / `estudio` / `nota` / `otro`), `titulo`, `descripcion`, profesional, quién lo subió, `archivo: { nombre, tipoMime, compresion, tamano, tamanoGuardado, partes }`. |
| `documentos/{id}/partes/{n}` | `{ pacienteId, n, datos }`: el archivo comprimido, partido en trozos binarios de hasta 900 KB. |

### Documentos guardados en Firestore

Para no depender de Firebase Storage (plan pago), los archivos se guardan dentro de Firestore:

1. **Se comprimen en el navegador** (`src/lib/compresion.js`): las imágenes se achican a 2000 px y se pasan a JPEG (suelen quedar 5-10 veces más livianas); los PDF se comprimen con gzip solo si ahorra espacio.
2. **Se parten en trozos** de 900 KB (Firestore admite documentos de hasta 1 MiB) y se guardan como datos binarios (`Bytes`, sin el 33 % extra de base64), junto con los metadatos en un único batch.
3. Al ver o descargar, se juntan las partes y se descomprimen.

Límites: hasta 6 archivos por carga; cada uno hasta ~5 MB ya comprimido (PDF de hasta 5 MB, imágenes de hasta 25 MB antes de comprimir). El plan gratuito de Firestore tiene **1 GiB en total** para todos los datos: con recetas en PDF (~200 KB) o fotos comprimidas (~400 KB) entran unos miles de documentos. Si se llena, conviene migrar a Firebase Storage.

**Cómo se evita el doble turno:** al reservar, en una transacción se crea `ocupados/{medicoId_fecha_HHmm}`. Como ese ID es único por horario, una segunda reserva del mismo horario falla. Al cancelar se borra ese documento y el horario vuelve a quedar libre.

Los horarios libres se calculan en el navegador con los horarios del médico, sacando ausencias, horarios ocupados y horas ya pasadas (`src/lib/fechas.js`).

## Configuración

En `src/lib/fechas.js`:
- `DIAS_A_FUTURO` (30): cuántos días hacia adelante se pueden reservar.
- `HORAS_MIN_CANCELACION` (2): anticipación mínima para que el paciente cancele. Si se cambia, hay que actualizar también `duration.value(2, 'h')` en `firestore.rules`.

## Estructura

```
src/
  firebase.js            inicialización (auth, db)
  context/               sesión + perfil del usuario (useAuth)
  services/              acceso a Firestore: usuarios, medicos, turnos
  lib/                   fechas/horarios y mensajes de error
  components/            Layout, RutaProtegida, TablaTurnos, SelectorDia, EstadoTurno
  pages/                 Inicio, Login, Registro, SacarTurno, MisTurnos, Perfil
    medico/Agenda.jsx
    admin/AdminMedicos.jsx, admin/AdminTurnos.jsx
firestore.rules          reglas de seguridad
```

## Pendientes / ideas

- Recordatorios por email o WhatsApp (requiere Cloud Functions).
- Que el admin pueda reservar turnos en nombre de un paciente (turnos telefónicos).
- Si se cambia la cuenta vinculada a un médico, los turnos ya existentes siguen asociados a la cuenta anterior.
