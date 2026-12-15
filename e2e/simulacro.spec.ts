import { test, expect } from '@playwright/test';

const DOCENTE_USER = process.env.DOCENTE_USER || '999999999';
const DOCENTE_PASS = process.env.DOCENTE_PASS || 'docente123';

test.describe('Flujo Crítico Docente — Simulacro de Examen', () => {
  test('1. Acceso a landing y navegación hacia /login', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);

    const loginLink = page.getByRole('link', { name: /ingresar|iniciar sesión|acceder/i }).first();
    if (await loginLink.isVisible()) {
      await loginLink.click();
      await expect(page).toHaveURL(/\/login/);
    } else {
      await page.goto('/login');
      await expect(page).toHaveURL(/\/login/);
    }
  });

  test('2. Login docente, inicio de simulacro, marcado de respuesta y revisión de resultado', async ({ page }) => {
    test.skip(
      !process.env.RUN_E2E_AUTH,
      'Requiere entorno local/QA activo con usuario docente semilla (exportar RUN_E2E_AUTH=1).'
    );

    // 1) Autenticación en /login
    await page.goto('/login');
    await page.locator('input[type="text"], input[name*="usuario" i]').first().fill(DOCENTE_USER);
    await page.locator('input[type="password"]').first().fill(DOCENTE_PASS);
    await page.getByRole('button', { name: /ingresar|iniciar sesión|entrar/i }).click();

    // Redirección esperada al panel del docente (/docente)
    await expect(page).toHaveURL(/\/docente/);

    // 2) Inicio o continuación de simulacro disponible
    const btnIniciar = page.getByRole('button', { name: /iniciar examen|continuar examen/i }).first();
    await expect(btnIniciar).toBeVisible({ timeout: 15_000 });
    await btnIniciar.click();

    // Runner de examen (/docente/intento/:intentoId)
    await expect(page).toHaveURL(/\/docente\/intento\/INT-/);

    // 3) Marcado de al menos una respuesta (llama a intentosGuardarRespuesta)
    const primeraAlternativa = page.locator('input[type="radio"], button[data-alternativa]').first();
    await expect(primeraAlternativa).toBeVisible({ timeout: 15_000 });
    await primeraAlternativa.click();

    // 4) Finalización del intento (llama a intentosFinalizar)
    const btnFinalizar = page.getByRole('button', { name: /finalizar|terminar|enviar/i }).first();
    await expect(btnFinalizar).toBeVisible();
    await btnFinalizar.click();

    // Confirmación modal si existe
    const btnConfirmar = page.getByRole('button', { name: /confirmar|sí, finalizar|aceptar/i }).first();
    if (await btnConfirmar.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await btnConfirmar.click();
    }

    // 5) Revisión de resultados (/docente/revision/:intentoId o retorno al panel)
    await expect(page).toHaveURL(/\/docente(\/revision\/INT-)?/);
    if (!page.url().includes('/revision/')) {
      const btnVerResultados = page.getByRole('button', { name: /ver resultados|revisar/i }).first();
      await expect(btnVerResultados).toBeVisible({ timeout: 10_000 });
      await btnVerResultados.click();
    }

    await expect(page).toHaveURL(/\/docente\/revision\/INT-/);
    await expect(page.getByText(/puntaje|correctas|resultados/i).first()).toBeVisible();
  });
});
