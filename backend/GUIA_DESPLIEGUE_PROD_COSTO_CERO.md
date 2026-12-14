# Guía de Despliegue: Optimización de Costos (Costo Cero) en Producción

**Proyecto GCP Producción:** `simulacro-docente`  
**Objetivo:** Aplicar las políticas de escalado a cero (`minInstances: 0`), optimización de RAM y timeouts en el entorno de Producción para eliminar los cargos recurrentes por:
- `v1 Instance Core running in Americas` (vCPU en reposo)
- `v1 Instance Ram running in Americas` (Memoria retenida)

---

## 1. Resumen de los Cambios ya Implementados en Código

El código base del backend ya cuenta con todas las optimizaciones aplicadas:

1. **`backend/src/index.ts` (Global):**
   - `minInstances: 0`: Cloud Run apaga completamente todas las instancias cuando no hay usuarios activos (S/. 0.00 en reposo).
   - `memory: "256MiB"`: Asignación ligera de RAM para todas las funciones estándar.
   - `timeoutSeconds: 30`: Finalización rápida de ejecuciones colgadas para no consumir minutos de CPU.
   - `concurrency: 80`: Permite que un solo contenedor atienda hasta 80 llamadas simultáneas sin aprovisionar servidores adicionales.
   - `maxInstances: 10`: Límite preventivo contra picos de costos no deseados.
2. **`backend/src/modules/reportes/api/reportes-controller.ts`:**
   - `reportesExamenPdf`: Configurado con `memory: "512MiB"` y `timeoutSeconds: 60` para soportar la generación de PDFs pesados sin riesgo de *Out-Of-Memory* (OOM).
   - `reportesDocentes` y `reportesRanking`: Operan con `256MiB` bajo `HTTP_OPTS`.
3. **`backend/src/modules/intentos/api/intentos-scheduler.ts` y `ranking-projection.ts`:**
   - Blindados explícitamente con `minInstances: 0`, memoria controlada y límites de tiempo.

---

## 2. Requisitos Previos

Antes de ejecutar el despliegue a producción:

1. **Terminal:** Abrir PowerShell o Bash en la carpeta `backend/`:
   ```bash
   cd d:\GITHUB\GRUPO_EDUCA\examen-docente\backend
   ```
2. **Estar autenticado en Firebase CLI y Google Cloud SDK:**
   ```bash
   firebase login
   gcloud auth login
   ```
3. **Verificar que el alias de producción apunte al proyecto correcto:**
   ```bash
   firebase use production
   # Debe mostrar: Active project is simulacro-docente (production)
   ```

---

## 3. Procedimiento de Despliegue a Producción

### Opción A: Desplegar Únicamente las Cloud Functions (Recomendado)
Si solo deseas actualizar las funciones de backend para aplicar el ahorro de costos sin tocar Hosting ni reglas de base de datos:

En PowerShell (Windows):
```powershell
$env:FUNCTIONS_DISCOVERY_TIMEOUT="60000"
npx firebase deploy -P production --only functions --non-interactive
```

O en Linux / macOS:
```bash
FUNCTIONS_DISCOVERY_TIMEOUT=60000 npx firebase deploy -P production --only functions --non-interactive
```

---

### Opción B: Despliegue Completo de Producción (Full Stack)
Si además deseas desplegar reglas de Firestore, Storage e índices:
```bash
npm run deploy:prod
```
*(Este script compila con `tsc` y ejecuta el despliegue integral al alias `production`).*

---

## 4. Validación Post-Despliegue en Google Cloud

Una vez que el comando muestre `+ Deploy complete!`, ejecuta los siguientes comandos para confirmar que Cloud Run en producción adoptó la configuración de costo cero:

### 1. Verificar un endpoint CRUD estándar (`authme`):
```bash
gcloud run services describe authme --project=simulacro-docente --region=us-central1 --format="yaml(spec.template.spec.timeoutSeconds,spec.template.spec.containers[0].resources)"
```
**Resultado esperado:**
```yaml
spec:
  template:
    spec:
      containers:
      - resources:
          limits:
            cpu: '1'
            memory: 256Mi
      timeoutSeconds: 30
```

### 2. Verificar el generador de PDF (`reportesexamenpdf`):
```bash
gcloud run services describe reportesexamenpdf --project=simulacro-docente --region=us-central1 --format="yaml(spec.template.spec.timeoutSeconds,spec.template.spec.containers[0].resources)"
```
**Resultado esperado:**
```yaml
spec:
  template:
    spec:
      containers:
      - resources:
          limits:
            cpu: '1'
            memory: 512Mi
      timeoutSeconds: 60
```

### 3. Verificar que todas las funciones tengan escalado mínimo a 0:
```bash
gcloud run services list --project=simulacro-docente --region=us-central1 --format="table(metadata.name,spec.template.spec.containers[0].resources.limits.memory,spec.template.metadata.annotations['autoscaling.knative.dev/minScale'])"
```
*(La columna `MIN_SCALE` debe estar vacía o en `0`, lo que significa que ninguna función retiene instancias encendidas en reposo).*

---

## 5. Medida Preventiva de Almacenamiento: Artifact Registry

Cada despliegue sube imágenes Docker al repositorio `gcf-artifacts` en `us-central1`. Para evitar cobros por gigabytes acumulados de imágenes antiguas:

1. Consultar el tamaño actual del repositorio:
   ```bash
   gcloud artifacts repositories list --project=simulacro-docente
   ```
2. *(Opcional)* Si supera los 500 MB (límite de la capa gratuita), puedes eliminar versiones antiguas desde la consola de GCP:
   - Ir a: **Google Cloud Console** > **Artifact Registry** > **Repositorios** > **`gcf-artifacts`**.
   - Filtrar imágenes sin etiqueta (*untagged*) o con fecha de más de 30 días y eliminarlas.

---

## 6. Monitoreo de Facturación

1. Ingresa a [Google Cloud Billing Console](https://console.cloud.google.com/billing).
2. Selecciona la cuenta asociada y filtra por el proyecto `simulacro-docente`.
3. En la vista **Cost Table / Tabla de Costos**, agrupa por **SKU**.
4. Los conceptos `v1 Instance Core running in Americas` y `v1 Instance Ram running in Americas` deberán mantenerse planos en $0.00 durante periodos sin tráfico activo de usuarios.
