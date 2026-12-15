# 02 — Diseño y Arquitectura del Sistema: SimulaDO

---

## 1. Arquitectura de Alto Nivel (C4 — Contexto y Contenedores)

### Diagrama de Contenedores

```mermaid
flowchart TB
    Admin["Administrador"]
    Docente["Docente"]

    subgraph FirebaseCloud["Google Cloud / Firebase (simulacro-docente / simulacro-docente-qa)"]
        Hosting["Firebase Hosting (SPA Angular 22 + Tailwind v4)"]
        Auth["Firebase Authentication (Custom Claims: rol, usuarioId)"]
        Functions["Cloud Functions v2 (Node 22 + TypeScript, DDD Modular)"]
        Scheduler["Cloud Scheduler (intentosAutoFinalizar 03:00 America/Lima)"]
        Firestore["Cloud Firestore (Colecciones + Read Model intentosRanking)"]
        Storage["Firebase Storage (Imágenes de enunciados)"]
    end

    Admin -->|HTTPS| Hosting
    Docente -->|HTTPS| Hosting
    Hosting -->|SDK Auth| Auth
    Hosting -->|httpsCallable / HTTPS Bearer| Functions
    Hosting -->|Subida/Lectura Imágenes| Storage
    Functions -->|Admin SDK| Auth
    Functions -->|Admin SDK| Firestore
    Functions -->|Admin SDK| Storage
    Scheduler -->|Dispara cron| Functions
    Firestore -.->|onDocumentWritten: rankingProjection| Functions
```

---

## 2. Arquitectura de Bajo Nivel (Backend DDD Táctico y CQRS-lite)

El backend en `backend/src/` implementa un **monolito modular** con seis contextos acotados (`usuarios`, `examenes`, `asignacion`, `intentos`, `reportes`, `sistema`).

- **Capas por módulo:**
  - `public/`: Contratos exportables para comunicación entre módulos.
  - `domain/`: Entidades/agregados, reglas de negocio puras y puertos de repositorio.
  - `application/`: Casos de uso (en `intentos` y `reportes`, separados en `commands/` y `queries/`).
  - `infrastructure/`: Adaptadores Firestore, `pdfkit`, `exceljs`, Firebase Auth.
  - `api/`: Controladores `onCall`, `onRequest`, `onSchedule`, `onDocumentWritten` con validación `zod`.
- **Composition Root:** `backend/src/platform/di.ts` instancia e inyecta todos los adaptadores y servicios.
- **Desarrollo Local:** `backend/src/dev-server.ts` expone las mismas Cloud Functions vía Express (`http://localhost:3000`) más rutas locales del extractor PDF (`/extract-pdf`, `/guardar-preguntas-extraidas`, `/examenes-digitalizados`, `/upload-imagen-pregunta`).

---

## 3. Diagramas de Estado

### Ciclo de Vida del Examen (`examenes`)

```mermaid
stateDiagram-v2
    [*] --> borrador : examenesCrear
    borrador --> terminado : examenesCambiarEstado
    terminado --> publicado : examenesCambiarEstado (requiere >= 1 módulo)
    borrador --> publicado : examenesCambiarEstado (requiere >= 1 módulo)
    publicado --> terminado : examenesCambiarEstado
    publicado --> borrador : examenesCambiarEstado
```

### Ciclo de Vida del Intento (`intentos`)

```mermaid
stateDiagram-v2
    [*] --> enProceso : intentosIniciar (define fechaInicio y tiempoLimite)
    enProceso --> enProceso : intentosGuardarRespuesta
    enProceso --> finalizado : intentosFinalizar (manual o tiempo)
    enProceso --> finalizado : CerrarIntentosVencidos (bajo demanda)
    enProceso --> finalizado : intentosAutoFinalizar (cron 03:00)
    finalizado --> [*] : Proyecta rankingProjection en intentosRanking
```

---

## 4. Modelo Lógico de Colecciones en Firestore

```mermaid
erDiagram
    USUARIOS ||--o{ ASIGNACIONES : tiene
    EXAMENES ||--o{ ASIGNACIONES : asignado_en
    EXAMENES ||--|{ PREGUNTAS : contiene_subcoleccion
    ASIGNACIONES ||--o{ INTENTOS : origina
    USUARIOS ||--o{ INTENTOS : rinde
    EXAMENES ||--o{ INTENTOS : evalua
    INTENTOS ||--o{ RESPUESTAS : contiene_subcoleccion
    EXAMENES ||--o| INTENTOS_RANKING : proyecta_read_model
```

- **Colecciones operativas:** `usuarios`, `examenes` (+ subcolección `preguntas`), `asignaciones`, `intentos` (+ subcolección `respuestas`), `contadores`.
- **Read model materializado:** `intentosRanking/{examenId}` mantenido por `rankingProjection` (`onDocumentWritten` sobre `intentos/{intentoId}`).
- **Banco digitalizado local:** `bp_examenes` y `bp_preguntas`.

---

## 5. Decisiones Técnicas (ADRs)

| ID | Decisión | Justificación | Consecuencias / Trade-offs |
| :--- | :--- | :--- | :--- |
| **ADR-01** | Monolito modular DDD con fronteras validadas por `dependency-cruiser` | Permite evolución ordenada de contextos y futura extracción a microservicios vía `public/`. | Requiere mantener contratos explícitos en `public/index.ts`. |
| **ADR-02** | Reglas Firestore *deny-by-default* + acceso exclusivo por Cloud Functions (Admin SDK) | Centraliza validación Zod, reglas de negocio y auditoría en servidor sin exponer lógica en reglas de seguridad complejas. | Toda operación requiere invocación HTTP/Callable a Functions. |
| **ADR-03** | Configuración global de Costo Cero (`minInstances: 0`, `concurrency: 80`, `256MiB`) | Elimina cobros por instancias ociosas en Cloud Run / Cloud Functions v2. | Posible *cold start* en la primera petición tras periodos sin tráfico. |
| **ADR-04** | Angular 22 Zoneless + Signals + SDK `firebase` JS directo | `@angular/fire` no era compatible con Angular 22; Signals + Zoneless reducen overhead de detección de cambios. | Servicios envuelven manualmente llamadas `httpsCallable` y `onAuthStateChanged`. |
| **ADR-05** | Read model materializado `intentosRanking/{examenId}` con fallback | Evita recalcular rankings completos en cada descarga de reporte. | Consistencia eventual; sujeto al límite de 1 MiB por documento Firestore si crece masivamente. |
