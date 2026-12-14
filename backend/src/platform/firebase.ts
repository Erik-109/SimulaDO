import * as fs from "node:fs";
import * as path from "node:path";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { getStorage } from "firebase-admin/storage";

function isRunningInGoogleCloud(): boolean {
  return Boolean(
    process.env.K_SERVICE ||
    process.env.FUNCTION_TARGET ||
    process.env.K_REVISION ||
    process.env.GAE_ENV
  );
}

function resolveServiceAccountPath(): string | null {
  // En Google Cloud (Cloud Functions v2 / Cloud Run), siempre usar Application Default Credentials (ADC)
  if (isRunningInGoogleCloud()) {
    return null;
  }

  if (process.env.SERVICE_ACCOUNT_PATH) {
    const custom = path.resolve(process.cwd(), process.env.SERVICE_ACCOUNT_PATH);
    if (fs.existsSync(custom)) return custom;
  }

  const rootBackend = path.resolve(__dirname, "../../");
  const env = (process.env.APP_ENV || process.env.NODE_ENV || "dev").toLowerCase();

  if (env.includes("prod")) {
    const prodSa = path.resolve(rootBackend, "serviceAccount.prod.json");
    if (fs.existsSync(prodSa)) return prodSa;
  } else {
    // Por defecto en local / desarrollo / qa, priorizar serviceAccount.qa.json
    const qaSa = path.resolve(rootBackend, "serviceAccount.qa.json");
    if (fs.existsSync(qaSa)) return qaSa;
  }

  // Fallback estándar en desarrollo local
  const defaultSa = path.resolve(rootBackend, "serviceAccount.json");
  if (fs.existsSync(defaultSa)) return defaultSa;

  const defaultKeySa = path.resolve(rootBackend, "serviceAccountKey.json");
  if (fs.existsSync(defaultKeySa)) return defaultKeySa;

  return null;
}

if (getApps().length === 0) {
  const saPath = resolveServiceAccountPath();
  if (saPath) {
    const sa = JSON.parse(fs.readFileSync(saPath, "utf8"));
    if (sa && sa.project_id && sa.private_key) {
      initializeApp({
        credential: cert(sa),
        projectId: sa.project_id,
        storageBucket: `${sa.project_id}.firebasestorage.app`,
      });
      console.log(`[Firebase Admin] Conectado a la nube: ${sa.project_id} (${path.basename(saPath)})`);
    } else {
      initializeApp();
    }
  } else {
    initializeApp();
  }
}

export const db = getFirestore();
db.settings({ ignoreUndefinedProperties: true });
export const auth = getAuth();
export const storage = getStorage();
export { FieldValue };
