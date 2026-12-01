const ORIGENES_PERMITIDOS = [
  /^https:\/\/mutual-modelo\.github\.io$/i,
  /^https:\/\/[a-z0-9-]+\.onrender\.com$/i,
  /^http:\/\/localhost(:\d+)?$/i,
  /^http:\/\/127\.0\.0\.1(:\d+)?$/i,
];

function esOrigenPermitido(origin) {
  return ORIGENES_PERMITIDOS.some((rx) => rx.test(String(origin || "")));
}

window.addEventListener("message", (event) => {
  if (event.source !== window || !esOrigenPermitido(event.origin)) return;
  const msg = event.data;
  if (!msg) return;

  if (msg.tipo === "AMMER_SINCRONIZAR_EXPEDIENTE") {
    try {
      if (!chrome.runtime || !chrome.runtime.id) throw new Error("Extension context invalidated");
      chrome.runtime.sendMessage(
        {
          accion: "PROCESAR_COPIA_DOCUMENTO",
          payload: msg.payload || {},
        },
        (resp) => {
          const err = chrome.runtime && chrome.runtime.lastError ? chrome.runtime.lastError.message : null;
          window.postMessage(
            {
              tipo: "AMMER_SINCRONIZAR_RESPUESTA",
              requestId: msg.requestId || null,
              respuesta: resp || { ok: false, error: err || "Sin respuesta de la extensión" },
            },
            event.origin
          );
        }
      );
    } catch (e) {
      window.postMessage(
        {
          tipo: "AMMER_SINCRONIZAR_RESPUESTA",
          requestId: msg.requestId || null,
          respuesta: { ok: false, invalidated: true, error: (e && e.message) || "Extension context invalidated" },
        },
        event.origin
      );
    }
  } else if (msg.tipo === "AMMER_CONTEXTO_EXPEDIENTE") {
    try {
      if (chrome.runtime && chrome.runtime.id) {
        chrome.runtime.sendMessage({
          accion: "GUARDAR_EXPEDIENTE_ACTIVO",
          payload: msg.payload || {},
        }, () => { void chrome.runtime.lastError; });
      }
    } catch (_e) {}
  }
});
