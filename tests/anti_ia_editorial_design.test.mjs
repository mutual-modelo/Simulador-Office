import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Anti-IA v4: andamiaje técnico limpio (sin react-example ni artefactos de builder)', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.notEqual(pkg.name, 'react-example', 'package.json no debe conservar el nombre genérico react-example');
  assert.equal(pkg.name, 'mutual-modelo-backoffice');

  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'metadata.json'), 'utf8'));
  assert.equal(meta.majorCapabilities, undefined, 'metadata.json no debe incluir majorCapabilities de exportación');
});

test('Anti-IA v4: defensas anti-scraping, robots.txt, TDM-Reservation y meta noai', () => {
  const robots = fs.readFileSync(path.join(ROOT, 'public', 'robots.txt'), 'utf8');
  for (const bot of ['GPTBot', 'ClaudeBot', 'CCBot', 'Google-Extended', 'Bytespider', 'Meta-ExternalAgent']) {
    assert.ok(robots.includes(`User-agent: ${bot}`), `public/robots.txt debe bloquear a ${bot}`);
  }

  const tdm = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', '.well-known', 'tdmrep.json'), 'utf8'));
  assert.equal(tdm[0]['tdm-reservation'], 1, 'tdmrep.json debe declarar tdm-reservation: 1');

  for (const hdrPath of [path.join(ROOT, '_headers'), path.join(ROOT, 'public', '_headers')]) {
    const hdr = fs.readFileSync(hdrPath, 'utf8');
    assert.match(hdr, /X-Robots-Tag:\s*noindex,\s*nofollow,\s*noai,\s*noimageai/i);
    assert.match(hdr, /TDM-Reservation:\s*1/i);
  }

  for (const htmlFile of ['index.html', 'firmar.html', 'verificar.html']) {
    const html = fs.readFileSync(path.join(ROOT, htmlFile), 'utf8');
    assert.match(html, /<meta[^>]+name="robots"[^>]+noai,\s*noimageai/i, `${htmlFile} debe declarar meta robots noai/noimageai`);
    assert.match(html, /<meta[^>]+name="tdm-reservation"[^>]+content="1"/i, `${htmlFile} debe declarar meta tdm-reservation`);
  }
});

test('Anti-IA v4: estética editorial sin bordes laterales de color en KPIs, sin violeta/rosa en avatares e iconografía SVG', () => {
  const uiIcons = fs.readFileSync(path.join(ROOT, 'js', 'uiIcons.js'), 'utf8');
  assert.match(uiIcons, /global\.uiIcon\s*=\s*uiIcon/);

  const css = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'simulador.css'), 'utf8');
  assert.ok(!css.includes('.home-kpi-card--ok {\n  border-left: 4px solid'), 'Los KPIs no deben usar bordes laterales gruesos de color');
  assert.ok(!css.includes('.bg-indigo-600 { background-color: #4f46e5; }'), 'No deben quedar acentos índigo por defecto');
  assert.ok(css.includes('.login-editorial-shell'), 'Debe existir el layout editorial asimétrico de login');
  assert.ok(css.includes('.ai-supervision-banner'), 'Debe existir la banda de supervisión humana');
  assert.ok(css.includes('.institutional-colophon'), 'Debe existir el colofón institucional');

  const inicioJs = fs.readFileSync(path.join(ROOT, 'js', 'dashboardInicio.js'), 'utf8');
  assert.ok(!inicioJs.includes('#8b5cf6'), 'AVATAR_PALETTES no debe incluir violeta #8b5cf6');
  assert.ok(!inicioJs.includes('#ec4899'), 'AVATAR_PALETTES no debe incluir rosa #ec4899');
  assert.ok(inicioJs.includes('home-kpi-card--lead'), 'Inicio debe marcar el KPI principal para la banda asimétrica');

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const loginChunk = html.slice(html.indexOf('id="loginScreenWrapper"'), html.indexOf('id="appLayout"'));
  assert.ok(loginChunk.includes('login-editorial-shell'), 'El login debe usar la composición editorial asimétrica');
  assert.ok(!/[👁️🔒⏱️🔐]/.test(loginChunk), 'El login no debe usar emojis como íconos');
  assert.ok(!html.includes('NO-AI / TDM-RESERVATION'), 'No debe haber texto visible NO-AI / TDM-RESERVATION en la UI');
  assert.ok(html.includes('class="institutional-colophon"'), 'El backoffice debe incluir el colofón institucional');
});

test('Anti-IA v5: sistema unificado Mutual Modelo App <-> Backoffice con aislamiento estricto de #view-simulador', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const idxSimCss = html.indexOf('src/styles/simulador.css');
  const idxEdCss = html.indexOf('src/styles/backoffice-editorial.css');
  assert.ok(idxSimCss > 0 && idxEdCss > idxSimCss, 'backoffice-editorial.css debe cargarse después de simulador.css');

  const edCss = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'backoffice-editorial.css'), 'utf8');
  for (const token of ['#0F2744', '#135596', '#F4F1EA', '#FAF8F5', '#E5DFD3', '#EAE4D9']) {
    assert.ok(edCss.includes(token), `backoffice-editorial.css debe incluir el token ${token} de la app Mutual Modelo`);
  }
  assert.ok(edCss.includes('.app-view:not(#view-simulador)'), 'Las reglas de vista deben aislar estrictamente a #view-simulador');
  assert.ok(edCss.includes('[data-theme="dark"]'), 'backoffice-editorial.css debe incluir cobertura de modo oscuro');
  assert.ok(edCss.lastIndexOf('.firmas-signature-light-box') > edCss.lastIndexOf('[data-theme="dark"] .app-view'), 'firmas-signature-light-box debe permanecer al final de la cascada');

  const navBarsChunk = html.slice(html.indexOf('id="fichasValidacionesTopBar"'), html.indexOf('id="view-inicio"'));
  assert.ok(!/[🗂️👥🤖✍️📊🏛️💳📂💬📜]/.test(navBarsChunk), 'Las barras de sub-tabs no deben usar emojis como íconos');

  const mobileBarChunk = html.slice(html.indexOf('id="mobileBottomTabBar"'), html.indexOf('<!-- MODAL 1:'));
  assert.ok(!/[🧮📋🗂️]/.test(mobileBarChunk), 'La barra móvil inferior no debe usar emojis como íconos');
});

test('Backoffice v6: contrato visual único, paginación universal, Hub Asociados 360°, fix overflow y sanitización', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const v6Css = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'backoffice-v6.css'), 'utf8');
  const cuadJs = fs.readFileSync(path.join(ROOT, 'js', 'evaluacionesCuad.js'), 'utf8');
  const fedemJs = fs.readFileSync(path.join(ROOT, 'js', 'evaluacionesFedem.js'), 'utf8');
  const scJs = fs.readFileSync(path.join(ROOT, 'js', 'evaluacionesSidecreer.js'), 'utf8');

  assert.ok(html.includes('src/styles/backoffice-v6.css'), 'index.html debe cargar backoffice-v6.css');
  assert.ok(html.includes('js/uiPagination.js'), 'index.html debe cargar js/uiPagination.js');
  assert.ok(html.includes('js/asociadoHub360.js'), 'index.html debe cargar js/asociadoHub360.js');
  assert.ok(html.includes('id="asoc360ContextShell"'), 'Asociados debe montar la cabecera Ficha 360°');
  assert.ok(html.includes('id="btnToolsLimpiarPruebas"'), 'Limpiar Pruebas debe estar centralizado en Herramientas');

  assert.ok(v6Css.includes('white-space: nowrap !important;'), 'v6 debe evitar wrapping en columnas DNI/CUIL');
  assert.ok(v6Css.includes('#view-historial-teleprom .tlp-wa-shell'), 'v6 debe corregir corte inferior en Teleprom');
  assert.ok(v6Css.includes('#view-mutual-pay .mp-sidebar'), 'v6 debe transformar el sidebar de Mutual APP en tabs horizontales');

  assert.ok(!cuadJs.includes('placeholder="Ej: 24399734"'), 'CUAD no debe exponer DNI real en placeholder');
  assert.ok(!fedemJs.includes('placeholder="Ej: 25684014"'), 'FEDEM no debe exponer DNI real en placeholder');
  assert.ok(!scJs.includes('placeholder="5049 6200 1234 5678"'), 'SIDECREER no debe exponer tarjeta realista en placeholder');
  assert.ok(!scJs.includes('placeholder="30111222"'), 'SIDECREER no debe exponer DNI realista en placeholder');
  assert.ok(!html.includes('Ej: 12345'), 'index.html no debe exponer Ej: 12345');
});


