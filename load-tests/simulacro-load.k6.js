import http from 'k6/http';
import { check, sleep } from 'k6';

/**
 * Prueba de carga con k6 para SimulaDO (backend Express local o Cloud Functions).
 * Simula docentes concurrentes consultando /health y endpoints de simulacros.
 */
export const options = {
  stages: [
    { duration: '30s', target: 10 }, // Ramp-up a 10 usuarios virtuales
    { duration: '1m', target: 30 },  // Carga sostenida de 30 docentes concurrentes
    { duration: '20s', target: 0 },  // Ramp-down a 0
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% de las peticiones bajo 500ms
    http_req_failed: ['rate<0.01'],   // Tasa de error menor al 1%
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const AUTH_TOKEN = __ENV.AUTH_TOKEN || '';

export default function () {
  // 1. Verificación de salud del servidor local (dev-server.ts)
  const healthRes = http.get(`${BASE_URL}/health`);
  check(healthRes, {
    'GET /health responde 200': (r) => r.status === 200,
    'GET /health estado ok': (r) => r.json('status') === 'ok',
  });

  // 2. Consulta de endpoints de simulacros si se provee un ID Token de Firebase Auth
  if (AUTH_TOKEN) {
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${AUTH_TOKEN}`,
    };

    const panelRes = http.post(
      `${BASE_URL}/intentosListarDocente`,
      JSON.stringify({ data: {} }),
      { headers }
    );

    check(panelRes, {
      'POST /intentosListarDocente responde 200': (r) => r.status === 200,
    });
  }

  sleep(1);
}
