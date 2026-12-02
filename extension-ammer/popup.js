/* ==========================================================================
   Asistente AMMER v4.0 — Popup Fallback / Lanzador del Panel Lateral
   ========================================================================== */
(function () {
  "use strict";

  const Cat = window.AmmerCatalog;
  let toastTimer = null;

  function toast(msg, kind = "info") {
    const el = document.getElementById("sp_toast");
    if (!el) return;
    el.textContent = msg;
    el.className = "sp-toast is-visible" + (kind === "ok" ? " is-ok" : kind === "err" ? " is-err" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-visible"), 3000);
  }

  function sendBg(payload) {
    return new Promise((resolve) => {
      if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.sendMessage) {
        return resolve({ ok: false, error: "Sin contexto Chrome" });
      }
      chrome.runtime.sendMessage(payload, (resp) => {
        const err = chrome.runtime.lastError ? chrome.runtime.lastError.message : null;
        if (err) return resolve({ ok: false, error: err });
        resolve(resp || { ok: false });
      });
    });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    if (Cat && Cat.AmmerTheme) Cat.AmmerTheme.init();

    document.getElementById("btn_toggle_theme")?.addEventListener("click", () => {
      if (Cat && Cat.AmmerTheme) Cat.AmmerTheme.toggle();
    });

    document.getElementById("btn_abrir_mapeador")?.addEventListener("click", () => {
      if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.openOptionsPage) {
        chrome.runtime.openOptionsPage();
      } else {
        window.open("options.html", "_blank");
      }
    });

    document.getElementById("btn_abrir_sidepanel")?.addEventListener("click", async () => {
      try {
        if (typeof chrome !== "undefined" && chrome.sidePanel && chrome.windows) {
          const win = await chrome.windows.getCurrent();
          if (win && win.id) {
            await chrome.sidePanel.open({ windowId: win.id });
            window.close();
            return;
          }
        }
        window.open("sidepanel.html", "_blank");
      } catch (e) {
        toast("Abrí el panel lateral desde el ícono de la extensión.", "err");
      }
    });

    const abrirSplit = async (url, label) => {
      const r = await sendBg({ accion: "ABRIR_URL_SPLIT_DESDE_POPUP", url });
      if (r && r.ok) toast(`📑 ${label} abierto en Vista Dividida.`, "ok");
      else toast("❌ " + ((r && r.error) || "No se pudo abrir"), "err");
    };
    document.getElementById("btn_pop_renaper")?.addEventListener("click", () => abrirSplit("https://tramites.renaper.gob.ar/mi_ejemplar/", "RENAPER"));
    document.getElementById("btn_pop_datuar")?.addEventListener("click", () => abrirSplit("https://datuar.com/", "Datuar"));
    document.getElementById("btn_pop_drive")?.addEventListener("click", () => abrirSplit("https://drive.google.com/", "Google Drive"));

    const inpPdf = document.getElementById("inp_pop_pdf");
    document.getElementById("btn_enviar_pdf_drive")?.addEventListener("click", () => inpPdf && inpPdf.click());
    inpPdf?.addEventListener("change", async (ev) => {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      toast(`📤 Subiendo "${f.name}"...`, "info");
      try {
        const buf = await f.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let bin = "";
        for (let i = 0; i < bytes.length; i += 0x8000) {
          bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        }
        const r = await sendBg({
          accion: "PROCESAR_PDF_EXTERNO_DRIVE",
          pdfBase64: btoa(bin),
          nombreArchivo: f.name,
        });
        if (r && r.ok) toast(`✅ "${f.name}" subido a Drive.`, "ok");
        else toast("❌ " + ((r && r.error) || "Error subiendo PDF"), "err");
      } catch (e) {
        toast("❌ " + e.message, "err");
      } finally {
        ev.target.value = "";
      }
    });

    const expResp = await sendBg({ accion: "OBTENER_EXPEDIENTE_ACTIVO" });
    const exp = expResp && expResp.ok ? expResp.expediente : null;
    const badge = document.getElementById("pop_exp_badge");
    const box = document.getElementById("pop_exp_resumen");
    if (exp && (exp.dni || exp.nombre || exp.idExpediente)) {
      if (badge) { badge.className = "pill pill-ok"; badge.textContent = exp.idExpediente || "Activo"; }
      if (box) {
        box.innerHTML = `<strong style="color:var(--text);">${String(exp.nombre || "Socio").replace(/</g, "&lt;")}</strong><br/>DNI: <strong>${String(exp.dni || "-").replace(/</g, "&lt;")}</strong>`;
      }
    }
  });
})();
