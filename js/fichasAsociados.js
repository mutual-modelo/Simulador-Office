// ============================================================================
// MÓDULO FRONTEND: PADRÓN Y FICHAS HISTÓRICAS DE ASOCIADOS
// Extraído de index.html en Etapa 5 (sin alterar MOTOR_FINANCIERO_EXACTO)
// ============================================================================
(function (global) {
  'use strict';

  global._fichaPadronDniActivo = '';

  const PILARES_CONFIG = [
    { key: 'DNI', label: 'Documento (DNI)', icon: '🪪' },
    { key: 'SERVICIO', label: 'Domicilio / Policial', icon: '🏠' },
    { key: 'RECIBO', label: 'Recibo de Haberes', icon: '🧾' },
    { key: 'CAJAJPER', label: 'CajaJper', icon: '🏛️' },
    { key: 'BOLETIN_ER', label: 'Boletín Oficial ER', icon: '📰' },
    { key: 'INFORME_CONSOLIDADO', label: 'Dictamen Integral', icon: '🛡️' }
  ];

  function _safeUrl(u) {
    if (typeof global.sanitizeSafeUrl === 'function') return global.sanitizeSafeUrl(u);
    const s = String(u || '').trim();
    return /^https?:\/\//i.test(s) ? sanitizeHTML(s) : '';
  }

  function _obtenerDniActivoAuditoria20() {
    const st = global._auditoria20Estado || {};
    const candidatos = [
      st.dniSolicitante,
      (document.getElementById('inputDniEsperadoAudit20') || {}).value,
      (document.getElementById('inputDomDniAudit20') || {}).value,
      (document.getElementById('inputCajaJperDniAudit20') || {}).value,
      (document.getElementById('inputBoletinDniConsulta') || {}).value
    ];
    for (const c of candidatos) {
      const clean = String(c || '').replace(/\D/g, '').trim();
      if (clean.length === 11) return clean.slice(2, 10);
      if (clean.length >= 7) return clean;
    }
    return '';
  }

  function _limpiarTextoFicha(val, fallback) {
    const s = String(val || '').trim();
    if (!s || s === 'SIN_ESPECIFICAR' || s === 'No consta en recibo') return fallback;
    return s;
  }

  function _etiquetaEstadoHumano(estadoRaw) {
    const up = String(estadoRaw || 'NO_EVALUADO').trim().toUpperCase();
    const map = {
      APTO: 'Apto',
      APROBADO: 'Aprobado',
      VIGENTE: 'Vigente',
      RECHAZADO: 'Rechazado',
      VENCIDO: 'Vencido',
      OBSERVADO: 'Observado',
      PENDIENTE: 'Pendiente',
      NO_EVALUADO: 'Sin evaluar',
      NO_VERIFICADO: 'Sin evaluar'
    };
    return map[up] || sCapitalize(up);
  }

  function sCapitalize(txt) {
    const t = String(txt || '').replace(/_/g, ' ').toLowerCase();
    return t ? (t.charAt(0).toUpperCase() + t.slice(1)) : '';
  }

  function _nombrePilar(tipoRaw) {
    const up = String(tipoRaw || '').toUpperCase();
    const found = PILARES_CONFIG.find(p => p.key === up);
    return found ? (found.icon + ' ' + found.label) : sCapitalize(up);
  }

  function _badgeEstadoFichaHtml(estadoRaw, compacto = false) {
    const up = String(estadoRaw || 'NO_VERIFICADO').trim().toUpperCase();
    const label = _etiquetaEstadoHumano(up);
    const pad = compacto ? '1px 7px' : '2px 9px';
    const fs = compacto ? '10px' : '11px';

    if (up === 'APTO' || up === 'APROBADO' || up === 'VIGENTE') {
      return '<span style="display:inline-flex;align-items:center;padding:' + pad + ';border-radius:9999px;font-size:' + fs + ';font-weight:700;background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;white-space:nowrap;">' + sanitizeHTML(label) + '</span>';
    }
    if (up === 'RECHAZADO' || up === 'VENCIDO') {
      return '<span style="display:inline-flex;align-items:center;padding:' + pad + ';border-radius:9999px;font-size:' + fs + ';font-weight:700;background:#fff1f2;color:#9f1239;border:1px solid #fecdd3;white-space:nowrap;">' + sanitizeHTML(label) + '</span>';
    }
    if (up === 'OBSERVADO') {
      return '<span style="display:inline-flex;align-items:center;padding:' + pad + ';border-radius:9999px;font-size:' + fs + ';font-weight:700;background:#fffbeb;color:#92400e;border:1px solid #fde68a;white-space:nowrap;">' + sanitizeHTML(label) + '</span>';
    }
    if (up === 'PENDIENTE') {
      return '<span style="display:inline-flex;align-items:center;padding:' + pad + ';border-radius:9999px;font-size:' + fs + ';font-weight:700;background:#eff6ff;color:#1e40af;border:1px solid #bfdbfe;white-space:nowrap;">' + sanitizeHTML(label) + '</span>';
    }
    return '<span style="display:inline-flex;align-items:center;padding:' + pad + ';border-radius:9999px;font-size:' + fs + ';font-weight:600;background:#f1f5f9;color:#64748b;border:1px solid #e2e8f0;white-space:nowrap;">' + sanitizeHTML(label) + '</span>';
  }

  async function guardarValidacionesEnFichaAsociado(tipoOpcional = null) {
    const st = global._auditoria20Estado || {};
    const dni = _obtenerDniActivoAuditoria20();
    if (!dni || dni.length < 7) {
      showToast('Se requiere un DNI válido (al menos 7 dígitos) para guardar en la ficha del asociado.');
      return false;
    }

    const nombre = String(
      st.nombreSolicitante ||
      (document.getElementById('inputDomNombreAudit20') || {}).value ||
      ''
    ).trim() || null;
    const sess = typeof getSession === 'function' ? getSession() : null;
    const analistaUsuario = sess ? String(sess.email || sess.id || '') : null;
    const analistaNombre = sess ? String(sess.nombre || sess.email || 'Analista') : null;

    const items = [];
    const agregar = (tipoVal, payloadObj) => {
      if (payloadObj && (!tipoOpcional || tipoOpcional === tipoVal)) {
        items.push({ tipoValidacion: tipoVal, resultado: payloadObj });
      }
    };

    agregar('DNI', st.dni);
    agregar('SERVICIO', st.domicilio);
    agregar('RECIBO', st.recibo);
    agregar('BOLETIN_ER', st.boletin);
    agregar('CAJAJPER', st.cajajper);
    agregar('INFORME_CONSOLIDADO', st.integral);

    if (items.length === 0) {
      showToast('Todavía no hay validaciones procesadas para guardar en la ficha.');
      return false;
    }

    const btnGuardar = document.getElementById('btnGuardarFichaAudit20');
    if (btnGuardar) { btnGuardar.disabled = true; btnGuardar.textContent = '⏳ Guardando...'; }

    let guardados = 0;
    let ultimoError = '';
    try {
      const payloadItems = items.map((it) => ({
        dni,
        tipoValidacion: it.tipoValidacion,
        resultado: it.resultado,
        nombreSolicitante: nombre,
        analistaUsuario,
        analistaNombre,
        crearAsociadoSiNoExiste: true
      }));

      let usedBatch = false;
      try {
        const respBatch = await fetchConTimeout(`${RENDER_API_URL}/api/asociados/guardar-validaciones-batch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: payloadItems })
        }, 30000);
        if (respBatch.status !== 404 && respBatch.status !== 405) {
          usedBatch = true;
          const dataBatch = await respBatch.json().catch(() => ({}));
          if (!respBatch.ok || dataBatch.ok === false) {
            ultimoError = dataBatch.detail || ('HTTP ' + respBatch.status);
          } else {
            guardados = Number(dataBatch.saved || payloadItems.length);
          }
        }
      } catch (_batchErr) {
        usedBatch = false;
      }

      if (!usedBatch) {
        for (const pItem of payloadItems) {
          const resp = await fetchConTimeout(`${RENDER_API_URL}/api/asociados/guardar-validacion`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(pItem)
          }, 25000);
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || data.ok === false) {
            ultimoError = data.detail || ('HTTP ' + resp.status);
          } else {
            guardados++;
          }
        }
      }

      if (guardados > 0) {
        showToast('✅ Se guardaron ' + guardados + ' registro(s) en la ficha histórica del DNI ' + dni + '.');
        if (global._fichaPadronDniActivo === dni) {
          cargarFichaDetalleAsociado(dni);
        }
        return true;
      }
      throw new Error(ultimoError || 'No se pudo guardar la validación.');
    } catch (err) {
      showToast('⚠️ Error guardando ficha: ' + (err.message || String(err)));
      return false;
    } finally {
      if (btnGuardar) { btnGuardar.disabled = false; btnGuardar.innerHTML = '<span>💾 Guardar Auditoría en Ficha</span>'; }
    }
  }

  function _usuarioPuedeVerPadronFichas() {
    if (typeof global.tieneAccesoPadronFichas === 'function') {
      return global.tieneAccesoPadronFichas();
    }
    const sess = typeof global.getSession === 'function' ? global.getSession() : null;
    const rol = String((sess && (sess.rol || sess.role)) || '').trim().toLowerCase();
    return rol === 'analista' || rol === 'admin' || rol === 'administrador';
  }

  function _esAdminActual() {
    if (typeof global.esAdminAuditoria === 'function') return global.esAdminAuditoria();
    const sess = typeof global.getSession === 'function' ? global.getSession() : null;
    const rol = String((sess && (sess.rol || sess.role)) || '').trim().toLowerCase();
    return rol === 'admin' || rol === 'administrador';
  }

  let _padronSearchTimer = null;
  let _padronSearchAbortSeq = 0;
  let _padronOutsideClickBound = false;

  function _bindOutsideClickSugerenciasPadron() {
    if (_padronOutsideClickBound || typeof document === 'undefined') return;
    _padronOutsideClickBound = true;
    document.addEventListener('click', function (ev) {
      const wrap = document.getElementById('padronAutocompleteWrap');
      const dd = document.getElementById('padronSugerenciasDropdown');
      if (!dd || dd.style.display === 'none') return;
      if (wrap && !wrap.contains(ev.target)) {
        cerrarSugerenciasPadron();
      }
    });
  }

  function _syncBotonLimpiarBusquedaPadron() {
    const inp = document.getElementById('inputBuscarFichaPadron');
    const btnClr = document.getElementById('btnLimpiarBusquedaPadron');
    if (btnClr) {
      const hasText = Boolean(inp && String(inp.value || '').trim().length > 0);
      btnClr.style.display = hasText ? 'flex' : 'none';
    }
  }

  function initVistaFichasAsociados() {
    if (!_usuarioPuedeVerPadronFichas()) return;
    _bindOutsideClickSugerenciasPadron();
    _syncBotonLimpiarBusquedaPadron();
    const btnLimpiarPadron = document.getElementById('btnLimpiarPadronPruebasAdmin');
    if (btnLimpiarPadron) {
      btnLimpiarPadron.style.display = _esAdminActual() ? 'inline-flex' : 'none';
    }
  }

  function cerrarSugerenciasPadron() {
    const dd = document.getElementById('padronSugerenciasDropdown');
    if (dd) dd.style.display = 'none';
  }

  function limpiarBusquedaPadron() {
    const inp = document.getElementById('inputBuscarFichaPadron');
    if (inp) {
      inp.value = '';
      inp.focus();
    }
    _syncBotonLimpiarBusquedaPadron();
    buscarSugerenciasPadron('');
  }

  function seleccionarAsociadoDesdeSugerencia(dni, nombreLabel) {
    const dniClean = String(dni || '').replace(/\D/g, '').trim();
    if (!dniClean) return;
    const inp = document.getElementById('inputBuscarFichaPadron');
    if (inp) {
      inp.value = nombreLabel ? `${nombreLabel} (${dniClean})` : dniClean;
    }
    _syncBotonLimpiarBusquedaPadron();
    cerrarSugerenciasPadron();
    cargarFichaDetalleAsociado(dniClean);
  }

  function abrirSugerenciasPadron() {
    if (!_usuarioPuedeVerPadronFichas()) return;
    _bindOutsideClickSugerenciasPadron();
    const inp = document.getElementById('inputBuscarFichaPadron');
    const q = inp ? String(inp.value || '').trim() : '';
    _syncBotonLimpiarBusquedaPadron();
    _ejecutarFetchSugerenciasPadron(q, { forceOpen: true });
  }

  function buscarSugerenciasPadron(valorRaw) {
    if (!_usuarioPuedeVerPadronFichas()) return;
    _bindOutsideClickSugerenciasPadron();
    _syncBotonLimpiarBusquedaPadron();
    const q = String(valorRaw !== undefined ? valorRaw : ((document.getElementById('inputBuscarFichaPadron') || {}).value || '')).trim();
    if (_padronSearchTimer) clearTimeout(_padronSearchTimer);
    _padronSearchTimer = setTimeout(() => {
      _ejecutarFetchSugerenciasPadron(q, { forceOpen: true });
    }, 180);
  }

  async function _ejecutarFetchSugerenciasPadron(qRaw, opts = {}) {
    const dd = document.getElementById('padronSugerenciasDropdown');
    if (!dd) return;
    const est = String((document.getElementById('selectFiltroEstadoFichaPadron') || {}).value || 'TODOS').trim();
    const q = String(qRaw || '').trim();
    const seq = ++_padronSearchAbortSeq;

    if (opts.forceOpen) {
      dd.style.display = 'block';
      dd.innerHTML = '<div style="padding:0.75rem 0.9rem;color:#64748b;font-size:0.78rem;">⏳ Buscando coincidencias...</div>';
    }

    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (est && est !== 'TODOS') params.set('estado_perfil', est);
      params.set('limit', '12');
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/asociados/buscar?${params.toString()}`, { method: 'GET' }, 20000);
      if (seq !== _padronSearchAbortSeq) return;
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        throw new Error(data.detail || ('HTTP ' + resp.status));
      }

      const rows = Array.isArray(data.asociados) ? data.asociados : [];
      const cleanDig = q.replace(/\D/g, '');

      if (opts.selectExactIfSingle && rows.length === 1 && cleanDig.length >= 7 && String(rows[0].dni || '') === cleanDig) {
        seleccionarAsociadoDesdeSugerencia(rows[0].dni, rows[0].apellido_nombres || '');
        return;
      }

      if (rows.length === 0) {
        dd.style.display = 'block';
        dd.innerHTML =
          '<div style="padding:0.9rem;text-align:center;">' +
            '<div style="font-weight:700;color:#334155;font-size:0.8rem;">Sin sugerencias' + (q ? (' para "' + sanitizeHTML(q) + '"') : '') + '</div>' +
            '<div style="font-size:0.73rem;color:#64748b;margin-top:3px;">Probá con otro DNI, apellido o creá un nuevo asociado.</div>' +
            (cleanDig.length >= 7
              ? ('<button type="button" onclick="seleccionarAsociadoDesdeSugerencia(\'' + sanitizeHTML(cleanDig) + '\', \'\')" style="margin-top:0.55rem;padding:0.38rem 0.78rem;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;color:#135596;font-size:0.75rem;font-weight:700;cursor:pointer;">Consultar DNI ' + sanitizeHTML(cleanDig) + ' →</button>')
              : '') +
          '</div>';
        return;
      }

      const headerInfo = '<div style="padding:0.42rem 0.85rem;font-size:0.69rem;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#64748b;background:#f8fafc;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;">' +
        '<span>Sugerencias (' + rows.length + ')</span>' +
        '<span style="font-weight:600;color:#94a3b8;">Esc para cerrar</span>' +
      '</div>';

      const itemsHtml = rows.map((a) => {
        const dniVal = String(a.dni || '');
        const nombreVal = String(a.apellido_nombres || ('Asociado DNI ' + (dniVal || '—')));
        const orgLabel = _limpiarTextoFicha(a.organismo, 'Organismo sin especificar');
        const disp = a.ultimo_disponible !== null && a.ultimo_disponible !== undefined
          ? ('$' + Number(a.ultimo_disponible).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
          : '';
        const activo = global._fichaPadronDniActivo === dniVal;
        const dniEsc = sanitizeHTML(dniVal).replace(/'/g, '&#39;');
        const nomEscAttr = sanitizeHTML(nombreVal).replace(/'/g, '&#39;');

        return '<button type="button" role="option" aria-selected="' + (activo ? 'true' : 'false') + '" class="fv-suggestion-item" onclick="seleccionarAsociadoDesdeSugerencia(\'' + dniEsc + '\', \'' + nomEscAttr + '\')" style="' + (activo ? 'background:#eff6ff;' : '') + '">' +
          '<div style="min-width:0;flex:1;">' +
            '<div style="font-weight:800;font-size:0.84rem;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + sanitizeHTML(nombreVal) + '</div>' +
            '<div style="font-size:0.73rem;color:#475569;margin-top:2px;">DNI <strong class="tabular-nums" style="color:#0f172a;">' + sanitizeHTML(dniVal || '—') + '</strong> · ' + sanitizeHTML(orgLabel) + '</div>' +
          '</div>' +
          '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:3px;flex-shrink:0;">' +
            _badgeEstadoFichaHtml(a.perfil_validacion_estado || 'PENDIENTE', true) +
            (disp ? ('<span class="tabular-nums" style="font-size:0.71rem;font-weight:700;color:#047857;">Disp. ' + sanitizeHTML(disp) + '</span>') : '') +
          '</div>' +
        '</button>';
      }).join('');

      dd.style.display = 'block';
      dd.innerHTML = headerInfo + '<div style="max-height:340px;overflow-y:auto;">' + itemsHtml + '</div>';
    } catch (err) {
      if (seq !== _padronSearchAbortSeq) return;
      dd.style.display = 'block';
      dd.innerHTML = '<div style="padding:0.85rem;color:#9f1239;background:#fff1f2;font-size:0.78rem;">⚠️ Error buscando asociados: ' + sanitizeHTML(err.message || String(err)) + '</div>';
    }
  }

  function abrirFichaHistoricaAsociado(dniOpcional = '') {
    if (!_usuarioPuedeVerPadronFichas()) {
      if (typeof showToast === 'function') showToast('⛔ Acceso restringido: Fichas y Validaciones es exclusivo para Analista o Admin.');
      return;
    }
    const clean = String(dniOpcional || _obtenerDniActivoAuditoria20() || '').replace(/\D/g, '').trim();
    cambiarVistaPrincipal('ficha-asociado');
    initVistaFichasAsociados();
    const inp = document.getElementById('inputBuscarFichaPadron');
    if (clean && inp) {
      inp.value = clean;
      _syncBotonLimpiarBusquedaPadron();
    }
    cerrarSugerenciasPadron();
    if (clean.length >= 7) {
      cargarFichaDetalleAsociado(clean);
    } else {
      abrirSugerenciasPadron();
    }
  }

  function irAAuditoria20DesdeFicha(dni, nombre) {
    cambiarVistaPrincipal('auditoria-ia');
    if (typeof global._propagarContextoAsociadoAudit20 === 'function') {
      global._propagarContextoAsociadoAudit20({ dni, nombre });
    }
    if (typeof global.cambiarTabAuditoria20 === 'function') global.cambiarTabAuditoria20('recibo');
  }

  async function eliminarAsociadoPadron(dni, nombre) {
    if (!_usuarioPuedeVerPadronFichas()) return;
    const dniClean = String(dni || '').replace(/\D/g, '').trim();
    if (!dniClean) return;
    const nomTxt = nombre ? (' (' + nombre + ')') : '';
    if (!confirm('¿Eliminar la ficha del asociado DNI ' + dniClean + nomTxt + ' y su historial del padrón? Esta acción no se puede deshacer.')) {
      return;
    }
    try {
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/asociados/${encodeURIComponent(dniClean)}`, {
        method: 'DELETE'
      }, 20000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        throw new Error(data.detail || ('HTTP ' + resp.status));
      }
      if (global._fichaPadronDniActivo === dniClean) {
        global._fichaPadronDniActivo = '';
        const detEl = document.getElementById('fichaAsociadoDetalleContainer');
        if (detEl) {
          detEl.innerHTML = '<div style="padding:2.5rem 1.25rem;border-radius:14px;background:#f8fafc;border:1px dashed #cbd5e1;text-align:center;color:#64748b;font-size:0.84rem;">Buscá y seleccioná otro asociado arriba para visualizar su ficha histórica y solicitudes.</div>';
        }
      }
      showToast('🗑️ Ficha del asociado DNI ' + dniClean + ' eliminada.');
      cerrarSugerenciasPadron();
    } catch (err) {
      showToast('⚠️ No se pudo eliminar la ficha: ' + (err.message || String(err)));
    }
  }

  async function buscarPadronFichasAsociados() {
    if (!_usuarioPuedeVerPadronFichas()) return;
    initVistaFichasAsociados();
    const q = String((document.getElementById('inputBuscarFichaPadron') || {}).value || '').trim();
    await _ejecutarFetchSugerenciasPadron(q, { forceOpen: true, selectExactIfSingle: true });
  }

  async function cargarFichaDetalleAsociado(dni) {
    if (!_usuarioPuedeVerPadronFichas()) return;
    const dniClean = String(dni || '').replace(/\D/g, '').trim();
    const detEl = document.getElementById('fichaAsociadoDetalleContainer');
    if (!detEl || dniClean.length < 7) return;
    global._fichaPadronDniActivo = dniClean;

    detEl.innerHTML = '<div style="padding:1.5rem;border-radius:14px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;font-size:0.82rem;font-weight:600;">⏳ Cargando ficha del asociado DNI ' + sanitizeHTML(dniClean) + '...</div>';

    try {
      const [resp, respFirmas, respTimeline] = await Promise.all([
        fetchConTimeout(`${RENDER_API_URL}/api/asociados/${encodeURIComponent(dniClean)}/ficha`, { method: 'GET' }, 25000),
        fetchConTimeout(`${RENDER_API_URL}/api/firmas/solicitudes?dni=${encodeURIComponent(dniClean)}`, { method: 'GET' }, 15000).catch(() => null),
        fetchConTimeout(`${RENDER_API_URL}/api/crm/timeline-360?dni=${encodeURIComponent(dniClean)}`, { method: 'GET' }, 15000).catch(() => null),
      ]);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.detail || ('HTTP ' + resp.status));
      const dataFirmas = respFirmas && respFirmas.ok ? await respFirmas.json().catch(() => ({})) : {};
      const rawFirmas = Array.isArray(dataFirmas.solicitudes || dataFirmas.items) ? (dataFirmas.solicitudes || dataFirmas.items) : [];
      const dataTimeline = respTimeline && respTimeline.ok ? await respTimeline.json().catch(() => ({})) : {};
      const rawTimeline360 = Array.isArray(dataTimeline.eventos) ? dataTimeline.eventos : [];

      if (!data.encontrado) {
        detEl.innerHTML =
          '<div style="padding:2rem 1.25rem;border-radius:14px;background:#f8fafc;border:1px dashed #cbd5e1;text-align:center;">' +
            '<div style="font-weight:800;color:#0f172a;font-size:0.95rem;">Sin registros previos para el DNI ' + sanitizeHTML(dniClean) + '</div>' +
            '<p style="font-size:0.8rem;color:#64748b;margin:6px 0 14px 0;">Podés iniciar la auditoría documental en Auditoría IA y guardarla aquí para registrar su historial.</p>' +
            '<button type="button" data-ficha-action="auditar" data-dni="' + sanitizeHTML(dniClean) + '" data-nombre="" class="audit20-btn audit20-btn--navy">🔎 Auditar en IA</button>' +
          '</div>';
        return;
      }

      const asoc = data.asociado || {};
      const vig = data.vigentes_por_tipo || {};
      const hist = Array.isArray(data.historial_validaciones) ? data.historial_validaciones : [];
      const sols = Array.isArray(data.solicitudes) ? data.solicitudes : [];

      const expedientesSocioSet = new Set(
        sols.flatMap(sx => [sx.id_definitivo, sx.id_provisorio, sx.id].filter(Boolean).map(v => String(v).trim().toUpperCase()))
      );
      const firmasDni = rawFirmas.filter(fm => {
        const fmDni = String(fm.dni_solicitante || '').replace(/\D/g, '').trim();
        if (fmDni) return fmDni === dniClean;
        const fmExp = String(fm.expediente_id || '').trim().toUpperCase();
        return Boolean(fmExp && expedientesSocioSet.has(fmExp));
      });

      const _pilarAccent = (estRaw) => {
        const st = String(estRaw || '').toUpperCase();
        if (st.includes('APTO') || st.includes('APROB') || st.includes('VIGENTE')) return '#059669';
        if (st.includes('OBSERV') || st.includes('PEND')) return '#d97706';
        if (st.includes('RECHAZ') || st.includes('VENCID') || st.includes('BAJA')) return '#dc2626';
        return '#cbd5e1';
      };

      const pilaresHtml = PILARES_CONFIG.map(p => {
        const ev = vig[p.key];
        const accent = _pilarAccent(ev ? ev.estado_resultado : 'NO_EVALUADO');
        return '<div style="padding:0.75rem 0.9rem;border-radius:11px;border:1px solid #e2e8f0;border-left:3.5px solid ' + accent + ';background:#ffffff;box-shadow:0 1px 2px rgba(15,23,42,0.03);">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;">' +
            '<span style="font-size:0.75rem;font-weight:800;color:#0f172a;">' + p.icon + ' ' + sanitizeHTML(p.label) + '</span>' +
            _badgeEstadoFichaHtml(ev ? ev.estado_resultado : 'NO_EVALUADO', true) +
          '</div>' +
          '<div style="font-size:0.73rem;color:#64748b;margin-top:5px;line-height:1.35;">' + sanitizeHTML(ev ? (ev.resumen || 'Validación registrada') : 'Sin evaluación vigente') + '</div>' +
        '</div>';
      }).join('');

      const mostrarJsonTecnico = _esAdminActual();
      const timelineHtml = hist.length > 0
        ? hist.map(ev => {
            const alertas = Array.isArray(ev.alertas_json) ? ev.alertas_json : [];
            const fechaTxt = ev.created_at ? new Date(ev.created_at).toLocaleString('es-AR') : '—';
            const badgeVig = ev.es_vigente
              ? '<span style="padding:1px 7px;border-radius:9999px;font-size:10px;font-weight:700;background:#dbeafe;color:#1e40af;border:1px solid #93c5fd;">Vigente</span>'
              : '<span style="padding:1px 7px;border-radius:9999px;font-size:10px;font-weight:600;background:#f1f5f9;color:#64748b;border:1px solid #cbd5e1;">Histórico</span>';
            const jsonBlock = mostrarJsonTecnico
              ? ('<details style="margin-top:6px;"><summary style="font-size:11px;color:#135596;font-weight:600;cursor:pointer;">Ver detalle técnico</summary><pre style="margin-top:4px;padding:0.5rem;border-radius:8px;background:#0f172a;color:#e2e8f0;font-size:10px;max-height:180px;overflow:auto;">' + sanitizeHTML(JSON.stringify(ev.datos_extraidos_json || {}, null, 2)) + '</pre></details>')
              : '';
            const evExpId = String(ev.expediente_id || ev.solicitud_id || ev.id_expediente || '').trim();
            const evSafeExpId = evExpId.replace(/'/g, "\\'");
            return '<div style="padding:0.75rem 0.9rem;border-radius:10px;border:1px solid #e2e8f0;background:#ffffff;margin-bottom:0.5rem;">' +
              '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.4rem;">' +
                '<div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;">' +
                  '<span style="font-weight:800;font-size:0.79rem;color:#0f172a;">' + sanitizeHTML(_nombrePilar(ev.tipo_validacion)) + '</span>' +
                  _badgeEstadoFichaHtml(ev.estado_resultado, true) +
                  badgeVig +
                '</div>' +
                '<div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;">' +
                  '<span style="font-size:11px;color:#64748b;">' + sanitizeHTML(fechaTxt) + (ev.analista_nombre ? (' · ' + sanitizeHTML(ev.analista_nombre)) : '') + '</span>' +
                  (evSafeExpId ? '<button type="button" onclick="if(typeof verFichaCompleta===\'function\'){verFichaCompleta(\'' + evSafeExpId + '\');}" style="padding:2px 8px;border-radius:7px;border:1px solid #bfdbfe;background:#eff6ff;color:#1d4ed8;font-size:0.7rem;font-weight:700;cursor:pointer;">👁️ Ver Ficha</button>' : '') +
                '</div>' +
              '</div>' +
              (ev.resumen ? ('<div style="font-size:0.76rem;color:#334155;margin-top:4px;">' + sanitizeHTML(ev.resumen) + '</div>') : '') +
              (alertas.length > 0 ? ('<ul style="margin:4px 0 0 1.1rem;padding:0;font-size:0.73rem;color:#9f1239;">' + alertas.map(a => '<li>' + sanitizeHTML(a) + '</li>').join('') + '</ul>') : '') +
              jsonBlock +
            '</div>';
          }).join('')
        : '<div style="padding:0.9rem;border-radius:10px;background:#f8fafc;border:1px dashed #e2e8f0;color:#64748b;font-size:0.77rem;text-align:center;">Aún no hay validaciones registradas en el historial.</div>';

      const solsHtml = sols.length > 0
        ? sols.map(s => {
            const solId = String(s.id_definitivo || s.id_provisorio || s.id || '').trim();
            const safeId = solId.replace(/'/g, "\\'");
            return '<tr style="border-bottom:1px solid #f1f5f9;">' +
              '<td style="padding:0.55rem 0.75rem;font-weight:700;color:#0f172a;">' + sanitizeHTML(s.id_definitivo || s.id_provisorio || String(s.id || '').slice(0, 8)) + '</td>' +
              '<td style="padding:0.55rem 0.75rem;color:#334155;">' + sanitizeHTML(sCapitalize(s.linea_ayuda || '—')) + '</td>' +
              '<td style="padding:0.55rem 0.75rem;font-weight:700;color:#0f172a;">$' + Number(s.monto_solicitado || 0).toLocaleString('es-AR') + ' <span style="font-weight:500;color:#64748b;">(' + sanitizeHTML(String(s.cuotas_pactadas || 0)) + ' cuotas)</span></td>' +
              '<td style="padding:0.55rem 0.75rem;">' + _badgeEstadoFichaHtml(s.estado || 'INGRESADO', true) + '</td>' +
              '<td style="padding:0.55rem 0.75rem;text-align:right;">' +
                (safeId ? '<button type="button" onclick="if(typeof verFichaCompleta===\'function\'){verFichaCompleta(\'' + safeId + '\');}" style="padding:4px 9px;border-radius:7px;border:1px solid #bfdbfe;background:#eff6ff;color:#1d4ed8;font-size:0.72rem;font-weight:700;cursor:pointer;">👁️ Ver Ficha</button>' : '—') +
              '</td>' +
            '</tr>';
          }).join('')
        : '<tr><td colspan="5" style="padding:1rem;color:#64748b;text-align:center;font-size:0.78rem;">No hay solicitudes registradas para este asociado.</td></tr>';

      const safeDriveUrl = _safeUrl(asoc.drive_folder_url);
      const cuilLimpio = _limpiarTextoFicha(asoc.cuil, '');
      const orgLimpia = _limpiarTextoFicha(asoc.organismo, 'Sin especificar');
      const domLimpio = _limpiarTextoFicha(asoc.domicilio || asoc.servicio_domicilio, 'No registrado');
      const nombreEsc = String(asoc.apellido_nombres || '').replace(/'/g, '');

      const firmasDniHtml = firmasDni.length > 0
        ? firmasDni.map(fm => {
            const fid = String(fm.id || '').trim().replace(/'/g, "\\'");
            const estF = String(fm.estado || 'PENDIENTE').toUpperCase();
            const ekF = fm.ekyc_resumen || null;
            const scF = fm.score_riesgo_consolidado || (ekF && ekF.score_riesgo_consolidado) || null;
            const scBadge = (scF && scF.confianza_pct != null)
              ? `<span style="padding:2px 7px;border-radius:999px;font-size:0.7rem;font-weight:700;background:${scF.confianza_pct >= 85 ? '#dcfce7' : (scF.confianza_pct >= 65 ? '#fef3c7' : '#fee2e2')};color:${scF.confianza_pct >= 85 ? '#166534' : (scF.confianza_pct >= 65 ? '#92400e' : '#b91c1c')};">🛡️ ${scF.confianza_pct}/100</span>`
              : '';
            const fechaF = fm.firmado_en || fm.created_at ? new Date(fm.firmado_en || fm.created_at).toLocaleDateString('es-AR') : '—';
            return '<tr style="border-bottom:1px solid #f1f5f9;">' +
              '<td style="padding:0.55rem 0.75rem;font-weight:700;color:#0f172a;">' + sanitizeHTML(fm.plantilla_nombre || 'Documento AMMER') + '</td>' +
              '<td style="padding:0.55rem 0.75rem;color:#334155;">' + sanitizeHTML(fm.expediente_id || '—') + '</td>' +
              '<td style="padding:0.55rem 0.75rem;">' + _badgeEstadoFichaHtml(estF, true) + ' ' + scBadge + '</td>' +
              '<td style="padding:0.55rem 0.75rem;color:#64748b;">' + sanitizeHTML(fechaF) + '</td>' +
              '<td style="padding:0.55rem 0.75rem;text-align:right;">' +
                (fid ? `<button type="button" onclick="(async()=>{if(typeof window.ensureLazyModuleReady==='function'){await window.ensureLazyModuleReady('firmas');}if(typeof window.abrirFichaSolicitudFirma==='function'){window.abrirFichaSolicitudFirma('${fid}');}})()" style="padding:4px 9px;border-radius:7px;border:1px solid #bfdbfe;background:#eff6ff;color:#1d4ed8;font-size:0.72rem;font-weight:700;cursor:pointer;">🔍 Abrir Review</button>` : '—') +
              '</td>' +
            '</tr>';
          }).join('')
        : '<tr><td colspan="5" style="padding:1rem;color:#64748b;text-align:center;font-size:0.78rem;">No hay gestiones de Firmas AMMER vinculadas a este DNI.</td></tr>';

      detEl.innerHTML =
        '<div style="padding:1.15rem 1.25rem;border-radius:14px;border:1px solid #bfdbfe;background:linear-gradient(135deg,#ffffff 0%,#eff6ff 100%);margin-bottom:1rem;box-shadow:0 2px 8px rgba(15,39,68,0.05);">' +
          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:0.85rem;">' +
            '<div style="flex:1 1 280px;">' +
              '<div style="display:flex;align-items:center;gap:0.55rem;flex-wrap:wrap;">' +
                '<h4 style="margin:0;font-size:1.1rem;font-weight:800;color:#0f172a;">' + sanitizeHTML(asoc.apellido_nombres || ('Asociado DNI ' + dniClean)) + '</h4>' +
                _badgeEstadoFichaHtml(asoc.perfil_validacion_estado || 'PENDIENTE') +
                '<span style="padding:2px 8px;border-radius:999px;font-size:0.7rem;font-weight:800;background:#e0e7ff;color:#1e3a8a;">Legajo Único 360°</span>' +
              '</div>' +
              '<div style="font-size:0.79rem;color:#334155;margin-top:6px;display:flex;flex-wrap:wrap;gap:0.75rem;">' +
                '<span>DNI: <strong>' + sanitizeHTML(dniClean) + '</strong></span>' +
                (cuilLimpio ? ('<span>CUIL: <strong>' + sanitizeHTML(cuilLimpio) + '</strong></span>') : '') +
                (asoc.dni_ejemplar ? ('<span>Ejemplar: <strong>' + sanitizeHTML(asoc.dni_ejemplar) + '</strong></span>') : '') +
                (asoc.dni_fecha_emision ? ('<span>F. Emisión: <strong>' + sanitizeHTML(asoc.dni_fecha_emision) + '</strong></span>') : '') +
                (asoc.dni_vigencia_hasta ? ('<span>Vencimiento: <strong>' + sanitizeHTML(asoc.dni_vigencia_hasta) + '</strong></span>') : '') +
                '<span>Organismo: <strong>' + sanitizeHTML(orgLimpia) + '</strong></span>' +
              '</div>' +
              '<div style="font-size:0.77rem;color:#475569;margin-top:4px;">Domicilio: ' + sanitizeHTML(domLimpio) + (asoc.localidad ? (' (' + sanitizeHTML(asoc.localidad) + ')') : '') + '</div>' +
            '</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:0.45rem;align-items:center;">' +
              '<button type="button" data-ficha-action="auditar" data-dni="' + sanitizeHTML(dniClean) + '" data-nombre="' + sanitizeHTML(nombreEsc) + '" class="audit20-btn audit20-btn--navy">🔎 Auditar en IA</button>' +
              (safeDriveUrl ? ('<a href="' + safeDriveUrl + '" target="_blank" rel="noopener noreferrer" class="audit20-btn audit20-btn--secondary">📁 Carpeta Drive ↗</a>') : '') +
              '<button type="button" data-ficha-action="eliminar" data-dni="' + sanitizeHTML(dniClean) + '" data-nombre="' + sanitizeHTML(nombreEsc) + '" class="audit20-btn audit20-btn--secondary" style="color:#be123c;border-color:#fecdd3;background:#fff1f2;" title="Eliminar ficha del padrón">🗑️ Eliminar</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:0.95rem 1rem;margin-bottom:0.95rem;">' +
          '<h5 style="margin:0 0 0.65rem 0;font-size:0.83rem;font-weight:800;color:#0f172a;display:flex;align-items:center;gap:6px;">📌 Estado Documental por Pilar</h5>' +
          '<div class="padron-pilares-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:0.6rem;">' + pilaresHtml + '</div>' +
        '</div>' +
        '<details class="ui-accordion" ' + (firmasDni.length > 0 ? 'open' : '') + ' style="margin-bottom:0.95rem;">' +
          '<summary>✍️ Firmas AMMER & Verificaciones eKYC (' + firmasDni.length + ')</summary>' +
          '<div class="ui-accordion-body" style="padding:0;">' +
            '<div style="overflow-x:auto;max-height:300px;overflow-y:auto;">' +
              '<table style="width:100%;border-collapse:collapse;font-size:0.78rem;text-align:left;">' +
                '<thead style="background:#f8fafc;border-bottom:1px solid #e2e8f0;color:#475569;font-size:11px;text-transform:uppercase;position:sticky;top:0;"><tr><th style="padding:0.55rem 0.75rem;">Documento</th><th style="padding:0.55rem 0.75rem;">Expediente</th><th style="padding:0.55rem 0.75rem;">Estado / Score</th><th style="padding:0.55rem 0.75rem;">Fecha</th><th style="padding:0.55rem 0.75rem;text-align:right;">Revisión</th></tr></thead>' +
                '<tbody>' + firmasDniHtml + '</tbody>' +
              '</table>' +
            '</div>' +
          '</div>' +
        '</details>' +
        '<details class="ui-accordion" ' + (sols.length > 0 ? 'open' : '') + ' style="margin-bottom:0.95rem;">' +
          '<summary>📄 Solicitudes Registradas (' + sols.length + ')</summary>' +
          '<div class="ui-accordion-body" style="padding:0;">' +
            '<div style="overflow-x:auto;max-height:280px;overflow-y:auto;">' +
              '<table style="width:100%;border-collapse:collapse;font-size:0.78rem;text-align:left;">' +
                '<thead style="background:#f8fafc;border-bottom:1px solid #e2e8f0;color:#475569;font-size:11px;text-transform:uppercase;position:sticky;top:0;"><tr><th style="padding:0.55rem 0.75rem;">Expediente</th><th style="padding:0.55rem 0.75rem;">Línea</th><th style="padding:0.55rem 0.75rem;">Monto / Cuotas</th><th style="padding:0.55rem 0.75rem;">Estado</th><th style="padding:0.55rem 0.75rem;text-align:right;">Acción</th></tr></thead>' +
                '<tbody>' + solsHtml + '</tbody>' +
              '</table>' +
            '</div>' +
          '</div>' +
        '</details>' +
        '<details class="ui-accordion" style="margin-bottom:0.95rem;">' +
          '<summary>🕒 Historial de Validaciones (' + hist.length + ')</summary>' +
          '<div class="ui-accordion-body">' +
            '<div style="max-height:320px;overflow-y:auto;padding-right:4px;">' + timelineHtml + '</div>' +
          '</div>' +
        '</details>' +
        '<details class="ui-accordion" open>' +
          '<summary>🌐 Timeline Unificado 360° (Expediente · Firmas · eKYC · WhatsApp)</summary>' +
          '<div class="ui-accordion-body" id="padronTimeline360Body">' +
            _renderizarTimeline360PadronHtml(rawTimeline360, sols, hist, firmasDni, 'todos') +
          '</div>' +
        '</details>';
      global._padronTimeline360Cache = { rawTimeline360, sols, hist, firmasDni };
    } catch (err) {
      detEl.innerHTML = '<div style="padding:0.9rem;border-radius:10px;background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;font-size:0.78rem;">⚠️ Error consultando ficha: ' + sanitizeHTML(err.message || String(err)) + '</div>';
    }
  }

  if (!global.__fichasAsociadosDelegatedInit && typeof document !== 'undefined') {
    global.__fichasAsociadosDelegatedInit = true;
    document.addEventListener('click', (ev) => {
      const btn = ev.target && ev.target.closest ? ev.target.closest('[data-ficha-action]') : null;
      if (!btn) return;
      const act = btn.getAttribute('data-ficha-action');
      const dni = btn.getAttribute('data-dni') || '';
      const nombre = btn.getAttribute('data-nombre') || '';
      if (act === 'detalle') cargarFichaDetalleAsociado(dni);
      else if (act === 'auditar') irAAuditoria20DesdeFicha(dni, nombre);
      else if (act === 'eliminar') eliminarAsociadoPadron(dni, nombre);
    });
  }

  function _renderizarTimeline360PadronHtml(raw360, sols, hist, firmasDni, catActiva) {
    const eventos = [];
    const seen = new Set();
    (Array.isArray(raw360) ? raw360 : []).forEach((ev) => {
      if (!ev || seen.has(ev.id)) return;
      seen.add(ev.id);
      eventos.push(ev);
    });
    (Array.isArray(sols) ? sols : []).forEach((s, idx) => {
      const id = `sol_p_${s.id || idx}`;
      if (seen.has(id)) return;
      seen.add(id);
      eventos.push({
        id,
        categoria: 'expediente',
        titulo: `Solicitud ${s.id_definitivo || s.id_provisorio || ''} (${s.estado || 'INGRESADO'})`,
        detalle: `${s.linea_ayuda || 'Ayuda Económica'} · $${Number(s.monto_solicitado || 0).toLocaleString('es-AR')} (${s.cuotas_pactadas || 0} cuotas)`,
        fecha: s.updated_at || s.created_at || '',
        autor: s.comercializador || 'Mutual',
      });
    });
    (Array.isArray(hist) ? hist : []).forEach((h, idx) => {
      const id = `val_${h.id || idx}`;
      if (seen.has(id)) return;
      seen.add(id);
      eventos.push({
        id,
        categoria: 'ekyc',
        titulo: `Validación ${_nombrePilar(h.tipo_validacion)}: ${h.estado_resultado || 'PENDIENTE'}`,
        detalle: h.resumen || '',
        fecha: h.created_at || '',
        autor: h.analista_nombre || 'Auditoría IA',
      });
    });
    (Array.isArray(firmasDni) ? firmasDni : []).forEach((fm, idx) => {
      const id = `firma_${fm.id || idx}`;
      if (seen.has(id)) return;
      seen.add(id);
      eventos.push({
        id,
        categoria: 'firmas',
        titulo: `Firma AMMER: ${fm.plantilla_nombre || 'Documento'} (${fm.estado || 'PENDIENTE'})`,
        detalle: `Expediente ${fm.expediente_id || '—'}`,
        fecha: fm.firmado_en || fm.created_at || '',
        autor: fm.nombre_solicitante || 'Solicitante',
      });
    });

    eventos.sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')));
    const cat = catActiva || 'todos';
    const filtrados = cat === 'todos' ? eventos : eventos.filter((e) => e.categoria === cat);

    const pills = [
      { k: 'todos', lbl: `Todos (${eventos.length})` },
      { k: 'expediente', lbl: `📁 Solicitudes (${eventos.filter((e) => e.categoria === 'expediente').length})` },
      { k: 'firmas', lbl: `✍️ Firmas (${eventos.filter((e) => e.categoria === 'firmas').length})` },
      { k: 'ekyc', lbl: `🛡️ eKYC/IA (${eventos.filter((e) => e.categoria === 'ekyc').length})` },
      { k: 'whatsapp', lbl: `💬 WhatsApp (${eventos.filter((e) => e.categoria === 'whatsapp').length})` },
    ];

    const bar = '<div class="timeline-360-toolbar"><div class="timeline-360-pills">' +
      pills.map((p) => `<button type="button" class="timeline-360-pill${cat === p.k ? ' is-active' : ''}" onclick="window.filtrarTimelinePadron360('${p.k}')">${p.lbl}</button>`).join('') +
      '</div></div>';

    if (filtrados.length === 0) {
      return bar + '<div style="padding:0.85rem;border-radius:10px;background:#f8fafc;border:1px dashed #e2e8f0;color:#64748b;font-size:0.76rem;text-align:center;">Sin eventos registrados en esta categoría.</div>';
    }

    const list = '<div style="max-height:300px;overflow-y:auto;padding-right:4px;">' +
      filtrados.slice(0, 50).map((ev) => {
        const fTxt = ev.fecha ? new Date(ev.fecha).toLocaleString('es-AR') : '—';
        return `<div class="timeline-360-item" data-cat="${sanitizeHTML(ev.categoria || 'expediente')}">` +
          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.35rem;">' +
            `<strong style="font-size:0.77rem;color:#0f172a;">${sanitizeHTML(ev.titulo || 'Evento')}</strong>` +
            `<span style="font-size:11px;color:#64748b;">${sanitizeHTML(fTxt)}${ev.autor ? (' · ' + sanitizeHTML(ev.autor)) : ''}</span>` +
          '</div>' +
          (ev.detalle ? `<div style="font-size:0.74rem;color:#334155;margin-top:3px;">${sanitizeHTML(ev.detalle)}</div>` : '') +
        '</div>';
      }).join('') +
      '</div>';

    return bar + list;
  }

  function filtrarTimelinePadron360(cat) {
    const cache = global._padronTimeline360Cache;
    const box = document.getElementById('padronTimeline360Body');
    if (!cache || !box) return;
    box.innerHTML = _renderizarTimeline360PadronHtml(cache.rawTimeline360, cache.sols, cache.hist, cache.firmasDni, cat || 'todos');
  }

  global.guardarValidacionesEnFichaAsociado = guardarValidacionesEnFichaAsociado;
  global.abrirFichaHistoricaAsociado = abrirFichaHistoricaAsociado;
  global.irAAuditoria20DesdeFicha = irAAuditoria20DesdeFicha;
  global.buscarPadronFichasAsociados = buscarPadronFichasAsociados;
  global.cargarFichaDetalleAsociado = cargarFichaDetalleAsociado;
  global.eliminarAsociadoPadron = eliminarAsociadoPadron;
  global.filtrarTimelinePadron360 = filtrarTimelinePadron360;
  global.initVistaFichasAsociados = initVistaFichasAsociados;
  global.buscarSugerenciasPadron = buscarSugerenciasPadron;
  global.abrirSugerenciasPadron = abrirSugerenciasPadron;
  global.cerrarSugerenciasPadron = cerrarSugerenciasPadron;
  global.limpiarBusquedaPadron = limpiarBusquedaPadron;
  global.seleccionarAsociadoDesdeSugerencia = seleccionarAsociadoDesdeSugerencia;
})(window);
