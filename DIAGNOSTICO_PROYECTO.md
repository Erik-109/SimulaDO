# Diagnóstico Técnico del Proyecto: SimulaDO (`examen-docente`)

---

## 1. Resumen general y stack tecnológico

### Nombre del proyecto y propósito funcional
- **Nombre del repositorio / proyecto:** `SimulaDO` (paquetes internos `examen-docente-backend` y `frontend` / `examen-docente`).
- **Propósito funcional real (inferido del código):** Plataforma web integral para la gestión, asignación y rendición de simulacros de examen docente (orientada a concursos de Nombramiento y Ascenso). Permite a los **Administradores** gestionar usuarios docentes y administradores, crear/editar exámenes con módulos, preguntas enriquecidas con imágenes y alternativas, digitalizar exámenes desde PDF mediante un extractor local, asignar simulacros de forma individual o masiva, y exportar reportes (PDF/Excel) y rankings; y a los **Docentes** rendir los simulacros asignados con temporizador en tiempo real, autoguardado de respuestas, calificación automática (por constante global de examen o por módulo) y revisión posterior de resultados y solucionarios.

### Stack tecnológico (versiones exactas del repositorio)

| Capa | Tecnología / Librería | Versión exacta (`package.json`) | Notas de implementación |
| :--- | :--- | :--- | :--- |
| **Entorno de ejecución** | Node.js | `22` (`engines.node`) | Backend y tooling Angular |
| **Gestor de paquetes** | npm | `11.12.1` (`frontend/package.json`) | Workspaces separados (`backend/`, `frontend/`) |
| **Lenguaje** | TypeScript | `^5.6.0` (backend) / `~6.0.2` (frontend) | Strict mode |
| **Frontend Framework** | Angular (`@angular/core`, `router`, `forms`, `common`) | `^22.2.0` | Standalone components, Signals, Zoneless |
| **Estilos / UI** | Tailwind CSS + `@tailwindcss/postcss` | `^4.3.3` | Tokens CSS en `frontend/src/styles.css` |
| **Editor enriquecido** | `ngx-quill` + `quill` | `^31.0.1` / `^2.0.3` | Edición de enunciados con formato HTML |
| **SDK Cliente Cloud** | `firebase` (JS SDK) | `^12.19.0` | Auth, Functions (`httpsCallable`), Storage |
| **Backend Serverless** | `firebase-functions` (v2) + `firebase-admin` | `^7.4.0` / `^14.5.0` | Cloud Functions v2 (`onCall`, `onRequest`, `onSchedule`, `onDocumentWritten`) |
| **Servidor local dev** | `express` + `cors` | `^5.3.0` / `^2.8.6` | `backend/src/dev-server.ts` en puerto `3000` |
| **Validación** | `zod` | `^4.6.5` | Validación de entradas en controllers |
| **Generación de reportes** | `pdfkit` / `exceljs` | `^0.20.2` / `^4.4.0` | Exportación de exámenes, solucionarios, docentes y rankings |
| **Base de datos y Storage** | Google Cloud Firestore + Firebase Storage | N/A (servicios gestionados) | Reglas deny-by-default en Firestore; acceso vía Admin SDK |
| **Testing & Arquitectura** | `jest` + `ts-jest` / `dependency-cruiser` | `^30.5.2` / `^29.4.14` / `^18.5.0` | Pruebas unitarias en `backend/` y validación de fronteras DDD |

### Árbol de directorios principal (hasta 3 niveles)

```text
SimulaDO/
├── .gitignore
├── Base Sistema - Simulacros.md
├── README.md
├── backend/
│   ├── .dependency-cruiser.cjs
│   ├── .firebaserc
│   ├── .gitignore
│   ├── GUIA_DESPLIEGUE_PROD_COSTO_CERO.md
│   ├── README.md
│   ├── firebase.json
│   ├── firestore.indexes.json
│   ├── firestore.rules
│   ├── jest.config.cjs
│   ├── package-lock.json
│   ├── package.json
│   ├── storage.cors.json
│   ├── storage.rules
│   ├── tsconfig.json
│   ├── scripts/
│   │   ├── check-fb.cjs
│   │   ├── copy-frontend.js
│   │   └── seed-admin.js
│   └── src/
│       ├── dev-server.ts
│       ├── index.ts
│       ├── assets/
│       ├── modules/          (asignacion, examenes, intentos, reportes, sistema, usuarios)
│       ├── platform/         (di.ts, firebase.ts, http.ts, logger.ts)
│       └── shared/           (infrastructure/, kernel/)
├── frontend/
│   ├── .editorconfig
│   ├── .gitignore
│   ├── .postcssrc.json
│   ├── .prettierrc
│   ├── README.md
│   ├── angular.json
│   ├── package-lock.json
│   ├── package.json
│   ├── tsconfig.app.json
│   ├── tsconfig.json
│   ├── tsconfig.spec.json
│   ├── .vscode/
│   ├── public/
│   │   ├── favicon.ico
│   │   ├── icon.png
│   │   └── logo.png
│   └── src/
│       ├── index.html
│       ├── main.ts
│       ├── styles.css
│       ├── app/              (core/, features/, shared/, app.*)
│       ├── assets/           (icon.png, logo.png)
│       └── environments/     (environment*.ts)
└── problem-based-srs/
    ├── SKILL.md
    └── reference/            (12 archivos de referencia metodológica SRS)
```

---

## 2. Análisis funcional y módulos detectados

### Funcionalidades reales implementadas

1. **Autenticación y Control de Acceso (`usuarios` + `auth-guard.ts`):**
   - Login único por usuario/contraseña usando email interno derivado (`<usuario>@examen-docente.app`; para docentes el usuario es su celular de 9 dígitos).
   - Custom Claims en Firebase Auth (`rol`: `admin` | `docente`, `usuarioId`).
   - Cambio de credenciales del administrador activo (`authCambiarCredencialesAdmin`) con reautenticación previa en cliente.
   - Guards de ruta (`roleGuard('admin')`, `roleGuard('docente')`) y verificación de estado `activo`.

2. **Gestión de Usuarios (`usuarios`):**
   - CRUD completo de administradores y docentes: creación, listado paginado con filtros (`rol`, `estado`, `texto`), obtención, actualización, cambio de estado (`activo`/`inactivo`), eliminación lógica (soft delete) y restauración.
   - Validación de reglas de dominio: celular peruano (`/^9\d{8}$/`) y nivel (`inicial`, `primaria`, `secundaria`) obligatorios para docentes.

3. **Gestión de Exámenes / Simulacros (`examenes`):**
   - Ciclo de vida con estados `borrador`, `terminado` y `publicado` (solo publicable si tiene al menos un módulo).
   - Configuración de atributos: nombre, descripción, fecha de apertura, duración en minutos, número de intentos (`numIntentos`), URL externa de PDF del examen y del solucionario.
   - Dos modalidades de puntaje: `examen` (constante única `constanteExamen`) o `modulo` (constante diferenciada por cada módulo).
   - Gestión de módulos (`modulosGuardar`) y preguntas (`preguntasGuardar`, `preguntasEliminar`) con enunciado enriquecido, imágenes en Firebase Storage y alternativas (invariante: exactamente 1 alternativa correcta por pregunta).
   - Duplicación de exámenes (`examenesDuplicar`), eliminación lógica y restauración.

4. **Extractor PDF y Banco Digitalizado (solo en `dev-server.ts`):**
   - Endpoints locales en Express (`/extract-pdf`, `/guardar-preguntas-extraidas`, `/examenes-digitalizados`, `/examenes-digitalizados/:id/preguntas`, `/upload-imagen-pregunta`) para digitalizar preguntas desde PDF, almacenarlas en `bp_examenes` / `bp_preguntas` y subir imágenes a Storage.

5. **Asignación de Simulacros (`asignacion`):**
   - Asignación individual (`asignacionesAsignar`), asignación masiva a múltiples docentes y exámenes (`asignacionesAsignarMasivo` con detalle de omisiones por `ya_asignado` o `usuario_inactivo`), retiro de asignación (`asignacionesRetirar`) y listado por docente (`asignacionesListarPorDocente`).
   - Rehabilitación de intentos (`asignacionesRehabilitarExamen`) con extensión opcional de minutos.

6. **Ejecución de Simulacros, Temporizador y Calificación (`intentos`):**
   - Panel docente (`intentosListarDocente`) clasificado en `pendientes`, `enProceso` y `finalizados`.
   - Inicio de intento (`intentosIniciar`), recuperación de intento activo (`intentosObtenerEnProceso`), guardado progresivo de respuestas (`intentosGuardarRespuesta`) y finalización manual o por tiempo (`intentosFinalizar`).
   - Cierre automático de intentos vencidos bajo demanda (`CerrarIntentosVencidos`) en superficies de lectura y mediante tarea programada diaria (`intentosAutoFinalizar`, cron `0 3 * * *` zona `America/Lima`).
   - Calificación automática (`calcularResultado`): calcula `puntaje`, `correctas`, `incorrectas` y `noRespondidas` según modalidad `examen` o `modulo` sin descuento por error.
   - Revisión detallada del intento finalizado (`resultadosRevisar`).
   - Proyección asíncrona de ranking (`rankingProjection` sobre `onDocumentWritten` en `intentos/{intentoId}`).

7. **Reportes y Estadísticas (`reportes`) y Reseteo (`sistema`):**
   - Descarga vía HTTP `onRequest` (con Bearer ID Token) de reportes de docentes (`reportesDocentes`) y rankings (`reportesRanking`) en formatos `pdf` y `xlsx`.
   - Generación dinámica de PDF de examen o solucionario (`reportesExamenPdf` con `512MiB` de RAM y `60s` de timeout).
   - Reseteo administrativo del entorno (`sistemaResetear`): elimina colecciones operativas (`examenes`, `intentos`, `asignaciones`, `intentosRanking`, usuarios no-admin en Firestore y Firebase Auth).

### Endpoints API / Rutas principales y flujo de datos

- **Cloud Functions `onCall` (exportadas en `backend/src/index.ts`):**
  - *Usuarios/Auth:* `authMe`, `authCambiarCredencialesAdmin`, `usuariosCrear`, `usuariosListar`, `usuariosObtener`, `usuariosActualizar`, `usuariosCambiarEstado`, `usuariosEliminar`, `usuariosRestaurar`.
  - *Exámenes:* `examenesCrear`, `examenesListar`, `examenesObtener`, `examenesActualizar`, `examenesCambiarEstado`, `examenesDuplicar`, `examenesEliminar`, `examenesRestaurar`, `modulosGuardar`, `preguntasGuardar`, `preguntasEliminar`.
  - *Asignación:* `asignacionesListarPorDocente`, `asignacionesAsignar`, `asignacionesAsignarMasivo`, `asignacionesRetirar`, `asignacionesRehabilitarExamen`.
  - *Intentos/Resultados:* `intentosListarDocente`, `intentosIniciar`, `intentosObtenerEnProceso`, `intentosGuardarRespuesta`, `intentosFinalizar`, `resultadosRevisar`.
  - *Sistema:* `sistemaResetear`.
- **Cloud Functions `onRequest` (HTTP con Bearer token):** `reportesDocentes`, `reportesRanking`, `reportesExamenPdf`.
- **Triggers y Jobs:** `intentosAutoFinalizar` (`onSchedule`), `rankingProjection` (`onDocumentWritten`).
- **Rutas Express solo desarrollo (`backend/src/dev-server.ts`):** `GET /health`, `POST /extract-pdf`, `POST /guardar-preguntas-extraidas`, `GET /examenes-digitalizados`, `GET /examenes-digitalizados/:id/preguntas`, `POST /upload-imagen-pregunta` (además de envolver todas las Functions exportadas como `POST /<nombre>` o `ALL /reportes*`).

**Flujo de datos general:** El cliente Angular autentica mediante Firebase Auth SDK, obtiene un `idToken` con Custom Claims (`rol`, `usuarioId`) e invoca `httpsCallable` (en QA/Prod) o `fetch POST` al Express local (`dev-server.ts`) en desarrollo. Los controladores validan la entrada con `zod`, extraen el `Actor`, ejecutan casos de uso en `application/` (respetando puertos de `domain/` cableados en `platform/di.ts`) y persisten en Firestore mediante Admin SDK.

---

## 3. Base de datos y modelo de datos

- **Motor de BD:** Google Cloud Firestore (NoSQL documental) + Firebase Storage (imágenes en `/examenes/{examenId}/...` y `/banco_preguntas/{examenId}/...`).
- **Ubicación de esquemas, reglas, índices y seeds:**
  - No existen archivos `.sql`, migraciones ni ORM tradicional (esquema implícito en entidades de dominio y repositorios `*FirestoreRepository` en `backend/src/modules/*/infrastructure/`).
  - Reglas de seguridad: `backend/firestore.rules` (deny-by-default para clientes; todo acceso pasa por Admin SDK) y `backend/storage.rules`.
  - Índices compuestos: `backend/firestore.indexes.json` (16 índices declarados sobre `usuarios`, `examenes`, `asignaciones`, `intentos` y `preguntas`).
  - Seed inicial: `backend/scripts/seed-admin.js` (crea/actualiza usuario administrador inicial `USR-<AÑO>-0001`).
  - Generación de IDs: `backend/src/shared/infrastructure/id-generator.ts` usa transacciones en `contadores` para emitir IDs ordenables `PREFIJO-AAAA-NNNN` (`USR`, `EXM`, `MOD`, `PRE`, `ALT`, `ASG`, `INT`, `RSP`, `BP_EXAM`, `BP_PRE`, `BP_ALT`).
  - Campos de auditoría transversales (`audit-fields.ts`): `usuarioCreacionId`, `usuarioModificacionId`, `fechaCreacion`, `fechaModificacion`, `eliminado`, `usuarioEliminacionId`, `fechaEliminacion`.

### Colecciones principales y relaciones

| Colección / Subcolección | Campos clave | Relaciones / Notas |
| :--- | :--- | :--- |
| `usuarios` (`USR-...`) | `id`, `nombres`, `apellidos`, `dni`, `celular`, `usuario`, `firebaseUid`, `rol` (`admin`\|`docente`), `nivel`, `estado` (`activo`\|`inactivo`), auditoría | Vinculada 1:1 con Firebase Auth vía `firebaseUid` |
| `examenes` (`EXM-...`) | `id`, `nombre`, `descripcion`, `fechaApertura`, `duracionMinutos`, `modalidadPuntaje` (`examen`\|`modulo`), `constanteExamen`, `numIntentos`, `estado` (`borrador`\|`terminado`\|`publicado`), `modulos[]` (`id`, `nombre`, `orden`, `constante`), `urlExamen`, `urlSolucionario`, auditoría | Contiene subcolección `preguntas` |
| `examenes/{examenId}/preguntas` (`PRE-...`) | `id`, `moduloId`, `orden`, `enunciado`, `imagenes[]`, `alternativas[]` (`id`, `texto`, `esCorrecta`), auditoría | Pertenece a un examen y referencia a un `moduloId` embebido en `examenes.modulos` |
| `asignaciones` (`ASG-...`) | `id`, `examenId`, `usuarioId`, `estado` (`asignado`\|`retirado`), auditoría | Relación N:M entre `usuarios` (docentes) y `examenes` |
| `intentos` (`INT-...`) | `id`, `usuarioId`, `examenId`, `asignacionId`, `numeroIntento`, `estado` (`enProceso`\|`finalizado`), `fechaInicio`, `tiempoLimite`, `fechaFin`, `motivoFin` (`manual`\|`tiempo`), `puntaje`, `correctas`, `incorrectas`, `noRespondidas`, auditoría | Referencia a `usuarioId`, `examenId`, `asignacionId`. Contiene subcolección `respuestas` |
| `intentos/{intentoId}/respuestas` (`RSP-...`) | `preguntaId`, `moduloId`, `alternativaId` | Almacena la alternativa marcada por pregunta en un intento |
| `intentosRanking` (`{examenId}`) | `examenId`, `filas[]`, `actualizadoEn` | **Read model materializado** mantenido por la Cloud Function `rankingProjection` |
| `contadores` (`PREFIJO-AAAA`) | `id`, `valor`, `fechaModificacion` | Secuencias transaccionales para IDs legibles |
| `bp_examenes` / `bp_preguntas` (`BP_EXAM-...`, `BP_PRE-...`) | `id`, `nombre`, `totalPreguntas`, `estado`, `examenId`, `numero`, `enunciado`, `imagenes[]`, `alternativas[]` | Banco digitalizado desde PDF en `dev-server.ts` |

---

## 4. Interfaz y experiencia de usuario (UI/UX)

### Pantallas / vistas existentes (`frontend/src/app/features/`)

- **Públicas / Auth:**
  - `landing/landing-page` (`/`): Página de bienvenida/landing.
  - `auth/login-page` (`/login`): Login único para Administrador y Docente.
- **Módulo Administrador (`/admin`, protegido por `roleGuard('admin')`, envuelto en `admin-layout` + `dashboard-shell`):**
  - `dashboard/dashboard-page` (`/admin`): Resumen general.
  - `examenes/examen-list-page` (`/admin/examenes`): Listado de exámenes y acciones de estado/duplicado/eliminación.
  - `examenes/examen-editor-page` (`/admin/examenes/:examenId`): Creación/edición de examen, módulos, constantes de puntaje y preguntas con editor enriquecido.
  - `extractor-pdf/extractor-pdf-page` (`/admin/extractor-pdf`): Digitalización y validación de preguntas desde PDF.
  - `usuarios/usuario-list-page` (`/admin/usuarios`): Listado paginado, filtros y creación/edición de usuarios.
  - `usuarios/usuario-detalle-page` (`/admin/usuarios/:id/detalle`): Detalle de docente y asignaciones individuales.
  - `asignacion/asignacion-page` (`/admin/asignacion`) y `asignacion/asignacion-masiva-page` (`/admin/asignacion/masiva`): Asignación individual y masiva de exámenes.
  - `reportes/reportes-page` (`/admin/reportes`): Descarga de reportes PDF/Excel de docentes y rankings.
  - `configuracion/configuracion-page` (`/admin/configuracion`): Cambio de usuario/contraseña del administrador.
  - `reseteo/reseteo-page` (`/admin/reseteo`): Reseteo de datos del sistema.
- **Módulo Docente (`/docente`, protegido por `roleGuard('docente')`, envuelto en `docente-layout`):**
  - `panel/panel-page` (`/docente`): Listado de simulacros asignados (pendientes, en proceso, finalizados).
  - `examen/examen-runner-page` (`/docente/intento/:intentoId`): Ejecución del simulacro con temporizador, navegación de preguntas y guardado de respuestas.
  - `revision/revision-page` (`/docente/revision/:intentoId`): Revisión de resultados, puntaje, estadísticas y enlaces a PDF/solucionario.

### Framework CSS, componentes, diseño responsivo y estado

- **CSS / Componentes:** Tailwind CSS v4 (`@import "tailwindcss";` y `@theme` en `frontend/src/styles.css`) con tokens personalizados (tema claro y variante `.dark` definida). No utiliza librerías externas de UI (Material, PrimeNG, etc.); cuenta con componentes propios en `shared/ui/` (`modal`, `alert-modal`, `rich-text-editor` basado en `ngx-quill` + `quill`) y `shared/layout/dashboard-shell`.
- **Diseño responsivo:** Implementado mediante utilidades responsivas de Tailwind y layout adaptativo (`dashboard-shell`, grillas y tablas adaptables).
- **Manejo de estado:** Angular 22 **zoneless** usando **Signals** (`signal()`, `.asReadonly()`) en servicios singleton (`AuthService`, `AlertService`, etc.) y carga de rutas diferida (*lazy loading* con `loadComponent` y `loadChildren`). No usa NgRx ni stores externos.

---

## 5. Auditoría de brechas frente a los 14 puntos exigidos

| N° | Requisito | Estado (Existe / Parcial / No existe) | Evidencia encontrada en el repo | Qué faltaría agregar a nivel documental o estructural |
| :---: | :--- | :--- | :--- | :--- |
| 1 | Identificación del problema y requerimientos | **Parcial** | `Base Sistema - Simulacros.md` (especificación funcional y reglas de negocio); `problem-based-srs/` (solo contiene la plantilla metodológica de referencia, no el SRS del proyecto). | Redactar un SRS formal completo para SimulaDO (contexto de negocio, problemas identificados, matriz de trazabilidad problema–requisito y requisitos no funcionales cuantificados). |
| 2 | Análisis y diseño del sistema | **Parcial** | Entidades e invariantes en `backend/src/modules/*/domain/`, separación CQRS-lite en `intentos/` y `reportes/`, reglas de frontera en `backend/.dependency-cruiser.cjs`. | Documentar diagramas UML de análisis y diseño (casos de uso, secuencia de flujos críticos, clases/agregados, estados de examen e intento, y modelo lógico de datos). |
| 3 | Arquitectura de bajo y alto nivel | **Parcial** | `README.md`, `backend/README.md`, `frontend/README.md`, `backend/GUIA_DESPLIEGUE_PROD_COSTO_CERO.md`, `backend/src/platform/di.ts`. | Agregar documento formal de arquitectura (diagramas C4 de Contexto, Contenedores y Componentes, ADRs de decisiones técnicas y detalle de integración entre Cloud Functions y `dev-server.ts`). |
| 4 | Desarrollo basado en SDD (`AGENTS.md`, carpeta `specs/`) | **No existe** | No se encontraron archivos `AGENTS.md` ni directorio `specs/` en ninguna ruta del repositorio. | Crear `AGENTS.md` en la raíz con convenciones/reglas del proyecto y la carpeta `specs/` con especificaciones ejecutables por funcionalidad/módulo. |
| 5 | Pruebas unitarias e integración | **Parcial** | `backend/jest.config.cjs` y 6 archivos `*.spec.ts` únicamente dentro de `backend/src/modules/intentos/`. Sin archivos `*.spec.ts` en `frontend/src/` ni en otros módulos del backend. | Añadir pruebas unitarias para `usuarios`, `examenes`, `asignacion`, `reportes` y `sistema`; añadir pruebas unitarias de componentes/servicios en Angular; implementar pruebas de integración contra Firebase Emulators. |
| 6 | Pruebas End to End (E2E) | **No existe** | No hay configuración ni scripts de Playwright, Cypress u otro framework E2E en `frontend/` ni en `backend/`. | Incorporar suite E2E (ej. Playwright) cubriendo flujos críticos (login, creación/publicación de examen, asignación, rendición con temporizador y reportes) integrada a emuladores. |
| 7 | Interfaz y experiencia de usuario | **Parcial** | Implementación funcional en `frontend/src/app/features/` (Angular 22 + Tailwind CSS v4, diseño responsivo, landing, admin y docente). | Documentar guía de diseño UI/UX (sistema de diseño/tokens, wireframes/prototipos, arquitectura de información, criterios de accesibilidad y validación de usabilidad). |
| 8 | Escalabilidad del Frontend y Backend | **Parcial** | Configuración en `backend/src/index.ts` y `GUIA_DESPLIEGUE_PROD_COSTO_CERO.md` (`minInstances: 0`, `maxInstances: 10`, `concurrency: 80`, `memory: "256MiB"`/`"512MiB"`); lazy loading en `frontend/src/app/app.routes.ts`. | Documentar estrategia de escalabilidad (límites de concurrencia, cold starts de Cloud Functions con `minInstances: 0`, capacidad de generación de PDFs y estrategia de despliegue del extractor PDF hoy solo local). |
| 9 | Escalabilidad de Base de datos | **Parcial** | Índices en `backend/firestore.indexes.json`, read model `intentosRanking/{examenId}` (`ranking-projection.ts`), reserva en lote `nextIds` (`id-generator.ts`). | Documentar límites y mitigaciones en Firestore (límite de 1 MiB del documento `intentosRanking/{examenId}`, posible cuello de botella en `contadores` bajo alta concurrencia, estrategia de particionamiento y archivado). |
| 10 | Configuración de dominio/subdominio, DNS y CDN | **No existe** | Solo existe configuración estándar de Firebase Hosting en `backend/firebase.json` y proyectos `simulacro-docente` / `simulacro-docente-qa` en `backend/.firebaserc`. | Configurar y documentar dominio/subdominio personalizado, registros DNS (A/AAAA/CNAME/TXT), certificados SSL y políticas de CDN (ej. Cloudflare o Cloud CDN). |
| 11 | Implementación de Caché | **No existe** | No se encontró configuración ni código de caché (`Cache-Control` en `firebase.json`/headers, Redis/Memorystore o caché en servicios frontend). | Implementar y documentar capa de caché (headers `Cache-Control` para assets/reportes estáticos en Hosting, caché distribuida o en memoria para lecturas frecuentes de exámenes publicados). |
| 12 | CI/CD (GitHub Actions u otro pipeline) | **No existe** | No existe directorio `.github/workflows/` ni archivos de pipeline; los despliegues son manuales vía `npm run deploy:qa` y `npm run deploy:prod`. | Crear pipelines en `.github/workflows/` para build, lint (`depcruise`), pruebas automáticas y despliegue continuo a QA y Producción. |
| 13 | Pruebas de Carga con k6 | **No existe** | No existen scripts de k6 (`*.k6.js` o similares) ni documentación de pruebas de estrés/carga. | Crear scripts de pruebas de carga con k6 (simulando concurrencia en `intentosIniciar`, `intentosGuardarRespuesta`, `intentosFinalizar`) con umbrales (SLOs) y reportes de resultados. |
| 14 | Base de datos en GitHub (archivos `.sql`, migraciones o seeds versionados) | **Parcial** | Existen `backend/firestore.rules`, `backend/firestore.indexes.json`, `backend/storage.rules` y el script `backend/scripts/seed-admin.js`. No hay `.sql` ni migraciones versionadas (al usar Firestore). | Incorporar scripts de migración/evolución de esquema documental versionados y seeds reproducibles para entornos QA/emuladores (exámenes, preguntas y docentes de prueba). |
