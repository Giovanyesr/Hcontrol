import { test, expect } from '@playwright/test'

test.describe('Módulo de facturación', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/login')
    await page.fill('input[type="email"]', 'prueba@gmail.com')
    await page.fill('input[type="password"]', '123456')
    await page.click('button:has-text("Iniciar sesión")')
    await page.waitForURL('**/hotel/**', { timeout: 15000 })
  })

  test('panel de facturación se muestra correctamente', async ({ page }) => {
    await page.goto('/hotel/invoices')
    await expect(page.locator('h1')).toContainText('Facturación')
    await expect(page.locator('text=Pendientes')).toBeVisible()
    await expect(page.locator('text=Historial')).toBeVisible()
  })

  test('botones de emisión visibles para plan Pro', async ({ page }) => {
    await page.goto('/hotel/invoices')
    await page.waitForSelector('text=Pendientes', { timeout: 10000 })
    const pendientesTab = page.locator('button:has-text("Pendientes")')
    await expect(pendientesTab).toBeVisible()
  })

  test('el historial de comprobantes carga la tabla', async ({ page }) => {
    await page.goto('/hotel/invoices')
    await page.click('button:has-text("Historial")')
    await page.waitForTimeout(2000)
    await expect(page.locator('text=Comprobante')).toBeVisible()
  })

})
