import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

test('UI Integrity: todos los scripts locales (eager y lazy) referenciados en index.html existen en disco', () => {
  const scriptMatches = [...indexHtml.matchAll(/<script\s+[^>]*src="([^"]+)"/gi)];
  const lazyMatches = [...indexHtml.matchAll(/src:\s*'(js\/[^']+)'/gi)];
  const localScripts = [
    ...scriptMatches.map((m) => m[1]),
    ...lazyMatches.map((m) => m[1])
  ].filter((src) => !/^https?:\/\//i.test(src) && !src.startsWith('data:'));

  assert.ok(localScripts.length >= 7, 'Debe haber scripts eager y lazy declarados en index.html');
  for (const src of localScripts) {
    const cleanPath = src.split('?')[0].replace(/^\.\//, '');
    const fullPath = path.join(ROOT, cleanPath);
    assert.ok(fs.existsSync(fullPath), `Falta el script referenciado: ${cleanPath}`);
  }
});

test('UI Integrity: funciones críticas de onclick en index.html están definidas', () => {
  const requiredGlobals = [
    'cambiarPestana',
    'cambiarVistaPrincipal',
    'verFichaCompleta',
    'abrirModalSubirLoteExpediente',
    'ejecutarValidacionDniAudit20',
    'abrirValidacionRenaperAudit20',
    'setLinea',
    'setModo',
    'setPlazo',
    'normalizarNombreArchivoDrive',
    'toggleMenuAccionesFila',
    'cambiarTabFichaCompleta'
  ];

  const jsBundle = [
    indexHtml,
    ...fs.readdirSync(path.join(ROOT, 'js'))
      .filter((f) => f.endsWith('.js'))
      .map((f) => fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'))
  ].join('\n');

  for (const fnName of requiredGlobals) {
    const re = new RegExp(`(function\\s+${fnName}\\b|window\\.${fnName}\\s*=|global\\.${fnName}\\s*=)`);
    assert.match(jsBundle, re, `No se encontró definición o export para ${fnName}`);
  }
});

test('Reglamentación Drive: normalizarNombreArchivoDrive mantiene nomenclatura en MAYÚSCULAS', () => {
  const match = indexHtml.match(/function\s+normalizarNombreArchivoDrive\s*\([^)]*\)\s*\{[\s\S]*?\n\s{4}\}/);
  assert.ok(match, 'Debe existir normalizarNombreArchivoDrive en index.html');
  assert.match(match[0], /\.toUpperCase\(\)/, 'normalizarNombreArchivoDrive debe forzar .toUpperCase()');
});

test('Fase R2 Simulador: botón + Nueva Solicitud, slider, acordeón WhatsApp cerrado y Sidecreer/Fecha Cobro intactos', () => {
  assert.match(indexHtml, /id="btnSimuladorNuevaSolicitud"/, 'Falta botón + Nueva Solicitud en Simulador');
  assert.match(indexHtml, /id="amountSlider"/, 'Falta deslizador #amountSlider en Simulador');
  assert.match(indexHtml, /<details\s+id="simuladorWhatsappAccordion"\s+class="ui-accordion">/, 'El Gestor de WhatsApp debe estar en acordeón cerrado por defecto');
  assert.match(indexHtml, /id="sidecreerConsultaCard"/, 'Debe mantenerse la consulta de disponible Sidecreer');
  assert.match(indexHtml, /Fecha de Cobro de la 1er Cuota:/, 'Debe mantenerse Fecha de Cobro de la 1er Cuota');
});

test('Fase R3 Operación Pesada: breadcrumbs, acordeones Firmas/Carteras y Quick Drawer CRM', () => {
  assert.match(indexHtml, /id="firmasModalidadAccordion"/, 'Falta acordeón de modalidad en Firmas AMMER');
  assert.match(indexHtml, /id="carterasCargaAccordion"/, 'Falta acordeón colapsable en Análisis de Carteras');
  assert.match(indexHtml, /function\s+abrirDrawerResumenCrm\b/, 'Falta función abrirDrawerResumenCrm para Vista Rápida');
  assert.match(indexHtml, /class="ui-breadcrumb"/, 'Faltan breadcrumbs contextuales en vistas CRM/Operación');
});

test('Fase R4 Móvil y Portales: Bottom Tab Bar, FAB y respeto de rol Comercializador', () => {
  assert.match(indexHtml, /id="mobileBottomTabBar"/, 'Falta Tab Bar móvil #mobileBottomTabBar');
  assert.match(indexHtml, /id="mobileFabNuevaSolicitud"/, 'Falta FAB móvil #mobileFabNuevaSolicitud');
  assert.match(indexHtml, /id="mobileTabAuditoria"/, 'Falta #mobileTabAuditoria con control por rol');
});

test('Fase R5 Mutual Pay Backoffice: acordeones progresivos y tabs ARIA', () => {
  assert.match(indexHtml, /id="mpConveniosAccordion"/, 'Falta acordeón de Convenios en Mutual Pay');
  assert.match(indexHtml, /id="mpTransaccionesQrAccordion"/, 'Falta acordeón de Monitor QR en Mutual Pay');
  assert.match(indexHtml, /id="mpAuditLogsAccordion"/, 'Falta acordeón de Bitácora en Mutual Pay');
});
