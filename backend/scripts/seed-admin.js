/* eslint-disable no-console */
/**
 * Crea (o actualiza) la primera cuenta de administrador.
 *
 * Uso:
 *   node scripts/seed-admin.js          -> Firebase real (requiere credenciales / ADC)
 *   node scripts/seed-admin.js --emu    -> Emulator Suite (requiere emuladores corriendo)
 *
 * Variables opcionales: ADMIN_USUARIO, ADMIN_PASSWORD, GCLOUD_PROJECT
 */
const fs = require("node:fs");
const path = require("node:path");
const { initializeApp, cert } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

const EMU = process.argv.includes("--emu") || process.env.USE_EMULATOR === "1";
if (EMU) {
  process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || "localhost:8080";
  process.env.FIREBASE_AUTH_EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || "localhost:9099";
}

const env = (process.env.APP_ENV || process.env.NODE_ENV || "dev").toLowerCase();
function getSeedServiceAccountPath() {
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return process.env.GOOGLE_APPLICATION_CREDENTIALS;
  }
  const root = path.resolve(__dirname, "..");
  if (env.includes("prod")) {
    const p = path.resolve(root, "serviceAccount.prod.json");
    if (fs.existsSync(p)) return p;
  } else {
    const p = path.resolve(root, "serviceAccount.qa.json");
    if (fs.existsSync(p)) return p;
  }
  const def = path.resolve(root, "serviceAccount.json");
  if (fs.existsSync(def)) return def;
  return null;
}

const SERVICE_ACCOUNT_PATH = getSeedServiceAccountPath();

let resolvedProjectId = process.env.GCLOUD_PROJECT || (env.includes("prod") ? "simulacro-docente" : "simulacro-docente-qa");

if (!EMU && SERVICE_ACCOUNT_PATH && fs.existsSync(SERVICE_ACCOUNT_PATH)) {
  const sa = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_PATH, "utf8"));
  resolvedProjectId = sa.project_id || resolvedProjectId;
  initializeApp({ credential: cert(sa), projectId: resolvedProjectId });
  console.log(`Usando service account: ${path.basename(SERVICE_ACCOUNT_PATH)} (${resolvedProjectId})`);
} else {
  initializeApp({ projectId: resolvedProjectId });
}

const PROJECT_ID = resolvedProjectId;
const ADMIN_USUARIO = process.env.ADMIN_USUARIO || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";
const ANIO = new Date().getFullYear();
const USUARIO_ID = process.env.ADMIN_USUARIO_ID || `USR-${ANIO}-0001`;
const EMAIL = `${ADMIN_USUARIO}@examen-docente.app`;

const auth = getAuth();
const db = getFirestore();

async function main() {
  console.log(`Proyecto: ${PROJECT_ID} | Emuladores: ${EMU}`);

  let user;
  try {
    user = await auth.getUserByEmail(EMAIL);
    await auth.updateUser(user.uid, { password: ADMIN_PASSWORD, disabled: false });
    console.log(`Usuario de Auth existente actualizado (uid=${user.uid}).`);
  } catch {
    user = await auth.createUser({ email: EMAIL, password: ADMIN_PASSWORD });
    console.log(`Usuario de Auth creado (uid=${user.uid}).`);
  }
  await auth.setCustomUserClaims(user.uid, { rol: "admin", usuarioId: USUARIO_ID });

  const now = FieldValue.serverTimestamp();
  await db.collection("usuarios").doc(USUARIO_ID).set(
    {
      id: USUARIO_ID,
      nombres: "Administrador",
      apellidos: null,
      dni: null,
      celular: null,
      usuario: ADMIN_USUARIO,
      firebaseUid: user.uid,
      rol: "admin",
      nivel: null,
      estado: "activo",
      eliminado: false,
      usuarioCreacionId: USUARIO_ID,
      usuarioModificacionId: USUARIO_ID,
      fechaCreacion: now,
      fechaModificacion: now,
      usuarioEliminacionId: null,
      fechaEliminacion: null,
    },
    { merge: true },
  );

  await db.collection("contadores").doc(`USR-${ANIO}`).set({ id: `USR-${ANIO}`, valor: 1 }, { merge: true });

  console.log("");
  console.log("✅ Administrador listo.");
  console.log(`   usuario:  ${ADMIN_USUARIO}`);
  console.log(`   password: ${ADMIN_PASSWORD}`);
  console.log(`   email interno: ${EMAIL}`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("Error:", e.message);
    process.exit(1);
  });
