# Estado de Progreso — SimulaDO (`examen-docente`)

## Resumen Ejecutivo
La plataforma central (**Backend DDD en Cloud Functions v2** + **Frontend SPA en Angular 22**) se encuentra funcionalmente implementada en sus módulos de negocio principales. Se han incorporado los artefactos estructurales de SDD (`AGENTS.md`, `specs/`), CI/CD (`.github/workflows/ci-cd.yml`), E2E (`e2e/`), pruebas de carga (`load-tests/`) y documentación/semillas de base de datos (`database/`).

## Estado por Área

| Área / Módulo | Estado | Detalle |
| :--- | :--- | :--- |
| **Backend: `usuarios`** | Completado (sin unit tests) | Auth, custom claims, CRUD completo y soft delete en Firestore. |
| **Backend: `examenes`** | Completado (sin unit tests) | Ciclo de vida, módulos, preguntas, modalidades de puntaje y extractor PDF local. |
| **Backend: `asignacion`** | Completado (sin unit tests) | Asignación individual, masiva, retiro y rehabilitación de intentos. |
| **Backend: `intentos`** | Completado + Unit Tests | CQRS-lite, temporizador, cierre vencidos, cálculo de puntaje y 6 archivos `*.spec.ts` en Jest. |
| **Backend: `reportes`** | Completado (sin unit tests) | Exportación PDF/XLSX (`reportesDocentes`, `reportesRanking`, `reportesExamenPdf`). |
| **Backend: `sistema`** | Completado (sin unit tests) | Reseteo limpio del entorno (`sistemaResetear`). |
| **Frontend: Admin & Docente** | Completado (sin unit tests) | Standalone, Signals, Zoneless, Tailwind v4, `ngx-quill`, runner y revisión. |
| **Documentación SDD (`specs/`)** | Completado | SRS, diseño C4/estados/ADRs y backlog SDD alineados al código real. |
| **CI/CD (`.github/workflows/`)** | Base creada | Workflow `ci-cd.yml` con build, `depcruise`, `jest`, build Angular y deploy condicional. |
| **E2E (`e2e/`) & Carga (`load-tests/`)** | Base creada | Suites listas para ejecución contra entorno local/QA (`playwright` y `k6`). |
| **Base de Datos (`database/`)** | Base creada | Documentación NoSQL + semilla de ejemplo `sample-simulacro.json`. |
