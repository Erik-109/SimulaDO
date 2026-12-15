# Base de Datos y Versionamiento — SimulaDO

SimulaDO utiliza **Google Cloud Firestore** (base de datos NoSQL documental) y **Firebase Storage** para archivos multimedia. Por esta razón no existen archivos `.sql` ni migraciones relacionales; el esquema, las reglas de acceso, los índices y las semillas se versionan en este repositorio.

---

## 1. Archivos de Esquema, Seguridad e Índices en el Repositorio

- **Reglas de Firestore (deny-by-default):** [`backend/firestore.rules`](../backend/firestore.rules)
  Todo acceso directo desde el cliente está bloqueado (`allow read, write: if false`). Las lecturas y escrituras pasan exclusivamente por Cloud Functions usando Firebase Admin SDK.
- **Índices compuestos de Firestore:** [`backend/firestore.indexes.json`](../backend/firestore.indexes.json)
  Declara los 16 índices compuestos requeridos para consultas filtradas y ordenadas sobre `usuarios`, `examenes`, `asignaciones`, `intentos` y la subcolección `preguntas`.
- **Reglas de Firebase Storage:** [`backend/storage.rules`](../backend/storage.rules)
  Restringe la escritura en `/examenes/{examenId}/**` y `/banco_preguntas/{examenId}/**` al rol `admin`.
- **Semilla inicial de Administrador:** [`backend/scripts/seed-admin.js`](../backend/scripts/seed-admin.js)
  Crea o actualiza el administrador inicial (`USR-<AÑO>-0001`) en Firebase Auth y Firestore (`npm run seed:admin:emu` / `seed:admin:qa` / `seed:admin:prod`).

---

## 2. Colecciones Principales en Firestore

| Colección | Prefijo ID | Descripción | Subcolecciones |
| :--- | :--- | :--- | :--- |
| `usuarios` | `USR-AAAA-NNNN` | Administradores y docentes vinculados a `firebaseUid`. | — |
| `examenes` | `EXM-AAAA-NNNN` | Simulacros, configuración de tiempo, modalidad de puntaje y `modulos[]`. | `preguntas` (`PRE-AAAA-NNNN`) |
| `asignaciones` | `ASG-AAAA-NNNN` | Relación entre docentes (`usuarioId`) y simulacros (`examenId`). | — |
| `intentos` | `INT-AAAA-NNNN` | Ejecuciones de simulacro, temporizador (`tiempoLimite`), estado y puntaje. | `respuestas` (`RSP-AAAA-NNNN`) |
| `intentosRanking` | `{examenId}` | Read model materializado de ranking por examen (`rankingProjection`). | — |
| `contadores` | `{PREFIJO}-{AAAA}` | Secuencias transaccionales para generación de IDs ordenables. | — |
| `bp_examenes` / `bp_preguntas` | `BP_EXAM-` / `BP_PRE-` | Banco de exámenes y preguntas digitalizadas desde PDF (`dev-server.ts`). | — |

---

## 3. Semillas de Ejemplo Versionadas

- [`database/seeds/sample-simulacro.json`](./seeds/sample-simulacro.json): Dataset JSON de referencia con un examen de ejemplo (`EXM-2026-0001`), sus módulos (`MOD-2026-0001`, `MOD-2026-0002`) y preguntas con alternativas válidas (exactamente 1 alternativa `esCorrecta: true` por pregunta), útil para poblar entornos locales o emuladores de pruebas.
