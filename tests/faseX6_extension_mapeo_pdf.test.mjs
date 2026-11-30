import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Fase X6: extension-ammer/options.html y options.js integran Mapeador Bidireccional y captura PDF', () => {
  const optHtml = fs.readFileSync(path.join(ROOT, 'extension-ammer/options.html'), 'utf8');
  const optJs = fs.readFileSync(path.join(ROOT, 'extension-ammer/options.js'), 'utf8');

  assert.ok(optHtml.includes('id="lista_mapeo_bidireccional"'));
  assert.ok(optHtml.includes('id="btn_agregar_mapeo"'));
  assert.ok(optHtml.includes('id="pdf_ext_comprimir"'));
  assert.ok(optHtml.includes('id="pdf_ext_ocr"'));
  assert.ok(optHtml.includes('id="pdf_ext_subir_drive"'));
  assert.ok(optJs.includes('mapeoBidireccional'));
  assert.ok(optJs.includes('solicitante.fechaNacimiento'));
  assert.ok(optJs.includes('prestamo.disponible_externo'));
});

test('Fase X6: background.js, popup y bridge integran PROCESAR_PDF_EXTERNO_DRIVE y camposMapeados', () => {
  const bgJs = fs.readFileSync(path.join(ROOT, 'extension-ammer/background.js'), 'utf8');
  const popHtml = fs.readFileSync(path.join(ROOT, 'extension-ammer/popup.html'), 'utf8');
  const popJs = fs.readFileSync(path.join(ROOT, 'extension-ammer/popup.js'), 'utf8');
  const bridgeJs = fs.readFileSync(path.join(ROOT, 'extension-ammer/bridge_simulador.js'), 'utf8');
  const fichaJs = fs.readFileSync(path.join(ROOT, 'js/fichaExpediente.js'), 'utf8');

  assert.ok(bgJs.includes('PROCESAR_PDF_EXTERNO_DRIVE'));
  assert.ok(bgJs.includes('/api/extension/captura-pdf'));
  assert.ok(bgJs.includes('camposMapeados'));
  assert.ok(bgJs.includes('{FECHA_NAC}'));
  assert.ok(popHtml.includes('id="btn_enviar_pdf_drive"'));
  assert.ok(popHtml.includes('id="btn_abrir_mapeador"'));
  assert.ok(popJs.includes('PROCESAR_PDF_EXTERNO_DRIVE'));
  assert.ok(bridgeJs.includes('AMMER_PDF_CAPTURADO_DRIVE'));
  assert.ok(fichaJs.includes('AMMER_PDF_CAPTURADO_DRIVE'));
});
