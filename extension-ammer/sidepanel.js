/* ==========================================================================
   Asistente AMMER v4.0 — Controlador del Panel Lateral (Side Panel)
   ========================================================================== */
(function () {
  "use strict";

  const Cat = window.AmmerCatalog;
  const DEFAULT_QUICK_CFG = {
    modoDescarga: "automatico_silencioso",
    fuentePrioritaria: "supabase",
    notifWindows: true,
    pdfExtComprimir: true,
    pdfExtOcr: false,
    pdfExtSubirDrive: true,
    pdfExtTipoDoc: "COMPROBANTE EXTERNO",
  };

  const state = {
    activeTab: "inicio",
    activeTabUrl: "",
    activeTabHost: "",
    expediente: null,
    macros: [],
    online: false,
    filtroFlujos: "todos",
    grabando: false,
    pasosGrabados: 0,
    historial: [],
    // Builder / Debugger state
    builderOpen: false,
    editingMacroId: null,
    builderSteps: [],
    editingStepIndex: null,
    pickingForStepIndex: null,
    pendingMetaSelector: null,
    stepStatuses: {}, // idx -> { estado, detalle }
    debugCursor: 0,
    debugExtracted: {},
    lastErrorStepIdx: null,
  };

  let toastTimer = null;

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function toast(msg, kind = "info") {
    const el = document.getElementById("sp_toast");
    if (!el) return;
    el.textContent = msg;
    el.className = "sp-toast is-visible" + (kind === "ok" ? " is-ok" : kind === "err" ? " is-err" : kind === "warn" ? " is-warn" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-visible"), 3400);
  }

  function sendBg(payload) {
    return new Promise((resolve) => {
      if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.sendMessage) {
        return resolve({ ok: false, error: "Modo vista previa sin runtime Chrome" });
      }
      try {
        chrome.runtime.sendMessage(payload, (resp) => {
          const err = chrome.runtime.lastError ? chrome.runtime.lastError.message : null;
          if (err) return resolve({ ok: false, error: err });
          resolve(resp || { ok: false, error: "Sin respuesta" });
        });
      } catch (e) {
        resolve({ ok: false, error: (e && e.message) || String(e) });
      }
    });
  }

  function extraerHost(rawUrl) {
    try {
      return new URL(String(rawUrl || "")).hostname.replace(/^www\./i, "");
    } catch (_e) {
      return "";
    }
  }

  function macroAplicaAUrl(macro, url) {
    const sitio = String((macro && macro.sitio) || "").trim().toLowerCase();
    const u = String(url || "").toLowerCase();
    if (!sitio || !u) return false;
    return u.includes(sitio);
  }

  function cambiarTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll(".sp-tab").forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("is-active", panel.id === "panel_" + tabName);
    });
    try { window.scrollTo(0, 0); } catch (_e) {}
    if (tabName === "respaldo") {
      cargarHistorial();
      refrescarEstadoCarpeta();
    } else if (tabName === "flujos") {
      cargarMacros();
    } else if (tabName === "ajustes") {
      cargarAjustesRapidos();
    }
  }

  /* ==================== TAB 1: INICIO ==================== */
  function renderExpediente() {
    const badge = document.getElementById("exp_badge_estado");
    const body = document.getElementById("exp_card_body");
    if (!body || !badge) return;
    const exp = state.expediente;
    if (!exp || (!exp.dni && !exp.nombre && !exp.idExpediente)) {
      badge.className = "pill";
      badge.textContent = "Sin expediente";
      body.innerHTML =
        '<div class="empty-state">Abrí una solicitud o ficha en <strong>Simulador-Office</strong> y sus datos aparecerán listos para copiar o autocompletar acá.</div>';
      return;
    }

    badge.className = "pill pill-ok";
    badge.textContent = exp.idExpediente || "Activo";

    const chips = [
      { k: "DNI", v: exp.dni },
      { k: "CUIL", v: exp.cuil },
      { k: "Monto", v: exp.monto ? "$" + Number(exp.monto).toLocaleString("es-AR") : "", raw: exp.monto },
      { k: "Cuota", v: exp.cuota ? "$" + Number(exp.cuota).toLocaleString("es-AR") : "", raw: exp.cuota },
      { k: "CBU", v: exp.cbu },
      { k: "Sidecreer", v: exp.tarjetaSidecreerNumero || exp.tarjetaSidecreer },
      { k: "Titular", v: exp.tarjetaSidecreerTitular },
      { k: "Legajo", v: exp.legajo },
    ].filter((c) => c.v);

    body.innerHTML = `
      <div style="font-weight:800;font-size:13.2px;color:var(--text);">${esc(exp.nombre || "Socio sin nombre")}</div>
      <div style="font-size:11.2px;color:var(--text-muted);margin-top:2px;">Tocá cualquier dato para copiarlo al portapapeles</div>
      <div class="exp-grid">
        ${chips
          .map(
            (c) => `
          <button type="button" class="copy-chip" data-copy="${esc(c.raw != null ? c.raw : c.v)}" title="Copiar ${esc(c.k)}">
            <span class="copy-chip-k">${esc(c.k)}:</span>
            <span class="copy-chip-v">${esc(c.v)}</span>
          </button>`
          )
          .join("")}
      </div>
    `;
    body.querySelectorAll("[data-copy]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const val = btn.getAttribute("data-copy") || "";
        try {
          await navigator.clipboard.writeText(val);
          toast(`📋 Copiado: ${val}`, "ok");
        } catch (_e) {
          toast("No se pudo copiar al portapapeles.", "err");
        }
      });
    });
  }

  function renderFlujoSugerido() {
    const box = document.getElementById("box_flujo_sugerido");
    const lbl = document.getElementById("sug_macro_nombre");
    const btn = document.getElementById("btn_run_sugerido");
    if (!box || !lbl || !btn) return;
    const all = [...state.macros, ...Cat.PLANTILLAS_OFICIALES];
    const match = all.find((m) => macroAplicaAUrl(m, state.activeTabUrl));
    if (!match) {
      box.style.display = "none";
      return;
    }
    box.style.display = "flex";
    lbl.textContent = `${match.nombre} (${(match.pasos || []).length} pasos)`;
    btn.onclick = () => ejecutarFlujo(match);
  }

  async function refrescarEstadoCarpeta() {
    const boxIni = document.getElementById("box_carpeta_inicio");
    const titIni = document.getElementById("carpeta_inicio_titulo");
    const descIni = document.getElementById("carpeta_inicio_desc");
    const btnIni = document.getElementById("btn_carpeta_inicio_accion");
    const pillResp = document.getElementById("resp_carpeta_pill");
    const descResp = document.getElementById("resp_carpeta_desc");

    if (typeof AmmerFsStore === "undefined") return;
    try {
      const handle = await AmmerFsStore.obtenerCarpetaHandle();
      if (handle) {
        const perm = await AmmerFsStore.verificarPermiso(handle, false);
        if (perm === "granted") {
          if (boxIni) boxIni.className = "banner banner-ok";
          if (titIni) titIni.textContent = `🟢 Carpeta conectada: ${handle.name}`;
          if (descIni) descIni.textContent = "Respaldo directo activo sin tocar tus Descargas normales.";
          if (btnIni) btnIni.textContent = "Cambiar";
          if (pillResp) { pillResp.className = "pill pill-ok"; pillResp.textContent = handle.name; }
          if (descResp) descResp.textContent = `Permiso activo en "${handle.name}". Los legajos se guardan ahí automáticamente.`;
        } else {
          if (boxIni) boxIni.className = "banner banner-warn";
          if (titIni) titIni.textContent = `🟡 Reactivar permiso: ${handle.name}`;
          if (descIni) descIni.textContent = "Chrome pide confirmar el acceso tras reiniciar el navegador.";
          if (btnIni) btnIni.textContent = "Reactivar";
          if (pillResp) { pillResp.className = "pill pill-warn"; pillResp.textContent = "Requiere permiso"; }
          if (descResp) descResp.textContent = `Tocá "Elegir / Reactivar carpeta" para reautorizar "${handle.name}".`;
        }
      } else {
        if (boxIni) boxIni.className = "banner banner-primary";
        if (titIni) titIni.textContent = "📥 Carpeta Descargas estándar";
        if (descIni) descIni.textContent = "Podés elegir una carpeta exclusiva de AMMER en tu PC.";
        if (btnIni) btnIni.textContent = "Elegir carpeta";
        if (pillResp) { pillResp.className = "pill"; pillResp.textContent = "Downloads/"; }
        if (descResp) descResp.textContent = "Usando Downloads/AMMER_LEGAJOS por defecto. Elegí una carpeta exclusiva si querés separarla.";
      }
    } catch (_e) {}
  }

  async function elegirOReactivarCarpeta() {
    if (typeof AmmerFsStore === "undefined") return;
    try {
      const prev = await AmmerFsStore.obtenerCarpetaHandle();
      if (prev) {
        const perm = await AmmerFsStore.verificarPermiso(prev, true);
        if (perm === "granted") {
          chrome.storage?.local?.remove("ammerCarpetaPcPendientePermiso");
          await refrescarEstadoCarpeta();
          return toast(`✅ Permiso reactivado en "${prev.name}".`, "ok");
        }
      }
      if (typeof window.showDirectoryPicker !== "function") {
        return toast("Tu navegador no soporta selector de carpetas.", "err");
      }
      const handle = await window.showDirectoryPicker({ mode: "readwrite" });
      const perm = await AmmerFsStore.verificarPermiso(handle, true);
      if (perm !== "granted") return toast("No se otorgó permiso de escritura.", "warn");
      await AmmerFsStore.guardarCarpetaHandle(handle);
      chrome.storage?.local?.remove("ammerCarpetaPcPendientePermiso");
      await refrescarEstadoCarpeta();
      toast(`✅ Carpeta "${handle.name}" conectada.`, "ok");
    } catch (err) {
      if (err && err.name === "AbortError") return;
      toast("Error al seleccionar carpeta: " + ((err && err.message) || err), "err");
    }
  }

  /* ==================== TAB 2: FLUJOS ==================== */
  async function cargarMacros() {
    const resp = await sendBg({ accion: "OBTENER_MACROS_DOM" });
    if (resp && resp.ok) {
      state.macros = Array.isArray(resp.macros) ? resp.macros : [];
      state.online = Boolean(resp.online);
      if (resp.activeUrl) {
        state.activeTabUrl = resp.activeUrl;
        state.activeTabHost = extraerHost(resp.activeUrl);
        const ctxEl = document.getElementById("sp_tab_context");
        if (ctxEl) ctxEl.textContent = state.activeTabHost ? `Página: ${state.activeTabHost}` : "Panel lateral persistente";
      }
    }
    const cloudBadge = document.getElementById("badge_cloud_status");
    if (cloudBadge) {
      cloudBadge.className = state.online ? "pill pill-ok" : "pill";
      cloudBadge.textContent = state.online ? "☁️ Nube conectada" : "💻 Local";
    }
    renderListaFlujos();
    renderFlujoSugerido();
  }

  function renderListaFlujos() {
    const container = document.getElementById("lista_flujos");
    if (!container) return;

    let items = [];
    if (state.filtroFlujos === "plantillas") {
      items = Cat.PLANTILLAS_OFICIALES.map((t) => ({ ...t }));
    } else if (state.filtroFlujos === "nube") {
      items = state.macros.filter((m) => m.ambito === "global" || m.ambito === "personal");
    } else if (state.filtroFlujos === "pagina") {
      items = [...state.macros, ...Cat.PLANTILLAS_OFICIALES].filter((m) => macroAplicaAUrl(m, state.activeTabUrl));
    } else {
      items = [...state.macros, ...Cat.PLANTILLAS_OFICIALES];
    }

    if (!items.length) {
      container.innerHTML = `<div class="empty-state">
        ${state.filtroFlujos === "pagina"
          ? "No hay flujos específicos para esta página todavía.<br/>Usá <strong>🔴 Grabar mientras trabajo</strong> o <strong>+ Nuevo flujo</strong>."
          : "Todavía no tenés flujos en esta categoría."}
      </div>`;
      return;
    }

    container.innerHTML = items
      .map((m, idx) => {
        const pasosCount = Array.isArray(m.pasos) ? m.pasos.length : 0;
        const badgeScope = m.esPlantilla
          ? '<span class="pill pill-accent">Plantilla oficial</span>'
          : m.ambito === "global"
            ? '<span class="pill pill-primary">Equipo</span>'
            : m.ambito === "personal"
              ? '<span class="pill pill-ok">Nube</span>'
              : '<span class="pill">Local</span>';
        const matchHere = macroAplicaAUrl(m, state.activeTabUrl) ? '<span class="pill pill-ok">Aquí</span>' : "";
        return `
          <div class="macro-card" data-macro-idx="${idx}">
            <div class="macro-card-top">
              <div style="min-width:0;">
                <div class="macro-card-name">${esc(m.nombre || "Flujo sin nombre")}</div>
                <div class="macro-card-meta">
                  ${badgeScope}
                  ${matchHere}
                  <span>${pasosCount} ${pasosCount === 1 ? "paso" : "pasos"}</span>
                  ${m.sitio ? `<span>· ${esc(m.sitio)}</span>` : ""}
                </div>
                ${m.descripcion ? `<div style="font-size:11.2px;color:var(--text-muted);margin-top:4px;">${esc(m.descripcion)}</div>` : ""}
              </div>
              <div class="menu-wrap">
                <button type="button" class="btn btn-icon btn-xs" data-toggle-menu="${idx}" title="Más acciones">⋯</button>
                <div class="menu-popover" data-menu-pop="${idx}">
                  <button type="button" class="menu-item" data-act="edit" data-idx="${idx}">✏️ ${m.esPlantilla ? "Personalizar copia" : "Editar pasos"}</button>
                  <button type="button" class="menu-item" data-act="dup" data-idx="${idx}">📋 Duplicar flujo</button>
                  ${!m.esPlantilla ? `<button type="button" class="menu-item" data-act="repair" data-idx="${idx}">🩹 Reparar con IA</button>` : ""}
                  ${!m.esPlantilla ? `<button type="button" class="menu-item" data-act="compile" data-idx="${idx}">⚙️ Compilar API crawl4ai</button>` : ""}
                  <button type="button" class="menu-item" data-act="export" data-idx="${idx}">⬇️ Exportar JSON</button>
                  ${!m.esPlantilla ? `<button type="button" class="menu-item menu-item-danger" data-act="delete" data-idx="${idx}">🗑️ Eliminar</button>` : ""}
                </div>
              </div>
            </div>
            <div class="macro-card-actions">
              <button type="button" class="btn btn-primary btn-sm" data-act="run" data-idx="${idx}" style="flex:1;">▶️ Ejecutar</button>
              <button type="button" class="btn btn-soft-primary btn-sm" data-act="debug" data-idx="${idx}">⏭️ Paso a paso</button>
            </div>
          </div>
        `;
      })
      .join("");

    // Wire menus
    container.querySelectorAll("[data-toggle-menu]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const id = btn.getAttribute("data-toggle-menu");
        container.querySelectorAll(".menu-popover").forEach((p) => {
          if (p.getAttribute("data-menu-pop") === id) p.classList.toggle("is-open");
          else p.classList.remove("is-open");
        });
      });
    });

    container.querySelectorAll("[data-act]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const act = btn.getAttribute("data-act");
        const i = Number(btn.getAttribute("data-idx"));
        const m = items[i];
        container.querySelectorAll(".menu-popover").forEach((p) => p.classList.remove("is-open"));
        if (!m) return;
        if (act === "run") return ejecutarFlujo(m);
        if (act === "debug") return abrirBuilder(m, { debugFocus: true });
        if (act === "edit") return abrirBuilder(m.esPlantilla ? { ...m, id: null, esPlantilla: false, ambito: "local" } : m);
        if (act === "dup") {
          const copia = { ...m, id: null, esPlantilla: false, nombre: `${m.nombre} (Copia)`, ambito: "local", pasos: JSON.parse(JSON.stringify(m.pasos || [])) };
          return abrirBuilder(copia);
        }
        if (act === "export") return exportarFlujoJson(m);
        if (act === "repair") {
          toast("🩹 Analizando y reparando selectores con IA...", "info");
          const r = await sendBg({ accion: "AUTO_REPARAR_MACRO", id: m.id });
          if (r && r.ok) {
            toast("✅ Flujo reparado con IA.", "ok");
            cargarMacros();
          } else {
            toast("❌ " + ((r && r.error) || "No se pudo reparar"), "err");
          }
          return;
        }
        if (act === "compile") {
          toast("⚙️ Compilando flujo para API crawl4ai...", "info");
          const r = await sendBg({ accion: "COMPILAR_MACRO_API", id: m.id });
          if (r && r.ok) toast("✅ Compilación API lista.", "ok");
          else toast("❌ " + ((r && r.error) || "Error compilando API"), "err");
          return;
        }
        if (act === "delete") {
          const r = await sendBg({ accion: "ELIMINAR_MACRO_DOM", id: m.id });
          if (r && r.ok) {
            toast("🗑️ Flujo eliminado.", "ok");
            cargarMacros();
          } else {
            toast("❌ " + ((r && r.error) || "No se pudo eliminar"), "err");
          }
        }
      });
    });
  }

  function exportarFlujoJson(macro) {
    const clean = {
      nombre: macro.nombre,
      sitio: macro.sitio || "",
      ambito: "local",
      pasos: macro.pasos || [],
      versionFormato: "4.0.0",
    };
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `flujo_ammer_${String(macro.nombre || "sin_nombre").toLowerCase().replace(/[^a-z0-9]+/g, "_")}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast("⬇️ Flujo exportado en JSON.", "ok");
  }

  async function ejecutarFlujo(macro) {
    toast(`▶️ Ejecutando "${macro.nombre}"...`, "info");
    const r = await sendBg({ accion: "EJECUTAR_MACRO_DOM", id: macro.id, macro });
    if (!r || !r.ok) {
      return toast("❌ " + ((r && r.error) || "Error ejecutando flujo"), "err");
    }
    if (r.ultimoError) {
      toast(`⚠️ Finalizó con error en paso ${r.ultimoError.stepIndex + 1}: ${r.ultimoError.mensaje}`, "warn");
    } else {
      const cntExt = r.datosExtraidos ? Object.keys(r.datosExtraidos).length : 0;
      toast(`✅ Listo (${r.ejecutados}/${r.total} pasos)${cntExt ? ` · ${cntExt} datos capturados` : ""}.`, "ok");
    }
  }

  /* ==================== GRABADOR INTELIGENTE v2 ==================== */
  function actualizarUIGrabacion() {
    const btn = document.getElementById("btn_grabar_flujo");
    const bar = document.getElementById("rec_live_bar");
    const txt = document.getElementById("rec_live_text");
    if (!btn || !bar || !txt) return;
    if (state.grabando) {
      btn.innerHTML = `<span class="rec-pulse"></span> Detener grabación (${state.pasosGrabados})`;
      bar.style.display = "flex";
      txt.textContent = `Grabando acciones en la página… (${state.pasosGrabados} ${state.pasosGrabados === 1 ? "paso" : "pasos"})`;
    } else {
      btn.innerHTML = "🔴 Grabar mientras trabajo";
      bar.style.display = "none";
    }
  }

  async function toggleGrabacion() {
    if (!state.grabando) {
      const r = await sendBg({ accion: "INICIAR_GRABACION_DOM" });
      if (!r || !r.ok) {
        return toast("❌ " + ((r && r.error) || "Abrí una página web para poder grabar."), "err");
      }
      state.grabando = true;
      state.pasosGrabados = 0;
      actualizarUIGrabacion();
      toast("🔴 Grabación iniciada. Trabajá normalmente y tocá Detener al terminar.", "info");
    } else {
      const r = await sendBg({ accion: "DETENER_GRABACION_DOM" });
      state.grabando = false;
      actualizarUIGrabacion();
      if (!r || !r.ok) return toast("❌ " + ((r && r.error) || "No se pudo detener la grabación."), "err");
      const pasos = Array.isArray(r.pasos) ? r.pasos : [];
      if (!pasos.length) {
        return toast("No se registraron acciones en la pestaña.", "warn");
      }
      const host = extraerHost(r.urlInicial || state.activeTabUrl);
      abrirBuilder({
        id: null,
        nombre: host ? `Flujo en ${host}` : "Flujo grabado",
        sitio: host,
        ambito: "local",
        pasos,
      });
      toast(`✅ Se grabaron ${pasos.length} pasos. Revisalos y guardá tu flujo.`, "ok");
    }
  }

  /* ==================== CONSTRUCTOR VISUAL DE PASOS ==================== */
  function poblarCatalogoEnBuilder() {
    const selTipo = document.getElementById("step_tipo");
    if (selTipo && !selTipo.options.length) {
      const grupos = {};
      Object.entries(Cat.TIPOS_PASO).forEach(([k, v]) => {
        if (!grupos[v.grupo]) grupos[v.grupo] = [];
        grupos[v.grupo].push({ key: k, ...v });
      });
      selTipo.innerHTML = Object.entries(grupos)
        .map(
          ([g, arr]) =>
            `<optgroup label="${esc(g)}">${arr
              .map((it) => `<option value="${esc(it.key)}">${it.icono} ${esc(it.label)}</option>`)
              .join("")}</optgroup>`
        )
        .join("");
    }

    const selAmmer = document.getElementById("step_ammer_select");
    if (selAmmer && !selAmmer.options.length) {
      const retorno = Cat.CAMPOS_FICHA.filter((c) => c.dir === "retorno");
      selAmmer.innerHTML =
        retorno
          .map((c) => `<option value="${esc(c.tokenSugerido)}" data-path="${esc(c.path)}">${esc(c.label)} (${esc(c.tokenSugerido)})</option>`)
          .join("") + '<option value="__custom__">✏️ Otro campo personalizado...</option>';
    }

    document.querySelectorAll(".var-chips-bar").forEach((bar) => {
      if (bar.childElementCount) return;
      const targetId = bar.getAttribute("data-target-input");
      bar.innerHTML = Cat.VARIABLES.map(
        (v) => `<button type="button" class="var-chip" data-token="${esc(v.token)}" title="${esc(v.label)} · Ej: ${esc(v.ejemplo)}">${esc(v.token)}</button>`
      ).join("");
      bar.querySelectorAll(".var-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
          const inp = document.getElementById(targetId);
          if (!inp) return;
          const tok = chip.getAttribute("data-token") || "";
          const start = inp.selectionStart ?? inp.value.length;
          const end = inp.selectionEnd ?? inp.value.length;
          inp.value = inp.value.slice(0, start) + tok + inp.value.slice(end);
          inp.focus();
          inp.setSelectionRange(start + tok.length, start + tok.length);
        });
      });
    });
  }

  function actualizarFormularioSegunTipo() {
    const tipo = document.getElementById("step_tipo")?.value || "input";
    const meta = Cat.TIPOS_PASO[tipo] || {};
    const ayuda = document.getElementById("step_tipo_ayuda");
    if (ayuda) ayuda.textContent = meta.ayuda || "";

    const toggle = (id, show) => {
      const el = document.getElementById(id);
      if (el) el.style.display = show ? (el.classList.contains("form-grid-2") ? "grid" : "block") : "none";
    };
    toggle("grp_step_url", Boolean(meta.needsUrl));
    toggle("grp_step_target", Boolean(meta.needsTarget));
    toggle("grp_step_value", Boolean(meta.needsValue));
    toggle("grp_step_ammer_field", Boolean(meta.needsAmmerField));
    toggle("grp_step_timeout", Boolean(meta.needsTimeout));
    toggle("grp_step_condition", Boolean(meta.needsCondition));
    toggle("grp_step_retries", Boolean(meta.needsTarget && tipo !== "wait_for_element" && tipo !== "if_exists"));

    const lblVal = document.getElementById("lbl_step_value");
    const inpVal = document.getElementById("step_value");
    const chips = document.getElementById("step_var_chips");
    if (lblVal && meta.valueLabel) lblVal.textContent = meta.valueLabel;
    if (inpVal && meta.valuePlaceholder) inpVal.placeholder = meta.valuePlaceholder;
    if (chips) chips.style.display = meta.needsVariableChips ? "flex" : "none";

    const btnPick = document.getElementById("btn_step_pick_element");
    if (btnPick) {
      btnPick.textContent = tipo === "extraer_tabla" ? "🎯 Elegir tabla en pantalla" : "🎯 Elegir elemento en pantalla";
    }
  }

  function abrirBuilder(macro = null, opts = {}) {
    state.builderOpen = true;
    state.editingMacroId = macro && macro.id ? macro.id : null;
    state.builderSteps = Array.isArray(macro && macro.pasos) ? JSON.parse(JSON.stringify(macro.pasos)) : [];
    state.editingStepIndex = null;
    state.pendingMetaSelector = null;
    state.stepStatuses = {};
    state.debugCursor = 0;
    state.debugExtracted = {};
    state.lastErrorStepIdx = null;

    document.getElementById("flujos_vista_lista").style.display = "none";
    document.getElementById("flujos_vista_builder").style.display = "flex";
    document.getElementById("builder_mode_badge").textContent = state.editingMacroId
      ? (opts.debugFocus ? "Depurando flujo" : "Editando flujo")
      : "Nuevo flujo";
    document.getElementById("bld_nombre").value = (macro && macro.nombre) || "";
    document.getElementById("bld_sitio").value = (macro && macro.sitio) || "";
    document.getElementById("bld_ambito").value = (macro && macro.ambito && macro.ambito !== "plantilla") ? macro.ambito : "local";

    resetEditorPaso();
    renderBuilderSteps();
    renderDebugBoxes();
  }

  function cerrarBuilder() {
    state.builderOpen = false;
    document.getElementById("flujos_vista_builder").style.display = "none";
    document.getElementById("flujos_vista_lista").style.display = "flex";
    cargarMacros();
  }

  function resetEditorPaso() {
    state.editingStepIndex = null;
    state.pendingMetaSelector = null;
    document.getElementById("bld_editor_title").textContent = "➕ Agregar paso";
    document.getElementById("btn_step_commit").textContent = "➕ Agregar este paso al flujo";
    document.getElementById("btn_step_cancel_edit").style.display = "none";
    document.getElementById("step_tipo").value = "input";
    document.getElementById("step_url").value = "";
    document.getElementById("step_label").value = "";
    document.getElementById("step_selector").value = "";
    document.getElementById("step_value").value = "";
    document.getElementById("step_ammer_custom").value = "";
    document.getElementById("step_timeout").value = "8000";
    document.getElementById("step_condicion").value = "existe";
    document.getElementById("step_accion_si").value = "continuar";
    document.getElementById("step_reintentos").value = "1";
    actualizarFormularioSegunTipo();
  }

  function cargarPasoEnEditor(idx) {
    const p = state.builderSteps[idx];
    if (!p) return;
    state.editingStepIndex = idx;
    state.pendingMetaSelector = p.metaSelector || null;
    document.getElementById("bld_editor_title").textContent = `✏️ Editando paso #${idx + 1}`;
    document.getElementById("btn_step_commit").textContent = "💾 Actualizar paso";
    document.getElementById("btn_step_cancel_edit").style.display = "inline-flex";
    document.getElementById("step_tipo").value = Cat.TIPOS_PASO[p.tipo] ? p.tipo : "click";
    actualizarFormularioSegunTipo();

    document.getElementById("step_url").value = p.valor || "";
    document.getElementById("step_label").value = p.label || "";
    document.getElementById("step_selector").value = p.selector || "";
    document.getElementById("step_value").value = p.valor || "";
    document.getElementById("step_timeout").value = String(p.timeoutMs || p.valor || 8000);
    document.getElementById("step_condicion").value = p.condicion || "existe";
    document.getElementById("step_accion_si").value = p.accionSi || "continuar";
    document.getElementById("step_reintentos").value = String(p.reintentos ?? 1);

    if (p.tipo === "extraer_valor" || p.tipo === "extraer_tabla") {
      const sel = document.getElementById("step_ammer_select");
      const found = Array.from(sel.options).find((o) => o.value === p.valor);
      if (found) {
        sel.value = p.valor;
        document.getElementById("step_ammer_custom").value = p.valor;
      } else {
        sel.value = "__custom__";
        document.getElementById("step_ammer_custom").value = p.valor || "";
      }
    }
    document.getElementById("bld_step_editor_card").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function leerPasoDesdeEditor() {
    const tipo = document.getElementById("step_tipo").value;
    const meta = Cat.TIPOS_PASO[tipo] || {};
    const paso = { tipo };

    if (meta.needsUrl) {
      const u = document.getElementById("step_url").value.trim();
      if (!u) { toast("⚠️ Ingresá la dirección web (URL).", "warn"); return null; }
      paso.valor = u;
    }
    if (meta.needsTarget) {
      const sel = document.getElementById("step_selector").value.trim();
      const lbl = document.getElementById("step_label").value.trim();
      if (!sel && !meta.targetOptional) {
        toast("⚠️ Elegí el elemento en pantalla o escribí un selector.", "warn");
        return null;
      }
      if (sel) paso.selector = sel;
      if (lbl) paso.label = lbl;
      if (state.pendingMetaSelector) paso.metaSelector = state.pendingMetaSelector;
    }
    if (meta.needsValue) {
      paso.valor = document.getElementById("step_value").value;
    }
    if (meta.needsAmmerField) {
      const selEl = document.getElementById("step_ammer_select");
      const custom = document.getElementById("step_ammer_custom").value.trim();
      const selVal = selEl.value;
      paso.valor = custom || (selVal !== "__custom__" ? selVal : "dato_extraido");
      const opt = selEl.options[selEl.selectedIndex];
      if (opt && opt.dataset && opt.dataset.path) paso.campoAmmer = opt.dataset.path;
    }
    if (meta.needsTimeout) {
      paso.timeoutMs = Number(document.getElementById("step_timeout").value || 8000);
    }
    if (meta.needsCondition) {
      paso.condicion = document.getElementById("step_condicion").value;
      paso.accionSi = document.getElementById("step_accion_si").value;
    }
    if (meta.needsTarget && tipo !== "wait_for_element" && tipo !== "if_exists") {
      paso.reintentos = Number(document.getElementById("step_reintentos").value || 0);
    }
    return paso;
  }

  function renderBuilderSteps() {
    const list = document.getElementById("bld_steps_list");
    const cnt = document.getElementById("bld_step_count");
    if (cnt) cnt.textContent = `${state.builderSteps.length} ${state.builderSteps.length === 1 ? "paso" : "pasos"}`;
    if (!list) return;

    if (!state.builderSteps.length) {
      list.innerHTML = '<div class="empty-state">Todavía no agregaste pasos. Usá el formulario de abajo para sumar el primero.</div>';
      return;
    }

    list.innerHTML = state.builderSteps
      .map((p, idx) => {
        const meta = Cat.TIPOS_PASO[p.tipo] || { icono: "⚙️", label: p.tipo };
        const st = state.stepStatuses[idx];
        const statusCls = st ? ` status-${st.estado}` : "";
        const statusPill = !st
          ? ""
          : st.estado === "ok"
            ? `<span class="pill pill-ok">✅ OK</span>`
            : st.estado === "error"
              ? `<span class="pill pill-err">❌ Error</span>`
              : st.estado === "running"
                ? `<span class="pill pill-warn">⏳</span>`
                : `<span class="pill">⏭️ Saltado</span>`;

        return `
          <div class="step-card${statusCls}" data-step-idx="${idx}">
            <div class="step-card-head">
              <div class="step-card-title">
                <span class="step-num">${idx + 1}</span>
                <span>${meta.icono}</span>
                <span style="overflow:hidden;text-overflow:ellipsis;">${esc(Cat.resumirPaso(p))}</span>
              </div>
              ${statusPill}
            </div>
            ${st && st.detalle ? `<div class="step-card-sub">${esc(st.detalle)}</div>` : ""}
            <div class="btn-row" style="justify-content:space-between;margin-top:2px;">
              <div class="btn-row" style="gap:4px;">
                <button type="button" class="btn btn-xs" data-sact="run1" data-idx="${idx}" title="Probar solo este paso">▶ Probar</button>
                <button type="button" class="btn btn-xs" data-sact="edit" data-idx="${idx}" title="Editar paso">✏️ Editar</button>
                ${st && st.estado === "error" ? `<button type="button" class="btn btn-danger btn-xs" data-sact="relink" data-idx="${idx}">🎯 Re-vincular</button>` : ""}
              </div>
              <div class="btn-row" style="gap:4px;">
                <button type="button" class="btn btn-xs" data-sact="up" data-idx="${idx}" ${idx === 0 ? "disabled" : ""} title="Subir">↑</button>
                <button type="button" class="btn btn-xs" data-sact="down" data-idx="${idx}" ${idx === state.builderSteps.length - 1 ? "disabled" : ""} title="Bajar">↓</button>
                <button type="button" class="btn btn-xs" data-sact="del" data-idx="${idx}" title="Eliminar paso">🗑️</button>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    list.querySelectorAll("[data-sact]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const act = btn.getAttribute("data-sact");
        const i = Number(btn.getAttribute("data-idx"));
        if (act === "edit") cargarPasoEnEditor(i);
        else if (act === "relink") iniciarSelectorElemento(i);
        else if (act === "run1") ejecutarPasoDebug(i);
        else if (act === "up" && i > 0) {
          [state.builderSteps[i - 1], state.builderSteps[i]] = [state.builderSteps[i], state.builderSteps[i - 1]];
          renderBuilderSteps();
        } else if (act === "down" && i < state.builderSteps.length - 1) {
          [state.builderSteps[i + 1], state.builderSteps[i]] = [state.builderSteps[i], state.builderSteps[i + 1]];
          renderBuilderSteps();
        } else if (act === "del") {
          state.builderSteps.splice(i, 1);
          delete state.stepStatuses[i];
          if (state.editingStepIndex === i) resetEditorPaso();
          renderBuilderSteps();
        }
      });
    });
  }

  function renderDebugBoxes() {
    const errBox = document.getElementById("bld_error_box");
    const errMsg = document.getElementById("bld_error_msg");
    if (errBox && errMsg) {
      if (state.lastErrorStepIdx != null && state.stepStatuses[state.lastErrorStepIdx]) {
        errBox.style.display = "flex";
        errMsg.textContent = `Paso #${state.lastErrorStepIdx + 1}: ${state.stepStatuses[state.lastErrorStepIdx].detalle}`;
      } else {
        errBox.style.display = "none";
      }
    }

    const extBox = document.getElementById("bld_extracted_box");
    const extContent = document.getElementById("bld_extracted_content");
    const entries = Object.entries(state.debugExtracted || {});
    if (extBox && extContent) {
      if (!entries.length) {
        extBox.style.display = "none";
      } else {
        extBox.style.display = "block";
        extContent.innerHTML = entries
          .map(([k, v]) => {
            const valStr = Array.isArray(v) ? `${v.length} filas de tabla` : String(v);
            return `<div style="display:flex;justify-content:space-between;gap:8px;padding:3px 0;border-bottom:1px solid var(--border);"><strong>${esc(k)}</strong><span>${esc(valStr)}</span></div>`;
          })
          .join("");
      }
    }
  }

  async function iniciarSelectorElemento(targetStepIndex = null) {
    const tipo = targetStepIndex != null && state.builderSteps[targetStepIndex]
      ? state.builderSteps[targetStepIndex].tipo
      : document.getElementById("step_tipo").value;
    state.pickingForStepIndex = targetStepIndex;
    const r = await sendBg({
      accion: "PICK_ELEMENT_FOR_BUILDER",
      targetStepIndex,
      preferTable: tipo === "extraer_tabla",
    });
    if (!r || !r.ok) {
      return toast("❌ " + ((r && r.error) || "Abrí una pestaña web para elegir un elemento."), "err");
    }
    toast("🎯 Hacé clic sobre el elemento en la página web (ESC para cancelar).", "info");
  }

  async function ejecutarTodoEnBuilder() {
    if (!state.builderSteps.length) return toast("Agregá al menos un paso para probar.", "warn");
    state.stepStatuses = {};
    state.lastErrorStepIdx = null;
    state.debugExtracted = {};
    renderBuilderSteps();
    renderDebugBoxes();

    const tempMacro = {
      id: state.editingMacroId || "preview_flow",
      nombre: document.getElementById("bld_nombre").value.trim() || "Prueba de flujo",
      pasos: state.builderSteps,
    };
    const r = await sendBg({ accion: "EJECUTAR_MACRO_DOM", macro: tempMacro });
    if (!r || !r.ok) return toast("❌ " + ((r && r.error) || "Error ejecutando prueba"), "err");
    if (Array.isArray(r.resultadosPasos)) {
      r.resultadosPasos.forEach((rp) => {
        state.stepStatuses[rp.stepIndex] = { estado: rp.estado, detalle: rp.detalle };
      });
    }
    if (r.datosExtraidos) state.debugExtracted = r.datosExtraidos;
    if (r.ultimoError) state.lastErrorStepIdx = r.ultimoError.stepIndex;
    renderBuilderSteps();
    renderDebugBoxes();
    toast(r.ultimoError ? "⚠️ Revisá el paso marcado en rojo." : `✅ Prueba exitosa (${r.ejecutados}/${r.total} pasos).`, r.ultimoError ? "warn" : "ok");
  }

  async function ejecutarPasoDebug(idx) {
    const p = state.builderSteps[idx];
    if (!p) return;
    state.stepStatuses[idx] = { estado: "running", detalle: "Ejecutando paso..." };
    renderBuilderSteps();
    const r = await sendBg({
      accion: "EJECUTAR_PASO_INDIVIDUAL",
      paso: p,
      stepIndex: idx,
      datosIniciales: state.debugExtracted,
      macro: { id: state.editingMacroId || "debug_flow", nombre: document.getElementById("bld_nombre").value.trim() || "Depuración" },
    });
    if (!r || !r.ok) {
      state.stepStatuses[idx] = { estado: "error", detalle: (r && r.error) || "Error al ejecutar paso" };
      state.lastErrorStepIdx = idx;
    } else {
      const rp = Array.isArray(r.resultadosPasos) && r.resultadosPasos[0];
      state.stepStatuses[idx] = rp ? { estado: rp.estado, detalle: rp.detalle } : { estado: "ok", detalle: "Ejecutado" };
      if (r.datosExtraidos) state.debugExtracted = { ...state.debugExtracted, ...r.datosExtraidos };
      if (r.ultimoError) state.lastErrorStepIdx = idx;
      else if (state.lastErrorStepIdx === idx) state.lastErrorStepIdx = null;
      state.debugCursor = (idx + 1) % state.builderSteps.length;
    }
    renderBuilderSteps();
    renderDebugBoxes();
  }

  async function guardarFlujoDesdeBuilder() {
    const nombre = document.getElementById("bld_nombre").value.trim();
    if (!nombre) return toast("⚠️ Escribí un nombre para el flujo.", "warn");
    if (!state.builderSteps.length) return toast("⚠️ Agregá al menos un paso.", "warn");
    const macro = {
      id: state.editingMacroId || undefined,
      nombre,
      sitio: document.getElementById("bld_sitio").value.trim(),
      ambito: document.getElementById("bld_ambito").value,
      pasos: state.builderSteps,
    };
    const r = await sendBg({ accion: "GUARDAR_MACRO_DOM", macro });
    if (!r || !r.ok) return toast("❌ " + ((r && r.error) || "No se pudo guardar el flujo"), "err");
    toast(`💾 Flujo "${nombre}" guardado${r.syncCloud ? " y sincronizado" : ""}.`, "ok");
    cerrarBuilder();
  }

  /* ==================== TAB 3: RESPALDO Y PDF ==================== */
  async function cargarHistorial() {
    const r = await sendBg({ accion: "OBTENER_HISTORIAL" });
    state.historial = (r && Array.isArray(r.historial)) ? r.historial : [];
    renderHistorial();
  }

  function renderHistorial() {
    const box = document.getElementById("lista_historial");
    if (!box) return;
    const q = (document.getElementById("inp_buscar_historial")?.value || "").trim().toLowerCase();
    const filtered = state.historial.filter((h) => {
      if (!q) return true;
      const hay = `${h.archivo || ""} ${h.ruta || ""} ${h.fuente || ""} ${h.estado || ""}`.toLowerCase();
      return hay.includes(q);
    });
    if (!filtered.length) {
      box.innerHTML = '<div class="empty-state">Sin descargas registradas todavía.</div>';
      return;
    }
    box.innerHTML = filtered
      .map(
        (h) => `
      <div class="hist-item">
        <div class="hist-item-top">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(h.archivo || "Documento")}</span>
          <span class="pill ${h.estado === "OK" ? "pill-ok" : "pill-err"}">${esc(h.estado || "OK")}</span>
        </div>
        <div class="hist-item-meta">${esc(h.ruta || "")} · ${esc(h.fecha || "")}</div>
        ${h.downloadId ? `<div><button type="button" class="btn btn-xs" data-open-dl="${h.downloadId}">📂 Ver en carpeta</button></div>` : ""}
      </div>`
      )
      .join("");
    box.querySelectorAll("[data-open-dl]").forEach((btn) => {
      btn.addEventListener("click", () => sendBg({ accion: "ABRIR_CARPETA_DESCARGA", downloadId: Number(btn.getAttribute("data-open-dl")) }));
    });
  }

  function renderPdfBadges(cfg) {
    const box = document.getElementById("pdf_badges_config");
    if (!box) return;
    box.innerHTML = [
      cfg.pdfExtComprimir !== false ? '<span class="pill pill-ok">🗜️ Compresión activa</span>' : '<span class="pill">Sin compresión</span>',
      cfg.pdfExtOcr ? '<span class="pill pill-accent">🔍 OCR IA activo</span>' : '<span class="pill">OCR desactivado</span>',
    ].join("");
  }

  /* ==================== TAB 4: AJUSTES RÁPIDOS ==================== */
  function cargarAjustesRapidos() {
    if (typeof chrome === "undefined" || !chrome.storage || !chrome.storage.sync) return;
    chrome.storage.sync.get(DEFAULT_QUICK_CFG, (cfg) => {
      const setVal = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
      const setChk = (id, v) => { const e = document.getElementById(id); if (e) e.checked = Boolean(v); };
      setVal("cfg_modo_descarga", cfg.modoDescarga || "automatico_silencioso");
      setVal("cfg_fuente_prioritaria", cfg.fuentePrioritaria || "supabase");
      setChk("cfg_notif_windows", cfg.notifWindows !== false);
      setChk("cfg_pdf_comprimir", cfg.pdfExtComprimir !== false);
      setChk("cfg_pdf_ocr", Boolean(cfg.pdfExtOcr));
      setVal("sel_pdf_tipo_doc", cfg.pdfExtTipoDoc || "COMPROBANTE EXTERNO");
      renderPdfBadges(cfg);
    });
  }

  /* ==================== LISTENERS EN TIEMPO REAL ==================== */
  function registrarListenersRuntime() {
    if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.onMessage) return;
    chrome.runtime.onMessage.addListener((msg) => {
      if (!msg || typeof msg !== "object") return;
      if (msg.accion === "GRABACION_PASO_NUEVO") {
        state.pasosGrabados = Number(msg.totalPasos || 0);
        actualizarUIGrabacion();
      } else if (msg.accion === "ELEMENTO_CAPTURADO_BUILDER") {
        if (msg.cancelado) {
          toast("Selección cancelada.", "info");
          state.pickingForStepIndex = null;
          return;
        }
        const p = msg.payload || {};
        if (Number.isInteger(p.targetStepIndex) && state.builderSteps[p.targetStepIndex]) {
          const step = state.builderSteps[p.targetStepIndex];
          step.selector = p.selector || step.selector;
          step.label = p.label || step.label;
          step.metaSelector = p.metaSelector || step.metaSelector;
          if (state.lastErrorStepIdx === p.targetStepIndex) state.lastErrorStepIdx = null;
          delete state.stepStatuses[p.targetStepIndex];
          renderBuilderSteps();
          renderDebugBoxes();
          toast(`🎯 Paso #${p.targetStepIndex + 1} re-vinculado a "${p.label || p.selector}".`, "ok");
        } else {
          document.getElementById("step_selector").value = p.selector || "";
          document.getElementById("step_label").value = p.label || "";
          state.pendingMetaSelector = p.metaSelector || null;
          if (p.url && !document.getElementById("bld_sitio").value.trim()) {
            document.getElementById("bld_sitio").value = extraerHost(p.url);
          }
          toast(`🎯 Elemento capturado: ${p.label || p.selector}`, "ok");
        }
        state.pickingForStepIndex = null;
      } else if (msg.accion === "MACRO_PROGRESO_PASO") {
        if (state.builderOpen && Number.isInteger(msg.stepIndex)) {
          state.stepStatuses[msg.stepIndex] = { estado: msg.estado, detalle: msg.detalle || "" };
          if (msg.estado === "error") state.lastErrorStepIdx = msg.stepIndex;
          if (msg.datosExtraidos && typeof msg.datosExtraidos === "object") {
            state.debugExtracted = { ...state.debugExtracted, ...msg.datosExtraidos };
          }
          renderBuilderSteps();
          renderDebugBoxes();
        }
      }
    });

    if (chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === "local" && changes.ammerExpedienteActivo) {
          state.expediente = changes.ammerExpedienteActivo.newValue || null;
          renderExpediente();
        }
      });
    }

    if (chrome.tabs && chrome.tabs.onActivated) {
      chrome.tabs.onActivated.addListener(() => cargarMacros());
    }
    if (chrome.tabs && chrome.tabs.onUpdated) {
      chrome.tabs.onUpdated.addListener((_id, info) => {
        if (info.status === "complete") cargarMacros();
      });
    }
  }

  /* ==================== INIT ==================== */
  document.addEventListener("DOMContentLoaded", async () => {
    Cat.AmmerTheme.init();
    poblarCatalogoEnBuilder();
    actualizarFormularioSegunTipo();
    registrarListenersRuntime();

    // Header actions
    document.getElementById("btn_toggle_theme")?.addEventListener("click", () => Cat.AmmerTheme.toggle());
    const openOpts = () => {
      if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.openOptionsPage) {
        chrome.runtime.openOptionsPage();
      } else {
        window.open("options.html", "_blank");
      }
    };
    document.getElementById("btn_open_options_top")?.addEventListener("click", openOpts);
    document.getElementById("btn_abrir_opciones_full")?.addEventListener("click", openOpts);

    // Close open menus on outside click
    document.addEventListener("click", () => {
      document.querySelectorAll(".menu-popover.is-open").forEach((m) => m.classList.remove("is-open"));
    });

    // Tab switching
    document.querySelectorAll(".sp-tab").forEach((btn) => {
      btn.addEventListener("click", () => cambiarTab(btn.dataset.tab));
    });

    // Split view buttons
    const abrirSplit = async (url, label) => {
      const r = await sendBg({ accion: "ABRIR_URL_SPLIT_DESDE_POPUP", url });
      if (r && r.ok) toast(`🪟 ${label} abierto en Vista Dividida.`, "ok");
      else toast("❌ " + ((r && r.error) || "No se pudo abrir la URL"), "err");
    };
    document.getElementById("btn_split_renaper")?.addEventListener("click", () => abrirSplit("https://tramites.renaper.gob.ar/mi_ejemplar/", "RENAPER"));
    document.getElementById("btn_split_datuar")?.addEventListener("click", () => abrirSplit("https://datuar.com/", "Datuar"));
    document.getElementById("btn_split_drive")?.addEventListener("click", () => abrirSplit("https://drive.google.com/", "Google Drive"));
    document.getElementById("btn_split_custom_go")?.addEventListener("click", () => {
      let u = (document.getElementById("inp_split_custom_url")?.value || "").trim();
      if (!u) return toast("Escribí una URL para abrir.", "warn");
      if (!/^https?:\/\//i.test(u)) u = "https://" + u;
      abrirSplit(u, extraerHost(u) || "Portal");
    });

    // Folder buttons
    document.getElementById("btn_carpeta_inicio_accion")?.addEventListener("click", elegirOReactivarCarpeta);
    document.getElementById("btn_resp_elegir_carpeta")?.addEventListener("click", elegirOReactivarCarpeta);
    document.getElementById("btn_resp_abrir_descargas")?.addEventListener("click", () => sendBg({ accion: "ABRIR_CARPETA_DESCARGA" }));

    // Flujos controls
    document.getElementById("btn_grabar_flujo")?.addEventListener("click", toggleGrabacion);
    document.getElementById("btn_detener_rec_inline")?.addEventListener("click", toggleGrabacion);
    document.getElementById("btn_nuevo_flujo")?.addEventListener("click", () => {
      abrirBuilder({ nombre: "", sitio: state.activeTabHost || "", ambito: "local", pasos: [] });
    });
    document.querySelectorAll(".filter-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        state.filtroFlujos = pill.dataset.filter;
        document.querySelectorAll(".filter-pill").forEach((p) => p.classList.toggle("is-active", p === pill));
        renderListaFlujos();
      });
    });

    // Importar flujo JSON
    document.getElementById("btn_importar_flujo")?.addEventListener("click", () => document.getElementById("inp_importar_flujo").click());
    document.getElementById("inp_importar_flujo")?.addEventListener("change", async (ev) => {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        if (!parsed || !Array.isArray(parsed.pasos)) throw new Error("El archivo no contiene pasos válidos.");
        abrirBuilder({ nombre: parsed.nombre || f.name.replace(/\.json$/i, ""), sitio: parsed.sitio || "", ambito: "local", pasos: parsed.pasos });
        toast("⬆️ Flujo importado. Revisalo y guardalo.", "ok");
      } catch (e) {
        toast("❌ Archivo JSON inválido: " + e.message, "err");
      } finally {
        ev.target.value = "";
      }
    });

    // Desktop tools inside accordion
    document.getElementById("btn_trigger_power_automate")?.addEventListener("click", async () => {
      const r = await sendBg({ accion: "GENERAR_TRIGGER_POWER_AUTOMATE" });
      if (r && r.ok) toast("📤 Trigger JSON generado para Power Automate Desktop.", "ok");
      else toast("❌ " + ((r && r.error) || "No se pudo generar trigger"), "err");
    });
    document.getElementById("btn_generar_ahk")?.addEventListener("click", async () => {
      const r = await sendBg({ accion: "GENERAR_SCRIPT_AHK" });
      if (r && r.ok) toast("⬇️ Script AutoHotkey (.ahk) descargado.", "ok");
      else toast("❌ " + ((r && r.error) || "No se pudo generar script"), "err");
    });

    // Builder listeners
    document.getElementById("btn_builder_volver")?.addEventListener("click", cerrarBuilder);
    document.getElementById("btn_bld_usar_sitio")?.addEventListener("click", () => {
      if (state.activeTabHost) document.getElementById("bld_sitio").value = state.activeTabHost;
      else toast("No se detectó un dominio web en la pestaña activa.", "warn");
    });
    document.getElementById("step_tipo")?.addEventListener("change", actualizarFormularioSegunTipo);
    document.getElementById("step_ammer_select")?.addEventListener("change", (ev) => {
      if (ev.target.value !== "__custom__") {
        document.getElementById("step_ammer_custom").value = ev.target.value;
      } else {
        document.getElementById("step_ammer_custom").value = "";
        document.getElementById("step_ammer_custom").focus();
      }
    });
    document.getElementById("btn_step_pick_element")?.addEventListener("click", () => iniciarSelectorElemento(null));
    document.getElementById("btn_step_cancel_edit")?.addEventListener("click", resetEditorPaso);
    document.getElementById("btn_step_commit")?.addEventListener("click", () => {
      const paso = leerPasoDesdeEditor();
      if (!paso) return;
      if (state.editingStepIndex != null) {
        state.builderSteps[state.editingStepIndex] = paso;
        toast(`✅ Paso #${state.editingStepIndex + 1} actualizado.`, "ok");
      } else {
        state.builderSteps.push(paso);
        toast(`➕ Paso #${state.builderSteps.length} agregado.`, "ok");
      }
      resetEditorPaso();
      renderBuilderSteps();
    });
    document.getElementById("btn_bld_clear_steps")?.addEventListener("click", () => {
      state.builderSteps = [];
      state.stepStatuses = {};
      state.lastErrorStepIdx = null;
      resetEditorPaso();
      renderBuilderSteps();
      renderDebugBoxes();
    });
    document.getElementById("btn_bld_run_all")?.addEventListener("click", ejecutarTodoEnBuilder);
    document.getElementById("btn_bld_run_next")?.addEventListener("click", () => {
      if (!state.builderSteps.length) return toast("No hay pasos para depurar.", "warn");
      const idx = Math.min(state.debugCursor, state.builderSteps.length - 1);
      ejecutarPasoDebug(idx);
    });
    document.getElementById("btn_bld_reset_debug")?.addEventListener("click", () => {
      state.stepStatuses = {};
      state.debugCursor = 0;
      state.debugExtracted = {};
      state.lastErrorStepIdx = null;
      renderBuilderSteps();
      renderDebugBoxes();
      toast("🔄 Estados de prueba reiniciados.", "info");
    });
    document.getElementById("btn_bld_relink_error")?.addEventListener("click", () => {
      if (state.lastErrorStepIdx != null) iniciarSelectorElemento(state.lastErrorStepIdx);
    });
    document.getElementById("btn_bld_guardar")?.addEventListener("click", guardarFlujoDesdeBuilder);

    // PDF Upload -> Drive
    document.getElementById("btn_enviar_pdf_drive_sp")?.addEventListener("click", () => document.getElementById("inp_pdf_externo").click());
    document.getElementById("inp_pdf_externo")?.addEventListener("change", async (ev) => {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      toast(`📤 Subiendo "${f.name}" a Drive...`, "info");
      try {
        const buf = await f.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let bin = "";
        for (let i = 0; i < bytes.length; i += 0x8000) {
          bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        }
        const pdfBase64 = btoa(bin);
        const tipoDoc = document.getElementById("sel_pdf_tipo_doc")?.value || "COMPROBANTE EXTERNO";
        const r = await sendBg({
          accion: "PROCESAR_PDF_EXTERNO_DRIVE",
          pdfBase64,
          tipoDoc,
          nombreArchivo: f.name,
        });
        if (r && r.ok) toast(`✅ "${f.name}" subido al legajo Drive.`, "ok");
        else toast("❌ " + ((r && r.error) || "No se pudo subir el PDF"), "err");
      } catch (e) {
        toast("❌ Error leyendo archivo: " + e.message, "err");
      } finally {
        ev.target.value = "";
      }
    });

    // History search & clear
    document.getElementById("inp_buscar_historial")?.addEventListener("input", renderHistorial);
    document.getElementById("btn_limpiar_historial")?.addEventListener("click", async () => {
      await sendBg({ accion: "LIMPIAR_HISTORIAL" });
      state.historial = [];
      renderHistorial();
      toast("🧹 Historial limpiado.", "ok");
    });

    // Quick settings save
    document.getElementById("btn_guardar_ajustes_rapidos")?.addEventListener("click", () => {
      const payload = {
        modoDescarga: document.getElementById("cfg_modo_descarga").value,
        fuentePrioritaria: document.getElementById("cfg_fuente_prioritaria").value,
        notifWindows: document.getElementById("cfg_notif_windows").checked,
        pdfExtComprimir: document.getElementById("cfg_pdf_comprimir").checked,
        pdfExtOcr: document.getElementById("cfg_pdf_ocr").checked,
      };
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
        chrome.storage.sync.set(payload, () => {
          renderPdfBadges(payload);
          toast("✅ Preferencias guardadas.", "ok");
        });
      } else {
        renderPdfBadges(payload);
        toast("✅ Preferencias guardadas (vista previa).", "ok");
      }
    });

    // Role presets
    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-preset");
        const preset = Cat.PERFILES_OFICIALES[key];
        if (!preset) return;
        if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
          chrome.storage.sync.set(preset.config, () => {
            cargarAjustesRapidos();
            toast(`✅ Perfil "${preset.nombre}" aplicado.`, "ok");
          });
        } else {
          toast(`✅ Perfil "${preset.nombre}" aplicado.`, "ok");
        }
      });
    });

    // Initial data load
    const expResp = await sendBg({ accion: "OBTENER_EXPEDIENTE_ACTIVO" });
    if (expResp && expResp.ok) {
      state.expediente = expResp.expediente || null;
    }
    renderExpediente();

    const recResp = await sendBg({ accion: "OBTENER_ESTADO_GRABACION" });
    if (recResp && recResp.ok) {
      state.grabando = Boolean(recResp.grabando);
      actualizarUIGrabacion();
    }

    await Promise.all([cargarMacros(), refrescarEstadoCarpeta(), cargarHistorial()]);
    cargarAjustesRapidos();
  });
})();
