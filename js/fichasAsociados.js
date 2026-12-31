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
    const extras = {
      DOCUMENTO_INDIVIDUAL: 'Auditoría Documental Individual',
      CBU: 'Constancia de CBU',
      SIDECREER: 'Tarjeta Sidecreer',
      SAGE: 'Certificado SAGE',
      BCRA: 'Central de Deudores BCRA'
    };
    if (extras[up]) return extras[up];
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
      if (btnGuardar) { btnGuardar.disabled = false; btnGuardar.innerHTML = '<span>Guardar Auditoría en Ficha</span>'; }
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
    try {
      const expsMem = _obtenerTodosExpedientesMemoria();
      const prevFp = sessionStorage.getItem('AMMER_EXP_SYNC_FP') || '';
      if (expsMem.length > 0 && prevFp !== String(expsMem.length)) {
        setTimeout(() => { sincronizarAsociadosDesdeExpedientes(false); }, 450);
      }
    } catch (_e) {}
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
      dd.innerHTML = '<div style="padding:0.75rem 0.9rem;color:#64748b;font-size:0.78rem;">Buscando coincidencias...</div>';
    }

    try {
      const fOrg = String((document.getElementById('selectFiltroOrganismoPadron') || {}).value || 'TODOS').trim();
      const fLoc = String((document.getElementById('inputFiltroLocalidadPadron') || {}).value || '').trim();
      const fCond = String((document.getElementById('selectFiltroCondicionPadron') || {}).value || 'TODOS').trim();
      const fDisp = String((document.getElementById('selectFiltroDisponiblePadron') || {}).value || 'TODOS').trim();
      const fSexo = String((document.getElementById('selectFiltroSexoPadron') || {}).value || 'TODOS').trim();

      let activeFiltersCount = 0;
      if (fOrg && fOrg !== 'TODOS') activeFiltersCount++;
      if (fLoc) activeFiltersCount++;
      if (fCond && fCond !== 'TODOS') activeFiltersCount++;
      if (fDisp && fDisp !== 'TODOS') activeFiltersCount++;
      if (fSexo && fSexo !== 'TODOS') activeFiltersCount++;
      const badgeEl = document.getElementById('badgeCountFiltrosPadron');
      if (badgeEl) {
        badgeEl.textContent = String(activeFiltersCount);
        badgeEl.style.display = activeFiltersCount > 0 ? 'inline-block' : 'none';
      }

      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (est && est !== 'TODOS') params.set('estado_perfil', est);
      if (fOrg && fOrg !== 'TODOS') params.set('organismo', fOrg);
      if (fLoc) params.set('localidad', fLoc);
      if (fCond && fCond !== 'TODOS') params.set('condicion', fCond);
      if (fDisp && fDisp !== 'TODOS') params.set('con_disponible', fDisp);
      if (fSexo && fSexo !== 'TODOS') params.set('sexo', fSexo);
      params.set('limit', activeFiltersCount > 0 ? '30' : '12');
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/asociados/buscar?${params.toString()}`, { method: 'GET' }, 20000);
      if (seq !== _padronSearchAbortSeq) return;
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        throw new Error(data.detail || ('HTTP ' + resp.status));
      }

      const rows = Array.isArray(data.asociados) ? [...data.asociados] : [];
      const seenDnis = new Set(rows.map((r) => String(r.dni || '').replace(/\D/g, '').trim()).filter(Boolean));
      if (activeFiltersCount === 0 && (!est || est === 'TODOS' || est === 'PENDIENTE')) {
        const qNorm = q.toLowerCase();
        const expsMem = _obtenerTodosExpedientesMemoria();
        for (const ex of expsMem) {
          if (rows.length >= 12) break;
          const solEx = (ex && ex.solicitante) || {};
          const dniEx = String(solEx.dni || ex.DNI_Asociado || ex.dni || '').replace(/\D/g, '').trim();
          const nomEx = String(solEx.nombre || ex.Apellido_Nombre || '').trim();
          if (dniEx.length < 7 || seenDnis.has(dniEx)) continue;
          if (!qNorm || dniEx.includes(qNorm.replace(/\D/g, '')) || nomEx.toLowerCase().includes(qNorm)) {
            seenDnis.add(dniEx);
            rows.push({
              dni: dniEx,
              apellido_nombres: nomEx || ('Asociado DNI ' + dniEx),
              organismo: solEx.organismo || ex.organismo || '',
              perfil_validacion_estado: 'PENDIENTE',
              ultimo_disponible: null,
            });
          }
        }
      }
      const cleanDig = q.replace(/\D/g, '');

      if (opts.selectExactIfSingle && rows.length === 1 && cleanDig.length >= 7 && String(rows[0].dni || '') === cleanDig) {
        seleccionarAsociadoDesdeSugerencia(rows[0].dni, rows[0].apellido_nombres || '');
        return;
      }

      if (rows.length === 0) {
        dd.style.display = 'block';
        dd.innerHTML =
          '<div style="padding:0.9rem;text-align:center;">' +
            '<div style="font-weight:700;color:#334155;font-size:0.8rem;">Sin resultados' + (q ? (' para "' + sanitizeHTML(q) + '"') : ' con los filtros seleccionados') + '</div>' +
            '<div style="font-size:0.73rem;color:#64748b;margin-top:3px;">Probá ajustando los filtros, otro DNI/apellido o creá un nuevo asociado.</div>' +
            (cleanDig.length >= 7
              ? ('<button type="button" onclick="seleccionarAsociadoDesdeSugerencia(\'' + sanitizeHTML(cleanDig) + '\', \'\')" style="margin-top:0.55rem;padding:0.38rem 0.78rem;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;color:#135596;font-size:0.75rem;font-weight:700;cursor:pointer;">Consultar DNI ' + sanitizeHTML(cleanDig) + ' →</button>')
              : '') +
          '</div>';
        return;
      }

      const headerInfo = '<div style="padding:0.42rem 0.85rem;font-size:0.69rem;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#64748b;background:#f8fafc;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;">' +
        '<span>Resultados (' + rows.length + ')' + (activeFiltersCount > 0 ? (' · ' + activeFiltersCount + ' filtro(s)') : '') + '</span>' +
        '<span style="font-weight:600;color:#94a3b8;">Esc para cerrar</span>' +
      '</div>';

      const itemsHtml = rows.map((a) => {
        const dniVal = String(a.dni || '');
        const nombreVal = String(a.apellido_nombres || ('Asociado DNI ' + (dniVal || '—')));
        const orgLabel = _limpiarTextoFicha(a.organismo, 'Organismo sin especificar');
        const locLabel = _limpiarTextoFicha(a.localidad, '');
        const disp = a.ultimo_disponible !== null && a.ultimo_disponible !== undefined
          ? ('$' + Number(a.ultimo_disponible).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
          : '';
        const activo = global._fichaPadronDniActivo === dniVal;
        const dniEsc = sanitizeHTML(dniVal).replace(/'/g, '&#39;');
        const nomEscAttr = sanitizeHTML(nombreVal).replace(/'/g, '&#39;');

        return '<button type="button" role="option" aria-selected="' + (activo ? 'true' : 'false') + '" class="fv-suggestion-item" onclick="seleccionarAsociadoDesdeSugerencia(\'' + dniEsc + '\', \'' + nomEscAttr + '\')" style="' + (activo ? 'background:#eff6ff;' : '') + '">' +
          '<div style="min-width:0;flex:1;">' +
            '<div style="font-weight:800;font-size:0.84rem;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + sanitizeHTML(nombreVal) + '</div>' +
            '<div style="font-size:0.73rem;color:#475569;margin-top:2px;">DNI <strong class="tabular-nums" style="color:#0f172a;">' + sanitizeHTML(dniVal || '—') + '</strong> · ' + sanitizeHTML(orgLabel) + (locLabel ? (' · ' + sanitizeHTML(locLabel)) : '') + '</div>' +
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
      dd.innerHTML = '<div style="padding:0.85rem;color:#9f1239;background:#fff1f2;font-size:0.78rem;">Error buscando asociados: ' + sanitizeHTML(err.message || String(err)) + '</div>';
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
    if (global.asociadoHub360 && typeof global.asociadoHub360.refreshDashboard === 'function') {
      global.asociadoHub360.goDirPage(1);
    }
    await _ejecutarFetchSugerenciasPadron(q, { forceOpen: Boolean(q), selectExactIfSingle: Boolean(q) });
  }

  function _parseFechaPartes(raw) {
    const s = String(raw || '').trim();
    if (!s || s === '—') return null;
    const mIso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (mIso) {
      const y = parseInt(mIso[1], 10);
      const m = parseInt(mIso[2], 10);
      const d = parseInt(mIso[3], 10);
      if (y >= 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return { year: y, month: m, day: d, isDateOnly: !s.includes('T') && s.length <= 10 };
      }
    }
    const mAr = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (mAr) {
      const d = parseInt(mAr[1], 10);
      const m = parseInt(mAr[2], 10);
      const y = parseInt(mAr[3], 10);
      if (y >= 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return { year: y, month: m, day: d, isDateOnly: s.length <= 10 };
      }
    }
    return null;
  }

  function _toInputDateIsoAR(raw) {
    const p = _parseFechaPartes(raw);
    if (!p) return '';
    return `${String(p.year).padStart(4, '0')}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
  }

  function formatearFechaAR(raw) {
    const s = String(raw || '').trim();
    if (!s || s === '—') return '—';
    const p = _parseFechaPartes(s);
    if (p && p.isDateOnly) {
      return `${String(p.day).padStart(2, '0')}/${String(p.month).padStart(2, '0')}/${String(p.year).padStart(4, '0')}`;
    }
    const dtObj = new Date(s);
    if (!Number.isNaN(dtObj.getTime())) {
      try {
        return new Intl.DateTimeFormat('en-GB', {
          timeZone: 'America/Argentina/Buenos_Aires',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        }).format(dtObj);
      } catch (_e) {
        if (p) {
          return `${String(p.day).padStart(2, '0')}/${String(p.month).padStart(2, '0')}/${String(p.year).padStart(4, '0')}`;
        }
      }
    }
    if (p) {
      return `${String(p.day).padStart(2, '0')}/${String(p.month).padStart(2, '0')}/${String(p.year).padStart(4, '0')}`;
    }
    return s;
  }

  function formatearFechaHoraAR(raw) {
    const s = String(raw || '').trim();
    if (!s || s === '—') return '—';
    const dtObj = new Date(s);
    if (Number.isNaN(dtObj.getTime())) {
      return formatearFechaAR(s);
    }
    try {
      const formatted = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'America/Argentina/Buenos_Aires',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(dtObj);
      return formatted.replace(', ', ' ');
    } catch (_e) {
      return formatearFechaAR(s);
    }
  }

  function calcularEdadAR(raw, refDateObj) {
    const p = _parseFechaPartes(raw);
    if (!p) return null;
    let refY; let refM; let refD;
    try {
      const refStr = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Argentina/Buenos_Aires',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(refDateObj instanceof Date ? refDateObj : new Date());
      const parts = refStr.split('-').map(Number);
      refY = parts[0]; refM = parts[1]; refD = parts[2];
    } catch (_e) {
      const now = refDateObj instanceof Date ? refDateObj : new Date();
      refY = now.getFullYear();
      refM = now.getMonth() + 1;
      refD = now.getDate();
    }
    let edad = refY - p.year;
    if (refM < p.month || (refM === p.month && refD < p.day)) {
      edad -= 1;
    }
    return (edad >= 0 && edad <= 125) ? edad : null;
  }

  function formatearFechaConEdadAR(raw, refDateObj) {
    const fTxt = formatearFechaAR(raw);
    if (!fTxt || fTxt === '—') return '—';
    const edad = calcularEdadAR(raw, refDateObj);
    if (edad === null) return fTxt;
    return `${fTxt} (${edad} ${edad === 1 ? 'año' : 'años'})`;
  }

  function _formatPesosAR(val) {
    if (val === null || val === undefined || val === '') return '—';
    const n = Number(val);
    if (!Number.isFinite(n)) return '—';
    return '$' + n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function cambiarSubTabEcosistema360(subKey) {
    const sub = ['ecosistema', 'sidecreer', 'timeline'].includes(String(subKey || '').trim())
      ? String(subKey).trim()
      : 'ecosistema';
    global._fichaSubTabEcosistema360 = sub;
    document.querySelectorAll('#fichaAsociadoDetalleContainer [data-fv-eco-subtab]').forEach((btn) => {
      const isAct = btn.getAttribute('data-fv-eco-subtab') === sub;
      btn.classList.toggle('is-active', isAct);
      btn.style.background = isAct ? '#0f2744' : '#ffffff';
      btn.style.color = isAct ? '#ffffff' : '#334155';
      btn.style.borderColor = isAct ? '#0f2744' : '#cbd5e1';
    });
    document.querySelectorAll('#fichaAsociadoDetalleContainer [data-fv-eco-subpanel]').forEach((panel) => {
      const isAct = panel.getAttribute('data-fv-eco-subpanel') === sub;
      panel.style.display = isAct ? 'block' : 'none';
    });
    if (sub === 'sidecreer' && global.asociadoHub360 && typeof global.asociadoHub360.renderHistorialSidecreerEn === 'function') {
      const cache = global._fichaAsociadoActivoCache || {};
      const asoc = cache.asociado || {};
      const dni = String(global._fichaPadronDniActivo || asoc.dni || '').replace(/\D/g, '').trim();
      global.asociadoHub360.renderHistorialSidecreerEn('padronSidecreer360Body', dni, asoc.apellido_nombres || '');
    }
  }

  function toggleMenuHerramientas360(ev) {
    if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
    const menu = document.getElementById('fvHerramientasPopover');
    if (!menu) return;
    const willOpen = menu.style.display !== 'block';
    menu.style.display = willOpen ? 'block' : 'none';
    if (willOpen && !global._fvHerramientasDocListener) {
      global._fvHerramientasDocListener = function () {
        const m = document.getElementById('fvHerramientasPopover');
        if (m) m.style.display = 'none';
      };
      document.addEventListener('click', global._fvHerramientasDocListener);
    }
  }

  function cambiarTabFichaAsociado360(tabKey) {
    let tab = String(tabKey || 'completa').trim();
    if (tab === 'sidecreer' || tab === 'timeline') {
      global._fichaSubTabEcosistema360 = tab;
      tab = 'ecosistema';
    }
    global._fichaTabActiva360 = tab;
    document.querySelectorAll('#fichaAsociadoDetalleContainer [data-fv-inner-tab]').forEach((btn) => {
      const isAct = btn.getAttribute('data-fv-inner-tab') === tab;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });
    document.querySelectorAll('#fichaAsociadoDetalleContainer [data-fv-inner-panel]').forEach((panel) => {
      const isAct = panel.getAttribute('data-fv-inner-panel') === tab;
      panel.style.display = isAct ? 'block' : 'none';
    });
    if (tab === 'ecosistema') {
      cambiarSubTabEcosistema360(global._fichaSubTabEcosistema360 || 'ecosistema');
    }
  }

  async function irAFirmasDesdeFicha(dniOpcional = '') {
    const cache = global._fichaAsociadoActivoCache || {};
    const asoc = cache.asociado || {};
    const dniClean = String(dniOpcional || global._fichaPadronDniActivo || asoc.dni || '').replace(/\D/g, '').trim();
    cambiarVistaPrincipal('firmas-ammer');
    if (typeof global.ensureLazyModuleReady === 'function') {
      await global.ensureLazyModuleReady('firmas').catch(() => {});
    }
    if (typeof global.cambiarTabFirmas === 'function') {
      global.cambiarTabFirmas('generar');
    }
    const inpBus = document.getElementById('inpBuscarExpedienteFirma');
    if (inpBus && dniClean) {
      inpBus.value = dniClean;
      if (typeof global.filtrarExpedientesGenerador === 'function') {
        global.filtrarExpedientesGenerador(dniClean, true);
      }
    }
    const tel = String(asoc.celular || asoc.telefono || '').trim();
    const email = String(asoc.email || '').trim();
    const inpTel = document.getElementById('inpFirmaTelefonoWa');
    if (inpTel && tel) inpTel.value = tel;
    const inpEm = document.getElementById('inpFirmaEmailPin');
    if (inpEm && email) inpEm.value = email;
  }

  function _obtenerGrupoFamiliarDeAsociado(asoc) {
    if (!asoc) return [];
    const raw = asoc.grupo_familiar_json || asoc.grupo_familiar;
    if (Array.isArray(raw)) return raw;
    if (typeof raw === 'string' && raw.trim().startsWith('[')) {
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch (_e) { return []; }
    }
    return [];
  }

  function _renderInfoItem(label, valHtml, isTabular = false) {
    return `<div class="fv-info-item"><span class="fv-info-label">${sanitizeHTML(label)}</span><span class="fv-info-val${isTabular ? ' tabular-nums' : ''}">${valHtml}</span></div>`;
  }

  async function cargarFichaDetalleAsociado(dni) {
    if (!_usuarioPuedeVerPadronFichas()) return;
    const dniClean = String(dni || '').replace(/\D/g, '').trim();
    const detEl = document.getElementById('fichaAsociadoDetalleContainer');
    if (!detEl || dniClean.length < 7) return;
    global._fichaPadronDniActivo = dniClean;

    detEl.innerHTML =
      '<div style="padding:1.25rem 1.5rem;border-radius:14px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;font-size:0.82rem;font-weight:600;display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;">' +
        '<span>Cargando ficha 360° del asociado DNI ' + sanitizeHTML(dniClean) + '...</span>' +
        '<button type="button" class="audit20-btn audit20-btn--secondary" style="height:32px;padding:0 0.75rem;font-size:0.76rem;" onclick="window.asociadoHub360 && window.asociadoHub360.volverListado()">← Volver al índice general</button>' +
      '</div>';

    try {
      const mpHeaders = (typeof getAuthHeaders === 'function' ? getAuthHeaders() : {}) || {};
      const [resp, respFirmas, respTimeline, respMpExp] = await Promise.all([
        fetchConTimeout(`${RENDER_API_URL}/api/asociados/${encodeURIComponent(dniClean)}/ficha`, { method: 'GET' }, 25000),
        fetchConTimeout(`${RENDER_API_URL}/api/firmas/solicitudes?dni=${encodeURIComponent(dniClean)}`, { method: 'GET' }, 15000).catch(() => null),
        fetchConTimeout(`${RENDER_API_URL}/api/crm/timeline-360?dni=${encodeURIComponent(dniClean)}`, { method: 'GET' }, 15000).catch(() => null),
        fetchConTimeout(`${RENDER_API_URL}/api/mp-mvp/admin/ficha360/${encodeURIComponent(dniClean)}/expedientes`, { method: 'GET', headers: mpHeaders }, 15000).catch(() => null),
      ]);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.detail || ('HTTP ' + resp.status));
      const dataFirmas = respFirmas && respFirmas.ok ? await respFirmas.json().catch(() => ({})) : {};
      const rawFirmas = Array.isArray(dataFirmas.solicitudes || dataFirmas.items) ? (dataFirmas.solicitudes || dataFirmas.items) : [];
      const dataTimeline = respTimeline && respTimeline.ok ? await respTimeline.json().catch(() => ({})) : {};
      const rawTimeline360 = Array.isArray(dataTimeline.eventos) ? dataTimeline.eventos : [];
      const dataMpExp = respMpExp && respMpExp.ok ? await respMpExp.json().catch(() => ({})) : {};

      const expsLocales = _obtenerExpedientesLocalesPorDni(dniClean);

      if (!data.encontrado && expsLocales.length === 0) {
        global._fichaAsociadoActivoCache = { dni: dniClean, asociado: { dni: dniClean }, sols: [], documentos_legajo: [], firmasDni: [], hist: [], vigentes_por_tipo: {} };
        detEl.innerHTML =
          '<div style="padding:2rem 1.25rem;border-radius:14px;background:#f8fafc;border:1px dashed #cbd5e1;text-align:center;">' +
            '<div style="font-weight:800;color:#0f172a;font-size:0.95rem;">Sin registros previos para el DNI ' + sanitizeHTML(dniClean) + '</div>' +
            '<p style="font-size:0.8rem;color:#64748b;margin:6px 0 14px 0;">Podés auditar su documentación en Auditoría IA, cargar sus datos o crear directamente una solicitud.</p>' +
            '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">' +
              '<button type="button" class="audit20-btn audit20-btn--secondary" onclick="window.asociadoHub360 && window.asociadoHub360.volverListado()">← Volver al índice general</button>' +
              '<button type="button" data-ficha-action="auditar" data-dni="' + sanitizeHTML(dniClean) + '" data-nombre="" class="audit20-btn audit20-btn--navy">Validar Documentos</button>' +
              '<button type="button" onclick="if(typeof abrirModalAltaSolicitudConAsociado===\'function\')abrirModalAltaSolicitudConAsociado(\'' + sanitizeHTML(dniClean) + '\')" class="audit20-btn audit20-btn--emerald">Solicitud Nueva</button>' +
            '</div>' +
          '</div>';
        return;
      }

      const rawAsoc = (data.asociado && typeof data.asociado === 'object') ? data.asociado : { dni: dniClean };
      const mergeInfo = _fusionarAsociadoConExpedientes(rawAsoc, dniClean, expsLocales);
      const asoc = mergeInfo.asociado;
      const vig = data.vigentes_por_tipo || {};
      const hist = Array.isArray(data.historial_validaciones) ? data.historial_validaciones : [];

      const solsSupa = Array.isArray(data.solicitudes) ? data.solicitudes : [];
      const seenSolKeys = new Set(
        solsSupa.flatMap((sx) => [sx.id_definitivo, sx.id_provisorio, sx.id].filter(Boolean).map((v) => String(v).trim().toUpperCase()))
      );
      const solsLocalesExtra = expsLocales
        .filter((ex) => {
          const ks = [ex.id_definitivo, ex.idDefinitivoExpediente, ex.id_provisorio, ex.idProvisorio, ex.id, ex.supabase_id]
            .filter(Boolean)
            .map((v) => String(v).trim().toUpperCase());
          return !ks.some((k) => seenSolKeys.has(k));
        })
        .map(_normalizarSolicitudLocalParaPanel);
      const sols = [...solsSupa, ...solsLocalesExtra];

      const _esUuid360 = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s || '').trim());
      const _extraerDriveIdDoc360 = (obj) => {
        if (!obj || typeof obj !== 'object') return '';
        const idCands = [obj.drive_file_id, obj.file_id, obj.fileId, obj.driveFileId, obj.id_drive];
        for (let i = 0; i < idCands.length; i++) {
          const v = String(idCands[i] || '').trim();
          if (v && !_esUuid360(v) && /^[A-Za-z0-9_-]{15,120}$/.test(v)) return v;
        }
        const urlCands = [obj.drive_url, obj.urlDrive, obj.driveUrl, obj.url, obj.webViewLink, obj.previewUrl];
        for (let i = 0; i < urlCands.length; i++) {
          const u = String(urlCands[i] || '').trim();
          const m = u.match(/\/file\/d\/([A-Za-z0-9_-]{15,120})/) || u.match(/[?&]id=([A-Za-z0-9_-]{15,120})/);
          if (m && m[1] && !_esUuid360(m[1])) return m[1];
        }
        return '';
      };
      const _resolverDriveUrlDoc360 = (obj, fid) => {
        const urlCands = [obj && obj.drive_url, obj && obj.urlDrive, obj && obj.driveUrl, obj && obj.url, obj && obj.webViewLink, obj && obj.previewUrl];
        for (let i = 0; i < urlCands.length; i++) {
          const safe = _safeUrl(urlCands[i]);
          if (safe) return safe;
        }
        return fid ? ('https://drive.google.com/file/d/' + encodeURIComponent(fid) + '/view') : '';
      };

      const docsLegajo = Array.isArray(data.documentos_legajo)
        ? data.documentos_legajo.map((d) => {
            const copy = Object.assign({}, d);
            const fid = _extraerDriveIdDoc360(copy);
            if (fid) copy.drive_file_id = fid;
            const durl = _resolverDriveUrlDoc360(copy, fid);
            if (durl) copy.drive_url = durl;
            return copy;
          })
        : [];
      if (expsLocales.length > 0) {
        const docsByName = new Map();
        docsLegajo.forEach((d) => {
          const k = String(d.nombre_archivo || '').trim().toUpperCase();
          if (k && !docsByName.has(k)) docsByName.set(k, d);
        });
        expsLocales.forEach((ex) => {
          const expRef = ex.id_definitivo || ex.idDefinitivoExpediente || ex.id_provisorio || ex.id || '';
          const carpUrl = _safeUrl(ex.carpetaDriveUrl || ex.carpeta_drive_url || ex.drive_folder_url);
          const adjArr = ex.archivosAdjuntos || ex.adjuntos || ex.archivos || [];
          if (Array.isArray(adjArr)) {
            adjArr.forEach((adj) => {
              if (!adj || typeof adj !== 'object') return;
              const nom = String(adj.nombre || adj.nombreArchivo || adj.name || '').trim().toUpperCase();
              if (!nom) return;
              const fid = _extraerDriveIdDoc360(adj);
              const durl = _resolverDriveUrlDoc360(adj, fid);
              const localDataUrl = adj.dataUrl || adj.base64 || null;
              const existing = docsByName.get(nom);
              if (existing) {
                if (!existing.drive_file_id && fid) existing.drive_file_id = fid;
                if (!existing.drive_url && durl) existing.drive_url = durl;
                if (!existing.dataUrl && localDataUrl) existing.dataUrl = localDataUrl;
                if (!existing.carpeta_drive_url && carpUrl) existing.carpeta_drive_url = carpUrl;
                return;
              }
              const nuevoDoc = {
                id: fid || adj.id || ('locdoc-' + nom),
                tipo_documento: String(adj.tipo || adj.tipoDocumento || 'ADJUNTO EXPEDIENTE').toUpperCase(),
                nombre_archivo: nom,
                origen: expRef ? ('Expediente ' + expRef) : 'Expediente',
                expediente_id: expRef || null,
                estado: (fid || durl) ? 'VERIFICADO' : 'LOCAL',
                drive_file_id: fid || null,
                drive_url: durl || null,
                carpeta_drive_url: carpUrl || null,
                dataUrl: localDataUrl,
                mime_type: adj.mimeType || adj.tipoMime || 'application/pdf',
                created_at: adj.fecha || ex.fecha || ex.created_at || '',
              };
              docsByName.set(nom, nuevoDoc);
              docsLegajo.push(nuevoDoc);
            });
          }
        });
      }

      if ((mergeInfo.camposRecuperados.length > 0 || !data.encontrado) && expsLocales.length > 0) {
        try {
          const payloadSync = expsLocales.map((ex) => ({
            id: ex.id,
            id_provisorio: ex.id_provisorio || ex.idProvisorio,
            id_definitivo: ex.id_definitivo || ex.idDefinitivoExpediente,
            fecha: ex.fecha || ex.created_at || ex.Fecha_Registro,
            carpetaDriveUrl: ex.carpetaDriveUrl,
            solicitante: ex.solicitante || {},
            datosContacto: ex.datosContacto || {},
            datosLaborales: ex.datosLaborales || {},
            auditoriaIA: ex.auditoriaIA ? { resumenDecision: ex.auditoriaIA.resumenDecision, analisisMargen: ex.auditoriaIA.analisisMargen } : undefined,
          }));
          fetchConTimeout(`${RENDER_API_URL}/api/asociados/sincronizar-desde-expedientes`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ expedientes: payloadSync, sobreescribir: false }),
          }, 20000).catch(() => {});
        } catch (_eSync) {}
      }

      const expedientesSocioSet = new Set(
        sols.flatMap(sx => [sx.id_definitivo, sx.id_provisorio, sx.id].filter(Boolean).map(v => String(v).trim().toUpperCase()))
      );
      const firmasDni = rawFirmas.filter(fm => {
        const fmDni = String(fm.dni_solicitante || '').replace(/\D/g, '').trim();
        if (fmDni) return fmDni === dniClean;
        const fmExp = String(fm.expediente_id || '').trim().toUpperCase();
        return Boolean(fmExp && expedientesSocioSet.has(fmExp));
      });

      global._fichaAsociadoActivoCache = {
        dni: dniClean,
        asociado: asoc,
        vigentes_por_tipo: vig,
        historial_validaciones: hist,
        solicitudes: sols,
        documentos_legajo: docsLegajo,
        firmasDni,
        rawTimeline360,
      };

      const safeDriveUrl = _safeUrl(asoc.drive_folder_url);
      const cuilLimpio = _limpiarTextoFicha(asoc.cuil, '');
      const orgLimpia = _limpiarTextoFicha(asoc.organismo, 'Sin especificar');
      const domLimpio = _limpiarTextoFicha(asoc.domicilio || asoc.servicio_domicilio, 'No registrado');
      const nombreEsc = String(asoc.apellido_nombres || '').replace(/'/g, '');
      const reciboPeriodo = _limpiarTextoFicha(asoc.ultimo_recibo_periodo, '');

      // KPIs Resumen Superior (Regla 3–5–1)
      const pilaresCore = ['DNI', 'SERVICIO', 'RECIBO', 'CAJAJPER', 'BOLETIN_ER', 'LISTAS_UIF', 'RENAPER'];
      const pilaresEvaluados = pilaresCore.filter((k) => Boolean(vig[k])).length;
      const pilaresAptos = pilaresCore.filter((k) => {
        const st = String((vig[k] && vig[k].estado_resultado) || '').toUpperCase();
        return st.includes('APTO') || st.includes('APROB') || st.includes('VIGENT');
      }).length;
      const firmasFirmadas = firmasDni.filter((f) => String(f.estado || '').toUpperCase() === 'FIRMADO').length;

      const avatarFichaHtml = (typeof global.renderAvatarInkfolkSvg === 'function')
        ? global.renderAvatarInkfolkSvg(asoc.apellido_nombres || ('DNI ' + dniClean), 46)
        : '';

      const summaryHtml =
        '<div class="fv-summary-card">' +
          '<div class="fv-summary-top">' +
            '<div style="display:flex;align-items:flex-start;gap:0.75rem;flex:1 1 320px;">' +
              avatarFichaHtml +
              '<div style="flex:1;min-width:0;">' +
                '<div style="display:flex;align-items:center;gap:0.55rem;flex-wrap:wrap;">' +
                  '<h3 style="margin:0;font-size:1.15rem;font-weight:800;color:#0f172a;">' + sanitizeHTML(asoc.apellido_nombres || ('Asociado DNI ' + dniClean)) + '</h3>' +
                  _badgeEstadoFichaHtml(asoc.perfil_validacion_estado || 'PENDIENTE') +
                  '<span style="padding:2px 8px;border-radius:999px;font-size:0.7rem;font-weight:800;background:#e0e7ff;color:#1e3a8a;">Legajo Único 360°</span>' +
                '</div>' +
                '<div style="font-size:0.8rem;color:#334155;margin-top:6px;display:flex;flex-wrap:wrap;gap:0.75rem;align-items:center;">' +
                  '<span>DNI: <strong class="tabular-nums">' + sanitizeHTML(dniClean) + '</strong> <button type="button" class="drawer-360-copy-btn" onclick="navigator.clipboard&&navigator.clipboard.writeText(\'' + sanitizeHTML(dniClean) + '\');if(typeof showToast===\'function\')showToast(\'📋 DNI copiado\')" title="Copiar DNI">Copiar</button></span>' +
                  (cuilLimpio ? ('<span>CUIL: <strong class="tabular-nums">' + sanitizeHTML(cuilLimpio) + '</strong></span>') : '') +
                  '<span>Organismo: <strong>' + sanitizeHTML(orgLimpia) + '</strong></span>' +
                  '<span>Domicilio: <strong>' + sanitizeHTML(domLimpio + (asoc.localidad ? (' (' + asoc.localidad + ')') : '')) + '</strong></span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:0.45rem;align-items:center;">' +
              '<button type="button" class="audit20-btn audit20-btn--secondary" onclick="window.asociadoHub360 && window.asociadoHub360.volverListado()" title="Volver al índice general de asociados">← Volver al índice general</button>' +
              (safeDriveUrl ? ('<a href="' + safeDriveUrl + '" target="_blank" rel="noopener noreferrer" class="audit20-btn audit20-btn--secondary">Carpeta Drive ↗</a>') : '') +
              '<button type="button" data-ficha-action="eliminar" data-dni="' + sanitizeHTML(dniClean) + '" data-nombre="' + sanitizeHTML(nombreEsc) + '" class="audit20-btn audit20-btn--secondary" style="color:#be123c;border-color:#fecdd3;background:#fff1f2;" title="Eliminar ficha del padrón">Eliminar</button>' +
            '</div>' +
          '</div>' +
          '<div class="fv-kpi-row">' +
            '<div class="fv-kpi-card">' +
              '<span class="fv-kpi-label">Último Disponible</span>' +
              '<span class="fv-kpi-value tabular-nums">' + sanitizeHTML(_formatPesosAR(asoc.ultimo_disponible)) + '</span>' +
              '<div class="fv-kpi-sub"><span class="fv-periodo-badge">Período: ' + sanitizeHTML(reciboPeriodo || 'Sin recibo analizado') + '</span></div>' +
            '</div>' +
            '<div class="fv-kpi-card">' +
              '<span class="fv-kpi-label">Pilares Auditados</span>' +
              '<span id="fvKpiPilaresVal" class="fv-kpi-value tabular-nums">' + pilaresAptos + ' / ' + pilaresCore.length + ' aptos</span>' +
              '<div id="fvKpiPilaresSub" class="fv-kpi-sub">' + pilaresEvaluados + ' evaluado(s) · ' + sols.length + ' ayuda(s) económica(s)</div>' +
            '</div>' +
            '<div class="fv-kpi-card">' +
              '<span class="fv-kpi-label">Identidad y Firmas</span>' +
              '<span class="fv-kpi-value tabular-nums">' + firmasDni.length + ' gestión(es)</span>' +
              '<div class="fv-kpi-sub">' + firmasFirmadas + ' firmada(s) · ' + docsLegajo.length + ' documento(s) histórico(s)</div>' +
            '</div>' +
          '</div>' +
        '</div>';

      const actionsBarHtml =
        '<div class="fv-actions-bar" role="toolbar" aria-label="Acciones rápidas del asociado" style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">' +
          '<div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">' +
            '<button type="button" id="btnFvAccionSolicitudNueva" class="audit20-btn audit20-btn--emerald audit20-btn--lg" onclick="if(typeof abrirModalAltaSolicitudConAsociado===\'function\')abrirModalAltaSolicitudConAsociado(window._fichaAsociadoActivoCache.asociado || \'' + sanitizeHTML(dniClean) + '\')">Solicitud Nueva</button>' +
            '<button type="button" id="btnFvAccionSyncExternos" class="audit20-btn audit20-btn--navy" onclick="abrirModalSincronizarExternos360(\'' + sanitizeHTML(dniClean) + '\')">Sincronizar Datos (FEDEM / CUAD)</button>' +
            '<button type="button" id="btnFvAccionModificarDatos" class="audit20-btn audit20-btn--secondary" onclick="abrirModalEditarAsociadoUnificado(\'personales\')">Modificar Datos</button>' +
          '</div>' +
          '<div style="position:relative;display:inline-block;">' +
            '<button type="button" id="btnFvAccionHerramientas" class="audit20-btn audit20-btn--secondary" onclick="toggleMenuHerramientas360(event)" aria-haspopup="true" style="display:inline-flex;align-items:center;gap:6px;">Herramientas <span style="font-size:0.7rem;opacity:0.75;">▾</span></button>' +
            '<div id="fvHerramientasPopover" onclick="event.stopPropagation()" style="display:none;position:absolute;right:0;top:calc(100% + 6px);min-width:250px;padding:6px;border-radius:12px;background:#ffffff;border:1px solid #cbd5e1;box-shadow:0 12px 28px rgba(15,23,42,0.14);z-index:45;">' +
              '<button type="button" id="btnFvAccionAnalizarReciboFedem" onclick="toggleMenuHerramientas360();if(window.asociadoHub360 && typeof window.asociadoHub360.irEvaluacion===\'function\'){window.asociadoHub360.irEvaluacion(\'fedem\');}else if(typeof window.cambiarVistaPrincipal===\'function\'){window.cambiarVistaPrincipal(\'evaluaciones-fedem\');}" style="width:100%;text-align:left;padding:8px 10px;border:none;border-radius:8px;background:transparent;color:#0f172a;font-size:0.78rem;font-weight:600;cursor:pointer;display:flex;align-items:center;gap:8px;" onmouseover="this.style.background=\'#f1f5f9\'" onmouseout="this.style.background=\'transparent\'">Analizar Recibo (FEDEM)</button>' +
              '<button type="button" id="btnFvAccionNuevaFirma" onclick="toggleMenuHerramientas360();irAFirmasDesdeFicha(\'' + sanitizeHTML(dniClean) + '\')" style="width:100%;text-align:left;padding:8px 10px;border:none;border-radius:8px;background:transparent;color:#0f172a;font-size:0.78rem;font-weight:600;cursor:pointer;display:flex;align-items:center;gap:8px;" onmouseover="this.style.background=\'#f1f5f9\'" onmouseout="this.style.background=\'transparent\'">Nueva Validación / Firma</button>' +
              '<button type="button" id="btnFvAccionMetamapHub" onclick="toggleMenuHerramientas360();(async()=>{if(typeof window.ensureLazyModuleReady===\'function\'){await window.ensureLazyModuleReady(\'metamapHub\');}else if(typeof window.cargarModuloOnDemand===\'function\'){await window.cargarModuloOnDemand(\'metamapHub\');}if(typeof window.abrirCentroMetamapConDni===\'function\'){window.abrirCentroMetamapConDni(\'' + sanitizeHTML(dniClean) + '\');}else if(typeof window.cambiarVistaPrincipal===\'function\'){window.cambiarVistaPrincipal(\'metamap-hub\');}} )()" style="width:100%;text-align:left;padding:8px 10px;border:none;border-radius:8px;background:transparent;color:#0f172a;font-size:0.78rem;font-weight:600;cursor:pointer;display:flex;align-items:center;gap:8px;" onmouseover="this.style.background=\'#f1f5f9\'" onmouseout="this.style.background=\'transparent\'">Legajo Digital Mutual Modelo</button>' +
              '<button type="button" id="btnFvAccionDatuar" onclick="toggleMenuHerramientas360();if(typeof window.abrirConsultaDatuarAudit20===\'function\'){window.abrirConsultaDatuarAudit20(\'' + sanitizeHTML(dniClean) + '\');}else{window.open(\'https://www.datuar.com.ar/\',\'_blank\',\'noopener\');}" style="width:100%;text-align:left;padding:8px 10px;border:none;border-radius:8px;background:transparent;color:#0f172a;font-size:0.78rem;font-weight:600;cursor:pointer;display:flex;align-items:center;gap:8px;" onmouseover="this.style.background=\'#f1f5f9\'" onmouseout="this.style.background=\'transparent\'">Consultar Datuar ↗</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      const mpOrdenesCount = Array.isArray(dataMpExp && dataMpExp.ordenes_compra) ? dataMpExp.ordenes_compra.length : 0;
      let tabAct = global._fichaTabActiva360 || 'completa';
      if (tabAct === 'sidecreer' || tabAct === 'timeline') {
        global._fichaSubTabEcosistema360 = tabAct;
        tabAct = 'ecosistema';
      }
      const subTabEco = global._fichaSubTabEcosistema360 || 'ecosistema';
      const innerTabsHtml =
        '<div class="fv-inner-tabs" role="tablist" aria-label="Secciones de la ficha del asociado" style="display:flex;flex-wrap:nowrap;overflow-x:auto;gap:0.35rem;scrollbar-width:thin;">' +
          `<button type="button" role="tab" aria-selected="${tabAct === 'completa' ? 'true' : 'false'}" class="fv-inner-tab-btn${tabAct === 'completa' ? ' is-active' : ''}" data-fv-inner-tab="completa" style="white-space:nowrap;" onclick="cambiarTabFichaAsociado360('completa')">Resumen 360°</button>` +
          `<button type="button" role="tab" aria-selected="${tabAct === 'documentacion' ? 'true' : 'false'}" class="fv-inner-tab-btn${tabAct === 'documentacion' ? ' is-active' : ''}" data-fv-inner-tab="documentacion" style="white-space:nowrap;" onclick="cambiarTabFichaAsociado360('documentacion')">📄 Documentación (${docsLegajo.length})</button>` +
          `<button type="button" role="tab" aria-selected="${tabAct === 'ayudas' ? 'true' : 'false'}" class="fv-inner-tab-btn${tabAct === 'ayudas' ? ' is-active' : ''}" data-fv-inner-tab="ayudas" style="white-space:nowrap;" onclick="cambiarTabFichaAsociado360('ayudas')">💼 Ayudas Económicas (${sols.length})</button>` +
          `<button type="button" role="tab" aria-selected="${tabAct === 'mutualpay' ? 'true' : 'false'}" class="fv-inner-tab-btn${tabAct === 'mutualpay' ? ' is-active' : ''}" data-fv-inner-tab="mutualpay" style="white-space:nowrap;" onclick="cambiarTabFichaAsociado360('mutualpay')">💳 Mutual Pay (${mpOrdenesCount})</button>` +
          `<button type="button" role="tab" aria-selected="${tabAct === 'validaciones' ? 'true' : 'false'}" class="fv-inner-tab-btn${tabAct === 'validaciones' ? ' is-active' : ''}" data-fv-inner-tab="validaciones" style="white-space:nowrap;" onclick="cambiarTabFichaAsociado360('validaciones')">🛡️ Identidad y Firmas (${firmasDni.length})</button>` +
          `<button type="button" role="tab" aria-selected="${tabAct === 'ecosistema' ? 'true' : 'false'}" class="fv-inner-tab-btn${tabAct === 'ecosistema' ? ' is-active' : ''}" data-fv-inner-tab="ecosistema" style="white-space:nowrap;" onclick="cambiarTabFichaAsociado360('ecosistema')">⚡ Ecosistema y Timeline</button>` +
        '</div>';

      // PANEL 1: FICHA COMPLETA (Centro de Análisis Automático 360° + Personales | Laborales | Económicos | Bancarios)
      const grupoFamiliar = _obtenerGrupoFamiliarDeAsociado(asoc);
      const famHtml = grupoFamiliar.length > 0
        ? ('<div class="fv-family-grid">' + grupoFamiliar.map((fam) => {
            const nomF = sanitizeHTML(fam.nombre || fam.apellido_nombres || 'Familiar');
            const parF = sanitizeHTML(fam.parentesco || 'Familiar');
            const dniF = sanitizeHTML(String(fam.dni || '—'));
            const nacConEdad = sanitizeHTML(formatearFechaConEdadAR(fam.fecha_nacimiento));
            const emailF = sanitizeHTML(_limpiarTextoFicha(fam.email, '—'));
            const telF = sanitizeHTML(_limpiarTextoFicha(fam.telefono || fam.celular, '—'));
            return '<div class="fv-family-card">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;">' +
                '<strong style="font-size:0.8rem;color:#0f172a;">' + nomF + '</strong>' +
                '<span style="font-size:0.68rem;font-weight:700;padding:1px 7px;border-radius:999px;background:#e0f2fe;color:#0369a1;">' + parF + '</span>' +
              '</div>' +
              '<div style="font-size:0.74rem;color:#334155;">DNI: <strong class="tabular-nums">' + dniF + '</strong></div>' +
              '<div style="font-size:0.74rem;color:#334155;">F. Nacimiento: <strong class="tabular-nums">' + nacConEdad + '</strong></div>' +
              '<div style="font-size:0.72rem;color:#64748b;">' + emailF + ' · <span class="tabular-nums">' + telF + '</span></div>' +
            '</div>';
          }).join('') + '</div>')
        : '<div style="padding:0.65rem;border-radius:9px;background:#f8fafc;border:1px dashed #cbd5e1;font-size:0.76rem;color:#64748b;">Sin integrantes cargados en Grupo Familiar.</div>';

      const _pilarAccent360 = (estRaw) => {
        const st = String(estRaw || '').toUpperCase();
        if (st.includes('APTO') || st.includes('APROB') || st.includes('VIGENTE')) return '#059669';
        if (st.includes('OBSERV') || st.includes('PEND')) return '#d97706';
        if (st.includes('RECHAZ') || st.includes('VENCID') || st.includes('BAJA')) return '#dc2626';
        return '#cbd5e1';
      };
      const esMunicipalFicha = /MUNICIP|PARAN[AÁ]|SAN BENITO/i.test(String(orgLimpia || ''));
      const pilaresDocKeys = new Set(['SERVICIO', 'RECIBO', 'INTEGRAL']);
      const pilaresDocHtml = PILARES_CONFIG.filter((p) => pilaresDocKeys.has(p.key)).map((p) => {
        const ev = vig[p.key];
        const accent = _pilarAccent360(ev ? ev.estado_resultado : 'NO_EVALUADO');
        const fechaEv = ev && ev.created_at ? formatearFechaHoraAR(ev.created_at) : '';
        let btnAccionDoc = '';
        if (p.key === 'SERVICIO') {
          btnAccionDoc = '<button type="button" style="border:none;background:transparent;color:#135596;font-size:0.71rem;font-weight:700;cursor:pointer;padding:0;" onclick="ejecutarAnalisis360Background(\'' + sanitizeHTML(dniClean) + '\', { forzar: true, modulos: [\'servicio\'] })">Re-consultar</button>';
        } else if (p.key === 'RECIBO') {
          btnAccionDoc = esMunicipalFicha
            ? '<button type="button" style="border:none;background:transparent;color:#135596;font-size:0.71rem;font-weight:700;cursor:pointer;padding:0;" onclick="ejecutarAnalisis360Background(\'' + sanitizeHTML(dniClean) + '\', { forzar: true, modulos: [\'recibo_cuad\'] })">Re-consultar</button>'
            : '<button type="button" class="audit20-btn audit20-btn--secondary" style="padding:3px 9px;font-size:0.71rem;" onclick="if(window.asociadoHub360 && typeof window.asociadoHub360.irEvaluacion===\'function\'){window.asociadoHub360.irEvaluacion(\'fedem\');}else if(typeof window.cambiarVistaPrincipal===\'function\'){window.cambiarVistaPrincipal(\'evaluaciones-fedem\');}">Analizar recibo (FEDEM)</button>';
        }
        return '<div style="padding:0.7rem 0.85rem;border-radius:10px;border:1px solid #e2e8f0;border-left:3.5px solid ' + accent + ';background:#ffffff;display:flex;flex-direction:column;justify-content:space-between;gap:5px;">' +
          '<div>' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;">' +
              '<span style="font-size:0.76rem;font-weight:800;color:#0f172a;">' + p.icon + ' ' + sanitizeHTML(p.label) + '</span>' +
              _badgeEstadoFichaHtml(ev ? ev.estado_resultado : 'NO_EVALUADO', true) +
            '</div>' +
            '<div style="font-size:0.73rem;color:#475569;margin-top:4px;line-height:1.35;">' + sanitizeHTML(ev ? (ev.resumen || 'Validación registrada') : (p.key === 'RECIBO' && esMunicipalFicha ? 'Consultando disponible CUAD…' : 'Sin evaluación vigente')) + '</div>' +
          '</div>' +
          ((fechaEv || btnAccionDoc) ? ('<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding-top:5px;border-top:1px dashed #e2e8f0;font-size:0.68rem;color:#94a3b8;"><span class="tabular-nums">' + sanitizeHTML(fechaEv) + '</span>' + btnAccionDoc + '</div>') : '') +
        '</div>';
      }).join('');

      const bloqueAnalisisBg =
        '<div id="ficha360BgChecksWrap" class="fv-info-block" style="margin-bottom:1rem;border-color:#cbd5e1;">' +
          '<div class="fv-info-block-head" style="flex-wrap:wrap;gap:8px;">' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
              '<h4 class="fv-info-block-title" style="margin:0;">Centro de Validaciones Automáticas (360°)</h4>' +
              '<span id="ficha360BgStatusBadge" class="badge-status" style="font-size:0.7rem;padding:2px 8px;border-radius:999px;background:#eff6ff;color:#1d4ed8;font-weight:700;">Analizando en segundo plano…</span>' +
            '</div>' +
            '<button type="button" id="btnFvAccionRefrescar360" class="audit20-btn audit20-btn--secondary" style="padding:4px 10px;font-size:0.74rem;" onclick="ejecutarAnalisis360Background(\'' + sanitizeHTML(dniClean) + '\', { forzar: true })">Actualizar todo</button>' +
          '</div>' +
          '<div style="margin-top:8px;">' +
            '<div style="font-size:0.7rem;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;color:#64748b;margin-bottom:6px;">Documentos del Legajo (Auditoría IA y Extracción)</div>' +
            '<div id="ficha360DocPilaresGrid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;">' + pilaresDocHtml + '</div>' +
          '</div>' +
          '<div style="margin-top:12px;padding-top:10px;border-top:1px dashed #e2e8f0;">' +
            '<div style="font-size:0.7rem;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;color:#64748b;margin-bottom:6px;">Fuentes Oficiales y Riesgo (Segundo Plano)</div>' +
            '<div id="ficha360BgChecksGrid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;">' +
              '<div class="ui-skeleton" style="height:86px;border-radius:10px;background:#f1f5f9;"></div>' +
              '<div class="ui-skeleton" style="height:86px;border-radius:10px;background:#f1f5f9;"></div>' +
              '<div class="ui-skeleton" style="height:86px;border-radius:10px;background:#f1f5f9;"></div>' +
              '<div class="ui-skeleton" style="height:86px;border-radius:10px;background:#f1f5f9;"></div>' +
            '</div>' +
          '</div>' +
        '</div>';

      const bloquePersonales =
        '<div class="fv-info-block">' +
          '<div class="fv-info-block-head">' +
            '<h4 class="fv-info-block-title">Datos Personales y Grupo Familiar</h4>' +
            '<div style="display:flex;gap:6px;">' +
              '<button type="button" class="audit20-btn audit20-btn--secondary" style="padding:4px 10px;font-size:0.74rem;" onclick="abrirModalSincronizarExternos360(\'' + sanitizeHTML(dniClean) + '\', [\'fedem\',\'cuad\'])">Sincronizar</button>' +
              '<button type="button" class="audit20-btn audit20-btn--secondary" style="padding:4px 10px;font-size:0.74rem;" onclick="abrirModalEditarAsociadoUnificado(\'personales\')">Editar</button>' +
            '</div>' +
          '</div>' +
          '<div class="fv-info-grid">' +
            _renderInfoItem('DNI', sanitizeHTML(dniClean), true) +
            _renderInfoItem('CUIL', sanitizeHTML(cuilLimpio || '—'), true) +
            _renderInfoItem('Fecha de Nacimiento / Edad', sanitizeHTML(formatearFechaConEdadAR(asoc.fecha_nacimiento)), true) +
            _renderInfoItem('Sexo / Estado Civil', sanitizeHTML([_limpiarTextoFicha(asoc.sexo, ''), _limpiarTextoFicha(asoc.estado_civil, '')].filter(Boolean).join(' · ') || '—')) +
            _renderInfoItem('Celular / Teléfono', sanitizeHTML(_limpiarTextoFicha(asoc.celular || asoc.telefono, '—')), true) +
            _renderInfoItem('Email', sanitizeHTML(_limpiarTextoFicha(asoc.email, '—'))) +
            _renderInfoItem('Domicilio', sanitizeHTML(domLimpio + (asoc.localidad ? (' · ' + asoc.localidad) : ''))) +
            _renderInfoItem('DNI Ejemplar / Emisión / Vigencia', sanitizeHTML([
              asoc.dni_ejemplar ? ('Ej. ' + asoc.dni_ejemplar) : '',
              asoc.dni_fecha_emision ? ('Em. ' + formatearFechaAR(asoc.dni_fecha_emision)) : '',
              asoc.dni_vigencia_hasta ? ('Vig. ' + formatearFechaAR(asoc.dni_vigencia_hasta)) : ''
            ].filter(Boolean).join(' · ') || '—'), true) +
          '</div>' +
          '<div style="margin-top:0.5rem;padding-top:0.65rem;border-top:1px dashed #e2e8f0;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem;">' +
              '<span style="font-size:0.77rem;font-weight:800;color:#0f2744;">Grupo Familiar (' + grupoFamiliar.length + ')</span>' +
              '<button type="button" style="border:none;background:transparent;color:#135596;font-size:0.74rem;font-weight:700;cursor:pointer;" onclick="abrirModalEditarAsociadoUnificado(\'personales\')">Gestionar familiares</button>' +
            '</div>' +
            famHtml +
          '</div>' +
        '</div>';

      const bloqueLaborales =
        '<div class="fv-info-block">' +
          '<div class="fv-info-block-head">' +
            '<h4 class="fv-info-block-title">Datos Laborales</h4>' +
            '<div style="display:flex;gap:6px;">' +
              '<button type="button" class="audit20-btn audit20-btn--secondary" style="padding:4px 10px;font-size:0.74rem;" onclick="abrirModalSincronizarExternos360(\'' + sanitizeHTML(dniClean) + '\', [\'fedem\',\'cuad\'])">Sincronizar</button>' +
              '<button type="button" class="audit20-btn audit20-btn--secondary" style="padding:4px 10px;font-size:0.74rem;" onclick="abrirModalEditarAsociadoUnificado(\'laborales\')">Editar</button>' +
            '</div>' +
          '</div>' +
          '<div class="fv-info-grid">' +
            _renderInfoItem('Organismo Empleador', sanitizeHTML(orgLimpia)) +
            _renderInfoItem('Condición', sanitizeHTML(_limpiarTextoFicha(asoc.condicion, '—'))) +
            _renderInfoItem('N° Legajo', sanitizeHTML(_limpiarTextoFicha(asoc.legajo, '—')), true) +
            _renderInfoItem('Cargo', sanitizeHTML(_limpiarTextoFicha(asoc.cargo, '—'))) +
            _renderInfoItem('Dependencia / Lugar', sanitizeHTML(_limpiarTextoFicha(asoc.dependencia || asoc.dependencia_laboral, '—'))) +
            _renderInfoItem('Fecha de Ingreso', sanitizeHTML(formatearFechaAR(asoc.fecha_ingreso_laboral)), true) +
            _renderInfoItem('Antigüedad', sanitizeHTML(_limpiarTextoFicha(asoc.antiguedad, '—'))) +
            _renderInfoItem('Situación de Revista', sanitizeHTML(_limpiarTextoFicha(asoc.situacion_revista, '—'))) +
          '</div>' +
        '</div>';

      const bloqueEconomicos =
        '<div class="fv-info-block">' +
          '<div class="fv-info-block-head">' +
            '<h4 class="fv-info-block-title">Datos Económicos y Crediticios</h4>' +
            '<button type="button" class="audit20-btn audit20-btn--secondary" style="padding:4px 10px;font-size:0.74rem;" onclick="abrirModalEditarAsociadoUnificado(\'economicos\')">Editar</button>' +
          '</div>' +
          '<div style="padding:0.5rem 0.75rem;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;font-size:0.78rem;font-weight:700;">' +
            'Período del recibo analizado: <span>' + sanitizeHTML(reciboPeriodo || 'Sin recibo analizado aún') + '</span>' +
          '</div>' +
          '<div class="fv-info-grid">' +
            _renderInfoItem('Último Disponible', sanitizeHTML(_formatPesosAR(asoc.ultimo_disponible)), true) +
            _renderInfoItem('Cuota Segura Estimada', sanitizeHTML(_formatPesosAR(asoc.ultima_cuota_segura)), true) +
            _renderInfoItem('Último Sueldo Líquido', sanitizeHTML(_formatPesosAR(asoc.ultimo_sueldo_liquido)), true) +
            _renderInfoItem('Último Sueldo Bruto', sanitizeHTML(_formatPesosAR(asoc.ultimo_sueldo_bruto)), true) +
            _renderInfoItem('CajaJper', '<span id="fvEcoCajajperVal">' + sanitizeHTML(_etiquetaEstadoHumano(asoc.cajajper_estado)) + '</span>') +
            _renderInfoItem('Boletín Oficial ER', '<span id="fvEcoBoletinVal">' + sanitizeHTML(_etiquetaEstadoHumano(asoc.boletin_estado)) + '</span>') +
          '</div>' +
        '</div>';

      const tieneSidecreer = Boolean(asoc.tarjeta_sidecreer_numero || asoc.tarjeta_sidecreer_vencimiento || asoc.tarjeta_sidecreer_cvv || asoc.tarjeta_sidecreer_titular);
      const bloqueBancarios =
        '<div class="fv-info-block">' +
          '<div class="fv-info-block-head">' +
            '<h4 class="fv-info-block-title">Datos Bancarios y Tarjeta Sidecreer</h4>' +
            '<div style="display:flex;gap:6px;">' +
              '<button type="button" class="audit20-btn audit20-btn--secondary" style="padding:4px 10px;font-size:0.74rem;" onclick="abrirModalSincronizarExternos360(\'' + sanitizeHTML(dniClean) + '\', [\'fedem\'])">Sincronizar</button>' +
              '<button type="button" class="audit20-btn audit20-btn--secondary" style="padding:4px 10px;font-size:0.74rem;" onclick="abrirModalEditarAsociadoUnificado(\'bancarios\')">Editar</button>' +
            '</div>' +
          '</div>' +
          '<div class="fv-info-grid">' +
            _renderInfoItem('Banco', sanitizeHTML(_limpiarTextoFicha(asoc.banco, '—'))) +
            _renderInfoItem('Tipo de Cuenta', sanitizeHTML(_limpiarTextoFicha(asoc.tipo_cuenta, '—'))) +
            _renderInfoItem('N° de Cuenta', sanitizeHTML(_limpiarTextoFicha(asoc.nro_cuenta, '—')), true) +
            _renderInfoItem('CBU', sanitizeHTML(_limpiarTextoFicha(asoc.cbu, '—')), true) +
            _renderInfoItem('Alias CBU', sanitizeHTML(_limpiarTextoFicha(asoc.alias, '—'))) +
          '</div>' +
          '<div class="fv-sidecreer-card">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.45rem;">' +
              '<span style="font-size:0.78rem;font-weight:800;color:#9a3412;">Datos de Tarjeta Sidecreer</span>' +
              '<button type="button" style="border:none;background:transparent;color:#9a3412;font-size:0.73rem;font-weight:700;cursor:pointer;" onclick="abrirModalEditarAsociadoUnificado(\'bancarios\')">' + (tieneSidecreer ? 'Editar tarjeta' : 'Cargar Sidecreer') + '</button>' +
            '</div>' +
            '<div class="fv-info-grid">' +
              _renderInfoItem('Nro de Tarjeta', sanitizeHTML(_limpiarTextoFicha(asoc.tarjeta_sidecreer_numero, '—')), true) +
              _renderInfoItem('Fecha de Vencimiento', sanitizeHTML(_limpiarTextoFicha(asoc.tarjeta_sidecreer_vencimiento, '—')), true) +
              _renderInfoItem('Código de Seguridad', sanitizeHTML(_limpiarTextoFicha(asoc.tarjeta_sidecreer_cvv, '—')), true) +
              _renderInfoItem('Titular', sanitizeHTML(_limpiarTextoFicha(asoc.tarjeta_sidecreer_titular, '—'))) +
            '</div>' +
          '</div>' +
        '</div>';

      const panelCompletaHtml =
        `<div data-fv-inner-panel="completa" style="display:${tabAct === 'completa' ? 'block' : 'none'};">` +
          bloqueAnalisisBg +
          '<div class="fv-blocks-grid">' + bloquePersonales + bloqueLaborales + bloqueEconomicos + bloqueBancarios + '</div>' +
        '</div>';

      // PANEL 2: AYUDAS ECONÓMICAS (Gestiones con Ver Ficha Completa idéntica a Gestiones / Red Comercial)
      const solsHtml = sols.length > 0
        ? sols.map(s => {
            const solId = String(s.id || s.id_definitivo || s.id_provisorio || '').trim();
            const safeId = solId.replace(/'/g, "\\'");
            const expDisplay = s.id_definitivo || s.id_provisorio || String(s.id || '').slice(0, 8);
            const expKeys = [s.id_definitivo, s.id_provisorio, s.id].filter(Boolean).map(v => String(v).trim().toUpperCase());
            const firmaVin = firmasDni.find(fm => fm.expediente_id && expKeys.includes(String(fm.expediente_id).trim().toUpperCase()));
            return '<tr style="border-bottom:1px solid #f1f5f9;">' +
              '<td style="padding:0.6rem 0.75rem;font-weight:800;color:#0f172a;" class="tabular-nums">' + sanitizeHTML(expDisplay) + '</td>' +
              '<td style="padding:0.6rem 0.75rem;color:#334155;">' + sanitizeHTML(sCapitalize(s.linea_ayuda || '—')) + '</td>' +
              '<td style="padding:0.6rem 0.75rem;font-weight:700;color:#0f172a;" class="tabular-nums">' + sanitizeHTML(_formatPesosAR(s.monto_solicitado || 0)) + ' <span style="font-weight:500;color:#64748b;">(' + sanitizeHTML(String(s.cuotas_pactadas || 0)) + ' ctas)</span></td>' +
              '<td style="padding:0.6rem 0.75rem;">' + _badgeEstadoFichaHtml(s.estado || 'INGRESADO', true) + '</td>' +
              '<td style="padding:0.6rem 0.75rem;color:#475569;" class="tabular-nums">' + sanitizeHTML(formatearFechaAR(s.created_at)) + '</td>' +
              '<td style="padding:0.6rem 0.75rem;">' + (firmaVin ? _badgeEstadoFichaHtml(firmaVin.estado || 'PENDIENTE', true) : '<span style="font-size:11px;color:#94a3b8;">Sin firma</span>') + '</td>' +
              '<td style="padding:0.6rem 0.75rem;text-align:right;">' +
                (safeId ? '<button type="button" onclick="if(typeof verFichaCompleta===\'function\'){verFichaCompleta(\'' + safeId + '\');}" style="padding:5px 10px;border-radius:8px;border:1px solid #bfdbfe;background:#eff6ff;color:#1d4ed8;font-size:0.73rem;font-weight:700;cursor:pointer;">Ver Ficha Completa</button>' : '—') +
              '</td>' +
            '</tr>';
          }).join('')
        : '<tr><td colspan="7" style="padding:1.25rem;color:#64748b;text-align:center;font-size:0.8rem;">No hay ayudas económicas registradas para este asociado.</td></tr>';

      const panelAyudasHtml =
        `<div data-fv-inner-panel="ayudas" style="display:${tabAct === 'ayudas' ? 'block' : 'none'};">` +
          '<div class="fv-info-block">' +
            '<div class="fv-info-block-head">' +
              '<h4 class="fv-info-block-title">Historial de Ayudas Económicas (' + sols.length + ')</h4>' +
              '<button type="button" class="audit20-btn audit20-btn--emerald" onclick="if(typeof abrirModalAltaSolicitudConAsociado===\'function\')abrirModalAltaSolicitudConAsociado(window._fichaAsociadoActivoCache.asociado || \'' + sanitizeHTML(dniClean) + '\')">Solicitud Nueva</button>' +
            '</div>' +
            '<div style="overflow-x:auto;">' +
              '<table style="width:100%;border-collapse:collapse;font-size:0.79rem;text-align:left;">' +
                '<thead style="background:#f8fafc;border-bottom:1px solid #e2e8f0;color:#475569;font-size:11px;text-transform:uppercase;"><tr><th style="padding:0.55rem 0.75rem;">Expediente</th><th style="padding:0.55rem 0.75rem;">Línea</th><th style="padding:0.55rem 0.75rem;">Monto / Cuotas</th><th style="padding:0.55rem 0.75rem;">Estado</th><th style="padding:0.55rem 0.75rem;">Fecha</th><th style="padding:0.55rem 0.75rem;">Validación</th><th style="padding:0.55rem 0.75rem;text-align:right;">Detalle</th></tr></thead>' +
                '<tbody>' + solsHtml + '</tbody>' +
              '</table>' +
            '</div>' +
          '</div>' +
        '</div>';

      // PANEL 3: DOCUMENTACIÓN & AUDITORÍA IA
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
        return '<div style="padding:0.75rem 0.9rem;border-radius:11px;border:1px solid #e2e8f0;border-left:3.5px solid ' + accent + ';background:#ffffff;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;">' +
            '<span style="font-size:0.75rem;font-weight:800;color:#0f172a;">' + p.icon + ' ' + sanitizeHTML(p.label) + '</span>' +
            _badgeEstadoFichaHtml(ev ? ev.estado_resultado : 'NO_EVALUADO', true) +
          '</div>' +
          '<div style="font-size:0.73rem;color:#64748b;margin-top:5px;line-height:1.35;">' + sanitizeHTML(ev ? (ev.resumen || 'Validación registrada') : 'Sin evaluación vigente') + '</div>' +
        '</div>';
      }).join('');

      const carpAsociadoFallback = _safeUrl(asoc && (asoc.carpeta_drive_url || asoc.carpetaDriveUrl));
      const docsRowsHtml = docsLegajo.length > 0
        ? docsLegajo.map((docItem, docIdx) => {
            const docUrl = _safeUrl(docItem.drive_url || docItem.url);
            const docFileId = String(docItem.drive_file_id || docItem.file_id || docItem.fileId || '').trim();
            const esUuidDb = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(docItem.id || '').trim());
            const tieneArchivo = Boolean(docUrl || docFileId || docItem.dataUrl);
            const puedeAuditar = Boolean(tieneArchivo || esUuidDb);
            const tieneAuditoria = Boolean(docItem.auditoria_json && typeof docItem.auditoria_json === 'object');
            const estadoMostrar = String(docItem.auditoria_estado || docItem.estado || 'VERIFICADO').toUpperCase();
            const riesgoForense = String(docItem.auditoria_riesgo_forense || (docItem.auditoria_json && docItem.auditoria_json.forense && docItem.auditoria_json.forense.nivel_riesgo) || '').toUpperCase();
            const badgeForenseHtml = riesgoForense === 'ALTO'
              ? '<span title="Riesgo forense alto detectado" style="display:inline-flex;align-items:center;margin-left:4px;padding:1px 6px;border-radius:9999px;font-size:10px;font-weight:700;background:#fff1f2;color:#9f1239;border:1px solid #fecdd3;white-space:nowrap;">Forense Alto</span>'
              : (riesgoForense === 'MEDIO'
                  ? '<span title="Riesgo forense medio detectado" style="display:inline-flex;align-items:center;margin-left:4px;padding:1px 6px;border-radius:9999px;font-size:10px;font-weight:700;background:#fffbeb;color:#92400e;border:1px solid #fde68a;white-space:nowrap;">Forense Medio</span>'
                  : '');
            const carpetaFallback = _safeUrl(docItem.carpeta_drive_url) || carpAsociadoFallback;
            const expVinc = _limpiarTextoFicha(docItem.expediente_id, 'Sin asignar (General)');
            const fechaDocTxt = formatearFechaAR(docItem.created_at);
            const btnAuditarHtml = puedeAuditar
              ? (tieneAuditoria
                  ? '<button type="button" onclick="verAuditoriaDocumentoFicha360(' + docIdx + ')" title="Ver dictamen completo de auditoría individual" style="padding:4px 9px;border-radius:7px;border:1px solid #0f2744;background:#0f2744;color:#ffffff;font-size:0.71rem;font-weight:700;cursor:pointer;">Ver Auditoría</button>'
                  : '<button type="button" onclick="auditarDocumentoIndividualFicha360(' + docIdx + ')" title="Auditar documento (forense, vigencia, cruce Ficha 360° y fuentes externas)" style="padding:4px 9px;border-radius:7px;border:1px solid #135596;background:#135596;color:#ffffff;font-size:0.71rem;font-weight:700;cursor:pointer;">Auditar</button>')
              : '';
            const accionesHtml = (tieneArchivo || puedeAuditar)
              ? (
                  '<div style="display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;justify-content:flex-end;">' +
                    btnAuditarHtml +
                    (tieneArchivo ? '<button type="button" onclick="previsualizarDocumentoFicha360(' + docIdx + ')" title="Vista previa online sin descargar" style="padding:4px 8px;border-radius:7px;border:1px solid #bfdbfe;background:#eff6ff;color:#1d4ed8;font-size:0.71rem;font-weight:700;cursor:pointer;">Ver</button>' : '') +
                    (tieneArchivo ? '<button type="button" onclick="descargarDocumentoFicha360(' + docIdx + ')" title="Descargar archivo" style="padding:4px 8px;border-radius:7px;border:1px solid #cbd5e1;background:#ffffff;color:#0f172a;font-size:0.71rem;font-weight:700;cursor:pointer;">Descargar</button>' : '') +
                    (docUrl ? ('<a href="' + docUrl + '" target="_blank" rel="noopener noreferrer" title="Abrir en Google Drive" style="padding:4px 7px;border-radius:7px;border:1px solid #e2e8f0;background:#f8fafc;color:#475569;font-size:0.71rem;font-weight:700;text-decoration:none;">↗</a>') : '') +
                  '</div>'
                )
              : (carpetaFallback
                  ? ('<a href="' + carpetaFallback + '" target="_blank" rel="noopener noreferrer" title="Abrir carpeta del legajo en Drive" style="padding:4px 8px;border-radius:7px;border:1px solid #e2e8f0;background:#f8fafc;color:#475569;font-size:0.71rem;font-weight:600;text-decoration:none;">Carpeta ↗</a>')
                  : '<span style="font-size:11px;color:#64748b;">En legajo</span>');
            return '<tr data-doc-row-idx="' + docIdx + '" style="border-bottom:1px solid #f1f5f9;">' +
              '<td style="padding:0.55rem 0.75rem;font-weight:700;color:#0f172a;">' + sanitizeHTML(docItem.tipo_documento || 'DOCUMENTO') + '</td>' +
              '<td style="padding:0.55rem 0.75rem;font-family:monospace;font-size:0.74rem;color:#1e40af;word-break:break-all;">' + sanitizeHTML(docItem.nombre_archivo || 'ARCHIVO.PDF') + '</td>' +
              '<td style="padding:0.55rem 0.75rem;color:#475569;">' + sanitizeHTML(docItem.origen || 'Carga Ficha') + '</td>' +
              '<td style="padding:0.55rem 0.75rem;color:#334155;" class="tabular-nums">' + sanitizeHTML(expVinc) + '</td>' +
              '<td style="padding:0.55rem 0.75rem;color:#475569;" class="tabular-nums">' + sanitizeHTML(fechaDocTxt) + '</td>' +
              '<td style="padding:0.55rem 0.75rem;">' + _badgeEstadoFichaHtml(estadoMostrar, true) + badgeForenseHtml + '</td>' +
              '<td style="padding:0.55rem 0.75rem;text-align:right;white-space:nowrap;">' + accionesHtml + '</td>' +
            '</tr>';
          }).join('')
        : '<tr><td colspan="7" style="padding:1.15rem;color:#64748b;text-align:center;font-size:0.79rem;">Todavía no hay documentación histórica registrada. Hacé clic en «Nueva Documentación» para agregar archivos.</td></tr>';

      const mostrarJsonTecnico = _esAdminActual();
      const timelineHtml = hist.length > 0
        ? hist.map(ev => {
            const alertas = Array.isArray(ev.alertas_json) ? ev.alertas_json : [];
            const fechaTxt = formatearFechaHoraAR(ev.created_at);
            const badgeVig = ev.es_vigente
              ? '<span style="padding:1px 7px;border-radius:9999px;font-size:10px;font-weight:700;background:#dbeafe;color:#1e40af;border:1px solid #93c5fd;">Vigente</span>'
              : '<span style="padding:1px 7px;border-radius:9999px;font-size:10px;font-weight:600;background:#f1f5f9;color:#64748b;border:1px solid #cbd5e1;">Histórico</span>';
            const jsonBlock = mostrarJsonTecnico
              ? ('<details style="margin-top:6px;"><summary style="font-size:11px;color:#135596;font-weight:600;cursor:pointer;">Ver detalle técnico (Admin)</summary><pre style="margin-top:4px;padding:0.5rem;border-radius:8px;background:#0f172a;color:#e2e8f0;font-size:10px;max-height:180px;overflow:auto;">' + sanitizeHTML(JSON.stringify(ev.datos_extraidos_json || {}, null, 2)) + '</pre></details>')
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
                  '<span class="tabular-nums" style="font-size:11px;color:#64748b;">' + sanitizeHTML(fechaTxt) + (ev.analista_nombre ? (' · ' + sanitizeHTML(ev.analista_nombre)) : '') + '</span>' +
                  (evSafeExpId ? '<button type="button" onclick="if(typeof verFichaCompleta===\'function\'){verFichaCompleta(\'' + evSafeExpId + '\');}" style="padding:2px 8px;border-radius:7px;border:1px solid #bfdbfe;background:#eff6ff;color:#1d4ed8;font-size:0.7rem;font-weight:700;cursor:pointer;">Ver Ficha</button>' : '') +
                '</div>' +
              '</div>' +
              (ev.resumen ? ('<div style="font-size:0.76rem;color:#334155;margin-top:4px;">' + sanitizeHTML(ev.resumen) + '</div>') : '') +
              (alertas.length > 0 ? ('<ul style="margin:4px 0 0 1.1rem;padding:0;font-size:0.73rem;color:#9f1239;">' + alertas.map(a => '<li>' + sanitizeHTML(a) + '</li>').join('') + '</ul>') : '') +
              jsonBlock +
            '</div>';
          }).join('')
        : '<div style="padding:0.9rem;border-radius:10px;background:#f8fafc;border:1px dashed #e2e8f0;color:#64748b;font-size:0.77rem;text-align:center;">Aún no hay validaciones de Auditoría IA registradas en el historial.</div>';

      const panelDocumentacionHtml =
        `<div data-fv-inner-panel="documentacion" style="display:${tabAct === 'documentacion' ? 'block' : 'none'};">` +
          '<div class="fv-info-block" style="margin-bottom:1rem;">' +
            '<div class="fv-info-block-head">' +
              '<h4 class="fv-info-block-title">Historial Completo de Documentación Cargada (' + docsLegajo.length + ')</h4>' +
              '<div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;">' +
                '<button type="button" id="btnSyncDriveLegajo360" class="audit20-btn audit20-btn--ghost" onclick="sincronizarDocumentosDriveFicha360(\'' + sanitizeHTML(dniClean) + '\')" title="Buscar en las carpetas de Drive y vincular enlaces faltantes">Sincronizar Drive</button>' +
                '<button type="button" class="audit20-btn audit20-btn--emerald" onclick="abrirModalSubirDocumentoAsociado(\'libre\')">Nueva Documentación</button>' +
              '</div>' +
            '</div>' +
            '<div style="overflow-x:auto;max-height:360px;overflow-y:auto;">' +
              '<table style="width:100%;border-collapse:collapse;font-size:0.78rem;text-align:left;">' +
                '<thead style="background:#f8fafc;border-bottom:1px solid #e2e8f0;color:#475569;font-size:11px;text-transform:uppercase;position:sticky;top:0;"><tr><th style="padding:0.55rem 0.75rem;">Tipo</th><th style="padding:0.55rem 0.75rem;">Nombre Archivo (Drive)</th><th style="padding:0.55rem 0.75rem;">Origen</th><th style="padding:0.55rem 0.75rem;">Expediente</th><th style="padding:0.55rem 0.75rem;">Fecha</th><th style="padding:0.55rem 0.75rem;">Estado</th><th style="padding:0.55rem 0.75rem;text-align:right;">Archivo</th></tr></thead>' +
                '<tbody>' + docsRowsHtml + '</tbody>' +
              '</table>' +
            '</div>' +
          '</div>' +
          '<details class="ui-accordion" open>' +
            '<summary>Bitácora Histórica de Auditoría IA (' + hist.length + ')</summary>' +
            '<div class="ui-accordion-body"><div style="max-height:340px;overflow-y:auto;padding-right:4px;">' + timelineHtml + '</div></div>' +
          '</details>' +
        '</div>';

      // PANEL 4: VALIDACIONES DE IDENTIDAD (eKYC & Firmas AMMER + Vincular a Expediente)
      const firmasDniHtml = firmasDni.length > 0
        ? firmasDni.map(fm => {
            const fid = String(fm.id || '').trim().replace(/'/g, "\\'");
            const estF = String(fm.estado || 'PENDIENTE').toUpperCase();
            const ekF = fm.ekyc_resumen || null;
            const scF = fm.score_riesgo_consolidado || (ekF && ekF.score_riesgo_consolidado) || null;
            const scBadge = (scF && scF.confianza_pct != null)
              ? `<span style="padding:2px 7px;border-radius:999px;font-size:0.7rem;font-weight:700;background:${scF.confianza_pct >= 85 ? '#dcfce7' : (scF.confianza_pct >= 65 ? '#fef3c7' : '#fee2e2')};color:${scF.confianza_pct >= 85 ? '#166534' : (scF.confianza_pct >= 65 ? '#92400e' : '#b91c1c')};">🛡️ ${scF.confianza_pct}/100</span>`
              : '';
            const fechaF = formatearFechaHoraAR(fm.firmado_en || fm.created_at);
            const nomDocEsc = String(fm.plantilla_nombre || 'Validación eKYC').replace(/'/g, '');
            const expCur = String(fm.expediente_id || '').trim();
            return '<tr style="border-bottom:1px solid #f1f5f9;">' +
              '<td style="padding:0.55rem 0.75rem;font-weight:700;color:#0f172a;">' + sanitizeHTML(fm.plantilla_nombre || 'Documento / Validación AMMER') + '</td>' +
              '<td style="padding:0.55rem 0.75rem;color:#334155;" class="tabular-nums">' + (expCur ? sanitizeHTML(expCur) : '<span style="font-size:11px;color:#94a3b8;">Sin vincular</span>') + '</td>' +
              '<td style="padding:0.55rem 0.75rem;">' + _badgeEstadoFichaHtml(estF, true) + ' ' + scBadge + '</td>' +
              '<td style="padding:0.55rem 0.75rem;color:#64748b;" class="tabular-nums">' + sanitizeHTML(fechaF) + '</td>' +
              '<td style="padding:0.55rem 0.75rem;text-align:right;white-space:nowrap;">' +
                (fid ? `<button type="button" onclick="abrirModalVincularValidacionExpediente('${fid}','${sanitizeHTML(nomDocEsc)}','${sanitizeHTML(expCur)}')" style="padding:4px 9px;border-radius:7px;border:1px solid #cbd5e1;background:#f8fafc;color:#334155;font-size:0.72rem;font-weight:700;cursor:pointer;margin-right:4px;">Vincular</button>` : '') +
                (fid ? `<button type="button" onclick="(async()=>{if(typeof window.ensureLazyModuleReady==='function'){await window.ensureLazyModuleReady('firmas');}if(typeof window.abrirFichaSolicitudFirma==='function'){window.abrirFichaSolicitudFirma('${fid}');}})()" style="padding:4px 9px;border-radius:7px;border:1px solid #bfdbfe;background:#eff6ff;color:#1d4ed8;font-size:0.72rem;font-weight:700;cursor:pointer;">Ver Ficha Validación</button>` : '—') +
              '</td>' +
            '</tr>';
          }).join('')
        : '<tr><td colspan="5" style="padding:1.15rem;color:#64748b;text-align:center;font-size:0.79rem;">No hay validaciones de identidad / Firmas AMMER para este DNI.</td></tr>';

      const idCaps360 = (data && data.identidad_capturas && typeof data.identidad_capturas === 'object') ? data.identidad_capturas : {};
      const toDataUri360 = (b64, mime) => !b64 ? '' : (String(b64).startsWith('data:') ? b64 : ('data:' + mime + ';base64,' + b64));
      const fotoOrig360 = toDataUri360(idCaps360.recorte_foto_dni_b64, 'image/jpeg');
      const fotoEnh360 = toDataUri360(idCaps360.recorte_foto_dni_mejorada_b64, 'image/jpeg');
      const firmaAisl360 = toDataUri360(idCaps360.recorte_firma_dni_b64, 'image/png');
      const firmaOrig360 = toDataUri360(idCaps360.recorte_firma_dni_original_b64, 'image/jpeg');
      const tieneCaps360 = Boolean(fotoOrig360 || firmaAisl360 || firmaOrig360);

      const capturasIdentidad360Html = tieneCaps360
        ? ('<div class="fv-info-block" style="margin-bottom:1rem;">' +
            '<div class="fv-info-block-head">' +
              '<h4 class="fv-info-block-title">Capturas Biométricas del DNI Guardadas Online (Foto y Firma · 2 Modos)</h4>' +
              (idCaps360.origen ? ('<span style="font-size:0.7rem;color:#64748b;">Origen: <strong>' + sanitizeHTML(idCaps360.origen) + '</strong>' + (idCaps360.actualizado_en ? (' · ' + sanitizeHTML(formatearFechaHoraAR(idCaps360.actualizado_en))) : '') + '</span>') : '') +
            '</div>' +
            '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:0.75rem;">' +
              (fotoOrig360
                ? ('<div data-audit20-foto-card="1" data-src-orig="' + sanitizeHTML(fotoOrig360) + '" data-src-enh="' + sanitizeHTML(fotoEnh360) + '" style="background:var(--bg-elevated,#fff);border:1px solid var(--border-color,#e2e8f0);border-radius:12px;padding:0.75rem;display:flex;flex-direction:column;gap:0.45rem;">' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">' +
                      '<span style="font-size:0.77rem;font-weight:800;color:var(--color-primary,#0f2744);">Foto del Titular (DNI)</span>' +
                      '<button type="button" data-audit20-zoom-btn="1" data-audit20-zoom-title="🪪 Foto del Titular (DNI · Original)" onclick="var img=this.closest(\'[data-audit20-foto-card]\').querySelector(\'img[data-audit20-foto-img]\');if(img&&typeof window.abrirZoomCapturaDniAudit20===\'function\'){window.abrirZoomCapturaDniAudit20(img.src,this.getAttribute(\'data-audit20-zoom-title\'));}else if(img){window.open(img.src,\'_blank\');}" style="padding:2px 8px;border-radius:7px;border:1px solid #cbd5e1;background:#f8fafc;color:#0f2744;font-size:11px;font-weight:700;cursor:pointer;">Ampliar</button>' +
                    '</div>' +
                    (fotoEnh360
                      ? ('<div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">' +
                          '<button type="button" data-audit20-foto-mode="original" onclick="if(typeof window.alternarModoFotoDniAudit20===\'function\'){window.alternarModoFotoDniAudit20(this,\'original\');}else{var c=this.closest(\'[data-audit20-foto-card]\');var im=c&&c.querySelector(\'img[data-audit20-foto-img]\');if(im)im.src=c.getAttribute(\'data-src-orig\');}" style="padding:2px 8px;border-radius:7px;border:1px solid #0f2744;background:#0f2744;color:#fff;font-size:10.5px;font-weight:700;cursor:pointer;">Original</button>' +
                          '<button type="button" data-audit20-foto-mode="mejorada" onclick="if(typeof window.alternarModoFotoDniAudit20===\'function\'){window.alternarModoFotoDniAudit20(this,\'mejorada\');}else{var c=this.closest(\'[data-audit20-foto-card]\');var im=c&&c.querySelector(\'img[data-audit20-foto-img]\');if(im)im.src=c.getAttribute(\'data-src-enh\');}" style="padding:2px 8px;border-radius:7px;border:1px solid #cbd5e1;background:#f1f5f9;color:#334155;font-size:10.5px;font-weight:700;cursor:pointer;">Mejorada</button>' +
                        '</div>')
                      : '') +
                    '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:9px;padding:0.35rem;display:flex;align-items:center;justify-content:center;height:155px;">' +
                      '<img data-audit20-foto-img="1" src="' + fotoOrig360 + '" alt="Foto DNI" style="max-width:100%;max-height:100%;object-fit:contain;border-radius:6px;cursor:pointer;" onclick="if(typeof window.abrirZoomCapturaDniAudit20===\'function\'){window.abrirZoomCapturaDniAudit20(this.src,\'🪪 Foto del Titular (DNI)\');}"/>' +
                    '</div>' +
                  '</div>')
                : '') +
              ((firmaAisl360 || firmaOrig360)
                ? ((() => {
                    const defAisl = Boolean(firmaAisl360);
                    const srcInit = defAisl ? firmaAisl360 : firmaOrig360;
                    const titInit = defAisl ? '✒️ Firma del DNI (✒️ Modo Firma Aislada)' : '✒️ Firma del DNI (📷 Modo Original)';
                    return '<div data-audit20-firma-card="1" data-src-orig="' + sanitizeHTML(firmaOrig360) + '" data-src-aislada="' + sanitizeHTML(firmaAisl360) + '" style="background:var(--bg-elevated,#fff);border:1px solid var(--border-color,#e2e8f0);border-radius:12px;padding:0.75rem;display:flex;flex-direction:column;gap:0.45rem;">' +
                      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">' +
                        '<span style="font-size:0.77rem;font-weight:800;color:var(--color-primary,#0f2744);">Firma del DNI</span>' +
                        '<button type="button" data-audit20-zoom-btn="1" data-audit20-zoom-src="' + sanitizeHTML(srcInit) + '" data-audit20-zoom-title="' + sanitizeHTML(titInit) + '" onclick="var c=this.closest(\'[data-audit20-firma-card]\');var img=c&&c.querySelector(\'img[data-audit20-firma-img]\');var src=(img&&img.src)||this.getAttribute(\'data-audit20-zoom-src\');if(src&&typeof window.abrirZoomCapturaDniAudit20===\'function\'){window.abrirZoomCapturaDniAudit20(src,this.getAttribute(\'data-audit20-zoom-title\'));}else if(src){window.open(src,\'_blank\');}" style="padding:2px 8px;border-radius:7px;border:1px solid #cbd5e1;background:#f8fafc;color:#0f2744;font-size:11px;font-weight:700;cursor:pointer;">Ampliar</button>' +
                      '</div>' +
                      '<div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">' +
                        (firmaOrig360 ? ('<button type="button" data-audit20-firma-mode="original" onclick="if(typeof window.alternarModoFirmaDniAudit20===\'function\'){window.alternarModoFirmaDniAudit20(this,\'original\');}else{var c=this.closest(\'[data-audit20-firma-card]\');var im=c&&c.querySelector(\'img[data-audit20-firma-img]\');if(im)im.src=c.getAttribute(\'data-src-orig\');}" style="padding:2px 8px;border-radius:7px;border:1px solid ' + (!defAisl ? '#0f2744' : '#cbd5e1') + ';background:' + (!defAisl ? '#0f2744' : '#f1f5f9') + ';color:' + (!defAisl ? '#fff' : '#334155') + ';font-size:10.5px;font-weight:700;cursor:pointer;">Modo Original</button>') : '') +
                        (firmaAisl360 ? ('<button type="button" data-audit20-firma-mode="aislada" onclick="if(typeof window.alternarModoFirmaDniAudit20===\'function\'){window.alternarModoFirmaDniAudit20(this,\'aislada\');}else{var c=this.closest(\'[data-audit20-firma-card]\');var im=c&&c.querySelector(\'img[data-audit20-firma-img]\');if(im)im.src=c.getAttribute(\'data-src-aislada\');}" style="padding:2px 8px;border-radius:7px;border:1px solid ' + (defAisl ? '#0f2744' : '#cbd5e1') + ';background:' + (defAisl ? '#0f2744' : '#f1f5f9') + ';color:' + (defAisl ? '#fff' : '#334155') + ';font-size:10.5px;font-weight:700;cursor:pointer;">Modo Firma Aislada</button>') : '') +
                      '</div>' +
                      '<div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:9px;padding:0.35rem;display:flex;align-items:center;justify-content:center;height:155px;">' +
                        '<img data-audit20-firma-img="1" src="' + srcInit + '" alt="Firma DNI" style="max-width:100%;max-height:100%;object-fit:contain;border-radius:6px;cursor:pointer;" onclick="if(typeof window.abrirZoomCapturaDniAudit20===\'function\'){window.abrirZoomCapturaDniAudit20(this.src,\'✒️ Firma del DNI\');}"/>' +
                      '</div>' +
                    '</div>';
                  })())
                : '') +
            '</div>' +
          '</div>')
        : '';

      const panelValidacionesHtml =
        `<div data-fv-inner-panel="validaciones" style="display:${tabAct === 'validaciones' ? 'block' : 'none'};">` +
          capturasIdentidad360Html +
          '<div class="fv-info-block">' +
            '<div class="fv-info-block-head">' +
              '<h4 class="fv-info-block-title">Validaciones de Identidad y Firmas AMMER (' + firmasDni.length + ')</h4>' +
              '<button type="button" class="audit20-btn audit20-btn--navy" onclick="irAFirmasDesdeFicha(\'' + sanitizeHTML(dniClean) + '\')">Nueva Validación / Firma</button>' +
            '</div>' +
            '<div style="overflow-x:auto;max-height:360px;overflow-y:auto;">' +
              '<table style="width:100%;border-collapse:collapse;font-size:0.78rem;text-align:left;">' +
                '<thead style="background:#f8fafc;border-bottom:1px solid #e2e8f0;color:#475569;font-size:11px;text-transform:uppercase;position:sticky;top:0;"><tr><th style="padding:0.55rem 0.75rem;">Documento / Modalidad</th><th style="padding:0.55rem 0.75rem;">Expediente</th><th style="padding:0.55rem 0.75rem;">Estado / Score</th><th style="padding:0.55rem 0.75rem;">Fecha y Hora (AR)</th><th style="padding:0.55rem 0.75rem;text-align:right;">Acciones</th></tr></thead>' +
                '<tbody>' + firmasDniHtml + '</tbody>' +
              '</table>' +
            '</div>' +
          '</div>' +
        '</div>';

      // PANEL 4B: EXPEDIENTES MUTUAL PAY (ALIANZAS Y BENEFICIOS — ADHESIÓN FIRMAS AMMER + ÓRDENES DE COMPRA + CUOTAS)
      const panelMutualPayHtml = (() => {
        const enc = Boolean(dataMpExp && dataMpExp.encontrado && dataMpExp.asociado);
        if (!enc) {
          return `<div data-fv-inner-panel="mutualpay" style="display:${tabAct === 'mutualpay' ? 'block' : 'none'};">` +
            '<div class="fv-info-block" style="text-align:center;padding:1.6rem;">' +
              '<div style="font-weight:800;color:#0f2744;font-size:0.9rem;">Este asociado aún no tiene cuenta activa en Mutual Modelo - Alianzas y Beneficios</div>' +
              '<p style="font-size:0.78rem;color:#64748b;margin:6px 0 12px 0;">Podés darle de alta su disponible desde el módulo <strong>Mutual Pay → Asociados y Cupos</strong>.</p>' +
              '<button type="button" class="audit20-btn audit20-btn--navy" onclick="cambiarVistaPrincipal(\'mutual-pay\')">Ir a Alianzas y Beneficios</button>' +
            '</div>' +
          '</div>';
        }
        const mpAsoc = dataMpExp.asociado || {};
        const mpOnb = dataMpExp.onboarding || {};
        const mpFirmas = Array.isArray(dataMpExp.firmas_adhesion) ? dataMpExp.firmas_adhesion : [];
        const mpOrdenes = Array.isArray(dataMpExp.ordenes_compra) ? dataMpExp.ordenes_compra : [];
        const mpCuotasRes = dataMpExp.cuotas_resumen || { pendientes: 0, mora: 0, conciliadas: 0, saldo_pendiente: 0, saldo_mora: 0 };
        const mpProxCuotas = Array.isArray(dataMpExp.proximas_cuotas) ? dataMpExp.proximas_cuotas : [];
        const mpSolAum = Array.isArray(dataMpExp.solicitudes_aumento) ? dataMpExp.solicitudes_aumento : [];

        const onbBadge = !mpOnb.requiere
          ? '<span style="padding:2px 8px;border-radius:999px;font-size:0.72rem;font-weight:700;background:#f1f5f9;color:#475569;">No exigido</span>'
          : (mpOnb.completado
              ? `<span style="padding:2px 8px;border-radius:999px;font-size:0.72rem;font-weight:700;background:#dcfce7;color:#166534;">✅ Adherido · ${sanitizeHTML(mpOnb.completado_fecha || 'Firmado')}</span>`
              : `<span style="padding:2px 8px;border-radius:999px;font-size:0.72rem;font-weight:700;background:#dbeafe;color:#1d4ed8;">🛡️ Firma Pendiente (${sanitizeHTML(mpOnb.firma_estado || 'PENDIENTE')})</span>`);

        const firmasAdhRows = mpFirmas.length > 0
          ? mpFirmas.map((f) => {
              const fid = String(f.id || '').replace(/'/g, "\\'");
              const estU = String(f.estado || 'PENDIENTE').toUpperCase();
              const estCls = estU === 'FIRMADO' ? 'background:#dcfce7;color:#166534;' : 'background:#fef3c7;color:#92400e;';
              return '<tr style="border-bottom:1px solid #f1f5f9;">' +
                '<td style="padding:0.5rem 0.65rem;font-weight:700;color:#0f2744;">' + sanitizeHTML(f.plantilla_nombre || 'Adhesión') + (f.es_mutual_pay ? ' <span style="font-size:10px;padding:1px 6px;border-radius:999px;background:#e0f2fe;color:#0369a1;">Alianzas</span>' : '') + '</td>' +
                '<td style="padding:0.5rem 0.65rem;" class="tabular-nums">' + sanitizeHTML(f.expediente_id || '—') + '</td>' +
                '<td style="padding:0.5rem 0.65rem;"><span style="padding:2px 8px;border-radius:999px;font-size:0.7rem;font-weight:700;' + estCls + '">' + sanitizeHTML(estU) + '</span></td>' +
                '<td style="padding:0.5rem 0.65rem;color:#64748b;" class="tabular-nums">' + sanitizeHTML(f.fecha_ar || '—') + '</td>' +
                '<td style="padding:0.5rem 0.65rem;text-align:right;white-space:nowrap;">' +
                  (fid ? `<button type="button" onclick="(async()=>{if(typeof window.ensureLazyModuleReady==='function'){await window.ensureLazyModuleReady('firmas');}if(typeof window.abrirFichaSolicitudFirma==='function'){window.abrirFichaSolicitudFirma('${fid}');}})()" style="padding:4px 9px;border-radius:7px;border:1px solid #bfdbfe;background:#eff6ff;color:#1d4ed8;font-size:0.72rem;font-weight:700;cursor:pointer;">Abrir Legajo Firmado</button>` : '—') +
                '</td>' +
              '</tr>';
            }).join('')
          : '<tr><td colspan="5" style="padding:0.9rem;color:#64748b;text-align:center;font-size:0.77rem;">Sin sobres de adhesión/firma registrados aún.</td></tr>';

        const ordenesRows = mpOrdenes.length > 0
          ? mpOrdenes.map((o) => {
              const vid = String(o.id || '').replace(/'/g, "\\'");
              const nroEsc = String(o.nro_comprobante || '').replace(/'/g, '');
              const estFed = String(o.estado_fedem || 'PENDIENTE').toUpperCase();
              const fedStyle = estFed === 'CARGADO' ? 'background:#dcfce7;color:#166534;' : (estFed === 'OBSERVACION' ? 'background:#fee2e2;color:#b91c1c;' : 'background:#fef3c7;color:#92400e;');
              return '<tr style="border-bottom:1px solid #f1f5f9;">' +
                '<td style="padding:0.5rem 0.65rem;color:#475569;" class="tabular-nums">' + sanitizeHTML(o.fecha_ar || '—') + '</td>' +
                '<td style="padding:0.5rem 0.65rem;" class="tabular-nums"><strong>' + sanitizeHTML(o.nro_orden_compra ? ('OC ' + o.nro_orden_compra) : (o.nro_comprobante || '—')) + '</strong>' + (o.nro_orden_compra ? ('<div style="font-size:11px;color:#64748b;">' + sanitizeHTML(o.nro_comprobante) + '</div>') : '') + '</td>' +
                '<td style="padding:0.5rem 0.65rem;font-weight:700;color:#0f2744;">' + sanitizeHTML(o.comercio || '—') + '</td>' +
                '<td style="padding:0.5rem 0.65rem;" class="tabular-nums"><strong>' + sanitizeHTML(fmtPesosFicha(o.monto)) + '</strong><div style="font-size:11px;color:#64748b;">' + sanitizeHTML(o.cuotas) + ' cuota(s) de ' + sanitizeHTML(fmtPesosFicha(o.valor_cuota)) + '</div></td>' +
                '<td style="padding:0.5rem 0.65rem;"><span style="padding:2px 8px;border-radius:999px;font-size:0.7rem;font-weight:700;' + fedStyle + '">' + sanitizeHTML(estFed) + '</span>' + (o.estado === 'ANULADA' ? ' <span style="padding:2px 6px;border-radius:999px;font-size:0.68rem;font-weight:700;background:#fee2e2;color:#b91c1c;">ANULADA</span>' : '') + '</td>' +
                '<td style="padding:0.5rem 0.65rem;text-align:right;white-space:nowrap;">' +
                  `<button type="button" onclick="window.verComprobanteMutualPayFicha360('${vid}','pdf','${sanitizeHTML(nroEsc)}')" style="padding:4px 8px;border-radius:7px;border:1px solid #cbd5e1;background:#fff;color:#0f2744;font-size:0.72rem;font-weight:700;cursor:pointer;margin-right:4px;">PDF</button>` +
                  `<button type="button" onclick="window.verComprobanteMutualPayFicha360('${vid}','png','${sanitizeHTML(nroEsc)}')" style="padding:4px 8px;border-radius:7px;border:1px solid #cbd5e1;background:#fff;color:#0f2744;font-size:0.72rem;font-weight:700;cursor:pointer;">Imagen</button>` +
                '</td>' +
              '</tr>';
            }).join('')
          : '<tr><td colspan="6" style="padding:1rem;color:#64748b;text-align:center;font-size:0.78rem;">Este asociado todavía no registra órdenes de compra en Alianzas y Beneficios.</td></tr>';

        const proxCuotasHtml = mpProxCuotas.length > 0
          ? '<div style="margin-top:0.85rem;padding-top:0.75rem;border-top:1px dashed #e2e8f0;">' +
              '<div style="font-size:0.76rem;font-weight:800;color:#0f2744;margin-bottom:6px;">Próximas Cuotas / Cuenta Corriente (Vencimientos DD/MM/AAAA)</div>' +
              '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:6px;">' +
                mpProxCuotas.map((q) => {
                  const isMora = q.estado === 'MORA';
                  return '<div style="padding:8px 10px;border-radius:9px;border:1px solid ' + (isMora ? '#fecaca' : '#e2e8f0') + ';background:' + (isMora ? '#fef2f2' : '#f8fafc') + ';font-size:0.74rem;">' +
                    '<div style="display:flex;justify-content:space-between;font-weight:800;color:#0f2744;"><span>Vto ' + sanitizeHTML(q.fecha_vencimiento_ar) + '</span><span class="tabular-nums">' + sanitizeHTML(fmtPesosFicha(q.saldo)) + '</span></div>' +
                    '<div style="color:#475569;">' + sanitizeHTML(q.comercio) + ' · Cuota ' + sanitizeHTML(q.nro_cuota) + '/' + sanitizeHTML(q.total_cuotas) + ' · <strong>' + sanitizeHTML(q.estado) + '</strong></div>' +
                  '</div>';
                }).join('') +
              '</div>' +
            '</div>'
          : '';

        const solAumHtml = mpSolAum.length > 0
          ? '<div style="margin-top:0.85rem;padding-top:0.75rem;border-top:1px dashed #e2e8f0;">' +
              '<div style="font-size:0.76rem;font-weight:800;color:#0f2744;margin-bottom:6px;">Historial de Solicitudes de Aumento de Disponible</div>' +
              mpSolAum.map((sa) => (
                '<div style="font-size:0.75rem;color:#334155;padding:4px 0;border-bottom:1px solid #f1f5f9;">' +
                  '<strong>' + sanitizeHTML(sa.fecha_ar) + '</strong> · ' + (sa.destino === 'USO_LIBRE' ? 'Uso Libre' : 'Comercios y Alianzas') +
                  ' · Estado: <strong>' + sanitizeHTML(sa.estado) + '</strong>' +
                  (sa.nuevo_limite_aprobado ? (' · Nuevo tope: <strong>' + sanitizeHTML(fmtPesosFicha(sa.nuevo_limite_aprobado)) + '</strong>') : '') +
                  (sa.resuelto_por ? (' · ' + sanitizeHTML(sa.resuelto_por)) : '') +
                '</div>'
              )).join('') +
            '</div>'
          : '';

        const mpAsocIdEsc = String(mpAsoc.id || '').replace(/'/g, "\\'");
        return `<div data-fv-inner-panel="mutualpay" style="display:${tabAct === 'mutualpay' ? 'block' : 'none'};">` +
          // Bloque 1: Resumen de cuenta + Legajo de Adhesión Firmas AMMER
          '<div class="fv-info-block" style="margin-bottom:1rem;">' +
            '<div class="fv-info-block-head">' +
              '<h4 class="fv-info-block-title">Legajo de Adhesión y Estado en Mutual Modelo - Alianzas y Beneficios</h4>' +
              '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
                `<button type="button" class="audit20-btn audit20-btn--secondary" style="padding:4px 10px;font-size:0.73rem;" onclick="(async()=>{if(typeof window.ensureLazyModuleReady==='function'){await window.ensureLazyModuleReady('metamapHub');}else if(typeof window.cargarModuloOnDemand==='function'){await window.cargarModuloOnDemand('metamapHub');}if(typeof window.abrirCentroMetamapConDni==='function'){window.abrirCentroMetamapConDni('${sanitizeHTML(dniClean)}');}else if(typeof window.cambiarVistaPrincipal==='function'){window.cambiarVistaPrincipal('metamap-hub');}})()">Ver en Legajo Digital Mutual Modelo</button>` +
                `<button type="button" class="audit20-btn audit20-btn--secondary" style="padding:4px 10px;font-size:0.73rem;" onclick="window.solicitarRevalidacionMutualPayFicha360('${mpAsocIdEsc}','${sanitizeHTML(dniClean)}')">Pedir Re-validación / Firma</button>` +
                '<button type="button" class="audit20-btn audit20-btn--navy" style="padding:4px 10px;font-size:0.73rem;" onclick="cambiarVistaPrincipal(\'mutual-pay\')">Abrir Backoffice Alianzas</button>' +
              '</div>' +
            '</div>' +
            '<div class="fv-info-grid" style="margin-bottom:0.8rem;">' +
              _renderInfoItem('Disponible Global / Tope', '<strong>' + sanitizeHTML(fmtPesosFicha(mpAsoc.cupo_disponible)) + '</strong> / ' + sanitizeHTML(fmtPesosFicha(mpAsoc.limite_total)), true) +
              _renderInfoItem('Situación Cuenta', mpAsoc.estado_mora === 'ADEUDA_CONSUMOS' ? '<span style="color:#b91c1c;font-weight:800;">Adeuda Consumos (' + sanitizeHTML(fmtPesosFicha(mpAsoc.saldo_adeudado)) + ')</span>' : '<span style="color:#15803d;font-weight:800;">Al día (' + sanitizeHTML(mpAsoc.estado || 'ACTIVO') + ')</span>') +
              _renderInfoItem('Adhesión Primer Login (Firmas AMMER)', onbBadge) +
              _renderInfoItem('Cuenta Corriente (Cuotas)', sanitizeHTML(mpCuotasRes.pendientes) + ' pend. (' + sanitizeHTML(fmtPesosFicha(mpCuotasRes.saldo_pendiente)) + ') · ' + sanitizeHTML(mpCuotasRes.mora) + ' mora · ' + sanitizeHTML(mpCuotasRes.conciliadas) + ' pagas', true) +
            '</div>' +
            '<div style="font-size:0.76rem;font-weight:800;color:#0f2744;margin-bottom:5px;">Contratos, DDJJ UIF, Fotos DNI, Selfie y Firmas Archivadas (Firmas AMMER)</div>' +
            '<div style="overflow-x:auto;">' +
              '<table style="width:100%;border-collapse:collapse;font-size:0.77rem;text-align:left;">' +
                '<thead style="background:#f8fafc;border-bottom:1px solid #e2e8f0;color:#475569;font-size:11px;text-transform:uppercase;"><tr><th style="padding:0.45rem 0.65rem;">Documento / Adhesión</th><th style="padding:0.45rem 0.65rem;">Expediente</th><th style="padding:0.45rem 0.65rem;">Estado</th><th style="padding:0.45rem 0.65rem;">Fecha AR (DD/MM/AAAA)</th><th style="padding:0.45rem 0.65rem;text-align:right;">Archivo</th></tr></thead>' +
                '<tbody>' + firmasAdhRows + '</tbody>' +
              '</table>' +
            '</div>' +
          '</div>' +
          // Bloque 2: Expedientes de Órdenes de Compra + Cuotas
          '<div class="fv-info-block">' +
            '<div class="fv-info-block-head">' +
              '<h4 class="fv-info-block-title">Expedientes de Órdenes de Compra (' + mpOrdenes.length + ')</h4>' +
            '</div>' +
            '<div style="overflow-x:auto;max-height:360px;overflow-y:auto;">' +
              '<table style="width:100%;border-collapse:collapse;font-size:0.77rem;text-align:left;">' +
                '<thead style="background:#f8fafc;border-bottom:1px solid #e2e8f0;color:#475569;font-size:11px;text-transform:uppercase;position:sticky;top:0;"><tr><th style="padding:0.45rem 0.65rem;">Fecha AR</th><th style="padding:0.45rem 0.65rem;">N° OC / Comprobante</th><th style="padding:0.45rem 0.65rem;">Comercio</th><th style="padding:0.45rem 0.65rem;">Importe / Cuotas</th><th style="padding:0.45rem 0.65rem;">Fedem-Vikingo</th><th style="padding:0.45rem 0.65rem;text-align:right;">Comprobantes</th></tr></thead>' +
                '<tbody>' + ordenesRows + '</tbody>' +
              '</table>' +
            '</div>' +
            proxCuotasHtml +
            solAumHtml +
          '</div>' +
        '</div>';
      })();

      // PANEL UNIFICADO: ECOSISTEMA, SIDECREER Y TIMELINE 360°
      const _ecoSubBtnStyle = (k) => (
        'padding:6px 12px;border-radius:8px;font-size:0.76rem;font-weight:700;cursor:pointer;border:1px solid ' +
        (subTabEco === k ? '#0f2744;background:#0f2744;color:#ffffff;' : '#cbd5e1;background:#ffffff;color:#334155;')
      );
      const panelEcosistemaHtml =
        `<div data-fv-inner-panel="ecosistema" style="display:${tabAct === 'ecosistema' ? 'block' : 'none'};">` +
          '<div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;margin-bottom:0.85rem;">' +
            '<button type="button" data-fv-eco-subtab="ecosistema" style="' + _ecoSubBtnStyle('ecosistema') + '" onclick="cambiarSubTabEcosistema360(\'ecosistema\')">⚡ Evaluaciones (CUAD / FEDEM)</button>' +
            '<button type="button" data-fv-eco-subtab="sidecreer" style="' + _ecoSubBtnStyle('sidecreer') + '" onclick="cambiarSubTabEcosistema360(\'sidecreer\')">💳 Historial SIDECREER</button>' +
            '<button type="button" data-fv-eco-subtab="timeline" style="' + _ecoSubBtnStyle('timeline') + '" onclick="cambiarSubTabEcosistema360(\'timeline\')">🕒 Timeline 360°</button>' +
          '</div>' +
          `<div data-fv-eco-subpanel="ecosistema" style="display:${subTabEco === 'ecosistema' ? 'block' : 'none'};">` +
            '<div class="fv-info-block">' +
              '<div class="fv-info-block-head" style="flex-wrap:wrap;gap:8px;">' +
                '<h4 class="fv-info-block-title">Evaluaciones In-Place y Ecosistema (DNI ' + sanitizeHTML(dniClean) + ')</h4>' +
                '<button type="button" class="audit20-btn audit20-btn--navy" style="padding:5px 12px;font-size:0.76rem;" onclick="abrirModalSincronizarExternos360(\'' + sanitizeHTML(dniClean) + '\', [\'fedem\',\'cuad\'])">Sincronizar datos desde FEDEM / CUAD</button>' +
              '</div>' +
              '<div class="asoc360-subpanel-grid" style="grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:12px;">' +
                '<div class="asoc360-module-card" style="display:flex;flex-direction:column;gap:8px;">' +
                  '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">' +
                    '<h4 style="margin:0;">Evaluación CUAD (Paraná)</h4>' +
                    '<button type="button" class="audit20-btn audit20-btn--secondary" style="padding:3px 8px;font-size:0.72rem;" onclick="window.asociadoHub360 && window.asociadoHub360.irEvaluacion(\'cuad\')">Módulo completo ↗</button>' +
                  '</div>' +
                  '<p style="margin:0;font-size:0.76rem;color:#64748b;">Consultá disponible municipal, legajo y elegibilidad de plazos (12/24 cuotas) sin salir de esta ficha.</p>' +
                  '<div id="fvInPlaceCuadResult" style="font-size:0.76rem;color:#475569;padding:8px;border-radius:8px;background:#f8fafc;border:1px dashed #cbd5e1;">Sin consulta en vivo en esta sesión.</div>' +
                  '<div><button type="button" class="btn-primary" style="padding:7px 12px;font-size:0.78rem;" onclick="consultarEvaluacionInPlace360(\'cuad\', \'' + sanitizeHTML(dniClean) + '\')">Consultar disponible CUAD ahora</button></div>' +
                '</div>' +
                '<div class="asoc360-module-card" style="display:flex;flex-direction:column;gap:8px;">' +
                  '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">' +
                    '<h4 style="margin:0;">Evaluación FEDEM GyA</h4>' +
                    '<button type="button" class="audit20-btn audit20-btn--secondary" style="padding:3px 8px;font-size:0.72rem;" onclick="window.asociadoHub360 && window.asociadoHub360.irEvaluacion(\'fedem\')">Analizar recibo ↗</button>' +
                  '</div>' +
                  '<p style="margin:0;font-size:0.76rem;color:#64748b;">Consultá estado en padrón FEDEM, código de asociado y convenios activos en vivo.</p>' +
                  '<div id="fvInPlaceFedemResult" style="font-size:0.76rem;color:#475569;padding:8px;border-radius:8px;background:#f8fafc;border:1px dashed #cbd5e1;">Sin consulta en vivo en esta sesión.</div>' +
                  '<div><button type="button" class="btn-primary" style="padding:7px 12px;font-size:0.78rem;" onclick="consultarEvaluacionInPlace360(\'fedem\', \'' + sanitizeHTML(dniClean) + '\')">Consultar padrón FEDEM ahora</button></div>' +
                '</div>' +
              '</div>' +
              '<div style="margin-top:14px;padding-top:12px;border-top:1px dashed #e2e8f0;">' +
                '<div style="font-size:0.76rem;font-weight:700;color:#475569;margin-bottom:8px;">Accesos rápidos del Ecosistema Mutual Modelo</div>' +
                '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
                  '<button type="button" class="v6-btn-normal" style="padding:6px 12px;font-size:0.78rem;" onclick="cambiarSubTabEcosistema360(\'sidecreer\')">Historial SIDECREER</button>' +
                  '<button type="button" class="v6-btn-normal" style="padding:6px 12px;font-size:0.78rem;" onclick="window.cambiarVistaPrincipal && window.cambiarVistaPrincipal(\'mutual-pay\')">Mutual Modelo APP ↗</button>' +
                  '<button type="button" class="v6-btn-normal" style="padding:6px 12px;font-size:0.78rem;" onclick="window.cambiarVistaPrincipal && window.cambiarVistaPrincipal(\'puntos-mutual\')">Puntos Mutual ↗</button>' +
                  '<button type="button" class="v6-btn-normal" style="padding:6px 12px;font-size:0.78rem;" onclick="window.cambiarPestana && window.cambiarPestana(\'view-whatsapp-bot\')">WhatsApp y Teleprom ↗</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          `<div data-fv-eco-subpanel="sidecreer" style="display:${subTabEco === 'sidecreer' ? 'block' : 'none'};">` +
            '<div class="fv-info-block">' +
              '<div id="padronSidecreer360Body" style="padding:4px 0;">Cargando historial SIDECREER...</div>' +
            '</div>' +
          '</div>' +
          `<div data-fv-eco-subpanel="timeline" style="display:${subTabEco === 'timeline' ? 'block' : 'none'};">` +
            '<div class="fv-info-block">' +
              '<div class="fv-info-block-head"><h4 class="fv-info-block-title">Timeline Unificado 360° (Hora Argentina)</h4></div>' +
              '<div id="padronTimeline360Body">' +
                _renderizarTimeline360PadronHtml(rawTimeline360, sols, hist, firmasDni, 'todos') +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>';

      global._padronTimeline360Cache = { rawTimeline360, sols, hist, firmasDni };
      detEl.innerHTML = summaryHtml + actionsBarHtml + innerTabsHtml + panelCompletaHtml + panelAyudasHtml + panelMutualPayHtml + panelDocumentacionHtml + panelValidacionesHtml + panelEcosistemaHtml;
      if (tabAct === 'ecosistema' && subTabEco === 'sidecreer' && global.asociadoHub360 && typeof global.asociadoHub360.renderHistorialSidecreerEn === 'function') {
        global.asociadoHub360.renderHistorialSidecreerEn('padronSidecreer360Body', dniClean, asoc.apellido_nombres || '');
      }
      // Disparar análisis automáticos y auto-enriquecimiento de campos faltantes en segundo plano
      setTimeout(function () {
        if (typeof ejecutarAnalisis360Background === 'function') {
          ejecutarAnalisis360Background(dniClean, { forzar: false });
        }
        if (typeof _autoEnriquecerFichaFaltantesBackground === 'function') {
          _autoEnriquecerFichaFaltantesBackground(dniClean, asoc);
        }
      }, 60);
    } catch (err) {
      detEl.innerHTML =
        '<div style="padding:0.95rem 1.15rem;border-radius:10px;background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;font-size:0.8rem;display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;">' +
          '<span>Error consultando ficha: ' + sanitizeHTML(err.message || String(err)) + '</span>' +
          '<button type="button" class="audit20-btn audit20-btn--secondary" style="height:32px;padding:0 0.75rem;font-size:0.76rem;" onclick="window.asociadoHub360 && window.asociadoHub360.volverListado()">← Volver al índice general</button>' +
        '</div>';
    }
  }

  // =========================================================================
  // MODALES FASE 3: EDICIÓN INTEGRAL, GRUPO FAMILIAR, SIDECREER, DOCS Y VÍNCULO
  // =========================================================================
  function cambiarTabModalEditarAsociado(tabKey) {
    const t = String(tabKey || 'personales').trim();
    document.querySelectorAll('#modalEditarAsociadoUnificado [data-edit-tab]').forEach((b) => {
      b.classList.toggle('is-active', b.getAttribute('data-edit-tab') === t);
    });
    document.querySelectorAll('#modalEditarAsociadoUnificado [data-edit-panel]').forEach((p) => {
      p.style.display = p.getAttribute('data-edit-panel') === t ? 'block' : 'none';
    });
  }

  function actualizarEdadEditAsoc() {
    const inp = document.getElementById('editAsocFechaNac');
    const badge = document.getElementById('editAsocEdadBadge');
    if (!badge) return;
    const val = inp ? String(inp.value || '').trim() : '';
    badge.textContent = val ? formatearFechaConEdadAR(val) : '—';
  }

  function actualizarEdadFamiliarRow(inp) {
    const row = inp && inp.closest ? inp.closest('.fv-familiar-row') : null;
    if (!row) return;
    const badge = row.querySelector('.fv-fam-edad-badge');
    if (!badge) return;
    const val = String((inp && inp.value) || '').trim();
    badge.textContent = val ? formatearFechaConEdadAR(val) : 'Sin fecha';
  }

  function quitarFamiliarEditAsoc(btn) {
    const row = btn && btn.closest ? btn.closest('.fv-familiar-row') : null;
    if (row && row.parentNode) row.parentNode.removeChild(row);
    const list = document.getElementById('editAsocGrupoFamiliarList');
    if (list && list.querySelectorAll('.fv-familiar-row').length === 0) {
      list.innerHTML = '<div class="fv-fam-empty" style="font-size:0.76rem;color:#64748b;padding:0.5rem 0;">Sin familiares agregados.</div>';
    }
  }

  function agregarFamiliarEditAsoc(famObj = {}) {
    const list = document.getElementById('editAsocGrupoFamiliarList');
    if (!list) return;
    const emptyEl = list.querySelector('.fv-fam-empty');
    if (emptyEl) emptyEl.remove();

    const fIso = _toInputDateIsoAR(famObj.fecha_nacimiento || famObj.nacimiento || '');
    const edadTxt = fIso ? formatearFechaConEdadAR(fIso) : 'Sin fecha';
    const parVal = String(famObj.parentesco || 'Pareja');
    const wrap = document.createElement('div');
    wrap.className = 'fv-familiar-row';
    wrap.style.cssText = 'border:1px solid #cbd5e1;border-radius:10px;padding:0.65rem 0.75rem;background:#f8fafc;';
    wrap.innerHTML =
      '<div class="form-grid-12" style="align-items:end;">' +
        '<div class="ds-field col-12 col-sm-3">' +
          '<label class="ds-label"><span>Parentesco</span></label>' +
          '<select class="ds-input fam-parentesco">' +
            `<option value="Pareja"${parVal === 'Pareja' ? ' selected' : ''}>Pareja / Cónyuge</option>` +
            `<option value="Hijo/a"${parVal === 'Hijo/a' ? ' selected' : ''}>Hijo/a</option>` +
            `<option value="Padre/Madre"${parVal === 'Padre/Madre' ? ' selected' : ''}>Padre / Madre</option>` +
            `<option value="Otro"${!['Pareja', 'Hijo/a', 'Padre/Madre'].includes(parVal) ? ' selected' : ''}>Otro</option>` +
          '</select>' +
        '</div>' +
        '<div class="ds-field col-12 col-sm-5">' +
          '<label class="ds-label"><span>Apellido y Nombre *</span></label>' +
          `<input type="text" class="ds-input fam-nombre" value="${sanitizeHTML(famObj.nombre || famObj.apellido_nombres || '')}" placeholder="Apellido y Nombre" />` +
        '</div>' +
        '<div class="ds-field col-12 col-sm-4">' +
          '<label class="ds-label"><span>DNI</span></label>' +
          `<input type="text" class="ds-input fam-dni tabular-nums" value="${sanitizeHTML(famObj.dni || '')}" placeholder="Sin puntos" />` +
        '</div>' +
        '<div class="ds-field col-12 col-sm-4">' +
          '<label class="ds-label"><span>Fecha de Nacimiento</span></label>' +
          `<input type="date" class="ds-input fam-nacimiento" value="${sanitizeHTML(fIso)}" oninput="actualizarEdadFamiliarRow(this)" onchange="actualizarEdadFamiliarRow(this)" />` +
        '</div>' +
        '<div class="ds-field col-12 col-sm-3">' +
          '<label class="ds-label"><span>Edad Calculada</span></label>' +
          `<div class="ds-calc-box ds-calc-box--slate tabular-nums fv-fam-edad-badge" style="font-size:0.75rem;">${sanitizeHTML(edadTxt)}</div>` +
        '</div>' +
        '<div class="ds-field col-12 col-sm-3">' +
          '<label class="ds-label"><span>Email</span></label>' +
          `<input type="email" class="ds-input fam-email" value="${sanitizeHTML(famObj.email || '')}" placeholder="correo@dom.com" />` +
        '</div>' +
        '<div class="ds-field col-12 col-sm-2">' +
          '<label class="ds-label"><span>Teléfono</span></label>' +
          `<div style="display:flex;gap:4px;"><input type="tel" class="ds-input fam-telefono tabular-nums" value="${sanitizeHTML(famObj.telefono || famObj.celular || '')}" placeholder="Sin 0 ni 15" /><button type="button" onclick="quitarFamiliarEditAsoc(this)" title="Quitar familiar" aria-label="Quitar familiar" style="border:1px solid #fecdd3;background:#fff1f2;color:#be123c;border-radius:8px;padding:0 8px;cursor:pointer;">Eliminar</button></div>` +
        '</div>' +
      '</div>';
    list.appendChild(wrap);
  }

  function abrirModalEditarAsociadoUnificado(tabInicial = 'personales') {
    const cache = global._fichaAsociadoActivoCache || {};
    const asoc = cache.asociado || {};
    const dniClean = String(asoc.dni || global._fichaPadronDniActivo || '').replace(/\D/g, '').trim();
    if (!dniClean) {
      if (typeof showToast === 'function') showToast('Seleccioná primero un asociado.');
      return;
    }

    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = (v !== null && v !== undefined) ? String(v) : '';
    };

    setVal('editAsocDniHidden', dniClean);
    setVal('editAsocDniView', dniClean);
    setVal('editAsocNombre', asoc.apellido_nombres || '');
    setVal('editAsocCuil', asoc.cuil || '');
    setVal('editAsocFechaNac', _toInputDateIsoAR(asoc.fecha_nacimiento));
    actualizarEdadEditAsoc();
    setVal('editAsocSexo', asoc.sexo || '');
    setVal('editAsocEstadoCivil', asoc.estado_civil || '');
    setVal('editAsocCelular', asoc.celular || asoc.telefono || '');
    setVal('editAsocTelefono', asoc.telefono || '');
    setVal('editAsocEmail', asoc.email || '');
    setVal('editAsocDomicilio', asoc.domicilio || asoc.servicio_domicilio || '');
    setVal('editAsocLocalidad', asoc.localidad || '');

    const listFam = document.getElementById('editAsocGrupoFamiliarList');
    if (listFam) {
      listFam.innerHTML = '';
      const fams = _obtenerGrupoFamiliarDeAsociado(asoc);
      if (fams.length === 0) {
        listFam.innerHTML = '<div class="fv-fam-empty" style="font-size:0.76rem;color:#64748b;padding:0.5rem 0;">Sin familiares agregados. Hacé clic en «Agregar Familiar».</div>';
      } else {
        fams.forEach((f) => agregarFamiliarEditAsoc(f));
      }
    }

    setVal('editAsocOrganismo', _limpiarTextoFicha(asoc.organismo, ''));
    setVal('editAsocCondicion', asoc.condicion || '');
    setVal('editAsocLegajo', asoc.legajo || '');
    setVal('editAsocDependencia', asoc.dependencia || asoc.dependencia_laboral || '');
    setVal('editAsocCargo', asoc.cargo || '');
    setVal('editAsocFechaIngreso', _toInputDateIsoAR(asoc.fecha_ingreso_laboral));
    setVal('editAsocAntiguedad', asoc.antiguedad || '');
    setVal('editAsocRevista', asoc.situacion_revista || '');

    setVal('editAsocDisponible', asoc.ultimo_disponible !== null && asoc.ultimo_disponible !== undefined ? asoc.ultimo_disponible : '');
    setVal('editAsocCuotaSegura', asoc.ultima_cuota_segura !== null && asoc.ultima_cuota_segura !== undefined ? asoc.ultima_cuota_segura : '');
    setVal('editAsocSueldoLiquido', asoc.ultimo_sueldo_liquido !== null && asoc.ultimo_sueldo_liquido !== undefined ? asoc.ultimo_sueldo_liquido : '');
    setVal('editAsocSueldoBruto', asoc.ultimo_sueldo_bruto !== null && asoc.ultimo_sueldo_bruto !== undefined ? asoc.ultimo_sueldo_bruto : '');
    setVal('editAsocReciboPeriodo', _limpiarTextoFicha(asoc.ultimo_recibo_periodo, ''));

    setVal('editAsocBanco', asoc.banco || '');
    setVal('editAsocTipoCuenta', asoc.tipo_cuenta || '');
    setVal('editAsocNroCuenta', asoc.nro_cuenta || '');
    setVal('editAsocCbu', asoc.cbu || '');
    setVal('editAsocAlias', asoc.alias || '');
    setVal('editAsocSidecreerNumero', asoc.tarjeta_sidecreer_numero || '');
    setVal('editAsocSidecreerVencimiento', asoc.tarjeta_sidecreer_vencimiento || '');
    setVal('editAsocSidecreerCvv', asoc.tarjeta_sidecreer_cvv || '');
    setVal('editAsocSidecreerTitular', asoc.tarjeta_sidecreer_titular || '');

    cambiarTabModalEditarAsociado(tabInicial || 'personales');
    if (typeof abrirModal === 'function') abrirModal('modalEditarAsociadoUnificado');
  }

  async function guardarEdicionAsociadoUnificado(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    const dniClean = String((document.getElementById('editAsocDniHidden') || {}).value || global._fichaPadronDniActivo || '').replace(/\D/g, '').trim();
    if (!dniClean) return;

    const getVal = (id) => String((document.getElementById(id) || {}).value || '').trim();
    const numOrNull = (id) => {
      const s = getVal(id);
      if (!s) return null;
      const n = Number(s);
      return Number.isFinite(n) ? n : null;
    };

    const familiares = [];
    document.querySelectorAll('#editAsocGrupoFamiliarList .fv-familiar-row').forEach((row) => {
      const nom = String((row.querySelector('.fam-nombre') || {}).value || '').trim();
      const dniF = String((row.querySelector('.fam-dni') || {}).value || '').replace(/\D/g, '').trim();
      if (!nom && !dniF) return;
      familiares.push({
        parentesco: String((row.querySelector('.fam-parentesco') || {}).value || 'Familiar').trim(),
        nombre: nom,
        dni: dniF,
        fecha_nacimiento: String((row.querySelector('.fam-nacimiento') || {}).value || '').trim(),
        email: String((row.querySelector('.fam-email') || {}).value || '').trim(),
        telefono: String((row.querySelector('.fam-telefono') || {}).value || '').trim(),
      });
    });

    const payload = {
      apellido_nombres: getVal('editAsocNombre'),
      cuil: getVal('editAsocCuil'),
      fecha_nacimiento: getVal('editAsocFechaNac'),
      sexo: getVal('editAsocSexo'),
      estado_civil: getVal('editAsocEstadoCivil'),
      celular: getVal('editAsocCelular'),
      telefono: getVal('editAsocTelefono') || getVal('editAsocCelular'),
      email: getVal('editAsocEmail'),
      domicilio: getVal('editAsocDomicilio'),
      localidad: getVal('editAsocLocalidad'),
      grupo_familiar: familiares,
      organismo: getVal('editAsocOrganismo'),
      condicion: getVal('editAsocCondicion'),
      legajo: getVal('editAsocLegajo'),
      dependencia: getVal('editAsocDependencia'),
      dependencia_laboral: getVal('editAsocDependencia'),
      cargo: getVal('editAsocCargo'),
      fecha_ingreso_laboral: getVal('editAsocFechaIngreso'),
      antiguedad: getVal('editAsocAntiguedad'),
      situacion_revista: getVal('editAsocRevista'),
      ultimo_disponible: numOrNull('editAsocDisponible'),
      ultima_cuota_segura: numOrNull('editAsocCuotaSegura'),
      ultimo_sueldo_liquido: numOrNull('editAsocSueldoLiquido'),
      ultimo_sueldo_bruto: numOrNull('editAsocSueldoBruto'),
      ultimo_recibo_periodo: getVal('editAsocReciboPeriodo'),
      banco: getVal('editAsocBanco'),
      tipo_cuenta: getVal('editAsocTipoCuenta'),
      nro_cuenta: getVal('editAsocNroCuenta'),
      cbu: getVal('editAsocCbu'),
      alias: getVal('editAsocAlias'),
      tarjeta_sidecreer_numero: getVal('editAsocSidecreerNumero'),
      tarjeta_sidecreer_vencimiento: getVal('editAsocSidecreerVencimiento'),
      tarjeta_sidecreer_cvv: getVal('editAsocSidecreerCvv'),
      tarjeta_sidecreer_titular: getVal('editAsocSidecreerTitular'),
    };

    const btn = document.getElementById('btnGuardarEditarAsociado');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Guardando...'; }
    try {
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/asociados/${encodeURIComponent(dniClean)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }, 25000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        throw new Error(data.detail || ('HTTP ' + resp.status));
      }
      if (typeof cerrarModal === 'function') cerrarModal('modalEditarAsociadoUnificado');
      if (typeof showToast === 'function') showToast('✅ Datos del asociado actualizados correctamente.');
      await cargarFichaDetalleAsociado(dniClean);
    } catch (err) {
      if (typeof showToast === 'function') showToast('⚠️ No se pudieron guardar los datos: ' + (err.message || String(err)));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '💾 Guardar Cambios en Ficha'; }
    }
  }

  function onChangeModoVinculoDocAsoc(modoVal) {
    const wrap = document.getElementById('subirDocExpedienteWrap');
    if (wrap) {
      wrap.style.display = (String(modoVal || '') === 'existente') ? 'flex' : 'none';
    }
  }

  function actualizarPreviewNombreDocAsociado() {
    const dniClean = String((document.getElementById('subirDocAsocDniHidden') || {}).value || global._fichaPadronDniActivo || 'ASOCIADO').replace(/\D/g, '');
    const tipoVal = String((document.getElementById('subirDocTipoSelect') || {}).value || 'DOCUMENTO').trim();
    const fileInp = document.getElementById('subirDocArchivoInput');
    const prevEl = document.getElementById('subirDocNombreDrivePreview');
    if (!prevEl) return;
    const file = fileInp && fileInp.files && fileInp.files[0];
    if (!file) {
      prevEl.style.display = 'none';
      return;
    }
    const tipoSlug = tipoVal.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'DOCUMENTO';
    const ext = (String(file.name || '').split('.').pop() || 'PDF').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'PDF';
    const nombreNorm = (typeof global.normalizarNombreArchivoDrive === 'function')
      ? global.normalizarNombreArchivoDrive(`${dniClean}_${tipoSlug}`, file.name)
      : `${dniClean}_${tipoSlug}.${ext}`.toUpperCase();
    prevEl.style.display = 'block';
    prevEl.innerHTML = '📁 Nombre normalizado Drive (MAYÚSCULAS): <strong style="font-family:monospace;">' + sanitizeHTML(nombreNorm) + '</strong>';
  }

  function abrirModalSubirDocumentoAsociado(modoInicial = 'libre') {
    const cache = global._fichaAsociadoActivoCache || {};
    const dniClean = String((cache.asociado && cache.asociado.dni) || global._fichaPadronDniActivo || '').replace(/\D/g, '').trim();
    if (!dniClean) {
      if (typeof showToast === 'function') showToast('Seleccioná primero un asociado.');
      return;
    }
    const form = document.getElementById('formSubirDocumentoAsociado');
    if (form) form.reset();
    const dniHid = document.getElementById('subirDocAsocDniHidden');
    if (dniHid) dniHid.value = dniClean;

    const selExp = document.getElementById('subirDocExpedienteSelect');
    if (selExp) {
      const sols = Array.isArray(cache.solicitudes) ? cache.solicitudes : [];
      if (sols.length > 0) {
        selExp.innerHTML = sols.map((s) => {
          const idRef = String(s.id_definitivo || s.id_provisorio || s.id || '').trim();
          const label = `${idRef} · ${sCapitalize(s.linea_ayuda || '')} · ${_formatPesosAR(s.monto_solicitado)} (${s.estado || 'INGRESADO'})`;
          return `<option value="${sanitizeHTML(idRef)}">${sanitizeHTML(label)}</option>`;
        }).join('');
      } else {
        selExp.innerHTML = '<option value="">(Este asociado aún no tiene expedientes)</option>';
      }
    }

    const selModo = document.getElementById('subirDocModoVinculo');
    if (selModo) selModo.value = modoInicial || 'libre';
    onChangeModoVinculoDocAsoc(modoInicial || 'libre');
    const prevEl = document.getElementById('subirDocNombreDrivePreview');
    if (prevEl) prevEl.style.display = 'none';
    if (typeof abrirModal === 'function') abrirModal('modalSubirDocumentoAsociado');
  }

  function _archivoABase64Simple(file) {
    if (typeof global.archivoABase64Puro === 'function') {
      return global.archivoABase64Puro(file);
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || '');
        resolve(res.includes(',') ? res.split(',')[1] : res);
      };
      reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
      reader.readAsDataURL(file);
    });
  }

  async function enviarDocumentoAsociadoModal(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    const dniClean = String((document.getElementById('subirDocAsocDniHidden') || {}).value || global._fichaPadronDniActivo || '').replace(/\D/g, '').trim();
    const tipoDoc = String((document.getElementById('subirDocTipoSelect') || {}).value || 'OTROS DOCUMENTOS').trim();
    const modo = String((document.getElementById('subirDocModoVinculo') || {}).value || 'libre').trim();
    const expId = (modo === 'existente') ? String((document.getElementById('subirDocExpedienteSelect') || {}).value || '').trim() : '';
    const obs = String((document.getElementById('subirDocObservacion') || {}).value || '').trim();
    const fileInp = document.getElementById('subirDocArchivoInput');
    const file = fileInp && fileInp.files && fileInp.files[0];

    if (!dniClean || !file) {
      if (typeof showToast === 'function') showToast('Seleccioná un archivo válido.');
      return;
    }
    if (modo === 'existente' && !expId) {
      if (typeof showToast === 'function') showToast('Este asociado no tiene un expediente existente seleccionado.');
      return;
    }

    const btn = document.getElementById('btnSubirDocumentoAsocSubmit');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Subiendo...'; }
    try {
      const b64 = await _archivoABase64Simple(file);
      const origenTxt = modo === 'existente'
        ? `Expediente ${expId}`
        : (modo === 'nuevo' ? 'Carga Ficha → Nueva Solicitud' : 'Carga Ficha (Libre)');

      const autoAuditar = Boolean((document.getElementById('subirDocAutoAuditar') || {}).checked);
      const mimeFinal = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');

      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/asociados/${encodeURIComponent(dniClean)}/documentos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo_documento: tipoDoc,
          nombre_archivo: file.name,
          archivo_base64: b64,
          mime_type: mimeFinal,
          expediente_id: expId || null,
          origen: origenTxt,
          observacion: obs || null,
        }),
      }, 30000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        throw new Error(data.detail || ('HTTP ' + resp.status));
      }

      if (typeof cerrarModal === 'function') cerrarModal('modalSubirDocumentoAsociado');
      if (typeof showToast === 'function') showToast('Documentación guardada en el legajo del asociado.');
      const savedDoc = data.documento || { tipo_documento: tipoDoc, nombre_archivo: String(file.name || '').toUpperCase() };
      const cacheAsoc = (global._fichaAsociadoActivoCache && global._fichaAsociadoActivoCache.asociado) || dniClean;
      await cargarFichaDetalleAsociado(dniClean);

      if (modo === 'nuevo' && typeof global.abrirModalAltaSolicitudConAsociado === 'function') {
        global.abrirModalAltaSolicitudConAsociado(cacheAsoc, savedDoc);
      } else {
        cambiarTabFichaAsociado360('documentacion');
        if (autoAuditar) {
          const docsAct = (global._fichaAsociadoActivoCache && Array.isArray(global._fichaAsociadoActivoCache.documentos_legajo))
            ? global._fichaAsociadoActivoCache.documentos_legajo
            : [];
          const nomSaved = String(savedDoc.nombre_archivo || '').trim().toUpperCase();
          const idxSaved = docsAct.findIndex(d =>
            (savedDoc.id && String(d.id || '') === String(savedDoc.id))
            || (nomSaved && String(d.nombre_archivo || '').trim().toUpperCase() === nomSaved)
          );
          if (idxSaved >= 0) {
            auditarDocumentoIndividualFicha360(idxSaved, {
              archivoBase64Override: b64,
              mimeTypeOverride: mimeFinal,
            });
          }
        }
      }
    } catch (err) {
      if (typeof showToast === 'function') showToast('Error subiendo documento: ' + (err.message || String(err)));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Guardar Documentación'; }
    }
  }

  function abrirModalVincularValidacionExpediente(firmaId, labelDoc = '', expActual = '') {
    const fid = String(firmaId || '').trim();
    if (!fid) return;
    const cache = global._fichaAsociadoActivoCache || {};
    const dniClean = String((cache.asociado && cache.asociado.dni) || global._fichaPadronDniActivo || '').replace(/\D/g, '').trim();
    const sols = Array.isArray(cache.solicitudes) ? cache.solicitudes : [];

    const idHid = document.getElementById('vincularFirmaIdHidden');
    if (idHid) idHid.value = fid;
    const dniHid = document.getElementById('vincularFirmaDniHidden');
    if (dniHid) dniHid.value = dniClean;

    const resBox = document.getElementById('vincularFirmaResumen');
    if (resBox) {
      resBox.innerHTML = 'Validación / Documento: <strong>' + sanitizeHTML(labelDoc || fid) + '</strong>' +
        (expActual ? ('<br/><span style="font-size:0.74rem;color:#64748b;">Vínculo actual: ' + sanitizeHTML(expActual) + '</span>') : '');
    }

    const sel = document.getElementById('vincularFirmaExpSelect');
    const man = document.getElementById('vincularFirmaExpManual');
    if (sel) {
      const opts = ['<option value="">Seleccionar expediente...</option>'].concat(sols.map((s) => {
        const ref = String(s.id_definitivo || s.id_provisorio || s.id || '').trim();
        return `<option value="${sanitizeHTML(ref)}"${ref === expActual ? ' selected' : ''}>${sanitizeHTML(ref)} · ${sanitizeHTML(sCapitalize(s.linea_ayuda || ''))} (${sanitizeHTML(s.estado || 'INGRESADO')})</option>`;
      }));
      sel.innerHTML = opts.join('');
    }
    if (man) man.value = expActual || (sols[0] ? String(sols[0].id_definitivo || sols[0].id_provisorio || sols[0].id || '') : '');
    if (typeof abrirModal === 'function') abrirModal('modalVincularValidacionExpediente');
  }

  async function confirmarVincularValidacionExpediente(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    const fid = String((document.getElementById('vincularFirmaIdHidden') || {}).value || '').trim();
    const dniClean = String((document.getElementById('vincularFirmaDniHidden') || {}).value || global._fichaPadronDniActivo || '').replace(/\D/g, '').trim();
    const expId = String((document.getElementById('vincularFirmaExpManual') || {}).value || '').trim();
    if (!fid || !expId) {
      if (typeof showToast === 'function') showToast('Indicá el número de expediente a vincular.');
      return;
    }

    const btn = document.getElementById('btnConfirmarVincularExp');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Vinculando...'; }
    try {
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/firmas/solicitudes/${encodeURIComponent(fid)}/vincular-expediente`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expediente_id: expId }),
      }, 20000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        throw new Error(data.detail || ('HTTP ' + resp.status));
      }
      if (typeof cerrarModal === 'function') cerrarModal('modalVincularValidacionExpediente');
      if (typeof showToast === 'function') showToast(`🔗 Validación vinculada al expediente ${expId}.`);
      if (dniClean) {
        await cargarFichaDetalleAsociado(dniClean);
        cambiarTabFichaAsociado360('validaciones');
      }
    } catch (err) {
      if (typeof showToast === 'function') showToast('⚠️ Error vinculando expediente: ' + (err.message || String(err)));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🔗 Vincular Expediente'; }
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

    const list = '<div style="max-height:340px;overflow-y:auto;padding-right:4px;">' +
      filtrados.slice(0, 50).map((ev) => {
        const fTxt = formatearFechaHoraAR(ev.fecha);
        return `<div class="timeline-360-item" data-cat="${sanitizeHTML(ev.categoria || 'expediente')}">` +
          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.35rem;">' +
            `<strong style="font-size:0.77rem;color:#0f172a;">${sanitizeHTML(ev.titulo || 'Evento')}</strong>` +
            `<span class="tabular-nums" style="font-size:11px;color:#64748b;">${sanitizeHTML(fTxt)}${ev.autor ? (' · ' + sanitizeHTML(ev.autor)) : ''}</span>` +
          '</div>' +
          (ev.detalle ? `<div style="font-size:0.74rem;color:#334155;margin-top:3px;">${sanitizeHTML(ev.detalle)}</div>` : '') +
        '</div>';
      }).join('') +
      '</div>';

    return bar + list;
  }

  function _esCampoVacioAsoc(val) {
    if (val === null || val === undefined) return true;
    if (Array.isArray(val)) return val.length === 0;
    const s = String(val).trim();
    if (!s) return true;
    const low = s.toLowerCase();
    return ['-', '—', 'sin especificar', 'sin_especificar', 'sin asignar', 'no registrado', 'no disponible', 'sin_nombre', 'socio', 'null', 'none', 'undefined', '[]'].includes(low);
  }

  function _obtenerTodosExpedientesMemoria() {
    let lista = [];
    if (typeof global.getStoredSolicitudes === 'function') {
      const st = global.getStoredSolicitudes();
      if (Array.isArray(st)) lista = st;
    } else if (global.estadoApp && Array.isArray(global.estadoApp.solicitudes)) {
      lista = global.estadoApp.solicitudes;
    }
    return [...lista].sort((a, b) => {
      const fa = String((a && (a.fecha || a.created_at || a.updated_at || a.Fecha_Registro)) || '');
      const fb = String((b && (b.fecha || b.created_at || b.updated_at || b.Fecha_Registro)) || '');
      return fb.localeCompare(fa);
    });
  }

  function _obtenerExpedientesLocalesPorDni(dniClean) {
    const clean = String(dniClean || '').replace(/\D/g, '').trim();
    if (clean.length < 7) return [];
    return _obtenerTodosExpedientesMemoria().filter((ex) => {
      if (!ex || typeof ex !== 'object') return false;
      const d = String(
        (ex.solicitante && ex.solicitante.dni)
        || (ex.datosContacto && ex.datosContacto.dni)
        || ex.DNI_Asociado
        || ex.dni
        || ''
      ).replace(/\D/g, '').trim();
      return d === clean;
    });
  }

  function _extraerDatosAsociadoDesdeExpedientes(dniClean, expedientes) {
    const lista = Array.isArray(expedientes) ? expedientes : [];
    const out = { dni: String(dniClean || '').replace(/\D/g, '').trim() };
    const gfAcc = [];

    const pick = (sources, keys) => {
      for (const src of sources) {
        if (!src || typeof src !== 'object') continue;
        for (const k of keys) {
          if (!_esCampoVacioAsoc(src[k])) return String(src[k]).trim();
        }
      }
      return '';
    };

    const mapa = {
      apellido_nombres: ['apellido_nombres', 'nombre', 'Apellido_Nombre', 'apellidoNombre', 'nombreCompleto'],
      cuil: ['cuil', 'CUIL'],
      fecha_nacimiento: ['fechaNacimiento', 'fecha_nacimiento', 'fechaNac', 'Fecha_Nacimiento'],
      sexo: ['sexo', 'Sexo'],
      estado_civil: ['estadoCivil', 'estado_civil', 'Estado_Civil'],
      celular: ['celular', 'Celular', 'telefono', 'Telefono'],
      telefono: ['telefono', 'Telefono', 'celular', 'Celular'],
      email: ['email', 'Email', 'correo'],
      domicilio: ['domicilio', 'Domicilio', 'domicilio_historico', 'Domicilio_Historico_Solicitud', 'domicilioHistorico'],
      localidad: ['localidad', 'Localidad'],
      condicion: ['condicion', 'Condicion'],
      organismo: ['organismo', 'Organismo'],
      legajo: ['legajo', 'Legajo', 'legajoMunicipal', 'Legajo_Municipal'],
      dependencia: ['dependencia', 'Dependencia', 'dependencia_laboral'],
      dependencia_laboral: ['dependencia_laboral', 'dependencia', 'Dependencia'],
      cargo: ['cargo', 'Cargo'],
      fecha_ingreso_laboral: ['fechaIngresoLaboral', 'Fecha_Ingreso_Laboral', 'fecha_ingreso_laboral', 'fechaIngreso'],
      antiguedad: ['antiguedad', 'Antiguedad', 'antiguedad_texto'],
      situacion_revista: ['situacionRevista', 'situacion_revista', 'Situacion_Revista'],
      banco: ['banco', 'Banco', 'banco_nombre', 'nombreBanco'],
      tipo_cuenta: ['tipoCuenta', 'Tipo_Cuenta', 'tipo_cuenta'],
      nro_cuenta: ['nroCuenta', 'Nro_Cuenta', 'nro_cuenta', 'numeroCuenta'],
      cbu: ['cbu', 'CBU', 'cbu_22'],
      alias: ['alias', 'Alias', 'aliasCbu', 'Alias_CBU', 'alias_cbu'],
      tarjeta_sidecreer_numero: ['tarjetaSidecreerNumero', 'Tarjeta_Sidecreer_Numero', 'tarjeta_sidecreer_numero', 'sidecreerNumero'],
      tarjeta_sidecreer_vencimiento: ['tarjetaSidecreerVencimiento', 'Tarjeta_Sidecreer_Vencimiento', 'tarjeta_sidecreer_vencimiento', 'sidecreerVencimiento'],
      tarjeta_sidecreer_cvv: ['tarjetaSidecreerCvv', 'Tarjeta_Sidecreer_CVV', 'tarjeta_sidecreer_cvv', 'sidecreerCvv'],
      tarjeta_sidecreer_titular: ['tarjetaSidecreerTitular', 'Tarjeta_Sidecreer_Titular', 'tarjeta_sidecreer_titular'],
      drive_folder_url: ['carpetaDriveUrl', 'Carpeta_Drive_URL', 'carpeta_drive_url', 'drive_folder_url'],
    };

    for (const ex of lista) {
      if (!ex || typeof ex !== 'object') continue;
      const sol = (ex.solicitante && typeof ex.solicitante === 'object') ? ex.solicitante : {};
      const dc = (ex.datosContacto && typeof ex.datosContacto === 'object') ? ex.datosContacto : {};
      const dl = (ex.datosLaborales && typeof ex.datosLaborales === 'object') ? ex.datosLaborales : {};
      const sources = [sol, dc, dl, ex];

      Object.keys(mapa).forEach((col) => {
        if (_esCampoVacioAsoc(out[col])) {
          const val = pick(sources, mapa[col]);
          if (val) out[col] = val;
        }
      });

      const pNom = pick(sources, ['parejaNombre', 'Pareja_Nombre', 'pareja_nombre']);
      const pDni = pick(sources, ['parejaDni', 'Pareja_DNI', 'pareja_dni']).replace(/\D/g, '');
      const pEmail = pick(sources, ['parejaEmail', 'Pareja_Email', 'pareja_email']);
      const pTel = pick(sources, ['parejaTelefono', 'Pareja_Telefono', 'pareja_telefono']);
      if (pNom || pDni) {
        const ya = gfAcc.some((g) => (pDni && g.dni === pDni) || (pNom && g.nombre === pNom.toUpperCase()));
        if (!ya) {
          gfAcc.push({
            parentesco: 'Pareja / Cónyuge',
            nombre: pNom.toUpperCase(),
            dni: pDni,
            fecha_nacimiento: '',
            email: pEmail,
            telefono: pTel,
          });
        }
      }

      const aud = (ex.auditoriaIA && typeof ex.auditoriaIA === 'object') ? ex.auditoriaIA : {};
      const resDec = (aud.resumenDecision && typeof aud.resumenDecision === 'object') ? aud.resumenDecision : {};
      const am = (aud.analisisMargen && typeof aud.analisisMargen === 'object') ? aud.analisisMargen : {};
      if (_esCampoVacioAsoc(out.ultimo_recibo_periodo)) {
        const per = pick([resDec, am, aud, ex], ['periodo', 'periodoRecibo', 'periodo_recibo']);
        if (per) out.ultimo_recibo_periodo = per;
      }
      if (out.ultimo_disponible === undefined || out.ultimo_disponible === null) {
        const dNum = Number(am.disponibleRecibo ?? resDec.disponibleRecibo ?? resDec.margenDisponible ?? aud.margenComputable ?? 0);
        if (Number.isFinite(dNum) && dNum > 0) out.ultimo_disponible = dNum;
      }
      if (out.ultimo_sueldo_liquido === undefined || out.ultimo_sueldo_liquido === null) {
        const lNum = Number(am.netoLiquido ?? resDec.sueldoLiquido ?? resDec.sueldoNeto ?? aud.sueldoLiquido ?? 0);
        if (Number.isFinite(lNum) && lNum > 0) out.ultimo_sueldo_liquido = lNum;
      }
      if (out.ultimo_sueldo_bruto === undefined || out.ultimo_sueldo_bruto === null) {
        const bNum = Number(am.totalHaberes ?? resDec.sueldoBrutoTotal ?? aud.sueldoBrutoTotal ?? 0);
        if (Number.isFinite(bNum) && bNum > 0) out.ultimo_sueldo_bruto = bNum;
      }
    }

    if (gfAcc.length > 0) {
      out.grupo_familiar_json = gfAcc;
    }
    return out;
  }

  function _fusionarAsociadoConExpedientes(asocBase, dniClean, expedientes) {
    const extra = _extraerDatosAsociadoDesdeExpedientes(dniClean, expedientes);
    const merged = Object.assign({ dni: dniClean }, asocBase || {});
    const camposRecuperados = [];

    Object.keys(extra).forEach((k) => {
      if (k === 'dni') return;
      if (k === 'grupo_familiar_json') {
        const curGf = _obtenerGrupoFamiliarDeAsociado(merged);
        const addGf = Array.isArray(extra.grupo_familiar_json) ? extra.grupo_familiar_json : [];
        const combinados = [...curGf];
        let added = false;
        addGf.forEach((f) => {
          const ya = combinados.some((c) => (f.dni && c.dni === f.dni) || (f.nombre && c.nombre === f.nombre));
          if (!ya) {
            combinados.push(f);
            added = true;
          }
        });
        if (added) {
          merged.grupo_familiar_json = combinados;
          camposRecuperados.push('grupo_familiar_json');
        }
        return;
      }
      if (_esCampoVacioAsoc(merged[k]) && !_esCampoVacioAsoc(extra[k])) {
        merged[k] = extra[k];
        camposRecuperados.push(k);
      }
    });

    if (!_esCampoVacioAsoc(merged.dependencia_laboral) && _esCampoVacioAsoc(merged.dependencia)) {
      merged.dependencia = merged.dependencia_laboral;
    }
    if (!_esCampoVacioAsoc(merged.telefono) && _esCampoVacioAsoc(merged.celular)) {
      merged.celular = merged.telefono;
    }
    return { asociado: merged, camposRecuperados };
  }

  function _normalizarSolicitudLocalParaPanel(ex) {
    const p = (ex && ex.prestamo) || {};
    const est = String(ex.estado || 'Pendiente').trim();
    return {
      id: ex.supabase_id || ex.id || ex.id_provisorio || ex.idDefinitivoExpediente,
      id_provisorio: ex.id_provisorio || ex.idProvisorio || ex.id || '',
      id_definitivo: ex.id_definitivo || ex.idDefinitivoExpediente || '',
      linea_ayuda: p.lineaNombre || p.linea || ex.linea_ayuda || ex.linea || 'FEDEM',
      monto_solicitado: Number(p.monto || ex.monto_solicitado || ex.monto || 0),
      cuotas_pactadas: Number(p.cuotas || ex.cuotas_pactadas || ex.cuotas || 0),
      estado: est,
      created_at: ex.created_at || ex.fecha || ex.Fecha_Registro || '',
    };
  }

  let _syncExpedientesEnCurso = false;
  async function sincronizarAsociadosDesdeExpedientes(manual = false) {
    if (!_usuarioPuedeVerPadronFichas()) return null;
    if (_syncExpedientesEnCurso) return null;
    _syncExpedientesEnCurso = true;
    const btn = document.getElementById('btnSincronizarPadronDesdeExpedientes');
    const prevTxt = btn ? btn.innerHTML : '';
    if (manual && btn) {
      btn.disabled = true;
      btn.innerHTML = '⏳ Analizando expedientes...';
    }
    try {
      let exps = _obtenerTodosExpedientesMemoria();
      if (manual && exps.length === 0 && typeof global.cargarSolicitudesDesdeNube === 'function') {
        await global.cargarSolicitudesDesdeNube(true).catch(() => {});
        exps = _obtenerTodosExpedientesMemoria();
      }
      const slim = exps.slice(0, 400).map((ex) => ({
        id: ex.id,
        id_provisorio: ex.id_provisorio || ex.idProvisorio,
        id_definitivo: ex.id_definitivo || ex.idDefinitivoExpediente,
        fecha: ex.fecha || ex.created_at || ex.Fecha_Registro,
        carpetaDriveUrl: ex.carpetaDriveUrl,
        solicitante: ex.solicitante || {},
        datosContacto: ex.datosContacto || {},
        datosLaborales: ex.datosLaborales || {},
        auditoriaIA: ex.auditoriaIA ? { resumenDecision: ex.auditoriaIA.resumenDecision, analisisMargen: ex.auditoriaIA.analisisMargen } : undefined,
      }));
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/asociados/sincronizar-desde-expedientes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expedientes: slim, sobreescribir: false }),
      }, 30000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        throw new Error(data.detail || ('HTTP ' + resp.status));
      }
      try {
        sessionStorage.setItem('AMMER_EXP_SYNC_FP', String(exps.length));
      } catch (_e) {}
      if (manual) {
        if (typeof showToast === 'function') {
          showToast(`✅ Padrón sincronizado desde ${data.analizados || slim.length} expedientes (${data.actualizados || 0} actualizados, ${data.creados || 0} nuevos).`);
        }
        if (global._fichaPadronDniActivo) {
          cargarFichaDetalleAsociado(global._fichaPadronDniActivo);
        }
      }
      return data;
    } catch (err) {
      if (manual && typeof showToast === 'function') {
        showToast('⚠️ Error sincronizando desde expedientes: ' + (err.message || String(err)));
      }
      return null;
    } finally {
      _syncExpedientesEnCurso = false;
      if (manual && btn) {
        btn.disabled = false;
        btn.innerHTML = prevTxt || '🔄 Sincronizar Expedientes';
      }
    }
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
  global.irAFirmasDesdeFicha = irAFirmasDesdeFicha;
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
  global.cambiarTabFichaAsociado360 = cambiarTabFichaAsociado360;
  global.formatearFechaAR = formatearFechaAR;
  global.formatearFechaHoraAR = formatearFechaHoraAR;
  global.calcularEdadAR = calcularEdadAR;
  global.formatearFechaConEdadAR = formatearFechaConEdadAR;
  global.abrirModalEditarAsociadoUnificado = abrirModalEditarAsociadoUnificado;
  global.cambiarTabModalEditarAsociado = cambiarTabModalEditarAsociado;
  global.actualizarEdadEditAsoc = actualizarEdadEditAsoc;
  global.actualizarEdadFamiliarRow = actualizarEdadFamiliarRow;
  global.agregarFamiliarEditAsoc = agregarFamiliarEditAsoc;
  global.quitarFamiliarEditAsoc = quitarFamiliarEditAsoc;
  global.guardarEdicionAsociadoUnificado = guardarEdicionAsociadoUnificado;
  global.abrirModalSubirDocumentoAsociado = abrirModalSubirDocumentoAsociado;
  global.onChangeModoVinculoDocAsoc = onChangeModoVinculoDocAsoc;
  global.actualizarPreviewNombreDocAsociado = actualizarPreviewNombreDocAsociado;
  global.enviarDocumentoAsociadoModal = enviarDocumentoAsociadoModal;
  global.abrirModalVincularValidacionExpediente = abrirModalVincularValidacionExpediente;
  global.confirmarVincularValidacionExpediente = confirmarVincularValidacionExpediente;
  global._extraerDatosAsociadoDesdeExpedientes = _extraerDatosAsociadoDesdeExpedientes;
  global._fusionarAsociadoConExpedientes = _fusionarAsociadoConExpedientes;
  async function verComprobanteMutualPayFicha360(ventaId, tipo, nro) {
    try {
      const ext = tipo === 'png' ? 'png' : 'pdf';
      const headers = (typeof getAuthHeaders === 'function' ? getAuthHeaders() : {}) || {};
      const resp = await fetchConTimeout(
        `${RENDER_API_URL}/api/mp-mvp/ventas/${encodeURIComponent(ventaId)}/comprobante.${ext}`,
        { method: 'GET', headers },
        25000
      );
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const urlObj = URL.createObjectURL(blob);
      window.open(urlObj, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(urlObj), 60000);
    } catch (err) {
      if (typeof showToast === 'function') showToast(`⚠️ No se pudo abrir el comprobante ${nro || ''}: ${err.message}`);
    }
  }

  async function solicitarRevalidacionMutualPayFicha360(asociadoId, dni) {
    if (!asociadoId) return;
    if (!window.confirm('¿Solicitar al asociado que vuelva a completar la validación de identidad y firma (Firmas AMMER) en su próximo ingreso a Alianzas y Beneficios?')) return;
    try {
      const headers = Object.assign({ 'Content-Type': 'application/json' }, (typeof getAuthHeaders === 'function' ? getAuthHeaders() : {}) || {});
      const resp = await fetchConTimeout(
        `${RENDER_API_URL}/api/mp-mvp/admin/asociados/${encodeURIComponent(asociadoId)}/onboarding`,
        { method: 'POST', headers, body: JSON.stringify({ accion: 'REVALIDAR' }) },
        20000
      );
      const j = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(j.detail || `HTTP ${resp.status}`);
      if (typeof showToast === 'function') showToast('✅ Re-validación con Firmas AMMER activada para el próximo login.');
      global._fichaTabActiva360 = 'mutualpay';
      if (dni) await cargarFichaDetalleAsociado(dni);
    } catch (err) {
      if (typeof showToast === 'function') showToast(`⚠️ ${err.message}`);
    }
  }

  // =========================================================================
  // ANÁLISIS 360° EN SEGUNDO PLANO, EVALUACIONES IN-PLACE Y SYNC FEDEM/CUAD
  // =========================================================================
  let _analisis360ReqToken = 0;
  let _syncExternos360Cache = { dni: '', cambios: [] };

  function _badgeSemantica4Estados(estadoRaw) {
    const up = String(estadoRaw || '').toUpperCase();
    if (up === 'APTO' || up === 'APROBADO' || up === 'VIGENTE' || up === 'VALIDO') {
      return { bg: '#dcfce7', fg: '#166534', border: '#86efac', label: 'Apto' };
    }
    if (up === 'RECHAZADO' || up === 'INVALIDO' || up === 'ERROR') {
      return { bg: '#fee2e2', fg: '#991b1b', border: '#fca5a5', label: up === 'ERROR' ? 'Error' : 'Alerta crítica' };
    }
    if (up === 'OBSERVADO' || up === 'DATOS_INCOMPLETOS' || up === 'PENDIENTE_VALIDACION') {
      const lbl = up === 'DATOS_INCOMPLETOS' ? 'Faltan datos DNI' : (up === 'PENDIENTE_VALIDACION' ? 'Requiere asistida' : 'Observado');
      return { bg: '#fef3c7', fg: '#92400e', border: '#fcd34d', label: lbl };
    }
    return { bg: '#eff6ff', fg: '#1e40af', border: '#bfdbfe', label: estadoRaw || 'Informativo' };
  }

  function verDetalleBoletinER360() {
    const mods = global._ficha360BgModulosCache || {};
    const bol = mods.boletin_er || null;
    if (!bol) {
      if (typeof showToast === 'function') showToast('No hay detalle de Boletín Oficial ER disponible.');
      return;
    }
    const det = (bol.detalle && typeof bol.detalle === 'object') ? bol.detalle : {};
    const apariciones = Array.isArray(det.apariciones)
      ? det.apariciones
      : (Array.isArray(det.resultados) ? det.resultados : (Array.isArray(det.matches) ? det.matches : []));
    const alertas = Array.isArray(bol.alertas) ? bol.alertas : [];

    let modal = document.getElementById('modalDetalleBoletinER360');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'modalDetalleBoletinER360';
      modal.style.cssText = 'position:fixed;inset:0;z-index:10060;background:rgba(15,23,42,0.55);display:none;align-items:center;justify-content:center;padding:16px;';
      modal.onclick = function (e) { if (e.target === modal) modal.style.display = 'none'; };
      document.body.appendChild(modal);
    }

    const itemsHtml = apariciones.length > 0
      ? apariciones.map(function (ap, idx) {
          const fechaAp = ap.fecha || ap.fecha_boletin || ap.edicion_fecha || '';
          const edicionAp = ap.edicion || ap.numero_boletin || ap.boletin || '';
          const seccionAp = ap.seccion || ap.tipo || '';
          const extractoAp = ap.extracto || ap.fragmento || ap.texto || ap.resumen || ap.contexto || '';
          const urlAp = _safeUrl(ap.url || ap.link || ap.pdf_url);
          return '<div style="padding:10px 12px;border-radius:10px;border:1px solid #e2e8f0;background:#f8fafc;margin-bottom:8px;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
              '<strong style="font-size:0.78rem;color:#0f2744;">Aparición #' + (idx + 1) + (edicionAp ? (' · Boletín ' + sanitizeHTML(String(edicionAp))) : '') + (seccionAp ? (' · ' + sanitizeHTML(String(seccionAp))) : '') + '</strong>' +
              '<span class="tabular-nums" style="font-size:0.72rem;color:#64748b;">' + sanitizeHTML(String(fechaAp || 'Sin fecha')) + '</span>' +
            '</div>' +
            (extractoAp ? ('<div style="font-size:0.75rem;color:#334155;margin-top:6px;line-height:1.4;white-space:pre-wrap;">' + sanitizeHTML(String(extractoAp)) + '</div>') : '') +
            (urlAp ? ('<div style="margin-top:6px;"><a href="' + urlAp + '" target="_blank" rel="noopener noreferrer" style="font-size:0.73rem;font-weight:700;color:#1d4ed8;text-decoration:none;">Abrir publicación en Boletín Oficial ↗</a></div>') : '') +
          '</div>';
        }).join('')
      : '<div style="padding:12px;border-radius:10px;background:#f8fafc;border:1px dashed #cbd5e1;font-size:0.78rem;color:#475569;">' + sanitizeHTML(bol.resumen || 'Sin apariciones detalladas registradas.') + '</div>';

    const alertasHtml = alertas.length > 0
      ? '<div style="margin-top:10px;padding:8px 10px;border-radius:8px;background:#fffbeb;border:1px solid #fde68a;font-size:0.74rem;color:#92400e;"><strong>Alertas detectadas:</strong><ul style="margin:4px 0 0 16px;padding:0;">' +
          alertas.map(function (a) { return '<li>' + sanitizeHTML(String(a)) + '</li>'; }).join('') +
        '</ul></div>'
      : '';

    modal.innerHTML =
      '<div style="background:#ffffff;border-radius:14px;max-width:720px;width:100%;max-height:84vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 50px rgba(15,23,42,0.28);">' +
        '<div style="padding:14px 18px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;gap:10px;">' +
          '<div>' +
            '<h3 style="margin:0;font-size:0.98rem;font-weight:800;color:#0f2744;">Detalle de Análisis — Boletín Oficial ER</h3>' +
            '<div style="font-size:0.74rem;color:#64748b;margin-top:2px;">' + sanitizeHTML(bol.resumen || '') + '</div>' +
          '</div>' +
          '<button type="button" onclick="document.getElementById(\'modalDetalleBoletinER360\').style.display=\'none\'" style="border:none;background:#f1f5f9;color:#334155;width:30px;height:30px;border-radius:8px;font-size:1rem;font-weight:700;cursor:pointer;">✕</button>' +
        '</div>' +
        '<div style="padding:14px 18px;overflow-y:auto;">' +
          itemsHtml +
          alertasHtml +
        '</div>' +
      '</div>';
    modal.style.display = 'flex';
  }

  function _renderizarPanelAnalisis360Bg(dni, data) {
    const grid = document.getElementById('ficha360BgChecksGrid');
    const docGrid = document.getElementById('ficha360DocPilaresGrid');
    const badge = document.getElementById('ficha360BgStatusBadge');
    if (!grid) return;

    const mods = (data && data.modulos) || {};
    const pilDocs = (data && data.pilares_documentales) || {};
    global._ficha360BgModulosCache = mods;

    // Refrescar tarjetas de Documentos del Legajo (SERVICIO, RECIBO, INTEGRAL) si llegaron datos frescos
    if (docGrid && (Object.keys(pilDocs).length > 0 || mods.servicio || mods.recibo_cuad)) {
      const cache = global._fichaAsociadoActivoCache || {};
      const vigCache = cache.vigentes_por_tipo || {};
      const orgAsoc = String((cache.asociado && cache.asociado.organismo) || '');
      const esMun = /MUNICIP|PARAN[AÁ]|SAN BENITO/i.test(orgAsoc) || Boolean(mods.recibo_cuad && mods.recibo_cuad.es_municipal);
      const mergedDocs = Object.assign({}, vigCache, pilDocs);
      if (mods.servicio && mods.servicio.estado) {
        mergedDocs.SERVICIO = {
          estado_resultado: mods.servicio.estado,
          resumen: mods.servicio.resumen,
          created_at: mods.servicio.fecha,
        };
      }
      if (esMun && mods.recibo_cuad && mods.recibo_cuad.estado && mods.recibo_cuad.estado !== 'NO_APLICA') {
        mergedDocs.RECIBO = {
          estado_resultado: mods.recibo_cuad.estado,
          resumen: mods.recibo_cuad.resumen,
          created_at: mods.recibo_cuad.fecha,
        };
      }
      const docKeys = new Set(['SERVICIO', 'RECIBO', 'INTEGRAL']);
      docGrid.innerHTML = PILARES_CONFIG.filter(function (p) { return docKeys.has(p.key); }).map(function (p) {
        const ev = mergedDocs[p.key];
        const stU = String((ev && ev.estado_resultado) || 'NO_EVALUADO').toUpperCase();
        const accent = (stU.includes('APTO') || stU.includes('APROB') || stU.includes('VIGENTE')) ? '#059669'
          : ((stU.includes('OBSERV') || stU.includes('PEND')) ? '#d97706'
          : ((stU.includes('RECHAZ') || stU.includes('VENCID') || stU.includes('BAJA')) ? '#dc2626' : '#cbd5e1'));
        const fechaEv = ev && ev.created_at ? formatearFechaHoraAR(ev.created_at) : '';
        let btnAccDoc = '';
        if (p.key === 'SERVICIO') {
          btnAccDoc = '<button type="button" style="border:none;background:transparent;color:#135596;font-size:0.71rem;font-weight:700;cursor:pointer;padding:0;" onclick="ejecutarAnalisis360Background(\'' + sanitizeHTML(dni) + '\', { forzar: true, modulos: [\'servicio\'] })">Re-consultar</button>';
        } else if (p.key === 'RECIBO') {
          btnAccDoc = esMun
            ? '<button type="button" style="border:none;background:transparent;color:#135596;font-size:0.71rem;font-weight:700;cursor:pointer;padding:0;" onclick="ejecutarAnalisis360Background(\'' + sanitizeHTML(dni) + '\', { forzar: true, modulos: [\'recibo_cuad\'] })">Re-consultar</button>'
            : '<button type="button" class="audit20-btn audit20-btn--secondary" style="padding:3px 9px;font-size:0.71rem;" onclick="if(window.asociadoHub360 && typeof window.asociadoHub360.irEvaluacion===\'function\'){window.asociadoHub360.irEvaluacion(\'fedem\');}else if(typeof window.cambiarVistaPrincipal===\'function\'){window.cambiarVistaPrincipal(\'evaluaciones-fedem\');}">Analizar recibo (FEDEM)</button>';
        }
        return '<div style="padding:0.7rem 0.85rem;border-radius:10px;border:1px solid #e2e8f0;border-left:3.5px solid ' + accent + ';background:#ffffff;display:flex;flex-direction:column;justify-content:space-between;gap:5px;">' +
          '<div>' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;">' +
              '<span style="font-size:0.76rem;font-weight:800;color:#0f172a;">' + p.icon + ' ' + sanitizeHTML(p.label) + '</span>' +
              _badgeEstadoFichaHtml(ev ? ev.estado_resultado : 'NO_EVALUADO', true) +
            '</div>' +
            '<div style="font-size:0.73rem;color:#475569;margin-top:4px;line-height:1.35;">' + sanitizeHTML(ev ? (ev.resumen || 'Validación registrada') : 'Sin evaluación vigente') + '</div>' +
          '</div>' +
          ((fechaEv || btnAccDoc) ? ('<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding-top:5px;border-top:1px dashed #e2e8f0;font-size:0.68rem;color:#94a3b8;"><span class="tabular-nums">' + sanitizeHTML(fechaEv) + '</span>' + btnAccDoc + '</div>') : '') +
        '</div>';
      }).join('');
    }

    const cacheFicha = global._fichaAsociadoActivoCache || {};
    const evDniDoc = pilDocs.DNI || (cacheFicha.vigentes_por_tipo && cacheFicha.vigentes_por_tipo.DNI) || null;

    const defs = [
      { key: 'renaper', titulo: '🪪 DNI / Identidad y RENAPER', pilar: 'RENAPER' },
      { key: 'boletin_er', titulo: 'Boletín Oficial ER', pilar: 'BOLETIN_ER' },
      { key: 'cajajper', titulo: 'Caja de Jubilaciones (CAJAJPER)', pilar: 'CAJAJPER' },
      { key: 'listas_uif', titulo: 'Listas Gubernamentales (UIF / PEP / RePET)', pilar: 'LISTAS_UIF' },
    ];

    const cardsHtml = defs.map(function (def) {
      const m = mods[def.key] || null;
      if (!m) {
        return '<div style="padding:10px;border-radius:10px;border:1px solid #e2e8f0;background:#f8fafc;">' +
          '<div style="font-size:0.78rem;font-weight:800;color:#0f2744;">' + sanitizeHTML(def.titulo) + '</div>' +
          '<div style="font-size:0.73rem;color:#64748b;margin-top:4px;">Sin evaluar aún.</div>' +
        '</div>';
      }
      const sem = _badgeSemantica4Estados(m.estado);
      const fechaTxt = m.fecha ? formatearFechaHoraAR(m.fecha) : '';
      const origenTag = m.desde_cache ? 'caché 7d' : 'en vivo';
      const alertas = Array.isArray(m.alertas) ? m.alertas : [];

      let resumenTexto = m.resumen || 'Sin observaciones.';
      if (def.key === 'renaper') {
        if (/WORKER_RPA|Split View Chrome|Worker RPA/i.test(resumenTexto) || m.estado === 'PENDIENTE_VALIDACION') {
          resumenTexto = 'RENAPER pendiente de validación (podés validar con MetaMap).';
        }
      }
      if (def.key === 'cajajper' && (!m.resumen || m.resumen === 'Sin observaciones.')) {
        const detCj = (m.detalle && typeof m.detalle === 'object') ? m.detalle : {};
        const expsCj = Array.isArray(detCj.expedientes) ? detCj.expedientes : [];
        if (expsCj.length === 0) {
          resumenTexto = 'No registra trámites de jubilación ni pensión en CajaJper.';
        } else {
          const p0 = expsCj[0] || {};
          const extra = [p0.beneficio, p0.area_actual ? ('Área: ' + p0.area_actual) : '', p0.ultimoMovimiento ? ('Últ. mov.: ' + p0.ultimoMovimiento) : ''].filter(Boolean).join(' · ');
          resumenTexto = detCj.tiene_tramites_en_curso
            ? ('Hay trámite de jubilación EN CURSO (' + expsCj.length + '): ' + extra + '.')
            : ('Hubo trámite histórico de jubilación (' + expsCj.length + ', sin trámite activo): ' + extra + '.');
        }
      }

      let bloqueDniUnificado = '';
      if (def.key === 'renaper' && evDniDoc) {
        const resDniLimpio = String(evDniDoc.resumen || 'DNI verificado').replace(/\s*·\s*Dictamen:\s*APROBADO/i, '').trim();
        bloqueDniUnificado =
          '<div style="margin-top:5px;font-size:0.73rem;color:#0f2744;line-height:1.35;">' +
            '<span style="display:inline-block;width:7px;height:7px;border-radius:999px;background:#059669;margin-right:5px;vertical-align:middle;"></span>' +
            '<strong>DNI aprobado:</strong> ' + sanitizeHTML(resDniLimpio) +
          '</div>';
      }

      let extraAccion = '';
      if (def.key === 'renaper' && (m.estado === 'DATOS_INCOMPLETOS' || m.estado === 'PENDIENTE_VALIDACION')) {
        extraAccion =
          '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">' +
            (m.estado === 'DATOS_INCOMPLETOS' ? '<button type="button" class="audit20-btn audit20-btn--secondary" style="padding:3px 8px;font-size:0.71rem;" onclick="abrirModalEditarAsociadoUnificado(\'personales\')">Completar datos DNI</button>' : '') +
            '<button type="button" class="audit20-btn audit20-btn--secondary" style="padding:3px 8px;font-size:0.71rem;" onclick="(async()=>{if(typeof window.ensureLazyModuleReady===\'function\'){await window.ensureLazyModuleReady(\'metamapHub\');}if(typeof window.abrirCentroMetamapConDni===\'function\'){window.abrirCentroMetamapConDni(\'' + sanitizeHTML(dni) + '\');}})()">Validar vía MetaMap</button>' +
          '</div>';
      }
      if (def.key === 'boletin_er' && m.estado !== 'ERROR') {
        extraAccion =
          '<div style="margin-top:6px;">' +
            '<button type="button" class="audit20-btn audit20-btn--secondary" style="padding:3px 9px;font-size:0.71rem;" onclick="verDetalleBoletinER360()">Ver detalle del análisis</button>' +
          '</div>';
      }

      const detalleHtml = alertas.length > 0
        ? '<details class="ui-accordion" style="margin-top:6px;"><summary style="font-size:0.71rem;cursor:pointer;color:#135596;font-weight:700;">Ver alertas (' + alertas.length + ')</summary><div class="ui-accordion-body" style="padding:6px 0 0;font-size:0.72rem;color:#334155;"><ul style="margin:0;padding-left:16px;">' +
            alertas.map(function (a) { return '<li>' + sanitizeHTML(a) + '</li>'; }).join('') +
          '</ul></div></details>'
        : '';

      return '<div style="padding:10px 12px;border-radius:10px;border:1px solid ' + sem.border + ';background:#ffffff;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div>' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">' +
            '<strong style="font-size:0.78rem;color:#0f2744;line-height:1.25;">' + sanitizeHTML(def.titulo) + '</strong>' +
            '<span class="badge-status" style="flex-shrink:0;padding:2px 8px;border-radius:999px;font-size:0.68rem;font-weight:800;background:' + sem.bg + ';color:' + sem.fg + ';">' + sanitizeHTML(sem.label) + '</span>' +
          '</div>' +
          bloqueDniUnificado +
          '<div style="font-size:0.74rem;color:#334155;margin-top:5px;line-height:1.35;">' + sanitizeHTML(resumenTexto) + '</div>' +
          extraAccion +
          detalleHtml +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding-top:6px;border-top:1px dashed #e2e8f0;font-size:0.68rem;color:#64748b;">' +
          '<span class="tabular-nums">' + sanitizeHTML(fechaTxt ? (fechaTxt + ' · ' + origenTag) : origenTag) + '</span>' +
          '<button type="button" style="border:none;background:transparent;color:#135596;font-size:0.71rem;font-weight:700;cursor:pointer;padding:0;" onclick="ejecutarAnalisis360Background(\'' + sanitizeHTML(dni) + '\', { forzar: true, modulos: [\'' + def.key + '\'] })">Re-consultar</button>' +
        '</div>' +
      '</div>';
    }).join('');

    grid.innerHTML = cardsHtml;

    // Actualizar estados resumidos en Datos Económicos y KPI superior en vivo
    if (mods.cajajper && mods.cajajper.estado) {
      const elCaja = document.getElementById('fvEcoCajajperVal');
      if (elCaja) elCaja.textContent = _etiquetaEstadoHumano(mods.cajajper.estado);
    }
    if (mods.boletin_er && mods.boletin_er.estado) {
      const elBol = document.getElementById('fvEcoBoletinVal');
      if (elBol) elBol.textContent = _etiquetaEstadoHumano(mods.boletin_er.estado);
    }

    if (badge) {
      const errs = Object.keys((data && data.errores) || {});
      if (errs.length > 0) {
        badge.textContent = 'Completado con ' + errs.length + ' aviso(s)';
        badge.style.background = '#fef3c7';
        badge.style.color = '#92400e';
      } else {
        badge.textContent = 'Actualizado · ' + formatearFechaHoraAR((data && data.timestamp) || new Date().toISOString());
        badge.style.background = '#dcfce7';
        badge.style.color = '#166534';
      }
    }
  }

  async function ejecutarAnalisis360Background(dni, opts) {
    const dniClean = String(dni || '').replace(/\D/g, '');
    if (!dniClean || dniClean.length < 7) return;
    const myToken = ++_analisis360ReqToken;
    const options = opts || {};
    const badge = document.getElementById('ficha360BgStatusBadge');
    const grid = document.getElementById('ficha360BgChecksGrid');
    if (badge) {
      badge.textContent = options.forzar ? 'Re-consultando fuentes oficiales…' : 'Analizando en segundo plano…';
      badge.style.background = '#eff6ff';
      badge.style.color = '#1d4ed8';
    }
    if (options.forzar && !options.modulos && grid) {
      grid.innerHTML =
        '<div class="ui-skeleton" style="height:86px;border-radius:10px;background:#f1f5f9;"></div>' +
        '<div class="ui-skeleton" style="height:86px;border-radius:10px;background:#f1f5f9;"></div>' +
        '<div class="ui-skeleton" style="height:86px;border-radius:10px;background:#f1f5f9;"></div>' +
        '<div class="ui-skeleton" style="height:86px;border-radius:10px;background:#f1f5f9;"></div>';
    }

    try {
      const headers = Object.assign(
        { 'Content-Type': 'application/json' },
        (typeof getAuthHeaders === 'function' ? getAuthHeaders() : {}) || {}
      );
      const cacheAct = global._fichaAsociadoActivoCache || {};
      const docsHint = Array.isArray(cacheAct.documentos_legajo)
        ? cacheAct.documentos_legajo
            .filter((d) => d && (d.drive_file_id || d.drive_url || d.url))
            .slice(0, 30)
            .map((d) => ({
              tipo_documento: d.tipo_documento,
              nombre_archivo: d.nombre_archivo,
              drive_file_id: d.drive_file_id || d.file_id || d.fileId || null,
              drive_url: d.drive_url || d.url || null,
              mime_type: d.mime_type || 'application/pdf',
            }))
        : [];
      const bodyPayload = {
        forzar: Boolean(options.forzar),
        ttl_dias: options.ttl_dias != null ? Number(options.ttl_dias) : 7,
        modulos: Array.isArray(options.modulos) ? options.modulos : ['boletin_er', 'cajajper', 'listas_uif', 'renaper', 'servicio', 'recibo_cuad'],
        incluir_resumen_ia: true,
        documentos_hint: docsHint,
      };
      const resp = await fetchConTimeout(
        `${RENDER_API_URL}/api/asociados/${encodeURIComponent(dniClean)}/analisis-360`,
        { method: 'POST', headers, body: JSON.stringify(bodyPayload) },
        65000
      );
      const data = await resp.json().catch(() => ({}));
      if (myToken !== _analisis360ReqToken) return;
      if (!resp.ok) throw new Error(data.detail || `HTTP ${resp.status}`);

      // Si solo se re-consultó un módulo individual, mergear con resultados previos en caché
      global._ficha360BgCache = global._ficha360BgCache || {};
      const prev = global._ficha360BgCache[dniClean] || { modulos: {}, errores: {} };
      const merged = Object.assign({}, data, {
        modulos: Object.assign({}, prev.modulos || {}, data.modulos || {}),
      });
      global._ficha360BgCache[dniClean] = merged;
      _renderizarPanelAnalisis360Bg(dniClean, merged);
    } catch (err) {
      if (myToken !== _analisis360ReqToken) return;
      if (badge) {
        badge.textContent = 'Error en análisis de fondo';
        badge.style.background = '#fee2e2';
        badge.style.color = '#991b1b';
      }
      if (grid && !grid.querySelector('.badge-status')) {
        grid.innerHTML =
          '<div style="grid-column:1/-1;padding:10px 12px;border-radius:10px;background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;font-size:0.76rem;">' +
            'No se pudo ejecutar el análisis automático: ' + sanitizeHTML(err.message || String(err)) +
          '</div>';
      }
    }
  }

  async function consultarEvaluacionInPlace360(tipo, dni) {
    const dniClean = String(dni || '').replace(/\D/g, '');
    if (!dniClean) return;
    const boxId = tipo === 'cuad' ? 'fvInPlaceCuadResult' : 'fvInPlaceFedemResult';
    const box = document.getElementById(boxId);
    if (!box) return;
    box.innerHTML = '<div class="ui-skeleton" style="height:44px;border-radius:6px;background:#e2e8f0;"></div>';

    try {
      const headers = Object.assign(
        { 'Content-Type': 'application/json' },
        (typeof getAuthHeaders === 'function' ? getAuthHeaders() : {}) || {}
      );
      if (tipo === 'cuad') {
        const resp = await fetchConTimeout(
          `${RENDER_API_URL}/api/cuad/consultar-disponible`,
          { method: 'POST', headers, body: JSON.stringify({ dni: dniClean, guardarEnBase: true }) },
          35000
        );
        const d = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(d.detail || `HTTP ${resp.status}`);
        if (!d.encontrado) {
          box.innerHTML = '<strong style="color:#92400e;">No encontrado en CUAD Paraná</strong><div style="margin-top:2px;">' + sanitizeHTML(d.mensaje || 'Sin registro activo en padrón municipal.') + '</div>';
          return;
        }
        const plazos = Array.isArray(d.elegibilidad_plazos) ? d.elegibilidad_plazos.join(' / ') + ' cuotas' : '—';
        box.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">' +
            '<strong style="color:#166534;">Encontrado en CUAD</strong>' +
            '<span class="tabular-nums" style="font-weight:800;color:#0f2744;">Disponible: ' + sanitizeHTML(_formatPesosAR(d.disponible)) + '</span>' +
          '</div>' +
          '<div>Legajo: <strong class="tabular-nums">' + sanitizeHTML(d.nro_legajo || '—') + '</strong> · Plazos habilitados: <strong>' + sanitizeHTML(plazos) + '</strong></div>' +
          (d.organismo ? ('<div style="color:#64748b;margin-top:2px;">' + sanitizeHTML(d.organismo) + '</div>') : '');
      } else {
        const resp = await fetchConTimeout(
          `${RENDER_API_URL}/api/fedem-gya/consultar-asociado`,
          { method: 'POST', headers, body: JSON.stringify({ dni: dniClean, incluirDetalle: true }) },
          35000
        );
        const d = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(d.detail || `HTTP ${resp.status}`);
        if (!d.encontrado) {
          box.innerHTML = '<strong style="color:#92400e;">No encontrado en FEDEM GyA</strong><div style="margin-top:2px;">' + sanitizeHTML(d.mensaje || 'Sin registro en padrón FEDEM.') + '</div>';
          return;
        }
        box.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">' +
            '<strong style="color:#166534;">Encontrado en FEDEM GyA</strong>' +
            '<span class="tabular-nums" style="font-weight:800;color:#0f2744;">Cód. #' + sanitizeHTML(d.codigo_cliente || '—') + '</span>' +
          '</div>' +
          '<div>Estado: <strong>' + sanitizeHTML(d.estado || 'ACTIVO') + '</strong> · Convenios: <strong class="tabular-nums">' + sanitizeHTML(String(d.cantidad_convenios != null ? d.cantidad_convenios : (Array.isArray(d.convenios) ? d.convenios.length : 0))) + '</strong></div>';
      }
    } catch (err) {
      box.innerHTML = '<div style="color:#991b1b;">⚠️ ' + sanitizeHTML(err.message || String(err)) + '</div>';
    }
  }

  function cerrarModalSincronizarExternos360() {
    const modal = document.getElementById('modalSyncExternos360');
    if (modal) modal.style.display = 'none';
  }

  function _asegurarModalSincronizarExternos360() {
    let modal = document.getElementById('modalSyncExternos360');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'modalSyncExternos360';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'modalSyncExternos360Title');
    modal.style.cssText = 'display:none;position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.52);align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML =
      '<div style="background:#ffffff;border-radius:14px;border:1px solid #cbd5e1;width:100%;max-width:780px;max-height:88vh;display:flex;flex-direction:column;overflow:hidden;">' +
        '<div style="padding:14px 18px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;gap:10px;background:#f8fafc;">' +
          '<div>' +
            '<h3 id="modalSyncExternos360Title" style="margin:0;font-size:1rem;font-weight:800;color:#0f2744;">Sincronizar y Actualizar Datos desde FEDEM / CUAD</h3>' +
            '<p style="margin:2px 0 0;font-size:0.76rem;color:#64748b;">Compará los datos actuales de la ficha con los portales externos y elegí qué campos aplicar.</p>' +
          '</div>' +
          '<button type="button" aria-label="Cerrar modal" onclick="cerrarModalSincronizarExternos360()" style="border:1px solid #cbd5e1;background:#ffffff;border-radius:8px;width:32px;height:32px;cursor:pointer;font-weight:700;color:#334155;">✕</button>' +
        '</div>' +
        '<div style="padding:12px 18px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">' +
          '<div style="display:flex;align-items:center;gap:14px;font-size:0.8rem;color:#0f2744;font-weight:600;">' +
            '<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="chkSyncFuenteFedem" checked /> FEDEM GyA</label>' +
            '<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="chkSyncFuenteCuad" checked /> CUAD Paraná</label>' +
          '</div>' +
          '<button type="button" id="btnSyncExternosConsultar" class="audit20-btn audit20-btn--navy" style="padding:6px 12px;font-size:0.78rem;">Consultar portales ahora</button>' +
        '</div>' +
        '<div id="modalSyncExternos360Body" style="padding:16px 18px;overflow-y:auto;flex:1;font-size:0.8rem;color:#334155;"></div>' +
        '<div style="padding:12px 18px;border-top:1px solid #e2e8f0;display:flex;justify-content:flex-end;gap:8px;background:#f8fafc;">' +
          '<button type="button" class="audit20-btn audit20-btn--secondary" onclick="cerrarModalSincronizarExternos360()">Cancelar</button>' +
          '<button type="button" id="btnSyncExternosAplicar" class="audit20-btn audit20-btn--emerald" disabled>Aplicar cambios seleccionados</button>' +
        '</div>' +
      '</div>';
    modal.addEventListener('click', function (ev) {
      if (ev.target === modal) cerrarModalSincronizarExternos360();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && modal.style.display === 'flex') cerrarModalSincronizarExternos360();
    });
    document.body.appendChild(modal);
    return modal;
  }

  async function _cargarPreviewSyncExternos360(dni) {
    const body = document.getElementById('modalSyncExternos360Body');
    const btnAplicar = document.getElementById('btnSyncExternosAplicar');
    if (!body) return;
    const chkF = document.getElementById('chkSyncFuenteFedem');
    const chkC = document.getElementById('chkSyncFuenteCuad');
    const fuentes = [];
    if (!chkF || chkF.checked) fuentes.push('fedem');
    if (!chkC || chkC.checked) fuentes.push('cuad');
    if (fuentes.length === 0) {
      body.innerHTML = '<div style="padding:12px;border-radius:10px;background:#fef3c7;color:#92400e;">Seleccioná al menos una fuente (FEDEM GyA o CUAD Paraná).</div>';
      return;
    }

    if (btnAplicar) btnAplicar.disabled = true;
    body.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:10px;">' +
        '<div style="font-size:0.78rem;color:#475569;">Consultando ' + sanitizeHTML(fuentes.map((f) => f.toUpperCase()).join(' + ')) + ' para DNI <strong class="tabular-nums">' + sanitizeHTML(dni) + '</strong>…</div>' +
        '<div class="ui-skeleton" style="height:48px;border-radius:8px;background:#f1f5f9;"></div>' +
        '<div class="ui-skeleton" style="height:48px;border-radius:8px;background:#f1f5f9;"></div>' +
        '<div class="ui-skeleton" style="height:48px;border-radius:8px;background:#f1f5f9;"></div>' +
      '</div>';

    try {
      const headers = Object.assign(
        { 'Content-Type': 'application/json' },
        (typeof getAuthHeaders === 'function' ? getAuthHeaders() : {}) || {}
      );
      const resp = await fetchConTimeout(
        `${RENDER_API_URL}/api/asociados/${encodeURIComponent(dni)}/enriquecer-preview`,
        { method: 'POST', headers, body: JSON.stringify({ fuentes }) },
        45000
      );
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.detail || `HTTP ${resp.status}`);

      const fEst = data.fuentes_estado || {};
      const statusBadges = Object.keys(fEst).map(function (k) {
        const st = fEst[k] || {};
        if (!st.ok) {
          return '<span style="padding:3px 9px;border-radius:999px;font-size:0.72rem;font-weight:700;background:#fee2e2;color:#991b1b;">' + sanitizeHTML(k.toUpperCase()) + ': Error (' + sanitizeHTML(st.error || 'Sin respuesta') + ')</span>';
        }
        return st.encontrado
          ? '<span style="padding:3px 9px;border-radius:999px;font-size:0.72rem;font-weight:700;background:#dcfce7;color:#166534;">' + sanitizeHTML(k.toUpperCase()) + ': Encontrado</span>'
          : '<span style="padding:3px 9px;border-radius:999px;font-size:0.72rem;font-weight:700;background:#f1f5f9;color:#475569;">' + sanitizeHTML(k.toUpperCase()) + ': Sin registro</span>';
      }).join(' ');

      const cambios = Array.isArray(data.cambios) ? data.cambios : [];
      _syncExternos360Cache = { dni: dni, cambios: cambios };

      if (cambios.length === 0) {
        body.innerHTML =
          '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">' + statusBadges + '</div>' +
          '<div style="padding:16px;border-radius:10px;background:#f0fdf4;border:1px solid #bbf7d0;color:#166534;">' +
            '<strong>La ficha ya está al día.</strong> No se encontraron campos nuevos ni diferencias respecto a las fuentes consultadas.' +
          '</div>';
        return;
      }

      const rowsHtml = cambios.map(function (c, idx) {
        const checkedAttr = c.es_vacio_local ? ' checked' : '';
        const valActHtml = c.es_vacio_local
          ? '<span style="color:#94a3b8;font-style:italic;">Vacío</span>'
          : '<span class="tabular-nums">' + sanitizeHTML(String(c.valor_actual)) + '</span>';
        const valExtTxt = c.campo === 'ultimo_disponible' ? _formatPesosAR(c.valor_externo) : String(c.valor_externo);
        return '<tr style="border-bottom:1px solid #e2e8f0;">' +
          '<td style="padding:8px 6px;text-align:center;"><input type="checkbox" class="chk-sync-campo-360" data-idx="' + idx + '"' + checkedAttr + ' aria-label="Aplicar ' + sanitizeHTML(c.etiqueta) + '" /></td>' +
          '<td style="padding:8px 6px;"><strong>' + sanitizeHTML(c.etiqueta) + '</strong><div style="font-size:0.69rem;color:#64748b;">' + sanitizeHTML(c.categoria) + ' · <span style="font-weight:700;color:#1e40af;">' + sanitizeHTML(c.fuente) + '</span></div></td>' +
          '<td style="padding:8px 6px;">' + valActHtml + '</td>' +
          '<td style="padding:8px 6px;font-weight:700;color:#0f2744;" class="tabular-nums">' + sanitizeHTML(valExtTxt) + '</td>' +
        '</tr>';
      }).join('');

      body.innerHTML =
        '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">' + statusBadges + '</div>' +
        '<div style="font-size:0.74rem;color:#475569;margin-bottom:8px;">Los campos vacíos en tu ficha vienen pre-marcados. Marcá manualmente los campos ya existentes solo si querés sobrescribirlos.</div>' +
        '<div style="overflow-x:auto;border:1px solid #e2e8f0;border-radius:10px;">' +
          '<table style="width:100%;border-collapse:collapse;font-size:0.77rem;">' +
            '<thead><tr style="background:#f8fafc;border-bottom:1px solid #cbd5e1;text-align:left;color:#475569;">' +
              '<th style="padding:8px 6px;width:36px;text-align:center;">✓</th>' +
              '<th style="padding:8px 6px;">Campo / Fuente</th>' +
              '<th style="padding:8px 6px;">Actual en Ficha</th>' +
              '<th style="padding:8px 6px;">Nuevo Valor Externo</th>' +
            '</tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
          '</table>' +
        '</div>';

      if (btnAplicar) {
        btnAplicar.disabled = false;
        btnAplicar.onclick = function () { aplicarSincronizacionExternos360(dni); };
      }
    } catch (err) {
      body.innerHTML = '<div style="padding:12px;border-radius:10px;background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;">⚠️ Error consultando fuentes externas: ' + sanitizeHTML(err.message || String(err)) + '</div>';
    }
  }

  async function aplicarSincronizacionExternos360(dni) {
    const chks = Array.from(document.querySelectorAll('.chk-sync-campo-360:checked'));
    if (chks.length === 0) {
      if (typeof showToast === 'function') showToast('Seleccioná al menos un campo para aplicar.');
      return;
    }
    const payload = {};
    chks.forEach(function (chk) {
      const idx = Number(chk.getAttribute('data-idx'));
      const item = (_syncExternos360Cache.cambios || [])[idx];
      if (item && item.campo) {
        payload[item.campo] = item.valor_externo;
      }
    });

    const btnAplicar = document.getElementById('btnSyncExternosAplicar');
    if (btnAplicar) {
      btnAplicar.disabled = true;
      btnAplicar.textContent = 'Guardando…';
    }
    try {
      const headers = Object.assign(
        { 'Content-Type': 'application/json' },
        (typeof getAuthHeaders === 'function' ? getAuthHeaders() : {}) || {}
      );
      const resp = await fetchConTimeout(
        `${RENDER_API_URL}/api/asociados/${encodeURIComponent(dni)}`,
        { method: 'PATCH', headers, body: JSON.stringify(payload) },
        20000
      );
      const d = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(d.detail || `HTTP ${resp.status}`);
      cerrarModalSincronizarExternos360();
      if (typeof showToast === 'function') showToast(`✅ ${Object.keys(payload).length} campo(s) actualizados desde fuentes externas.`);
      await cargarFichaDetalleAsociado(dni);
    } catch (err) {
      if (typeof showToast === 'function') showToast(`⚠️ Error guardando cambios: ${err.message || err}`);
    } finally {
      if (btnAplicar) {
        btnAplicar.disabled = false;
        btnAplicar.textContent = 'Aplicar cambios seleccionados';
      }
    }
  }

  function abrirModalSincronizarExternos360(dni, fuentesDefault) {
    const dniClean = String(dni || '').replace(/\D/g, '');
    if (!dniClean) return;
    const modal = _asegurarModalSincronizarExternos360();
    const listF = Array.isArray(fuentesDefault) && fuentesDefault.length ? fuentesDefault : ['fedem', 'cuad'];
    const chkF = document.getElementById('chkSyncFuenteFedem');
    const chkC = document.getElementById('chkSyncFuenteCuad');
    if (chkF) chkF.checked = listF.includes('fedem');
    if (chkC) chkC.checked = listF.includes('cuad');
    const btnConsultar = document.getElementById('btnSyncExternosConsultar');
    if (btnConsultar) {
      btnConsultar.onclick = function () { _cargarPreviewSyncExternos360(dniClean); };
    }
    modal.style.display = 'flex';
    _cargarPreviewSyncExternos360(dniClean);
  }

  function _obtenerDocLegajo360(docIdx) {
    const cache = global._fichaAsociadoActivoCache;
    if (!cache || !Array.isArray(cache.documentos_legajo)) return null;
    return cache.documentos_legajo[docIdx] || null;
  }

  function _extraerFileIdDoc360(doc) {
    if (!doc) return '';
    const isUuid = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s || '').trim());
    const cands = [doc.drive_file_id, doc.file_id, doc.fileId, doc.driveFileId, doc.id_drive];
    for (let i = 0; i < cands.length; i++) {
      const v = String(cands[i] || '').trim();
      if (v && !isUuid(v) && /^[A-Za-z0-9_-]{15,120}$/.test(v)) return v;
    }
    const u = String(doc.drive_url || doc.urlDrive || doc.url || '').trim();
    const m = u.match(/\/file\/d\/([A-Za-z0-9_-]{15,120})/) || u.match(/[?&]id=([A-Za-z0-9_-]{15,120})/);
    return (m && m[1] && !isUuid(m[1])) ? m[1] : '';
  }

  function previsualizarDocumentoFicha360(docIdx) {
    const doc = _obtenerDocLegajo360(docIdx);
    if (!doc) {
      if (typeof showToast === 'function') showToast('No se encontró el documento seleccionado.');
      return;
    }
    const fileId = _extraerFileIdDoc360(doc);
    const docUrl = _safeUrl(doc.drive_url || doc.url) || (fileId ? ('https://drive.google.com/file/d/' + encodeURIComponent(fileId) + '/view') : '');
    if (typeof global.renderizarDocumento === 'function' && typeof global.abrirModal === 'function') {
      global.renderizarDocumento({
        nombre: doc.nombre_archivo || 'documento.pdf',
        tipo: doc.tipo_documento || 'DOCUMENTO',
        fileId: fileId || undefined,
        urlDrive: docUrl || undefined,
        url: docUrl || undefined,
        dataUrl: doc.dataUrl || undefined,
        tipoMime: doc.mime_type || 'application/pdf',
      }, doc.expediente_id || 'Legajo 360°');
      const btnDescargar = document.getElementById('btnVisorDescargar');
      if (btnDescargar) {
        btnDescargar.onclick = function (e) {
          e.preventDefault();
          descargarDocumentoFicha360(docIdx);
        };
      }
      global.abrirModal('modalVisorDocumento');
      return;
    }
    if (docUrl) {
      window.open(docUrl, '_blank', 'noopener,noreferrer');
    } else if (typeof showToast === 'function') {
      showToast('Este documento no tiene enlace de vista previa disponible.');
    }
  }

  async function descargarDocumentoFicha360(docIdx) {
    const doc = _obtenerDocLegajo360(docIdx);
    if (!doc) {
      if (typeof showToast === 'function') showToast('No se encontró el documento seleccionado.');
      return;
    }
    const nombre = doc.nombre_archivo || 'documento.pdf';
    if (doc.dataUrl) {
      const a = document.createElement('a');
      a.href = doc.dataUrl;
      a.download = nombre;
      a.click();
      return;
    }
    const fileId = _extraerFileIdDoc360(doc);
    if (fileId && typeof RENDER_API_URL === 'string' && RENDER_API_URL && !RENDER_API_URL.includes('[TU_API]') && typeof getApiAuthToken === 'function' && getApiAuthToken()) {
      try {
        const urlProxy = `${RENDER_API_URL}/api/drive/archivo/${encodeURIComponent(fileId)}?download=true`;
        const resp = await fetchConTimeout(urlProxy, { method: 'GET' }, 45000);
        if (resp && resp.ok) {
          const blob = await resp.blob();
          if (blob && blob.size > 0) {
            const objUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = objUrl;
            a.download = nombre;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => { try { URL.revokeObjectURL(objUrl); } catch (_) {} }, 15000);
            return;
          }
        }
      } catch (_) {}
    }
    const dlUrl = fileId
      ? ('https://drive.google.com/uc?export=download&id=' + encodeURIComponent(fileId))
      : _safeUrl(doc.drive_url || doc.url);
    if (dlUrl) {
      const a = document.createElement('a');
      a.href = dlUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    } else if (typeof showToast === 'function') {
      showToast('Este documento no tiene enlace de descarga disponible.');
    }
  }

  async function sincronizarDocumentosDriveFicha360(dni) {
    const dniClean = String(dni || '').replace(/\D/g, '');
    if (!dniClean) return;
    const btn = document.getElementById('btnSyncDriveLegajo360');
    const prevTxt = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Sincronizando...';
    }
    try {
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/asociados/${encodeURIComponent(dniClean)}/sincronizar-drive-legajo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }, 60000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        throw new Error(data.detail || data.error || `HTTP ${resp.status}`);
      }
      const totAct = (Number(data.documentos_actualizados) || 0) + (Number(data.expedientes_actualizados) || 0);
      if (typeof showToast === 'function') {
        if (totAct > 0) {
          showToast(`✅ Drive sincronizado: ${data.archivos_en_drive || 0} archivo(s) escaneados, ${totAct} registro(s) vinculados.`);
        } else if (data.mensaje) {
          showToast(data.mensaje);
        } else {
          showToast(`Drive escaneado (${data.archivos_en_drive || 0} archivo(s) en ${data.carpetas_escaneadas || 0} carpeta(s)). Sin enlaces nuevos pendientes.`);
        }
      }
      await cargarFichaDetalleAsociado(dniClean);
    } catch (err) {
      if (typeof showToast === 'function') {
        showToast(`⚠️ No se pudo sincronizar Drive: ${err.message || err}`);
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = prevTxt || 'Sincronizar Drive';
      }
    }
  }

  global.ejecutarAnalisis360Background = ejecutarAnalisis360Background;
  global.consultarEvaluacionInPlace360 = consultarEvaluacionInPlace360;
  global.abrirModalSincronizarExternos360 = abrirModalSincronizarExternos360;
  global.cerrarModalSincronizarExternos360 = cerrarModalSincronizarExternos360;
  global.aplicarSincronizacionExternos360 = aplicarSincronizacionExternos360;
  global.sincronizarAsociadosDesdeExpedientes = sincronizarAsociadosDesdeExpedientes;
  global.verComprobanteMutualPayFicha360 = verComprobanteMutualPayFicha360;
  global.solicitarRevalidacionMutualPayFicha360 = solicitarRevalidacionMutualPayFicha360;
  global.previsualizarDocumentoFicha360 = previsualizarDocumentoFicha360;
  global.descargarDocumentoFicha360 = descargarDocumentoFicha360;
  global.sincronizarDocumentosDriveFicha360 = sincronizarDocumentosDriveFicha360;
  function toggleFiltrosAvanzadosPadron() {
    const panel = document.getElementById('panelFiltrosAvanzadosPadron');
    if (!panel) return;
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
  }

  function limpiarFiltrosAvanzadosPadron() {
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    setVal('selectFiltroEstadoFichaPadron', 'TODOS');
    setVal('selectFiltroFuentePadron', 'TODAS');
    setVal('selectFiltroPrestamosFedemPadron', 'TODOS');
    setVal('selectFiltroOrganismoPadron', 'TODOS');
    setVal('inputFiltroLocalidadPadron', '');
    setVal('selectFiltroCondicionPadron', 'TODOS');
    setVal('selectFiltroDisponiblePadron', 'TODOS');
    setVal('selectFiltroSexoPadron', 'TODOS');
    const badgeEl = document.getElementById('badgeCountFiltrosPadron');
    if (badgeEl) {
      badgeEl.textContent = '0';
      badgeEl.style.display = 'none';
    }
    buscarPadronFichasAsociados();
  }

  // ============================================================================
  // SINCRONIZACIÓN MASIVA DEL PADRÓN (FEDEM GyA + CUAD) + AUTO-ENRIQUECIMIENTO
  // ============================================================================
  let _padronSyncPollTimer = null;
  let _padronSyncPollInFlight = false;
  let _padronSyncUltimoProc = -1;
  const _autoEnrichDnisDone = new Set();

  function _renderBarraProgresoSyncPadron(estado) {
    const wrap = document.getElementById('padronSyncMasivoProgressWrap');
    const txt = document.getElementById('padronSyncMasivoProgressText');
    const bar = document.getElementById('padronSyncMasivoProgressBar');
    const meta = document.getElementById('padronSyncMasivoMeta');
    const btnStop = document.getElementById('btnDetenerSyncPadronMasivo');
    if (!wrap || !estado) return;

    const running = Boolean(estado.running);
    const fase = String(estado.fase || 'INACTIVO').toUpperCase();
    if (!running && fase === 'INACTIVO') {
      wrap.style.display = 'none';
      return;
    }

    wrap.style.display = 'block';
    const pct = Number(estado.porcentaje || 0);
    const proc = Number(estado.procesados || 0);
    const tot = Number(estado.total_estimado || 0);
    const cre = Number(estado.creados || 0);
    const act = Number(estado.actualizados || 0);
    const err = Number(estado.errores || 0);

    if (bar) {
      bar.style.width = (running ? Math.max(6, Math.min(98, pct || 15)) : 100) + '%';
      bar.style.background = fase === 'COMPLETADO' ? '#065f46' : (fase === 'CANCELADO' ? '#92400e' : '#135596');
    }
    if (txt) {
      const totLabel = tot > 0 ? (' / ' + tot.toLocaleString('es-AR')) : '';
      txt.textContent = 'Sincronización Padrón [' + fase + '] · Procesados: ' + proc.toLocaleString('es-AR') + totLabel + ' · Nuevos: ' + cre + ' · Actualizados: ' + act + (err ? (' · Errores: ' + err) : '');
    }
    if (meta) {
      const pf = estado.por_fuente || {};
      const fMeta = pf.fedem ? ('FEDEM: ' + (pf.fedem.leidos || 0) + ' (pág. ' + (pf.fedem.paginas || 0) + ')') : '';
      const cMeta = pf.cuad ? ('CUAD: ' + (pf.cuad.leidos || 0)) : '';
      const ultDni = estado.ultimo_dni ? ('Último DNI: ' + estado.ultimo_dni) : '';
      const errTxt = estado.ultimo_error ? (' · Aviso: ' + estado.ultimo_error) : '';
      meta.textContent = [fMeta, cMeta, ultDni].filter(Boolean).join(' · ') + errTxt;
    }
    if (btnStop) {
      btnStop.style.display = running ? 'inline-flex' : 'none';
      btnStop.disabled = Boolean(estado.cancel_requested);
    }
  }

  function _detenerPollingSyncPadronLocal() {
    if (_padronSyncPollTimer) {
      clearInterval(_padronSyncPollTimer);
      _padronSyncPollTimer = null;
    }
    _padronSyncPollInFlight = false;
  }

  async function _consultarEstadoSyncPadron360() {
    if (_padronSyncPollInFlight) return;
    _padronSyncPollInFlight = true;
    try {
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/asociados/sincronizar-padron-masivo/estado`, { method: 'GET' }, 10000);
      if (!resp || !resp.ok) return;
      const data = await resp.json().catch(() => ({}));
      const est = data && data.estado;
      if (!est) return;
      _renderBarraProgresoSyncPadron(est);
      _renderEstadoModalSyncPadron(est);
      const procNow = Number(est.procesados || 0);
      if (est.running) {
        if (procNow > _padronSyncUltimoProc && global.asociadoHub360 && typeof global.asociadoHub360.refreshDashboard === 'function') {
          _padronSyncUltimoProc = procNow;
          global.asociadoHub360.refreshDashboard();
        }
      } else {
        _detenerPollingSyncPadronLocal();
        if (global.asociadoHub360 && typeof global.asociadoHub360.refreshDashboard === 'function') {
          global.asociadoHub360.refreshDashboard();
        }
        if (_padronSyncUltimoProc >= 0 && typeof showToast === 'function') {
          showToast('Sincronización de padrón ' + String(est.fase || 'COMPLETADA').toLowerCase() + ': ' + (est.creados || 0) + ' nuevo(s), ' + (est.actualizados || 0) + ' actualizado(s).');
        }
        _padronSyncUltimoProc = -1;
      }
    } catch (_e) {
      // Silencioso en polling
    } finally {
      _padronSyncPollInFlight = false;
    }
  }

  function _iniciarPollingSyncPadron360() {
    _detenerPollingSyncPadronLocal();
    _padronSyncUltimoProc = 0;
    _padronSyncPollTimer = setInterval(_consultarEstadoSyncPadron360, 2500);
  }

  async function verificarSyncPadronActivo360() {
    if (_padronSyncPollTimer) return;
    try {
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/asociados/sincronizar-padron-masivo/estado`, { method: 'GET' }, 8000);
      if (!resp || !resp.ok) return;
      const data = await resp.json().catch(() => ({}));
      if (data && data.estado && data.estado.running) {
        _renderBarraProgresoSyncPadron(data.estado);
        _iniciarPollingSyncPadron360();
      }
    } catch (_e) {
      // No bloquear render
    }
  }

  function _renderEstadoModalSyncPadron(est) {
    const box = document.getElementById('modalSyncPadronEstadoBox');
    const btnStart = document.getElementById('btnConfirmarSyncPadronExterno');
    if (!box) return;
    if (!est || typeof est !== 'object') {
      box.innerHTML = '<div style="color:#64748b;">Sin datos previos de sincronización general del padrón.</div>';
      if (btnStart) btnStart.disabled = false;
      return;
    }

    const running = Boolean(est.running);
    const fase = String(est.fase || 'INACTIVO').toUpperCase();
    const ultIso = est.ultima_sincronizacion_general_at || est.finished_at || '';
    const ultTxt = ultIso ? formatearFechaHoraAR(ultIso) : 'Sin sincronización previa registrada';

    if (running) {
      const proc = Number(est.procesados || 0);
      const tot = Number(est.total_estimado || 0);
      box.style.background = '#eff6ff';
      box.style.borderColor = '#bfdbfe';
      box.style.color = '#1e3a8a';
      box.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">' +
          '<strong>Sincronización en curso (' + sanitizeHTML(fase) + ')</strong>' +
          '<button type="button" onclick="detenerSincronizacionPadronMasivo360()" style="padding:3px 9px;border-radius:7px;border:1px solid #fecdd3;background:#fff1f2;color:#9f1239;font-size:0.71rem;font-weight:700;cursor:pointer;">Detener</button>' +
        '</div>' +
        '<div class="tabular-nums" style="margin-top:4px;">Procesados: ' + proc.toLocaleString('es-AR') + (tot > 0 ? (' / ' + tot.toLocaleString('es-AR')) : '') + ' · Nuevos: ' + (est.creados || 0) + ' · Actualizados: ' + (est.actualizados || 0) + '</div>' +
        '<div class="tabular-nums" style="font-size:0.71rem;color:#475569;margin-top:3px;">Última sincronización general previa: ' + sanitizeHTML(ultTxt) + '</div>';
      if (btnStart) btnStart.disabled = true;
      return;
    }

    box.style.background = '#f8fafc';
    box.style.borderColor = '#cbd5e1';
    box.style.color = '#0f2744';
    const detalleUlt = (est.procesados > 0 && fase !== 'INACTIVO')
      ? ('<div class="tabular-nums" style="font-size:0.72rem;color:#475569;margin-top:3px;">Última ejecución (' + sanitizeHTML(fase) + '): ' + (est.creados || 0) + ' nuevo(s), ' + (est.actualizados || 0) + ' actualizado(s)' + (est.errores ? (', ' + est.errores + ' error(es)') : '') + (est.iniciado_por ? (' · Por: ' + sanitizeHTML(est.iniciado_por)) : '') + '</div>')
      : '';
    box.innerHTML =
      '<div class="tabular-nums"><strong>Última sincronización general del padrón:</strong> ' + sanitizeHTML(ultTxt) + '</div>' +
      detalleUlt;
    if (btnStart) btnStart.disabled = false;
  }

  async function abrirModalSyncPadronExterno360() {
    const box = document.getElementById('modalSyncPadronEstadoBox');
    if (box) box.innerHTML = '<div style="color:#64748b;">Consultando estado de sincronización...</div>';
    if (typeof abrirModal === 'function') abrirModal('modalSyncPadronExterno360');
    try {
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/asociados/sincronizar-padron-masivo/estado`, { method: 'GET' }, 10000);
      if (resp && resp.ok) {
        const data = await resp.json().catch(() => ({}));
        if (data && data.estado) {
          _renderEstadoModalSyncPadron(data.estado);
          if (data.estado.running) {
            _renderBarraProgresoSyncPadron(data.estado);
            _iniciarPollingSyncPadron360();
          }
          return;
        }
      }
      _renderEstadoModalSyncPadron(null);
    } catch (_e) {
      _renderEstadoModalSyncPadron(null);
    }
  }

  async function iniciarSincronizacionPadronMasivo360() {
    const chkFedem = document.getElementById('chkSyncPadronFedem');
    const chkCuad = document.getElementById('chkSyncPadronCuad');
    const chkSoloAct = document.getElementById('chkSyncPadronSoloActivosFedem');
    const chkSoloCuadMod = document.getElementById('chkSyncPadronSoloSociosCuad');
    const fuentes = [];
    if (!chkFedem || chkFedem.checked) fuentes.push('fedem');
    if (!chkCuad || chkCuad.checked) fuentes.push('cuad');
    if (fuentes.length === 0) {
      if (typeof showToast === 'function') showToast('Seleccioná al menos una fuente (FEDEM GyA o CUAD).');
      return;
    }
    const btn = document.getElementById('btnConfirmarSyncPadronExterno');
    if (btn) btn.disabled = true;
    try {
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/asociados/sincronizar-padron-masivo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fuentes,
          solo_activos_fedem: Boolean(chkSoloAct && chkSoloAct.checked),
          solo_socios_modelo_cuad: Boolean(!chkSoloCuadMod || chkSoloCuadMod.checked),
          sobreescribir_existentes: false,
        }),
      }, 20000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        throw new Error(data.detail || ('HTTP ' + resp.status));
      }
      if (typeof cerrarModal === 'function') cerrarModal('modalSyncPadronExterno360');
      if (data.estado) _renderBarraProgresoSyncPadron(data.estado);
      _iniciarPollingSyncPadron360();
      if (typeof showToast === 'function') showToast(data.mensaje || 'Sincronización masiva iniciada en segundo plano.');
    } catch (err) {
      if (typeof showToast === 'function') showToast('Error iniciando sincronización masiva: ' + (err.message || String(err)));
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function detenerSincronizacionPadronMasivo360() {
    try {
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/asociados/sincronizar-padron-masivo/detener`, { method: 'POST' }, 10000);
      const data = await resp.json().catch(() => ({}));
      if (data && data.estado) _renderBarraProgresoSyncPadron(data.estado);
      if (typeof showToast === 'function') showToast('Se solicitó detener la sincronización masiva.');
    } catch (_e) {
      // Silencioso
    }
  }

  async function _autoEnriquecerFichaFaltantesBackground(dniClean, asoc) {
    if (!dniClean || _autoEnrichDnisDone.has(dniClean) || !asoc) return;
    const faltaDetalle = !asoc.cbu || !asoc.banco || !asoc.fecha_nacimiento || !asoc.sexo;
    if (!faltaDetalle) return;
    _autoEnrichDnisDone.add(dniClean);
    try {
      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/asociados/${encodeURIComponent(dniClean)}/enriquecer-preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fuentes: ['fedem', 'cuad'], nro_legajo: asoc.legajo || null }),
      }, 25000);
      if (!resp || !resp.ok) return;
      const data = await resp.json().catch(() => ({}));
      const campos = Array.isArray(data.campos) ? data.campos : [];
      const patch = {};
      campos.forEach((c) => {
        if (c && c.estado === 'NUEVO' && c.campo && c.valor_propuesto !== null && c.valor_propuesto !== undefined && String(c.valor_propuesto).trim() !== '') {
          patch[c.campo] = c.valor_propuesto;
        }
      });
      if (Object.keys(patch).length === 0) return;
      const respPatch = await fetchConTimeout(`${RENDER_API_URL}/api/asociados/${encodeURIComponent(dniClean)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      }, 15000);
      if (respPatch && respPatch.ok && global._fichaPadronDniActivo === dniClean) {
        if (typeof showToast === 'function') {
          showToast('Ficha completada automáticamente con ' + Object.keys(patch).length + ' dato(s) faltante(s) desde FEDEM / CUAD.');
        }
        cargarFichaDetalleAsociado(dniClean);
      }
    } catch (_err) {
      // Silencioso en segundo plano
    }
  }

  async function exportarPadronAsociadosExcel360() {
    const btn = document.getElementById('btnExportarPadronExcel360');
    const prevTxt = btn ? btn.textContent : 'Exportar Excel';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Generando Excel...';
    }
    try {
      const val = (id) => {
        const el = document.getElementById(id);
        return el ? String(el.value || '').trim() : '';
      };
      const qs = new URLSearchParams();
      const q = val('inputBuscarFichaPadron');
      const est = val('selectFiltroEstadoFichaPadron');
      const org = val('selectFiltroOrganismoPadron');
      const loc = val('inputFiltroLocalidadPadron');
      const cond = val('selectFiltroCondicionPadron');
      const disp = val('selectFiltroDisponiblePadron');
      const sexo = val('selectFiltroSexoPadron');
      const fuente = val('selectFiltroFuentePadron');
      const prest = val('selectFiltroPrestamosFedemPadron');

      if (q) qs.set('q', q);
      if (est && est !== 'TODOS') qs.set('estado_perfil', est);
      if (org && org !== 'TODOS') qs.set('organismo', org);
      if (loc) qs.set('localidad', loc);
      if (cond && cond !== 'TODOS') qs.set('condicion', cond);
      if (disp && disp !== 'TODOS') qs.set('con_disponible', disp);
      if (sexo && sexo !== 'TODOS') qs.set('sexo', sexo);
      if (fuente && fuente !== 'TODAS') qs.set('fuente', fuente);
      if (prest === 'ACTIVOS') qs.set('solo_activos_fedem', 'true');
      if (prest === 'CON_PRESTAMOS') qs.set('con_prestamos', 'true');

      const url = `${RENDER_API_URL}/api/asociados/directorio/exportar-excel` + (qs.toString() ? ('?' + qs.toString()) : '');
      const resp = await fetchConTimeout(url, { method: 'GET' }, 90000);
      if (!resp || !resp.ok) {
        const errData = resp ? await resp.json().catch(() => ({})) : {};
        throw new Error(errData.detail || ('HTTP ' + (resp ? resp.status : 'ERROR')));
      }
      const blob = await resp.blob();
      const dispHdr = resp.headers.get('content-disposition') || '';
      const mFn = dispHdr.match(/filename="?([^";]+)"?/i);
      const filename = (mFn && mFn[1]) ? mFn[1] : ('PADRON_ASOCIADOS_MUTUAL_MODELO_' + new Date().toISOString().slice(0, 10) + '.xlsx');

      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        try { document.body.removeChild(a); } catch (_e) {}
        URL.revokeObjectURL(blobUrl);
      }, 1500);
      if (typeof showToast === 'function') showToast('Informe Excel descargado (' + filename + ').');
    } catch (err) {
      if (typeof showToast === 'function') showToast('No se pudo exportar el Excel del padrón: ' + (err.message || String(err)));
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = prevTxt || 'Exportar Excel';
      }
    }
  }

  global.abrirModalSyncPadronExterno360 = abrirModalSyncPadronExterno360;
  global.iniciarSincronizacionPadronMasivo360 = iniciarSincronizacionPadronMasivo360;
  global.detenerSincronizacionPadronMasivo360 = detenerSincronizacionPadronMasivo360;
  global.verificarSyncPadronActivo360 = verificarSyncPadronActivo360;
  global.exportarPadronAsociadosExcel360 = exportarPadronAsociadosExcel360;

  // ============================================================================
  // AUDITORÍA INDIVIDUAL DE DOCUMENTACIÓN (FICHA 360°)
  // ============================================================================
  let _docAuditActivoState = { docIdx: -1, dni: '', resultado: null };

  function _coloresSemaforoDoc360(estadoRaw) {
    const up = String(estadoRaw || '').toUpperCase();
    if (up === 'APTO' || up === 'APROBADO' || up === 'VIGENTE' || up === 'COINCIDE' || up === 'OK' || up === 'BAJO' || up === 'SITUACION_NORMAL' || up === 'SIN_REGISTROS') {
      return { bg: '#ecfdf5', fg: '#065f46', bd: '#a7f3d0' };
    }
    if (up === 'RECHAZADO' || up === 'VENCIDO' || up === 'DIFIERE' || up === 'FALLA' || up === 'ALTO') {
      return { bg: '#fff1f2', fg: '#9f1239', bd: '#fecdd3' };
    }
    if (up === 'OBSERVADO' || up === 'POR_VENCER' || up === 'MEDIO' || up === 'SEGUIMIENTO' || up === 'CON_ATRASO_INFORMATIVO' || up === 'PENDIENTE_VALIDACION') {
      return { bg: '#fffbeb', fg: '#92400e', bd: '#fde68a' };
    }
    return { bg: '#f1f5f9', fg: '#475569', bd: '#cbd5e1' };
  }

  function _pillDoc360(texto, estadoRaw) {
    const c = _coloresSemaforoDoc360(estadoRaw);
    return '<span style="display:inline-flex;align-items:center;padding:2px 8px;border-radius:9999px;font-size:10px;font-weight:700;background:' + c.bg + ';color:' + c.fg + ';border:1px solid ' + c.bd + ';white-space:nowrap;">' + sanitizeHTML(texto) + '</span>';
  }

  function _renderSkeletonAuditoriaDoc360(docItem, mensajeEstado) {
    return (
      '<div style="padding:0.85rem 1rem;border-radius:12px;background:#f8fafc;border:1px solid #cbd5e1;margin-bottom:0.85rem;">' +
        '<div style="font-size:0.82rem;font-weight:700;color:#0f2744;">' + sanitizeHTML(mensajeEstado || 'Auditando documento...') + '</div>' +
        '<div style="font-size:0.74rem;color:#475569;margin-top:4px;">' +
          sanitizeHTML((docItem && docItem.tipo_documento) || 'DOCUMENTO') + ' · <span style="font-family:monospace;">' + sanitizeHTML((docItem && docItem.nombre_archivo) || '') + '</span>' +
        '</div>' +
        '<div style="font-size:0.72rem;color:#64748b;margin-top:4px;">Ejecutando análisis forense (metadatos, revisiones PDF, overlays, ELA), validación por tipo, cruce con Ficha 360° y motores externos aplicables...</div>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.65rem;margin-bottom:0.85rem;">' +
        '<div class="ui-skeleton" style="height:68px;border-radius:10px;"></div>' +
        '<div class="ui-skeleton" style="height:68px;border-radius:10px;"></div>' +
        '<div class="ui-skeleton" style="height:68px;border-radius:10px;"></div>' +
      '</div>' +
      '<div class="ui-skeleton" style="height:110px;border-radius:12px;"></div>'
    );
  }

  function _renderResultadoAuditoriaDocumentoHtml(res, docItem) {
    if (!res || typeof res !== 'object') {
      return '<div style="padding:1rem;color:#64748b;font-size:0.82rem;">Sin resultado de auditoría disponible.</div>';
    }
    const dictamen = String(res.dictamen || 'OBSERVADO').toUpperCase();
    const sem = _coloresSemaforoDoc360(dictamen);
    const score = Number.isFinite(Number(res.score_confianza)) ? Number(res.score_confianza) : null;
    const forense = res.forense && typeof res.forense === 'object' ? res.forense : {};
    const riesgoF = String(forense.nivel_riesgo || 'BAJO').toUpperCase();
    const valTipo = res.validacion_tipo && typeof res.validacion_tipo === 'object' ? res.validacion_tipo : {};
    const vigencia = String(valTipo.vigencia_estado || 'NO_APLICA').toUpperCase();
    const cruce = Array.isArray(res.cruce_ficha) ? res.cruce_ficha : [];
    const alertas = Array.isArray(res.alertas) ? res.alertas : [];
    const fuentes = res.fuentes_externas && typeof res.fuentes_externas === 'object' ? res.fuentes_externas : {};
    const motores = Array.isArray(res.motores_utilizados) ? res.motores_utilizados : [];

    const totalCruce = cruce.filter(c => c.estado !== 'SIN_DATO').length;
    const okCruce = cruce.filter(c => c.estado === 'COINCIDE').length;
    const diffCruce = cruce.filter(c => c.estado === 'DIFIERE').length;
    const cruceEstado = diffCruce > 0 ? 'DIFIERE' : (totalCruce > 0 ? 'COINCIDE' : 'SIN_DATO');
    const cruceTexto = totalCruce > 0 ? (okCruce + ' / ' + totalCruce + ' coinciden') : 'Sin campos cruzados';

    // 1. Banner de supervisión humana IA (DESIGN.md)
    const bannerSupervision =
      '<div class="ai-supervision-banner" style="margin-bottom:0.75rem;padding:0.55rem 0.8rem;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;font-size:0.73rem;color:#334155;">' +
        '<strong>Supervisión humana obligatoria:</strong> Los indicadores forenses (incluyendo ELA) y las extracciones asistidas por IA tienen carácter orientativo y no vinculante. La decisión final corresponde al analista.' +
      '</div>';

    // 2. Banner de dictamen + alertas priorizadas
    const alertasListHtml = alertas.length > 0
      ? '<ul style="margin:0.45rem 0 0 1.1rem;padding:0;font-size:0.76rem;line-height:1.45;">' +
          alertas.map(a => {
            const sev = String((a && a.severidad) || 'MEDIA').toUpperCase();
            const msg = typeof a === 'string' ? a : (a.mensaje || '');
            return '<li style="margin-bottom:2px;"><strong>[' + sanitizeHTML(sev) + ']</strong> ' + sanitizeHTML(msg) + '</li>';
          }).join('') +
        '</ul>'
      : '<div style="font-size:0.76rem;margin-top:4px;">Sin hallazgos críticos ni discrepancias detectadas.</div>';

    const bannerDictamen =
      '<div style="border-radius:12px;padding:0.85rem 1rem;background:' + sem.bg + ';border:1px solid ' + sem.bd + ';color:' + sem.fg + ';margin-bottom:0.85rem;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">' +
          '<div style="font-size:0.9rem;font-weight:800;">Dictamen: ' + sanitizeHTML(_etiquetaEstadoHumano(dictamen)) + ' · ' + sanitizeHTML(res.categoria || (docItem && docItem.tipo_documento) || 'DOCUMENTO') + '</div>' +
          (score !== null ? '<span class="tabular-nums" style="font-size:0.76rem;font-weight:800;padding:2px 9px;border-radius:9999px;background:rgba(255,255,255,0.75);border:1px solid ' + sem.bd + ';">Confianza ' + score + '/100</span>' : '') +
        '</div>' +
        alertasListHtml +
      '</div>';

    // 3. 3 KPIs clave (Regla 3-5-1, tabular-nums)
    const kpisHtml =
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:0.65rem;margin-bottom:0.85rem;">' +
        '<div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;padding:0.65rem 0.8rem;">' +
          '<div style="font-size:11px;color:#64748b;font-weight:600;text-transform:uppercase;">Integridad Forense</div>' +
          '<div style="margin-top:4px;display:flex;align-items:center;gap:0.4rem;">' + _pillDoc360('Riesgo ' + riesgoF, riesgoF) + '</div>' +
        '</div>' +
        '<div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;padding:0.65rem 0.8rem;">' +
          '<div style="font-size:11px;color:#64748b;font-weight:600;text-transform:uppercase;">Vigencia / Vencimiento</div>' +
          '<div style="margin-top:4px;display:flex;align-items:center;gap:0.4rem;">' + _pillDoc360(vigencia.replace(/_/g, ' '), vigencia) + '</div>' +
        '</div>' +
        '<div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;padding:0.65rem 0.8rem;">' +
          '<div style="font-size:11px;color:#64748b;font-weight:600;text-transform:uppercase;">Cruce Ficha 360°</div>' +
          '<div class="tabular-nums" style="margin-top:4px;display:flex;align-items:center;gap:0.4rem;">' + _pillDoc360(cruceTexto, cruceEstado) + '</div>' +
        '</div>' +
      '</div>';

    // 4. Botones bajo demanda de motores externos (incluye BCRA opcional)
    const botonesMotores = [
      { key: 'renaper', label: 'RENAPER' },
      { key: 'metamap', label: 'MetaMap' },
      { key: 'boletin_er', label: 'Boletín ER' },
      { key: 'cajajper', label: 'CajaJper' },
      { key: 'cuad', label: 'CUAD' },
      { key: 'fedem_gya', label: 'FEDEM GyA' },
      { key: 'bcra', label: 'BCRA (Opcional)' }
    ];
    const barraMotoresHtml =
      '<div style="padding:0.65rem 0.8rem;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;margin-bottom:0.85rem;">' +
        '<div style="font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;margin-bottom:0.45rem;">Consultar / Re-ejecutar motor externo bajo demanda</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:0.4rem;">' +
          botonesMotores.map(m => {
            const yaCorrido = Boolean(fuentes[m.key]);
            return '<button type="button" onclick="ejecutarMotorExternoDoc360(\'' + m.key + '\')" ' +
              'style="padding:4px 9px;border-radius:7px;border:1px solid ' + (m.key === 'bcra' ? '#0f2744' : '#cbd5e1') + ';background:' + (yaCorrido ? '#eff6ff' : '#ffffff') + ';color:#0f2744;font-size:0.72rem;font-weight:700;cursor:pointer;">' +
              sanitizeHTML(m.label) + (yaCorrido ? ' ✓' : '') +
            '</button>';
          }).join('') +
        '</div>' +
      '</div>';

    // 5. Acordeón Forense y Adulteraciones
    const estPdf = forense.estructura_pdf && typeof forense.estructura_pdf === 'object' ? forense.estructura_pdf : null;
    const ela = forense.ela && typeof forense.ela === 'object' ? forense.ela : null;
    const meta = forense.metadatos && typeof forense.metadatos === 'object' ? forense.metadatos : {};
    const indForenses = Array.isArray(forense.indicadores_edicion) ? forense.indicadores_edicion : [];

    const forenseBody =
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:0.5rem;margin-bottom:0.55rem;">' +
        '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:0.5rem;"><div style="font-size:10px;color:#64748b;">Archivo / Tamaño</div><div class="tabular-nums" style="font-size:0.76rem;font-weight:700;color:#0f172a;">' + sanitizeHTML(forense.tipo_archivo || '-') + ' · ' + sanitizeHTML(Math.round((forense.tamano_bytes || 0) / 1024) + ' KB') + '</div></div>' +
        '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:0.5rem;"><div style="font-size:10px;color:#64748b;">SHA-256</div><div class="tabular-nums" style="font-family:monospace;font-size:0.7rem;color:#0f172a;word-break:break-all;">' + sanitizeHTML(String(forense.sha256 || '-').slice(0, 24) + (forense.sha256 ? '...' : '')) + '</div></div>' +
        (estPdf
          ? '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:0.5rem;"><div style="font-size:10px;color:#64748b;">PDF Estructura</div><div class="tabular-nums" style="font-size:0.74rem;font-weight:700;color:#0f172a;">Rev: ' + sanitizeHTML(String(estPdf.revisiones_incrementales || 0)) + ' · Overlays: ' + sanitizeHTML(String(estPdf.anotaciones_overlay_count || 0)) + ' · Firma PAdES: ' + (estPdf.tiene_firma_digital ? 'Sí' : 'No') + '</div></div>'
          : '') +
        (ela && ela.ejecutado
          ? '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:0.5rem;"><div style="font-size:10px;color:#64748b;">Análisis ELA</div><div class="tabular-nums" style="font-size:0.74rem;font-weight:700;color:#0f172a;">' + (ela.sospechoso ? 'Anomalía localizada' : 'Normal') + ' (ratio ' + sanitizeHTML(String(ela.ratio_p99_mediana || 0)) + ')</div></div>'
          : '') +
      '</div>' +
      (meta.producer || meta.creator ? '<div style="font-size:0.73rem;color:#475569;margin-bottom:4px;"><strong>Software PDF:</strong> ' + sanitizeHTML([meta.producer, meta.creator].filter(Boolean).join(' / ')) + '</div>' : '') +
      (indForenses.length > 0
        ? '<ul style="margin:4px 0 0 1.1rem;padding:0;font-size:0.74rem;color:#9f1239;">' + indForenses.map(i => '<li>' + sanitizeHTML(i) + '</li>').join('') + '</ul>'
        : '<div style="font-size:0.74rem;color:#065f46;">Sin rastros de editores, overlays ni alteraciones estructurales detectadas.</div>');

    const accForense =
      '<details class="ui-accordion"' + (riesgoF === 'ALTO' ? ' open' : '') + ' style="margin-bottom:0.65rem;">' +
        '<summary>Análisis Forense y Detección de Adulteraciones (' + sanitizeHTML(riesgoF) + ')</summary>' +
        '<div class="ui-accordion-body">' + forenseBody + '</div>' +
      '</details>';

    // 6. Acordeón Datos Extraídos y Reglas del Tipo
    const extData = valTipo.datos_extraidos && typeof valTipo.datos_extraidos === 'object' ? valTipo.datos_extraidos : {};
    const reglas = Array.isArray(valTipo.reglas) ? valTipo.reglas : [];
    const camposMostrar = Object.entries(extData).filter(([k, v]) =>
      v !== null && v !== undefined && v !== '' && typeof v !== 'object' && !k.startsWith('_')
    ).slice(0, 14);
    const datosGridHtml = camposMostrar.length > 0
      ? '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.5rem;margin-bottom:0.6rem;">' +
          camposMostrar.map(([k, v]) =>
            '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:0.5rem;">' +
              '<div style="font-size:10px;color:#64748b;text-transform:uppercase;">' + sanitizeHTML(k.replace(/_/g, ' ')) + '</div>' +
              '<div class="tabular-nums" style="font-size:0.76rem;font-weight:700;color:#0f172a;word-break:break-word;">' + sanitizeHTML(String(v)) + '</div>' +
            '</div>'
          ).join('') +
        '</div>'
      : '<div style="font-size:0.75rem;color:#64748b;margin-bottom:0.5rem;">Sin campos estructurados extraídos.</div>';

    const reglasHtml = reglas.length > 0
      ? '<table style="width:100%;border-collapse:collapse;font-size:0.75rem;">' +
          '<tbody>' +
            reglas.map(r =>
              '<tr style="border-top:1px solid #f1f5f9;">' +
                '<td style="padding:0.4rem 0.5rem;font-weight:600;color:#0f2744;">' + sanitizeHTML(r.regla || '') + '</td>' +
                '<td style="padding:0.4rem 0.5rem;">' + _pillDoc360(r.estado || 'OK', r.estado || 'OK') + '</td>' +
                '<td style="padding:0.4rem 0.5rem;color:#475569;" class="tabular-nums">' + sanitizeHTML(r.detalle || '') + '</td>' +
              '</tr>'
            ).join('') +
          '</tbody>' +
        '</table>'
      : '';

    const accDatos =
      '<details class="ui-accordion" style="margin-bottom:0.65rem;">' +
        '<summary>Datos Extraídos y Validaciones por Tipo (' + reglas.length + ' regla(s))</summary>' +
        '<div class="ui-accordion-body">' + datosGridHtml + reglasHtml + '</div>' +
      '</details>';

    // 7. Acordeón Cruce contra Ficha 360°
    const cruceBody = cruce.length > 0
      ? '<table style="width:100%;border-collapse:collapse;font-size:0.75rem;">' +
          '<thead><tr style="background:#f8fafc;color:#475569;font-size:10px;text-transform:uppercase;"><th style="padding:0.45rem;text-align:left;">Campo</th><th style="padding:0.45rem;text-align:left;">Ficha 360°</th><th style="padding:0.45rem;text-align:left;">Documento</th><th style="padding:0.45rem;text-align:right;">Resultado</th></tr></thead>' +
          '<tbody>' +
            cruce.map(c =>
              '<tr style="border-top:1px solid #f1f5f9;">' +
                '<td style="padding:0.45rem;font-weight:700;color:#0f2744;">' + sanitizeHTML(c.campo || '') + '</td>' +
                '<td style="padding:0.45rem;color:#334155;" class="tabular-nums">' + sanitizeHTML(c.valor_ficha || '—') + '</td>' +
                '<td style="padding:0.45rem;color:#334155;" class="tabular-nums">' + sanitizeHTML(c.valor_documento || '—') + '</td>' +
                '<td style="padding:0.45rem;text-align:right;">' + _pillDoc360(String(c.estado || 'SIN_DATO').replace(/_/g, ' '), c.estado) + '</td>' +
              '</tr>'
            ).join('') +
          '</tbody>' +
        '</table>'
      : '<div style="font-size:0.75rem;color:#64748b;">No hubo campos comparables contra la Ficha 360°.</div>';

    const accCruce =
      '<details class="ui-accordion"' + (diffCruce > 0 ? ' open' : '') + ' style="margin-bottom:0.65rem;">' +
        '<summary>Cruce contra Datos de la Ficha 360° (' + sanitizeHTML(cruceTexto) + ')</summary>' +
        '<div class="ui-accordion-body">' + cruceBody + '</div>' +
      '</details>';

    // 8. Acordeón Fuentes Externas Consultadas (incluyendo BCRA opcional)
    const keysFuentes = Object.keys(fuentes);
    const fuentesLabels = {
      boletin_er: 'Boletín Oficial ER',
      cajajper: 'Caja de Jubilaciones ER',
      renaper: 'RENAPER (Mi Ejemplar)',
      metamap: 'MetaMap Identidad',
      cuad: 'CUAD Entre Ríos',
      fedem_gya: 'FEDEM GyA',
      bcra: 'Central de Deudores BCRA (Informativo)'
    };
    const fuentesBody = keysFuentes.length > 0
      ? keysFuentes.map(k => {
          const f = fuentes[k] || {};
          const stF = String(f.estado || (f.ok ? 'APTO' : 'NO_DISPONIBLE')).toUpperCase();
          let extraBcra = '';
          if (k === 'bcra' && Array.isArray(f.entidades) && f.entidades.length > 0) {
            extraBcra = '<div style="margin-top:6px;font-size:0.72rem;color:#334155;">' +
              f.entidades.map(e =>
                '<div class="tabular-nums" style="padding:2px 0;border-top:1px dashed #e2e8f0;">' +
                  '<strong>' + sanitizeHTML(e.entidad || 'Entidad') + '</strong> · Sit. ' + sanitizeHTML(String(e.situacion)) + ' · $' + sanitizeHTML(String(e.monto_miles || 0)) + ' mil' +
                '</div>'
              ).join('') +
            '</div>';
          }
          return '<div style="padding:0.6rem 0.75rem;border-radius:9px;border:1px solid #e2e8f0;background:#ffffff;margin-bottom:0.45rem;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">' +
              '<strong style="font-size:0.78rem;color:#0f2744;">' + sanitizeHTML(fuentesLabels[k] || k) + '</strong>' +
              _pillDoc360(stF.replace(/_/g, ' '), stF) +
            '</div>' +
            '<div style="font-size:0.74rem;color:#475569;margin-top:4px;">' + sanitizeHTML(f.resumen || 'Consulta completada.') + '</div>' +
            extraBcra +
          '</div>';
        }).join('')
      : '<div style="font-size:0.75rem;color:#64748b;">Aún no se consultaron fuentes externas para este archivo.</div>';

    const accFuentes =
      '<details class="ui-accordion"' + (keysFuentes.includes('bcra') ? ' open' : '') + ' style="margin-bottom:0.65rem;">' +
        '<summary>Fuentes Externas y Web Consultadas (' + keysFuentes.length + ')</summary>' +
        '<div class="ui-accordion-body">' + fuentesBody + '</div>' +
      '</details>';

    // 9. Acordeón JSON Técnico (solo Admin)
    const accAdmin = _esAdminActual()
      ? '<details class="ui-accordion">' +
          '<summary>Detalle Técnico JSON (Solo Admin) · Motores: ' + sanitizeHTML(motores.join(', ')) + '</summary>' +
          '<div class="ui-accordion-body"><pre style="margin:0;padding:0.6rem;border-radius:8px;background:#0f172a;color:#e2e8f0;font-size:10px;max-height:220px;overflow:auto;">' + sanitizeHTML(JSON.stringify(res, null, 2)) + '</pre></div>' +
        '</details>'
      : '';

    return bannerSupervision + bannerDictamen + kpisHtml + barraMotoresHtml + accForense + accDatos + accCruce + accFuentes + accAdmin;
  }

  function _actualizarCacheYFilaDoc360(docIdx, resultado) {
    const cache = global._fichaAsociadoActivoCache;
    if (!cache || !Array.isArray(cache.documentos_legajo) || !cache.documentos_legajo[docIdx]) return;
    const item = cache.documentos_legajo[docIdx];
    const dict = String((resultado && resultado.dictamen) || 'OBSERVADO').toUpperCase();
    const riesgoF = String((resultado && resultado.forense && resultado.forense.nivel_riesgo) || 'BAJO').toUpperCase();
    item.estado = dict;
    item.auditoria_estado = dict;
    item.auditoria_riesgo_forense = riesgoF;
    item.auditoria_resumen = resultado.resumen || '';
    item.auditoria_json = resultado;
    item.auditado_en = resultado.auditado_en || new Date().toISOString();

    const row = document.querySelector('tr[data-doc-row-idx="' + docIdx + '"]');
    if (row && row.cells && row.cells.length >= 7) {
      const badgeForenseHtml = riesgoF === 'ALTO'
        ? '<span title="Riesgo forense alto detectado" style="display:inline-flex;align-items:center;margin-left:4px;padding:1px 6px;border-radius:9999px;font-size:10px;font-weight:700;background:#fff1f2;color:#9f1239;border:1px solid #fecdd3;white-space:nowrap;">Forense Alto</span>'
        : (riesgoF === 'MEDIO'
            ? '<span title="Riesgo forense medio detectado" style="display:inline-flex;align-items:center;margin-left:4px;padding:1px 6px;border-radius:9999px;font-size:10px;font-weight:700;background:#fffbeb;color:#92400e;border:1px solid #fde68a;white-space:nowrap;">Forense Medio</span>'
            : '');
      row.cells[5].innerHTML = _badgeEstadoFichaHtml(dict, true) + badgeForenseHtml;
      const btnAud = row.cells[6].querySelector('button[onclick^="auditarDocumentoIndividualFicha360"],button[onclick^="verAuditoriaDocumentoFicha360"]');
      if (btnAud) {
        btnAud.textContent = 'Ver Auditoría';
        btnAud.setAttribute('onclick', 'verAuditoriaDocumentoFicha360(' + docIdx + ')');
        btnAud.style.background = '#0f2744';
        btnAud.style.borderColor = '#0f2744';
      }
    }
  }

  function verAuditoriaDocumentoFicha360(docIdx) {
    const cache = global._fichaAsociadoActivoCache || {};
    const docs = Array.isArray(cache.documentos_legajo) ? cache.documentos_legajo : [];
    const docItem = docs[docIdx];
    if (!docItem) {
      if (typeof showToast === 'function') showToast('No se encontró el documento seleccionado.');
      return;
    }
    const dniClean = String((cache.asociado && cache.asociado.dni) || global._fichaPadronDniActivo || '').replace(/\D/g, '').trim();
    if (!docItem.auditoria_json) {
      auditarDocumentoIndividualFicha360(docIdx);
      return;
    }
    _docAuditActivoState = { docIdx, dni: dniClean, resultado: docItem.auditoria_json };
    const titleEl = document.getElementById('modalAuditoriaDocTitle');
    const bodyEl = document.getElementById('modalAuditoriaDocBody');
    const metaEl = document.getElementById('modalAuditoriaDocMetaFooter');
    if (titleEl) titleEl.textContent = 'Auditoría: ' + (docItem.tipo_documento || 'DOCUMENTO') + ' — ' + (docItem.nombre_archivo || '');
    if (bodyEl) bodyEl.innerHTML = _renderResultadoAuditoriaDocumentoHtml(docItem.auditoria_json, docItem);
    if (metaEl) metaEl.textContent = docItem.auditado_en ? ('Última auditoría: ' + formatearFechaHoraAR(docItem.auditado_en)) : '';
    if (typeof abrirModal === 'function') abrirModal('modalAuditoriaDocumento360');
  }

  async function auditarDocumentoIndividualFicha360(docIdx, opciones = {}) {
    const cache = global._fichaAsociadoActivoCache || {};
    const docs = Array.isArray(cache.documentos_legajo) ? cache.documentos_legajo : [];
    const docItem = docs[docIdx];
    const dniClean = String((cache.asociado && cache.asociado.dni) || global._fichaPadronDniActivo || '').replace(/\D/g, '').trim();
    if (!docItem || !dniClean) {
      if (typeof showToast === 'function') showToast('No se encontró el documento o DNI activo para auditar.');
      return;
    }

    const titleEl = document.getElementById('modalAuditoriaDocTitle');
    const bodyEl = document.getElementById('modalAuditoriaDocBody');
    const metaEl = document.getElementById('modalAuditoriaDocMetaFooter');
    const btnRe = document.getElementById('btnReauditarDoc360Modal');

    _docAuditActivoState = { docIdx, dni: dniClean, resultado: docItem.auditoria_json || null };
    if (titleEl) titleEl.textContent = 'Auditoría: ' + (docItem.tipo_documento || 'DOCUMENTO') + ' — ' + (docItem.nombre_archivo || '');
    if (bodyEl) {
      const msg = Array.isArray(opciones.motoresSolicitados) && opciones.motoresSolicitados.length > 0
        ? ('Consultando motor externo: ' + opciones.motoresSolicitados.join(', ').toUpperCase() + '...')
        : 'Ejecutando auditoría integral del documento...';
      bodyEl.innerHTML = _renderSkeletonAuditoriaDoc360(docItem, msg);
    }
    if (metaEl) metaEl.textContent = 'Procesando...';
    if (btnRe) btnRe.disabled = true;
    if (typeof abrirModal === 'function') abrirModal('modalAuditoriaDocumento360');

    try {
      let b64 = opciones.archivoBase64Override || null;
      if (!b64 && docItem.dataUrl) {
        const s = String(docItem.dataUrl);
        b64 = s.includes(',') ? s.split(',')[1] : s;
      }
      const payload = {
        documento_id: docItem.id ? String(docItem.id) : null,
        tipo_documento: docItem.tipo_documento || 'OTROS DOCUMENTOS',
        nombre_archivo: docItem.nombre_archivo || 'DOCUMENTO.PDF',
        drive_file_id: docItem.drive_file_id || docItem.file_id || docItem.fileId || null,
        drive_url: docItem.drive_url || docItem.url || null,
        mime_type: opciones.mimeTypeOverride || docItem.mime_type || 'application/pdf',
        archivo_base64: b64,
        incluir_bcra: Boolean(opciones.incluirBcra),
        motores_solicitados: Array.isArray(opciones.motoresSolicitados) ? opciones.motoresSolicitados : null,
        auditoria_previa: (Array.isArray(opciones.motoresSolicitados) && docItem.auditoria_json) ? docItem.auditoria_json : null,
        guardar_en_ficha: true,
      };

      const resp = await fetchConTimeout(`${RENDER_API_URL}/api/asociados/${encodeURIComponent(dniClean)}/documentos/auditar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }, 90000);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        throw new Error(data.detail || ('HTTP ' + resp.status));
      }

      _docAuditActivoState.resultado = data;
      _actualizarCacheYFilaDoc360(docIdx, data);
      if (bodyEl) bodyEl.innerHTML = _renderResultadoAuditoriaDocumentoHtml(data, docItem);
      if (metaEl) metaEl.textContent = 'Auditado: ' + formatearFechaHoraAR(data.auditado_en || new Date().toISOString());
      if (typeof showToast === 'function') {
        showToast('Auditoría finalizada (' + _etiquetaEstadoHumano(data.dictamen) + ').');
      }
    } catch (err) {
      if (bodyEl) {
        bodyEl.innerHTML =
          '<div style="padding:0.9rem 1rem;border-radius:12px;background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;font-size:0.8rem;">' +
            '<strong>No se pudo completar la auditoría documental:</strong><br/>' +
            sanitizeHTML(err.message || String(err)) +
          '</div>';
      }
      if (metaEl) metaEl.textContent = 'Error en auditoría';
    } finally {
      if (btnRe) btnRe.disabled = false;
    }
  }

  function reauditarDocumentoActivoModal360() {
    if (_docAuditActivoState.docIdx < 0) return;
    auditarDocumentoIndividualFicha360(_docAuditActivoState.docIdx, { incluirBcra: false });
  }

  function ejecutarMotorExternoDoc360(motorKey) {
    if (_docAuditActivoState.docIdx < 0 || !motorKey) return;
    auditarDocumentoIndividualFicha360(_docAuditActivoState.docIdx, {
      motoresSolicitados: [String(motorKey)],
      incluirBcra: String(motorKey) === 'bcra',
    });
  }

  global.auditarDocumentoIndividualFicha360 = auditarDocumentoIndividualFicha360;
  global.verAuditoriaDocumentoFicha360 = verAuditoriaDocumentoFicha360;
  global.reauditarDocumentoActivoModal360 = reauditarDocumentoActivoModal360;
  global.ejecutarMotorExternoDoc360 = ejecutarMotorExternoDoc360;
  global.cambiarSubTabEcosistema360 = cambiarSubTabEcosistema360;
  global.toggleMenuHerramientas360 = toggleMenuHerramientas360;
  global.verDetalleBoletinER360 = verDetalleBoletinER360;
  global.toggleFiltrosAvanzadosPadron = toggleFiltrosAvanzadosPadron;
  global.limpiarFiltrosAvanzadosPadron = limpiarFiltrosAvanzadosPadron;
})(window);

