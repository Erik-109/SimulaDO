# 03 — Desglose de Tareas SDD por Módulo: SimulaDO

Estado de referencia:
- `[x]` Implementado en el repositorio.
- `[ ]` Pendiente / Brecha identificada.

---

## Módulo `usuarios` (Backend)
- [x] Entidad de dominio `Usuario` con validación de celular `/^9\d{8}$/` y nivel para docentes.
- [x] Repositorio Firestore (`UsuarioFirestoreRepository`) e `IdentityProvider` (`FirebaseIdentityProvider`).
- [x] Casos de uso: `authMe`, `authCambiarCredencialesAdmin`, `usuariosCrear`, `usuariosListar`, `usuariosObtener`, `usuariosActualizar`, `usuariosCambiarEstado`, `usuariosEliminar`, `usuariosRestaurar`.
- [x] Script de semilla inicial de administrador (`backend/scripts/seed-admin.js`).
- [ ] Pruebas unitarias (`*.spec.ts`) para `Usuario` y `UsuarioService`.

## Módulo `examenes` (Backend)
- [x] Entidad `Examen`, `Modulo`, `Pregunta`, `Alternativa` e invariante de 1 alternativa correcta.
- [x] Repositorio Firestore (`ExamenFirestoreRepository`) con subcolección `preguntas`.
- [x] Endpoints `examenesCrear`, `examenesListar`, `examenesObtener`, `examenesActualizar`, `examenesCambiarEstado`, `examenesDuplicar`, `examenesEliminar`, `examenesRestaurar`, `modulosGuardar`, `preguntasGuardar`, `preguntasEliminar`.
- [x] Rutas de digitalización PDF locales en `dev-server.ts` (`/extract-pdf`, `/guardar-preguntas-extraidas`, `/examenes-digitalizados`, `/upload-imagen-pregunta`).
- [ ] Pruebas unitarias (`*.spec.ts`) para `Examen` y `ExamenService`.

## Módulo `asignacion` (Backend)
- [x] Contrato `Asignacion` y puerto `AsignacionReader`.
- [x] Repositorio Firestore (`AsignacionFirestoreRepository`).
- [x] Endpoints `asignacionesListarPorDocente`, `asignacionesAsignar`, `asignacionesAsignarMasivo`, `asignacionesRetirar`, `asignacionesRehabilitarExamen`.
- [ ] Pruebas unitarias (`*.spec.ts`) para `AsignacionService`.

## Módulo `intentos` (Backend)
- [x] Lógica de dominio `calcularResultado` (por examen y por módulo) y pruebas en `intento.spec.ts`.
- [x] Commands: `iniciar-intento`, `guardar-respuesta` (+ `.spec.ts`), `finalizar-intento`, `cerrar-intentos-vencidos` (+ `.spec.ts`), `proyectar-ranking` (+ `.spec.ts`), `rehabilitar-intento`.
- [x] Queries: `panel-docente` (+ `.spec.ts`), `obtener-en-proceso` (+ `.spec.ts`), `revisar`.
- [x] Read model materializado `intentosRanking/{examenId}` (`RankingFirestoreReadModel`) y trigger `rankingProjection`.
- [x] Scheduler diario `intentosAutoFinalizar` (`0 3 * * *` `America/Lima`).

## Módulo `reportes` y `sistema` (Backend)
- [x] Generadores `pdf-generator.ts` (`pdfkit`) y `excel-generator.ts` (`exceljs`).
- [x] Endpoints HTTP `onRequest` con verificación Bearer token: `reportesDocentes`, `reportesRanking`, `reportesExamenPdf`.
- [x] Reseteo administrativo `sistemaResetear`.
- [ ] Pruebas unitarias para generadores de reportes y `SistemaService`.

## Módulo `frontend` (Angular 22 + Tailwind v4)
- [x] Configuración zoneless, `AuthService` con Signals y `roleGuard` (`admin` / `docente`).
- [x] Vistas públicas: `landing-page`, `login-page`.
- [x] Vistas Admin: `dashboard`, `examen-list`, `examen-editor`, `extractor-pdf`, `usuario-list`, `usuario-detalle`, `asignacion`, `asignacion-masiva`, `reportes`, `configuracion`, `reseteo`.
- [x] Vistas Docente: `panel`, `examen-runner` (con temporizador), `revision`.
- [ ] Pruebas unitarias de componentes/servicios Angular (`*.spec.ts`).

## Módulo `testing` (E2E y Carga)
- [x] Estructura base E2E con Playwright (`e2e/playwright.config.ts`, `e2e/simulacro.spec.ts`).
- [x] Script de pruebas de carga con k6 (`load-tests/simulacro-load.k6.js`, `load-tests/README.md`).
- [ ] Pruebas de integración backend contra Firebase Emulators.

## Módulo `devops` (CI/CD, BD e Infraestructura)
- [x] Reglas e índices Firestore (`backend/firestore.rules`, `backend/firestore.indexes.json`) y Storage (`backend/storage.rules`).
- [x] Guía de optimización Costo Cero (`backend/GUIA_DESPLIEGUE_PROD_COSTO_CERO.md`).
- [x] Pipeline CI/CD en GitHub Actions (`.github/workflows/ci-cd.yml`).
- [x] Documentación y dataset seed versionado en `database/`.
- [ ] Configuración de dominio personalizado, DNS, CDN y capa de caché HTTP/distribuida.
