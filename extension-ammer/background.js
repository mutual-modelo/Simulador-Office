importScripts("fs_store.js");

function configurarSidePanelAmmer() {
  try {
    if (chrome.sidePanel && typeof chrome.sidePanel.setPanelBehavior === "function") {
      chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
    }
  } catch (_e) {}
}

configurarSidePanelAmmer();
if (chrome.runtime && chrome.runtime.onInstalled) {
  chrome.runtime.onInstalled.addListener(() => {
    configurarSidePanelAmmer();
  });
}
if (chrome.runtime && chrome.runtime.onStartup) {
  chrome.runtime.onStartup.addListener(() => {
    configurarSidePanelAmmer();
  });
}

if (chrome.commands && chrome.commands.onCommand) {
  chrome.commands.onCommand.addListener((command) => {
    if (command === "open_split_view") {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const curTab = tabs && tabs[0];
        if (!curTab || !curTab.id) return;
        const url = "https://tramites.renaper.gob.ar/mi_ejemplar/";
        chrome.tabs.create({ url, splitWithTabId: curTab.id, index: (curTab.index || 0) + 1, active: true })
          .catch(() => chrome.tabs.create({ url, index: (curTab.index || 0) + 1, active: true }).catch(() => {}));
      });
    } else if (command === "run_suggested_macro") {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const curTab = tabs && tabs[0];
        const url = String((curTab && curTab.url) || "").toLowerCase();
        if (!curTab || !curTab.id) return;
        chrome.storage.local.get({ ammerMacrosDom: [] }, (st) => {
          const list = Array.isArray(st.ammerMacrosDom) ? st.ammerMacrosDom : [];
          const match = list.find((m) => m && m.sitio && url.includes(String(m.sitio).toLowerCase()));
          if (match && match.id) {
            ejecutarMacroEnPestana(curTab, match, () => {});
          }
        });
      });
    }
  });
}

const DEFAULT_EXT_CONFIG = {
  docs: {
    recibo: true,
    dni: true,
    mutuo: true,
    pagare: true,
    transferencia: true,
    scoring: false,
  },
  fuentePrioritaria: "supabase",
  modoDescarga: "automatico_silencioso",
  notifWindows: true,
  forzarMayusculas: true,
  carpetaRaiz: "AMMER_LEGAJOS",
  patronCarpetas: "{CARPETA_RAIZ}/{MES_ANIO}/{ID_EXPEDIENTE} {NOMBRE_COMPLETO}",
  patronNombreArchivo: "{ID_EXPEDIENTE} {TIPO_DOC}.{EXT}",
};

const HISTORIAL_KEY = "ammerHistorialDescargas";
const DEDUPE_KEY = "ammerDedupeCache";
const MAX_HISTORIAL = 20;

const colaDescargas = [];
let procesandoCola = false;

function sanitizarSegmentoRuta(valor, fallback = "SIN_DATO") {
  const limpio = String(valor || "")
    .replace(/[\\/:*?"<>|]/g, "_")
    .replace(/\.\.+/g, "_")
    .trim();
  return limpio || fallback;
}

function sanitizarRutaRelativa(valor, fallback = "AMMER_LEGAJOS") {
  const partes = String(valor || "")
    .replace(/\\/g, "/")
    .split("/")
    .map((p) => sanitizarSegmentoRuta(p, ""))
    .filter((p) => p && p !== "." && p !== "..");
  return partes.length ? partes.join("/") : fallback;
}

function normalizarUrlDrive(rawUrl) {
  const s = String(rawUrl || "").trim();
  if (!s || !/drive\.google\.com/i.test(s)) return s;
  const mPath = s.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (mPath) return `https://drive.google.com/uc?export=download&id=${mPath[1]}`;
  const mQuery = s.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (mQuery) return `https://drive.google.com/uc?export=download&id=${mQuery[1]}`;
  return s;
}

function construirListaFuentes(data, fuentePrioritaria) {
  const candidatas = {
    supabase: data.urlSupabase ? { fuente: "supabase", url: String(data.urlSupabase).trim() } : null,
    render: data.urlRender ? { fuente: "render", url: String(data.urlRender).trim() } : null,
    drive: data.urlDrive ? { fuente: "drive", url: normalizarUrlDrive(data.urlDrive) } : null,
    directa: data.urlDirecta ? { fuente: "directa", url: String(data.urlDirecta).trim() } : null,
  };
  const ordenPorPrioridad = {
    supabase: ["supabase", "render", "drive", "directa"],
    render: ["render", "supabase", "drive", "directa"],
    drive: ["drive", "supabase", "render", "directa"],
  };
  const orden = ordenPorPrioridad[fuentePrioritaria] || ordenPorPrioridad.supabase;
  const vistas = new Set();
  const lista = [];
  for (const k of orden) {
    const item = candidatas[k];
    if (item && item.url && !vistas.has(item.url)) {
      vistas.add(item.url);
      lista.push(item);
    }
  }
  return lista;
}

function construirRutaDestino(data, config) {
  const now = new Date();
  const hoy = now.toISOString().split("T")[0];
  const meses = ["ENERO","FEBRERO","MARZO","ABRIL","MAYO","JUNIO","JULIO","AGOSTO","SEPTIEMBRE","OCTUBRE","NOVIEMBRE","DICIEMBRE"];
  const mesAnio = `${meses[now.getMonth()]} ${now.getFullYear()}`;
  const tokens = {
    "{CARPETA_RAIZ}": sanitizarRutaRelativa(config.carpetaRaiz, "AMMER_LEGAJOS"),
    "{MES_ANIO}": mesAnio,
    "{NOMBRE_COMPLETO}": sanitizarSegmentoRuta(data.nombreCompleto || data.apellido, "SOCIO"),
    "{DNI}": sanitizarSegmentoRuta(data.dni, "SIN_DNI"),
    "{ID_EXPEDIENTE}": sanitizarSegmentoRuta(data.idExpediente, "EXP-S_N"),
    "{ORGANIZACION}": sanitizarSegmentoRuta(data.organizacion, "GENERAL"),
    "{LINEA}": sanitizarSegmentoRuta(data.linea, "GENERAL"),
    "{APELLIDO}": sanitizarSegmentoRuta(data.apellido, "SOCIO"),
    "{FECHA}": hoy,
    "{TIPO_DOC}": sanitizarSegmentoRuta(data.tipoDoc, "DOC"),
    "{EXT}": sanitizarSegmentoRuta(data.extension, "PDF"),
  };
  let carpetaRelativa = config.patronCarpetas || "{CARPETA_RAIZ}/{MES_ANIO}/{ID_EXPEDIENTE} {NOMBRE_COMPLETO}";
  let nombreArchivo = config.patronNombreArchivo || "{ID_EXPEDIENTE} {TIPO_DOC}.{EXT}";
  for (const [clave, valor] of Object.entries(tokens)) {
    carpetaRelativa = carpetaRelativa.replaceAll(clave, valor);
    nombreArchivo = nombreArchivo.replaceAll(clave, valor);
  }
  if (config.forzarMayusculas) {
    carpetaRelativa = carpetaRelativa.toUpperCase();
    nombreArchivo = nombreArchivo.toUpperCase();
  }
  return `${carpetaRelativa}/${nombreArchivo}`.replace(/\/+/g, "/").replace(/^\/+/, "");
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function descargarUrlConFallback(fuentes, rutaDestinoFinal, saveAs, authToken) {
  const errores = [];
  for (const item of fuentes) {
    try {
      let urlParaChrome = item.url;
      const requiereAuth = item.fuente === "render" && Boolean(authToken);
      if (requiereAuth) {
        const resp = await fetch(item.url, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }
        const buf = await resp.arrayBuffer();
        const mime = resp.headers.get("content-type") || "application/pdf";
        urlParaChrome = `data:${mime};base64,${arrayBufferToBase64(buf)}`;
      }
      const downloadId = await new Promise((resolve, reject) => {
        chrome.downloads.download(
          {
            url: urlParaChrome,
            filename: rutaDestinoFinal,
            conflictAction: "overwrite",
            saveAs: Boolean(saveAs),
          },
          (id) => {
            if (chrome.runtime.lastError || !id) {
              reject(new Error((chrome.runtime.lastError && chrome.runtime.lastError.message) || "Error en chrome.downloads"));
            } else {
              resolve(id);
            }
          }
        );
      });
      return { ok: true, downloadId, fuente: item.fuente };
    } catch (err) {
      errores.push(`${item.fuente}: ${err.message}`);
    }
  }
  return { ok: false, error: errores.join(" | ") || "Todas las fuentes fallaron" };
}

function registrarEnHistorial(entry) {
  return new Promise((resolve) => {
    chrome.storage.local.get({ [HISTORIAL_KEY]: [] }, (res) => {
      const lista = Array.isArray(res[HISTORIAL_KEY]) ? res[HISTORIAL_KEY] : [];
      lista.unshift(entry);
      chrome.storage.local.set({ [HISTORIAL_KEY]: lista.slice(0, MAX_HISTORIAL) }, resolve);
    });
  });
}

function verificarYMarcarDedupe(claveDedupe, forzarManual) {
  return new Promise((resolve) => {
    if (forzarManual) return resolve(false);
    chrome.storage.local.get({ [DEDUPE_KEY]: {} }, (res) => {
      const cache = res[DEDUPE_KEY] || {};
      const ahora = Date.now();
      if (cache[claveDedupe] && ahora - cache[claveDedupe] < 10 * 60 * 1000) {
        return resolve(true);
      }
      cache[claveDedupe] = ahora;
      const keys = Object.keys(cache);
      if (keys.length > 100) {
        delete cache[keys[0]];
      }
      chrome.storage.local.set({ [DEDUPE_KEY]: cache }, () => resolve(false));
    });
  });
}

async function procesarCola() {
  if (procesandoCola || !colaDescargas.length) return;
  procesandoCola = true;
  while (colaDescargas.length) {
    const tarea = colaDescargas.shift();
    try {
      await ejecutarTareaDescarga(tarea);
    } catch (err) {
      tarea.sendResponse({ ok: false, error: err.message });
    }
  }
  procesandoCola = false;
}

async function ejecutarTareaDescarga({ data, sendResponse }) {
  const config = await new Promise((resolve) => chrome.storage.sync.get(DEFAULT_EXT_CONFIG, resolve));
  const disparador = String(data.disparador || "auto").toLowerCase();
  if (config.modoDescarga === "manual" && disparador !== "manual") {
    return sendResponse({ ok: false, motivo: "OMITIDO_POR_MODO_MANUAL" });
  }
  if (
    config.modoDescarga === "al_liquidar" &&
    disparador !== "manual" &&
    String(data.estado || "").toUpperCase() !== "LIQUIDADO"
  ) {
    return sendResponse({ ok: false, motivo: "ESPERANDO_LIQUIDADO" });
  }

  const tipoKey = String(data.tipoDoc || "").toLowerCase();
  if (config.docs && config.docs[tipoKey] === false) {
    return sendResponse({ ok: false, motivo: "OMITIDO_POR_FILTRO" });
  }

  const fuentes = construirListaFuentes(data, config.fuentePrioritaria);
  if (!fuentes.length) {
    return sendResponse({ ok: false, error: "No se recibió URL de descarga válida." });
  }

  const rutaDestinoFinal = construirRutaDestino(data, config);
  const claveDedupe = `${data.idExpediente || ""}:${tipoKey}:${fuentes[0].url}`;
  const esDuplicado = await verificarYMarcarDedupe(claveDedupe, disparador === "manual");
  if (esDuplicado) {
    return sendResponse({ ok: false, motivo: "OMITIDO_POR_DUPLICADO" });
  }

  const res = await descargarUrlConFallback(
    fuentes,
    rutaDestinoFinal,
    config.modoDescarga === "preguntar",
    data.authToken || ""
  );

  await registrarEnHistorial({
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    downloadId: res.downloadId || null,
    ruta: rutaDestinoFinal,
    fuente: res.fuente || fuentes[0].fuente,
    idExpediente: data.idExpediente || "-",
    tipoDoc: data.tipoDoc || "DOC",
    ok: res.ok,
    error: res.error || null,
    fechaIso: new Date().toISOString(),
  });

  if (res.ok && config.notifWindows) {
    chrome.notifications.create({
      type: "basic",
      iconUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
      title: `AMMER — Guardado (${res.fuente})`,
      message: `Guardado en: ${rutaDestinoFinal}`,
    });
  }

  sendResponse(res.ok ? { ok: true, downloadId: res.downloadId, ruta: rutaDestinoFinal, fuente: res.fuente } : res);
}

const _splitOpenerByTab = new Map();
chrome.tabs.onRemoved.addListener((tabId) => {
  const openerId = _splitOpenerByTab.get(tabId);
  if (!openerId) return;
  _splitOpenerByTab.delete(tabId);
  chrome.tabs.sendMessage(openerId, { action: "RENAPER_TAB_CLOSED", tabId }).catch(() => {});
});

chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (!request) return;
  if (request.accion === "PROCESAR_COPIA_DOCUMENTO") {
    colaDescargas.push({ data: request.payload || {}, sendResponse });
    procesarCola();
    return true;
  }
  if (request.accion === "OBTENER_HISTORIAL") {
    chrome.storage.local.get({ [HISTORIAL_KEY]: [] }, (res) => {
      sendResponse({ ok: true, items: res[HISTORIAL_KEY] || [] });
    });
    return true;
  }
  if (request.accion === "LIMPIAR_HISTORIAL") {
    chrome.storage.local.set({ [HISTORIAL_KEY]: [], [DEDUPE_KEY]: {} }, () => {
      sendResponse({ ok: true });
    });
    return true;
  }
  if (request.accion === "ABRIR_CARPETA_DESCARGA") {
    if (request.downloadId) {
      chrome.downloads.show(Number(request.downloadId));
    } else {
      chrome.downloads.showDefaultFolder();
    }
    sendResponse({ ok: true });
    return;
  }
  if (request.accion === "GUARDAR_EXPEDIENTE_ACTIVO") {
    chrome.storage.local.set({ ammerExpedienteActivo: request.payload || {} }, () => {
      sendResponse({ ok: true });
    });
    return true;
  }
  if (request.accion === "OBTENER_EXPEDIENTE_ACTIVO") {
    chrome.storage.local.get({ ammerExpedienteActivo: null }, (res) => {
      sendResponse({ ok: true, expediente: res.ammerExpedienteActivo });
    });
    return true;
  }
  if (request.accion === "SYNC_AUTH_CONTEXT") {
    chrome.storage.local.set({
      ammerAuthContext: {
        authToken: String(request.authToken || "").trim(),
        usuario: String(request.usuario || "").trim(),
        apiBase: String(request.apiBase || "https://ammer-auditor-api.onrender.com").replace(/\/+$/, ""),
        ts: Date.now(),
      },
    }, () => sendResponse({ ok: true }));
    return true;
  }
  if (request.accion === "SIDECREER_GUARDAR_PREFILL") {
    chrome.storage.local.set({
      ammerSidecreerPendingPrefill: {
        campos: request.campos || {},
        ts: Date.now(),
      },
    }, () => sendResponse({ ok: true }));
    return true;
  }
  if (request.accion === "SIDECREER_INGESTAR_PORTAL") {
    chrome.storage.local.get({ ammerAuthContext: null }, async (res) => {
      const auth = res && res.ammerAuthContext;
      if (!auth || !auth.authToken || !auth.apiBase) {
        sendResponse({ ok: false, error: "Iniciá sesión en Simulador-Office primero para sincronizar el token AMMER." });
        return;
      }
      try {
        const r = await fetch(`${auth.apiBase}/api/sidecreer/portal/ingestar`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${auth.authToken}`,
          },
          body: JSON.stringify({
            tipo: request.tipo || "operaciones",
            fuente: request.fuente || "EXTENSION_CHROME",
            es_prueba: Boolean(request.es_prueba),
            filas: Array.isArray(request.filas) ? request.filas : [],
          }),
        });
        const data = await r.json().catch(() => ({}));
        if (!r.ok) {
          sendResponse({ ok: false, error: data.detail || `HTTP ${r.status}` });
          return;
        }
        sendResponse({ ok: true, ...data });
        chrome.tabs.query({}, (tabs) => {
          for (const t of tabs || []) {
            if (!t.id || !t.url) continue;
            if (/Simulador-Office|mutualmodelo\.com\.ar|pier-ia\.workers\.dev|localhost|127\.0\.0\.1/i.test(t.url)) {
              chrome.tabs.sendMessage(t.id, { action: "SIDECREER_SYNCED", tipo: request.tipo || "operaciones", data }).catch(() => {});
            }
          }
        });
      } catch (err) {
        sendResponse({ ok: false, error: (err && err.message) || "Error de red al sincronizar con AMMER." });
      }
    });
    return true;
  }
  if (request.accion === "SYNC_THEME") {
    const mode = request.theme === "dark" ? "dark" : "light";
    chrome.storage.local.set({ ammerTheme: mode }, () => sendResponse({ ok: true, theme: mode }));
    return true;
  }
  if (request.accion === "OBTENER_THEME") {
    chrome.storage.local.get({ ammerTheme: "light" }, (res) => {
      sendResponse({ ok: true, theme: res.ammerTheme === "dark" ? "dark" : "light" });
    });
    return true;
  }
  if (request.accion === "OBTENER_MACROS_DOM") {
    chrome.storage.local.get({ ammerMacrosDom: [], ammerAuthContext: null }, async (res) => {
      let locales = Array.isArray(res.ammerMacrosDom) ? res.ammerMacrosDom : [];
      const auth = res.ammerAuthContext;
      if (auth && auth.authToken && auth.apiBase) {
        try {
          const rNet = await fetch(`${auth.apiBase}/api/extension/macros`, {
            method: "GET",
            headers: { Authorization: `Bearer ${auth.authToken}` },
          });
          if (rNet.ok) {
            const dNet = await rNet.json().catch(() => ({}));
            if (Array.isArray(dNet.macros)) {
              const map = new Map();
              dNet.macros.forEach((m) => { if (m && m.id) map.set(m.id, m); });
              locales.forEach((m) => { if (m && m.id && !map.has(m.id)) map.set(m.id, m); });
              locales = Array.from(map.values());
              chrome.storage.local.set({ ammerMacrosDom: locales.slice(0, 50) });
            }
          }
        } catch (_e) {}
      }
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const activeUrl = (tabs && tabs[0] && tabs[0].url) || "";
        sendResponse({ ok: true, macros: locales, online: Boolean(auth && auth.authToken), activeUrl });
      });
    });
    return true;
  }
  if (request.accion === "GUARDAR_MACRO_DOM") {
    chrome.storage.local.get({ ammerMacrosDom: [], ammerAuthContext: null }, async (res) => {
      const lista = Array.isArray(res.ammerMacrosDom) ? res.ammerMacrosDom : [];
      const macro = request.macro || {};
      const nueva = {
        id: macro.id || `mac_${Date.now()}`,
        nombre: String(macro.nombre || "Macro AMMER").trim(),
        urlInicial: String(macro.urlInicial || "").trim(),
        pasos: Array.isArray(macro.pasos) ? macro.pasos : [],
        compartida: Boolean(macro.compartida),
        creadaEn: new Date().toISOString(),
        online: false,
      };
      const auth = res.ammerAuthContext;
      if (auth && auth.authToken && auth.apiBase) {
        try {
          const rPost = await fetch(`${auth.apiBase}/api/extension/macros`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${auth.authToken}`,
            },
            body: JSON.stringify({
              id: nueva.id,
              nombre: nueva.nombre,
              url_inicial: nueva.urlInicial,
              pasos: nueva.pasos,
              compartida: nueva.compartida,
            }),
          });
          const dPost = await rPost.json().catch(() => ({}));
          if (rPost.ok && dPost.ok) nueva.online = true;
        } catch (_e) {}
      }
      const filtrada = lista.filter((m) => m.id !== nueva.id);
      filtrada.unshift(nueva);
      chrome.storage.local.set({ ammerMacrosDom: filtrada.slice(0, 50) }, () => {
        sendResponse({ ok: true, macro: nueva, online: nueva.online });
      });
    });
    return true;
  }
  if (request.accion === "ELIMINAR_MACRO_DOM") {
    chrome.storage.local.get({ ammerMacrosDom: [], ammerAuthContext: null }, async (res) => {
      const filtrada = (res.ammerMacrosDom || []).filter((m) => m.id !== request.id);
      const auth = res.ammerAuthContext;
      if (auth && auth.authToken && auth.apiBase && request.id) {
        try {
          await fetch(`${auth.apiBase}/api/extension/macros/${encodeURIComponent(request.id)}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${auth.authToken}` },
          });
        } catch (_e) {}
      }
      chrome.storage.local.set({ ammerMacrosDom: filtrada }, () => sendResponse({ ok: true }));
    });
    return true;
  }
  if (request.accion === "COMPILAR_MACRO_API" || request.accion === "AUTO_REPARAR_MACRO") {
    chrome.storage.local.get({ ammerMacrosDom: [], ammerAuthContext: null }, async (res) => {
      const auth = res.ammerAuthContext;
      if (!auth || !auth.authToken || !auth.apiBase) {
        return sendResponse({ ok: false, error: "Iniciá sesión en Simulador-Office primero." });
      }
      const macro = (res.ammerMacrosDom || []).find((m) => m.id === request.id) || request.macro;
      if (!macro) return sendResponse({ ok: false, error: "Macro no encontrada." });
      const endpoint = request.accion === "COMPILAR_MACRO_API" ? "compilar-extractor" : "auto-reparar";
      try {
        const r = await fetch(`${auth.apiBase}/api/extension/macros/${encodeURIComponent(macro.id)}/${endpoint}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth.authToken}` },
          body: JSON.stringify({ macro }),
        });
        const data = await r.json().catch(() => ({}));
        if (!r.ok) return sendResponse({ ok: false, error: data.detail || `HTTP ${r.status}` });
        if (endpoint === "auto-reparar" && data.ok && Array.isArray(data.pasos)) {
          const updated = (res.ammerMacrosDom || []).map((m) => (m.id === macro.id ? { ...m, pasos: data.pasos } : m));
          chrome.storage.local.set({ ammerMacrosDom: updated });
        }
        sendResponse({ ok: true, ...data });
      } catch (err) {
        sendResponse({ ok: false, error: String((err && err.message) || err) });
      }
    });
    return true;
  }
  if (request.accion === "OBTENER_ESTADO_GRABACION") {
    chrome.storage.local.get({ ammerGrabandoMacro: false }, (res) => {
      sendResponse({ ok: true, grabando: Boolean(res.ammerGrabandoMacro) });
    });
    return true;
  }
  if (request.accion === "INICIAR_GRABACION_DOM" || request.accion === "DETENER_GRABACION_DOM") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs && tabs[0] && tabs[0].id;
      if (!tabId) return sendResponse({ ok: false, error: "No hay pestaña activa." });
      const iniciar = request.accion === "INICIAR_GRABACION_DOM";
      chrome.storage.local.set({ ammerGrabandoMacro: iniciar });
      chrome.storage.local.get({ ammerExpedienteActivo: {} }, (stExp) => {
        const expActivo = stExp.ammerExpedienteActivo || {};
        chrome.scripting.executeScript(
          {
            target: { tabId },
            func: (start, ctxExp) => {
              function selectorParaEl(el) {
                if (!el || el.nodeType !== 1) return "";
                if (el.id) return "#" + CSS.escape(el.id);
                const name = el.getAttribute("name");
                if (name) return `${el.tagName.toLowerCase()}[name="${name.replace(/"/g, '\\"')}"]`;
                const tid = el.getAttribute("data-testid");
                if (tid) return `[data-testid="${tid.replace(/"/g, '\\"')}"]`;
                const aria = el.getAttribute("aria-label");
                if (aria) return `${el.tagName.toLowerCase()}[aria-label="${aria.replace(/"/g, '\\"')}"]`;
                return el.tagName.toLowerCase() + (el.className && typeof el.className === "string"
                  ? "." + el.className.trim().split(/\s+/).slice(0, 2).map((c) => CSS.escape(c)).join(".")
                  : "");
              }
              function etiquetaHumanaEl(el) {
                if (!el || el.nodeType !== 1) return "";
                const aria = (el.getAttribute("aria-label") || "").trim();
                const ph = (el.getAttribute("placeholder") || "").trim();
                const lbl = el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null;
                const lblTxt = lbl ? String(lbl.innerText || "").replace(/\s+/g, " ").trim() : "";
                const txt = String(el.innerText || el.value || "").replace(/\s+/g, " ").trim().slice(0, 42);
                return lblTxt || aria || ph || txt || el.getAttribute("name") || el.tagName.toLowerCase();
              }
              function metaParaEl(el) {
                if (!el || el.nodeType !== 1) return null;
                return {
                  tag: String(el.tagName || "").toLowerCase(),
                  id: el.id || "",
                  name: el.getAttribute("name") || "",
                  type: el.getAttribute("type") || "",
                  ariaLabel: el.getAttribute("aria-label") || "",
                  placeholder: el.getAttribute("placeholder") || "",
                  texto: String(el.innerText || el.value || "").replace(/\s+/g, " ").trim().slice(0, 60),
                };
              }
              function autoparametrizarValor(rawVal) {
                const v = String(rawVal || "").trim();
                if (!v || !ctxExp) return v;
                const digV = v.replace(/\D/g, "");
                const candidatos = [
                  { raw: ctxExp.dni, token: "{DNI}", digits: true, min: 6 },
                  { raw: ctxExp.cuil, token: "{CUIL}", digits: true, min: 10 },
                  { raw: ctxExp.cbu, token: "{CBU}", digits: true, min: 18 },
                  { raw: ctxExp.tarjetaSidecreerNumero || ctxExp.tarjetaSidecreer, token: "{TARJETA_SIDECREER}", digits: true, min: 12 },
                  { raw: ctxExp.nombre, token: "{NOMBRE}", digits: false, min: 4 },
                  { raw: ctxExp.idExpediente, token: "{ID_EXPEDIENTE}", digits: false, min: 4 },
                ];
                for (const c of candidatos) {
                  const base = String(c.raw || "").trim();
                  if (!base) continue;
                  if (c.digits) {
                    const dBase = base.replace(/\D/g, "");
                    if (dBase.length >= c.min && digV === dBase) return c.token;
                  } else if (base.length >= c.min && v.toLowerCase() === base.toLowerCase()) {
                    return c.token;
                  }
                }
                return v;
              }
              const oldBanner = document.getElementById("ammerMacroRecBanner");
              if (oldBanner) oldBanner.remove();
              if (start) {
                window.__ammerMacroPasos = [];
                if (window.__ammerMacroCleanup) window.__ammerMacroCleanup();
                const banner = document.createElement("div");
                banner.id = "ammerMacroRecBanner";
                banner.style.cssText = "position:fixed;bottom:14px;right:14px;z-index:2147483647;background:#1F2937;color:#F9FAFB;padding:8px 14px;border-radius:999px;font:700 12px/1.25 system-ui,sans-serif;border:1.5px solid #DC2626;box-shadow:0 8px 24px rgba(0,0,0,0.34);pointer-events:none;display:flex;align-items:center;gap:8px;";
                const updateBanner = () => {
                  const n = Array.isArray(window.__ammerMacroPasos) ? window.__ammerMacroPasos.length : 0;
                  banner.textContent = `🔴 Grabando flujo AMMER · ${n} ${n === 1 ? "paso" : "pasos"}`;
                  try {
                    chrome.runtime.sendMessage({ accion: "GRABACION_PASO_NUEVO", totalPasos: n });
                  } catch (_e) {}
                };
                updateBanner();
                document.body.appendChild(banner);
                const onClick = (ev) => {
                  if (ev.target && (ev.target.id === "ammerMacroRecBanner" || ev.target.closest?.("#ammerMacroRecBanner"))) return;
                  if (window.__ammerPickerActivo) return;
                  const tag = String(ev.target?.tagName || "").toLowerCase();
                  if (tag === "input" || tag === "textarea" || tag === "select") return;
                  const sel = selectorParaEl(ev.target);
                  if (sel) {
                    window.__ammerMacroPasos.push({
                      tipo: "click",
                      selector: sel,
                      label: etiquetaHumanaEl(ev.target),
                      metaSelector: metaParaEl(ev.target),
                    });
                    updateBanner();
                  }
                };
                const onChange = (ev) => {
                  const el = ev.target;
                  if (!el || !("value" in el)) return;
                  const sel = selectorParaEl(el);
                  if (!sel) return;
                  const valParam = autoparametrizarValor(el.value);
                  const prev = window.__ammerMacroPasos[window.__ammerMacroPasos.length - 1];
                  if (prev && prev.tipo === "input" && prev.selector === sel) {
                    prev.valor = valParam;
                  } else {
                    window.__ammerMacroPasos.push({
                      tipo: "input",
                      selector: sel,
                      label: etiquetaHumanaEl(el),
                      metaSelector: metaParaEl(el),
                      valor: valParam,
                    });
                  }
                  updateBanner();
                };
                const onKeyDown = (ev) => {
                  if (ev.key === "Enter" && ev.target && !window.__ammerPickerActivo) {
                    const sel = selectorParaEl(ev.target);
                    window.__ammerMacroPasos.push({
                      tipo: "tecla_enter",
                      selector: sel,
                      label: etiquetaHumanaEl(ev.target),
                      metaSelector: metaParaEl(ev.target),
                    });
                    updateBanner();
                  }
                };
                document.addEventListener("click", onClick, true);
                document.addEventListener("change", onChange, true);
                document.addEventListener("keydown", onKeyDown, true);
                window.__ammerMacroCleanup = () => {
                  document.removeEventListener("click", onClick, true);
                  document.removeEventListener("change", onChange, true);
                  document.removeEventListener("keydown", onKeyDown, true);
                };
                return { grabando: true, pasos: [] };
              }
              if (window.__ammerMacroCleanup) window.__ammerMacroCleanup();
              const pasos = Array.isArray(window.__ammerMacroPasos) ? window.__ammerMacroPasos : [];
              return { grabando: false, pasos };
            },
            args: [iniciar, expActivo],
          },
          (results) => {
            if (chrome.runtime.lastError) {
              chrome.storage.local.set({ ammerGrabandoMacro: false });
              return sendResponse({ ok: false, error: chrome.runtime.lastError.message });
            }
            const res = results && results[0] && results[0].result;
            const tabUrl = (tabs && tabs[0] && tabs[0].url) || "";
            sendResponse({ ok: true, urlInicial: tabUrl, ...(res || {}) });
          }
        );
      });
    });
    return true;
  }
  if (request.accion === "ACTIVAR_PICKER_EXTRACCION") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs && tabs[0] && tabs[0].id;
      if (!tabId) return sendResponse({ ok: false, error: "No hay pestaña activa." });
      chrome.scripting.executeScript(
        {
          target: { tabId },
          func: () => {
            if (window.__ammerPickerActivo) return { ok: true, yaActivo: true };
            window.__ammerPickerActivo = true;
            let lastEl = null;
            let prevOutline = "";
            const banner = document.createElement("div");
            banner.id = "ammerPickerBanner";
            banner.textContent = "🎯 Modo Extractor AMMER: hacé clic sobre el dato o tabla a capturar (ESC para cancelar)";
            banner.style.cssText = "position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#0f2744;color:#fff;padding:8px 14px;border-radius:999px;font:700 12px/1.2 sans-serif;border:2px solid #38bdf8;box-shadow:0 8px 24px rgba(0,0,0,0.3);pointer-events:none;";
            document.body.appendChild(banner);

            const selectorParaEl = (el) => {
              if (!el || el.nodeType !== 1) return "";
              if (el.id) return "#" + CSS.escape(el.id);
              const name = el.getAttribute("name");
              if (name) return `${el.tagName.toLowerCase()}[name="${name.replace(/"/g, '\\"')}"]`;
              const tid = el.getAttribute("data-testid");
              if (tid) return `[data-testid="${tid.replace(/"/g, '\\"')}"]`;
              return el.tagName.toLowerCase() + (el.className && typeof el.className === "string"
                ? "." + el.className.trim().split(/\s+/).slice(0, 2).map((c) => CSS.escape(c)).join(".")
                : "");
            };
            const limpiar = () => {
              window.__ammerPickerActivo = false;
              if (lastEl) lastEl.style.outline = prevOutline;
              const b = document.getElementById("ammerPickerBanner");
              if (b) b.remove();
              document.removeEventListener("mouseover", onOver, true);
              document.removeEventListener("click", onPick, true);
              document.removeEventListener("keydown", onKey, true);
            };
            const onOver = (ev) => {
              if (lastEl) lastEl.style.outline = prevOutline;
              lastEl = ev.target;
              if (lastEl && lastEl.style) {
                prevOutline = lastEl.style.outline || "";
                lastEl.style.outline = "2px dashed #0284c7";
              }
            };
            const onKey = (ev) => { if (ev.key === "Escape") limpiar(); };
            const onPick = (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              const target = ev.target;
              limpiar();
              const tbl = target && target.closest ? target.closest("table") : null;
              const esTabla = Boolean(tbl && confirm("¿Capturar toda la tabla como lista? (Aceptar = Tabla, Cancelar = Solo este valor)"));
              const elFinal = esTabla ? tbl : target;
              const campo = prompt("Nombre del campo para AMMER (ej: ejemplar_renaper, disponible, estado):", esTabla ? "tabla_datos" : "dato_extraido");
              if (!campo) return;
              const paso = {
                tipo: esTabla ? "extraer_tabla" : "extraer_valor",
                selector: selectorParaEl(elFinal),
                valor: campo.trim(),
                metaSelector: {
                  tag: String(elFinal.tagName || "").toLowerCase(),
                  id: elFinal.id || "",
                  name: elFinal.getAttribute("name") || "",
                  ariaLabel: elFinal.getAttribute("aria-label") || "",
                  texto: String(elFinal.innerText || elFinal.value || "").replace(/\s+/g, " ").trim().slice(0, 60),
                },
              };
              window.__ammerMacroPasos = Array.isArray(window.__ammerMacroPasos) ? window.__ammerMacroPasos : [];
              window.__ammerMacroPasos.push(paso);
            };
            document.addEventListener("mouseover", onOver, true);
            document.addEventListener("click", onPick, true);
            document.addEventListener("keydown", onKey, true);
            return { ok: true };
          },
        },
        (results) => {
          if (chrome.runtime.lastError) return sendResponse({ ok: false, error: chrome.runtime.lastError.message });
          sendResponse({ ok: true, ...(results && results[0] && results[0].result) });
        }
      );
    });
    return true;
  }
  if (request.accion === "PICK_ELEMENT_FOR_BUILDER") {
    const targetStepIndex = Number.isInteger(request.targetStepIndex) ? request.targetStepIndex : null;
    const preferTable = Boolean(request.preferTable);
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs && tabs[0] && tabs[0].id;
      if (!tabId) return sendResponse({ ok: false, error: "No hay pestaña activa para elegir elemento." });
      chrome.scripting.executeScript(
        {
          target: { tabId },
          func: (stepIdx, wantTable) => {
            if (window.__ammerBuilderPickerCleanup) window.__ammerBuilderPickerCleanup();
            window.__ammerPickerActivo = true;
            let lastEl = null;
            let prevOutline = "";
            let prevOutlineOffset = "";
            const banner = document.createElement("div");
            banner.id = "ammerBuilderPickerBanner";
            banner.textContent = wantTable
              ? "🎯 Elegí una tabla en pantalla (ESC para cancelar)"
              : "🎯 Hacé clic sobre el campo, botón o texto en pantalla (ESC para cancelar)";
            banner.style.cssText = "position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#135596;color:#FFFFFF;padding:9px 16px;border-radius:999px;font:700 12px/1.25 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.34);pointer-events:none;border:2px solid #93C5FD;";
            document.body.appendChild(banner);

            const selectorParaEl = (el) => {
              if (!el || el.nodeType !== 1) return "";
              if (el.id) return "#" + CSS.escape(el.id);
              const name = el.getAttribute("name");
              if (name) return `${el.tagName.toLowerCase()}[name="${name.replace(/"/g, '\\"')}"]`;
              const tid = el.getAttribute("data-testid");
              if (tid) return `[data-testid="${tid.replace(/"/g, '\\"')}"]`;
              const aria = el.getAttribute("aria-label");
              if (aria) return `${el.tagName.toLowerCase()}[aria-label="${aria.replace(/"/g, '\\"')}"]`;
              const cls = el.className && typeof el.className === "string"
                ? el.className.trim().split(/\s+/).filter((c) => c && !c.includes(":")).slice(0, 2).map((c) => CSS.escape(c)).join(".")
                : "";
              return el.tagName.toLowerCase() + (cls ? "." + cls : "");
            };

            const etiquetaEl = (el) => {
              if (!el || el.nodeType !== 1) return "";
              const lbl = el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null;
              const lblTxt = lbl ? String(lbl.innerText || "").replace(/\s+/g, " ").trim() : "";
              const aria = (el.getAttribute("aria-label") || "").trim();
              const ph = (el.getAttribute("placeholder") || "").trim();
              const txt = String(el.innerText || el.value || "").replace(/\s+/g, " ").trim().slice(0, 42);
              return lblTxt || aria || ph || txt || el.getAttribute("name") || el.tagName.toLowerCase();
            };

            const limpiar = () => {
              window.__ammerPickerActivo = false;
              if (lastEl && lastEl.style) {
                lastEl.style.outline = prevOutline;
                lastEl.style.outlineOffset = prevOutlineOffset;
              }
              const b = document.getElementById("ammerBuilderPickerBanner");
              if (b) b.remove();
              document.removeEventListener("mouseover", onOver, true);
              document.removeEventListener("click", onPick, true);
              document.removeEventListener("keydown", onKey, true);
              window.__ammerBuilderPickerCleanup = null;
            };
            window.__ammerBuilderPickerCleanup = limpiar;

            const onOver = (ev) => {
              if (lastEl && lastEl.style) {
                lastEl.style.outline = prevOutline;
                lastEl.style.outlineOffset = prevOutlineOffset;
              }
              let cand = ev.target;
              if (wantTable && cand && cand.closest && cand.closest("table")) {
                cand = cand.closest("table");
              }
              lastEl = cand;
              if (lastEl && lastEl.style) {
                prevOutline = lastEl.style.outline || "";
                prevOutlineOffset = lastEl.style.outlineOffset || "";
                lastEl.style.outline = "2.5px solid #135596";
                lastEl.style.outlineOffset = "2px";
              }
            };
            const onKey = (ev) => {
              if (ev.key === "Escape") {
                limpiar();
                try { chrome.runtime.sendMessage({ accion: "ELEMENTO_CAPTURADO_BUILDER", cancelado: true }); } catch (_e) {}
              }
            };
            const onPick = (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              let elFinal = ev.target;
              const tbl = elFinal && elFinal.closest ? elFinal.closest("table") : null;
              if (wantTable && tbl) elFinal = tbl;
              limpiar();
              const payload = {
                targetStepIndex: stepIdx,
                selector: selectorParaEl(elFinal),
                label: etiquetaEl(elFinal),
                isTable: Boolean(elFinal && elFinal.tagName === "TABLE"),
                sampleText: String(elFinal.value || elFinal.innerText || "").replace(/\s+/g, " ").trim().slice(0, 80),
                url: window.location.href,
                metaSelector: {
                  tag: String(elFinal.tagName || "").toLowerCase(),
                  id: elFinal.id || "",
                  name: elFinal.getAttribute("name") || "",
                  type: elFinal.getAttribute("type") || "",
                  dataTestId: elFinal.getAttribute("data-testid") || "",
                  ariaLabel: elFinal.getAttribute("aria-label") || "",
                  placeholder: elFinal.getAttribute("placeholder") || "",
                  texto: String(elFinal.innerText || elFinal.value || "").replace(/\s+/g, " ").trim().slice(0, 60),
                },
              };
              try {
                chrome.runtime.sendMessage({ accion: "ELEMENTO_CAPTURADO_BUILDER", payload });
              } catch (_e) {}
            };
            document.addEventListener("mouseover", onOver, true);
            document.addEventListener("click", onPick, true);
            document.addEventListener("keydown", onKey, true);
            return { ok: true };
          },
          args: [targetStepIndex, preferTable],
        },
        (results) => {
          if (chrome.runtime.lastError) return sendResponse({ ok: false, error: chrome.runtime.lastError.message });
          sendResponse({ ok: true, ...(results && results[0] && results[0].result) });
        }
      );
    });
    return true;
  }
  const isOpenRenaper = request.type === "AMMER_OPEN_RENAPER_SPLIT" || request.action === "OPEN_RENAPER_SPLIT";
  const isOpenUrlSplit = request.type === "AMMER_OPEN_URL_SPLIT" || request.action === "OPEN_SPLIT_URL";
  if (isOpenRenaper || isOpenUrlSplit) {
    const targetUrl = isOpenUrlSplit
      ? (request.url || (request.payload && request.payload.url))
      : "https://tramites.renaper.gob.ar/mi_ejemplar/";
    const openerTabId = _sender && _sender.tab && _sender.tab.id;
    if (!openerTabId || !targetUrl) {
      sendResponse({ ok: false, error: "Pestaña o URL inválida" });
      return;
    }
    const payload = request.payload || {};
    if (String(targetUrl).includes("tramites.renaper.gob.ar")) {
      chrome.storage.local.set({ ammerPendingRenaper: { ...payload, openerTabId, ts: Date.now() } });
    } else if (/datuar\.com/i.test(String(targetUrl))) {
      chrome.storage.local.set({ ammerPendingDatuarSplit: { ...payload, url: targetUrl, openerTabId, ts: Date.now() } });
    } else if (isOpenUrlSplit) {
      chrome.storage.local.set({ ammerPendingUrlSplit: { ...payload, url: targetUrl, openerTabId, ts: Date.now() } });
    }
    chrome.tabs.create({ url: targetUrl, splitWithTabId: openerTabId, index: (_sender.tab.index || 0) + 1, active: true })
      .then((tab) => {
        if (tab && tab.id) _splitOpenerByTab.set(tab.id, openerTabId);
        sendResponse({ ok: true, tabId: tab.id, splitUsed: true });
      })
      .catch(() =>
        chrome.tabs.create({ url: targetUrl, index: (_sender.tab.index || 0) + 1, active: true })
          .then((tab) => {
            if (tab && tab.id) _splitOpenerByTab.set(tab.id, openerTabId);
            sendResponse({ ok: true, tabId: tab.id, splitUsed: false });
          })
          .catch((e) => sendResponse({ ok: false, error: e.message }))
      );
    return true;
  }
  if (
    request.type === "AMMER_CLOSE_RENAPER_SPLIT" ||
    request.action === "CLOSE_RENAPER_SPLIT" ||
    request.action === "CLOSE_SELF_TAB"
  ) {
    const tId = request.tabId || (request.payload && request.payload.tabId) || (_sender && _sender.tab && _sender.tab.id);
    if (tId) {
      const openerId = _splitOpenerByTab.get(tId);
      if (openerId) chrome.tabs.update(openerId, { active: true }).catch(() => {});
      chrome.tabs.remove(tId).catch(() => {});
    }
    sendResponse({ ok: true });
    return;
  }
  if (request.accion === "ABRIR_URL_SPLIT_DESDE_POPUP") {
    const targetUrl = String(request.url || "").trim();
    if (!targetUrl) return sendResponse({ ok: false, error: "URL vacía." });
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const curTab = tabs && tabs[0];
      if (!curTab || !curTab.id) return sendResponse({ ok: false, error: "Sin pestaña activa." });
      if (/drive\.google\.com/i.test(targetUrl)) {
        chrome.storage.local.set({ ammerPendingUrlSplit: { url: targetUrl, openerTabId: curTab.id, ts: Date.now() } });
      } else if (/datuar\.com/i.test(targetUrl)) {
        chrome.storage.local.get({ ammerExpedienteActivo: {} }, (stExp) => {
          const exp = stExp.ammerExpedienteActivo || {};
          chrome.storage.local.set({
            ammerPendingDatuarSplit: {
              url: targetUrl,
              openerTabId: curTab.id,
              dni: String(exp.dni || "").replace(/\D/g, ""),
              nombre: exp.nombre || "",
              ts: Date.now(),
            },
          });
        });
      }
      chrome.tabs.create({ url: targetUrl, splitWithTabId: curTab.id, index: (curTab.index || 0) + 1, active: true })
        .then((tab) => sendResponse({ ok: true, tabId: tab.id, splitUsed: true }))
        .catch(() =>
          chrome.tabs.create({ url: targetUrl, index: (curTab.index || 0) + 1, active: true })
            .then((tab) => sendResponse({ ok: true, tabId: tab.id, splitUsed: false }))
            .catch((e) => sendResponse({ ok: false, error: e.message }))
        );
    });
    return true;
  }
  if (request.action === "RENAPER_RESULT_CAPTURED") {
    const payload = request.payload || {};
    const senderTabId = _sender && _sender.tab && _sender.tab.id;
    const openerTabId = payload.openerTabId || (senderTabId ? _splitOpenerByTab.get(senderTabId) : null);
    if (openerTabId) {
      chrome.tabs.sendMessage(openerTabId, { action: "RENAPER_RESULT_CAPTURED", payload }).catch(() => {});
    } else {
      chrome.tabs.query({ url: ["https://mutual-modelo.github.io/Simulador-Office/*", "http://localhost:*/*", "http://127.0.0.1:*/*"] }, (tabs) => {
        (tabs || []).forEach((t) => chrome.tabs.sendMessage(t.id, { action: "RENAPER_RESULT_CAPTURED", payload }).catch(() => {}));
      });
    }
    sendResponse({ ok: true });
    return;
  }
  if (request.action === "AMMER_CAPTURA_EXTERNA") {
    const payload = { ...(request.payload || {}) };
    chrome.storage.sync.get({ mapeoBidireccional: [] }, (cfgMap) => {
      const reglas = Array.isArray(cfgMap.mapeoBidireccional) ? cfgMap.mapeoBidireccional : [];
      const datos = payload.datos && typeof payload.datos === "object" ? payload.datos : {};
      const mapeados = {};
      reglas.forEach((r) => {
        if (r && r.direccion === "retorno" && r.campoAmmer && r.destino && datos[r.destino] !== undefined) {
          mapeados[r.campoAmmer] = datos[r.destino];
        }
      });
      if (Object.keys(mapeados).length > 0) payload.camposMapeados = mapeados;

      chrome.tabs.query({ url: ["https://mutual-modelo.github.io/Simulador-Office/*", "http://localhost:*/*", "http://127.0.0.1:*/*"] }, (tabs) => {
        (tabs || []).forEach((t) => chrome.tabs.sendMessage(t.id, { action: "AMMER_CAPTURA_EXTERNA", payload }).catch(() => {}));
      });
      chrome.storage.local.get({ ammerAuthContext: null }, async (stAuth) => {
        const auth = stAuth.ammerAuthContext;
        if (auth && auth.authToken && auth.apiBase) {
          try {
            await fetch(`${auth.apiBase}/api/extension/capturas`, {
              method: "POST",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${auth.authToken}` },
              body: JSON.stringify(payload),
            });
          } catch (_e) {}
        }
      });
    });
    sendResponse({ ok: true });
    return;
  }
  if (request.accion === "EJECUTAR_MACRO_DOM" || request.accion === "EJECUTAR_PASO_INDIVIDUAL") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const curTab = tabs && tabs[0];
      if (!curTab || !curTab.id) return sendResponse({ ok: false, error: "No hay pestaña activa." });
      chrome.storage.local.get({ ammerExpedienteActivo: {}, ammerMacrosDom: [] }, (st) => {
        let macro = (st.ammerMacrosDom || []).find((m) => m.id === request.id) || request.macro;
        if (request.accion === "EJECUTAR_PASO_INDIVIDUAL" && request.paso) {
          macro = {
            id: (macro && macro.id) || "debug_step",
            nombre: (macro && macro.nombre) || "Paso individual",
            pasos: [{ ...request.paso, _origIdx: Number.isInteger(request.stepIndex) ? request.stepIndex : 0 }],
          };
        }
        if (!macro || !Array.isArray(macro.pasos) || !macro.pasos.length) {
          return sendResponse({ ok: false, error: "El flujo no tiene pasos configurados." });
        }
        ejecutarMacroEnPestana(curTab, macro, sendResponse, {
          exp: st.ammerExpedienteActivo || {},
          datosIniciales: request.datosIniciales || {},
        });
      });
    });
    return true;
  }
  if (request.accion === "GENERAR_TRIGGER_POWER_AUTOMATE" || request.accion === "GENERAR_SCRIPT_AHK") {
    chrome.storage.sync.get(
      {
        carpetaPowerAutomate: "AMMER_Trigger",
        flujoPowerAutomate: "",
        plantillaAhk: "; Macro AMMER AutoHotkey\n; Expediente: {ID_EXPEDIENTE}\n^!a::\n{\n  SendText \"{DNI}{Tab}{NOMBRE}{Tab}{CBU}{Tab}{MONTO}\"\n}\n",
      },
      (cfg) => {
        chrome.storage.local.get({ ammerExpedienteActivo: {} }, (st) => {
          const exp = st.ammerExpedienteActivo || {};
          const idExp = sanitizarSegmentoRuta(exp.idExpediente, "SIN_EXP");
          if (request.accion === "GENERAR_TRIGGER_POWER_AUTOMATE") {
            const payload = {
              generadoEn: new Date().toISOString(),
              flujo: cfg.flujoPowerAutomate || "AMMER_Default",
              expediente: exp,
            };
            const dataUrl = `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(payload, null, 2))}`;
            const carpetaPa = sanitizarSegmentoRuta(cfg.carpetaPowerAutomate, "AMMER_Trigger");
            chrome.downloads.download(
              { url: dataUrl, filename: `${carpetaPa}/trigger_${idExp}.json`, conflictAction: "overwrite" },
              (id) => sendResponse({ ok: Boolean(id), downloadId: id, flujo: cfg.flujoPowerAutomate || "" })
            );
          } else {
            let script = String(cfg.plantillaAhk || "");
            const tokens = {
              "{DNI}": String(exp.dni || ""),
              "{CUIL}": String(exp.cuil || ""),
              "{NOMBRE}": String(exp.nombre || ""),
              "{CBU}": String(exp.cbu || ""),
              "{MONTO}": String(exp.monto || ""),
              "{ID_EXPEDIENTE}": String(exp.idExpediente || ""),
              "{FECHA_NAC}": String(exp.fechaNacimiento || ""),
              "{SEXO}": String(exp.sexo || ""),
            };
            for (const [k, v] of Object.entries(tokens)) script = script.replaceAll(k, v);
            const dataUrl = `data:text/plain;charset=utf-8,${encodeURIComponent(script)}`;
            chrome.downloads.download(
              { url: dataUrl, filename: `AMMER_Macros/macro_${idExp}.ahk`, conflictAction: "overwrite" },
              (id) => sendResponse({ ok: Boolean(id), downloadId: id })
            );
          }
        });
      }
    );
    return true;
  }
  if (request.accion === "PROCESAR_PDF_EXTERNO_DRIVE") {
    chrome.storage.sync.get(
      { pdfExtComprimir: true, pdfExtOcr: false, pdfExtSubirDrive: true, pdfExtTipoDoc: "COMPROBANTE EXTERNO" },
      (cfg) => {
        chrome.storage.local.get({ ammerAuthContext: null, ammerExpedienteActivo: {} }, async (st) => {
          const auth = st.ammerAuthContext;
          const exp = st.ammerExpedienteActivo || {};
          if (!auth || !auth.authToken || !auth.apiBase) {
            return sendResponse({ ok: false, error: "Abrí Simulador-Office con sesión iniciada primero." });
          }
          try {
            const resp = await fetch(`${auth.apiBase}/api/extension/captura-pdf`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${auth.authToken}`,
              },
              body: JSON.stringify({
                pdfBase64: request.pdfBase64 || "",
                expediente_id: request.expedienteId || exp.idExpediente || null,
                dni: request.dni || exp.dni || null,
                tipo_doc: request.tipoDoc || cfg.pdfExtTipoDoc || "COMPROBANTE EXTERNO",
                nombre_archivo: request.nombreArchivo || null,
                comprimir: cfg.pdfExtComprimir !== false,
                aplicar_ocr: Boolean(cfg.pdfExtOcr),
                subir_drive: cfg.pdfExtSubirDrive !== false,
              }),
            });
            const data = await resp.json().catch(() => ({}));
            if (!resp.ok || !data.ok) {
              return sendResponse({ ok: false, error: data.detail || `HTTP ${resp.status}` });
            }
            chrome.tabs.query(
              { url: ["https://mutual-modelo.github.io/Simulador-Office/*", "http://localhost:*/*", "http://127.0.0.1:*/*"] },
              (tabs) => {
                (tabs || []).forEach((t) =>
                  chrome.tabs.sendMessage(t.id, { action: "AMMER_PDF_CAPTURADO_DRIVE", payload: data }).catch(() => {})
                );
              }
            );
            sendResponse({ ok: true, ...data });
          } catch (err) {
            sendResponse({ ok: false, error: err.message });
          }
        });
      }
    );
    return true;
  }
});

function esperarCargaPestana(tabId, timeoutMs = 8000) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      try { chrome.tabs.onUpdated.removeListener(onUpd); } catch (_e) {}
      resolve();
    };
    const onUpd = (id, info) => {
      if (id === tabId && info.status === "complete") finish();
    };
    try { chrome.tabs.onUpdated.addListener(onUpd); } catch (_e) { return resolve(); }
    setTimeout(finish, timeoutMs);
  });
}

async function ejecutarMacroEnPestana(curTab, macro, sendResponse, opts = {}) {
  try {
    let targetTabId = curTab.id;
    const tabIdx = curTab.index || 0;
    const exp = opts.exp || {};
    const datosIniciales = opts.datosIniciales || {};

    const resolverUrlTokens = (raw) => {
      const mapa = {
        "{DNI}": encodeURIComponent(String(exp.dni || "")),
        "{CUIL}": encodeURIComponent(String(exp.cuil || "")),
        "{NOMBRE}": encodeURIComponent(String(exp.nombre || "")),
        "{CBU}": encodeURIComponent(String(exp.cbu || "")),
        "{MONTO}": encodeURIComponent(String(exp.monto || "")),
        "{CUOTA}": encodeURIComponent(String(exp.cuota || "")),
        "{ID_EXPEDIENTE}": encodeURIComponent(String(exp.idExpediente || "")),
        "{FECHA_NAC}": encodeURIComponent(String(exp.fechaNacimiento || "")),
        "{SEXO}": encodeURIComponent(String(exp.sexo || "")),
        "{TARJETA_SIDECREER}": encodeURIComponent(String(exp.tarjetaSidecreerNumero || exp.tarjetaSidecreer || "")),
        "{TITULAR_SIDECREER}": encodeURIComponent(String(exp.tarjetaSidecreerTitular || "")),
        "{LEGAJO}": encodeURIComponent(String(exp.legajo || "")),
      };
      let out = String(raw || "");
      for (const [k, v] of Object.entries(mapa)) out = out.replaceAll(k, v);
      return out;
    };

    const emitProgress = (stepIndex, estado, detalle = "", datosExtraidos = null) => {
      try {
        chrome.runtime.sendMessage({
          accion: "MACRO_PROGRESO_PASO",
          macroId: macro.id || null,
          stepIndex,
          estado,
          detalle,
          datosExtraidos,
        });
      } catch (_e) {}
    };

    const domPasos = [];
    const navResultados = [];
    for (let i = 0; i < macro.pasos.length; i++) {
      const p = macro.pasos[i];
      const origIdx = Number.isInteger(p._origIdx) ? p._origIdx : i;
      if (p.tipo === "abrir_split" && p.valor) {
        emitProgress(origIdx, "running", "Abriendo Vista Dividida...");
        const urlResuelta = resolverUrlTokens(p.valor);
        let newTab = null;
        try {
          newTab = await chrome.tabs.create({ url: urlResuelta, splitWithTabId: targetTabId, index: tabIdx + 1, active: true });
        } catch (_e) {
          newTab = await chrome.tabs.create({ url: urlResuelta, index: tabIdx + 1, active: true }).catch(() => null);
        }
        if (newTab && newTab.id) {
          targetTabId = newTab.id;
          await esperarCargaPestana(targetTabId, 7000);
        }
        emitProgress(origIdx, "ok", "Vista Dividida abierta");
        navResultados.push({ stepIndex: origIdx, estado: "ok", detalle: "Vista Dividida abierta" });
      } else if (p.tipo === "abrir_url" && p.valor) {
        emitProgress(origIdx, "running", "Navegando a URL...");
        await chrome.tabs.update(targetTabId, { url: resolverUrlTokens(p.valor) }).catch(() => {});
        await esperarCargaPestana(targetTabId, 7000);
        emitProgress(origIdx, "ok", "Página cargada");
        navResultados.push({ stepIndex: origIdx, estado: "ok", detalle: "Página cargada" });
      } else {
        domPasos.push({ ...p, _origIdx: origIdx });
      }
    }

    if (!domPasos.length) {
      return sendResponse({
        ok: true,
        ejecutados: navResultados.length,
        total: macro.pasos.length,
        datosExtraidos: datosIniciales,
        resultadosPasos: navResultados,
      });
    }

    chrome.scripting.executeScript(
      {
        target: { tabId: targetTabId },
        func: async (pasos, ctxExp, macroMeta, seedDatos) => {
          const tokens = {
            "{DNI}": String(ctxExp.dni || ""),
            "{CUIL}": String(ctxExp.cuil || ""),
            "{NOMBRE}": String(ctxExp.nombre || ""),
            "{CBU}": String(ctxExp.cbu || ""),
            "{MONTO}": String(ctxExp.monto || ""),
            "{CUOTA}": String(ctxExp.cuota || ""),
            "{ID_EXPEDIENTE}": String(ctxExp.idExpediente || ""),
            "{FECHA_NAC}": String(ctxExp.fechaNacimiento || ""),
            "{SEXO}": String(ctxExp.sexo || ""),
            "{TARJETA_SIDECREER}": String(ctxExp.tarjetaSidecreerNumero || ctxExp.tarjetaSidecreer || ""),
            "{TITULAR_SIDECREER}": String(ctxExp.tarjetaSidecreerTitular || ""),
            "{LEGAJO}": String(ctxExp.legajo || ""),
            "{BANCO}": String(ctxExp.banco || ""),
            "{ALIAS}": String(ctxExp.alias || ""),
            "{EMAIL}": String(ctxExp.email || ""),
            "{TELEFONO}": String(ctxExp.telefono || ""),
            "{DOMICILIO}": String(ctxExp.domicilio || ""),
          };
          const resolverTokens = (txt) => {
            let out = String(txt || "");
            for (const [k, v] of Object.entries(tokens)) out = out.replaceAll(k, v);
            return out;
          };
          const notificar = (stepIndex, estado, detalle, datos) => {
            try {
              chrome.runtime.sendMessage({
                accion: "MACRO_PROGRESO_PASO",
                macroId: (macroMeta && macroMeta.id) || null,
                stepIndex,
                estado,
                detalle,
                datosExtraidos: datos || null,
              });
            } catch (_e) {}
          };
          const buscarPorMeta = (meta) => {
            if (!meta || typeof meta !== "object") return null;
            if (meta.id) {
              const byId = document.getElementById(meta.id);
              if (byId) return byId;
            }
            if (meta.dataTestId) {
              const byTid = document.querySelector(`[data-testid="${String(meta.dataTestId).replace(/"/g, '\\"')}"]`);
              if (byTid) return byTid;
            }
            const tagSel = meta.tag || "*";
            const cands = Array.from(document.querySelectorAll(tagSel));
            if (meta.name) {
              const f = cands.find((el) => (el.getAttribute("name") || "").trim() === meta.name);
              if (f) return f;
            }
            if (meta.ariaLabel) {
              const f = cands.find((el) => (el.getAttribute("aria-label") || "").trim() === meta.ariaLabel);
              if (f) return f;
            }
            if (meta.placeholder) {
              const f = cands.find((el) => (el.getAttribute("placeholder") || "").trim() === meta.placeholder);
              if (f) return f;
            }
            if (meta.texto) {
              const tLow = String(meta.texto).toLowerCase();
              const f = cands.find((el) =>
                String(el.innerText || el.value || "").replace(/\s+/g, " ").trim().toLowerCase().includes(tLow)
              );
              if (f) return f;
            }
            return null;
          };
          const localizarAhora = (sel, meta) => {
            if (sel) {
              try {
                const direct = document.querySelector(sel);
                if (direct) return direct;
              } catch (_e) {}
            }
            return buscarPorMeta(meta);
          };
          const esperarSelector = (sel, meta, ms = 4000) => {
            if (!sel && !meta) return Promise.resolve(document.activeElement || document.body);
            return new Promise((res) => {
              const found = localizarAhora(sel, meta);
              if (found) return res(found);
              const obs = new MutationObserver(() => {
                const f = localizarAhora(sel, meta);
                if (f) { obs.disconnect(); res(f); }
              });
              obs.observe(document.body || document.documentElement, { childList: true, subtree: true });
              setTimeout(() => { obs.disconnect(); res(localizarAhora(sel, meta)); }, ms);
            });
          };

          let ejecutados = 0;
          let clipMem = "";
          const datosExtraidos = { ...(seedDatos || {}) };
          const resultadosPasos = [];
          let ultimoError = null;
          let saltarSiguiente = false;

          for (let idx = 0; idx < pasos.length; idx++) {
            const p = pasos[idx];
            const origIdx = Number.isInteger(p._origIdx) ? p._origIdx : idx;

            if (saltarSiguiente) {
              saltarSiguiente = false;
              notificar(origIdx, "skipped", "Saltado por condición anterior");
              resultadosPasos.push({ stepIndex: origIdx, estado: "skipped", detalle: "Saltado por condición" });
              continue;
            }

            notificar(origIdx, "running", "Ejecutando...");

            if (p.tipo === "esperar") {
              const ms = Math.max(100, Number(p.valor || 500));
              await new Promise((r) => setTimeout(r, ms));
              ejecutados += 1;
              notificar(origIdx, "ok", `Esperó ${ms} ms`);
              resultadosPasos.push({ stepIndex: origIdx, estado: "ok", detalle: `Esperó ${ms} ms` });
              continue;
            }

            if (p.tipo === "enviar_a_ammer") {
              try {
                chrome.runtime.sendMessage({
                  action: "AMMER_CAPTURA_EXTERNA",
                  payload: {
                    macro_id: (macroMeta && macroMeta.id) || null,
                    macro_nombre: (macroMeta && macroMeta.nombre) || "Flujo AMMER",
                    url: window.location.href,
                    dni: tokens["{DNI}"] || null,
                    id_expediente: tokens["{ID_EXPEDIENTE}"] || null,
                    datos: datosExtraidos,
                    capturado_en: new Date().toISOString(),
                  },
                });
              } catch (_e) {}
              ejecutados += 1;
              const cnt = Object.keys(datosExtraidos).length;
              const det = cnt ? `Enviados ${cnt} datos a Ficha AMMER` : "Señal enviada a AMMER";
              notificar(origIdx, "ok", det, datosExtraidos);
              resultadosPasos.push({ stepIndex: origIdx, estado: "ok", detalle: det });
              continue;
            }

            if (p.tipo === "wait_for_element") {
              const waitMs = Math.max(500, Number(p.timeoutMs || p.valor || 8000));
              const elWait = await esperarSelector(p.selector, p.metaSelector, waitMs);
              if (!elWait) {
                const msg = `No apareció el elemento (${p.label || p.selector || "sin selector"}) en ${Math.round(waitMs / 1000)}s.`;
                ultimoError = { stepIndex: origIdx, mensaje: msg };
                notificar(origIdx, "error", msg);
                resultadosPasos.push({ stepIndex: origIdx, estado: "error", detalle: msg });
                break;
              }
              ejecutados += 1;
              notificar(origIdx, "ok", "Elemento listo en pantalla");
              resultadosPasos.push({ stepIndex: origIdx, estado: "ok", detalle: "Elemento listo" });
              continue;
            }

            if (p.tipo === "if_exists") {
              const elCond = await esperarSelector(p.selector, p.metaSelector, Math.max(300, Number(p.timeoutMs || 1200)));
              const existe = Boolean(elCond);
              const cumple = p.condicion === "no_existe" ? !existe : existe;
              const accion = p.accionSi || "continuar";
              ejecutados += 1;
              if (cumple && accion === "detener") {
                const msg = `Condición cumplida (${existe ? "existe" : "no existe"}): flujo detenido.`;
                notificar(origIdx, "ok", msg);
                resultadosPasos.push({ stepIndex: origIdx, estado: "ok", detalle: msg });
                break;
              }
              if (cumple && accion === "saltar_siguiente") {
                saltarSiguiente = true;
                const msg = "Condición cumplida: se salta el siguiente paso.";
                notificar(origIdx, "ok", msg);
                resultadosPasos.push({ stepIndex: origIdx, estado: "ok", detalle: msg });
                continue;
              }
              const msg = `Condición evaluada (${existe ? "elemento presente" : "no presente"})`;
              notificar(origIdx, "ok", msg);
              resultadosPasos.push({ stepIndex: origIdx, estado: "ok", detalle: msg });
              continue;
            }

            const intentosMax = Math.min(3, Math.max(0, Number(p.reintentos || 0))) + 1;
            let el = null;
            for (let att = 0; att < intentosMax; att++) {
              el = await esperarSelector(p.selector, p.metaSelector, att === 0 ? 4000 : 1800);
              if (el) break;
              await new Promise((r) => setTimeout(r, 400));
            }

            if (!el) {
              const msg = `No se encontró el elemento "${p.label || p.selector || "sin selector"}" en esta página.`;
              ultimoError = { stepIndex: origIdx, mensaje: msg };
              notificar(origIdx, "error", msg);
              resultadosPasos.push({ stepIndex: origIdx, estado: "error", detalle: msg });
              continue;
            }

            try {
              el.scrollIntoView?.({ block: "center", behavior: "instant" });
            } catch (_e) {}

            if (p.tipo === "extraer_valor") {
              const key = String(p.valor || "dato_extraido").trim();
              const valExt =
                el.value !== undefined && el.tagName !== "LI"
                  ? String(el.value || "").trim()
                  : String(el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
              datosExtraidos[key] = valExt;
              clipMem = valExt;
              notificar(origIdx, "ok", `${key} = "${valExt.slice(0, 40)}"`, datosExtraidos);
              resultadosPasos.push({ stepIndex: origIdx, estado: "ok", detalle: `${key}: ${valExt.slice(0, 40)}` });
            } else if (p.tipo === "extraer_tabla") {
              const key = String(p.valor || "tabla_datos").trim();
              const rows = Array.from(el.querySelectorAll("tr"))
                .map((tr) => Array.from(tr.querySelectorAll("th,td")).map((c) => String(c.innerText || "").replace(/\s+/g, " ").trim()))
                .filter((r) => r.length > 0);
              datosExtraidos[key] = rows;
              notificar(origIdx, "ok", `${rows.length} filas capturadas`, datosExtraidos);
              resultadosPasos.push({ stepIndex: origIdx, estado: "ok", detalle: `${rows.length} filas capturadas` });
            } else if (p.tipo === "input") {
              el.focus();
              const valFinal = resolverTokens(p.valor);
              el.value = valFinal;
              el.dispatchEvent(new Event("input", { bubbles: true }));
              el.dispatchEvent(new Event("change", { bubbles: true }));
              notificar(origIdx, "ok", `Escrito "${valFinal.slice(0, 32)}"`);
              resultadosPasos.push({ stepIndex: origIdx, estado: "ok", detalle: `Escrito "${valFinal.slice(0, 32)}"` });
            } else if (p.tipo === "seleccionar_todo") {
              el.focus();
              if (typeof el.select === "function") el.select();
              else document.execCommand("selectAll");
              notificar(origIdx, "ok", "Texto seleccionado");
              resultadosPasos.push({ stepIndex: origIdx, estado: "ok", detalle: "Seleccionado" });
            } else if (p.tipo === "copiar") {
              el.focus();
              clipMem = el.value !== undefined ? String(el.value) : window.getSelection ? String(window.getSelection()) : "";
              try { document.execCommand("copy"); } catch (_e) {}
              notificar(origIdx, "ok", "Copiado a memoria");
              resultadosPasos.push({ stepIndex: origIdx, estado: "ok", detalle: "Copiado" });
            } else if (p.tipo === "cortar") {
              el.focus();
              clipMem = el.value !== undefined ? String(el.value) : "";
              if (el.value !== undefined) {
                el.value = "";
                el.dispatchEvent(new Event("input", { bubbles: true }));
              }
              try { document.execCommand("cut"); } catch (_e) {}
              notificar(origIdx, "ok", "Cortado");
              resultadosPasos.push({ stepIndex: origIdx, estado: "ok", detalle: "Cortado" });
            } else if (p.tipo === "pegar") {
              el.focus();
              const valP = p.valor ? resolverTokens(p.valor) : clipMem;
              if (el.value !== undefined && valP) {
                el.value = valP;
                el.dispatchEvent(new Event("input", { bubbles: true }));
                el.dispatchEvent(new Event("change", { bubbles: true }));
              } else {
                try { document.execCommand("paste"); } catch (_e) {}
              }
              notificar(origIdx, "ok", "Valor pegado");
              resultadosPasos.push({ stepIndex: origIdx, estado: "ok", detalle: "Pegado" });
            } else if (p.tipo === "tecla_enter") {
              el.focus();
              el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, bubbles: true }));
              el.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", code: "Enter", keyCode: 13, bubbles: true }));
              notificar(origIdx, "ok", "Enter enviado");
              resultadosPasos.push({ stepIndex: origIdx, estado: "ok", detalle: "Enter enviado" });
            } else {
              el.click();
              notificar(origIdx, "ok", "Clic ejecutado");
              resultadosPasos.push({ stepIndex: origIdx, estado: "ok", detalle: "Clic ejecutado" });
            }
            ejecutados += 1;
          }

          return { ejecutados, total: pasos.length, datosExtraidos, resultadosPasos, ultimoError };
        },
        args: [domPasos, exp, { id: macro.id || null, nombre: macro.nombre || "" }, datosIniciales],
      },
      (results) => {
        if (chrome.runtime.lastError) {
          return sendResponse({ ok: false, error: chrome.runtime.lastError.message });
        }
        const r = (results && results[0] && results[0].result) || {};
        sendResponse({
          ok: true,
          ejecutados: (r.ejecutados || 0) + navResultados.length,
          total: macro.pasos.length,
          datosExtraidos: r.datosExtraidos || datosIniciales,
          resultadosPasos: [...navResultados, ...(r.resultadosPasos || [])],
          ultimoError: r.ultimoError || null,
        });
      }
    );
  } catch (err) {
    sendResponse({ ok: false, error: String((err && err.message) || err) });
  }
}

