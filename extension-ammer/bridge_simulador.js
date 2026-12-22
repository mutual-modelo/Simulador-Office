(function () {
  'use strict';

  const EXT_VERSION = (() => {
    try {
      return (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function' && chrome.runtime.getManifest().version) || '4.2.0';
    } catch (_) {
      return '4.2.0';
    }
  })();
  let authSyncTimer = null;
  let lastSyncedTheme = '';

  function isExtContextValid() {
    try {
      return typeof chrome !== 'undefined' && Boolean(chrome.runtime && chrome.runtime.id);
    } catch (_e) {
      return false;
    }
  }

  function limpiarContextoInvalidado() {
    if (authSyncTimer) {
      try { clearInterval(authSyncTimer); } catch (_e) {}
      authSyncTimer = null;
    }
    try {
      if (document.documentElement && document.documentElement.dataset) {
        delete document.documentElement.dataset.ammerSplitExt;
      }
    } catch (_e) {}
  }

  function sendRuntimeMessageSafe(message, onDone, onInvalidated) {
    if (!isExtContextValid()) {
      limpiarContextoInvalidado();
      if (typeof onInvalidated === 'function') onInvalidated('Extension context invalidated');
      return false;
    }
    try {
      chrome.runtime.sendMessage(message, (resp) => {
        let err = null;
        try {
          err = chrome.runtime && chrome.runtime.lastError ? chrome.runtime.lastError.message : null;
        } catch (_e) {
          err = 'Extension context invalidated';
        }
        if (err && /invalidated/i.test(String(err))) {
          limpiarContextoInvalidado();
          if (typeof onInvalidated === 'function') onInvalidated(err);
          return;
        }
        if (typeof onDone === 'function') onDone(resp, err);
      });
      return true;
    } catch (e) {
      limpiarContextoInvalidado();
      if (typeof onInvalidated === 'function') onInvalidated((e && e.message) || 'Extension context invalidated');
      return false;
    }
  }

  function marcarDisponible() {
    if (!isExtContextValid()) {
      limpiarContextoInvalidado();
      return;
    }
    if (document.documentElement) {
      document.documentElement.dataset.ammerSplitExt = EXT_VERSION;
    }
    try {
      window.dispatchEvent(new CustomEvent('ammer-split-ext-ready', { detail: { version: EXT_VERSION } }));
    } catch (_e) {}
  }

  function sincronizarTemaExtension() {
    if (!isExtContextValid()) return;
    try {
      const attrTheme = document.documentElement && document.documentElement.getAttribute('data-theme');
      const lsTheme = localStorage.getItem('ammer_paper_theme');
      const mode = (attrTheme === 'dark' || lsTheme === 'dark') ? 'dark' : 'light';
      if (mode !== lastSyncedTheme) {
        lastSyncedTheme = mode;
        sendRuntimeMessageSafe({ accion: 'SYNC_THEME', theme: mode });
      }
    } catch (_e) {}
  }

  function sincronizarAuthExtension() {
    if (!isExtContextValid()) {
      limpiarContextoInvalidado();
      return;
    }
    sincronizarTemaExtension();
    try {
      const tok = sessionStorage.getItem('ammer_session_token') || localStorage.getItem('ammer_session_token') || localStorage.getItem('AMMER_SESSION_TOKEN') || '';
      const rawSess = sessionStorage.getItem('session') || localStorage.getItem('session') || '{}';
      let usr = '';
      try {
        const s = JSON.parse(rawSess);
        usr = (s && (s.usuario || s.username || s.email || s.nombre)) || '';
      } catch (_e) {}
      if (tok) {
        sendRuntimeMessageSafe({
          accion: 'SYNC_AUTH_CONTEXT',
          authToken: tok,
          usuario: usr,
          apiBase: 'https://ammer-auditor-api.onrender.com',
        });
      }
    } catch (_e) {}
  }

  marcarDisponible();
  sincronizarAuthExtension();
  authSyncTimer = setInterval(sincronizarAuthExtension, 8000);
  window.addEventListener('storage', (ev) => {
    if (ev && ev.key === 'ammer_paper_theme') sincronizarTemaExtension();
  });
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      marcarDisponible();
      sincronizarAuthExtension();
    }, { once: true });
  }

  window.addEventListener('message', (ev) => {
    if (ev.source !== window || !ev.data || typeof ev.data !== 'object') return;
    const t = ev.data.type;
    if (t === 'AMMER_PING_EXT') {
      if (!isExtContextValid()) {
        limpiarContextoInvalidado();
        return;
      }
      marcarDisponible();
      window.postMessage({ type: 'AMMER_PONG_EXT', version: EXT_VERSION }, window.location.origin);
      return;
    }

    if (t === 'AMMER_OPEN_RENAPER_SPLIT' || t === 'AMMER_OPEN_SPLIT_URL' || t === 'AMMER_OPEN_DATUAR_SPLIT') {
      const isUrl = t === 'AMMER_OPEN_SPLIT_URL' || t === 'AMMER_OPEN_DATUAR_SPLIT';
      const defaultUrl = t === 'AMMER_OPEN_DATUAR_SPLIT' ? 'https://datuar.com/' : null;
      sendRuntimeMessageSafe(
        {
          action: isUrl ? 'OPEN_SPLIT_URL' : 'OPEN_RENAPER_SPLIT',
          url: ev.data.url || defaultUrl,
          payload: ev.data.payload || {},
        },
        (resp, err) => {
          window.postMessage(
            {
              type: 'AMMER_RENAPER_OPENED',
              requestId: ev.data.requestId || null,
              ...(resp || { ok: false, error: err || 'Sin respuesta de extensión' }),
            },
            window.location.origin
          );
        },
        (invErr) => {
          window.postMessage(
            {
              type: 'AMMER_RENAPER_OPENED',
              requestId: ev.data.requestId || null,
              ok: false,
              invalidated: true,
              error: invErr || 'Extension context invalidated',
            },
            window.location.origin
          );
        }
      );
      return;
    }

    if (t === 'AMMER_SIDECREER_PREFILL_LINK') {
      sendRuntimeMessageSafe(
        { accion: 'SIDECREER_GUARDAR_PREFILL', campos: ev.data.campos || {} },
        () => {
          sendRuntimeMessageSafe({
            action: 'OPEN_SPLIT_URL',
            url: ev.data.url || 'https://pagos.sidecreer.com.ar/ords/r/inth1150/sidecreerpagos/login',
            payload: { origen: 'sidecreer_prefill' },
          });
        }
      );
      return;
    }

    if (t === 'AMMER_CLOSE_RENAPER_SPLIT' || t === 'AMMER_CLOSE_SPLIT_URL') {
      sendRuntimeMessageSafe(
        { action: 'CLOSE_RENAPER_SPLIT', tabId: ev.data.tabId || null },
        (resp) => {
          window.postMessage(
            {
              type: 'AMMER_RENAPER_CLOSED',
              ...(resp || { ok: true }),
            },
            window.location.origin
          );
        },
        () => {
          window.postMessage(
            { type: 'AMMER_RENAPER_CLOSED', ok: false, invalidated: true },
            window.location.origin
          );
        }
      );
    }
  });

  if (isExtContextValid() && chrome.runtime.onMessage && typeof chrome.runtime.onMessage.addListener === 'function') {
    chrome.runtime.onMessage.addListener((msg) => {
      if (!msg) return;
      if (msg.action === 'RENAPER_TAB_CLOSED') {
        window.postMessage({ type: 'AMMER_RENAPER_CLOSED', tabId: msg.tabId || null }, window.location.origin);
      } else if (msg.action === 'RENAPER_RESULT_CAPTURED') {
        window.postMessage({ type: 'AMMER_RENAPER_RESULT', payload: msg.payload || {} }, window.location.origin);
      } else if (msg.action === 'AMMER_CAPTURA_EXTERNA') {
        window.postMessage({ type: 'AMMER_CAPTURA_EXTERNA', payload: msg.payload || {} }, window.location.origin);
      } else if (msg.action === 'AMMER_PDF_CAPTURADO_DRIVE') {
        window.postMessage({ type: 'AMMER_PDF_CAPTURADO_DRIVE', payload: msg.payload || {} }, window.location.origin);
      } else if (msg.action === 'SIDECREER_SYNCED') {
        window.postMessage({ type: 'AMMER_SIDECREER_SYNCED', tipo: msg.tipo || 'operaciones', payload: msg.data || {} }, window.location.origin);
      }
    });
  }
})();
