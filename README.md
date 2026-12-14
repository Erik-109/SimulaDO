# Sistema de Simulacros — Examen Docente

Plataforma integral para gestión y rendición de simulacros de examen docente.
- **Frontend:** Angular 22 (standalone, signals, zoneless) + Tailwind CSS v4.
- **Backend:** Node.js 22 + TypeScript con arquitectura DDD táctica (Express dev-server local y Firebase Cloud Functions v2 en la nube).
- **Base de datos y Storage:** Google Cloud Firestore y Firebase Storage.

---

## 🚀 ¿Cómo trabajar con los entornos?

El proyecto cuenta con 3 entornos completamente aislados:

1. **Producción (`simulacro-docente`):** Base de datos, storage y usuarios reales en producción.
2. **Calidad / QA (`simulacro-docente-qa`):** Entorno de pruebas de calidad aislado para validar cambios antes de pasar a producción.
3. **Desarrollo Local:** Backend y Frontend corriendo en local en tu máquina, pero interactuando de forma segura con la base de datos y storage de **QA** en la nube.

---

### 💻 1. Desarrollo Local (Frontend y Backend locales conectados a Firebase QA)

Para desarrollar y probar nuevas funcionalidades en tu máquina:

#### Terminal 1 — Backend (Express local):
```bash
cd backend
npm run dev
```
- Inicia el servidor en `http://localhost:3000`.
- Se conecta automáticamente a `simulacro-docente-qa` usando `backend/serviceAccount.qa.json`.

#### Terminal 2 — Frontend (Angular):
```bash
cd frontend
npm run start
```
- Inicia la aplicación en `http://localhost:4200`.
- Consume el backend local (`http://localhost:3000`) y autentica contra Firebase QA.

#### 🔑 Credenciales iniciales de acceso (QA):
- **Usuario:** `admin`
- **Contraseña:** `admin123`
- **Email interno:** `admin@examen-docente.app`

---

### ☁️ 2. Despliegue a la Nube

#### Desplegar a Calidad (QA):
Compila y sube Cloud Functions, Hosting, Storage y Reglas de seguridad al proyecto **`simulacro-docente-qa`**:
```bash
cd backend
npm run deploy:qa
```

#### Desplegar a Producción:
Sube los cambios probados al proyecto de **`simulacro-docente`**:
```bash
cd backend
npm run deploy:prod
```

---

### 🛠️ Comandos de utilidad adicionales

#### Crear o actualizar usuario Admin:
- En QA: `cd backend && npm run seed:admin:qa`
- En Producción: `cd backend && npm run seed:admin:prod`

#### Compilación de Frontend por entorno:
- Compilar para QA: `cd frontend && npm run build:qa`
- Compilar para Producción: `cd frontend && npm run build:prod`
