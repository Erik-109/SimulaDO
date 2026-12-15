# AGENTS.md — Reglas Permanentes del Proyecto SimulaDO (`examen-docente`)

Este archivo define las convenciones, restricciones arquitectónicas y estándares de desarrollo para agentes y desarrolladores que trabajen sobre el repositorio **SimulaDO**.

---

## 1. Visión General y Stack Tecnológico

- **Propósito:** Plataforma web de simulacros interactivos para docentes (concursos de Nombramiento y Ascenso).
- **Entorno de ejecución:** Node.js `22` + TypeScript (`^5.6.0` en backend, `~6.0.2` en frontend).
- **Frontend (`frontend/`):**
  - Angular `22` (`^22.2.0`) con **Standalone Components**, **Signals** (`signal()`, `.asReadonly()`) y modo **Zoneless** (sin `NgRx` ni `@angular/fire`).
  - **Tailwind CSS v4** (`^4.3.3`) con tokens definidos en `frontend/src/styles.css`.
  - Editor enriquecido con `ngx-quill` (`^31.0.1`) y `quill` (`^2.0.3`), renderizado mediante `SafeHtmlPipe`.
  - Comunicación con Firebase mediante el SDK `firebase` JS (`^12.19.0`) encapsulado en `frontend/src/app/core/firebase/firebase.ts` (`call()`, `subirImagen()`, `reportes`).
- **Backend (`backend/`):**
  - Monolito modular con **DDD táctico** y **CQRS-lite** sobre **Firebase Cloud Functions v2** (`^7.4.0`) y `firebase-admin` (`^14.5.0`).
  - Validación de esquemas de entrada con **Zod** (`^4.6.5`).
  - Servidor de desarrollo local con **Express** (`^5.3.0`) en `backend/src/dev-server.ts` (puerto `3000`).
  - Exportación de reportes con `pdfkit` (`^0.20.2`) y `exceljs` (`^4.4.0`).
- **Base de datos y Storage:**
  - **Google Cloud Firestore** (NoSQL) con reglas *deny-by-default* (`backend/firestore.rules`). Todo acceso a datos se realiza desde el backend mediante Admin SDK.
  - **Firebase Storage** (`backend/storage.rules`) para imágenes de enunciados bajo `/examenes/{examenId}/...` y `/banco_preguntas/{examenId}/...`.

---

## 2. Fronteras Arquitectónicas (Backend DDD)

Las dependencias internas del backend son verificadas automáticamente por `dependency-cruiser` (`npm run depcruise` / `npm run lint` en `backend/`, configurado en `backend/.dependency-cruiser.cjs`). **Nunca violes estas reglas:**

1. **Aislamiento de módulos:** Un módulo en `backend/src/modules/<modulo>/` (`usuarios`, `examenes`, `asignacion`, `intentos`, `reportes`, `sistema`) **solo** puede importar de otro módulo a través de su carpeta `public/` (`public/index.ts`), nunca de sus capas internas (`domain`, `application`, `infrastructure`, `api`).
2. **Kernel compartido (`src/shared/`):** No debe depender de ningún módulo en `src/modules/`.
3. **Capa `domain/`:** Contiene agregados, invariantes y puertos (interfaces). **Prohibido** importar `infrastructure/`, `api/`, `firebase-admin` o `firebase-functions`.
4. **Capa `application/`:** Contiene casos de uso (`commands/` y `queries/`). **Prohibido** importar `infrastructure/` o `api/`.
5. **Aislamiento de SDKs Firebase:**
   - `firebase-functions` solo puede importarse en `src/modules/*/api/` y `src/platform/`.
   - `firebase-admin` solo puede importarse en `src/modules/*/infrastructure/` y `src/platform/`.
6. **Composition Root:** `backend/src/platform/di.ts` es el único lugar donde se cablean puertos con adaptadores concretos.

---

## 3. Reglas de Negocio Críticas, Puntajes y Datos

- **Cálculo de puntajes (`calcularResultado` en `intentos/domain/intento.ts`):**
  - Modalidad `examen`: `correctas * constanteExamen`.
  - Modalidad `modulo`: suma de `correctas_modulo * constante_modulo`.
  - Las respuestas incorrectas y no respondidas **no descuentan puntaje**.
  - Las constantes deben validarse como números positivos (`> 0`).
- **Invariantes de examen y pregunta:**
  - Cada pregunta debe tener **exactamente una** alternativa marcada con `esCorrecta: true`.
  - Solo exámenes en estado `publicado` (y con al menos un módulo) son asignables a docentes.
- **Identificadores y Auditoría:**
  - Todos los documentos usan IDs ordenables `PREFIJO-AAAA-NNNN` generados transaccionalmente vía `nextId()` / `nextIds()` (`contadores` en `src/shared/infrastructure/id-generator.ts`).
  - Toda escritura debe incluir campos de auditoría (`auditCreate`, `auditUpdate`, `auditSoftDelete`, `auditRestore` en `src/shared/infrastructure/audit-fields.ts`).
  - La eliminación de entidades principales es lógica (`eliminado: true`).
- **Seguridad y Costo Cero:**
  - Configuración global en `backend/src/index.ts`: `region: "us-central1"`, `minInstances: 0`, `maxInstances: 10`, `memory: "256MiB"` (excepto `reportesExamenPdf` con `512MiB` y `60s`), `timeoutSeconds: 30`, `concurrency: 80`.
  - Zona horaria de negocio: `America/Lima`.
  - Nunca subir archivos `serviceAccount*.json` al repositorio.

---

## 4. Convenciones de Desarrollo y SDD

- **Desarrollo guiado por especificaciones (SDD):** Toda nueva funcionalidad o cambio estructural debe reflejarse en `specs/` (`01-requirements.md`, `02-design.md`, `03-tasks.md`, `progress.md`) antes de modificar código.
- **Idioma del dominio:** Nombres de módulos, colecciones, funciones, rutas y mensajes de error de dominio en español (`usuarios`, `examenes`, `asignacion`, `intentos`, `reportes`, `sistema`).
- **Verificación obligatoria antes de merge:**
  - Backend: `npm run build`, `npm run depcruise` y `npm test` (Jest).
  - Frontend: `npm run build`.
