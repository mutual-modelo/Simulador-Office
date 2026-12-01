import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Ficha Expediente: Localidad y Legajo Municipal mantienen alineación estándar de .form-group sin margin-bottom:0', () => {
  const js = fs.readFileSync(path.join(ROOT, 'js', 'fichaExpediente.js'), 'utf8');
  assert.doesNotMatch(
    js,
    /style="margin-bottom:0;"><label class="form-label">Localidad<\/label>/,
    'Localidad no debe tener style="margin-bottom:0;" que lo desalinea respecto a Email y Celular'
  );
  assert.doesNotMatch(
    js,
    /style="margin-bottom:0;"><label class="form-label">Legajo Municipal<\/label>/,
    'Legajo Municipal no debe tener style="margin-bottom:0;"'
  );
  assert.ok(js.includes('id="editLocalidad"'), 'Debe conservar #editLocalidad');
});

test('Topbar Buscar (Ctrl+K): visible únicamente para usuarios con rol Admin', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const mFn = html.match(/function tieneAccesoCommandMenu\(\)\s*\{([\s\S]*?)\n\s*\}/);
  assert.ok(mFn, 'Debe existir tieneAccesoCommandMenu()');
  const fnBody = mFn[1];
  assert.ok(!fnBody.includes('tieneAccesoPadronFichas'), 'No debe delegar a tieneAccesoPadronFichas (que habilita Analista)');
  assert.ok(!fnBody.includes("r === 'analista'"), 'No debe habilitar rol Analista para el botón Buscar');
  assert.ok(
    fnBody.includes('esAdminAuditoria') || fnBody.includes("r === 'admin'"),
    'Debe verificar rol Admin en tieneAccesoCommandMenu()'
  );
  assert.ok(html.includes('actualizarVisibilidadCommandBtn'), 'Debe existir actualizarVisibilidadCommandBtn');
  assert.ok(html.includes('js/fichaExpediente.js?v=17'), 'Debe actualizar fichaExpediente.js?v=17');
  assert.ok(html.includes('src/styles/simulador.css?v=8'), 'Debe actualizar simulador.css?v=8');
});

test('Auditoría Documental y Crediticia AMMER: encabezado normalizado al diseño blanco sin degradado azul', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'simulador.css'), 'utf8');
  const mHero = css.match(/\.audit20-hero\{([^}]*)\}/);
  assert.ok(mHero, 'Debe existir la regla .audit20-hero');
  const heroRule = mHero[1];
  assert.ok(!heroRule.includes('#0c2340') && !heroRule.includes('linear-gradient'), '.audit20-hero no debe usar fondo degradado azul');
  assert.ok(/background:\s*(#fff|#ffffff)\b/i.test(heroRule), '.audit20-hero debe usar fondo blanco');
  assert.ok(/color:\s*#0f2744\b/i.test(heroRule), '.audit20-hero debe usar texto oscuro #0f2744 sobre fondo blanco');
});
