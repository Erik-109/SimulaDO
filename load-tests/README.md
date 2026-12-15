# Pruebas de Carga con k6 — SimulaDO

Este directorio contiene el script de pruebas de rendimiento y carga para validar la latencia y tasa de error de los endpoints del backend de **SimulaDO**.

## Requisitos Previos

- Instalar [k6](https://k6.io/docs/get-started/installation/).
- Tener el servidor backend local levantado (`cd backend && npm run dev` en `http://localhost:3000`) o contar con la URL de Cloud Functions del entorno QA.

## Ejecución

### 1. Prueba básica sobre `/health` (desarrollo local)
```bash
k6 run load-tests/simulacro-load.k6.js
```

### 2. Prueba completa autenticada (incluyendo `intentosListarDocente`)
Exporta un `idToken` válido de Firebase Auth obtenido desde sesión docente:
```bash
k6 run -e BASE_URL=http://localhost:3000 -e AUTH_TOKEN="<FIREBASE_ID_TOKEN>" load-tests/simulacro-load.k6.js
```

## Etapas y Umbrales Evaluados

- **Etapas (`stages`):**
  1. `30s` ramp-up hasta `10` usuarios virtuales (VUs).
  2. `1m` meseta sostenida con `30` docentes concurrentes.
  3. `20s` ramp-down a `0` VUs.
- **Umbrales (`thresholds`):**
  - `http_req_duration`: `p(95) < 500ms`.
  - `http_req_failed`: `< 1%` (`rate < 0.01`).
