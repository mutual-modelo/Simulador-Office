import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const fichasJs = fs.readFileSync(path.join(root, 'js/fichasAsociados.js'), 'utf8');
const crmJs = fs.readFileSync(path.join(root, 'js/crmComercializador.js'), 'utf8');

test('index.html incluye modal accesible #modalAuditoriaDocumento360, checkbox auto-auditar y banner de rechazados', () => {
  assert.match(html, /id="modalAuditoriaDocumento360"[^>]*role="dialog"[^>]*aria-modal="true"/);
  assert.match(html, /id="modalAuditoriaDocTitle"/);
  assert.match(html, /id="modalAuditoriaDocBody"/);
  assert.match(html, /id="subirDocAutoAuditar"[^>]*checked/);
  assert.match(html, /id="bannerAlertaDocsRechazadosAlta"[^>]*role="alert"/);
});

test('fichasAsociados.js expone auditoría individual, botones por fila, auto-auditar al subir y BCRA opcional', () => {
  assert.match(fichasJs, /auditarDocumentoIndividualFicha360\(/);
  assert.match(fichasJs, /verAuditoriaDocumentoFicha360\(/);
  assert.match(fichasJs, /ejecutarMotorExternoDoc360\(/);
  assert.match(fichasJs, /\/api\/asociados\/\$\{encodeURIComponent\(dniClean\)\}\/documentos\/auditar/);
  assert.match(fichasJs, /BCRA \(Opcional\)/);
  assert.match(fichasJs, /subirDocAutoAuditar/);
  assert.match(fichasJs, /ai-supervision-banner/);
  assert.match(fichasJs, /global\.auditarDocumentoIndividualFicha360 = auditarDocumentoIndividualFicha360/);
  assert.match(fichasJs, /global\.verAuditoriaDocumentoFicha360 = verAuditoriaDocumentoFicha360/);
  assert.match(fichasJs, /global\.ejecutarMotorExternoDoc360 = ejecutarMotorExternoDoc360/);
});

test('crmComercializador.js muestra advertencia operativa cuando el asociado posee documentos RECHAZADOS o VENCIDOS', () => {
  assert.match(crmJs, /bannerAlertaDocsRechazadosAlta/);
  assert.match(crmJs, /est === 'RECHAZADO' \|\| est === 'VENCIDO'/);
});
