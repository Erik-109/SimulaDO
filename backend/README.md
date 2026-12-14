# Backend — examen-docente

Firebase Functions (Node 22 + TypeScript) con **DDD táctico** organizado como **monolito modular** (`modules/` = bounded contexts). Cada módulo es un candidato a microservicio (pseudo-microservicio): depende de otros módulos **solo a través de su `public/`**.

## Estructura

```
src/
  index.ts                      # composition root: setGlobalOptions + export de Functions
  platform/                     # infraestructura de plataforma (no de dominio)
    firebase.ts                 # initializeApp, db, auth, storage
    di.ts                       # wiring puertos -> adaptadores (único lugar)
    http.ts                     # getActor(), toHttpsError(), ok()
    logger.ts                   # logging estructurado
  shared/                       # kernel transversal
    kernel/domain/{errors,types}.ts
    kernel/application/result.ts
    infrastructure/{audit-fields,id-generator}.ts
  modules/
    usuarios/    {public, domain, application/{commands,queries}, infrastructure, api}
    examenes/    {public, domain, application/{commands,queries}, infrastructure, api}
    asignacion/  {public, domain, application, infrastructure, api}
    intentos/    {public, domain, application/{commands,queries,read}, infrastructure/{,read}, api}
    reportes/    {public, application/queries, infrastructure, api}   # solo lectura
```

## Capas por módulo
- **domain** — agregados, reglas y **puertos** (interfaces de repositorio). Sin Firebase.
- **application** — casos de uso. En `intentos` y `reportes` (CQRS-lite) se separan **`commands/`** (escritura) y **`queries/`** (lectura).
- **infrastructure** — adaptadores: `*FirestoreRepository`, generadores PDF/Excel, `read/` (adaptador de lectura).
- **api** — Functions (callables, `onRequest`, `onSchedule`) con validación Zod.
- **public** — API pública del módulo: contratos/tipos que otros módulos pueden importar.

## Reglas de frontera (verificadas por `npm run depcruise`)
1. Un módulo solo puede importar el `public/` de otro módulo (nunca sus capas internas).
2. `shared/` no depende de ningún módulo.
3. `domain` no depende de `infrastructure`/`api` ni de Firebase.
4. `application` no depende de `infrastructure`/`api`.
5. `firebase-functions` solo en `api/` y `platform/`; `firebase-admin` solo en `infrastructure/` y `platform/`.
6. `platform/di.ts` es el único que compone infraestructura (composition root).

## CQRS-lite y read models
- `intentos`: `commands/` (iniciar, guardar respuesta, finalizar) y `queries/` (panel, en proceso, resultados, revisar).
- `reportes`: solo `application/queries/`.
- Lecturas pesadas pasan por un **puerto de lectura** (`IntentoReadPort`), hoy resuelto con consultas directas (`IntentoFirestoreRead`). Se puede sustituir por read models materializados (proyecciones) sin tocar las queries.

## Plantilla para un módulo nuevo
```
modules/<nombre>/
  public/index.ts                       # re-exporta contratos/tipos públicos
  domain/<entidad>.ts                   # agregados + invariantes
  domain/<nombre>-repository.ts         # puerto(s)
  application/commands/<accion>.ts      # (si es escritura con reglas)
  application/queries/<consulta>.ts     # (si es lectura)
  infrastructure/<nombre>-firestore-repository.ts
  api/<nombre>-controller.ts            # Functions + Zod
```
Registrar los casos de uso en `platform/di.ts` y exportar las Functions en `src/index.ts`.

## Scripts

```bash
npm install
npm run build              # tsc
npm run depcruise          # verifica fronteras (también vía npm run lint)

# Desarrollo local (conecta a la nube de QA):
npm run dev                # Express dev-server en http://localhost:3000 -> simulacro-docente-qa
npm run dev:prod           # Express dev-server -> simulacro-docente (producción)

# Emuladores locales (opcional / offline):
npm run emulators          # emuladores: auth, functions, firestore, storage, pubsub
npm run seed:admin:emu     # admin en emulador (usuario: admin / password: admin123)

# Admin seed en proyectos reales:
npm run seed:admin:qa      # crea/actualiza admin en simulacro-docente-qa
npm run seed:admin:prod    # crea/actualiza admin en simulacro-docente

# Despliegue a la nube:
npm run deploy:qa          # despliega todo a simulacro-docente-qa
npm run deploy:prod        # despliega todo a simulacro-docente
```

## Base de datos
Colecciones por módulo: `usuarios`, `examenes`(+`preguntas`), `asignaciones`, `intentos`(+`respuestas`), `contadores`.
**Read model:** `intentosRanking/{examenId}` (ranking materializado), mantenido por la proyección
`rankingProjection` (`onDocumentWritten` sobre `intentos`). La lectura de ranking usa este read model
con fallback a consultas directas (`RankingReadModelRead`).
Reglas de Firestore/Storage **deny-by-default**: todo pasa por Functions (Admin SDK); las imágenes de enunciados se suben directo a Storage (solo rol admin).

## Entornos (Producción vs QA vs Local)

### 1. Desarrollo Local
```bash
npm run dev
```
Inicia `src/dev-server.ts` en `http://localhost:3000`. Detecta y carga automáticamente `backend/serviceAccount.qa.json`, conectando a la base de datos de **`simulacro-docente-qa`**.

### 2. Despliegues por entorno
- **QA:** `npm run deploy:qa` (usa alias `qa` en `.firebaserc`).
- **Producción:** `npm run deploy:prod` (usa alias `production` en `.firebaserc`).
  - Para desplegar la optimización de costo cero en producción paso a paso, consulta [GUIA_DESPLIEGUE_PROD_COSTO_CERO.md](./GUIA_DESPLIEGUE_PROD_COSTO_CERO.md).

> Los archivos de claves de servicio (`serviceAccount*.json`) están protegidos en `.gitignore` para prevenir fugas de credenciales.

## Notas
- Región `us-central1`; zona horaria de negocio `America/Lima`.
- Auditoría obligatoria (usuario+fecha) y IDs ordenables `PREFIJO-AAAA-NNNN` (colección `contadores`).
