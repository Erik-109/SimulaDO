import { initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  connectFunctionsEmulator,
  getFunctions,
  httpsCallable,
  type Functions,
} from 'firebase/functions';
import {
  connectStorageEmulator,
  getDownloadURL,
  getStorage,
  ref,
  uploadBytes,
  type FirebaseStorage,
} from 'firebase/storage';
import { environment } from '../../../environments/environment';

export const app: FirebaseApp = initializeApp(environment.firebase);
export const auth: Auth = getAuth(app);
export const functions: Functions = getFunctions(app, 'us-central1');
export const storage: FirebaseStorage = getStorage(app);

if (environment.useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
  connectStorageEmulator(storage, '127.0.0.1', 9199);
}

/** Invoca una Cloud Function callable y devuelve `data`. */
export async function call<TIn, TOut>(name: string, input: TIn): Promise<TOut> {
  if (environment.functionsUrl) {
    // Backend local (Express) - protocolo simple JSON
    const idToken = await auth.currentUser?.getIdToken() ?? '';
    
    const res = await fetch(`${environment.functionsUrl}/${name}`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': idToken ? `Bearer ${idToken}` : ''
      },
      body: JSON.stringify({ data: input }),
    });
    if (!res.ok) {
      const errorBody = await res.json().catch(() => ({}));
      throw new Error(errorBody.message || `Backend error: ${res.status}`);
    }
    const result = await res.json();
    return result.data.data as TOut;
  }
  
  // Firebase Cloud Functions (emulador o producción)
  const fn = httpsCallable<TIn, { ok: boolean; data: TOut }>(functions, name);
  const res = await fn(input);
  return res.data.data;
}

/** Email interno derivado del usuario (docente = celular). */
export function emailInterno(usuario: string): string {
  return `${usuario.trim().toLowerCase()}@examen-docente.app`;
}

/** Convierte un archivo File a base64 puro */
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = (e) => reject(e);
    reader.readAsDataURL(file);
  });
}

/** Sube una imagen de enunciado a Firebase Storage (vía backend/Admin SDK) y devuelve su URL. */
export async function subirImagen(examenId: string, file: File): Promise<string> {
  try {
    const base64 = await fileToBase64(file);
    const functionsUrl = environment.functionsUrl || 'http://localhost:3000';
    const res = await fetch(`${functionsUrl}/upload-imagen-pregunta`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: {
          examenId,
          fileBase64: base64,
          filename: file.name,
          mimeType: file.type || 'image/webp',
          carpeta: 'examenes',
        },
      }),
    });

    if (res.ok) {
      const json = await res.json();
      return json.data.url;
    }
  } catch (backendErr) {
    console.warn('Aviso: Falló subida por backend, intentando directo con Firebase Storage SDK:', backendErr);
  }

  const safe = file.name.replace(/[^\w.\-]+/g, '_');
  const r = ref(storage, `examenes/${examenId}/preguntas/${Date.now()}-${safe}`);
  await uploadBytes(r, file, { contentType: file.type });
  return getDownloadURL(r);
}

/** Sube una imagen de banco de preguntas a Firebase Storage bajo la ruta estándar (vía backend con token). */
export async function subirImagenBancoPreguntas(examenId: string, file: File): Promise<string> {
  const base64 = await fileToBase64(file);
  const functionsUrl = environment.functionsUrl || 'http://localhost:3000';
  const res = await fetch(`${functionsUrl}/upload-imagen-pregunta`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      data: {
        examenId,
        fileBase64: base64,
        filename: file.name,
        mimeType: file.type || 'image/webp',
        carpeta: 'banco_preguntas',
      },
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Error al subir imagen a Firebase Storage (${res.status})`);
  }

  const json = await res.json();
  return json.data.url;
}

/** URL base de una Cloud Function HTTPS (onRequest), consciente del Emulator Suite. */
export function functionUrl(name: string): string {
  if (environment.functionsUrl) {
    return `${environment.functionsUrl}/${name}`;
  }
  if (environment.useEmulators) {
    return `http://127.0.0.1:5001/${environment.firebase.projectId}/us-central1/${name}`;
  }
  return `https://us-central1-${environment.firebase.projectId}.cloudfunctions.net/${name}`;
}

/** Descarga un reporte generado por una Function HTTPS (streaming). */
export async function descargarReporte(nombre: string, params: Record<string, string>): Promise<void> {
  const token = await auth.currentUser?.getIdToken();
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${functionUrl(nombre)}${qs ? `?${qs}` : ''}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    let msg = 'No se pudo generar el reporte';
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) msg = data.error;
    } catch {
      /* respuesta no JSON */
    }
    throw new Error(msg);
  }
  const blob = await res.blob();
  const disp = res.headers.get('Content-Disposition') ?? '';
  const match = /filename="?([^"]+)"?/.exec(disp);
  const filename = match?.[1] ?? nombre;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}