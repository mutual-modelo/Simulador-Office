import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const fichaJs = fs.readFileSync(path.join(ROOT, 'js/fichaExpediente.js'), 'utf8');
const audit20Js = fs.readFileSync(path.join(ROOT, 'js/auditoria20.js'), 'utf8');
const firmasJs = fs.readFileSync(path.join(ROOT, 'js/firmasAmmer.js'), 'utf8');
const crmJs = fs.readFileSync(path.join(ROOT, 'js/crmComercializador.js'), 'utf8');
const fichas360Js = fs.readFileSync(path.join(ROOT, 'js/fichasAsociados.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const cssText = fs.readFileSync(path.join(ROOT, 'src/styles/simulador.css'), 'utf8');
const codeGs = fs.readFileSync(path.join(ROOT, 'Code.gs'), 'utf8');

test('Tarea 1: Encabezado 2 filas (.ficha-header-card) con soporte claro/oscuro', () => {
  for (const cls of ['.ficha-header-card', '.ficha-header-top', '.ficha-header-meta', '.ficha-header-actions', '.ficha-header-controls']) {
    assert.ok(cssText.includes(cls), `Falta clase CSS ${cls}`);
    assert.ok(fichaJs.includes(cls.slice(1)), `fichaExpediente.js debe usar ${cls}`);
  }
  assert.ok(cssText.includes('[data-theme="dark"] .ficha-header-card'));
});

test('Tarea 2: Modos Original y Firma Aislada en auditoria20.js, firmasAmmer.js y Ficha 360', () => {
  assert.ok(audit20Js.includes('global.alternarModoFirmaDniAudit20 = alternarModoFirmaDniAudit20'));
  assert.ok(audit20Js.includes('data.recorte_firma_dni_original_b64'));
  assert.ok(!audit20Js.includes('recorte_firma_dni_original_b64 || data.dni_frente_b64'), 'Firma original no debe caer al frente completo del DNI');
  assert.ok(audit20Js.includes('📷 Modo Original'));
  assert.ok(audit20Js.includes('✒️ Modo Firma Aislada'));
  assert.ok(firmasJs.includes('window.alternarModoFirmaDniFirmas = function alternarModoFirmaDniFirmas'));
  assert.ok(firmasJs.includes('recorte_firma_dni_original_b64'));
  assert.ok(fichas360Js.includes('identidad_capturas'));
  assert.ok(fichas360Js.includes('📷 Modo Original'));
  assert.ok(fichas360Js.includes('✒️ Modo Firma Aislada'));
});

test('Panel de Nota de Auditoría Obligatoria vive en Resumen y no se duplica en Auditoría', () => {
  assert.ok(firmasJs.includes('notaAuditoriaPanelHtml'));
  assert.ok(firmasJs.includes('window.actualizarEstadoNotaAuditoriaFirma'));
  assert.equal((firmasJs.match(/id="txtReviewNotaObligatoria"/g) || []).length, 1);
  const iRes = firmasJs.indexOf("{ k: 'resumen', lbl: 'Resumen'");
  assert.ok(firmasJs.slice(iRes, iRes + 500).includes('notaAuditoriaPanelHtml'));
});

test('Tarea 3: Persistencia completa en Apps Script + Drive + Supabase e idempotencia en Code.gs', () => {
  assert.ok(crmJs.includes('callApi(payloadParaBackend'));
  assert.ok(crmJs.includes("action: 'subirAdjuntoAdicional'"));
  assert.ok(crmJs.includes('renderSolicitudPayload.omitir_replica_sheets = Boolean(gasOk)'));
  assert.ok(indexHtml.includes('tarjeta_sidecreer_titular'));
  assert.ok(indexHtml.includes('archivos_adjuntos_json'));
  assert.ok(indexHtml.includes('capturas_identidad_json'));
  assert.ok(codeGs.includes('let existingRowNum = encontrarFilaPorId_(sheet, map, idSolicitud);'));
  assert.ok(codeGs.includes("set('Tarjeta_Sidecreer_Titular'"));
});

test('Tarea 4: Leyenda dinámica de campos faltantes en los 3 formularios', () => {
  assert.ok(indexHtml.includes('function actualizarLeyendaCamposFaltantes(formId)'));
  assert.ok(indexHtml.includes('function vincularLeyendaCamposFaltantes(formId)'));
  assert.ok(indexHtml.includes('id="missingFields-formAltaAsociado"'));
  assert.ok(indexHtml.includes('id="missingFields-formAltaSolicitud"'));
  assert.ok(fichaJs.includes('id="missingFields-formEditSolicitante"'));
  assert.ok(fichaJs.includes("window.vincularLeyendaCamposFaltantes('formEditSolicitante')"));
});

test('Tarea 5 y 6: Propuesta aceptada en verde, sin Enviar por Bot ni Auditor Documental en Resumen', () => {
  assert.ok(fichaJs.includes("offer-card-mutual' + (esPropuestaAceptada ? ' is-accepted' : '')"));
  assert.ok(fichaJs.includes('offer-accepted-banner'));
  assert.ok(cssText.includes('.offer-card-mutual.is-accepted'));
  assert.ok(cssText.includes('[data-theme="dark"] .offer-card-mutual.is-accepted'));
  assert.ok(!fichaJs.includes('🤖 Enviar por Bot'), 'No debe mostrarse Enviar por Bot en Propuesta');
});

test('Tarea 7 y 8: Bitácora unificada con Timeline 360° y pestaña Análisis solo Admin/Analista', () => {
  assert.ok(fichaJs.includes('bitacora-unificada-shell'));
  assert.ok(fichaJs.includes('bitacora-sys-event'));
  assert.ok(fichaJs.includes("k: 'chat'"));
  assert.ok(fichaJs.includes('data-ficha-tab="analisis"'));
  assert.ok(fichaJs.includes('data-ficha-panel="analisis"'));
  assert.ok(fichaJs.includes("rolLow.includes('admin') || rolLow.includes('analista')"));
  assert.ok(indexHtml.includes("['resumen', 'solicitante', 'legajo', 'analisis', 'bitacora']"));
});
