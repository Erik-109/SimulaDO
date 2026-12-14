const fs = require("node:fs");
const path = require("node:path");
const { initializeApp, cert } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");

const saPath = fs.existsSync(path.resolve(__dirname, "../serviceAccount.qa.json"))
  ? path.resolve(__dirname, "../serviceAccount.qa.json")
  : path.resolve(__dirname, "../serviceAccount.json");
const sa = require(saPath);
console.log(`Probando conexión con: ${path.basename(saPath)} -> ${sa.project_id}`);
initializeApp({ credential: cert(sa), projectId: sa.project_id });
(async () => {
  try {
    const cols = await getFirestore().listCollections();
    console.log("firestore OK — collections:", cols.map((c) => c.id).join(", ") || "(vacio)");
  } catch (e) {
    console.log("firestore ERR:", e.message);
  }
  try {
    const r = await getAuth().listUsers(1);
    console.log("auth OK — users:", r.users.length);
  } catch (e) {
    console.log("auth ERR:", e.message);
  }
  process.exit(0);
})();
