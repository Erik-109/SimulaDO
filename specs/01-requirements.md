# 01 — Especificación de Requisitos de Software (SRS): SimulaDO

---

## 1. Identificación del Problema y Contexto

### Problema de Negocio
Los docentes que se preparan para los concursos públicos de **Nombramiento y Ascenso Docente** requieren practicar bajo condiciones reales de evaluación (tiempo limitado, estructura por módulos temáticos, retroalimentación inmediata y acceso a solucionarios). La gestión manual mediante documentos estáticos o formularios genéricos impide:
- Controlar intentos, tiempos límite reales y cierre automático al vencer el plazo.
- Aplicar modalidades de calificación diferenciadas por examen global o por módulo temático.
- Generar rankings y reportes consolidados en PDF/Excel de manera automatizada.
- Gestionar asignaciones masivas por nivel educativo (`inicial`, `primaria`, `secundaria`).

### Objetivo del Sistema
Proveer una plataforma web interactiva (**SimulaDO** / `examen-docente`) que centralice la creación, asignación, rendición cronometrada, calificación automática y reporte de simulacros docentes, garantizando aislamiento de datos por rol y operación serverless de bajo costo.

---

## 2. Actores del Sistema

| Actor | Rol en Firebase Auth (`rol`) | Descripción |
| :--- | :--- | :--- |
| **Administrador** | `admin` | Gestiona usuarios (admins y docentes), crea/edita/publica exámenes y preguntas, realiza asignaciones individuales o masivas, rehabilita intentos, descarga reportes y administra credenciales/reseteo. |
| **Docente** | `docente` | Accede con su celular (9 dígitos) y contraseña, visualiza sus simulacros asignados, rinde evaluaciones con temporizador, revisa resultados, estadísticas y descarga PDFs/solucionarios. |
| **Sistema (Scheduler / Triggers)** | Interno | Ejecuta cierre automático diario de intentos vencidos (`intentosAutoFinalizar`) y mantiene actualizado el ranking materializado (`rankingProjection`). |

---

## 3. Requisitos Funcionales (Formato Dado / Cuando / Entonces)

### RF-01: Autenticación y Control de Acceso
- **Dado** un usuario registrado con estado `activo` en la colección `usuarios` y credenciales válidas en Firebase Auth,
  **Cuando** ingresa su usuario y contraseña en `/login`,
  **Entonces** el sistema verifica su perfil mediante `authMe` y lo redirige a `/admin` (si `rol === 'admin'`) o a `/docente` (si `rol === 'docente'`).
- **Dado** un usuario con estado `inactivo` o sin rol asignado,
  **Cuando** intenta acceder a una ruta protegida o invocar una Cloud Function,
  **Entonces** el sistema deniega el acceso mediante `roleGuard` en frontend y `getActor()` en backend.

### RF-02: Gestión de Usuarios y Perfiles (`usuarios`)
- **Dado** un administrador autenticado,
  **Cuando** crea un docente mediante `usuariosCrear`,
  **Entonces** el sistema valida que el celular cumpla `/^9\d{8}$/`, que el nivel sea `inicial`, `primaria` o `secundaria`, asigna un ID `USR-AAAA-NNNN` y crea la cuenta en Firebase Auth con custom claims `{ rol, usuarioId }`.
- **Dado** un administrador en `/admin/configuracion`,
  **Cuando** actualiza su usuario o contraseña tras reautenticarse,
  **Entonces** `authCambiarCredencialesAdmin` actualiza sus credenciales en Auth y Firestore.

### RF-03: Gestión de Exámenes, Módulos y Preguntas (`examenes`)
- **Dado** un administrador en `/admin/examenes/:examenId`,
  **Cuando** configura un examen (`examenesCrear` / `examenesActualizar`),
  **Entonces** define `nombre`, `descripcion`, `fechaApertura`, `duracionMinutos` (> 0), `numIntentos` (>= 1), `urlExamen`, `urlSolucionario` y `modalidadPuntaje` (`examen` con `constanteExamen > 0` o `modulo`).
- **Dado** un administrador agregando preguntas (`preguntasGuardar`),
  **Cuando** guarda una pregunta en un módulo,
  **Entonces** el sistema valida que exista un enunciado no vacío y **exactamente una** alternativa marcada con `esCorrecta: true`.
- **Dado** un examen en estado `borrador` o `terminado`,
  **Cuando** el administrador solicita cambiar su estado a `publicado` (`examenesCambiarEstado`),
  **Entonces** el sistema verifica que el examen tenga al menos un módulo (`Examen.puedePublicarse`) antes de habilitarlo para asignación.

### RF-04: Asignación de Simulacros (`asignacion`)
- **Dado** un examen en estado `publicado`,
  **Cuando** el administrador ejecuta `asignacionesAsignar` o `asignacionesAsignarMasivo`,
  **Entonces** crea documentos en `asignaciones` (`ASG-AAAA-NNNN`) para los docentes activos y reporta omisiones (`ya_asignado`, `usuario_inactivo`).
- **Dado** un docente con intentos agotados o vencidos,
  **Cuando** el administrador ejecuta `asignacionesRehabilitarExamen`,
  **Entonces** se habilita un nuevo margen o extensión de minutos para el docente.

### RF-05: Rendición de Simulacro y Temporizador (`intentos`)
- **Dado** un docente con una asignación activa y disponible en su panel (`intentosListarDocente`),
  **Cuando** inicia un simulacro (`intentosIniciar`),
  **Entonces** el sistema crea un intento en estado `enProceso` con `fechaInicio` y `tiempoLimite = fechaInicio + duracionMinutos`.
- **Dado** un intento en estado `enProceso`,
  **Cuando** el docente selecciona una alternativa en `/docente/intento/:intentoId`,
  **Entonces** el sistema persiste la respuesta en `intentos/{intentoId}/respuestas` mediante `intentosGuardarRespuesta`.
- **Dado** un intento cuyo `tiempoLimite` ha expirado,
  **Cuando** el docente finaliza por tiempo (`motivo: "tiempo"`), consulta superficies de lectura (`CerrarIntentosVencidos`) o se ejecuta el job diario `intentosAutoFinalizar`,
  **Entonces** el sistema cierra automáticamente el intento con estado `finalizado`.

### RF-06: Calificación Automática y Revisión (`intentos`)
- **Dado** un intento que pasa a estado `finalizado` (`intentosFinalizar`),
  **Cuando** `calcularResultado` procesa las respuestas registradas,
  **Entonces** calcula `correctas`, `incorrectas`, `noRespondidas` y `puntaje` (`correctas * constanteExamen` o `Σ(correctas_modulo * constante_modulo)` sin descuento por error).
- **Dado** un intento `finalizado`,
  **Cuando** el docente accede a `/docente/revision/:intentoId` (`resultadosRevisar`),
  **Entonces** visualiza el resumen estadístico, el detalle de respuestas correctas/incorrectas y los enlaces a PDF/solucionario.

### RF-07: Reportes, Rankings y Reseteo (`reportes`, `sistema`)
- **Dado** un administrador en `/admin/reportes`,
  **Cuando** solicita `reportesDocentes`, `reportesRanking` (en `pdf` o `xlsx`) o `reportesExamenPdf`,
  **Entonces** las Cloud Functions `onRequest` validan el Bearer ID Token, consultan el read model `intentosRanking/{examenId}` (con fallback) y devuelven el archivo binario generado.

---

## 4. Requisitos No Funcionales (RNF)

| Código | Categoría | Especificación | Evidencia / Implementación |
| :--- | :--- | :--- | :--- |
| **RNF-01** | Seguridad | Acceso a Firestore denegado por defecto para clientes; autorización basada en Custom Claims (`rol`, `usuarioId`) verificada en cada Function. | `backend/firestore.rules`, `backend/src/platform/http.ts` |
| **RNF-02** | Trazabilidad | Auditoría obligatoria (`usuarioCreacionId`, `fechaCreacion`, `usuarioModificacionId`, `fechaModificacion`, `eliminado`) e IDs ordenables `PREFIJO-AAAA-NNNN`. | `audit-fields.ts`, `id-generator.ts` |
| **RNF-03** | Costo / Eficiencia | Escalamiento a cero (`minInstances: 0`) en Cloud Functions v2 con `memory: 256MiB` (`512MiB` en PDF) y `concurrency: 80`. | `backend/src/index.ts`, `GUIA_DESPLIEGUE_PROD_COSTO_CERO.md` |
| **RNF-04** | Mantenibilidad | Separación estricta de fronteras DDD verificada estáticamente en cada build/lint. | `backend/.dependency-cruiser.cjs` |
| **RNF-05** | Disponibilidad Horaria | Zona horaria de negocio fijada en `America/Lima` para cierres automáticos programados. | `backend/src/modules/intentos/api/intentos-scheduler.ts` |
