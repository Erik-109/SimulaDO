import { setGlobalOptions } from "firebase-functions/v2";

// Configuración Global de Costo Cero para todas las Cloud Functions (v2)
setGlobalOptions({
  region: "us-central1",
  minInstances: 0,
  maxInstances: 10,
  memory: "256MiB",
  timeoutSeconds: 30,
  concurrency: 80,
});

export * from "./modules/usuarios/api/usuario-controller";
export * from "./modules/examenes/api/examen-controller";
export * from "./modules/asignacion/api/asignacion-controller";
export * from "./modules/intentos/api/intento-controller";
export * from "./modules/intentos/api/intentos-scheduler";
export * from "./modules/intentos/api/ranking-projection";
export * from "./modules/reportes/api/reportes-controller";
export * from "./modules/sistema/api/sistema-controller";
