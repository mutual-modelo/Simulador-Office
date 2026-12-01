import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Fase A3: index.html contiene barras de Vistas Guardadas y estilos Timeline 360', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('id="vistasGuardadasComercializador"'));
  assert.ok(html.includes('id="vistasGuardadasMutualPropias"'));
  assert.ok(html.includes('id="vistasGuardadasMutual"'));
  assert.ok(html.includes('.saved-view-chip'));
  assert.ok(html.includes('.timeline-360-item'));
});

test('Fase A3: crmComercializador.js y crmTableros.js integran Vistas Guardadas persistentes', () => {
  const comJs = fs.readFileSync(path.join(ROOT, 'js/crmComercializador.js'), 'utf8');
  const tabJs = fs.readFileSync(path.join(ROOT, 'js/crmTableros.js'), 'utf8');

  assert.ok(comJs.includes('window.renderVistasGuardadas = renderVistasGuardadas'));
  assert.ok(comJs.includes('window.aplicarVistaGuardada = aplicarVistaGuardada'));
  assert.ok(comJs.includes('window.guardarVistaActual = guardarVistaActual'));
  assert.ok(comJs.includes('window.eliminarVistaGuardada = eliminarVistaGuardada'));
  assert.ok(comJs.includes('Pendientes >48h'));
  assert.ok(tabJs.includes("renderVistasGuardadas('mutualPropias')"));
  assert.ok(tabJs.includes("renderVistasGuardadas('mutual')"));
});

test('Fase A3: fichaExpediente.js y fichasAsociados.js integran Timeline Unificado 360', () => {
  const fichaJs = fs.readFileSync(path.join(ROOT, 'js/fichaExpediente.js'), 'utf8');
  const asocJs = fs.readFileSync(path.join(ROOT, 'js/fichasAsociados.js'), 'utf8');

  assert.ok(fichaJs.includes('fichaTimeline360Details'));
  assert.ok(fichaJs.includes('/api/crm/timeline-360'));
  assert.ok(fichaJs.includes('window.filtrarTimeline360Expediente = filtrarTimeline360Expediente'));
  assert.ok(asocJs.includes('padronTimeline360Body'));
  assert.ok(asocJs.includes('/api/crm/timeline-360'));
  assert.ok(asocJs.includes('global.filtrarTimelinePadron360 = filtrarTimelinePadron360'));
});

test('CRM Tableros: OFERTA / ANALISTA muestra el estado de propuesta en una fila inferior separada', () => {
  const tabJs = fs.readFileSync(path.join(ROOT, 'js/crmTableros.js'), 'utf8');
  const matches = tabJs.match(/<div style="font-size:0\.65rem;color:#0369a1;margin-top:1px;line-height:1\.2;">' \+ sanitizeHTML\(prop\.estadoPropuesta \|\| 'Oferta'\)/g) || [];
  assert.equal(matches.length, 2, 'Ambas tablas de Mutual (Propias y Red Comercial) deben ubicar estadoPropuesta en fila debajo');
  assert.doesNotMatch(tabJs, /<span style="font-size:0\.65rem;color:#0369a1;">· ' \+ sanitizeHTML\(prop\.estadoPropuesta/);
});
