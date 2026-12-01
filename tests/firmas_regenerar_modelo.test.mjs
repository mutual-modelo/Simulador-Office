import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Regeneración Controlada de PDF: index.html incluye pestaña y comparador lado a lado', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('id="btnTabFirma_regenerar"'));
  assert.ok(html.includes('id="panelFirmas_regenerar"'));
  assert.ok(html.includes('id="regenListaSolicitudes"'));
  assert.ok(html.includes('id="selRegenNuevaPlantilla"'));
  assert.ok(html.includes('id="regenCamposTableContainer"'));
  assert.ok(html.includes('id="regenPreviewActualPages"'));
  assert.ok(html.includes('id="regenPreviewNuevoPages"'));
  assert.ok(html.includes('id="btnConfirmarRegenModelo"'));
});

test('Regeneración Controlada de PDF: firmasAmmer.js restringe a Admin, usa cola en reparar-pdfs y exporta comparador', () => {
  const js = fs.readFileSync(path.join(ROOT, 'js/firmasAmmer.js'), 'utf8');
  assert.ok(js.includes('limite: 25'));
  assert.ok(js.includes('en_cola: true'));
  assert.ok(js.includes('/reparar-pdfs/estado/'));
  assert.ok(js.includes("k === 'regenerar') && !esAdmin"));
  assert.ok(js.includes('btnRegenTab.style.display = esAdmin ?'));
  assert.ok(js.includes('!esSolicitudEnBaja(r) && esRolAdminFirmas()'));
  assert.ok(js.includes('Array.isArray(state.plantillas)'));
  assert.ok(!js.includes('plantillasFirma'));
  assert.ok(js.includes('/preview-regeneracion'));
  assert.ok(js.includes('global.cargarPantallaRegenerarModelo = cargarPantallaRegenerarModelo'));
  assert.ok(js.includes('global.cargarPreviewRegeneracionPdf = cargarPreviewRegeneracionPdf'));
  assert.ok(js.includes('global.confirmarRegeneracionControladaPdf = confirmarRegeneracionControladaPdf'));
  assert.ok(js.includes('global.abrirPantallaRegenerarModelo = abrirPantallaRegenerarModelo'));
  assert.ok(js.includes('cambiarModeloBtn'));
});
