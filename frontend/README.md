# Frontend — examen-docente (Angular 22)

SPA con **Angular 22** (standalone components, signals, zoneless) y **Tailwind CSS v4** (estética *matte minimalism*). Consume las Cloud Functions/Firebase del backend.

## Estructura

```
src/
  main.ts · styles.css                          # bootstrap + tokens Tailwind
  environments/                                 # config Firebase (prod / dev+emuladores)
  app/
    app.ts · app.config.ts · app.routes.ts
    core/
      firebase/firebase.ts                      # init SDK, emuladores, call(), subirImagen(), reportes
      services/                                 # auth, usuarios, examenes, asignacion, intentos, reportes
      guards/auth-guard.ts                      # authGuard / roleGuard
      models/models.ts                          # DTOs y enums
    shared/
      ui/{modal,rich-text-editor}.ts
      layout/dashboard-shell.ts
      pipes/safe-html.pipe.ts
      utils/format.ts
    features/
      auth/login-page.ts
      admin/  (layout + dashboard + examenes + usuarios + asignacion + reportes + configuracion)
      docente/ (layout + panel + examen + revision)
```

## Comandos

```bash
# Desarrollo local (conecta al backend local en http://localhost:3000 y Firebase QA):
npm start              # dev server en http://localhost:4200

# Compilación por entorno:
npm run build:qa       # compila paquete optimizado para QA
npm run build:prod     # compila paquete optimizado para Producción
npm run watch          # build en modo watch
```

## Entornos

- `src/environments/environment.development.ts`: Configurado para desarrollo local (`functionsUrl: http://localhost:3000`) y cliente Firebase de `simulacro-docente-qa`.
- `src/environments/environment.qa.ts`: Configurado para despliegue en la nube de QA (`simulacro-docente-qa`).
- `src/environments/environment.prod.ts`: Configurado para despliegue en Producción (`simulacro-docente`).

### Probar en desarrollo local

```bash
# Terminal 1 (backend): inicia el dev-server conectado a QA
cd ../backend
npm run dev                # http://localhost:3000

# Terminal 2 (frontend): inicia Angular
npm start                  # http://localhost:4200 -> login admin / admin123
```

## Notas

- Firebase se integra con el **SDK `firebase` JS** envuelto en servicios (no `@angular/fire`, incompatible con Angular 22).
- Editor enriquecido con **ngx-quill** (Quill 2); el contenido se renderiza con `SafeHtmlPipe`.
- Los reportes se descargan por `fetch` con el ID token a funciones HTTPS `onRequest`.
- El nombre del proyecto Angular es `frontend`; la salida de build es `dist/frontend/browser`.
