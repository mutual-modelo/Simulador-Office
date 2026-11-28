import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const HTML_FILES = ['index.html', 'firmar.html', 'verificar.html'].filter((f) =>
  fs.existsSync(path.join(ROOT, f))
);

function stripTagContent(html, tag) {
  return html.replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi'), '');
}

function getAttr(attrs, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = attrs.match(re);
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : null;
}

test('WCAG A11y: archivos HTML tienen lang, title y sin tabindex positivo', () => {
  assert.ok(HTML_FILES.length > 0, 'Debe existir al menos un archivo HTML');
  for (const file of HTML_FILES) {
    const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
    assert.match(html, /<html[^>]*\blang=["'][a-z]{2}(?:-[A-Z]{2})?["']/i, `${file}: falta <html lang="...">`);
    assert.match(html, /<title>[^<]+<\/title>/i, `${file}: falta <title> no vacío`);
    const badTabIndex = html.match(/\btabindex=["']([1-9]\d*)["']/gi);
    assert.equal(badTabIndex, null, `${file}: evitar tabindex positivo (${badTabIndex?.join(', ')})`);
  }
});

test('WCAG A11y: todas las imágenes <img> tienen atributo alt', () => {
  for (const file of HTML_FILES) {
    const clean = stripTagContent(stripTagContent(fs.readFileSync(path.join(ROOT, file), 'utf8'), 'script'), 'style');
    const imgs = [...clean.matchAll(/<img\b([^>]*)>/gi)];
    const sinAlt = imgs.filter((m) => getAttr(m[1], 'alt') === null);
    assert.equal(
      sinAlt.length,
      0,
      `${file}: ${sinAlt.length} imagen(es) sin atributo alt`
    );
  }
});

test('WCAG A11y: botones estáticos tienen nombre accesible (texto, aria-label o title)', () => {
  for (const file of HTML_FILES) {
    const clean = stripTagContent(stripTagContent(fs.readFileSync(path.join(ROOT, file), 'utf8'), 'script'), 'style');
    const buttons = [...clean.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)];
    const unlabeled = [];
    for (const m of buttons) {
      const attrs = m[1];
      const inner = stripTagContent(m[2], 'svg').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const ariaLabel = getAttr(attrs, 'aria-label');
      const ariaLabelledBy = getAttr(attrs, 'aria-labelledby');
      const title = getAttr(attrs, 'title');
      if (!inner && !ariaLabel && !ariaLabelledBy && !title) {
        unlabeled.push(`<button ${attrs.slice(0, 80)}>`);
      }
    }
    assert.equal(
      unlabeled.length,
      0,
      `${file}: botones sin nombre accesible: ${unlabeled.slice(0, 5).join(' | ')}`
    );
  }
});

test('WCAG A11y: campos de formulario visibles tienen label, aria-label, title o placeholder (sin regresiones)', () => {
  for (const file of HTML_FILES) {
    const clean = stripTagContent(stripTagContent(fs.readFileSync(path.join(ROOT, file), 'utf8'), 'script'), 'style');
    const labelFors = new Set(
      [...clean.matchAll(/<label\b[^>]*\bfor=["']([^"']+)["']/gi)].map((m) => m[1])
    );
    const wrappedByLabel = new Set();
    for (const lm of clean.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/gi)) {
      for (const cm of lm[1].matchAll(/<(input|select|textarea)\b([^>]*)>/gi)) {
        const cid = getAttr(cm[2], 'id');
        if (cid) wrappedByLabel.add(cid);
      }
    }
    const controls = [...clean.matchAll(/<(input|select|textarea)\b([^>]*)>/gi)];
    const sinEtiqueta = [];
    for (const m of controls) {
      const tag = m[1].toLowerCase();
      const attrs = m[2];
      const type = (getAttr(attrs, 'type') || '').toLowerCase();
      if (tag === 'input' && (type === 'hidden' || type === 'submit' || type === 'button')) continue;
      if (/display\s*:\s*none/i.test(getAttr(attrs, 'style') || '') || getAttr(attrs, 'aria-hidden') === 'true') continue;
      const id = getAttr(attrs, 'id');
      const hasLabel = id && (labelFors.has(id) || wrappedByLabel.has(id));
      const hasAria = getAttr(attrs, 'aria-label') || getAttr(attrs, 'aria-labelledby');
      const hasTitleOrPlaceholder = getAttr(attrs, 'title') || getAttr(attrs, 'placeholder');
      if (!hasLabel && !hasAria && !hasTitleOrPlaceholder) {
        sinEtiqueta.push(`<${tag} ${attrs.slice(0, 80)}>`);
      }
    }
    const maxLegacy = file === 'index.html' ? 95 : 15;
    assert.ok(
      sinEtiqueta.length <= maxLegacy,
      `${file}: aumentaron los controles sin etiqueta accesible (${sinEtiqueta.length} > ${maxLegacy}): ${sinEtiqueta.slice(0, 5).join(' | ')}`
    );
  }
});
