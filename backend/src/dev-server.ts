import express from "express";
import cors from "cors";
import * as crypto from "node:crypto";
import { auth, db, storage } from "./platform/firebase";
import { getApps } from "firebase-admin/app";
import { nextId, nextIds } from "./shared/infrastructure/id-generator";
import { auditCreate, auditUpdate } from "./shared/infrastructure/audit-fields";
import * as index from "./index";

const app = express();

// Middleware
app.use(cors({ origin: 'http://localhost:4200' }));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Endpoint de health check
app.get("/health", (_req: any, res: any) => {
  res.json({ 
    status: "ok", 
    timestamp: new Date().toISOString(),
    environment: "local-dev",
    functionsCount: Object.keys(index).length
  });
});

// Middleware para extraer autenticación del ID token
app.use(async (req: any, _res: any, next: any) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const idToken = authHeader.split(' ')[1];
    try {
      const decodedToken = await auth.verifyIdToken(idToken);
      req.user = decodedToken;
      req.authToken = idToken;
    } catch (err) {
      console.error('Token verification failed:', err);
      req.user = null;
      req.authToken = null;
    }
  } else {
    req.user = null;
    req.authToken = null;
  }
  next();
});

// Registrar TODAS las funciones como endpoints POST
Object.entries(index).forEach(([name, value]: [string, any]) => {
  if (typeof value === "function") {
    // Si es una función onRequest (como los endpoints de reportes)
    if (name.startsWith("reportes")) {
      app.all(`/${name}`, async (req: any, res: any) => {
        try {
          return await value(req, res);
        } catch (error: any) {
          console.error(`Error en function ${name}:`, error.message || error);
          if (!res.headersSent) {
            res.status(500).json({ status: "error", message: error.message || "Internal server error" });
          }
        }
      });
      console.log(`✓ Registered: ALL /${name} (onRequest)`);
      return;
    }

    app.post(`/${name}`, async (req: any, res: any) => {
      try {
        const data = req.body.data ?? req.body;
        
        // Preparar CallableRequest para Firebase Functions v2
        const callableReq: any = {
          data,
          auth: req.user ? { 
            uid: req.user.uid, 
            token: req.user,
          } : undefined,
          rawRequest: req,
        };

        const result: any = typeof value.run === "function" 
          ? await value.run(callableReq) 
          : await value(data, callableReq);
        
        res.json({
          status: "success",
          data: result,
        });
      } catch (error: any) {
        console.error(`Error en function ${name}:`, error.message || error);
        res.status(500).json({
          status: "error",
          message: error.message || "Internal server error",
        });
      }
    });
    console.log(`✓ Registered: POST /${name}`);
  }
});

// ==========================================
// Módulo Extractor de PDF & Banco de Preguntas
// ==========================================
import * as child_process from "node:child_process";
import * as os from "node:os";
import * as fs from "node:fs";
import * as path from "node:path";

const venvPython = path.resolve(__dirname, "../../pdf_extractor_prototype/venv/Scripts/python.exe");
const pythonCmd = fs.existsSync(venvPython) ? venvPython : "python";
const extractCliPath = path.resolve(__dirname, "./modules/banco_preguntas/extract_cli.py");

app.post("/extract-pdf", async (req: any, res: any) => {
  try {
    const { filename, fileBase64 } = req.body?.data ?? req.body ?? {};
    if (!fileBase64) {
      return res.status(400).json({ status: "error", message: "Falta el archivo en base64" });
    }
    const tempDir = os.tmpdir();
    const tempFile = path.join(tempDir, `upload_${Date.now()}_${filename || "examen.pdf"}`);
    fs.writeFileSync(tempFile, Buffer.from(fileBase64, "base64"));

    child_process.execFile(
      pythonCmd,
      [extractCliPath, tempFile],
      { maxBuffer: 30 * 1024 * 1024, encoding: "utf8", env: { ...process.env, PYTHONIOENCODING: "utf-8" } },
      (err, stdout, stderr) => {
        try { fs.unlinkSync(tempFile); } catch (_) {}

      if (err) {
        console.error("Error en extract_cli:", stderr || err);
        return res.status(500).json({ status: "error", message: stderr || err.message });
      }
      try {
        const result = JSON.parse(stdout);
        if (result.error) {
          return res.status(500).json({ status: "error", message: result.error });
        }
        res.json({ status: "success", data: result });
      } catch (parseErr: any) {
        res.status(500).json({ status: "error", message: "Error al parsear respuesta JSON de extracción" });
      }
    });
  } catch (e: any) {
    res.status(500).json({ status: "error", message: e.message });
  }
});

app.post("/guardar-preguntas-extraidas", async (req: any, res: any) => {
  try {
    const { nombreExamen, preguntas, examenId: existingExamenId } = req.body?.data ?? req.body ?? {};
    if (!Array.isArray(preguntas) || preguntas.length === 0) {
      return res.status(400).json({ status: "error", message: "No se proporcionaron preguntas para guardar" });
    }

    const sinCorrecta = preguntas.filter((p: any) => !p.alternativas || !p.alternativas.some((a: any) => a.esCorrecta));
    if (sinCorrecta.length > 0) {
      const nums = sinCorrecta.map((p: any) => p.numero).slice(0, 10).join(", ");
      return res.status(400).json({
        status: "error",
        message: `Falta marcar la alternativa correcta en ${sinCorrecta.length} pregunta(s) (Ej: Preguntas ${nums}). Cada pregunta debe tener una alternativa correcta asignada.`
      });
    }

    const batch = db.batch();
    const actorId = req.user?.uid || "admin_extractor";
    const examenId = existingExamenId || (await nextId("BP_EXAM"));
    const examenDocRef = db.collection("bp_examenes").doc(examenId);
    const auditData = existingExamenId ? auditUpdate(actorId) : auditCreate(actorId);

    // Si ya existía, limpiar preguntas anteriores en el mismo lote
    if (existingExamenId) {
      const prevSnap = await db.collection("bp_preguntas").where("examenId", "==", existingExamenId).get();
      for (const d of prevSnap.docs) {
        batch.delete(d.ref);
      }
    }

    batch.set(examenDocRef, {
      id: examenId,
      nombre: nombreExamen || "Examen Digitalizado",
      totalPreguntas: preguntas.length,
      estado: "validado",
      ...auditData
    }, { merge: true });

    // 1. Contar total de alternativas para reservar en un solo bloque
    const totalAlternativas = preguntas.reduce((sum, p) => sum + (p.alternativas?.length || 0), 0);

    // 2. Reservar todos los IDs en 2 únicas transacciones paralelas ultra-rápidas (< 150ms)
    const [preguntaIds, alternativaIds] = await Promise.all([
      nextIds("BP_PRE", preguntas.length),
      nextIds("BP_ALT", totalAlternativas),
    ]);

    let altIndex = 0;
    const col = db.collection("bp_preguntas");

    for (let i = 0; i < preguntas.length; i++) {
      const p = preguntas[i];
      const preguntaId = preguntaIds[i];
      const pRef = col.doc(preguntaId);

      const tieneImg =
        !!p.tieneImagen ||
        (Array.isArray(p.imagenes) && p.imagenes.length > 0) ||
        (typeof p.enunciado === "string" && (p.enunciado.includes("<img") || p.enunciado.includes("[FIGURA")));

      const alternativas = (p.alternativas || []).map((alt: any) => ({
        id: alternativaIds[altIndex++],
        letra: alt.letra,
        texto: alt.texto,
        esCorrecta: !!alt.esCorrecta,
      }));

      batch.set(pRef, {
        id: preguntaId,
        examenId,
        examenNombre: nombreExamen || "Examen Digitalizado",
        numero: p.numero,
        enunciado: p.enunciado,
        tieneImagen: tieneImg,
        imagenes: Array.isArray(p.imagenes) ? p.imagenes : [],
        alternativas,
        estado: "validada",
        ...auditData,
      });
    }

    await batch.commit();
    res.json({ status: "success", data: { guardadas: preguntas.length, examenId } });
  } catch (e: any) {
    console.error("Error al guardar preguntas en Firestore:", e);
    res.status(500).json({ status: "error", message: e.message });
  }
});

app.get("/examenes-digitalizados", async (_req: any, res: any) => {
  try {
    const snapshot = await db.collection("bp_examenes").where("eliminado", "==", false).get();
    const lista = snapshot.docs.map(doc => {
      const d = doc.data();
      return {
        id: doc.id,
        nombre: d.nombre,
        totalPreguntas: d.totalPreguntas,
        creadoEn: d.fechaCreacion?.toDate?.()?.toISOString() || d.creadoEn || new Date().toISOString(),
        estado: d.estado || "validado"
      };
    });
    lista.sort((a, b) => new Date(b.creadoEn).getTime() - new Date(a.creadoEn).getTime());
    res.json({ status: "success", data: lista });
  } catch (e: any) {
    res.json({ status: "success", data: [] });
  }
});

app.get("/examenes-digitalizados/:id/preguntas", async (req: any, res: any) => {
  try {
    const examenId = req.params.id;
    const snapshot = await db.collection("bp_preguntas")
      .where("examenId", "==", examenId)
      .get();

    const preguntas = snapshot.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter((p: any) => p.eliminado !== true);

    preguntas.sort((a: any, b: any) => (a.numero || 0) - (b.numero || 0));

    res.json({ status: "success", data: preguntas });
  } catch (e: any) {
    console.error("Error al obtener preguntas del examen:", e);
    res.status(500).json({ status: "error", message: e.message });
  }
});

app.post("/upload-imagen-pregunta", async (req: any, res: any) => {
  try {
    const { examenId, fileBase64, filename, mimeType, carpeta } = req.body?.data ?? req.body ?? {};
    if (!fileBase64) {
      return res.status(400).json({ status: "error", message: "fileBase64 es requerido" });
    }

    const folder = carpeta || "banco_preguntas";
    const examFolder = examenId || "extractor_temp";
    const safeName = (filename || "imagen.webp").replace(/[^\w.\-]+/g, "_");
    const filePath = `${folder}/${examFolder}/preguntas/${Date.now()}-${safeName}`;

    const buffer = Buffer.from(fileBase64, "base64");
    const appOptions = getApps()[0]?.options;
    const bucketName = process.env.STORAGE_BUCKET || appOptions?.storageBucket || "simulacro-docente-qa.firebasestorage.app";
    const bucket = storage.bucket(bucketName);
    const fileRef = bucket.file(filePath);
    const downloadToken = crypto.randomUUID();

    await fileRef.save(buffer, {
      contentType: mimeType || "image/webp",
      metadata: {
        contentType: mimeType || "image/webp",
        metadata: {
          firebaseStorageDownloadTokens: downloadToken
        }
      }
    });

    const publicUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(filePath)}?alt=media&token=${downloadToken}`;

    res.json({
      status: "success",
      data: {
        url: publicUrl,
        path: filePath,
        token: downloadToken
      }
    });
  } catch (err: any) {
    console.error("Error al subir imagen a Firebase Storage desde backend:", err);
    res.status(500).json({ status: "error", message: err.message || "Error al subir imagen" });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  const appOptions = getApps()[0]?.options;
  const projectId = appOptions?.projectId || process.env.GCLOUD_PROJECT || "desconocido";
  console.log("========================================");
  console.log(`Backend local corriendo en http://localhost:${PORT}`);
  console.log(`Conectado a Firebase: ${projectId}`);
  console.log(`Functions registradas: ${Object.keys(index).length}`);
  console.log("========================================");
});