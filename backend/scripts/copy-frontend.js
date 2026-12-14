const fs = require('fs');
const path = require('path');

const src = path.resolve(__dirname, '..', '..', 'frontend', 'dist', 'frontend', 'browser');
const dest = path.resolve(__dirname, '..', 'public');

if (!fs.existsSync(src)) {
  console.error(`[hosting] No se encontró el build del frontend en: ${src}`);
  console.error('[hosting] Ejecuta primero "npm run build" dentro de frontend/.');
  process.exit(1);
}

fs.rmSync(dest, { recursive: true, force: true });
fs.cpSync(src, dest, { recursive: true });
console.log(`[hosting] Build copiado a ${dest}`);
