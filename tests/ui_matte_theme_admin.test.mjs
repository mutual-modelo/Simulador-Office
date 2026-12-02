import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Tema Blanco Mate base y Modo Oscuro Carbón Mate exclusivo para rol Admin', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'simulador.css'), 'utf8');
  assert.ok(css.includes('--bg-paper:#FAF8F5'), 'Debe definir fondo Blanco Mate #FAF8F5');
  assert.ok(css.includes('--bg-card:#F4F1EA'), 'Debe definir superficie Blanco Mate #F4F1EA');
  assert.ok(css.includes('--color-brand-blue:#135596'), 'Debe conservar el azul institucional #135596');
  assert.ok(css.includes('[data-theme="dark"]'), 'Debe definir tema oscuro [data-theme="dark"]');
  assert.ok(css.includes('--bg-paper:#222120'), 'Debe definir fondo Gris Carbón Mate #222120 en oscuro');
  assert.ok(css.includes("feTurbulence type='fractalNoise'"), 'Debe incluir textura de papel SVG válida');

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('id="btnThemeToggleAdmin"'), 'Debe existir botón de tema en topbar');
  assert.ok(html.includes('id="btnSidebarThemeToggleAdmin"'), 'Debe existir botón de tema en el sidebar');
  assert.ok(html.includes('function esRolAdminEditorial_'), 'Debe validar rol Admin para habilitar tema oscuro');
  assert.ok(html.includes('sincronizarTemaEditorialAdmin_(null)'), 'Debe forzar modo claro cuando no hay sesión');
  assert.ok(html.includes('if (esAdminMenu)'), 'El botón del sidebar debe renderizarse solo bajo esAdminMenu');
});
