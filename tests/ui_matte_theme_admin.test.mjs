import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Tema Blanco Mate base y Modo Oscuro Carbón Mate visible para todos en el encabezado (sin botón en sidebar)', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'simulador.css'), 'utf8');
  assert.ok(css.includes('--bg-paper:#FAF8F5'), 'Debe definir fondo Blanco Mate #FAF8F5');
  assert.ok(css.includes('--bg-card:#F4F1EA'), 'Debe definir superficie Blanco Mate #F4F1EA');
  assert.ok(css.includes('--color-brand-blue:#135596'), 'Debe conservar el azul institucional #135596');
  assert.ok(css.includes('[data-theme="dark"]'), 'Debe definir tema oscuro [data-theme="dark"]');
  assert.ok(css.includes('--bg-paper:#222120'), 'Debe definir fondo Gris Carbón Mate #222120 en oscuro');
  assert.ok(css.includes("feTurbulence type='fractalNoise'"), 'Debe incluir textura de papel SVG válida');

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('id="btnThemeToggleAdmin"'), 'Debe existir botón de tema en topbar');
  assert.ok(!html.includes('btnSidebarThemeToggleAdmin'), 'No debe existir botón de tema en el sidebar');
  assert.ok(!html.includes('function esRolAdminEditorial_'), 'El cambio de tema debe estar disponible para todos los usuarios');
  const idxNotif = html.indexOf('id="notifWrapper"');
  const idxTheme = html.indexOf('id="btnThemeToggleAdmin"');
  const idxHelp = html.indexOf('id="btnOpenFaqWiki"');
  assert.ok(idxNotif > 0 && idxTheme > idxNotif && idxHelp > idxTheme, 'El botón de tema debe ubicarse entre notificaciones y Centro de Ayuda');
});

test('Simulador fila activa en azul, encabezados blancos unificados y cobertura oscura completa', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'simulador.css'), 'utf8');

  const mRow = css.match(/\.matrix-table tr\.active-matrix-row\{([^}]*)\}/);
  assert.ok(mRow, 'Debe existir .matrix-table tr.active-matrix-row');
  assert.ok(!mRow[1].includes('#dcfce7') && !mRow[1].includes('#ecfdf5'), 'La fila seleccionada del simulador no debe ser verde');
  const mCol3 = css.match(/\.matrix-table td:nth-child\(3\)\{([^}]*)\}/);
  assert.ok(mCol3 && mCol3[1].includes('var(--text-main)'), 'La columna Monto de Cuota debe usar --text-main igual que las otras columnas');

  for (const heroClass of ['mp-hub-hero', 'wa-hub-hero', 'firmas-hero', 'audit20-hero']) {
    const m = css.match(new RegExp(`\\.${heroClass}\\{([^}]*)\\}`));
    assert.ok(m, `Debe existir .${heroClass}`);
    assert.ok(/background:\s*#ffffff/i.test(m[1]), `.${heroClass} debe usar fondo blanco en modo claro`);
    assert.ok(!m[1].includes('linear-gradient'), `.${heroClass} no debe usar degradado azul oscuro`);
  }

  for (const selector of [
    '[data-theme="dark"] #sidecreerConsultaCard',
    '[data-theme="dark"] .fv-tabs-bar',
    '[data-theme="dark"] .modal-window',
    '[data-theme="dark"] .offer-card-mutual',
    '[data-theme="dark"] .faq-category-header',
    '[data-theme="dark"] .wa-context-360',
    '[data-theme="dark"] .tlp-kpi-card',
    '[data-theme="dark"] .ui-skeleton'
  ]) {
    assert.ok(css.includes(selector), `Falta cobertura oscura para ${selector}`);
  }

  const mDniBanner = css.match(/\.doc-frente-dorso-banner\s*\{([^}]*)\}/);
  assert.ok(mDniBanner, 'Debe existir .doc-frente-dorso-banner');
  assert.ok(!mDniBanner[1].includes('linear-gradient'), '.doc-frente-dorso-banner no debe usar degradado azul');
  assert.ok(css.includes('.firmas-signature-light-box'), 'Debe existir .firmas-signature-light-box para mantener el recuadro de firma siempre claro');
  assert.ok(css.includes('[data-theme="dark"] .firmas-btn-soft-blue'), 'Los botones de Firmas deben adaptarse al modo oscuro');

  const idxFallbackBg = css.indexOf('[style*="background:#fff"]');
  const idxSigLight = css.lastIndexOf('[data-theme="dark"] .firmas-signature-light-box');
  assert.ok(idxFallbackBg > 0 && idxSigLight > idxFallbackBg, 'Las reglas de recuadro claro para firma deben ir después de los fallbacks [style*="background:#fff"]');

  for (const sel of [
    '[data-theme="dark"] .badge-Pendiente',
    '[data-theme="dark"] .tlp-mark',
    '[data-theme="dark"] .alert-policy-amber',
    '[data-theme="dark"] .doc-compact-card.is-observed',
    '[data-theme="dark"] .firmas-score-factor-pill',
    '[data-theme="dark"] .audit20-empty-split',
    '[data-theme="dark"] .audit20-pillar-row',
    '[data-theme="dark"] .audit20-btn--indigo',
    '[data-theme="dark"] .qr-toggle-box',
    '[data-theme="dark"] .add-doc-manual-bar',
    '[data-theme="dark"] details.ui-accordion > .ui-accordion-body',
    '[data-theme="dark"] .sim-admin-desglose-item',
    '[style*="background:#fef9c3"]',
    '[style*="background:#fef08a"]',
    '[style*="rgba(255,255,255,0.85)"]'
  ]) {
    assert.ok(css.includes(sel), `Falta regla oscura de contraste para ${sel}`);
  }
  assert.ok(!/^\s*--surface-card:\s*#ffffff;/m.test(css), 'No debe redefinirse --surface-card:#ffffff en :root luego del bloque [data-theme="dark"]');

  const firmasJs = fs.readFileSync(path.join(ROOT, 'js', 'firmasAmmer.js'), 'utf8');
  assert.ok(firmasJs.includes('firmas-score-factor-pill'), 'Los pills de factores Score AMMER deben usar .firmas-score-factor-pill');
  assert.ok(!/firmas-signature-light-[^>]+background:\s*#fff/i.test(firmasJs), 'No debe fijarse background:#ffffff inline en .firmas-signature-light-* para evitar colisión en cascada');
});

