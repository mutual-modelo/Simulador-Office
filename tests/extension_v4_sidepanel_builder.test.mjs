import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const EXT_DIR = path.join(ROOT, "extension-ammer");

test("Manifest v4.0.0 habilita Side Panel, permisos y atajos de teclado", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(EXT_DIR, "manifest.json"), "utf8"));
  assert.equal(manifest.version, "4.0.0");
  assert.ok(manifest.permissions.includes("sidePanel"), "Debe incluir permiso sidePanel");
  assert.equal(manifest.side_panel?.default_path, "sidepanel.html");
  assert.ok(manifest.commands?._execute_action, "Debe incluir comando _execute_action");
  assert.ok(manifest.commands?.open_split_view, "Debe incluir comando open_split_view");
  assert.ok(manifest.commands?.run_suggested_macro, "Debe incluir comando run_suggested_macro");
});

test("Side Panel v4.0 posee 4 pestañas, Constructor Visual, Depurador y Acordeón de Escritorio", () => {
  const html = fs.readFileSync(path.join(EXT_DIR, "sidepanel.html"), "utf8");
  assert.ok(html.includes('data-tab="inicio"'));
  assert.ok(html.includes('data-tab="flujos"'));
  assert.ok(html.includes('data-tab="respaldo"'));
  assert.ok(html.includes('data-tab="ajustes"'));
  assert.ok(html.includes('id="btn_step_pick_element"'), "Debe incluir botón de selector visual en pantalla");
  assert.ok(html.includes('id="btn_bld_run_all"'), "Debe incluir ejecución completa en constructor");
  assert.ok(html.includes('id="btn_bld_run_next"'), "Debe incluir ejecución paso a paso");
  assert.ok(html.includes('id="btn_bld_relink_error"'), "Debe incluir botón re-vincular elemento ante error");
  assert.ok(html.includes('<details id="acc_escritorio"'), "Herramientas de escritorio deben ir en acordeón <details>");
  assert.ok(html.includes('id="btn_trigger_power_automate"'), "Acordeón debe conservar Power Automate Desktop");
  assert.ok(html.includes('id="btn_generar_ahk"'), "Acordeón debe conservar AutoHotkey");
});

test("Catalogo compartido v4.0 expone variables, tipos inteligentes y 3 plantillas oficiales", () => {
  const catalogSrc = fs.readFileSync(path.join(EXT_DIR, "catalog.js"), "utf8");
  const sandbox = {};
  const fn = new Function("window", catalogSrc);
  fn(sandbox);
  const cat = sandbox.AmmerCatalog;
  assert.ok(cat, "Debe exportar window.AmmerCatalog");
  assert.equal(cat.VERSION, "4.0.0");
  assert.ok(cat.VARIABLES.some((v) => v.token === "{DNI}"));
  assert.ok(cat.VARIABLES.some((v) => v.token === "{TARJETA_SIDECREER}"));
  assert.ok(cat.VARIABLES.some((v) => v.token === "{TITULAR_SIDECREER}"));
  assert.ok(cat.TIPOS_PASO.wait_for_element, "Debe incluir paso inteligente wait_for_element");
  assert.ok(cat.TIPOS_PASO.if_exists, "Debe incluir paso condicional if_exists");
  assert.equal(cat.PLANTILLAS_OFICIALES.length, 3, "Debe incluir 3 plantillas oficiales");
  assert.ok(cat.resumirPaso({ tipo: "wait_for_element", label: "Botón", timeoutMs: 8000 }).includes("8s"));
  assert.ok(cat.resumirPaso({ tipo: "if_exists", condicion: "no_existe", accionSi: "detener", label: "Alerta" }).includes("detener flujo"));
});

test("Background v4.0 configura Side Panel, Picker Builder, wait_for_element, if_exists y corrige macroMeta", () => {
  const bg = fs.readFileSync(path.join(EXT_DIR, "background.js"), "utf8");
  assert.ok(bg.includes("setPanelBehavior({ openPanelOnActionClick: true })"));
  assert.ok(bg.includes('accion === "PICK_ELEMENT_FOR_BUILDER"'));
  assert.ok(bg.includes('accion === "EJECUTAR_PASO_INDIVIDUAL"'));
  assert.ok(bg.includes('accion === "SYNC_THEME"'));
  assert.ok(bg.includes('p.tipo === "wait_for_element"'));
  assert.ok(bg.includes('p.tipo === "if_exists"'));
  assert.ok(bg.includes("func: async (pasos, ctxExp, macroMeta, seedDatos)"), "Debe recibir macroMeta como 3er parámetro");
  assert.ok(bg.includes("autoparametrizarValor"), "Grabador v2 debe autoparametrizar valores del expediente");
});

test("Sistema de diseño Papel Mate soporta tema claro y oscuro sincronizado", () => {
  const css = fs.readFileSync(path.join(EXT_DIR, "styles.css"), "utf8");
  assert.ok(css.includes(':root[data-theme="light"]'));
  assert.ok(css.includes(':root[data-theme="dark"]'));
  assert.ok(css.includes("#FAF8F5"));
  assert.ok(css.includes("#222120"));
  assert.ok(css.includes("#135596"));
  assert.ok(css.includes("#4D8FD6"));
  const bridge = fs.readFileSync(path.join(EXT_DIR, "bridge_simulador.js"), "utf8");
  assert.ok(bridge.includes("EXT_VERSION = '4.0.0'"));
  assert.ok(bridge.includes("ammer_paper_theme"));
  assert.ok(bridge.includes("SYNC_THEME"));
});

test("Paquete downloads/ammer-extension-v4.0.0.zip existe y referencias de la app apuntan a v4.0.0", () => {
  const zipPath = path.join(ROOT, "downloads", "ammer-extension-v4.0.0.zip");
  assert.ok(fs.existsSync(zipPath), "Debe existir downloads/ammer-extension-v4.0.0.zip");
  assert.ok(fs.statSync(zipPath).size > 20000, "El zip v4.0.0 debe contener todos los archivos");
  const idx = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.ok(idx.includes("AMMER_EXT_LATEST_VER = '4.0.0'"));
  assert.ok(idx.includes("ammer-extension-v4.0.0.zip"));
  const firmas = fs.readFileSync(path.join(ROOT, "js", "firmasAmmer.js"), "utf8");
  assert.ok(firmas.includes("downloads/ammer-extension-v4.0.0.zip"));
});
