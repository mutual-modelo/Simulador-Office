importScripts("fs_store.js");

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
      chrome.scripting.executeScript(
        {
          target: { tabId },
          func: (start) => {
            function selectorParaEl(el) {
              if (!el || el.nodeType !== 1) return "";
              if (el.id) return "#" + CSS.escape(el.id);
              const name = el.getAttribute("name");
              if (name) return `${el.tagName.toLowerCase()}[name="${name.replace(/"/g, '\\"')}"]`;
              const tid = el.getAttribute("data-testid");
              if (tid) return `[data-testid="${tid.replace(/"/g, '\\"')}"]`;
              return el.tagName.toLowerCase() + (el.className && typeof el.className === "string"
                ? "." + el.className.trim().split(/\s+/).slice(0, 2).map((c) => CSS.escape(c)).join(".")
                : "");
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
            const oldBanner = document.getElementById("ammerMacroRecBanner");
            if (oldBanner) oldBanner.remove();
            if (start) {
              window.__ammerMacroPasos = [];
              if (window.__ammerMacroCleanup) window.__ammerMacroCleanup();
              const banner = document.createElement("div");
              banner.id = "ammerMacroRecBanner";
              banner.textContent = "🔴 Grabando Macro AMMER… (hacé tus clics/inputs y luego abrí la extensión para Detener)";
              banner.style.cssText = "position:fixed;bottom:14px;right:14px;z-index:2147483647;background:#dc2626;color:#fff;padding:8px 14px;border-radius:999px;font:700 12px/1.2 sans-serif;box-shadow:0 6px 20px rgba(0,0,0,0.28);pointer-events:none;";
              document.body.appendChild(banner);
              const onClick = (ev) => {
                if (ev.target && ev.target.id === "ammerMacroRecBanner") return;
                if (window.__ammerPickerActivo) return;
                const sel = selectorParaEl(ev.target);
                if (sel) window.__ammerMacroPasos.push({ tipo: "click", selector: sel, metaSelector: metaParaEl(ev.target) });
              };
              const onChange = (ev) => {
                const el = ev.target;
                if (!el || !("value" in el)) return;
                const sel = selectorParaEl(el);
                if (sel) window.__ammerMacroPasos.push({ tipo: "input", selector: sel, metaSelector: metaParaEl(el), valor: String(el.value || "") });
              };
              document.addEventListener("click", onClick, true);
              document.addEventListener("change", onChange, true);
              window.__ammerMacroCleanup = () => {
                document.removeEventListener("click", onClick, true);
                document.removeEventListener("change", onChange, true);
              };
              return { grabando: true, pasos: [] };
            }
            if (window.__ammerMacroCleanup) window.__ammerMacroCleanup();
            const pasos = Array.isArray(window.__ammerMacroPasos) ? window.__ammerMacroPasos : [];
            return { grabando: false, pasos };
          },
          args: [iniciar],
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
  if (request.accion === "EJECUTAR_MACRO_DOM") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs && tabs[0] && tabs[0].id;
      const tabIdx = tabs && tabs[0] ? (tabs[0].index || 0) : 0;
      if (!tabId) return sendResponse({ ok: false, error: "No hay pestaña activa." });
      chrome.storage.local.get({ ammerExpedienteActivo: {}, ammerMacrosDom: [] }, async (st) => {
        const macro = (st.ammerMacrosDom || []).find((m) => m.id === request.id) || request.macro;
        if (!macro || !Array.isArray(macro.pasos) || !macro.pasos.length) {
          return sendResponse({ ok: false, error: "La macro no tiene pasos." });
        }
        const exp = st.ammerExpedienteActivo || {};
        const resolverUrlTokens = (raw) => {
          const mapa = {
            "{DNI}": encodeURIComponent(String(exp.dni || "")),
            "{CUIL}": encodeURIComponent(String(exp.cuil || "")),
            "{NOMBRE}": encodeURIComponent(String(exp.nombre || "")),
            "{CBU}": encodeURIComponent(String(exp.cbu || "")),
            "{MONTO}": encodeURIComponent(String(exp.monto || "")),
            "{ID_EXPEDIENTE}": encodeURIComponent(String(exp.idExpediente || "")),
            "{FECHA_NAC}": encodeURIComponent(String(exp.fechaNacimiento || "")),
            "{SEXO}": encodeURIComponent(String(exp.sexo || "")),
          };
          let out = String(raw || "");
          for (const [k, v] of Object.entries(mapa)) out = out.replaceAll(k, v);
          return out;
        };
        const domPasos = [];
        for (const p of macro.pasos) {
          if (p.tipo === "abrir_split" && p.valor) {
            const urlResuelta = resolverUrlTokens(p.valor);
            try {
              await chrome.tabs.create({ url: urlResuelta, splitWithTabId: tabId, index: tabIdx + 1, active: false });
            } catch (_e) {
              await chrome.tabs.create({ url: urlResuelta, index: tabIdx + 1, active: false }).catch(() => {});
            }
            domPasos.push({ tipo: "esperar", valor: 600 });
          } else if (p.tipo === "abrir_url" && p.valor) {
            await chrome.tabs.update(tabId, { url: resolverUrlTokens(p.valor) }).catch(() => {});
            domPasos.push({ tipo: "esperar", valor: 1500 });
          } else {
            domPasos.push(p);
          }
        }
        chrome.scripting.executeScript(
          {
            target: { tabId },
            func: async (pasos, ctxExp) => {
              const tokens = {
                "{DNI}": String(ctxExp.dni || ""),
                "{CUIL}": String(ctxExp.cuil || ""),
                "{NOMBRE}": String(ctxExp.nombre || ""),
                "{CBU}": String(ctxExp.cbu || ""),
                "{MONTO}": String(ctxExp.monto || ""),
                "{ID_EXPEDIENTE}": String(ctxExp.idExpediente || ""),
                "{FECHA_NAC}": String(ctxExp.fechaNacimiento || ""),
                "{SEXO}": String(ctxExp.sexo || ""),
              };
              const resolverTokens = (txt) => {
                let out = String(txt || "");
                for (const [k, v] of Object.entries(tokens)) out = out.replaceAll(k, v);
                return out;
              };
              const buscarPorMeta = (meta) => {
                if (!meta || typeof meta !== "object") return null;
                const tagSel = meta.tag || "*";
                const cands = Array.from(document.querySelectorAll(tagSel));
                if (meta.id) {
                  const byId = document.getElementById(meta.id);
                  if (byId) return byId;
                }
                if (meta.ariaLabel) {
                  const f = cands.find((el) => (el.getAttribute("aria-label") || "").trim() === meta.ariaLabel);
                  if (f) return f;
                }
                if (meta.placeholder) {
                  const f = cands.find((el) => (el.getAttribute("placeholder") || "").trim() === meta.placeholder);
                  if (f) return f;
                }
                if (meta.name) {
                  const f = cands.find((el) => (el.getAttribute("name") || "").trim() === meta.name);
                  if (f) return f;
                }
                if (meta.texto) {
                  const tLow = String(meta.texto).toLowerCase();
                  const f = cands.find((el) => String(el.innerText || el.value || "").replace(/\s+/g, " ").trim().toLowerCase().includes(tLow));
                  if (f) return f;
                }
                return null;
              };
              const esperarSelector = (sel, meta, ms = 4000) => {
                if (!sel && !meta) return Promise.resolve(document.activeElement || document.body);
                return new Promise((res) => {
                  const intentar = () => (sel ? document.querySelector(sel) : null) || buscarPorMeta(meta);
                  const found = intentar();
                  if (found) return res(found);
                  const obs = new MutationObserver(() => {
                    const f = intentar();
                    if (f) { obs.disconnect(); res(f); }
                  });
                  obs.observe(document.body, { childList: true, subtree: true });
                  setTimeout(() => { obs.disconnect(); res(intentar()); }, ms);
                });
              };
              let ejecutados = 0;
              let clipMem = "";
              const datosExtraidos = {};
              for (const p of pasos) {
                if (p.tipo === "esperar") {
                  await new Promise((r) => setTimeout(r, Math.max(100, Number(p.valor || 500))));
                  ejecutados += 1;
                  continue;
                }
                if (p.tipo === "enviar_a_ammer") {
                  try {
                    chrome.runtime.sendMessage({
                      action: "AMMER_CAPTURA_EXTERNA",
                      payload: {
                        macro_id: macroMeta.id || null,
                        macro_nombre: macroMeta.nombre || "Macro AMMER",
                        url: window.location.href,
                        dni: tokens["{DNI}"] || null,
                        id_expediente: tokens["{ID_EXPEDIENTE}"] || null,
                        datos: datosExtraidos,
                        capturado_en: new Date().toISOString(),
                      },
                    });
                  } catch (_e) {}
                  ejecutados += 1;
                  continue;
                }
                const el = await esperarSelector(p.selector, p.metaSelector);
                if (!el) continue;
                if (p.tipo === "extraer_valor") {
                  const key = String(p.valor || "dato_extraido").trim();
                  const valExt = el.value !== undefined && el.tagName !== "LI" ? String(el.value || "").trim() : String(el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
                  datosExtraidos[key] = valExt;
                  clipMem = valExt;
                } else if (p.tipo === "extraer_tabla") {
                  const key = String(p.valor || "tabla_datos").trim();
                  const rows = Array.from(el.querySelectorAll("tr")).map((tr) =>
                    Array.from(tr.querySelectorAll("th,td")).map((c) => String(c.innerText || "").replace(/\s+/g, " ").trim())
                  ).filter((r) => r.length > 0);
                  datosExtraidos[key] = rows;
                } else if (p.tipo === "input") {
                  el.focus();
                  el.value = resolverTokens(p.valor);
                  el.dispatchEvent(new Event("input", { bubbles: true }));
                  el.dispatchEvent(new Event("change", { bubbles: true }));
                } else if (p.tipo === "seleccionar_todo") {
                  el.focus();
                  if (typeof el.select === "function") el.select();
                  else document.execCommand("selectAll");
                } else if (p.tipo === "copiar") {
                  el.focus();
                  clipMem = el.value !== undefined ? String(el.value) : (window.getSelection ? String(window.getSelection()) : "");
                  try { document.execCommand("copy"); } catch (_e) {}
                } else if (p.tipo === "cortar") {
                  el.focus();
                  clipMem = el.value !== undefined ? String(el.value) : "";
                  if (el.value !== undefined) {
                    el.value = "";
                    el.dispatchEvent(new Event("input", { bubbles: true }));
                  }
                  try { document.execCommand("cut"); } catch (_e) {}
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
                } else if (p.tipo === "tecla_enter") {
                  el.focus();
                  el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, bubbles: true }));
                  el.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", code: "Enter", keyCode: 13, bubbles: true }));
                } else {
                  el.click();
                }
                ejecutados += 1;
              }
              return { ejecutados, total: pasos.length, datosExtraidos };
            },
            args: [domPasos, exp, { id: macro.id || null, nombre: macro.nombre || "" }],
          },
          (results) => {
            if (chrome.runtime.lastError) {
              return sendResponse({ ok: false, error: chrome.runtime.lastError.message });
            }
            const r = results && results[0] && results[0].result;
            sendResponse({ ok: true, ...(r || {}) });
          }
        );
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
