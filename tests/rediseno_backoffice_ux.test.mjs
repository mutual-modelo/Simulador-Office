import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const inicioJs = fs.readFileSync(path.join(ROOT, 'js', 'dashboardInicio.js'), 'utf8');
const mvpJs = fs.readFileSync(path.join(ROOT, 'js', 'mutualPayMvpBackoffice.js'), 'utf8');
const sidecreerJs = fs.readFileSync(path.join(ROOT, 'js', 'evaluacionesSidecreer.js'), 'utf8');
const fichasJs = fs.readFileSync(path.join(ROOT, 'js', 'fichasAsociados.js'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'simulador.css'), 'utf8');
const designMd = fs.readFileSync(path.join(ROOT, 'DESIGN.md'), 'utf8');

test('Fase 1: Topbar limpia con menú Herramientas + Guía contextual y Sidebar por 5 dominios', () => {
  assert.match(indexHtml, /id="btnContextualGuideTopbar"/);
  assert.match(indexHtml, /id="topbarToolsWrapper"/);
  assert.match(indexHtml, /id="topbarToolsPopover"/);
  assert.match(indexHtml, /window\.toggleTopbarToolsMenu/);
  assert.match(indexHtml, /window\.cerrarTopbarToolsMenu/);

  for (const domainTitle of ['Operaciones', 'Asociados y Legajos', 'Evaluaciones y Cartera', 'Ecosistema y Canales']) {
    assert.ok(indexHtml.includes(domainTitle), `Falta dominio "${domainTitle}" en el sidebar`);
  }
  assert.match(indexHtml, /id="btnNavInicio"/);
  assert.match(indexHtml, /id="btnNavEvalCuad"/);
  assert.match(indexHtml, /id="btnNavEvalFedem"/);
  assert.match(indexHtml, /id="btnNavEvalSidecreer"/);
});

test('Fase 2: Nuevo Inicio · Centro de Mando, aterrizaje por rol, Avatares Inkfolk y Guía Rápida', () => {
  assert.match(indexHtml, /<section id="view-inicio" class="app-view">/);
  assert.match(indexHtml, /js\/dashboardInicio\.js/);
  assert.match(indexHtml, /cambiarPestana\(esRolInternoInicio \? 'view-inicio' : 'view-simulador'\)/);

  assert.match(inicioJs, /function renderAvatarInkfolkSvg\(/);
  assert.match(inicioJs, /function abrirGuiaRapidaContextual\(/);
  assert.match(inicioJs, /function initDashboardInicio\(/);
  assert.match(inicioJs, /Esperando tu acción/);
  assert.match(inicioJs, /Siguiente paso sugerido/);
  assert.match(inicioJs, /\/api\/sidecreer\/agentes/);
});

test('Fase 3 y 4: Modo enfocado de Evaluaciones, Barra Tally y Drawer 360° + Avatar Inkfolk en Fichas', () => {
  assert.match(mvpJs, /function aplicarModoEnfocadoMpMvp\(/);
  assert.match(mvpJs, /function toggleSidebarInternaMpMvp\(/);
  assert.match(mvpJs, /mpmvp-eval-focus-bar/);
  assert.match(mvpJs, /mpmvp-workspace--focused/);
  assert.match(sidecreerJs, /ev-tally-bar/);
  assert.match(indexHtml, /drawer-360-profile/);
  assert.match(indexHtml, /drawer-360-timeline/);
  assert.match(fichasJs, /renderAvatarInkfolkSvg/);
});

test('Fase 5: Estilos UX v3 con Dark Mode antes del recuadro blanco final y DESIGN.md actualizado', () => {
  const idxV3 = css.indexOf('.home-hub-shell');
  const idxDarkV3 = css.indexOf('[data-theme="dark"] .home-hub-hero');
  const idxWhite = css.lastIndexOf('.firmas-signature-light-box');
  assert.ok(idxV3 > 0 && idxDarkV3 > idxV3 && idxWhite > idxDarkV3, 'Los estilos UX v3 y su Dark Mode deben preceder a .firmas-signature-light-box');
  assert.ok(css.includes('prefers-reduced-motion: reduce'), 'Debe respetar prefers-reduced-motion');
  assert.ok(designMd.includes('Reglas Anti-Slop'), 'DESIGN.md debe documentar reglas Anti-Slop');
});
