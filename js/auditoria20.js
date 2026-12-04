// ============================================================================
// MÓDULO FRONTEND: AUDITORÍA IA 2.0 — CONTROLADOR MULTI-MÓDULO DUAL-CONTROL
// Extraído de index.html en Etapa 5 (sin alterar MOTOR_FINANCIERO_EXACTO)
// ============================================================================
(function (global) {
  'use strict';

  global._auditoria20Estado = {
    tabActiva: 'recibo',
    dniSolicitante: '',
    nombreSolicitante: '',
    domicilioDni: '',
    recibo: null,
    dni: null,
    domicilio: null,
    cajajper: null,
    boletin: null,
    integral: null
  };

  function _estiloBadgeSemaforoAudit20(estado) {
    const up = String(estado || '').toUpperCase();
    if (up === 'APROBADO' || up === 'VERDE' || up === 'BAJO' || up === 'SIN_EXPEDIENTES') {
      return { bg: '#ecfdf5', fg: '#065f46', bd: '#a7f3d0', txt: 'OK' };
    }
    if (up === 'RECHAZADO' || up === 'ROJO' || up === 'ALTO') {
      return { bg: '#fff1f2', fg: '#9f1239', bd: '#fecdd3', txt: up === 'ROJO' ? 'ALERTA' : up };
    }
    if (up === 'NO_EVALUADO' || up === 'SIN_DATOS' || !up) {
      return { bg: '#f1f5f9', fg: '#64748b', bd: '#cbd5e1', txt: '—' };
    }
    return { bg: '#fffbeb', fg: '#92400e', bd: '#fde68a', txt: 'OBS' };
  }

  function actualizarBadgesTabsAuditoria20() {
    const st = global._auditoria20Estado || {};
    const mapBadges = [
      {
        id: 'tabBadgeAuditRecibo',
        estado: st.recibo
          ? (st.recibo.embargosJudiciales ? 'AMARILLO' : (Number(st.recibo.sueldoLiquido || 0) > 0 ? 'APROBADO' : 'RECHAZADO'))
          : null,
        label: st.recibo ? (st.recibo.embargosJudiciales ? 'EMB' : 'OK') : '—'
      },
      {
        id: 'tabBadgeAuditDni',
        estado: st.dni
          ? (st.dni.validacion_ejemplar_manual && st.dni.validacion_ejemplar_manual.valido === false
            ? 'RECHAZADO'
            : st.dni.dictamen_final)
          : null,
        label: st.dni
          ? (st.dni.validacion_ejemplar_manual && st.dni.validacion_ejemplar_manual.valido === false
            ? 'RECH'
            : (st.dni.es_valido ? 'OK' : (st.dni.validacion_ejemplar_manual && st.dni.validacion_ejemplar_manual.valido ? 'RENAPER' : 'OBS')))
          : '—'
      },
      {
        id: 'tabBadgeAuditDomicilio',
        estado: st.domicilio ? st.domicilio.dictamen_final : null,
        label: st.domicilio ? (st.domicilio.es_valido ? 'OK' : 'RECH') : '—'
      },
      {
        id: 'tabBadgeAuditCajaJper',
        estado: st.cajajper
          ? ((st.cajajper.resumen_riesgo && st.cajajper.resumen_riesgo.nivel_alerta) || 'BAJO')
          : null,
        label: st.cajajper
          ? (st.cajajper.cantidad_expedientes > 0 ? (st.cajajper.cantidad_expedientes + ' EXP') : '0 EXP')
          : '—'
      },
      {
        id: 'tabBadgeAuditBoletin',
        estado: st.boletin
          ? (Number(st.boletin.total_menciones || 0) === 0 ? 'APROBADO' : (st.boletin.tiene_alerta_critica ? 'RECHAZADO' : 'OBSERVADO'))
          : null,
        label: st.boletin ? (Number(st.boletin.total_menciones || 0) + ' MENC') : '—'
      },
      {
        id: 'tabBadgeAuditIntegral',
        estado: st.integral ? st.integral.dictamen_maestro : null,
        label: st.integral ? (st.integral.dictamen_maestro || '—').replace('APROBADO_CON_OBSERVACIONES', 'OBS') : '—'
      }
    ];

    mapBadges.forEach(item => {
      const el = document.getElementById(item.id);
      if (!el) return;
      const est = _estiloBadgeSemaforoAudit20(item.estado);
      el.textContent = item.label;
      el.style.background = est.bg;
      el.style.color = est.fg;
      el.style.border = '1px solid ' + est.bd;
    });

    const hdrBadge = document.getElementById('badgeResumenHeaderAuditoria20');
    if (hdrBadge) {
      const dm = st.integral ? st.integral.dictamen_maestro : 'SIN DATOS';
      const estHdr = _estiloBadgeSemaforoAudit20(st.integral ? st.integral.dictamen_maestro : 'NO_EVALUADO');
      hdrBadge.textContent = String(dm || 'SIN DATOS').replace(/_/g, ' ');
      hdrBadge.style.background = estHdr.bg;
      hdrBadge.style.color = estHdr.fg;
      hdrBadge.style.borderColor = estHdr.bd;
    }
  }

  function cambiarTabAuditoria20(tabKey) {
    const paneles = {
      recibo: 'audit20PanelRecibo',
      dni: 'audit20PanelDni',
      domicilio: 'audit20PanelDomicilio',
      cajajper: 'audit20PanelCajaJper',
      boletin: 'audit20PanelBoletin',
      integral: 'audit20PanelIntegral'
    };
    const key = paneles[tabKey] ? tabKey : 'recibo';
    global._auditoria20Estado.tabActiva = key;

    Object.keys(paneles).forEach(k => {
      const panel = document.getElementById(paneles[k]);
      if (panel) panel.style.display = (k === key) ? 'block' : 'none';
    });

    document.querySelectorAll('#audit20TabsNav .audit20-tab-btn').forEach(btn => {
      const activo = btn.getAttribute('data-audit-tab') === key;
      btn.classList.toggle('is-active', activo);
      btn.setAttribute('aria-selected', activo ? 'true' : 'false');
    });

    if (key === 'boletin' && typeof cargarEstadoBoletinOficialAuditoria === 'function') {
      cargarEstadoBoletinOficialAuditoria();
    }
    if (key === 'integral') {
      ejecutarAuditoriaIntegralAudit20(true);
    }
  }

  function _propagarContextoAsociadoAudit20(ctx = {}) {
    const st = global._auditoria20Estado;
    const dniClean = String(ctx.dni || '').replace(/\D/g, '').trim();
    const nombreClean = String(ctx.nombre || '').trim();
    const dirClean = String(ctx.domicilio || '').trim();

    if (dniClean.length >= 7) {
      st.dniSolicitante = dniClean;
      ['inputDniEsperadoAudit20', 'inputDomDniAudit20', 'inputCajaJperDniAudit20', 'inputBoletinDniConsulta'].forEach(id => {
        const el = document.getElementById(id);
        if (el && !el.value.trim()) el.value = dniClean;
      });
      if (typeof actualizarLinkDateasBoletin === 'function') actualizarLinkDateasBoletin();
    }
    if (nombreClean) {
      st.nombreSolicitante = nombreClean;
      const elNom = document.getElementById('inputDomNombreAudit20');
      if (elNom && !elNom.value.trim()) elNom.value = nombreClean;
    }
    if (dirClean) {
      st.domicilioDni = dirClean;
      const elDir = document.getElementById('inputDomDirDniAudit20');
      if (elDir && !elDir.value.trim()) elDir.value = dirClean;
    }
    if (ctx.tipoRecibo) {
      const selTipo = document.getElementById('selectCajaJperTipoReciboAudit20');
      const trUp = String(ctx.tipoRecibo).toUpperCase().trim();
      if (selTipo && !selTipo.value && (trUp === 'ACTIVO' || trUp === 'PASIVO')) {
        selTipo.value = trUp;
      }
    }
  }

  function registrarReciboEnAuditoria20(audit) {
    if (!audit || typeof audit !== 'object') return;
    const r = audit.resultado || audit;
    const d = r.datosPersonales || {};
    const rec = r.detalleCompletoRecibo || {};
    const res = r.resumen || {};
    const dniExt = String(r.dni || rec.dni || d.dni || '').replace(/\D/g, '').trim();
    const titularExt = String(r.titular || rec.titular || d.nombre || '').trim();
    const tipoRec = String(r.tipoRecibo || rec.tipoRecibo || r.regimen || '').toUpperCase().trim();
    const liquido = Number(r.sueldoLiquido ?? rec.sueldoLiquido ?? res.sueldoLiquido ?? 0);
    const embargos = Boolean(r.embargosJudiciales ?? rec.embargosJudiciales);

    global._auditoria20Estado.recibo = {
      titular: titularExt,
      dni: dniExt,
      tipoRecibo: tipoRec || 'ACTIVO',
      sueldoLiquido: liquido,
      embargosJudiciales: embargos
    };

    _propagarContextoAsociadoAudit20({
      dni: dniExt,
      nombre: titularExt,
      tipoRecibo: tipoRec
    });
    actualizarBadgesTabsAuditoria20();
    ejecutarAuditoriaIntegralAudit20(true);
  }

  function registrarBoletinEnAuditoria20(data) {
    if (!data || typeof data !== 'object') return;
    const lista = Array.isArray(data.resultados) ? data.resultados : [];
    global._auditoria20Estado.boletin = {
      total_menciones: lista.length,
      tiene_alerta_critica: Boolean(data.tiene_alerta_critica),
      menciones: lista
    };
    actualizarBadgesTabsAuditoria20();
    ejecutarAuditoriaIntegralAudit20(true);
  }

  global._auditoria20Files = global._auditoria20Files || {
    dni: null,
    dniDorso: null,
    ladosConfirmados: false,
    domicilio: null
  };

  function _esPdfAudit20(file) {
    if (!file) return false;
    const t = String(file.type || '').toLowerCase();
    const n = String(file.name || '').toLowerCase();
    return t.includes('pdf') || n.endsWith('.pdf');
  }

  function _renderFilePillAudit20(pillId, file, extraTag = '') {
    const el = document.getElementById(pillId);
    if (!el) return;
    if (!file) {
      el.innerHTML = '';
      el.style.display = 'none';
      return;
    }
    const kb = Math.max(1, Math.round((Number(file.size || 0)) / 1024));
    const isPdf = _esPdfAudit20(file);
    const ico = isPdf ? '📄' : '🖼️';
    el.style.display = 'block';
    el.innerHTML = '<span class="ai-file-pill" onclick="event.stopPropagation()">' +
      '<span>' + ico + ' <strong>' + sanitizeHTML(file.name || 'documento') + '</strong> (' + kb + ' KB' + (extraTag ? (' · ' + sanitizeHTML(extraTag)) : '') + ')</span>' +
    '</span>';
  }

  function _renderDorsoPillAudit20(file) {
    const el = document.getElementById('dniDorsoSeleccionadoPill');
    if (!el) return;
    if (!file) {
      el.innerHTML = '';
      el.style.display = 'none';
      return;
    }
    const kb = Math.max(1, Math.round((Number(file.size || 0)) / 1024));
    const confirmado = Boolean(global._auditoria20Files && global._auditoria20Files.ladosConfirmados);
    const prefijo = confirmado ? '🪪 Dorso:' : '🖼️ 2da foto:';
    el.style.display = 'inline-flex';
    el.innerHTML = '<span class="ai-file-pill" style="display:inline-flex;align-items:center;gap:6px;" onclick="event.stopPropagation()">' +
      '<span>' + prefijo + ' <strong>' + sanitizeHTML(file.name || 'dorso.jpg') + '</strong> (' + kb + ' KB)</span>' +
      '<button type="button" onclick="intercambiarFrenteDorsoAudit20()" title="Intercambiar Frente y Dorso" style="border:1px solid #cbd5e1;background:#ffffff;color:#1e3a8a;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;padding:1px 6px;">⇄ Invertir</button>' +
      '<button type="button" onclick="quitarArchivoDniDorsoAudit20()" title="Quitar 2da foto" style="border:none;background:transparent;color:#9f1239;font-weight:800;cursor:pointer;padding:0 2px;">✕</button>' +
    '</span>';
  }

  function _actualizarPreviewDniAudit20(preferSide = 'frente') {
    if (typeof window.renderPreviewDocumentoSplitIA !== 'function') return;
    const f1 = global._auditoria20Files && global._auditoria20Files.dni;
    const f2 = global._auditoria20Files && global._auditoria20Files.dniDorso;
    const confirmado = Boolean(global._auditoria20Files && global._auditoria20Files.ladosConfirmados);
    const items = [];
    if (f1 && f2) {
      items.push({ file: f1, nombre: f1.name || 'dni_frente.jpg', label: confirmado ? '🪪 Frente' : '🪪 Frente (Foto 1)' });
      items.push({ file: f2, nombre: f2.name || 'dni_dorso.jpg', label: confirmado ? '🪪 Dorso' : '🪪 Dorso (Foto 2)' });
    } else if (f1) {
      items.push({ file: f1, nombre: f1.name || 'dni.jpg', label: '' });
    } else if (f2) {
      items.push({ file: f2, nombre: f2.name || 'dni_lado2.jpg', label: '📷 Foto cargada' });
    }
    const activeIdx = (items.length > 1 && preferSide === 'dorso') ? 1 : 0;
    window.renderPreviewDocumentoSplitIA('dniPreviewSplitBox', items.length ? items : null, activeIdx);
  }

  function _aplicarOrdenLadosDniAudit20(ladosInfo, orig1Ref, orig2Ref) {
    if (!ladosInfo || ladosInfo.modo !== 'frente_y_dorso') return false;
    const stF = global._auditoria20Files || {};
    const r1 = orig1Ref || stF.dni;
    const r2 = orig2Ref || stF.dniDorso;
    if (!r1 || !r2) return false;
    const swapped = Boolean(ladosInfo.swap_aplicado);
    stF.dni = swapped ? r2 : r1;
    stF.dniDorso = swapped ? r1 : r2;
    stF.ladosConfirmados = true;
    _renderFilePillAudit20('dniArchivoSeleccionadoPill', stF.dni, ladosInfo.orden_manual ? 'Frente (manual)' : 'Frente detectado');
    _renderDorsoPillAudit20(stF.dniDorso);
    const inp = document.getElementById('fileInputDniAudit20');
    if (inp && typeof DataTransfer === 'function' && stF.dni) {
      try {
        const dt = new DataTransfer();
        dt.items.add(stF.dni);
        inp.files = dt.files;
      } catch (_) {}
    }
    _actualizarPreviewDniAudit20('frente');
    return swapped;
  }

  async function intercambiarFrenteDorsoAudit20() {
    const stF = global._auditoria20Files || {};
    if (!stF.dni || !stF.dniDorso) {
      if (typeof showToast === 'function') showToast('Cargá ambas fotos para poder intercambiar Frente y Dorso.');
      return null;
    }
    global._dniClasifSeqAudit20 = (global._dniClasifSeqAudit20 || 0) + 1;
    _aplicarOrdenLadosDniAudit20({ modo: 'frente_y_dorso', swap_aplicado: true, orden_manual: true }, stF.dni, stF.dniDorso);
    return ejecutarValidacionDniAudit20(null, { forzarOrden: true });
  }

  async function _clasificarLadosRapidoAudit20() {
    const stF = global._auditoria20Files || {};
    if (!stF.dni || !stF.dniDorso || typeof _leerArchivoPayloadAudit20 !== 'function') return null;
    if (_esPdfAudit20(stF.dni) || _esPdfAudit20(stF.dniDorso)) return null;
    const f1Ref = stF.dni;
    const f2Ref = stF.dniDorso;
    const seq = (global._dniClasifSeqAudit20 = (global._dniClasifSeqAudit20 || 0) + 1);
    try {
      const [p1, p2] = await Promise.all([
        _leerArchivoPayloadAudit20(f1Ref),
        _leerArchivoPayloadAudit20(f2Ref),
      ]);
      if (seq !== global._dniClasifSeqAudit20) return null;
      const sigueMismoPar = (
        (global._auditoria20Files.dni === f1Ref && global._auditoria20Files.dniDorso === f2Ref) ||
        (global._auditoria20Files.dni === f2Ref && global._auditoria20Files.dniDorso === f1Ref)
      );
      if (!sigueMismoPar) return null;
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/dni/clasificar-lados`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imagen1Base64: p1.fileBase64,
          imagen1MimeType: p1.mimeType || 'image/jpeg',
          imagen2Base64: p2.fileBase64,
          imagen2MimeType: p2.mimeType || 'image/jpeg',
        }),
      }, 4500);
      if (!resp.ok) return null;
      const info = await resp.json().catch(() => null);
      if (!info || seq !== global._dniClasifSeqAudit20) return null;
      const sigueMismoParFin = (
        (global._auditoria20Files.dni === f1Ref && global._auditoria20Files.dniDorso === f2Ref) ||
        (global._auditoria20Files.dni === f2Ref && global._auditoria20Files.dniDorso === f1Ref)
      );
      if (sigueMismoParFin) {
        _aplicarOrdenLadosDniAudit20(info, f1Ref, f2Ref);
      }
      return info;
    } catch (_) {
      return null;
    }
  }

  function _mostrarAvisoEsperaSegundoLadoAudit20(conFrenteYaCargado) {
    const out = document.getElementById('resultadoDniAudit20');
    if (!out) return;
    out.style.display = 'block';
    out.innerHTML =
      '<div style="padding:0.9rem 1rem;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;font-size:0.79rem;line-height:1.45;">' +
        '<strong>📷 ' + (conFrenteYaCargado ? '1ª imagen del DNI cargada' : '2ª imagen del DNI cargada') + ' · Esperando el otro lado para análisis conjunto</strong><br/>' +
        (conFrenteYaCargado
          ? 'Para dar un dictamen verídico y completo sin analizar las caras por separado, adjuntá ahora la otra foto (<strong>📷 + Adjuntar 2da foto</strong> o arrastrala aquí). El sistema detectará automáticamente cuál es Frente y cuál es Dorso.<br/><span style="opacity:0.85;">Si esta sola foto ya contiene ambas caras juntas, tocá <strong>🪪 Auditar DNI</strong>.</span>'
          : 'Ahora subí la otra cara del DNI en el recuadro superior para analizar Frente y Dorso en conjunto.') +
      '</div>';
  }

  function manejarDragOverAudit20(ev, dzId) {
    if (!ev) return;
    ev.preventDefault();
    ev.stopPropagation();
    const dz = (dzId ? document.getElementById(dzId) : null) || ev.currentTarget;
    if (dz && dz.classList) dz.classList.add('drag-active');
  }

  function manejarDragLeaveAudit20(ev, dzId) {
    if (!ev) return;
    ev.preventDefault();
    ev.stopPropagation();
    const dz = (dzId ? document.getElementById(dzId) : null) || ev.currentTarget;
    if (dz && dz.classList) dz.classList.remove('drag-active');
  }

  async function manejarDropAudit20(ev, tipo, dzId) {
    if (!ev) return;
    ev.preventDefault();
    ev.stopPropagation();
    const dz = (dzId ? document.getElementById(dzId) : null) || ev.currentTarget;
    if (dz && dz.classList) dz.classList.remove('drag-active');
    const files = ev.dataTransfer && ev.dataTransfer.files ? ev.dataTransfer.files : null;
    if (!files || files.length === 0) return;
    if (tipo === 'dni') {
      await manejarArchivoDniAudit20(files);
    } else if (tipo === 'domicilio') {
      await manejarArchivoDomAudit20(files[0]);
    }
  }

  function establecerArchivoDniDorsoAudit20(file) {
    if (!file) {
      global._auditoria20Files.dniDorso = null;
      global._auditoria20Files.ladosConfirmados = false;
      _renderDorsoPillAudit20(null);
      const inpD = document.getElementById('fileInputDniDorsoAudit20');
      if (inpD) inpD.value = '';
      if (global._auditoria20Files.dni) {
        _renderFilePillAudit20('dniArchivoSeleccionadoPill', global._auditoria20Files.dni, '');
      }
      _actualizarPreviewDniAudit20('frente');
      return null;
    }
    global._auditoria20Files.dniDorso = file;
    global._auditoria20Files.ladosConfirmados = false;
    _renderDorsoPillAudit20(file);
    _actualizarPreviewDniAudit20('frente');
    return file;
  }

  function quitarArchivoDniDorsoAudit20() {
    establecerArchivoDniDorsoAudit20(null);
  }

  async function manejarArchivoDniDorsoAudit20(file) {
    if (!file) return null;
    establecerArchivoDniDorsoAudit20(file);
    if (global._auditoria20Files && global._auditoria20Files.dni) {
      await _clasificarLadosRapidoAudit20();
      return ejecutarValidacionDniAudit20();
    }
    _mostrarAvisoEsperaSegundoLadoAudit20(false);
    if (typeof showToast === 'function') {
      showToast('📷 2ª foto cargada. Subí la otra cara del DNI para analizarlas en conjunto.');
    }
    return file;
  }

  function establecerArchivoDniAudit20(file, opts = {}) {
    if (!file) return null;
    global._auditoria20Files.dni = file;
    global._auditoria20Files.ladosConfirmados = false;
    if (opts.desdeFusion) {
      global._auditoria20Files.dniDorso = null;
      _renderDorsoPillAudit20(null);
    }
    _renderFilePillAudit20('dniArchivoSeleccionadoPill', file, opts.desdeFusion ? 'Frente + Dorso PDF A4' : '');
    _actualizarPreviewDniAudit20('frente');
    const inp = document.getElementById('fileInputDniAudit20');
    if (inp && typeof DataTransfer === 'function') {
      try {
        const dt = new DataTransfer();
        dt.items.add(file);
        inp.files = dt.files;
      } catch (_) {}
    }
    return file;
  }

  async function manejarArchivoDniAudit20(fileOrList) {
    if (!fileOrList) return null;
    const isList = typeof FileList !== 'undefined' && fileOrList instanceof FileList || Array.isArray(fileOrList);
    const lista = isList ? Array.from(fileOrList).filter(Boolean) : [fileOrList].filter(Boolean);
    if (lista.length === 0) return null;

    if (lista.length >= 2) {
      establecerArchivoDniAudit20(lista[0]);
      establecerArchivoDniDorsoAudit20(lista[1]);
      if (typeof showToast === 'function') {
        showToast('🪪 Ambas caras adjuntadas. Detectando Frente/Dorso y auditando en conjunto...');
      }
      await _clasificarLadosRapidoAudit20();
      return ejecutarValidacionDniAudit20();
    }

    const unico = lista[0];
    if (_esPdfAudit20(unico)) {
      global._auditoria20Files.dniDorso = null;
      _renderDorsoPillAudit20(null);
      establecerArchivoDniAudit20(unico);
      return ejecutarValidacionDniAudit20(unico);
    }

    const yaHabiaUnoSinAuditar = Boolean(
      global._auditoria20Files.dni &&
      !global._auditoria20Files.dniDorso &&
      !(global._auditoria20Estado && global._auditoria20Estado.dni) &&
      !_esPdfAudit20(global._auditoria20Files.dni) &&
      global._auditoria20Files.dni !== unico
    );
    if (yaHabiaUnoSinAuditar) {
      establecerArchivoDniDorsoAudit20(unico);
      if (typeof showToast === 'function') {
        showToast('🪪 2ª cara del DNI agregada. Auditando Frente y Dorso en conjunto...');
      }
      await _clasificarLadosRapidoAudit20();
      return ejecutarValidacionDniAudit20();
    }

    if (global._auditoria20Estado && global._auditoria20Estado.dni && global._auditoria20Files.dniDorso) {
      global._auditoria20Files.dniDorso = null;
      _renderDorsoPillAudit20(null);
    }
    if (global._auditoria20Estado) global._auditoria20Estado.dni = null;
    establecerArchivoDniAudit20(unico);

    if (global._auditoria20Files.dniDorso) {
      await _clasificarLadosRapidoAudit20();
      return ejecutarValidacionDniAudit20();
    }

    _mostrarAvisoEsperaSegundoLadoAudit20(true);
    if (typeof showToast === 'function') {
      showToast('📷 1ª imagen cargada. Adjuntá la 2ª foto para analizar ambos lados juntos o tocá Auditar DNI.');
    }
    return unico;
  }

  function establecerArchivoDomAudit20(file, opts = {}) {
    if (!file) return null;
    global._auditoria20Files.domicilio = file;
    _renderFilePillAudit20('domArchivoSeleccionadoPill', file, '');
    if (typeof window.renderPreviewDocumentoSplitIA === 'function') {
      window.renderPreviewDocumentoSplitIA('domPreviewSplitBox', file);
    }
    const inp = document.getElementById('fileInputDomAudit20');
    if (inp && typeof DataTransfer === 'function') {
      try {
        const dt = new DataTransfer();
        dt.items.add(file);
        inp.files = dt.files;
      } catch (_) {}
    }
    return file;
  }

  async function manejarArchivoDomAudit20(file) {
    if (!file) return null;
    establecerArchivoDomAudit20(file);
    return ejecutarValidacionDomicilioAudit20(file);
  }

  function limpiarEstadoAuditoria20() {
    global._auditoria20Files = { dni: null, dniDorso: null, ladosConfirmados: false, domicilio: null };
    _renderFilePillAudit20('dniArchivoSeleccionadoPill', null);
    _renderDorsoPillAudit20(null);
    _renderFilePillAudit20('domArchivoSeleccionadoPill', null);
    if (typeof window.renderPreviewDocumentoSplitIA === 'function') {
      window.renderPreviewDocumentoSplitIA('dniPreviewSplitBox', null);
      window.renderPreviewDocumentoSplitIA('domPreviewSplitBox', null);
    }
    global._auditoria20Estado = {
      tabActiva: global._auditoria20Estado ? global._auditoria20Estado.tabActiva : 'recibo',
      dniSolicitante: '',
      nombreSolicitante: '',
      domicilioDni: '',
      recibo: null,
      dni: null,
      domicilio: null,
      cajajper: null,
      boletin: null,
      integral: null
    };
    [
      'inputDniEsperadoAudit20', 'fileInputDniAudit20', 'fileInputDniDorsoAudit20',
      'inputDomNombreAudit20', 'inputDomDniAudit20', 'inputDomDirDniAudit20', 'fileInputDomAudit20',
      'inputCajaJperDniAudit20', 'inputCajaJperNucAudit20', 'selectCajaJperTipoReciboAudit20'
    ].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    ['audit20ManualEjemplarStatus', 'resultadoDniAudit20', 'resultadoDomicilioAudit20', 'resultadoCajaJperAudit20'].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.style.display = 'none'; el.innerHTML = ''; }
    });
    const elInt = document.getElementById('resultadoIntegralAudit20');
    if (elInt) {
      elInt.innerHTML = '<div style="padding:1.2rem;border-radius:12px;background:#f8fafc;border:1px dashed #cbd5e1;text-align:center;color:#64748b;font-size:0.82rem;">Evaluá la documentación en las pestañas anteriores para visualizar el dictamen consolidado.</div>';
    }
    actualizarBadgesTabsAuditoria20();
  }

  function abrirZoomCapturaDniAudit20(src, titulo) {
    if (!src) return;
    let ov = document.getElementById('modalZoomCapturaDniAudit20');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'modalZoomCapturaDniAudit20';
      ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,0.78);display:flex;align-items:center;justify-content:center;padding:1rem;backdrop-filter:blur(2px);';
      ov.addEventListener('click', function (ev) {
        if (ev.target === ov) ov.style.display = 'none';
      });
      document.body.appendChild(ov);
    }
    ov.innerHTML =
      '<div style="background:#ffffff;border-radius:14px;max-width:92vw;max-height:90vh;padding:0.85rem 1rem;box-shadow:0 24px 48px rgba(0,0,0,0.45);display:flex;flex-direction:column;gap:0.65rem;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;">' +
          '<strong style="font-size:0.88rem;color:#0f2744;">' + sanitizeHTML(titulo || 'Captura DNI') + '</strong>' +
          '<button type="button" onclick="document.getElementById(\'modalZoomCapturaDniAudit20\').style.display=\'none\'" style="border:1px solid #cbd5e1;background:#f8fafc;color:#0f172a;border-radius:8px;padding:3px 9px;font-weight:800;cursor:pointer;">✕</button>' +
        '</div>' +
        '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:0.75rem;display:flex;align-items:center;justify-content:center;overflow:auto;">' +
          '<img src="' + sanitizeHTML(src) + '" alt="' + sanitizeHTML(titulo || 'Captura DNI') + '" style="max-width:82vw;max-height:72vh;object-fit:contain;border-radius:6px;" />' +
        '</div>' +
      '</div>';
    ov.style.display = 'flex';
  }

  function alternarModoFotoDniAudit20(btn, modo) {
    if (!btn) return;
    const card = btn.closest('[data-audit20-foto-card]');
    if (!card) return;
    const img = card.querySelector('img[data-audit20-foto-img]');
    const zoomBtn = card.querySelector('button[data-audit20-zoom-btn]');
    const srcOrig = card.getAttribute('data-src-orig') || '';
    const srcEnh = card.getAttribute('data-src-enh') || '';
    const usarEnh = modo === 'mejorada' && Boolean(srcEnh);
    const nextSrc = usarEnh ? srcEnh : srcOrig;
    const nextTitle = usarEnh ? '🪪 Foto del Titular (DNI · ✨ Iluminación Mejorada)' : '🪪 Foto del Titular (DNI · Original)';
    if (img && nextSrc) {
      img.src = nextSrc;
      img.setAttribute('data-audit20-zoom-title', nextTitle);
    }
    if (zoomBtn) zoomBtn.setAttribute('data-audit20-zoom-title', nextTitle);
    card.querySelectorAll('button[data-audit20-foto-mode]').forEach((b) => {
      const m = b.getAttribute('data-audit20-foto-mode');
      const active = (usarEnh && m === 'mejorada') || (!usarEnh && m === 'original');
      b.style.background = active ? '#0f2744' : '#f1f5f9';
      b.style.color = active ? '#ffffff' : '#334155';
      b.style.borderColor = active ? '#0f2744' : '#cbd5e1';
    });
  }

  function alternarModoFirmaDniAudit20(btn, modo) {
    if (!btn) return;
    const card = btn.closest('[data-audit20-firma-card]');
    if (!card) return;
    const img = card.querySelector('img[data-audit20-firma-img]');
    const zoomBtn = card.querySelector('button[data-audit20-zoom-btn]');
    const srcOrig = card.getAttribute('data-src-orig') || '';
    const srcAisl = card.getAttribute('data-src-aislada') || '';
    const usarOrig = (modo === 'original' && Boolean(srcOrig)) || !srcAisl;
    const nextSrc = usarOrig ? srcOrig : srcAisl;
    const nextTitle = usarOrig ? '✒️ Firma del DNI (📷 Modo Original)' : '✒️ Firma del DNI (✒️ Modo Firma Aislada)';
    if (img && nextSrc) {
      img.src = nextSrc;
      img.setAttribute('data-audit20-zoom-title', nextTitle);
    }
    if (zoomBtn) {
      zoomBtn.setAttribute('data-audit20-zoom-title', nextTitle);
      if (nextSrc) zoomBtn.setAttribute('data-audit20-zoom-src', nextSrc);
    }
    card.querySelectorAll('button[data-audit20-firma-mode]').forEach((b) => {
      const m = b.getAttribute('data-audit20-firma-mode');
      const active = (usarOrig && m === 'original') || (!usarOrig && m === 'aislada');
      b.style.background = active ? '#0f2744' : '#f1f5f9';
      b.style.color = active ? '#ffffff' : '#334155';
      b.style.borderColor = active ? '#0f2744' : '#cbd5e1';
    });
  }

  function _renderCapturasRecortesDniAudit20(data) {
    if (!data) return '';
    const fotoB64 = data.recorte_foto_dni_b64 || '';
    const fotoEnhB64 = data.recorte_foto_dni_mejorada_b64 || '';
    const fotoMeta = (data.capturas_recortes && data.capturas_recortes.foto_meta) || {};
    const firmaB64 = data.recorte_firma_dni_b64 || '';
    const firmaOrigB64 = data.recorte_firma_dni_original_b64 || data.dni_frente_b64 || '';
    const condLuz = String(fotoMeta.condicion_luz || '').toLowerCase();

    const fotoCardHtml = (() => {
      const titulo = '🪪 Foto del Titular (DNI)';
      if (!fotoB64) {
        return '<div style="background:#f8fafc;border:1.5px dashed #cbd5e1;border-radius:12px;padding:0.85rem;text-align:center;">' +
          '<div style="font-size:0.76rem;font-weight:800;color:#334155;margin-bottom:0.25rem;">' + sanitizeHTML(titulo) + '</div>' +
          '<div style="font-size:0.72rem;color:#94a3b8;padding:0.85rem 0;">No se pudo aislar el retrato del frente</div>' +
        '</div>';
      }
      const srcOrig = String(fotoB64).startsWith('data:') ? fotoB64 : ('data:image/jpeg;base64,' + fotoB64);
      const srcEnh = fotoEnhB64 ? (String(fotoEnhB64).startsWith('data:') ? fotoEnhB64 : ('data:image/jpeg;base64,' + fotoEnhB64)) : '';
      const luzHint = condLuz === 'oscura'
        ? '<span style="font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;background:#fef3c7;color:#92400e;">🌑 Oscura</span>'
        : (condLuz === 'clara' ? '<span style="font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;background:#e0f2fe;color:#0369a1;">☀️ Alta luz</span>' : '');
      const toggleHtml = srcEnh
        ? ('<div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">' +
            '<button type="button" data-audit20-foto-mode="original" onclick="if(typeof window.alternarModoFotoDniAudit20===\'function\'){window.alternarModoFotoDniAudit20(this,\'original\');}" style="padding:2px 8px;border-radius:7px;border:1px solid #0f2744;background:#0f2744;color:#ffffff;font-size:10.5px;font-weight:700;cursor:pointer;">📷 Original</button>' +
            '<button type="button" data-audit20-foto-mode="mejorada" onclick="if(typeof window.alternarModoFotoDniAudit20===\'function\'){window.alternarModoFotoDniAudit20(this,\'mejorada\');}" style="padding:2px 8px;border-radius:7px;border:1px solid #cbd5e1;background:#f1f5f9;color:#334155;font-size:10.5px;font-weight:700;cursor:pointer;">✨ Mejorada</button>' +
            luzHint +
          '</div>')
        : '';

      return '<div data-audit20-foto-card="1" data-src-orig="' + sanitizeHTML(srcOrig) + '" data-src-enh="' + sanitizeHTML(srcEnh) + '" style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:0.7rem;display:flex;flex-direction:column;gap:0.45rem;box-shadow:0 2px 6px rgba(15,23,42,0.04);">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">' +
          '<span style="font-size:0.76rem;font-weight:800;color:#0f2744;">' + sanitizeHTML(titulo) + '</span>' +
          '<button type="button" data-audit20-zoom-btn="1" data-audit20-zoom-title="🪪 Foto del Titular (DNI · Original)" onclick="var img=this.closest(\'[data-audit20-foto-card]\').querySelector(\'img[data-audit20-foto-img]\');if(img&&typeof window.abrirZoomCapturaDniAudit20===\'function\'){window.abrirZoomCapturaDniAudit20(img.src,this.getAttribute(\'data-audit20-zoom-title\'));}" style="padding:2px 8px;border-radius:7px;border:1px solid #cbd5e1;background:#f8fafc;color:#0f2744;font-size:11px;font-weight:700;cursor:pointer;">🔍 Ampliar</button>' +
        '</div>' +
        toggleHtml +
        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:9px;padding:0.35rem;display:flex;align-items:center;justify-content:center;height:145px;">' +
          '<img data-audit20-foto-img="1" src="' + srcOrig + '" alt="' + sanitizeHTML(titulo) + '" data-audit20-zoom-title="🪪 Foto del Titular (DNI · Original)" onclick="if(typeof window.abrirZoomCapturaDniAudit20===\'function\'){window.abrirZoomCapturaDniAudit20(this.src,this.getAttribute(\'data-audit20-zoom-title\'));}" style="max-width:100%;max-height:100%;object-fit:contain;border-radius:6px;cursor:pointer;" />' +
        '</div>' +
      '</div>';
    })();

    const firmaCardHtml = (function () {
      const titulo = '✒️ Firma del DNI';
      if (!firmaB64 && !firmaOrigB64) {
        return '<div style="background:#f8fafc;border:1.5px dashed #cbd5e1;border-radius:12px;padding:0.85rem;text-align:center;">' +
          '<div style="font-size:0.76rem;font-weight:800;color:#334155;margin-bottom:0.25rem;">' + sanitizeHTML(titulo) + '</div>' +
          '<div style="font-size:0.72rem;color:#94a3b8;padding:0.85rem 0;">Firma no detectada automáticamente (puede estar oculta por reflejo o formato)</div>' +
        '</div>';
      }
      const srcAisl = firmaB64 ? (String(firmaB64).startsWith('data:') ? firmaB64 : ('data:image/png;base64,' + firmaB64)) : '';
      const srcOrig = firmaOrigB64 ? (String(firmaOrigB64).startsWith('data:') ? firmaOrigB64 : ('data:image/jpeg;base64,' + firmaOrigB64)) : '';
      const defAislada = Boolean(srcAisl);
      const srcInicial = defAislada ? srcAisl : srcOrig;
      const tituloInicial = defAislada ? '✒️ Firma del DNI (✒️ Modo Firma Aislada)' : '✒️ Firma del DNI (📷 Modo Original)';
      const btnOrigStyle = !defAislada
        ? 'padding:2px 8px;border-radius:7px;border:1px solid #0f2744;background:#0f2744;color:#ffffff;font-size:10.5px;font-weight:700;cursor:pointer;'
        : 'padding:2px 8px;border-radius:7px;border:1px solid #cbd5e1;background:#f1f5f9;color:#334155;font-size:10.5px;font-weight:700;cursor:pointer;';
      const btnAislStyle = defAislada
        ? 'padding:2px 8px;border-radius:7px;border:1px solid #0f2744;background:#0f2744;color:#ffffff;font-size:10.5px;font-weight:700;cursor:pointer;'
        : 'padding:2px 8px;border-radius:7px;border:1px solid #cbd5e1;background:#f1f5f9;color:#334155;font-size:10.5px;font-weight:700;cursor:pointer;';

      const toggleFirmaHtml = (srcOrig || srcAisl)
        ? ('<div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">' +
            (srcOrig ? ('<button type="button" data-audit20-firma-mode="original" onclick="if(typeof window.alternarModoFirmaDniAudit20===\'function\'){window.alternarModoFirmaDniAudit20(this,\'original\');}" style="' + btnOrigStyle + '">📷 Modo Original</button>') : '') +
            (srcAisl ? ('<button type="button" data-audit20-firma-mode="aislada" onclick="if(typeof window.alternarModoFirmaDniAudit20===\'function\'){window.alternarModoFirmaDniAudit20(this,\'aislada\');}" style="' + btnAislStyle + '">✒️ Modo Firma Aislada</button>') : '') +
          '</div>')
        : '';

      return '<div data-audit20-firma-card="1" data-src-orig="' + sanitizeHTML(srcOrig) + '" data-src-aislada="' + sanitizeHTML(srcAisl) + '" style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:0.7rem;display:flex;flex-direction:column;gap:0.45rem;box-shadow:0 2px 6px rgba(15,23,42,0.04);">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">' +
          '<span style="font-size:0.76rem;font-weight:800;color:#0f2744;">' + sanitizeHTML(titulo) + '</span>' +
          '<button type="button" data-audit20-zoom-btn="1" data-audit20-zoom-src="' + sanitizeHTML(srcInicial) + '" data-audit20-zoom-title="' + sanitizeHTML(tituloInicial) + '" onclick="var card=this.closest(\'[data-audit20-firma-card]\');var img=card&&card.querySelector(\'img[data-audit20-firma-img]\');var src=(img&&img.src)||this.getAttribute(\'data-audit20-zoom-src\');if(src&&typeof window.abrirZoomCapturaDniAudit20===\'function\'){window.abrirZoomCapturaDniAudit20(src,this.getAttribute(\'data-audit20-zoom-title\'));}" style="padding:2px 8px;border-radius:7px;border:1px solid #cbd5e1;background:#f8fafc;color:#0f2744;font-size:11px;font-weight:700;cursor:pointer;">🔍 Ampliar</button>' +
        '</div>' +
        toggleFirmaHtml +
        '<div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:9px;padding:0.35rem;display:flex;align-items:center;justify-content:center;height:145px;">' +
          '<img data-audit20-firma-img="1" src="' + srcInicial + '" alt="' + sanitizeHTML(titulo) + '" data-audit20-zoom-title="' + sanitizeHTML(tituloInicial) + '" onclick="if(typeof window.abrirZoomCapturaDniAudit20===\'function\'){window.abrirZoomCapturaDniAudit20(this.src,this.getAttribute(\'data-audit20-zoom-title\'));}" style="max-width:100%;max-height:100%;object-fit:contain;border-radius:6px;cursor:pointer;" />' +
        '</div>' +
      '</div>';
    })();

    return '<div style="margin-top:0.85rem;">' +
      '<div style="font-size:0.78rem;font-weight:800;color:#0f2744;margin-bottom:0.45rem;">🖼️ Capturas aisladas del DNI (Foto Original/Mejorada y Firma Original/Aislada · clic para ampliar)</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0.65rem;">' +
        fotoCardHtml +
        firmaCardHtml +
      '</div>' +
    '</div>';
  }

  async function consultarEjemplarRenaperAutoAudit20(dniData, opts = {}) {
    const data = dniData || (global._auditoria20Estado && global._auditoria20Estado.dni);
    if (!data) return null;
    const ext = data.datos_extraidos || {};
    const det = data.validacion_determinista || {};
    const dniClean = String(det.dni_extraido || ext.dni || '').replace(/\D/g, '').trim();
    const fechaNac = String(det.fecha_nacimiento_iso || ext.fecha_nacimiento || '').trim();
    const sexo = String(ext.sexo || '').trim();
    const ejemplarDni = String(ext.ejemplar || det.ejemplar || '').trim().toUpperCase() || null;
    const fechaEmisionDni = String(det.fecha_emision_iso || ext.fecha_emision || '').trim() || null;

    if (!dniClean) return null;

    const ren = data.renaper || {};
    if (ren.disponible && (ren.estado === 'VALIDADO' || ren.estado === 'OBSERVADO')) {
      const respOf = ren.respuesta || {};
      const regOf = {
        valido: ren.estado === 'VALIDADO',
        estado: ren.estado === 'VALIDADO' ? 'VALIDO' : 'INVALIDO',
        ejemplar_dni: ejemplarDni,
        fecha_emision_dni: fechaEmisionDni,
        ejemplar_renaper: respOf.ejemplar || ejemplarDni,
        fecha_emision_renaper: respOf.fecha_emision || fechaEmisionDni,
        observaciones: 'Consulta automática vía RENAPER API.',
        analista_nombre: 'RENAPER API'
      };
      data.validacion_ejemplar_manual = regOf;
      actualizarEstadoEjemplarManualAudit20(regOf);
      ejecutarAuditoriaIntegralAudit20(true);
      return regOf;
    }

    const el = document.getElementById('audit20ManualEjemplarStatus');
    if (el) {
      el.style.display = 'block';
      el.innerHTML = '<div style="padding:0.65rem 0.85rem;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;font-size:0.75rem;font-weight:600;">⏳ Consultando automáticamente ejemplar vigente en RENAPER...</div>';
    }

    try {
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/renaper/validar-ejemplar-auto`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dni: dniClean,
          fecha_nacimiento: fechaNac,
          sexo: sexo,
          ejemplar_dni: ejemplarDni,
          fecha_emision_dni: fechaEmisionDni
        })
      }, 28000);
      const res = await resp.json().catch(() => ({}));
      if (res && res.ok && res.validacion_ejemplar_manual) {
        data.validacion_ejemplar_manual = res.validacion_ejemplar_manual;
        actualizarEstadoEjemplarManualAudit20(res.validacion_ejemplar_manual);
        ejecutarAuditoriaIntegralAudit20(true);
        return res.validacion_ejemplar_manual;
      }

      const motivo = (res && res.motivo) || 'RENAPER Mi Ejemplar requiere verificación en navegador visible.';
      const tieneExt = Boolean(
        document.documentElement &&
        document.documentElement.dataset &&
        document.documentElement.dataset.ammerSplitExt
      );
      if (el) {
        el.style.display = 'block';
        el.innerHTML =
          '<div style="padding:0.68rem 0.88rem;border-radius:10px;background:#f0f9ff;border:1px solid #bae6fd;color:#0c4a6e;font-size:0.75rem;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.5rem;">' +
            '<div><strong>🪪 Consulta RENAPER:</strong> ' + sanitizeHTML(motivo) + '</div>' +
            '<button type="button" onclick="abrirValidacionRenaperAudit20()" style="padding:4px 10px;border-radius:8px;border:1px solid #0284c7;background:#0284c7;color:#ffffff;font-size:0.73rem;font-weight:800;cursor:pointer;flex-shrink:0;">🪪 Abrir Split View RENAPER</button>' +
          '</div>';
      }

      if (opts.autoAbrirSplit && tieneExt && fechaNac && sexo) {
        const autoKey = dniClean + '|' + (ejemplarDni || '');
        if (global._ultimoAutoSplitRenaperKey !== autoKey) {
          global._ultimoAutoSplitRenaperKey = autoKey;
          abrirValidacionRenaperAudit20();
        }
      }
      return null;
    } catch (_err) {
      if (el) {
        el.style.display = 'block';
        el.innerHTML =
          '<div style="padding:0.68rem 0.88rem;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;color:#334155;font-size:0.75rem;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.5rem;">' +
            '<div><strong>🪪 RENAPER:</strong> No se pudo completar la consulta automática de fondo. Podés validarlo con Split View.</div>' +
            '<button type="button" onclick="abrirValidacionRenaperAudit20()" style="padding:4px 10px;border-radius:8px;border:1px solid #0284c7;background:#ffffff;color:#0369a1;font-size:0.73rem;font-weight:800;cursor:pointer;flex-shrink:0;">🪪 Validar Ejemplar (RENAPER)</button>' +
          '</div>';
      }
      return null;
    }
  }

  function _renderBloqueForenseAudit20(forense) {
    if (!forense) return '';
    const esAdmin = (typeof global.esAdminAuditoria === 'function') ? global.esAdminAuditoria() : false;
    const alertas = Array.isArray(forense.alertas) ? forense.alertas : [];
    if (!esAdmin) {
      if (alertas.length === 0) return '';
      return '<div style="margin-top:0.65rem;padding:0.55rem 0.75rem;border-radius:9px;background:#f8fafc;border:1px solid #cbd5e1;color:#334155;font-size:0.74rem;">ℹ️ Revisión de archivo: ' + alertas.length + ' observación(es) de formato (informativo).</div>';
    }
    const badgeCount = alertas.length > 0 ? (' · ' + alertas.length + ' obs.') : ' · Sin observaciones';
    return '<details class="ui-accordion" style="margin-top:0.75rem;">' +
      '<summary>🔍 Revisión técnica de archivo (Metadatos forenses' + badgeCount + ')</summary>' +
      '<div class="ui-accordion-body" style="color:#334155;font-size:0.75rem;">' +
        '<div style="font-weight:600;color:#475569;margin-bottom:0.35rem;">Comentario informativo (a criterio del asesor)</div>' +
        (alertas.length > 0
          ? ('<ul style="margin:0.35rem 0 0 1.1rem;padding:0;color:#334155;">' + alertas.map(a => '<li>' + sanitizeHTML(a) + '</li>').join('') + '</ul>' +
             '<div style="margin-top:0.35rem;font-size:11px;color:#64748b;">ℹ️ Las observaciones sobre el archivo tienen carácter meramente informativo; queda a criterio del asesor tomarlas como alerta o no.</div>')
          : '<div style="margin-top:3px;color:#475569;">Sin observaciones técnicas relevantes en el archivo.</div>') +
      '</div>' +
    '</details>';
  }

  async function _leerArchivoPayloadAudit20(file) {
    const b64 = await archivoABase64Puro(file);
    const name = String(file.name || 'documento.pdf');
    const mime = file.type || (name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
    return { fileBase64: b64, mimeType: mime, fileName: name };
  }

  async function inspeccionarSoloForenseAudit20(origen) {
    const inputId = origen === 'domicilio' ? 'fileInputDomAudit20' : 'fileInputDniAudit20';
    const outId = origen === 'domicilio' ? 'resultadoDomicilioAudit20' : 'resultadoDniAudit20';
    const key = origen === 'domicilio' ? 'domicilio' : 'dni';
    const inp = document.getElementById(inputId);
    const file = (global._auditoria20Files && global._auditoria20Files[key]) || (inp && inp.files && inp.files[0]);
    if (!file) {
      showToast('Seleccioná o arrastrá primero un archivo PDF o imagen.');
      return;
    }
    const out = document.getElementById(outId);
    if (out) {
      out.style.display = 'block';
      out.innerHTML = '<div style="padding:0.75rem;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;font-size:0.78rem;">🔍 Verificando propiedades del archivo...</div>';
    }
    try {
      const payload = await _leerArchivoPayloadAudit20(file);
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/forense-archivo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }, 25000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.detail || ('HTTP ' + resp.status));
      if (out) out.innerHTML = _renderBloqueForenseAudit20(data);
    } catch (err) {
      if (out) out.innerHTML = '<div style="padding:0.75rem;border-radius:10px;background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;font-size:0.78rem;">⚠️ Error verificando metadatos: ' + sanitizeHTML(err.message || String(err)) + '</div>';
    }
  }

  function _buscarExpedienteContextoRenaperAudit20(dniClean) {
    if (typeof global.getStoredSolicitudes !== 'function') return null;
    try {
      const all = global.getStoredSolicitudes() || [];
      if (global.idExpedienteAuditadoActivo) {
        const byId = all.find(x => String(x.id) === String(global.idExpedienteAuditadoActivo));
        if (byId) return byId;
      }
      if (dniClean && dniClean.length >= 7) {
        const byDni = all.find(x => {
          const d = String((x.solicitante && x.solicitante.dni) || x.DNI_Asociado || x.dni || '').replace(/\D/g, '');
          return d === dniClean;
        });
        if (byDni) return byDni;
      }
    } catch (_) {}
    return null;
  }

  function abrirValidacionRenaperAudit20() {
    if (typeof global.abrirAsistenteRenaperMiEjemplar !== 'function') {
      if (typeof showToast === 'function') {
        showToast('⚠️ El asistente RENAPER no está disponible en este momento.');
      }
      return;
    }

    const st = global._auditoria20Estado || {};
    const dniData = st.dni || {};
    const ext = dniData.datos_extraidos || {};
    const det = dniData.validacion_determinista || {};

    let dniClean = String(det.dni_extraido || ext.dni || '').replace(/\D/g, '').trim();
    if (!dniClean) {
      const cands = [
        (document.getElementById('inputDniEsperadoAudit20') || {}).value,
        st.dniSolicitante,
        (document.getElementById('inputDomDniAudit20') || {}).value,
        (document.getElementById('inputCajaJperDniAudit20') || {}).value,
        (document.getElementById('inputBoletinDniConsulta') || {}).value,
        st.recibo && st.recibo.dni
      ];
      for (const c of cands) {
        const digits = String(c || '').replace(/\D/g, '').trim();
        if (digits.length === 11) { dniClean = digits.slice(2, 10); break; }
        if (digits.length >= 7) { dniClean = digits; break; }
      }
    }

    const expMatch = _buscarExpedienteContextoRenaperAudit20(dniClean);
    const solExp = (expMatch && expMatch.solicitante) || {};
    const nombreExt = [ext.apellido, ext.nombres].filter(Boolean).join(', ');
    const nombre = nombreExt || st.nombreSolicitante || (st.recibo && st.recibo.titular) || solExp.nombre || (expMatch && expMatch.Apellido_Nombre) || 'Asociado';

    if (!dniClean || dniClean.length < 7) {
      const inp = document.getElementById('inputDniEsperadoAudit20');
      if (inp) inp.focus();
      if (typeof showToast === 'function') {
        showToast('Tip: ingresá el DNI en "DNI esperado del asociado" o auditá el DNI para autocompletar en RENAPER.');
      }
    }

    global.abrirAsistenteRenaperMiEjemplar({
      nombre,
      dni: dniClean || '',
      sexo: ext.sexo || solExp.sexo || (expMatch && expMatch.sexo) || '',
      fecha_nacimiento: det.fecha_nacimiento_iso || ext.fecha_nacimiento || solExp.fechaNacimiento || solExp.fecha_nacimiento || '',
      ejemplar: ext.ejemplar || det.ejemplar || solExp.ejemplar || '',
      fecha_emision: det.fecha_emision_iso || ext.fecha_emision || solExp.fechaEmision || solExp.fecha_emision || '',
      nro_tramite: ext.nro_tramite || '',
      validacion_ejemplar_manual: dniData.validacion_ejemplar_manual || null,
      origen: 'auditoria20'
    });
  }

  function abrirConsultaDatuarAudit20() {
    const st = global._auditoria20Estado || {};
    const dniData = st.dni || {};
    const ext = dniData.datos_extraidos || {};
    const det = dniData.validacion_determinista || {};

    let sugerido = String(det.dni_extraido || ext.dni || ext.cuil || '').trim();
    if (!sugerido) {
      const cands = [
        (document.getElementById('inputDniEsperadoAudit20') || {}).value,
        st.dniSolicitante,
        (document.getElementById('inputDomDniAudit20') || {}).value,
        (document.getElementById('inputCajaJperDniAudit20') || {}).value,
        (document.getElementById('inputBoletinDniConsulta') || {}).value,
        st.recibo && st.recibo.cuil,
        st.recibo && st.recibo.dni,
        st.nombreSolicitante,
        st.recibo && st.recibo.titular
      ];
      for (const c of cands) {
        const val = String(c || '').trim();
        if (val) { sugerido = val; break; }
      }
    }

    const ingresado = typeof global.prompt === 'function'
      ? global.prompt('Ingresá el dato a buscar en Datuar (DNI, CUIL o Apellido y Nombre):', sugerido)
      : sugerido;
    if (ingresado === null) return;
    const consulta = String(ingresado || '').trim();
    if (!consulta) {
      if (typeof showToast === 'function') showToast('Ingresá un DNI, CUIL o Apellido y Nombre para buscar en Datuar.');
      return;
    }

    const soloDigitos = consulta.replace(/\D/g, '');
    const nombre = [ext.apellido, ext.nombres].filter(Boolean).join(', ')
      || st.nombreSolicitante
      || (st.recibo && st.recibo.titular)
      || consulta;

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(consulta).catch(() => {});
    }

    const tieneExt = Boolean(
      document.documentElement &&
      document.documentElement.dataset &&
      document.documentElement.dataset.ammerSplitExt
    );

    if (tieneExt) {
      const reqId = 'datuar_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      let resuelto = false;
      const openDatuarFallback = () => {
        const w = Math.min(720, Math.round((screen.availWidth || 1280) * 0.52));
        const h = Math.max(640, Math.round((screen.availHeight || 860) * 0.9));
        const left = Math.max(0, (screen.availWidth || 1280) - w);
        global.open('https://datuar.com/', 'ammerDatuarWin', `width=${w},height=${h},left=${left},top=30,resizable=yes,scrollbars=yes`);
      };
      const timer = setTimeout(() => {
        if (resuelto) return;
        resuelto = true;
        global.removeEventListener('message', onAck);
        try {
          if (document.documentElement && document.documentElement.dataset) {
            delete document.documentElement.dataset.ammerSplitExt;
          }
        } catch (_e) {}
        openDatuarFallback();
        if (typeof showToast === 'function') {
          showToast('🔎 Extensión recargada: Datuar abierto en ventana auxiliar (tocá F5 para reactivar Split View).');
        }
      }, 650);
      function onAck(ev) {
        if (ev.source !== global || !ev.data || ev.data.type !== 'AMMER_RENAPER_OPENED') return;
        if (ev.data.requestId !== reqId) return;
        resuelto = true;
        clearTimeout(timer);
        global.removeEventListener('message', onAck);
        if (!ev.data.ok) {
          if (ev.data.invalidated) {
            try {
              if (document.documentElement && document.documentElement.dataset) {
                delete document.documentElement.dataset.ammerSplitExt;
              }
            } catch (_e) {}
          }
          openDatuarFallback();
        }
      }
      global.addEventListener('message', onAck);
      global.postMessage(
        {
          type: 'AMMER_OPEN_DATUAR_SPLIT',
          url: 'https://datuar.com/',
          payload: { query: consulta, dni: soloDigitos, nombre, origen: 'auditoria20' },
          requestId: reqId
        },
        global.location.origin
      );
      if (typeof showToast === 'function') {
        showToast('🔎 Datuar abierto en Split View con "' + consulta + '" (copiado y autocompletado).');
      }
    } else {
      const w = Math.min(720, Math.round((screen.availWidth || 1280) * 0.52));
      const h = Math.max(640, Math.round((screen.availHeight || 860) * 0.9));
      const left = Math.max(0, (screen.availWidth || 1280) - w);
      global.open('https://datuar.com/', 'ammerDatuarWin', `width=${w},height=${h},left=${left},top=30,resizable=yes,scrollbars=yes`);
      if (typeof showToast === 'function') {
        showToast('🔎 "' + consulta + '" copiado al portapapeles. Pegalo en Datuar para buscar.');
      }
    }
  }

  async function ejecutarValidacionDniAudit20(fileOverride, opts = {}) {
    const inpFile = document.getElementById('fileInputDniAudit20');
    const file = fileOverride || (global._auditoria20Files && global._auditoria20Files.dni) || (inpFile && inpFile.files && inpFile.files[0]);
    if (!file) {
      showToast('Seleccioná, arrastrá o unificá frente/dorso del DNI para validar.');
      return;
    }
    if (fileOverride && (!global._auditoria20Files || global._auditoria20Files.dni !== fileOverride)) {
      establecerArchivoDniAudit20(fileOverride);
    }
    const out = document.getElementById('resultadoDniAudit20');
    const btn = document.getElementById('btnValidarDniAudit20');
    const dniEsp = String((document.getElementById('inputDniEsperadoAudit20') || {}).value || '').replace(/\D/g, '').trim();
    const reqSeq = (global._dniAuditReqSeqAudit20 = (global._dniAuditReqSeqAudit20 || 0) + 1);
    const prevDni = global._auditoria20Estado && global._auditoria20Estado.dni;
    const prevDniOk = Boolean(prevDni && prevDni.datos_extraidos);
    const rawPrevOutHtml = (prevDniOk && out && out.innerHTML) ? out.innerHTML : '';
    const prevOutHtml = rawPrevOutHtml.replace(/<div id="dniReauditBannerAudit20"[\s\S]*?<\/div>\s*/i, '');

    const tieneDosLados = Boolean(global._auditoria20Files && global._auditoria20Files.dniDorso && !_esPdfAudit20(file));
    if (btn) { btn.disabled = true; btn.textContent = tieneDosLados ? '⏳ Analizando Frente + Dorso...' : '⏳ Analizando DNI...'; }
    if (out) {
      out.style.display = 'block';
      const txtCargando = prevOutHtml
        ? 'Actualizando análisis del DNI (conservando dictamen previo)...'
        : (tieneDosLados
          ? 'Identificando Frente/Dorso y analizando ambas caras del DNI en conjunto...'
          : 'Analizando documento de identidad...');
      const loadingBanner = '<div id="dniReauditBannerAudit20" style="padding:0.75rem 0.9rem;margin-bottom:0.65rem;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;font-size:0.78rem;font-weight:600;">⏳ ' + txtCargando + '</div>';
      out.innerHTML = prevOutHtml ? (loadingBanner + prevOutHtml) : loadingBanner;
    }

    try {
      const prevManualEj = prevDni && prevDni.validacion_ejemplar_manual ? prevDni.validacion_ejemplar_manual : null;
      const prevDniNum = String((prevDni && prevDni.validacion_determinista && prevDni.validacion_determinista.dni_extraido) || (prevDni && prevDni.datos_extraidos && prevDni.datos_extraidos.dni) || '').replace(/\D/g, '');

      const basePayload = await _leerArchivoPayloadAudit20(file);
      const dorsoFile = global._auditoria20Files && global._auditoria20Files.dniDorso;
      const esFrentePdf = (basePayload.mimeType && String(basePayload.mimeType).toLowerCase().includes('pdf'));
      let dorsoPayload = {};
      if (dorsoFile && !esFrentePdf && dorsoFile !== file) {
        const dorRead = await _leerArchivoPayloadAudit20(dorsoFile);
        dorsoPayload = {
          dorsoBase64: dorRead.fileBase64,
          dorsoMimeType: dorRead.mimeType
        };
      }
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/validar-dni`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...basePayload,
          ...dorsoPayload,
          dniEsperado: dniEsp || null,
          consultarRenaper: true,
          forzarOrdenLados: Boolean(opts && opts.forzarOrden)
        })
      }, 90000);
      const data = await resp.json().catch(() => ({}));
      if (reqSeq !== global._dniAuditReqSeqAudit20) return;
      if (!resp.ok) throw new Error(data.detail || ('HTTP ' + resp.status));

      if (data.lados_detectados && !(opts && opts.forzarOrden)) {
        _aplicarOrdenLadosDniAudit20(data.lados_detectados, file, dorsoFile);
      }

      const nuevoDniNum = String((data.validacion_determinista && data.validacion_determinista.dni_extraido) || (data.datos_extraidos && data.datos_extraidos.dni) || '').replace(/\D/g, '');
      if (prevManualEj && !data.validacion_ejemplar_manual && (!prevDniNum || !nuevoDniNum || prevDniNum === nuevoDniNum)) {
        data.validacion_ejemplar_manual = prevManualEj;
      }

      // Conservar respaldo del frente del DNI en data.dni_frente_b64 para el fallback de "Modo Original" en Firma del DNI
      if (!data.dni_frente_b64) {
        const swapApl = Boolean(data.lados_detectados && data.lados_detectados.swap_aplicado);
        const frenteB64Respaldo = (swapApl && dorsoPayload.dorsoBase64)
          ? dorsoPayload.dorsoBase64
          : (!esFrentePdf ? basePayload.fileBase64 : '');
        if (frenteB64Respaldo) {
          data.dni_frente_b64 = frenteB64Respaldo;
        }
      }

      global._auditoria20Estado.dni = data;

      // Persistir validación de DNI + recortes duales (foto original/mejorada y firma original/aislada) online en Ficha 360 (Supabase)
      try {
        const dniGuardarFicha = nuevoDniNum || dniEsp;
        if (dniGuardarFicha && dniGuardarFicha.length >= 7 && typeof RENDER_API_URL === 'string' && RENDER_API_URL) {
          const sessAct = (typeof getSession === 'function') ? getSession() : null;
          const headersFicha = Object.assign(
            { 'Content-Type': 'application/json' },
            (typeof getAuthHeaders === 'function' ? getAuthHeaders() : {})
          );
          const resultadoOnline = Object.assign({}, data);
          // Evitar guardar el frente crudo completo si ya tenemos el recorte original de firma (mantiene liviano el JSONB en SQL)
          if (resultadoOnline.recorte_firma_dni_original_b64) {
            delete resultadoOnline.dni_frente_b64;
          }
          fetch(`${RENDER_API_URL}/api/fichas-asociados/${encodeURIComponent(dniGuardarFicha)}/validaciones`, {
            method: 'POST',
            headers: headersFicha,
            body: JSON.stringify({
              tipo_validacion: 'DNI',
              resultado: resultadoOnline,
              archivo_nombre: (file && file.name) || 'DNI_FRENTE.JPG',
              analista_usuario: (sessAct && (sessAct.usuario || sessAct.id)) || null,
              analista_nombre: (sessAct && sessAct.nombre) || null
            })
          }).catch(() => {});
        }
      } catch (_) {}
      const ext = data.datos_extraidos || {};
      const det = data.validacion_determinista || {};
      const mrz = det.mrz || {};
      const evIa = data.evaluacion_ia || {};
      const motivos = Array.isArray(data.motivos) ? data.motivos : [];

      _propagarContextoAsociadoAudit20({
        dni: ext.dni || det.dni_extraido,
        nombre: [ext.apellido, ext.nombres].filter(Boolean).join(' '),
        domicilio: ext.domicilio_dni
      });
      actualizarBadgesTabsAuditoria20();
      ejecutarAuditoriaIntegralAudit20(true);

      const ok = Boolean(data.es_valido);
      const hdrStyle = ok
        ? 'background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;'
        : 'background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;';

      const checksMrzHtml = mrz.mrz_presente
        ? Object.entries(mrz.checks || {}).map(([k, v]) =>
            '<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:9999px;font-size:11px;font-weight:700;' +
            (v ? 'background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;' : 'background:#fff1f2;color:#9f1239;border:1px solid #fecdd3;') + '">' +
            (v ? '✔' : '✖') + ' ' + sanitizeHTML(k) + '</span>'
          ).join(' ')
        : '<span style="font-size:0.74rem;color:#64748b;">No se detectó MRZ (en DNI V1 figura en el frente; en V2/V3 en el dorso — adjuntá frente y dorso para validar checksum ICAO 9303).</span>';

      const codUbicTxt = ext.tiene_qr
        ? ('Código QR' + (ext.ubicacion_codigo ? (' (' + ext.ubicacion_codigo + ')') : ''))
        : (ext.tiene_pdf417 ? ('Código PDF417' + (ext.ubicacion_codigo ? (' (' + ext.ubicacion_codigo + ')') : '')) : '');

      const renaperArgsAudit = JSON.stringify({
        nombre: [ext.apellido, ext.nombres].filter(Boolean).join(', ') || 'Asociado',
        dni: det.dni_extraido || ext.dni || '',
        sexo: ext.sexo || '',
        fecha_nacimiento: det.fecha_nacimiento_iso || ext.fecha_nacimiento || '',
        ejemplar: ext.ejemplar || det.ejemplar || '',
        fecha_emision: det.fecha_emision_iso || ext.fecha_emision || '',
        nro_tramite: ext.nro_tramite || '',
        validacion_ejemplar_manual: data.validacion_ejemplar_manual || null,
        origen: 'auditoria20'
      }).replace(/"/g, '&quot;');

      out.innerHTML =
        '<div style="padding:0.9rem 1rem;border-radius:12px;' + hdrStyle + '">' +
          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.5rem;">' +
            '<div style="font-size:0.9rem;font-weight:800;">' + (ok ? '✅' : '⛔') + ' Dictamen DNI: ' + sanitizeHTML(data.dictamen_final || 'REVISION_MANUAL') + (ext.formato_dni ? (' · <span style="font-size:0.75rem;opacity:0.9;">' + sanitizeHTML(ext.formato_dni) + '</span>') : '') + '</div>' +
            '<div style="display:flex;align-items:center;gap:0.4rem;flex-wrap:wrap;">' +
              (data.discrepancia_ia_vs_reglas ? '<span style="padding:2px 9px;border-radius:9999px;font-size:11px;font-weight:800;background:#7f1d1d;color:#ffffff;">⚠️ Revisión manual sugerida</span>' : '') +
              '<button type="button" onclick="if(typeof window.abrirAsistenteRenaperMiEjemplar===\'function\'){window.abrirAsistenteRenaperMiEjemplar(' + renaperArgsAudit + ');}" style="padding:4px 10px;border-radius:8px;border:1px solid #0284c7;background:#ffffff;color:#0369a1;font-size:0.74rem;font-weight:800;cursor:pointer;">🪪 Validar Ejemplar (RENAPER)</button>' +
            '</div>' +
          '</div>' +
          '<ul style="margin:0.45rem 0 0 1.15rem;padding:0;font-size:0.76rem;">' + motivos.map(m => '<li>' + sanitizeHTML(m) + '</li>').join('') + '</ul>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:0.6rem;margin-top:0.75rem;font-size:0.76rem;">' +
          '<div style="padding:0.65rem;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;"><div style="color:#64748b;font-size:11px;">Titular</div><div style="font-weight:800;color:#0f172a;">' + sanitizeHTML(([ext.apellido, ext.nombres].filter(Boolean).join(', ')) || 'No leído') + '</div></div>' +
          '<div style="padding:0.65rem;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;"><div style="color:#64748b;font-size:11px;">DNI / CUIL</div><div style="font-weight:800;font-family:monospace;color:#0f172a;">' + sanitizeHTML(det.dni_extraido || '—') + (ext.cuil ? (' · ' + sanitizeHTML(ext.cuil)) : '') + '</div></div>' +
          '<div style="padding:0.65rem;border-radius:10px;background:#f0f9ff;border:1px solid #bae6fd;"><div style="color:#0369a1;font-size:11px;font-weight:700;">Ejemplar / Fecha Emisión</div><div style="font-weight:800;color:#0f2744;">Ejemplar ' + sanitizeHTML(ext.ejemplar || det.ejemplar || '—') + ' · Em. ' + sanitizeHTML(det.fecha_emision_iso || ext.fecha_emision || 'No visible') + '</div></div>' +
          '<div style="padding:0.65rem;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;"><div style="color:#64748b;font-size:11px;">Vencimiento / Vigencia</div><div style="font-weight:800;color:#0f172a;">' + sanitizeHTML(det.fecha_vencimiento_iso || 'No visible') + (det.dni_vigente === true ? ' (Vigente)' : (det.dni_vigente === false ? ' (VENCIDO)' : '')) + '</div></div>' +
          '<div style="padding:0.65rem;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;"><div style="color:#64748b;font-size:11px;">Nacimiento / Sexo</div><div style="font-weight:700;color:#0f172a;">' + sanitizeHTML((det.fecha_nacimiento_iso || ext.fecha_nacimiento || '—') + ' · Sexo ' + (ext.sexo || '—')) + (ext.lugar_nacimiento ? (' · ' + sanitizeHTML(ext.lugar_nacimiento)) : '') + '</div></div>' +
          '<div style="padding:0.65rem;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;"><div style="color:#64748b;font-size:11px;">Trámite N° / Of. Ident.</div><div style="font-weight:700;font-family:monospace;color:#0f172a;">' + sanitizeHTML(ext.nro_tramite || '—') + (ext.oficina_identificadora ? (' · Of. ' + sanitizeHTML(ext.oficina_identificadora)) : '') + (ext.nro_serie ? (' · Serie ' + sanitizeHTML(ext.nro_serie)) : '') + '</div></div>' +
          '<div style="padding:0.65rem;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;grid-column:span 2;"><div style="color:#64748b;font-size:11px;">Domicilio DNI</div><div style="font-weight:700;color:#0f172a;">' + sanitizeHTML(ext.domicilio_dni || 'No visible (requiere dorso)') + (ext.progenitores ? (' · Hijo/a de: ' + sanitizeHTML(ext.progenitores)) : '') + '</div></div>' +
        '</div>' +
        _renderCapturasRecortesDniAudit20(data) +
        '<details class="ui-accordion" style="margin-top:0.75rem;">' +
          '<summary>🔐 Verificación MRZ &amp; Códigos de Seguridad' + (codUbicTxt ? (' · ' + sanitizeHTML(codUbicTxt)) : '') + '</summary>' +
          '<div class="ui-accordion-body">' +
            '<div style="display:flex;flex-wrap:wrap;gap:0.4rem;">' + checksMrzHtml + '</div>' +
            (evIa.observacionesIA ? ('<div style="margin-top:6px;font-size:0.73rem;color:#475569;"><strong>Observaciones:</strong> ' + sanitizeHTML(evIa.observacionesIA) + '</div>') : '') +
          '</div>' +
        '</details>' +
        _renderBloqueForenseAudit20(data.forense);
      if (data.validacion_ejemplar_manual) {
        actualizarEstadoEjemplarManualAudit20(data.validacion_ejemplar_manual);
      } else {
        consultarEjemplarRenaperAutoAudit20(data, { autoAbrirSplit: true });
      }
    } catch (err) {
      if (reqSeq !== global._dniAuditReqSeqAudit20) return;
      const rawMsg = (err && err.message) ? String(err.message) : String(err || '');
      const esAbortReal = Boolean(err && err.name === 'AbortError') || (!/HTTP|Router|Gemini|Respaldo|API_KEY/i.test(rawMsg) && /timeout|aborted/i.test(rawMsg));
      const msgMostrar = /failed to fetch|networkerror|load failed/i.test(rawMsg)
        ? 'No se pudo conectar con el servidor de auditoría (Render / CORS o archivo muy pesado). Si el DNI es una foto o PDF grande, probá con una imagen más liviana o reintentá en unos segundos.'
        : (esAbortReal
          ? 'Tiempo de espera agotado al analizar el DNI en Render. Reintentá en unos segundos o con un archivo más liviano.'
          : rawMsg);
      if (out) {
        if (prevOutHtml) {
          out.innerHTML =
            '<div id="dniReauditBannerAudit20" style="padding:0.75rem 0.9rem;margin-bottom:0.65rem;border-radius:10px;background:#fffbeb;border:1px solid #fde68a;color:#92400e;font-size:0.77rem;">' +
              '⚠️ No se pudo actualizar el análisis del DNI (' + sanitizeHTML(msgMostrar) + '). Se conserva el último dictamen válido; podés reintentar con <strong>🪪 Auditar DNI</strong>.' +
            '</div>' + prevOutHtml;
        } else {
          out.innerHTML = '<div style="padding:0.85rem;border-radius:10px;background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;font-size:0.78rem;">⚠️ Error validando DNI: ' + sanitizeHTML(msgMostrar) + '</div>';
        }
      }
    } finally {
      if (btn && reqSeq === global._dniAuditReqSeqAudit20) {
        btn.disabled = false;
        btn.innerHTML = '<span>🪪 Auditar DNI</span>';
      }
    }
  }

  async function ejecutarValidacionDomicilioAudit20(fileOverride) {
    const inpFile = document.getElementById('fileInputDomAudit20');
    const file = fileOverride || (global._auditoria20Files && global._auditoria20Files.domicilio) || (inpFile && inpFile.files && inpFile.files[0]);
    if (!file) {
      showToast('Seleccioná o arrastrá una boleta de servicio o constancia policial de domicilio.');
      return;
    }
    if (fileOverride) establecerArchivoDomAudit20(fileOverride);
    const out = document.getElementById('resultadoDomicilioAudit20');
    const btn = document.getElementById('btnValidarDomAudit20');
    const nomSol = String((document.getElementById('inputDomNombreAudit20') || {}).value || '').trim();
    const dniSol = String((document.getElementById('inputDomDniAudit20') || {}).value || '').replace(/\D/g, '').trim();
    const dirDni = String((document.getElementById('inputDomDirDniAudit20') || {}).value || '').trim();

    if (btn) { btn.disabled = true; btn.textContent = '⏳ Validando domicilio...'; }
    if (out) {
      out.style.display = 'block';
      out.innerHTML = '<div style="padding:0.85rem;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;font-size:0.78rem;font-weight:600;">⏳ Validando comprobante de domicilio...</div>';
    }

    try {
      const basePayload = await _leerArchivoPayloadAudit20(file);
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/validar-domicilio`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...basePayload,
          nombreSolicitante: nomSol || null,
          dniSolicitante: dniSol || null,
          domicilioDni: dirDni || null
        })
      }, 65000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.detail || ('HTTP ' + resp.status));

      global._auditoria20Estado.domicilio = data;
      actualizarBadgesTabsAuditoria20();
      ejecutarAuditoriaIntegralAudit20(true);

      const ext = data.datos_extraidos || {};
      const det = data.validacion_determinista || {};
      const evIa = data.evaluacion_ia || {};
      const motivos = Array.isArray(data.motivos) ? data.motivos : [];
      const ok = Boolean(data.es_valido);
      const hdrStyle = ok
        ? 'background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;'
        : 'background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;';

      const diasTxt = det.dias_antiguedad !== null && det.dias_antiguedad !== undefined
        ? (det.dias_antiguedad + ' días (máx. ' + (det.max_dias_permitidos || 60) + ')')
        : 'Fecha no legible';
      const vigenteEmision = Boolean(det.vigente_60_dias ?? det.vigente_45_dias);

      const titularStatus = det.es_constancia_policial
        ? 'Constancia Policial (certifica al interesado)'
        : (det.es_titular_solicitante === true
          ? 'Titular directo coincide con solicitante'
          : (det.tercero_autorizado_por_domicilio === true
            ? 'Domicilio coincide con DNI del solicitante'
            : (det.es_titular_solicitante === false ? 'Titular distinto al solicitante' : 'Sin titular para contrastar')));

      out.innerHTML =
        '<div style="padding:0.9rem 1rem;border-radius:12px;' + hdrStyle + '">' +
          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.5rem;">' +
            '<div style="font-size:0.9rem;font-weight:800;">' + (ok ? '✅' : '⛔') + ' Dictamen Domicilio: ' + sanitizeHTML(data.dictamen_final || 'RECHAZADO') + ' · [' + sanitizeHTML(data.documento_tipo || 'DOMICILIO') + ']</div>' +
            (data.discrepancia_ia_vs_reglas ? '<span style="padding:2px 9px;border-radius:9999px;font-size:11px;font-weight:800;background:#7f1d1d;color:#ffffff;">⚠️ Revisión manual sugerida</span>' : '') +
          '</div>' +
          '<ul style="margin:0.45rem 0 0 1.15rem;padding:0;font-size:0.76rem;">' + motivos.map(m => '<li>' + sanitizeHTML(m) + '</li>').join('') + '</ul>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:0.6rem;margin-top:0.75rem;font-size:0.76rem;">' +
          '<div style="padding:0.65rem;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;"><div style="color:#64748b;font-size:11px;">Ente / Empresa</div><div style="font-weight:800;color:#0f172a;">' + sanitizeHTML(ext.empresa_o_dependencia || ext.tipo_comprobante || '—') + '</div></div>' +
          '<div style="padding:0.65rem;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;"><div style="color:#64748b;font-size:11px;">Titular en Comprobante</div><div style="font-weight:800;color:#0f172a;">' + sanitizeHTML(ext.titular || '—') + '</div></div>' +
          '<div style="padding:0.65rem;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;"><div style="color:#64748b;font-size:11px;">Emisión y Antigüedad</div><div style="font-weight:800;color:' + (vigenteEmision ? '#065f46' : '#9f1239') + ';">' + sanitizeHTML((det.fecha_emision_iso || 'N/D') + ' · ' + diasTxt) + '</div></div>' +
          '<div style="padding:0.65rem;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;"><div style="color:#64748b;font-size:11px;">Domicilio Detectado</div><div style="font-weight:700;color:#0f172a;">' + sanitizeHTML([ext.domicilio_completo, ext.localidad].filter(Boolean).join(', ') || '—') + '</div></div>' +
          '<div style="padding:0.65rem;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;"><div style="color:#64748b;font-size:11px;">Titularidad del Comprobante</div><div style="font-weight:700;color:#0f172a;">' + sanitizeHTML(titularStatus) + '</div></div>' +
        '</div>' +
        (evIa.observacionesIA
          ? ('<details class="ui-accordion" style="margin-top:0.65rem;">' +
               '<summary>📝 Detalles técnicos e IA del comprobante</summary>' +
               '<div class="ui-accordion-body" style="font-size:0.74rem;color:#475569;">' + sanitizeHTML(evIa.observacionesIA) + '</div>' +
             '</details>')
          : '') +
        _renderBloqueForenseAudit20(data.forense);
    } catch (err) {
      if (out) out.innerHTML = '<div style="padding:0.85rem;border-radius:10px;background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;font-size:0.78rem;">⚠️ Error validando domicilio: ' + sanitizeHTML(err.message || String(err)) + '</div>';
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = '<span>🏠 Validar Domicilio</span>'; }
    }
  }

  async function consultarCajaJperAudit20() {
    const dni = String((document.getElementById('inputCajaJperDniAudit20') || {}).value || '').replace(/\D/g, '').trim();
    const nuc = String((document.getElementById('inputCajaJperNucAudit20') || {}).value || '').replace(/\D/g, '').trim();
    const selTipo = document.getElementById('selectCajaJperTipoReciboAudit20');
    const tipoRecibo = (selTipo && selTipo.value)
      ? selTipo.value
      : ((global._auditoria20Estado.recibo && global._auditoria20Estado.recibo.tipoRecibo) || '');

    if (!dni && !nuc) {
      showToast('Ingresá al menos el DNI o el NUC para consultar CajaJper.');
      return;
    }

    const out = document.getElementById('resultadoCajaJperAudit20');
    const btn = document.getElementById('btnConsultarCajaJperAudit20');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Consultando CajaJper...'; }
    if (out) {
      out.style.display = 'block';
      out.innerHTML = '<div style="padding:0.85rem;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;font-size:0.78rem;font-weight:600;">⏳ Conectando con Caja de Jubilaciones de Entre Ríos (cajajper.gov.ar)...</div>';
    }

    try {
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/cajajper/consultar-expediente`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dni: dni || null,
          nuc: nuc || null,
          tipoRecibo: tipoRecibo || null,
          incluirResumenIA: true
        })
      }, 35000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.detail || ('HTTP ' + resp.status));

      global._auditoria20Estado.cajajper = data;
      if (dni) _propagarContextoAsociadoAudit20({ dni });
      actualizarBadgesTabsAuditoria20();
      ejecutarAuditoriaIntegralAudit20(true);

      const exps = Array.isArray(data.expedientes) ? data.expedientes : [];
      const riesgo = data.resumen_riesgo || {};
      const nivel = String(riesgo.nivel_alerta || 'BAJO').toUpperCase();
      const alertas = Array.isArray(riesgo.alertas) ? riesgo.alertas : [];

      if (exps.length === 0) {
        out.innerHTML =
          '<div style="padding:0.9rem 1rem;border-radius:12px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:0.8rem;">' +
            '<strong>✅ Sin trámites previsionales en curso</strong> · ' + sanitizeHTML(data.mensaje || 'No se registran expedientes iniciados.') +
          '</div>';
        return;
      }

      const boxCls = nivel === 'ALTO'
        ? 'background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;'
        : (nivel === 'MEDIO'
          ? 'background:#fffbeb;border:1px solid #fde68a;color:#92400e;'
          : 'background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;');

      const filasHtml = exps.map(e => {
        const badgeEstado = e.estado_firma === 'FIRMADO'
          ? '<span style="padding:2px 7px;border-radius:9999px;font-size:10px;font-weight:800;background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;">FIRMADO</span>'
          : (e.estado_firma === 'CON_ORDEN_FIRMA'
            ? '<span style="padding:2px 7px;border-radius:9999px;font-size:10px;font-weight:800;background:#fffbeb;color:#92400e;border:1px solid #fde68a;">CON ORDEN FIRMA</span>'
            : '<span style="padding:2px 7px;border-radius:9999px;font-size:10px;font-weight:800;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;">EN TRÁMITE</span>');
        return '<tr style="border-bottom:1px solid #f1f5f9;">' +
          '<td style="padding:0.55rem 0.65rem;font-family:monospace;font-weight:700;">' + sanitizeHTML(e.nuc || '—') + '</td>' +
          '<td style="padding:0.55rem 0.65rem;font-family:monospace;">' + sanitizeHTML(e.ru || '—') + '</td>' +
          '<td style="padding:0.55rem 0.65rem;font-weight:700;">' + sanitizeHTML(e.beneficio || '—') + '</td>' +
          '<td style="padding:0.55rem 0.65rem;">' + sanitizeHTML(e.fecha_inicio || '—') + '</td>' +
          '<td style="padding:0.55rem 0.65rem;">' + sanitizeHTML(e.area_actual || '—') + '</td>' +
          '<td style="padding:0.55rem 0.65rem;">' + sanitizeHTML(e.ultimo_movimiento || '—') + (e.dias_desde_ultimo_movimiento !== null && e.dias_desde_ultimo_movimiento !== undefined ? (' <span style="color:#64748b;font-size:11px;">(' + sanitizeHTML(String(e.dias_desde_ultimo_movimiento)) + 'd)</span>') : '') + '</td>' +
          '<td style="padding:0.55rem 0.65rem;">' + badgeEstado + '</td>' +
        '</tr>';
      }).join('');

      const sol = data.solicitante || {};
      out.innerHTML =
        '<div style="padding:0.9rem 1rem;border-radius:12px;' + boxCls + '">' +
          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.5rem;">' +
            '<div style="font-size:0.86rem;font-weight:800;">🏛️ ' + sanitizeHTML(((sol.nombre || '') + ' ' + (sol.apellido || '')).trim() || 'Titular') + ' (DNI ' + sanitizeHTML(sol.documento || dni || '—') + ') · ' + exps.length + ' expediente(s) · Alerta ' + sanitizeHTML(nivel) + '</div>' +
          '</div>' +
          (alertas.length > 0 ? ('<ul style="margin:0.4rem 0 0 1.15rem;padding:0;font-size:0.75rem;">' + alertas.map(a => '<li>' + sanitizeHTML(a) + '</li>').join('') + '</ul>') : '') +
          (data.evaluacion_ia && data.evaluacion_ia.observacion_ia ? ('<div style="margin-top:0.5rem;padding:0.45rem 0.65rem;border-radius:8px;background:rgba(255,255,255,0.7);font-size:0.74rem;color:#1e293b;"><strong>🤖 Análisis IA:</strong> ' + sanitizeHTML(data.evaluacion_ia.observacion_ia) + '</div>') : '') +
        '</div>' +
        '<div style="overflow-x:auto;margin-top:0.75rem;border:1px solid #e2e8f0;border-radius:10px;">' +
          '<table style="width:100%;border-collapse:collapse;font-size:0.76rem;text-align:left;">' +
            '<thead style="background:#f8fafc;border-bottom:1px solid #e2e8f0;color:#475569;font-size:11px;text-transform:uppercase;">' +
              '<tr><th style="padding:0.55rem 0.65rem;">NUC</th><th style="padding:0.55rem 0.65rem;">RU</th><th style="padding:0.55rem 0.65rem;">Beneficio / Trámite</th><th style="padding:0.55rem 0.65rem;">Inicio</th><th style="padding:0.55rem 0.65rem;">Área Actual</th><th style="padding:0.55rem 0.65rem;">Último Mov.</th><th style="padding:0.55rem 0.65rem;">Estado</th></tr>' +
            '</thead>' +
            '<tbody>' + filasHtml + '</tbody>' +
          '</table>' +
        '</div>';
    } catch (err) {
      if (out) out.innerHTML = '<div style="padding:0.85rem;border-radius:10px;background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;font-size:0.78rem;">⚠️ Error consultando CajaJper: ' + sanitizeHTML(err.message || String(err)) + '</div>';
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = '<span>🔍 Buscar Trámite</span>'; }
    }
  }

  async function ejecutarAuditoriaIntegralAudit20(silencioso = false) {
    const st = global._auditoria20Estado || {};
    const out = document.getElementById('resultadoIntegralAudit20');
    const tieneAlgunPilar = Boolean(st.recibo || st.dni || st.domicilio || st.boletin || st.cajajper);
    if (!tieneAlgunPilar) {
      actualizarBadgesTabsAuditoria20();
      return null;
    }

    const btn = document.getElementById('btnRecalcularConsolidadoAudit20');
    if (btn && !silencioso) { btn.disabled = true; btn.textContent = '⏳ Consolidando...'; }

    try {
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/auditoria-integral`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dniSolicitante: st.dniSolicitante || null,
          nombreSolicitante: st.nombreSolicitante || null,
          dniResultado: st.dni || null,
          domicilioResultado: st.domicilio || null,
          reciboResultado: st.recibo || null,
          boletinResultado: st.boletin || null,
          cajajperResultado: st.cajajper || null
        })
      }, 25000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.detail || ('HTTP ' + resp.status));

      st.integral = data;
      actualizarBadgesTabsAuditoria20();

      if (!out) return data;

      const dm = String(data.dictamen_maestro || 'SIN_DATOS');
      const esApto = Boolean(data.apto_continuar);
      const bannerStyle = dm === 'APROBADO'
        ? 'background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;'
        : (dm === 'APROBADO_CON_OBSERVACIONES'
          ? 'background:#fffbeb;border:1px solid #fde68a;color:#92400e;'
          : 'background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;');

      const nombresPilares = {
        recibo: '🧾 Recibo de Haberes',
        dni: '🪪 DNI & MRZ',
        domicilio: '🏠 Domicilio / Policial',
        cajajper: '🏛️ CajaJper (Jubilaciones)',
        boletin_er: '📰 Boletín Oficial ER'
      };
      const tabsMapa = {
        recibo: 'recibo',
        dni: 'dni',
        domicilio: 'domicilio',
        cajajper: 'cajajper',
        boletin_er: 'boletin'
      };

      const semHtml = Object.entries(data.semaforos || {}).map(([k, v]) => {
        const est = _estiloBadgeSemaforoAudit20(v);
        return '<button type="button" onclick="cambiarTabAuditoria20(\'' + sanitizeHTML(tabsMapa[k] || 'recibo') + '\')" style="text-align:left;padding:0.75rem 0.85rem;border-radius:12px;border:1px solid ' + est.bd + ';background:' + est.bg + ';color:' + est.fg + ';cursor:pointer;">' +
          '<div style="font-size:11px;font-weight:700;opacity:0.85;">' + sanitizeHTML(nombresPilares[k] || k) + '</div>' +
          '<div style="font-size:0.86rem;font-weight:800;margin-top:3px;">' + sanitizeHTML(v) + '</div>' +
        '</button>';
      }).join('');

      const crit = Array.isArray(data.alertas_criticas) ? data.alertas_criticas : [];
      const prev = Array.isArray(data.alertas_preventivas) ? data.alertas_preventivas : [];
      const cruces = data.cruces_identidad || {};
      const crucesHtml = Object.keys(cruces).length > 0
        ? Object.entries(cruces).map(([k, val]) => {
            const txtVal = typeof val === 'object' ? (val.coincide ? 'COINCIDE' : 'NO COINCIDE') : String(val);
            return '<span style="padding:3px 9px;border-radius:9999px;font-size:11px;font-weight:700;background:#f8fafc;border:1px solid #cbd5e1;color:#334155;">' + sanitizeHTML(k + ': ' + txtVal) + '</span>';
          }).join(' ')
        : '<span style="font-size:0.75rem;color:#64748b;">Completá DNI + Recibo/CajaJper para visualizar los cruces automáticos de identidad.</span>';

      out.innerHTML =
        '<div style="padding:1rem 1.15rem;border-radius:12px;' + bannerStyle + '">' +
          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.5rem;">' +
            '<div style="font-size:1rem;font-weight:800;">' + (esApto ? '✅' : '⛔') + ' DICTAMEN MAESTRO: ' + sanitizeHTML(dm.replace(/_/g, ' ')) + '</div>' +
            '<div style="font-size:0.78rem;font-weight:700;">DNI Ref.: ' + sanitizeHTML(data.dni_referencia || 'No informado') + (data.nombre_referencia ? (' · ' + sanitizeHTML(data.nombre_referencia)) : '') + '</div>' +
          '</div>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.65rem;margin-top:0.85rem;">' + semHtml + '</div>' +
        '<div style="margin-top:0.85rem;padding:0.75rem 0.9rem;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">' +
          '<div style="font-size:0.75rem;font-weight:800;color:#0f172a;margin-bottom:5px;">🔗 Cruces de Identidad entre Documentos</div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:0.4rem;">' + crucesHtml + '</div>' +
        '</div>' +
        (crit.length > 0
          ? ('<div style="margin-top:0.85rem;padding:0.8rem 0.95rem;border-radius:10px;background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;font-size:0.77rem;"><strong>⛔ Alertas Críticas:</strong><ul style="margin:0.35rem 0 0 1.1rem;padding:0;">' + crit.map(c => '<li>' + sanitizeHTML(c) + '</li>').join('') + '</ul></div>')
          : '') +
        (prev.length > 0
          ? ('<div style="margin-top:0.85rem;padding:0.8rem 0.95rem;border-radius:10px;background:#fffbeb;border:1px solid #fde68a;color:#92400e;font-size:0.77rem;"><strong>⚠️ Observaciones Preventivas:</strong><ul style="margin:0.35rem 0 0 1.1rem;padding:0;">' + prev.map(p => '<li>' + sanitizeHTML(p) + '</li>').join('') + '</ul></div>')
          : '');

      return data;
    } catch (err) {
      if (!silencioso && out) {
        out.innerHTML = '<div style="padding:0.85rem;border-radius:10px;background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;font-size:0.78rem;">⚠️ Error consolidando auditoría: ' + sanitizeHTML(err.message || String(err)) + '</div>';
      }
      return null;
    } finally {
      if (btn && !silencioso) { btn.disabled = false; btn.innerHTML = '<span>↻ Actualizar Dictamen</span>'; }
    }
  }

  function actualizarEstadoEjemplarManualAudit20(reg) {
    const el = document.getElementById('audit20ManualEjemplarStatus');
    if (!el || !reg) return;
    el.style.display = 'block';
    const bg = reg.valido ? '#dcfce7' : '#fef2f2';
    const bd = reg.valido ? '#86efac' : '#fecaca';
    const fg = reg.valido ? '#166534' : '#b91c1c';
    el.innerHTML =
      '<div style="padding:0.7rem 0.9rem;border-radius:10px;background:' + bg + ';border:1px solid ' + bd + ';color:' + fg + ';font-size:0.77rem;">' +
        '<strong>' + (reg.valido ? '✅ Validación Manual RENAPER: EJEMPLAR VÁLIDO' : '⛔ Validación Manual RENAPER: EJEMPLAR NO VÁLIDO') + '</strong>' +
        ' · Asesor: <strong>' + sanitizeHTML(reg.analista_nombre || 'Asesor') + '</strong>' +
        (reg.ejemplar_renaper || reg.fecha_emision_renaper
          ? ('<div style="margin-top:3px;">DNI: Ej. ' + sanitizeHTML(reg.ejemplar_dni || '-') + ' / Em. ' + sanitizeHTML(reg.fecha_emision_dni || '-') + ' · RENAPER: Ej. ' + sanitizeHTML(reg.ejemplar_renaper || '-') + ' / Em. ' + sanitizeHTML(reg.fecha_emision_renaper || '-') + '</div>')
          : '') +
        (reg.observaciones ? ('<div style="margin-top:2px;">Obs.: <em>' + sanitizeHTML(reg.observaciones) + '</em></div>') : '') +
      '</div>';
    actualizarBadgesTabsAuditoria20();
  }

  global._propagarContextoAsociadoAudit20 = _propagarContextoAsociadoAudit20;
  global.actualizarBadgesTabsAuditoria20 = actualizarBadgesTabsAuditoria20;
  global.actualizarEstadoEjemplarManualAudit20 = actualizarEstadoEjemplarManualAudit20;
  global.cambiarTabAuditoria20 = cambiarTabAuditoria20;
  global.ejecutarValidacionDniAudit20 = ejecutarValidacionDniAudit20;
  global.abrirValidacionRenaperAudit20 = abrirValidacionRenaperAudit20;
  global.consultarEjemplarRenaperAutoAudit20 = consultarEjemplarRenaperAutoAudit20;
  global.abrirZoomCapturaDniAudit20 = abrirZoomCapturaDniAudit20;
  global.alternarModoFotoDniAudit20 = alternarModoFotoDniAudit20;
  global.alternarModoFirmaDniAudit20 = alternarModoFirmaDniAudit20;
  global.abrirConsultaDatuarAudit20 = abrirConsultaDatuarAudit20;
  global.ejecutarValidacionDomicilioAudit20 = ejecutarValidacionDomicilioAudit20;
  global.inspeccionarSoloForenseAudit20 = inspeccionarSoloForenseAudit20;
  global.consultarCajaJperAudit20 = consultarCajaJperAudit20;
  global.ejecutarAuditoriaIntegralAudit20 = ejecutarAuditoriaIntegralAudit20;
  global.registrarReciboEnAuditoria20 = registrarReciboEnAuditoria20;
  global.registrarBoletinEnAuditoria20 = registrarBoletinEnAuditoria20;
  global.limpiarEstadoAuditoria20 = limpiarEstadoAuditoria20;
  global.manejarDragOverAudit20 = manejarDragOverAudit20;
  global.manejarDragLeaveAudit20 = manejarDragLeaveAudit20;
  global.manejarDropAudit20 = manejarDropAudit20;
  global.establecerArchivoDniAudit20 = establecerArchivoDniAudit20;
  global.manejarArchivoDniAudit20 = manejarArchivoDniAudit20;
  global.establecerArchivoDniDorsoAudit20 = establecerArchivoDniDorsoAudit20;
  global.manejarArchivoDniDorsoAudit20 = manejarArchivoDniDorsoAudit20;
  global.quitarArchivoDniDorsoAudit20 = quitarArchivoDniDorsoAudit20;
  global.intercambiarFrenteDorsoAudit20 = intercambiarFrenteDorsoAudit20;
  global.establecerArchivoDomAudit20 = establecerArchivoDomAudit20;
  global.manejarArchivoDomAudit20 = manejarArchivoDomAudit20;
})(window);
