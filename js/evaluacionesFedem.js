// ============================================================================
// MÓDULO FRONTEND: EVALUACIONES FEDEM (Grandi y Asociados — Mutual Modelo 15230)
// Hub integral dentro de Mutual Modelo APP (Admin & Analista):
// 1) Asociados Mutual Modelo (individual + lote)
// 2) Análisis de Recibos IA (historial, detalle renglón, subir/analizar y procesar)
// 3) Calculador Ayuda Económica (líneas en vivo, amortización francesa, validar y crear convenio)
// 4) Lanzador de Consultas (LANZADOR_MUTUAL — reportes XLS/CSV/PDF y procesos con 2 pasos)
// ============================================================================
(function (global) {
  'use strict';

  const state = {
    subtab: 'asociados', // asociados | documentos | ayudas | lanzador
    // 1. Asociados
    asociadoActual: null,
    loteResultados: [],
    // 2. Documentos IA
    docsCatalogoCargado: false,
    tiposDocumento: [],
    tiposOperacion: [],
    docsLista: [],
    docsTotal: 0,
    docsSeleccionados: new Map(), // id -> obj
    docDetalle: null,
    docRenglonesEdit: [],
    docEditadosIdx: new Set(),
    docAutoMatchInfo: null,
    docCodigoOriginal: '',
    docCodigoReproceso: '',
    docPuedeReprocesar: false,
    docIdOrigen: null,
    docDniDetalle: '',
    docDniInput: '',
    docTipoSel: '',
    docDesdeAuditoriaMsg: '',
    mostrarFormNuevoRenglon: false,
    pendienteImportarAuditoria: false,
    archivoB64: '',
    archivoMime: 'application/pdf',
    archivoNombre: '',
    prestamosRefinanciables: [],
    // 3. Ayuda Económica
    lineasCargadas: false,
    lineas: [],
    lineaActiva: null,
    ultimoCalculo: null,
    // 4. Lanzador de Consultas
    lanzadorCargado: false,
    temas: [],
    consultas: [],
    consultaActiva: null
  };

  function _apiBase() {
    return (typeof global.RENDER_API_URL === 'string' && global.RENDER_API_URL)
      ? global.RENDER_API_URL.replace(/\/+$/, '')
      : 'https://ammer-auditor-api.onrender.com';
  }

  function _esc(v) {
    if (typeof global.sanitizeHTML === 'function') return global.sanitizeHTML(String(v == null ? '' : v));
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function _toast(msg) {
    if (typeof global.showToast === 'function') global.showToast(msg);
    else console.info('[FEDEM]', msg);
  }

  function _soloDigitos(val) {
    return String(val == null ? '' : val).replace(/\D/g, '');
  }

  function _round2(n) {
    const num = Number(n);
    return Number.isFinite(num) ? Math.round(num * 100) / 100 : 0;
  }

  function _parseMontoFedem(val) {
    if (typeof val === 'number') return Number.isFinite(val) ? val : null;
    const raw = String(val == null ? '' : val).trim();
    if (!raw) return null;
    const cleaned = raw.replace(/[^\d.,-]/g, '');
    if (!cleaned || cleaned === '-') return null;
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    let norm = cleaned;
    if (lastComma > lastDot) {
      norm = cleaned.replace(/\./g, '').replace(',', '.');
    } else if (lastDot > lastComma && lastComma !== -1) {
      norm = cleaned.replace(/,/g, '');
    } else if (lastComma !== -1 && lastDot === -1) {
      norm = cleaned.replace(',', '.');
    }
    const n = Number(norm);
    return Number.isFinite(n) ? n : null;
  }

  function _normTxt(val) {
    return String(val == null ? '' : val)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .trim();
  }

  function sugerirTipoDocFedemDesdeAuditoria(tiposDoc, auditSnap) {
    const lista = Array.isArray(tiposDoc) ? tiposDoc : [];
    if (!lista.length) return '';
    const ctx = _normTxt(
      `${(auditSnap && auditSnap.organismo) || ''} ${(auditSnap && auditSnap.regimen) || ''} ${(auditSnap && auditSnap.titular) || ''}`
    );
    const findFirst = (preds) => {
      for (const pred of preds) {
        const hit = lista.find((t) => pred(_normTxt((t && t.descripcion) || (t && t.codigo) || '')));
        if (hit && hit.codigo != null) return String(hit.codigo);
      }
      return '';
    };
    if (ctx.includes('PASIVO') || ctx.includes('JUBIL') || ctx.includes('PENSION') || ctx.includes('CAJA')) {
      const m = findFirst([
        (d) => d.includes('JUBIL') || d.includes('PENSION') || d.includes('PASIV') || d.includes('CAJA'),
        (d) => d.includes('HABER') || d.includes('RECIBO')
      ]);
      if (m) return m;
    }
    if (ctx.includes('MUNICIP')) {
      const m = findFirst([
        (d) => d.includes('MUNICIP'),
        (d) => d.includes('SUELDO') || d.includes('RECIBO')
      ]);
      if (m) return m;
    }
    if (ctx.includes('DOCENTE') || ctx.includes('CGE') || ctx.includes('EDUCACION')) {
      const m = findFirst([
        (d) => d.includes('DOCENT') || d.includes('CGE'),
        (d) => d.includes('2025') && d.includes('SUELDO'),
        (d) => d.includes('SUELDO')
      ]);
      if (m) return m;
    }
    return findFirst([
      (d) => d.includes('2025') && d.includes('SUELDO'),
      (d) => d.includes('SUELDO') && !d.includes('JUBIL') && !d.includes('PASIV'),
      (d) => d.includes('RECIBO'),
      () => true
    ]);
  }

  function compararAuditoriaConFedemUi(docDetalle, auditSnap) {
    if (!docDetalle || !auditSnap) return null;
    const cab = docDetalle.cabecera || {};
    const renglones = Array.isArray(docDetalle.renglones) ? docDetalle.renglones : [];
    const dniFedem = _soloDigitos(cab.numero_dni || docDetalle.dni || '');
    const dniAmmer = _soloDigitos(auditSnap.dni || '');
    const dniCoincide = Boolean(dniFedem && dniAmmer && dniFedem === dniAmmer);

    const fBruto = _parseMontoFedem(cab.total_haberes);
    const fDescRaw = _parseMontoFedem(cab.total_descuentos);
    const fDesc = fDescRaw != null ? Math.abs(fDescRaw) : null;
    const fLiq = _parseMontoFedem(cab.liquido);

    const aBruto = Number(auditSnap.bruto || 0);
    const aDesc = Math.abs(Number(auditSnap.descuentos || 0));
    const aLiq = Number(auditSnap.liquido || 0);

    const mkNumRow = (campo, ammerVal, fedemVal) => {
      if (fedemVal == null) {
        return { campo, ammer: ammerVal, fedem: null, diferencia: null, estado: 'SIN_DATO' };
      }
      const diff = _round2(fedemVal - ammerVal);
      return {
        campo,
        ammer: ammerVal,
        fedem: fedemVal,
        diferencia: diff,
        estado: Math.abs(diff) <= 1.0 ? 'OK' : 'DIFERENCIA'
      };
    };

    const filas = [
      mkNumRow('Total Haberes (Bruto)', aBruto, fBruto),
      mkNumRow('Total Descuentos', aDesc, fDesc),
      mkNumRow('Líquido a Pagar', aLiq, fLiq)
    ];

    const pendientesFedem = renglones.filter((r) => {
      if (!r || typeof r !== 'object') return false;
      const perm = String(r.permite_editar || '0') === '1' || r.permite_editar === true;
      const marca = String(r.marca || '0') === '1' || r.marca === true;
      const cod = String(r.codigo || '').trim();
      const cmp = String(r.campo || '').trim().toUpperCase();
      return perm && (marca || !cod || cmp === '(MODIFIQUE)');
    }).length;

    return {
      dniFedem,
      dniAmmer,
      dniCoincide,
      periodoFedem: String(cab.periodo_de_pago || '').trim(),
      periodoAmmer: String(auditSnap.periodo || '').trim(),
      embargoAmmer: Boolean(auditSnap.embargoDetectado),
      embargoMontoAmmer: Number(auditSnap.embargoMonto || 0),
      pendientesFedem,
      filas,
      tieneDiferencias: filas.some((f) => f.estado === 'DIFERENCIA') || pendientesFedem > 0
    };
  }

  function autocompletarRenglonesDesdeAuditoriaUi(renglonesFedem, conceptosAuditoria) {
    const base = Array.isArray(renglonesFedem) ? renglonesFedem.map((r) => Object.assign({}, r)) : [];
    const pool = (Array.isArray(conceptosAuditoria) ? conceptosAuditoria : [])
      .filter((c) => c && typeof c === 'object')
      .map((c, idx) => {
        const hab = Math.abs(Number(c.haberes || 0) || 0);
        const desc = Math.abs(Number(c.descuentos || 0) || 0);
        return {
          idx,
          codigo: String(c.codigo || '').trim(),
          descripcion: String(c.descripcion || '').trim(),
          tipo: desc > 0 && hab <= 0 ? 'descuento_item' : (hab > 0 ? 'haber_item' : 'descuento_item'),
          monto: desc > 0 && hab <= 0 ? desc : hab,
          clasificacion: String(c.clasificacion || '').trim(),
          usado: false
        };
      })
      .filter((c) => c.monto > 0 && (c.codigo || c.descripcion));

    // Marcar primero los ítems que FEDEM ya identificó con código válido + mismo importe
    for (const r of base) {
      const dato3 = String(r.dato3 || '').trim().toLowerCase();
      if (dato3 !== 'haber_item' && dato3 !== 'descuento_item') continue;
      const cod = String(r.codigo || '').trim();
      const marca = String(r.marca || '0') === '1' || r.marca === true;
      if (!cod || marca) continue;
      const mFed = _parseMontoFedem(r.renglon);
      if (mFed == null) continue;
      const mAbs = Math.abs(mFed);
      const hit = pool.find((c) =>
        !c.usado &&
        c.tipo === dato3 &&
        Math.abs(c.monto - mAbs) <= 0.05 &&
        (!c.codigo || c.codigo === cod)
      );
      if (hit) hit.usado = true;
    }

    const indicesAutocompletados = [];
    const coincidencias = [];
    let pendientesSinMatch = 0;

    for (let i = 0; i < base.length; i++) {
      const r = base[i];
      const dato3 = String(r.dato3 || '').trim().toLowerCase();
      const perm = String(r.permite_editar || '0') === '1' || r.permite_editar === true;
      const marca = String(r.marca || '0') === '1' || r.marca === true;
      const cod = String(r.codigo || '').trim();
      const cmp = String(r.campo || '').trim().toUpperCase();
      const esPendiente = perm && (marca || !cod || cmp === '(MODIFIQUE)');
      if (!esPendiente) continue;

      const mFed = _parseMontoFedem(r.renglon);
      if (mFed == null) {
        pendientesSinMatch += 1;
        continue;
      }
      const mAbs = Math.abs(mFed);
      const tipoEsperado = (dato3 === 'haber_item' || dato3 === 'descuento_item')
        ? dato3
        : (mFed < 0 ? 'descuento_item' : 'haber_item');

      let match = pool.find((c) => !c.usado && c.tipo === tipoEsperado && c.codigo && Math.abs(c.monto - mAbs) <= 0.05);
      if (!match) {
        match = pool.find((c) => !c.usado && c.tipo === tipoEsperado && Math.abs(c.monto - mAbs) <= 0.05);
      }
      if (match) {
        match.usado = true;
        r.codigo = match.codigo || r.codigo || '';
        r.campo = match.descripcion || r.campo || '';
        r.marca = 0;
        indicesAutocompletados.push(i);
        coincidencias.push({
          indice: i,
          tipo: tipoEsperado,
          monto: mFed,
          codigo: r.codigo,
          campo: r.campo
        });
      } else {
        pendientesSinMatch += 1;
      }
    }

    const conceptosAmmerFaltantes = pool.filter((c) => !c.usado && c.codigo).map((c) => ({
      codigo: c.codigo,
      descripcion: c.descripcion,
      tipo: c.tipo,
      monto: c.tipo === 'descuento_item' ? -c.monto : c.monto,
      clasificacion: c.clasificacion
    }));

    return {
      renglonesActualizados: base,
      indicesAutocompletados,
      coincidencias,
      pendientesSinMatch,
      conceptosAmmerFaltantes
    };
  }

  function _fmtPesos(val) {
    if (val === null || val === undefined || val === '') return '—';
    const num = Number(val);
    if (!Number.isFinite(num)) return '—';
    return '$ ' + num.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function _fmtFecha(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    try {
      return d.toLocaleString('es-AR', {
        timeZone: 'America/Argentina/Buenos_Aires',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
    } catch (_) {
      return d.toISOString().slice(0, 16).replace('T', ' ');
    }
  }

  function _fmtFechaCorta(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const yy = d.getUTCFullYear();
    return `${dd}/${mm}/${yy}`;
  }

  async function _apiFedem(path, opts = {}, timeoutMs = 45000) {
    const url = `${_apiBase()}/api/fedem-gya${path}`;
    const headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    const reqOpts = Object.assign({ method: 'GET' }, opts, { headers });
    const fetcher = typeof global.fetchConTimeout === 'function'
      ? (u, o) => global.fetchConTimeout(u, o, timeoutMs)
      : (u, o) => fetch(u, o);
    const resp = await fetcher(url, reqOpts);
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.detail || data.mensaje || ('HTTP ' + resp.status));
    }
    return data;
  }

  // --------------------------------------------------------------------------
  // MOTOR DE CÁLCULO FRANCÉS DETERMINISTA (espejo de prestamos-directive.js)
  // --------------------------------------------------------------------------
  function calcularAyudaFedemUi(linea, cuotas, monto, modo, diaCierre) {
    if (!linea || typeof linea !== 'object') return null;
    const n = parseInt(cuotas, 10);
    const montoVal = Number(monto);
    if (!Number.isFinite(n) || n < 1 || n > 120 || !Number.isFinite(montoVal) || montoVal <= 0) return null;

    const minC = parseInt(linea.cantidadMinimaCuotas || 1, 10);
    const maxC = parseInt(linea.cantidadMaximaCuotas || 120, 10);
    const fueraRango = n < minC || n > maxC;

    const tna = Number(linea.tasaNominalAnual || 0);
    const pctGastos = Number(linea.porcentajeGastos || 0);
    const pctSeguro = Number(linea.porcentajeSeguroVida || 0);
    const factorNeto = Math.max(0.01, 1 - pctGastos / 100);
    const modoClean = String(modo || 'capital').toLowerCase();

    const tem = tna > 0 ? tna / 100 / 12 : 0;
    const tea = tem > 0 ? _round2((Math.pow(1 + tem, 12) - 1) * 100) : 0;

    let capital = 0;
    let neto = 0;
    let cuota = 0;
    let segCuota = 0;

    if (tem > 0) {
      const aux = Math.pow(1 + tem, n);
      const factorFr = (aux * tem) / (aux - 1);
      if (modoClean === 'neto_a_entregar') {
        neto = montoVal;
        capital = neto / factorNeto;
        segCuota = _round2((capital * pctSeguro) / 1000);
        cuota = capital * factorFr + segCuota;
      } else if (modoClean === 'valor_cuota') {
        cuota = montoVal;
        capital = cuota / (factorFr + pctSeguro / 1000);
        segCuota = _round2((capital * pctSeguro) / 1000);
        neto = capital * factorNeto;
      } else {
        capital = montoVal;
        neto = capital * factorNeto;
        segCuota = _round2((capital * pctSeguro) / 1000);
        cuota = capital * factorFr + segCuota;
      }
    } else {
      if (modoClean === 'neto_a_entregar') {
        neto = montoVal;
        capital = neto / factorNeto;
        segCuota = _round2((capital * pctSeguro) / 1000);
        cuota = capital / n + segCuota;
      } else if (modoClean === 'valor_cuota') {
        cuota = montoVal;
        capital = cuota / (1 / n + pctSeguro / 1000);
        segCuota = _round2((capital * pctSeguro) / 1000);
        neto = capital * factorNeto;
      } else {
        capital = montoVal;
        neto = capital * factorNeto;
        segCuota = _round2((capital * pctSeguro) / 1000);
        cuota = capital / n + segCuota;
      }
    }

    const capR = _round2(capital);
    const netoR = _round2(neto);
    const gastosOtorg = _round2((pctGastos / 100) * capR);
    const segTotal = _round2(segCuota * n);
    const cuotaBase = _round2(cuota - segCuota);

    const hoy = new Date();
    const dc = parseInt(diaCierre || 15, 10);
    const salto = hoy.getDate() < dc ? 1 : 2;
    const anioIni = hoy.getFullYear() + Math.floor((hoy.getMonth() + salto) / 12);
    const mesIni = (hoy.getMonth() + salto) % 12;

    const cronograma = [];
    let saldo = capR;
    let totalPrestamo = 0;
    for (let i = 1; i <= n; i++) {
      const mAbs = mesIni + (i - 1);
      const yy = anioIni + Math.floor(mAbs / 12);
      const mm = (mAbs % 12) + 1;
      const dd = Math.min(dc, 28);
      const fv = `${String(dd).padStart(2, '0')}/${String(mm).padStart(2, '0')}/${yy}`;
      const interesI = tem > 0 ? _round2(saldo * tem) : 0;
      const amortI = i < n ? _round2(Math.max(0, cuotaBase - interesI)) : _round2(Math.max(0, saldo));
      saldo = _round2(Math.max(0, saldo - amortI));
      const valCtaI = _round2(amortI + interesI + segCuota);
      totalPrestamo = _round2(totalPrestamo + valCtaI);
      cronograma.push({
        periodo: i,
        fecha_vencimiento: fv,
        amortizacion: amortI,
        interes: interesI,
        gastos_seguro_vida: segCuota,
        valor_cuota: valCtaI,
        saldo_capital: saldo
      });
    }

    return {
      fueraRango,
      minCuotas: minC,
      maxCuotas: maxC,
      cuotas: n,
      modo: modoClean,
      capital: capR,
      neto_entregado: netoR,
      valor_cuota: _round2(cuota),
      gastos_otorgamiento: gastosOtorg,
      seguro_vida_cuota: segCuota,
      seguro_vida_total: segTotal,
      total_prestamo: totalPrestamo,
      intereses_financiacion: _round2(Math.max(0, totalPrestamo - capR)),
      tna: _round2(tna),
      tem: Math.round(tem * 1000000) / 10000,
      tea,
      fecha_primer_pago: cronograma[0] ? cronograma[0].fecha_vencimiento : '—',
      cronograma
    };
  }

  // --------------------------------------------------------------------------
  // SHELL DEL HUB Y CAMBIO DE SUB-PESTAÑAS
  // --------------------------------------------------------------------------
  function _buildHubMarkup() {
    const subtabs = [
      { id: 'asociados', label: '👥 Asociados Mutual Modelo' },
      { id: 'documentos', label: '📄 Análisis de Recibos IA' },
      { id: 'ayudas', label: '🧮 Calculador Ayuda Económica' },
      { id: 'lanzador', label: '📊 Lanzador de Consultas' }
    ];
    return `
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;">
        <div>
          <h3 style="margin:0;font-size:1.12rem;font-weight:800;color:var(--text-main,#0f172a);">🏛️ Evaluaciones FEDEM — Mutual Modelo (Sucursal 15230)</h3>
          <p style="margin:4px 0 0;font-size:0.82rem;color:var(--text-muted,#475569);">Integración directa vía API REST con Sistema FEDEM GyA: padrón filtrado a <strong>ASOCIACION MUTUAL MODELO DE ENTRE RIOS</strong>, análisis IA de recibos, calculador/alta de convenios y lanzador de reportes.</p>
        </div>
      </div>

      <div role="tablist" aria-label="Subsecciones Evaluaciones FEDEM" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;padding:6px;border-radius:12px;background:var(--bg-subtle,#f8fafc);border:1px solid var(--border-color,#cbd5e1);">
        ${subtabs.map((t) => `
          <button type="button" role="tab" id="btnFedemSubtab_${t.id}" aria-selected="${state.subtab === t.id ? 'true' : 'false'}" onclick="window.cambiarSubtabFedem && window.cambiarSubtabFedem('${t.id}')" style="min-height:36px;padding:0.45rem 0.95rem;border-radius:9px;border:${state.subtab === t.id ? 'none' : '1px solid var(--border-color,#cbd5e1)'};background:${state.subtab === t.id ? '#135596' : 'var(--bg-surface,#ffffff)'};color:${state.subtab === t.id ? '#ffffff' : 'var(--text-main,#0f172a)'};font-size:0.81rem;font-weight:700;cursor:pointer;">${t.label}</button>
        `).join('')}
      </div>

      <div id="fedemPanel_asociados" style="display:${state.subtab === 'asociados' ? 'block' : 'none'};"></div>
      <div id="fedemPanel_documentos" style="display:${state.subtab === 'documentos' ? 'block' : 'none'};"></div>
      <div id="fedemPanel_ayudas" style="display:${state.subtab === 'ayudas' ? 'block' : 'none'};"></div>
      <div id="fedemPanel_lanzador" style="display:${state.subtab === 'lanzador' ? 'block' : 'none'};"></div>
    `;
  }

  function cambiarSubtabFedem(tabId) {
    const valid = ['asociados', 'documentos', 'ayudas', 'lanzador'];
    const target = valid.includes(tabId) ? tabId : 'asociados';
    state.subtab = target;

    valid.forEach((id) => {
      const btn = document.getElementById(`btnFedemSubtab_${id}`);
      const pan = document.getElementById(`fedemPanel_${id}`);
      const act = id === target;
      if (btn) {
        btn.setAttribute('aria-selected', act ? 'true' : 'false');
        btn.style.background = act ? '#135596' : 'var(--bg-surface,#ffffff)';
        btn.style.color = act ? '#ffffff' : 'var(--text-main,#0f172a)';
        btn.style.border = act ? 'none' : '1px solid var(--border-color,#cbd5e1)';
      }
      if (pan) pan.style.display = act ? 'block' : 'none';
    });

    if (target === 'asociados') _renderSubtabAsociados();
    if (target === 'documentos') {
      _renderSubtabDocumentos();
      if (!state.docsCatalogoCargado) cargarCatalogoYDocsFedem();
    }
    if (target === 'ayudas') {
      _renderSubtabAyudas();
      if (!state.lineasCargadas) cargarLineasAyudaFedem();
    }
    if (target === 'lanzador') {
      _renderSubtabLanzador();
      if (!state.lanzadorCargado) cargarCatalogoLanzadorFedem();
    }
  }

  // --------------------------------------------------------------------------
  // SUB-TAB 1: ASOCIADOS MUTUAL MODELO
  // --------------------------------------------------------------------------
  function _renderSubtabAsociados() {
    const pan = document.getElementById('fedemPanel_asociados');
    if (!pan) return;
    if (!pan.querySelector('#inpFedemBuscarDni')) {
      pan.innerHTML = `
        <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:14px;padding:16px;margin-bottom:16px;">
          <h4 style="margin:0 0 10px;font-size:0.95rem;font-weight:800;color:var(--text-main,#0f172a);">Consulta Individual en FEDEM (Solo ASOCIACION MUTUAL MODELO DE ENTRE RIOS)</h4>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;">
            <div style="flex:1;min-width:190px;">
              <label for="inpFedemBuscarDni" style="display:block;font-size:0.75rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">DNI del Asociado</label>
              <input type="text" id="inpFedemBuscarDni" class="tabular-nums" inputmode="numeric" placeholder="Ej: 25684014" onkeydown="if(event.key==='Enter'){event.preventDefault();window.buscarAsociadoFedem && window.buscarAsociadoFedem();}" style="width:100%;min-height:38px;padding:0.45rem 0.7rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.86rem;"/>
            </div>
            <label style="display:inline-flex;align-items:center;gap:6px;min-height:38px;font-size:0.8rem;font-weight:600;color:var(--text-main,#0f172a);cursor:pointer;">
              <input type="checkbox" id="chkFedemDetalle" checked/>
              Incluir préstamos y alertas de riesgo
            </label>
            <button type="button" id="btnFedemBuscarAsoc" onclick="window.buscarAsociadoFedem && window.buscarAsociadoFedem()" style="min-height:38px;padding:0.5rem 1.05rem;border-radius:9px;border:none;background:#135596;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;">🔍 Consultar FEDEM</button>
          </div>
          <div id="fedemAsociadoResultado" style="margin-top:14px;"></div>
        </div>

        <details id="fedemLoteAccordion" class="ui-accordion" style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:14px;padding:12px 16px;">
          <summary style="font-size:0.9rem;font-weight:800;cursor:pointer;color:var(--text-main,#0f172a);">⚡ Consulta Masiva por Lote de DNIs (Solo Mutual Modelo)</summary>
          <div class="ui-accordion-body" style="margin-top:12px;">
            <label for="txtFedemLoteDnis" style="display:block;font-size:0.75rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">Pegá DNIs (uno por línea, separados por coma o punto y coma)</label>
            <textarea id="txtFedemLoteDnis" rows="4" placeholder="25684014&#10;28650158" style="width:100%;padding:0.55rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-family:var(--font-mono,monospace);font-size:0.82rem;"></textarea>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
              <button type="button" id="btnFedemEjecutarLote" onclick="window.ejecutarLoteFedem && window.ejecutarLoteFedem()" style="min-height:36px;padding:0.45rem 0.95rem;border-radius:9px;border:none;background:#135596;color:#ffffff;font-size:0.8rem;font-weight:700;cursor:pointer;">⚡ Evaluar Lote en FEDEM</button>
              <button type="button" onclick="window.exportarLoteCsvFedem && window.exportarLoteCsvFedem()" style="min-height:36px;padding:0.45rem 0.95rem;border-radius:9px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;font-weight:700;cursor:pointer;">📤 Exportar CSV</button>
            </div>
            <div id="fedemLoteTablaWrap" style="margin-top:12px;"></div>
          </div>
        </details>
      `;
    }
    _renderAsociadoCard();
    _renderLoteResultados();
  }

  function _renderAsociadoCard() {
    const box = document.getElementById('fedemAsociadoResultado');
    if (!box) return;
    const r = state.asociadoActual;
    if (!r) {
      box.innerHTML = '';
      return;
    }
    if (!r.encontrado) {
      box.innerHTML = `<div style="padding:12px 14px;border-radius:10px;border:1px solid #fde68a;background:#fffbeb;color:#92400e;font-size:0.84rem;">ℹ️ ${_esc(r.mensaje || 'No se encontró asociado en ASOCIACION MUTUAL MODELO DE ENTRE RIOS.')}</div>`;
      return;
    }

    const convs = Array.isArray(r.convenios) ? r.convenios : [];
    const badgesRiesgo = [
      r.es_incobrable === true ? '<span style="padding:2px 9px;border-radius:999px;background:#fef2f2;color:#991b1b;border:1px solid #fecaca;font-size:0.72rem;font-weight:700;">⛔ Incobrable</span>' : '',
      r.en_analisis_legal === true ? '<span style="padding:2px 9px;border-radius:999px;background:#fef2f2;color:#991b1b;border:1px solid #fecaca;font-size:0.72rem;font-weight:700;">⚖️ En Análisis Legal</span>' : '',
      (r.bloqueos && r.bloqueos.length) ? `<span style="padding:2px 9px;border-radius:999px;background:#fffbeb;color:#92400e;border:1px solid #fde68a;font-size:0.72rem;font-weight:700;">⚠️ ${r.bloqueos.length} Bloqueo(s)</span>` : '',
      (r.es_incobrable === false && r.en_analisis_legal === false && (!r.bloqueos || !r.bloqueos.length))
        ? '<span style="padding:2px 9px;border-radius:999px;background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;font-size:0.72rem;font-weight:700;">✅ Sin alertas legales ni bloqueos</span>'
        : ''
    ].filter(Boolean).join(' ');

    const convRows = !convs.length
      ? '<tr><td colspan="7" style="padding:12px;text-align:center;color:var(--text-muted,#64748b);font-size:0.8rem;">Sin convenios/préstamos registrados en Mutual Modelo.</td></tr>'
      : convs.map((c) => `
        <tr style="border-bottom:1px solid var(--border-color,#e2e8f0);">
          <td class="tabular-nums" style="padding:7px 8px;font-family:var(--font-mono,monospace);font-weight:700;font-size:0.8rem;">#${_esc(c.id_convenio_pago || '—')}</td>
          <td style="padding:7px 8px;font-size:0.8rem;">${_esc(c.linea_convenio || '—')}</td>
          <td style="padding:7px 8px;font-size:0.76rem;"><span style="padding:2px 8px;border-radius:999px;background:#eff6ff;color:#1e40af;border:1px solid #bfdbfe;font-weight:700;">${_esc(c.estado || '—')}</span></td>
          <td class="tabular-nums" style="padding:7px 8px;text-align:center;font-size:0.8rem;">${c.cant_cuotas != null ? _esc(c.cant_cuotas) : '—'}</td>
          <td class="tabular-nums" style="padding:7px 8px;text-align:right;font-size:0.8rem;">${_esc(_fmtPesos(c.monto_cuota))}</td>
          <td class="tabular-nums" style="padding:7px 8px;text-align:right;font-size:0.8rem;">${_esc(_fmtPesos(c.neto_entregado))}</td>
          <td class="tabular-nums" style="padding:7px 8px;text-align:right;font-weight:700;font-size:0.8rem;">${_esc(_fmtPesos(c.saldo != null ? c.saldo : c.importe_convenio))}</td>
        </tr>
      `).join('');

    box.innerHTML = `
      <div style="border:1px solid var(--border-color,#cbd5e1);border-radius:12px;padding:14px;background:var(--bg-subtle,#f8fafc);">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:1rem;color:var(--text-main,#0f172a);">${_esc(r.apellido_nombre || r.documento)}</strong>
              <span style="padding:2px 9px;border-radius:999px;font-size:0.72rem;font-weight:700;background:${r.activo ? '#ecfdf5' : '#fef2f2'};color:${r.activo ? '#065f46' : '#991b1b'};border:1px solid ${r.activo ? '#a7f3d0' : '#fecaca'};">${r.activo ? 'ACTIVO' : 'INACTIVO'}</span>
              <span style="padding:2px 9px;border-radius:999px;font-size:0.72rem;font-weight:700;background:#eff6ff;color:#1e40af;border:1px solid #bfdbfe;">${_esc(r.mutual_nombre)}</span>
              ${badgesRiesgo}
            </div>
            <div class="tabular-nums" style="font-size:0.8rem;color:var(--text-muted,#475569);margin-top:6px;">
              DNI: <strong>${_esc(r.documento)}</strong>
              ${r.cuit ? ` · CUIT: <strong>${_esc(r.cuit)}</strong>` : ''}
              ${r.codigo_cliente ? ` · Cód. Cliente: <strong>${_esc(r.codigo_cliente)}</strong>` : ''}
              ${r.numero_afiliado ? ` · Afiliado: <strong>${_esc(r.numero_afiliado)}</strong>` : ''}
              ${r.numero_legajo ? ` · Legajo: <strong>${_esc(r.numero_legajo)}</strong>` : ''}
            </div>
            <div style="font-size:0.78rem;color:var(--text-muted,#475569);margin-top:4px;">
              ${r.domicilio_principal ? `📍 ${_esc(r.domicilio_principal)}` : ''}
              ${r.emails && r.emails.length ? ` · ✉️ ${_esc(r.emails.join(', '))}` : ''}
              ${r.telefonos && r.telefonos.length ? ` · 📞 ${_esc(r.telefonos.join(', '))}` : ''}
            </div>
            ${r.ultimo_crm && r.ultimo_crm.resumen ? `<div style="font-size:0.76rem;color:var(--text-muted,#475569);margin-top:4px;">💬 Último CRM: ${_esc(r.ultimo_crm.resumen)}</div>` : ''}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" onclick="window.irACalculadorFedemConDni && window.irACalculadorFedemConDni('${_esc(r.documento)}')" style="min-height:36px;padding:0.4rem 0.85rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.78rem;font-weight:700;cursor:pointer;">🧮 Simular / Crear Ayuda</button>
            <button type="button" onclick="window.irADocumentosFedemConDni && window.irADocumentosFedemConDni('${_esc(r.documento)}')" style="min-height:36px;padding:0.4rem 0.85rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.78rem;font-weight:700;cursor:pointer;">📄 Ver Recibos IA</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-top:12px;">
          <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#e2e8f0);border-radius:10px;padding:10px;">
            <div style="font-size:0.7rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Préstamos Activos</div>
            <div class="tabular-nums" style="font-size:1.15rem;font-weight:800;color:var(--text-main,#0f172a);">${_esc(r.cantidad_prestamos_activos || 0)}</div>
          </div>
          <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#e2e8f0);border-radius:10px;padding:10px;">
            <div style="font-size:0.7rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Monto Activos</div>
            <div class="tabular-nums" style="font-size:1.1rem;font-weight:800;color:#135596;">${_esc(_fmtPesos(r.monto_prestamos_activos))}</div>
          </div>
          <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#e2e8f0);border-radius:10px;padding:10px;">
            <div style="font-size:0.7rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Neto Activos</div>
            <div class="tabular-nums" style="font-size:1.1rem;font-weight:800;color:#059669;">${_esc(_fmtPesos(r.monto_neto_prestamos_activos))}</div>
          </div>
        </div>

        <div style="margin-top:12px;overflow-x:auto;background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#e2e8f0);border-radius:10px;">
          <table style="width:100%;border-collapse:collapse;text-align:left;">
            <thead>
              <tr style="border-bottom:1px solid var(--border-color,#cbd5e1);background:var(--bg-subtle,#f8fafc);font-size:0.72rem;color:var(--text-muted,#475569);text-transform:uppercase;">
                <th style="padding:7px 8px;">ID</th>
                <th style="padding:7px 8px;">Línea</th>
                <th style="padding:7px 8px;">Estado</th>
                <th style="padding:7px 8px;text-align:center;">Cuotas</th>
                <th style="padding:7px 8px;text-align:right;">Cuota</th>
                <th style="padding:7px 8px;text-align:right;">Neto</th>
                <th style="padding:7px 8px;text-align:right;">Saldo / Total</th>
              </tr>
            </thead>
            <tbody>${convRows}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  async function buscarAsociadoFedem(dniOverride) {
    const inp = document.getElementById('inpFedemBuscarDni');
    const chk = document.getElementById('chkFedemDetalle');
    const btn = document.getElementById('btnFedemBuscarAsoc');
    const dni = _soloDigitos(dniOverride !== undefined ? dniOverride : (inp && inp.value));
    if (!dni) {
      _toast('Ingresá un DNI para consultar en FEDEM.');
      return;
    }
    if (inp && dniOverride !== undefined) inp.value = dni;
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Consultando FEDEM...'; }
    try {
      const data = await _apiFedem('/consultar-asociado', {
        method: 'POST',
        body: JSON.stringify({ dni, incluirDetalle: chk ? Boolean(chk.checked) : true })
      });
      state.asociadoActual = data;
      _renderAsociadoCard();
      _toast(data.encontrado ? `✅ Asociado encontrado en Mutual Modelo: ${data.apellido_nombre}` : `ℹ️ ${data.mensaje}`);
    } catch (err) {
      _toast('❌ Error consultando FEDEM: ' + ((err && err.message) || 'Error de conexión'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🔍 Consultar FEDEM'; }
    }
  }

  function _renderLoteResultados() {
    const wrap = document.getElementById('fedemLoteTablaWrap');
    if (!wrap) return;
    if (!state.loteResultados.length) {
      wrap.innerHTML = '';
      return;
    }
    wrap.innerHTML = `
      <div style="overflow-x:auto;border:1px solid var(--border-color,#cbd5e1);border-radius:10px;">
        <table style="width:100%;border-collapse:collapse;text-align:left;">
          <thead>
            <tr style="border-bottom:1px solid var(--border-color,#cbd5e1);background:var(--bg-subtle,#f8fafc);font-size:0.72rem;color:var(--text-muted,#475569);text-transform:uppercase;">
              <th style="padding:7px 8px;">DNI</th>
              <th style="padding:7px 8px;">Apellido y Nombre</th>
              <th style="padding:7px 8px;">Estado</th>
              <th style="padding:7px 8px;text-align:center;">Prést. Activos</th>
              <th style="padding:7px 8px;text-align:right;">Monto Activos</th>
              <th style="padding:7px 8px;">Contacto</th>
            </tr>
          </thead>
          <tbody>
            ${state.loteResultados.map((r) => `
              <tr style="border-bottom:1px solid var(--border-color,#e2e8f0);">
                <td class="tabular-nums" style="padding:7px 8px;font-family:var(--font-mono,monospace);font-weight:700;font-size:0.8rem;">${_esc(r.dni_consultado || r.documento)}</td>
                <td style="padding:7px 8px;font-size:0.82rem;font-weight:600;">${_esc(r.apellido_nombre || '—')}</td>
                <td style="padding:7px 8px;font-size:0.76rem;">${_esc(r.estado)}</td>
                <td class="tabular-nums" style="padding:7px 8px;text-align:center;font-size:0.8rem;">${_esc(r.cantidad_prestamos_activos || 0)}</td>
                <td class="tabular-nums" style="padding:7px 8px;text-align:right;font-size:0.8rem;">${_esc(_fmtPesos(r.monto_prestamos_activos))}</td>
                <td style="padding:7px 8px;font-size:0.76rem;">${_esc((r.telefonos || []).concat(r.emails || []).slice(0, 2).join(' · ') || '—')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  async function ejecutarLoteFedem() {
    const txt = document.getElementById('txtFedemLoteDnis');
    const btn = document.getElementById('btnFedemEjecutarLote');
    const raw = txt ? txt.value.trim() : '';
    if (!raw) {
      _toast('Ingresá al menos un DNI para evaluar el lote.');
      return;
    }
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Evaluando lote...'; }
    try {
      const data = await _apiFedem('/consultar-lote', {
        method: 'POST',
        body: JSON.stringify({ textoDnis: raw, incluirDetalle: false, formato: 'json' })
      }, 120000);
      state.loteResultados = Array.isArray(data.resultados) ? data.resultados : [];
      _renderLoteResultados();
      _toast(`✅ Lote FEDEM completado: ${data.encontrados || 0} encontrados de ${data.total || 0} en Mutual Modelo.`);
    } catch (err) {
      _toast('❌ Error en lote FEDEM: ' + ((err && err.message) || 'Error'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '⚡ Evaluar Lote en FEDEM'; }
    }
  }

  function exportarLoteCsvFedem() {
    if (!state.loteResultados.length) {
      _toast('No hay resultados de lote para exportar.');
      return;
    }
    const headers = ['dni', 'apellido_nombre', 'estado', 'codigo_cliente', 'mutual', 'prestamos_activos', 'monto_activos', 'emails', 'telefonos'];
    const lines = [headers.join(';')];
    for (const r of state.loteResultados) {
      lines.push([
        r.dni_consultado || r.documento || '',
        r.apellido_nombre || '',
        r.estado || '',
        r.codigo_cliente || '',
        r.mutual_nombre || '',
        r.cantidad_prestamos_activos || 0,
        r.monto_prestamos_activos || 0,
        (r.emails || []).join(' | '),
        (r.telefonos || []).join(' | ')
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';'));
    }
    const blob = new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fedem_asociados_mutual_modelo_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // --------------------------------------------------------------------------
  // SUB-TAB 2: ANÁLISIS DE RECIBOS IA (+ PUENTE AUDITORÍA IA & REPROCESO)
  // --------------------------------------------------------------------------
  function _getAuditSnap() {
    return (global && global._ultimoReciboAuditoriaIA && typeof global._ultimoReciboAuditoriaIA === 'object')
      ? global._ultimoReciboAuditoriaIA
      : null;
  }

  function _sincronizarEstadoDetalleDoc(det, codOrigOverride, dniOverride) {
    state.docDetalle = det || null;
    if (!det) {
      state.docRenglonesEdit = [];
      state.docEditadosIdx = new Set();
      state.docAutoMatchInfo = null;
      state.docCodigoOriginal = '';
      state.docCodigoReproceso = '';
      state.docPuedeReprocesar = false;
      state.docIdOrigen = null;
      state.docDniDetalle = '';
      state.mostrarFormNuevoRenglon = false;
      return;
    }
    const renglones = Array.isArray(det.renglones) ? det.renglones : [];
    state.docRenglonesEdit = renglones.map((r) => Object.assign({}, r));
    state.docEditadosIdx = new Set();
    state.docAutoMatchInfo = null;
    state.docCodigoOriginal = String(det.codigo_original || codOrigOverride || '').trim();
    state.docCodigoReproceso = String(det.codigo_reproceso || '').trim();
    state.docPuedeReprocesar = Boolean(det.puede_reprocesar || state.docCodigoReproceso || state.docCodigoOriginal);
    state.docIdOrigen = det.id_transaccion || null;
    const cab = det.cabecera || {};
    state.docDniDetalle = _soloDigitos(dniOverride || det.dni || cab.numero_dni || '');
    state.mostrarFormNuevoRenglon = false;
  }

  function importarDesdeAuditoriaIaFedem() {
    const snap = _getAuditSnap();
    if (!snap) {
      _toast('No hay ningún recibo analizado recientemente en Auditoría IA.');
      return;
    }
    state.pendienteImportarAuditoria = false;
    if (snap.dni) state.docDniInput = _soloDigitos(snap.dni);
    if (snap.archivo && snap.archivo.dataUrl) {
      state.archivoB64 = snap.archivo.dataUrl;
      state.archivoMime = snap.archivo.mimeType || 'application/pdf';
      state.archivoNombre = snap.archivo.nombre || 'recibo_auditoria_ia.pdf';
    }
    if (state.tiposDocumento.length) {
      const sug = sugerirTipoDocFedemDesdeAuditoria(state.tiposDocumento, snap);
      if (sug) state.docTipoSel = sug;
    } else {
      state.pendienteImportarAuditoria = true;
    }
    const cantConc = Array.isArray(snap.conceptos) ? snap.conceptos.length : 0;
    state.docDesdeAuditoriaMsg = `✅ Precargado desde Auditoría IA: ${snap.titular || 'Asociado'} (DNI ${snap.dni || '—'} · ${cantConc} conceptos). Revisá el tipo de recibo y confirmá.`;
    _renderSubtabDocumentos();
    if (snap.dni) {
      const inpFilt = document.getElementById('inpFedemDocsFiltroDni');
      if (inpFilt && !inpFilt.value) inpFilt.value = _soloDigitos(snap.dni);
    }
    _toast('✅ Recibo y DNI traídos desde Auditoría IA. Listo para enviar a FEDEM IA.');
  }

  function _renderSubtabDocumentos() {
    const pan = document.getElementById('fedemPanel_documentos');
    if (!pan) return;
    const snap = _getAuditSnap();
    const tiposOpts = state.tiposDocumento.length
      ? state.tiposDocumento.map((t) => `<option value="${_esc(t.codigo)}" data-proc="${_esc(t.idProcesador || '')}" ${String(state.docTipoSel) === String(t.codigo) ? 'selected' : ''}>${_esc(t.descripcion || t.codigo)}</option>`).join('')
      : '<option value="">Cargando tipos de recibo desde FEDEM...</option>';
    const opsOpts = state.tiposOperacion.length
      ? state.tiposOperacion.map((o) => `<option value="${_esc(o.codigo)}">${_esc(o.descripcion || o.codigo)}</option>`).join('')
      : '<option value="58">Alta de afiliado con DNI</option>';

    const bannerAuditoriaHtml = snap
      ? `<div style="margin-bottom:14px;padding:12px 14px;border-radius:12px;border:1px solid #0284c7;background:var(--bg-subtle,#f0f9ff);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div style="font-size:0.8rem;color:var(--text-main,#0f172a);">
            <strong>🧠 Recibo disponible desde Auditoría IA (AMMER):</strong>
            ${_esc(snap.titular || 'Asociado')} · DNI <strong class="tabular-nums">${_esc(snap.dni || '—')}</strong> ·
            ${_esc(snap.organismo || 'Organismo')} · <strong>${Array.isArray(snap.conceptos) ? snap.conceptos.length : 0} conceptos</strong>
            ${snap.archivo ? ` · 📎 ${_esc(snap.archivo.nombre)}` : ' · (sin archivo adjunto en memoria)'}
          </div>
          <button type="button" id="btnFedemTraerAuditoriaIa" onclick="window.importarDesdeAuditoriaIaFedem && window.importarDesdeAuditoriaIaFedem()" style="min-height:36px;padding:0.4rem 0.9rem;border-radius:9px;border:none;background:#0369a1;color:#ffffff;font-size:0.79rem;font-weight:700;cursor:pointer;">📥 Traer último recibo de Auditoría IA</button>
        </div>`
      : `<div style="margin-bottom:14px;padding:10px 14px;border-radius:12px;border:1px dashed var(--border-color,#cbd5e1);background:var(--bg-subtle,#f8fafc);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <span style="font-size:0.78rem;color:var(--text-muted,#475569);">💡 Tip: Si primero escaneás el recibo en <strong>Auditoría IA</strong>, podés traerlo acá en 1 clic y auto-completar códigos que el OCR de FEDEM deje en <code>(MODIFIQUE)</code>.</span>
          <button type="button" id="btnFedemTraerAuditoriaIa" onclick="window.importarDesdeAuditoriaIaFedem && window.importarDesdeAuditoriaIaFedem()" style="min-height:34px;padding:0.35rem 0.8rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.76rem;font-weight:700;cursor:pointer;">📥 Traer último recibo de Auditoría IA</button>
        </div>`;

    pan.innerHTML = `
      ${bannerAuditoriaHtml}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;margin-bottom:16px;">
        <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:14px;padding:16px;">
          <h4 style="margin:0 0 10px;font-size:0.95rem;font-weight:800;color:var(--text-main,#0f172a);">📤 Subir y Analizar Recibo de Sueldo en FEDEM IA</h4>
          ${state.docDesdeAuditoriaMsg ? `<div style="margin-bottom:10px;padding:8px 10px;border-radius:8px;background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;font-size:0.76rem;font-weight:600;">${_esc(state.docDesdeAuditoriaMsg)}</div>` : ''}
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;">
            <div>
              <label for="inpFedemDocDni" style="display:block;font-size:0.74rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">DNI del Asociado *</label>
              <input type="text" id="inpFedemDocDni" value="${_esc(state.docDniInput)}" oninput="window._syncFedemDocDni && window._syncFedemDocDni(this.value)" class="tabular-nums" inputmode="numeric" placeholder="Ej: 25684014" style="width:100%;min-height:38px;padding:0.42rem 0.65rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.84rem;"/>
            </div>
            <div>
              <label for="selFedemDocTipo" style="display:block;font-size:0.74rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">Tipo de Recibo / Documento *</label>
              <select id="selFedemDocTipo" onchange="window._syncFedemDocTipo && window._syncFedemDocTipo(this.value)" style="width:100%;min-height:38px;padding:0.42rem 0.65rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.82rem;">${tiposOpts}</select>
            </div>
          </div>
          <div style="margin-top:10px;">
            <label for="inpFedemDocArchivo" style="display:block;font-size:0.74rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">Archivo del Recibo (PDF, JPG o PNG)</label>
            <input type="file" id="inpFedemDocArchivo" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onchange="window.seleccionarArchivoDocFedem && window.seleccionarArchivoDocFedem(this)" style="width:100%;padding:0.35rem;border-radius:8px;border:1px dashed var(--border-color,#94a3b8);background:var(--bg-subtle,#f8fafc);font-size:0.8rem;"/>
            <div id="fedemDocArchivoInfo" style="margin-top:4px;font-size:0.75rem;color:var(--text-muted,#64748b);">${state.archivoNombre ? '📎 ' + _esc(state.archivoNombre) + ' (listo para analizar)' : 'Ningún archivo seleccionado.'}</div>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:10px;">
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.8rem;font-weight:600;cursor:pointer;">
              <input type="checkbox" id="chkFedemDocRefi" onchange="window.toggleRefiDocFedem && window.toggleRefiDocFedem(this.checked)"/>
              Es Refinanciación
            </label>
            <button type="button" onclick="window.pasoConfirmarAnalizarDocFedem && window.pasoConfirmarAnalizarDocFedem()" style="min-height:38px;padding:0.45rem 1rem;border-radius:9px;border:none;background:#135596;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;">🤖 Analizar Recibo en FEDEM IA →</button>
          </div>
          <div id="fedemDocRefiBox" style="margin-top:8px;"></div>
          <div id="fedemDocAnalizarConfirm" style="display:none;margin-top:12px;padding:12px;border-radius:10px;border:2px solid #f59e0b;background:#fffbeb;color:#78350f;"></div>
        </div>

        <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:14px;padding:16px;">
          <h4 style="margin:0 0 10px;font-size:0.95rem;font-weight:800;color:var(--text-main,#0f172a);">🔎 Buscar Recibos Analizados en FEDEM</h4>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;">
            <div style="flex:1;min-width:150px;">
              <label for="inpFedemDocsFiltroDni" style="display:block;font-size:0.74rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">Filtrar por DNI (opcional)</label>
              <input type="text" id="inpFedemDocsFiltroDni" class="tabular-nums" inputmode="numeric" placeholder="Todos o DNI..." onkeydown="if(event.key==='Enter'){event.preventDefault();window.listarDocsFedem && window.listarDocsFedem();}" style="width:100%;min-height:38px;padding:0.42rem 0.65rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.84rem;"/>
            </div>
            <button type="button" id="btnFedemListarDocs" onclick="window.listarDocsFedem && window.listarDocsFedem()" style="min-height:38px;padding:0.45rem 0.95rem;border-radius:9px;border:none;background:#135596;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;">🔄 Buscar Recibos</button>
          </div>
          <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border-color,#e2e8f0);display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;">
            <div style="flex:1;min-width:170px;">
              <label for="selFedemTipoOp" style="display:block;font-size:0.74rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">Procesar documentos seleccionados como:</label>
              <select id="selFedemTipoOp" style="width:100%;min-height:36px;padding:0.4rem 0.6rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;">${opsOpts}</select>
            </div>
            <button type="button" onclick="window.pasoConfirmarProcesarDocsFedem && window.pasoConfirmarProcesarDocsFedem()" style="min-height:36px;padding:0.4rem 0.9rem;border-radius:8px;border:none;background:#059669;color:#ffffff;font-size:0.8rem;font-weight:700;cursor:pointer;">⚡ Procesar (<span id="fedemDocsSelCount">${state.docsSeleccionados.size}</span>) →</button>
          </div>
          <div id="fedemDocProcesarConfirm" style="display:none;margin-top:10px;padding:12px;border-radius:10px;border:2px solid #f59e0b;background:#fffbeb;color:#78350f;"></div>
        </div>
      </div>

      <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:14px;padding:16px;">
        <div style="font-size:0.82rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:8px;">Mostrando ${state.docsLista.length} de ${state.docsTotal} documentos escaneados en FEDEM</div>
        <div style="overflow-x:auto;max-height:300px;overflow-y:auto;">
          <table style="width:100%;border-collapse:collapse;text-align:left;">
            <thead>
              <tr style="border-bottom:1px solid var(--border-color,#cbd5e1);background:var(--bg-subtle,#f8fafc);font-size:0.72rem;color:var(--text-muted,#475569);text-transform:uppercase;">
                <th style="padding:7px 8px;text-align:center;">Sel.</th>
                <th style="padding:7px 8px;">ID</th>
                <th style="padding:7px 8px;">DNI</th>
                <th style="padding:7px 8px;">Tipo de Recibo</th>
                <th style="padding:7px 8px;">Fecha</th>
                <th style="padding:7px 8px;">Observaciones IA</th>
                <th style="padding:7px 8px;text-align:right;">Detalle</th>
              </tr>
            </thead>
            <tbody id="tbodyFedemDocsLista"></tbody>
          </table>
        </div>
        <div id="fedemDocDetalleBox" style="margin-top:14px;"></div>
      </div>
    `;
    _renderTablaDocs();
    _renderDetalleDoc();
  }

  function _renderTablaDocs() {
    const tbody = document.getElementById('tbodyFedemDocsLista');
    if (!tbody) return;
    if (!state.docsLista.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="padding:18px;text-align:center;color:var(--text-muted,#64748b);font-size:0.82rem;">Sin documentos listados. Presioná "Buscar Recibos" arriba.</td></tr>';
      return;
    }
    tbody.innerHTML = state.docsLista.map((d) => {
      const id = d.Id != null ? d.Id : d.id;
      const checked = state.docsSeleccionados.has(String(id));
      const codScr = String(d.CodScr || '').trim();
      const numDoc = _soloDigitos(d.NumDoc || '');
      const tipoDesc = (d.DatosAdiDefVariasDetalle && d.DatosAdiDefVariasDetalle.Descripcion) || codScr || '—';
      return `
        <tr style="border-bottom:1px solid var(--border-color,#e2e8f0);">
          <td style="padding:7px 8px;text-align:center;">
            <input type="checkbox" aria-label="Seleccionar documento ${_esc(id)}" ${checked ? 'checked' : ''} onchange="window.toggleSelDocFedem && window.toggleSelDocFedem('${_esc(id)}', this.checked)"/>
          </td>
          <td class="tabular-nums" style="padding:7px 8px;font-family:var(--font-mono,monospace);font-weight:700;font-size:0.8rem;">#${_esc(id)}</td>
          <td class="tabular-nums" style="padding:7px 8px;font-family:var(--font-mono,monospace);font-size:0.8rem;">${_esc(d.NumDoc || '—')}</td>
          <td style="padding:7px 8px;font-size:0.8rem;">${_esc(tipoDesc)}</td>
          <td class="tabular-nums" style="padding:7px 8px;font-size:0.76rem;color:var(--text-muted,#475569);">${_esc(_fmtFecha(d.FechaYHora))}</td>
          <td style="padding:7px 8px;font-size:0.75rem;color:var(--text-muted,#475569);max-width:280px;">${_esc(String(d.Observaciones || 'Sin observaciones').slice(0, 140))}</td>
          <td style="padding:7px 8px;text-align:right;">
            <button type="button" onclick="window.verResultadoDocFedem && window.verResultadoDocFedem(${Number(id)}, '${_esc(codScr)}', '${_esc(numDoc)}')" style="min-height:32px;padding:0.25rem 0.65rem;border-radius:7px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.74rem;font-weight:700;cursor:pointer;">🔎 Ver / Corregir</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  function _contarPendientesEdit() {
    return state.docRenglonesEdit.filter((r) => {
      if (!r || typeof r !== 'object') return false;
      const perm = String(r.permite_editar || '0') === '1' || r.permite_editar === true;
      const marca = String(r.marca || '0') === '1' || r.marca === true;
      const cod = String(r.codigo || '').trim();
      const cmp = String(r.campo || '').trim().toUpperCase();
      return perm && (marca || !cod || cmp === '(MODIFIQUE)');
    }).length;
  }

  function _renderComparadorAuditoriaHtml(det, snap) {
    const cmp = compararAuditoriaConFedemUi(det, snap);
    if (!cmp) return '';
    const previewMatch = autocompletarRenglonesDesdeAuditoriaUi(state.docRenglonesEdit, snap.conceptos || []);
    return `
      <div id="fedemComparadorAuditoriaBox" style="margin-bottom:12px;padding:12px;border-radius:10px;border:1px solid ${cmp.dniCoincide ? '#0284c7' : '#f59e0b'};background:var(--bg-surface,#ffffff);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <div style="font-size:0.82rem;font-weight:800;color:var(--text-main,#0f172a);">⚖️ Comparador Lado a Lado: Auditoría IA (AMMER) vs. FEDEM IA</div>
          <span style="font-size:0.72rem;font-weight:700;padding:2px 8px;border-radius:999px;background:${cmp.dniCoincide ? '#dcfce7' : '#fef3c7'};color:${cmp.dniCoincide ? '#166534' : '#92400e'};">
            ${cmp.dniCoincide ? `✅ Mismo DNI (${_esc(cmp.dniFedem)})` : `⚠️ DNI Auditoría (${_esc(cmp.dniAmmer || '—')}) ≠ FEDEM (${_esc(cmp.dniFedem || '—')})`}
          </span>
        </div>
        <div style="overflow-x:auto;">
          <table style="width:100%;border-collapse:collapse;font-size:0.78rem;text-align:left;">
            <thead>
              <tr style="border-bottom:1px solid var(--border-color,#cbd5e1);color:var(--text-muted,#475569);">
                <th style="padding:5px 6px;">Concepto Cabecera</th>
                <th style="padding:5px 6px;text-align:right;">Auditoría IA (AMMER)</th>
                <th style="padding:5px 6px;text-align:right;">FEDEM IA (OCR)</th>
                <th style="padding:5px 6px;text-align:right;">Diferencia</th>
                <th style="padding:5px 6px;">Estado</th>
              </tr>
            </thead>
            <tbody>
              ${cmp.filas.map((f) => `
                <tr style="border-bottom:1px solid var(--border-color,#e2e8f0);">
                  <td style="padding:5px 6px;font-weight:600;">${_esc(f.campo)}</td>
                  <td class="tabular-nums" style="padding:5px 6px;text-align:right;font-family:var(--font-mono,monospace);">${_esc(_fmtPesos(f.ammer))}</td>
                  <td class="tabular-nums" style="padding:5px 6px;text-align:right;font-family:var(--font-mono,monospace);">${f.fedem != null ? _esc(_fmtPesos(f.fedem)) : '—'}</td>
                  <td class="tabular-nums" style="padding:5px 6px;text-align:right;font-family:var(--font-mono,monospace);color:${f.estado === 'DIFERENCIA' ? '#b91c1c' : '#15803d'};font-weight:700;">${f.diferencia != null ? _esc(_fmtPesos(f.diferencia)) : '—'}</td>
                  <td style="padding:5px 6px;">${f.estado === 'OK' ? '<span style="color:#15803d;font-weight:700;">✅ Coincide</span>' : (f.estado === 'DIFERENCIA' ? '<span style="color:#b91c1c;font-weight:700;">⚠️ Discrepancia</span>' : '<span style="color:#64748b;">Sin dato</span>')}</td>
                </tr>
              `).join('')}
              <tr>
                <td style="padding:5px 6px;font-weight:600;">Embargos / Período</td>
                <td style="padding:5px 6px;text-align:right;">${cmp.embargoAmmer ? `<span style="color:#b91c1c;font-weight:700;">⚠️ Embargo ${_esc(_fmtPesos(cmp.embargoMontoAmmer))}</span>` : 'Sin embargo'} · ${_esc(cmp.periodoAmmer || '—')}</td>
                <td style="padding:5px 6px;text-align:right;">Período: ${_esc(cmp.periodoFedem || '—')}</td>
                <td colspan="2" style="padding:5px 6px;font-size:0.74rem;color:var(--text-muted,#475569);">
                  Ítems <code>(MODIFIQUE)</code> en FEDEM: <strong style="color:${cmp.pendientesFedem ? '#b91c1c' : '#15803d'};">${cmp.pendientesFedem}</strong>
                  ${previewMatch.coincidencias.length ? ` · <strong>${previewMatch.coincidencias.length}</strong> coinciden 1-a-1 por importe con Auditoría IA` : ''}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function _renderDetalleDoc() {
    const box = document.getElementById('fedemDocDetalleBox');
    if (!box) return;
    const det = state.docDetalle;
    if (!det) {
      box.innerHTML = '';
      return;
    }
    const cab = det.cabecera || {};
    const cabKeys = Object.keys(cab);
    const renglones = state.docRenglonesEdit;
    const pendientesAhora = _contarPendientesEdit();
    const snap = _getAuditSnap();
    const previewMatch = snap ? autocompletarRenglonesDesdeAuditoriaUi(renglones, snap.conceptos || []) : null;
    const faltantesAmmer = state.docAutoMatchInfo
      ? state.docAutoMatchInfo.conceptosAmmerFaltantes
      : (previewMatch ? previewMatch.conceptosAmmerFaltantes : []);
    const autoCount = previewMatch ? previewMatch.coincidencias.length : 0;
    const abrirAcordeon = pendientesAhora > 0 || state.docEditadosIdx.size > 0 || state.mostrarFormNuevoRenglon;

    box.innerHTML = `
      <div style="border:1px solid var(--border-color,#cbd5e1);border-radius:12px;padding:14px;background:var(--bg-subtle,#f8fafc);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <h5 style="margin:0;font-size:0.9rem;font-weight:800;color:var(--text-main,#0f172a);">📊 Resultado de Análisis IA — Transacción #${_esc(det.id_transaccion || 'Nueva')} (${renglones.length} renglones)</h5>
            ${pendientesAhora > 0
              ? `<span style="font-size:0.72rem;font-weight:800;padding:2px 8px;border-radius:999px;background:#fee2e2;color:#991b1b;">⚠️ ${pendientesAhora} ítem(s) sin código (MODIFIQUE)</span>`
              : `<span style="font-size:0.72rem;font-weight:800;padding:2px 8px;border-radius:999px;background:#dcfce7;color:#166534;">✅ Todos los ítems con código</span>`}
            ${state.docCodigoReproceso ? `<span style="font-size:0.7rem;font-weight:700;padding:2px 8px;border-radius:999px;background:#e0f2fe;color:#075985;">Reproceso #${_esc(state.docCodigoReproceso)}</span>` : ''}
          </div>
          <button type="button" onclick="window.cerrarDetalleDocFedem && window.cerrarDetalleDocFedem()" style="min-height:30px;padding:0.2rem 0.6rem;border-radius:7px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.74rem;font-weight:700;cursor:pointer;">✕ Cerrar</button>
        </div>

        ${snap ? _renderComparadorAuditoriaHtml(det, snap) : ''}

        ${cabKeys.length ? `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:8px;margin-bottom:12px;">
            ${cabKeys.map((k) => `
              <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#e2e8f0);border-radius:8px;padding:8px;">
                <div style="font-size:0.68rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">${_esc(k.replace(/_/g, ' '))}</div>
                <div class="tabular-nums" style="font-size:0.84rem;font-weight:700;color:var(--text-main,#0f172a);margin-top:2px;">${_esc(cab[k])}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;padding:10px;border-radius:10px;background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);">
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${snap ? `
              <button type="button" id="btnFedemAutoCompletarAuditoria" onclick="window.aplicarAutocompletadoAuditoriaFedem && window.aplicarAutocompletadoAuditoriaFedem()" style="min-height:36px;padding:0.38rem 0.85rem;border-radius:8px;border:none;background:#0369a1;color:#ffffff;font-size:0.78rem;font-weight:700;cursor:pointer;">✨ Auto-completar códigos desde Auditoría IA${autoCount ? ` (${autoCount})` : ''}</button>
            ` : ''}
            <button type="button" onclick="window.toggleFormNuevoRenglonFedem && window.toggleFormNuevoRenglonFedem()" style="min-height:36px;padding:0.38rem 0.8rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.78rem;font-weight:700;cursor:pointer;">➕ Agregar renglón</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${state.docEditadosIdx.size > 0 ? `<span style="font-size:0.74rem;font-weight:700;color:#0369a1;">📝 ${state.docEditadosIdx.size} renglón(es) modificado(s)</span>` : ''}
            <button type="button" id="btnFedemReprocesarDoc" onclick="window.pasoConfirmarReprocesarDocFedem && window.pasoConfirmarReprocesarDocFedem()" style="min-height:36px;padding:0.38rem 0.95rem;border-radius:8px;border:none;background:#059669;color:#ffffff;font-size:0.79rem;font-weight:800;cursor:pointer;">🔄 Reprocesar en FEDEM →</button>
          </div>
        </div>

        ${state.docAutoMatchInfo ? `
          <div style="margin-bottom:10px;padding:8px 10px;border-radius:8px;background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;font-size:0.76rem;font-weight:600;">
            ✨ Auto-completado aplicado: <strong>${state.docAutoMatchInfo.coincidencias.length}</strong> ítem(s) completados con código y descripción de Auditoría IA${state.docAutoMatchInfo.pendientesSinMatch ? ` · quedan <strong>${state.docAutoMatchInfo.pendientesSinMatch}</strong> sin coincidencia exacta (podés editarlos manualmente abajo)` : ' · ¡0 pendientes! Revisá y presioná "Reprocesar en FEDEM"'}.
          </div>
        ` : ''}

        ${state.mostrarFormNuevoRenglon ? `
          <div style="margin-bottom:10px;padding:12px;border-radius:10px;border:1px solid #0284c7;background:var(--bg-surface,#ffffff);">
            <div style="font-size:0.78rem;font-weight:800;margin-bottom:8px;color:var(--text-main,#0f172a);">➕ Agregar renglón al documento para reproceso</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;align-items:end;">
              <div>
                <label for="inpFedemNewSeccion" style="display:block;font-size:0.7rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:3px;">Sección</label>
                <select id="inpFedemNewSeccion" style="width:100%;min-height:36px;padding:0.3rem 0.5rem;border-radius:7px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.78rem;">
                  <option value="descuento_item">descuento_item (negativo)</option>
                  <option value="haber_item">haber_item (positivo)</option>
                </select>
              </div>
              <div>
                <label for="inpFedemNewCodigo" style="display:block;font-size:0.7rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:3px;">Código *</label>
                <input type="text" id="inpFedemNewCodigo" placeholder="Ej: 502" style="width:100%;min-height:36px;padding:0.3rem 0.5rem;border-radius:7px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.78rem;"/>
              </div>
              <div>
                <label for="inpFedemNewCampo" style="display:block;font-size:0.7rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:3px;">Descripción *</label>
                <input type="text" id="inpFedemNewCampo" placeholder="Ej: MUTUAL MODELO" style="width:100%;min-height:36px;padding:0.3rem 0.5rem;border-radius:7px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.78rem;"/>
              </div>
              <div>
                <label for="inpFedemNewImporte" style="display:block;font-size:0.7rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:3px;">Importe *</label>
                <input type="text" id="inpFedemNewImporte" class="tabular-nums" placeholder="-27316.45" style="width:100%;min-height:36px;padding:0.3rem 0.5rem;border-radius:7px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.78rem;"/>
              </div>
              <div>
                <button type="button" onclick="window.agregarRenglonDocFedem && window.agregarRenglonDocFedem()" style="width:100%;min-height:36px;padding:0.35rem 0.7rem;border-radius:7px;border:none;background:#135596;color:#ffffff;font-size:0.78rem;font-weight:700;cursor:pointer;">✅ Agregar</button>
              </div>
            </div>
            ${faltantesAmmer.length ? `
              <div style="margin-top:10px;padding-top:8px;border-top:1px dashed var(--border-color,#cbd5e1);">
                <div style="font-size:0.72rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:5px;">Conceptos de Auditoría IA sin emparejar en FEDEM (clic para agregar):</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  ${faltantesAmmer.slice(0, 12).map((c, idx) => `
                    <button type="button" onclick="window.agregarConceptoAmmerAFedem && window.agregarConceptoAmmerAFedem(${idx})" style="min-height:30px;padding:0.2rem 0.55rem;border-radius:999px;border:1px solid #0284c7;background:#f0f9ff;color:#075985;font-size:0.72rem;font-weight:700;cursor:pointer;">+ [${_esc(c.codigo)}] ${_esc(c.descripcion.slice(0, 22))} (${_esc(Number(c.monto).toFixed(2))})</button>
                  `).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        ` : ''}

        <div id="fedemDocReprocesarConfirm" style="display:none;margin-bottom:10px;padding:12px;border-radius:10px;border:2px solid #f59e0b;background:#fffbeb;color:#78350f;"></div>

        <details class="ui-accordion" ${abrirAcordeon ? 'open' : ''} style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#e2e8f0);border-radius:9px;padding:8px 10px;">
          <summary style="font-size:0.8rem;font-weight:700;cursor:pointer;">Ver y editar renglones del recibo (${renglones.length} filas${pendientesAhora ? ` · ${pendientesAhora} pendientes` : ''})</summary>
          <div class="ui-accordion-body" style="margin-top:8px;max-height:360px;overflow-y:auto;">
            <table style="width:100%;border-collapse:collapse;text-align:left;font-size:0.76rem;">
              <thead>
                <tr style="border-bottom:1px solid var(--border-color,#cbd5e1);color:var(--text-muted,#475569);">
                  <th style="padding:5px 6px;">Sección</th>
                  <th style="padding:5px 6px;width:92px;">Código</th>
                  <th style="padding:5px 6px;">Campo / Concepto</th>
                  <th style="padding:5px 6px;width:120px;">Valor / Renglón</th>
                  <th style="padding:5px 6px;">Clasif.</th>
                </tr>
              </thead>
              <tbody>
                ${renglones.map((r, idx) => {
                  const perm = String(r.permite_editar || '0') === '1' || r.permite_editar === true;
                  const marca = String(r.marca || '0') === '1' || r.marca === true;
                  const cod = String(r.codigo || '').trim();
                  const cmp = String(r.campo || '').trim();
                  const esPend = perm && (marca || !cod || cmp.toUpperCase() === '(MODIFIQUE)');
                  const fueEdit = state.docEditadosIdx.has(idx);
                  const rowBg = esPend ? 'background:#fef2f2;' : (fueEdit ? 'background:#ecfdf5;' : '');
                  const inpMini = 'width:100%;min-height:30px;padding:2px 6px;border-radius:6px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.75rem;';
                  return `
                    <tr style="border-bottom:1px solid var(--border-color,#e2e8f0);${rowBg}">
                      <td style="padding:4px 6px;white-space:nowrap;">${_esc(r.dato3 || '')}${esPend ? ' <span title="Sin código asignado" style="color:#b91c1c;font-weight:800;">●</span>' : (fueEdit ? ' <span title="Editado" style="color:#059669;font-weight:800;">✓</span>' : '')}</td>
                      <td class="tabular-nums" style="padding:4px 6px;font-family:var(--font-mono,monospace);">
                        ${perm ? `<input type="text" aria-label="Código renglón ${idx + 1}" value="${_esc(cod)}" onchange="window.editarRenglonDocFedem && window.editarRenglonDocFedem(${idx}, 'codigo', this.value)" style="${inpMini}"/>` : _esc(cod)}
                      </td>
                      <td style="padding:4px 6px;font-weight:600;">
                        ${perm ? `<input type="text" aria-label="Campo renglón ${idx + 1}" value="${_esc(cmp)}" onchange="window.editarRenglonDocFedem && window.editarRenglonDocFedem(${idx}, 'campo', this.value)" style="${inpMini}"/>` : _esc(cmp)}
                      </td>
                      <td class="tabular-nums" style="padding:4px 6px;font-family:var(--font-mono,monospace);">
                        ${perm ? `<input type="text" aria-label="Valor renglón ${idx + 1}" value="${_esc(r.renglon || '')}" onchange="window.editarRenglonDocFedem && window.editarRenglonDocFedem(${idx}, 'renglon', this.value)" style="${inpMini}"/>` : _esc(r.renglon || '')}
                      </td>
                      <td style="padding:4px 6px;">${_esc(r.clasificacion || '')}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    `;
  }

  function _syncFedemDocDni(val) {
    state.docDniInput = _soloDigitos(val);
  }

  function _syncFedemDocTipo(val) {
    state.docTipoSel = String(val || '');
  }

  function editarRenglonDocFedem(idx, field, value) {
    const r = state.docRenglonesEdit[idx];
    if (!r) return;
    r[field] = String(value == null ? '' : value).trim();
    r.marca = 0;
    state.docEditadosIdx.add(idx);
    _renderDetalleDoc();
  }

  function aplicarAutocompletadoAuditoriaFedem() {
    const snap = _getAuditSnap();
    if (!snap || !Array.isArray(snap.conceptos) || !snap.conceptos.length) {
      _toast('No hay conceptos disponibles en Auditoría IA para auto-completar.');
      return;
    }
    const res = autocompletarRenglonesDesdeAuditoriaUi(state.docRenglonesEdit, snap.conceptos);
    state.docRenglonesEdit = res.renglonesActualizados;
    res.indicesAutocompletados.forEach((i) => state.docEditadosIdx.add(i));
    state.docAutoMatchInfo = res;
    _renderDetalleDoc();
    if (res.coincidencias.length > 0) {
      _toast(`✨ ${res.coincidencias.length} código(s) completados desde Auditoría IA. Revisá y presioná "Reprocesar en FEDEM".`);
    } else {
      _toast('No se encontraron coincidencias nuevas por importe con Auditoría IA (podés editar o agregar renglones manualmente).');
    }
  }

  function toggleFormNuevoRenglonFedem() {
    state.mostrarFormNuevoRenglon = !state.mostrarFormNuevoRenglon;
    _renderDetalleDoc();
  }

  function agregarRenglonDocFedem() {
    const sec = document.getElementById('inpFedemNewSeccion')?.value || 'descuento_item';
    const cod = String(document.getElementById('inpFedemNewCodigo')?.value || '').trim();
    const cmp = String(document.getElementById('inpFedemNewCampo')?.value || '').trim();
    const impRaw = String(document.getElementById('inpFedemNewImporte')?.value || '').trim();
    const impNum = _parseMontoFedem(impRaw);
    if (!cod || !cmp || impNum == null) {
      _toast('Completá código, descripción e importe numérico válido.');
      return;
    }
    const impNorm = sec === 'descuento_item' ? -Math.abs(impNum) : Math.abs(impNum);
    state.docRenglonesEdit.push({
      codigo: cod,
      campo: cmp,
      renglon: impNorm.toFixed(2),
      dato1: '',
      dato2: '',
      dato3: sec,
      marca: 0,
      permite_editar: 1
    });
    state.docEditadosIdx.add(state.docRenglonesEdit.length - 1);
    state.mostrarFormNuevoRenglon = false;
    _renderDetalleDoc();
    _toast(`➕ Renglón [${cod}] ${cmp} agregado.`);
  }

  function agregarConceptoAmmerAFedem(faltanteIdx) {
    const snap = _getAuditSnap();
    if (!snap) return;
    const info = state.docAutoMatchInfo || autocompletarRenglonesDesdeAuditoriaUi(state.docRenglonesEdit, snap.conceptos || []);
    const c = info.conceptosAmmerFaltantes && info.conceptosAmmerFaltantes[faltanteIdx];
    if (!c) return;
    state.docRenglonesEdit.push({
      codigo: c.codigo,
      campo: c.descripcion,
      renglon: Number(c.monto).toFixed(2),
      dato1: '',
      dato2: c.clasificacion || '',
      dato3: c.tipo || 'descuento_item',
      marca: 0,
      permite_editar: 1
    });
    state.docEditadosIdx.add(state.docRenglonesEdit.length - 1);
    if (state.docAutoMatchInfo && Array.isArray(state.docAutoMatchInfo.conceptosAmmerFaltantes)) {
      state.docAutoMatchInfo.conceptosAmmerFaltantes.splice(faltanteIdx, 1);
    }
    _renderDetalleDoc();
    _toast(`➕ Concepto AMMER [${c.codigo}] agregado para reproceso.`);
  }

  function pasoConfirmarReprocesarDocFedem() {
    if (!state.docRenglonesEdit.length) {
      _toast('No hay renglones cargados para reprocesar.');
      return;
    }
    const codOrig = state.docCodigoOriginal || (document.getElementById('selFedemDocTipo')?.value || '');
    if (!codOrig) {
      _toast('Falta identificar el tipo de documento original (CodScr). Seleccioná el tipo de recibo arriba o abrí el documento desde la tabla.');
      return;
    }
    const box = document.getElementById('fedemDocReprocesarConfirm');
    if (!box) return;
    const pend = _contarPendientesEdit();
    box.style.display = 'block';
    box.innerHTML = `
      <div style="font-weight:800;font-size:0.86rem;">⚠️ Paso 2 de 2 — Confirmar Reprocesamiento en FEDEM GyA</div>
      <div style="font-size:0.79rem;margin-top:4px;">
        Transacción origen <strong>#${_esc(state.docIdOrigen || '—')}</strong> · Script <strong>${_esc(codOrig)}</strong>${state.docCodigoReproceso ? ` · Reproceso <strong>#${_esc(state.docCodigoReproceso)}</strong>` : ''} ·
        <strong>${state.docRenglonesEdit.length}</strong> renglones (${state.docEditadosIdx.size} editados/agregados${pend ? `, ⚠️ ${pend} aún pendientes` : ', 0 pendientes'}).
        FEDEM generará una nueva transacción recalculada con disponible y propuestas actualizadas.
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
        <button type="button" onclick="document.getElementById('fedemDocReprocesarConfirm').style.display='none'" style="min-height:34px;padding:0.3rem 0.75rem;border-radius:8px;border:1px solid #d97706;background:#ffffff;color:#78350f;font-size:0.78rem;font-weight:700;cursor:pointer;">Cancelar</button>
        <button type="button" id="btnFedemConfirmReprocesar" onclick="window.confirmarReprocesarDocFedem && window.confirmarReprocesarDocFedem()" style="min-height:34px;padding:0.3rem 0.9rem;border-radius:8px;border:none;background:#059669;color:#ffffff;font-size:0.78rem;font-weight:800;cursor:pointer;">✅ Confirmar y Reprocesar en FEDEM</button>
      </div>
    `;
  }

  async function confirmarReprocesarDocFedem() {
    const codOrig = state.docCodigoOriginal || (document.getElementById('selFedemDocTipo')?.value || '');
    const btn = document.getElementById('btnFedemConfirmReprocesar');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Reprocesando en FEDEM...'; }
    try {
      const res = await _apiFedem('/documentos/reprocesar', {
        method: 'POST',
        body: JSON.stringify({
          documentoReprocesar: state.docRenglonesEdit,
          codigoOriginal: codOrig,
          codigoReprocesar: state.docCodigoReproceso || null,
          dni: state.docDniDetalle || state.docDniInput || null,
          idTransaccionOrigen: state.docIdOrigen || null,
          vincularArchivo: true,
          confirmado: true
        })
      }, 90000);
      _sincronizarEstadoDetalleDoc(res, codOrig, state.docDniDetalle);
      const box = document.getElementById('fedemDocReprocesarConfirm');
      if (box) box.style.display = 'none';
      _renderDetalleDoc();
      _toast(`✅ Documento reprocesado en FEDEM → Nueva Transacción #${res.id_transaccion || 'OK'} (${res.pendientes_modificar || 0} pendientes).`);
      listarDocsFedem(state.docDniDetalle || undefined);
    } catch (err) {
      _toast('❌ Error reprocesando documento en FEDEM: ' + ((err && err.message) || 'Error'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '✅ Confirmar y Reprocesar en FEDEM'; }
    }
  }

  async function cargarCatalogoYDocsFedem() {
    try {
      const [cat, lista] = await Promise.all([
        _apiFedem('/documentos/catalogo?es_refinanciacion=false'),
        _apiFedem('/documentos/listar', { method: 'POST', body: JSON.stringify({ cantidad: 30, inicio: 0 }) })
      ]);
      state.tiposDocumento = Array.isArray(cat.tipos_documento) ? cat.tipos_documento : [];
      state.tiposOperacion = Array.isArray(cat.tipos_operacion) ? cat.tipos_operacion : [];
      state.docsLista = Array.isArray(lista.items) ? lista.items : [];
      state.docsTotal = Number(lista.total || state.docsLista.length);
      state.docsCatalogoCargado = true;
      if (state.pendienteImportarAuditoria && _getAuditSnap()) {
        const sug = sugerirTipoDocFedemDesdeAuditoria(state.tiposDocumento, _getAuditSnap());
        if (sug) state.docTipoSel = sug;
        state.pendienteImportarAuditoria = false;
      }
      _renderSubtabDocumentos();
    } catch (err) {
      _toast('❌ Error cargando Documentos IA FEDEM: ' + ((err && err.message) || 'Error'));
    }
  }

  async function listarDocsFedem(dniOverride) {
    const inp = document.getElementById('inpFedemDocsFiltroDni');
    const dni = _soloDigitos(dniOverride !== undefined ? dniOverride : (inp && inp.value));
    if (inp && dniOverride !== undefined) inp.value = dni;
    const btn = document.getElementById('btnFedemListarDocs');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Buscando...'; }
    try {
      const data = await _apiFedem('/documentos/listar', {
        method: 'POST',
        body: JSON.stringify({ dni: dni || null, inicio: 0, cantidad: 40 })
      });
      state.docsLista = Array.isArray(data.items) ? data.items : [];
      state.docsTotal = Number(data.total || state.docsLista.length);
      _renderSubtabDocumentos();
    } catch (err) {
      _toast('❌ Error listando recibos FEDEM: ' + ((err && err.message) || 'Error'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🔄 Buscar Recibos'; }
    }
  }

  async function verResultadoDocFedem(idTx, codScr, dniDoc) {
    try {
      _toast(`⏳ Cargando análisis #${idTx}...`);
      const qs = codScr ? `?codigo_script=${encodeURIComponent(codScr)}` : '';
      const data = await _apiFedem(`/documentos/${encodeURIComponent(idTx)}/resultado${qs}`);
      _sincronizarEstadoDetalleDoc(data, codScr, dniDoc);
      _renderDetalleDoc();
    } catch (err) {
      _toast('❌ Error obteniendo resultado IA: ' + ((err && err.message) || 'Error'));
    }
  }

  function seleccionarArchivoDocFedem(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    const info = document.getElementById('fedemDocArchivoInfo');
    if (!file) {
      state.archivoB64 = '';
      state.archivoNombre = '';
      if (info) info.textContent = 'Ningún archivo seleccionado.';
      return;
    }
    state.archivoNombre = file.name;
    state.archivoMime = file.type || 'application/pdf';
    state.docDesdeAuditoriaMsg = '';
    const reader = new FileReader();
    reader.onload = () => {
      state.archivoB64 = String(reader.result || '');
      if (info) info.textContent = `📎 ${file.name} (${Math.round(file.size / 1024)} KB) listo para analizar`;
    };
    reader.readAsDataURL(file);
  }

  async function toggleRefiDocFedem(checked) {
    const box = document.getElementById('fedemDocRefiBox');
    if (!box) return;
    if (!checked) {
      state.prestamosRefinanciables = [];
      box.innerHTML = '';
      return;
    }
    const dni = _soloDigitos(document.getElementById('inpFedemDocDni')?.value);
    if (!dni) {
      box.innerHTML = '<div style="font-size:0.76rem;color:#b45309;">Ingresá el DNI arriba para buscar préstamos refinanciables.</div>';
      return;
    }
    box.innerHTML = '<div style="font-size:0.76rem;color:var(--text-muted,#475569);">⏳ Consultando préstamos refinanciables...</div>';
    try {
      const data = await _apiFedem(`/documentos/refinanciables/${encodeURIComponent(dni)}`);
      state.prestamosRefinanciables = Array.isArray(data.prestamos) ? data.prestamos : [];
      box.innerHTML = state.prestamosRefinanciables.length
        ? `<div style="font-size:0.76rem;padding:8px;border-radius:8px;background:var(--bg-subtle,#f8fafc);border:1px solid var(--border-color,#e2e8f0);"><strong>Préstamos refinanciables:</strong><br/>${state.prestamosRefinanciables.map((p) => `<label style="display:block;margin-top:4px;"><input type="checkbox" class="chk-fedem-refi-item" value="${_esc(p.idConvenioPago || p.IdConvenioPago || '')}"/> #${_esc(p.idConvenioPago || p.IdConvenioPago || '')} — ${_esc(p.descripcion || p.label || '')}</label>`).join('')}</div>`
        : '<div style="font-size:0.76rem;color:var(--text-muted,#64748b);">No se encontraron préstamos refinanciables para este DNI.</div>';
    } catch (err) {
      box.innerHTML = `<div style="font-size:0.76rem;color:#b91c1c;">⚠️ ${_esc((err && err.message) || 'Error')}</div>`;
    }
  }

  function pasoConfirmarAnalizarDocFedem() {
    const dni = _soloDigitos(document.getElementById('inpFedemDocDni')?.value || state.docDniInput);
    const sel = document.getElementById('selFedemDocTipo');
    const cod = sel ? sel.value : state.docTipoSel;
    const desc = sel && sel.selectedOptions && sel.selectedOptions[0] ? sel.selectedOptions[0].textContent : cod;
    if (!dni) { _toast('Ingresá el DNI del asociado.'); return; }
    if (!cod) { _toast('Seleccioná el tipo de recibo.'); return; }
    if (!state.archivoB64) { _toast('Adjuntá un archivo PDF o imagen del recibo.'); return; }
    const box = document.getElementById('fedemDocAnalizarConfirm');
    if (!box) return;
    box.style.display = 'block';
    box.innerHTML = `
      <div style="font-weight:800;font-size:0.86rem;">⚠️ Paso 2 de 2 — Confirmar Envío a Motor IA de FEDEM</div>
      <div style="font-size:0.8rem;margin-top:4px;">DNI <strong class="tabular-nums">${_esc(dni)}</strong> · Tipo: <strong>${_esc(desc)}</strong> · Archivo: <strong>${_esc(state.archivoNombre)}</strong></div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
        <button type="button" onclick="document.getElementById('fedemDocAnalizarConfirm').style.display='none'" style="min-height:34px;padding:0.3rem 0.75rem;border-radius:8px;border:1px solid #d97706;background:#ffffff;color:#78350f;font-size:0.78rem;font-weight:700;cursor:pointer;">Cancelar</button>
        <button type="button" id="btnFedemConfirmAnalizar" onclick="window.confirmarAnalizarDocFedem && window.confirmarAnalizarDocFedem()" style="min-height:34px;padding:0.3rem 0.9rem;border-radius:8px;border:none;background:#059669;color:#ffffff;font-size:0.78rem;font-weight:800;cursor:pointer;">✅ Confirmar y Analizar en FEDEM</button>
      </div>
    `;
  }

  async function confirmarAnalizarDocFedem() {
    const dni = _soloDigitos(document.getElementById('inpFedemDocDni')?.value || state.docDniInput);
    const sel = document.getElementById('selFedemDocTipo');
    const cod = sel ? sel.value : state.docTipoSel;
    const idProc = sel && sel.selectedOptions && sel.selectedOptions[0] ? sel.selectedOptions[0].getAttribute('data-proc') : null;
    const esRefi = Boolean(document.getElementById('chkFedemDocRefi')?.checked);
    const prestamosRefi = Array.from(document.querySelectorAll('.chk-fedem-refi-item:checked')).map((el) => el.value).filter(Boolean);
    const btn = document.getElementById('btnFedemConfirmAnalizar');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Analizando en FEDEM IA...'; }
    try {
      const res = await _apiFedem('/documentos/analizar', {
        method: 'POST',
        body: JSON.stringify({
          dni,
          codigoTipoDoc: cod,
          imageBase64: state.archivoB64,
          mimeType: state.archivoMime,
          idProcesador: idProc || null,
          esRefinanciacion: esRefi,
          prestamosRefinanciar: prestamosRefi.length ? prestamosRefi : null,
          confirmado: true
        })
      }, 90000);
      _sincronizarEstadoDetalleDoc(res, cod, dni);
      const box = document.getElementById('fedemDocAnalizarConfirm');
      if (box) box.style.display = 'none';
      _renderDetalleDoc();
      _toast(`✅ Recibo analizado en FEDEM IA (${res.total_renglones || 0} renglones${res.pendientes_modificar ? `, ${res.pendientes_modificar} pendientes` : ''}).`);
      listarDocsFedem(dni);
    } catch (err) {
      _toast('❌ Error analizando recibo en FEDEM: ' + ((err && err.message) || 'Error'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '✅ Confirmar y Analizar en FEDEM'; }
    }
  }

  function toggleSelDocFedem(id, checked) {
    const k = String(id);
    if (checked) {
      const obj = state.docsLista.find((d) => String(d.Id != null ? d.Id : d.id) === k);
      if (obj) state.docsSeleccionados.set(k, obj);
    } else {
      state.docsSeleccionados.delete(k);
    }
    const c = document.getElementById('fedemDocsSelCount');
    if (c) c.textContent = String(state.docsSeleccionados.size);
  }

  function pasoConfirmarProcesarDocsFedem() {
    if (!state.docsSeleccionados.size) {
      _toast('Seleccioná al menos un documento de la tabla para procesar.');
      return;
    }
    const selOp = document.getElementById('selFedemTipoOp');
    const opTxt = selOp && selOp.selectedOptions && selOp.selectedOptions[0] ? selOp.selectedOptions[0].textContent : '';
    const box = document.getElementById('fedemDocProcesarConfirm');
    if (!box) return;
    box.style.display = 'block';
    box.innerHTML = `
      <div style="font-weight:800;font-size:0.84rem;">⚠️ Paso 2 de 2 — Confirmar Procesamiento en FEDEM</div>
      <div style="font-size:0.78rem;margin-top:4px;">Se procesarán <strong>${state.docsSeleccionados.size}</strong> documento(s) con la operación <strong>${_esc(opTxt)}</strong>.</div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px;">
        <button type="button" onclick="document.getElementById('fedemDocProcesarConfirm').style.display='none'" style="min-height:32px;padding:0.25rem 0.7rem;border-radius:7px;border:1px solid #d97706;background:#ffffff;color:#78350f;font-size:0.76rem;font-weight:700;cursor:pointer;">Cancelar</button>
        <button type="button" id="btnFedemConfirmProc" onclick="window.confirmarProcesarDocsFedem && window.confirmarProcesarDocsFedem()" style="min-height:32px;padding:0.25rem 0.85rem;border-radius:7px;border:none;background:#059669;color:#ffffff;font-size:0.76rem;font-weight:800;cursor:pointer;">✅ Confirmar Procesamiento</button>
      </div>
    `;
  }

  async function confirmarProcesarDocsFedem() {
    const selOp = document.getElementById('selFedemTipoOp');
    const codOp = selOp ? selOp.value : '58';
    const docs = Array.from(state.docsSeleccionados.values());
    const btn = document.getElementById('btnFedemConfirmProc');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Procesando...'; }
    try {
      const res = await _apiFedem('/documentos/procesar', {
        method: 'POST',
        body: JSON.stringify({ codigoConsulta: codOp, documentosSeleccionados: docs, confirmado: true })
      }, 90000);
      state.docsSeleccionados.clear();
      const box = document.getElementById('fedemDocProcesarConfirm');
      if (box) box.style.display = 'none';
      _toast('✅ Documentos procesados en FEDEM: ' + JSON.stringify(res.resultado || 'OK').slice(0, 120));
      _renderSubtabDocumentos();
    } catch (err) {
      _toast('❌ Error procesando documentos: ' + ((err && err.message) || 'Error'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '✅ Confirmar Procesamiento'; }
    }
  }

  // --------------------------------------------------------------------------
  // SUB-TAB 3: CALCULADOR AYUDA ECONÓMICA Y ALTA DE CONVENIO
  // --------------------------------------------------------------------------
  function _buildLineasAyudaOptgroups(lineas, activa) {
    if (!Array.isArray(lineas) || !lineas.length) {
      return '<option value="">Cargando líneas activas de Mutual Modelo...</option>';
    }
    const ordenadas = lineas.slice().sort((a, b) => {
      const minA = Number(a.cantidadMinimaCuotas || 0);
      const minB = Number(b.cantidadMinimaCuotas || 0);
      if (minA !== minB) return minA - minB;
      const maxA = Number(a.cantidadMaximaCuotas || 0);
      const maxB = Number(b.cantidadMaximaCuotas || 0);
      if (maxA !== maxB) return maxA - maxB;
      return String(a.descripcion || '').localeCompare(String(b.descripcion || ''), 'es');
    });
    const grupos = new Map();
    for (const l of ordenadas) {
      const minC = Number(l.cantidadMinimaCuotas || 0);
      const maxC = Number(l.cantidadMaximaCuotas || 0);
      const grpLabel = minC && maxC
        ? (minC === maxC ? `${minC} cuota${minC === 1 ? '' : 's'}` : `${minC} a ${maxC} cuotas`)
        : 'Otros plazos';
      if (!grupos.has(grpLabel)) grupos.set(grpLabel, []);
      grupos.get(grpLabel).push(l);
    }
    const codAct = activa ? String(activa.codigoLinea) : '';
    let html = '';
    grupos.forEach((items, grpLabel) => {
      html += `<optgroup label="📅 ${ _esc(grpLabel) } (${items.length})">`;
      html += items.map((l) => {
        const minC = l.cantidadMinimaCuotas;
        const maxC = l.cantidadMaximaCuotas;
        const rango = minC === maxC ? `${minC} cta` : `${minC}-${maxC} ctas`;
        const sel = codAct && String(l.codigoLinea) === codAct ? 'selected' : '';
        return `<option value="${_esc(l.codigoLinea)}" ${sel}>[${_esc(rango)}] ${_esc(l.descripcion)} · TNA ${_esc(l.tasaNominalAnual)}%</option>`;
      }).join('');
      html += '</optgroup>';
    });
    return html;
  }

  function _renderSubtabAyudas() {
    const pan = document.getElementById('fedemPanel_ayudas');
    if (!pan) return;
    const lineasOpts = _buildLineasAyudaOptgroups(state.lineas, state.lineaActiva);

    const inpSt = 'width:100%;min-height:38px;padding:0.4rem 0.58rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.82rem;box-sizing:border-box;';
    const lblSt = 'display:block;font-size:0.72rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';

    pan.innerHTML = `
      <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:14px;padding:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <h4 style="margin:0;font-size:0.95rem;font-weight:800;color:var(--text-main,#0f172a);">🧮 Calculador de Ayuda Económica — Líneas Reales Mutual Modelo (${state.lineas.length})</h4>
          <button type="button" onclick="window.cargarLineasAyudaFedem && window.cargarLineasAyudaFedem()" style="min-height:34px;padding:0.35rem 0.8rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.76rem;font-weight:700;cursor:pointer;">🔄 Recargar Tasas FEDEM</button>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;">
          <div style="flex:2.4 1 240px;min-width:220px;">
            <label for="selFedemLineaAyuda" style="${lblSt}" title="Línea de Ayuda Económica (FEDEM Mutual Modelo) agrupada por cuotas">Línea de Ayuda (agrupada por cuotas)</label>
            <select id="selFedemLineaAyuda" onchange="window.recalcularAyudaFedem && window.recalcularAyudaFedem()" style="${inpSt}">${lineasOpts}</select>
          </div>
          <div style="flex:1.1 1 130px;min-width:120px;">
            <label for="selFedemModoCalc" style="${lblSt}">Calcular en base a</label>
            <select id="selFedemModoCalc" onchange="window.recalcularAyudaFedem && window.recalcularAyudaFedem()" style="${inpSt}">
              <option value="neto_a_entregar">Neto a Entregar ($)</option>
              <option value="capital">Capital Original ($)</option>
              <option value="valor_cuota">Valor de Cuota ($)</option>
            </select>
          </div>
          <div style="flex:1 1 115px;min-width:105px;">
            <label for="inpFedemMontoCalc" style="${lblSt}">Monto ($)</label>
            <input type="number" id="inpFedemMontoCalc" class="tabular-nums" min="1" step="100" value="500000" oninput="window.recalcularAyudaFedem && window.recalcularAyudaFedem()" style="${inpSt}"/>
          </div>
          <div style="flex:0.65 1 78px;min-width:72px;">
            <label for="inpFedemCuotasCalc" style="${lblSt}">Cuotas</label>
            <input type="number" id="inpFedemCuotasCalc" class="tabular-nums" min="1" max="120" step="1" value="12" oninput="window.recalcularAyudaFedem && window.recalcularAyudaFedem()" style="${inpSt}"/>
          </div>
          <div style="flex:1 1 130px;min-width:115px;">
            <label for="inpFedemAyudaDni" style="${lblSt}" title="DNI Asociado (para crear convenio)">DNI Asociado</label>
            <input type="text" id="inpFedemAyudaDni" class="tabular-nums" inputmode="numeric" value="${_esc((state.asociadoActual && state.asociadoActual.documento) || '')}" placeholder="Ej: 25684014" style="${inpSt}"/>
          </div>
          <div style="flex:1 1 120px;min-width:110px;">
            <label for="inpFedemAyudaCupo" style="${lblSt}" title="Cupo Disponible ($ opcional)">Cupo Disp. ($ opc.)</label>
            <input type="number" id="inpFedemAyudaCupo" class="tabular-nums" min="0" step="100" value="0" style="${inpSt}"/>
          </div>
        </div>

        <div id="fedemAyudaResultadoBox" style="margin-top:14px;"></div>

        <div id="fedemAyudaFeedback" style="display:none;margin-top:12px;padding:10px 12px;border-radius:10px;font-size:0.82rem;font-weight:700;"></div>
        <div id="fedemAyudaConfirmBox" style="display:none;margin-top:12px;padding:14px;border-radius:12px;border:2px solid #f59e0b;background:#fffbeb;color:#78350f;"></div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:14px;padding-top:12px;border-top:1px solid var(--border-color,#e2e8f0);">
          <button type="button" id="btnFedemValidarConv" onclick="window.validarConvenioFedem && window.validarConvenioFedem()" style="min-height:38px;padding:0.45rem 0.95rem;border-radius:9px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;font-weight:700;cursor:pointer;">🛡️ Validar Convenio en FEDEM</button>
          <button type="button" onclick="window.pasoConfirmarCrearConvenioFedem && window.pasoConfirmarCrearConvenioFedem()" style="min-height:38px;padding:0.45rem 1.05rem;border-radius:9px;border:none;background:#135596;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;">✅ Revisar y Crear Convenio en FEDEM →</button>
        </div>
      </div>
    `;
    recalcularAyudaFedem();
  }

  async function cargarLineasAyudaFedem() {
    try {
      const data = await _apiFedem('/ayudas/lineas');
      state.lineas = Array.isArray(data.lineas) ? data.lineas : [];
      state.lineaActiva = state.lineas[0] || null;
      state.lineasCargadas = true;
      _renderSubtabAyudas();
    } catch (err) {
      _toast('❌ Error cargando líneas de Ayuda Económica FEDEM: ' + ((err && err.message) || 'Error'));
    }
  }

  function _leerDatosCalcAyuda() {
    const sel = document.getElementById('selFedemLineaAyuda');
    const cod = sel ? sel.value : '';
    const linea = state.lineas.find((l) => String(l.codigoLinea) === String(cod)) || state.lineas[0] || null;
    state.lineaActiva = linea;
    const modo = document.getElementById('selFedemModoCalc')?.value || 'neto_a_entregar';
    const monto = Number(document.getElementById('inpFedemMontoCalc')?.value || 0);
    const cuotas = parseInt(document.getElementById('inpFedemCuotasCalc')?.value || 0, 10);
    const dni = _soloDigitos(document.getElementById('inpFedemAyudaDni')?.value);
    const cupo = Number(document.getElementById('inpFedemAyudaCupo')?.value || 0);
    return { linea, cod: linea ? String(linea.codigoLinea) : cod, modo, monto, cuotas, dni, cupo };
  }

  function recalcularAyudaFedem() {
    const box = document.getElementById('fedemAyudaResultadoBox');
    if (!box) return;
    const d = _leerDatosCalcAyuda();
    if (!d.linea) {
      box.innerHTML = '<div style="font-size:0.82rem;color:var(--text-muted,#64748b);">Cargando líneas de FEDEM...</div>';
      return;
    }
    const c = calcularAyudaFedemUi(d.linea, d.cuotas, d.monto, d.modo);
    state.ultimoCalculo = c;
    if (!c) {
      box.innerHTML = '<div style="font-size:0.82rem;color:#b45309;">Ingresá un monto y cantidad de cuotas válidos.</div>';
      return;
    }

    box.innerHTML = `
      ${c.fueraRango ? `<div style="margin-bottom:10px;padding:9px 12px;border-radius:9px;border:1px solid #fecaca;background:#fef2f2;color:#991b1b;font-size:0.8rem;font-weight:700;">⚠️ Esta línea admite entre ${c.minCuotas} y ${c.maxCuotas} cuotas (ingresado: ${c.cuotas}).</div>` : ''}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:10px;padding:12px;border-radius:12px;background:var(--bg-subtle,#f8fafc);border:1px solid var(--border-color,#e2e8f0);">
        <div><div style="font-size:0.7rem;font-weight:700;color:var(--text-muted,#64748b);">NETO A ENTREGAR</div><div class="tabular-nums" style="font-size:1.12rem;font-weight:800;color:#059669;">${_esc(_fmtPesos(c.neto_entregado))}</div></div>
        <div><div style="font-size:0.7rem;font-weight:700;color:var(--text-muted,#64748b);">VALOR CUOTA (${c.cuotas}x)</div><div class="tabular-nums" style="font-size:1.12rem;font-weight:800;color:#135596;">${_esc(_fmtPesos(c.valor_cuota))}</div></div>
        <div><div style="font-size:0.7rem;font-weight:700;color:var(--text-muted,#64748b);">CAPITAL ORIGINAL</div><div class="tabular-nums" style="font-size:0.95rem;font-weight:800;color:var(--text-main,#0f172a);">${_esc(_fmtPesos(c.capital))}</div></div>
        <div><div style="font-size:0.7rem;font-weight:700;color:var(--text-muted,#64748b);">TOTAL FINANCIADO</div><div class="tabular-nums" style="font-size:0.95rem;font-weight:800;color:var(--text-main,#0f172a);">${_esc(_fmtPesos(c.total_prestamo))}</div></div>
        <div><div style="font-size:0.7rem;font-weight:700;color:var(--text-muted,#64748b);">TNA / TEM / TEA</div><div class="tabular-nums" style="font-size:0.82rem;font-weight:700;color:var(--text-main,#0f172a);">${c.tna}% / ${c.tem}% / ${c.tea}%</div></div>
        <div><div style="font-size:0.7rem;font-weight:700;color:var(--text-muted,#64748b);">GASTOS / SEG. VIDA</div><div class="tabular-nums" style="font-size:0.82rem;font-weight:700;color:var(--text-main,#0f172a);">${_esc(_fmtPesos(c.gastos_otorgamiento))} / ${_esc(_fmtPesos(c.seguro_vida_total))}</div></div>
      </div>

      <details class="ui-accordion" style="margin-top:10px;border:1px solid var(--border-color,#cbd5e1);border-radius:10px;padding:8px 12px;">
        <summary style="font-size:0.8rem;font-weight:700;cursor:pointer;">Ver Cronograma de Amortización (${c.cuotas} cuotas · 1° Vto: ${_esc(c.fecha_primer_pago)})</summary>
        <div class="ui-accordion-body" style="margin-top:8px;max-height:230px;overflow-y:auto;">
          <table style="width:100%;border-collapse:collapse;text-align:right;font-size:0.78rem;">
            <thead>
              <tr style="border-bottom:1px solid var(--border-color,#cbd5e1);color:var(--text-muted,#475569);">
                <th style="padding:5px;text-align:left;">Cuota</th>
                <th style="padding:5px;text-align:left;">Vencimiento</th>
                <th style="padding:5px;">Amortiz.</th>
                <th style="padding:5px;">Interés</th>
                <th style="padding:5px;">Seg. Vida</th>
                <th style="padding:5px;">Cuota Total</th>
                <th style="padding:5px;">Saldo</th>
              </tr>
            </thead>
            <tbody>
              ${c.cronograma.map((f) => `
                <tr style="border-bottom:1px solid var(--border-color,#e2e8f0);">
                  <td class="tabular-nums" style="padding:5px;text-align:left;font-weight:700;">#${f.periodo}</td>
                  <td class="tabular-nums" style="padding:5px;text-align:left;">${_esc(f.fecha_vencimiento)}</td>
                  <td class="tabular-nums" style="padding:5px;">${_esc(_fmtPesos(f.amortizacion))}</td>
                  <td class="tabular-nums" style="padding:5px;">${_esc(_fmtPesos(f.interes))}</td>
                  <td class="tabular-nums" style="padding:5px;">${_esc(_fmtPesos(f.gastos_seguro_vida))}</td>
                  <td class="tabular-nums" style="padding:5px;font-weight:700;">${_esc(_fmtPesos(f.valor_cuota))}</td>
                  <td class="tabular-nums" style="padding:5px;">${_esc(_fmtPesos(f.saldo_capital))}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </details>
    `;
  }

  async function validarConvenioFedem() {
    const d = _leerDatosCalcAyuda();
    const fb = document.getElementById('fedemAyudaFeedback');
    const btn = document.getElementById('btnFedemValidarConv');
    if (!d.dni) { _toast('Ingresá el DNI del asociado para validar el convenio.'); return; }
    if (!d.cod || !d.cuotas || d.monto <= 0) { _toast('Completá línea, cuotas y monto.'); return; }
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Validando en FEDEM...'; }
    try {
      const res = await _apiFedem('/ayudas/validar', {
        method: 'POST',
        body: JSON.stringify({ dni: d.dni, codigoLinea: d.cod, cuotas: d.cuotas, monto: d.monto, modo: d.modo, cupoDisponible: d.cupo })
      });
      if (fb) {
        fb.style.display = 'block';
        fb.style.background = res.ok ? '#ecfdf5' : '#fef2f2';
        fb.style.border = `1px solid ${res.ok ? '#a7f3d0' : '#fecaca'}`;
        fb.style.color = res.ok ? '#065f46' : '#991b1b';
        fb.textContent = (res.ok ? '✅ ' : '⛔ ') + (res.mensaje || 'Validación finalizada.');
      }
    } catch (err) {
      if (fb) {
        fb.style.display = 'block';
        fb.style.background = '#fef2f2';
        fb.style.border = '1px solid #fecaca';
        fb.style.color = '#991b1b';
        fb.textContent = '❌ ' + ((err && err.message) || 'Error validando convenio');
      }
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🛡️ Validar Convenio en FEDEM'; }
    }
  }

  function pasoConfirmarCrearConvenioFedem() {
    const d = _leerDatosCalcAyuda();
    const c = state.ultimoCalculo;
    if (!d.dni) { _toast('Ingresá el DNI del asociado antes de crear el convenio.'); return; }
    if (!c || c.fueraRango) { _toast('Corregí el rango de cuotas o el monto antes de continuar.'); return; }
    const box = document.getElementById('fedemAyudaConfirmBox');
    if (!box) return;
    box.style.display = 'block';
    box.innerHTML = `
      <div style="font-weight:800;font-size:0.9rem;">⚠️ Paso 2 de 2 — Confirmar Alta Real de Convenio en FEDEM GyA</div>
      <div class="tabular-nums" style="font-size:0.82rem;margin-top:6px;line-height:1.55;">
        DNI Asociado: <strong>${_esc(d.dni)}</strong> · Línea: <strong>${_esc(d.linea.descripcion)}</strong><br/>
        Plan: <strong>${c.cuotas} cuotas de ${_esc(_fmtPesos(c.valor_cuota))}</strong> (Total: <strong>${_esc(_fmtPesos(c.total_prestamo))}</strong>)<br/>
        Capital: <strong>${_esc(_fmtPesos(c.capital))}</strong> · Neto a Entregar: <strong>${_esc(_fmtPesos(c.neto_entregado))}</strong>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
        <button type="button" onclick="document.getElementById('fedemAyudaConfirmBox').style.display='none'" style="min-height:36px;padding:0.4rem 0.85rem;border-radius:8px;border:1px solid #d97706;background:#ffffff;color:#78350f;font-size:0.8rem;font-weight:700;cursor:pointer;">← Volver</button>
        <button type="button" id="btnFedemConfirmAltaConv" onclick="window.confirmarCrearConvenioFedem && window.confirmarCrearConvenioFedem()" style="min-height:36px;padding:0.4rem 1.05rem;border-radius:8px;border:none;background:#059669;color:#ffffff;font-size:0.82rem;font-weight:800;cursor:pointer;">✅ Confirmar y Grabar Convenio en FEDEM</button>
      </div>
    `;
  }

  async function confirmarCrearConvenioFedem() {
    const d = _leerDatosCalcAyuda();
    const btn = document.getElementById('btnFedemConfirmAltaConv');
    const fb = document.getElementById('fedemAyudaFeedback');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Grabando en FEDEM...'; }
    try {
      const res = await _apiFedem('/ayudas/crear', {
        method: 'POST',
        body: JSON.stringify({
          dni: d.dni,
          codigoLinea: d.cod,
          cuotas: d.cuotas,
          monto: d.monto,
          modo: d.modo,
          cupoDisponible: d.cupo,
          confirmado: true
        })
      }, 60000);
      const box = document.getElementById('fedemAyudaConfirmBox');
      if (box) box.style.display = 'none';
      if (fb) {
        fb.style.display = 'block';
        fb.style.background = res.ok ? '#ecfdf5' : '#fef2f2';
        fb.style.border = `1px solid ${res.ok ? '#a7f3d0' : '#fecaca'}`;
        fb.style.color = res.ok ? '#065f46' : '#991b1b';
        fb.textContent = (res.ok ? '✅ ' : '⛔ ') + (res.mensaje || 'Respuesta recibida de FEDEM.');
      }
      _toast(res.ok ? '✅ Convenio de Ayuda Económica creado en FEDEM.' : '⛔ ' + (res.mensaje || 'Rechazado'));
    } catch (err) {
      _toast('❌ Error creando convenio FEDEM: ' + ((err && err.message) || 'Error'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '✅ Confirmar y Grabar Convenio en FEDEM'; }
    }
  }

  // --------------------------------------------------------------------------
  // SUB-TAB 4: LANZADOR DE CONSULTAS (`LANZADOR_MUTUAL`)
  // --------------------------------------------------------------------------
  function _renderSubtabLanzador() {
    const pan = document.getElementById('fedemPanel_lanzador');
    if (!pan) return;
    const temasOpts = [
      '<option value="TODOS">Todos los Temas</option>',
      ...state.temas.map((t) => `<option value="${_esc(t.codigo)}">${_esc(t.tema)} (${_esc(t.codigo)})</option>`)
    ].join('');

    if (!pan.querySelector('#selFedemLanzTema')) {
      pan.innerHTML = `
        <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:14px;padding:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
            <div>
              <h4 style="margin:0;font-size:0.95rem;font-weight:800;color:var(--text-main,#0f172a);">📊 Lanzador de Consultas FEDEM (<span id="fedemLanzCount">${state.consultas.length}</span> consultas habilitadas)</h4>
              <div style="font-size:0.76rem;color:var(--text-muted,#64748b);margin-top:2px;">Reportes oficiales XLS/CSV/PDF y procesos administrativos con confirmación en 2 pasos.</div>
            </div>
            <button type="button" onclick="window.cargarCatalogoLanzadorFedem && window.cargarCatalogoLanzadorFedem()" style="min-height:34px;padding:0.35rem 0.8rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.76rem;font-weight:700;cursor:pointer;">🔄 Actualizar Catálogo</button>
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
            <select id="selFedemLanzTema" aria-label="Filtrar consultas por tema" onchange="window.filtrarLanzadorFedem && window.filtrarLanzadorFedem()" style="min-height:36px;padding:0.4rem 0.65rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.82rem;">${temasOpts}</select>
            <input type="search" id="inpFedemLanzBuscar" aria-label="Buscar consulta en lanzador FEDEM" oninput="window.filtrarLanzadorFedem && window.filtrarLanzadorFedem()" placeholder="Buscar reporte, código o palabra clave (ej: Padrón, Vikingo, DNI, Saldos)..." style="flex:1;min-width:220px;min-height:36px;padding:0.4rem 0.7rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.82rem;"/>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:14px;">
            <div style="max-height:360px;overflow-y:auto;border:1px solid var(--border-color,#cbd5e1);border-radius:10px;">
              <table style="width:100%;border-collapse:collapse;text-align:left;">
                <thead>
                  <tr style="border-bottom:1px solid var(--border-color,#cbd5e1);background:var(--bg-subtle,#f8fafc);font-size:0.72rem;color:var(--text-muted,#475569);text-transform:uppercase;">
                    <th style="padding:7px 8px;">Consulta</th>
                    <th style="padding:7px 8px;">Formato</th>
                    <th style="padding:7px 8px;text-align:right;">Abrir</th>
                  </tr>
                </thead>
                <tbody id="tbodyFedemLanzador"></tbody>
              </table>
            </div>
            <div id="fedemLanzadorDetalle" style="border:1px solid var(--border-color,#cbd5e1);border-radius:10px;padding:14px;background:var(--bg-subtle,#f8fafc);">
              <div style="color:var(--text-muted,#64748b);font-size:0.84rem;">Seleccioná una consulta de la izquierda para ver sus parámetros y ejecutarla.</div>
            </div>
          </div>
        </div>
      `;
    } else {
      const sel = document.getElementById('selFedemLanzTema');
      if (sel && sel.options.length <= 1 && state.temas.length) sel.innerHTML = temasOpts;
      const cnt = document.getElementById('fedemLanzCount');
      if (cnt) cnt.textContent = String(state.consultas.length);
    }
    filtrarLanzadorFedem();
  }

  async function cargarCatalogoLanzadorFedem() {
    try {
      const data = await _apiFedem('/lanzador/catalogo?formulario=LANZADOR_MUTUAL');
      state.temas = Array.isArray(data.temas) ? data.temas : [];
      state.consultas = Array.isArray(data.consultas) ? data.consultas : [];
      state.lanzadorCargado = true;
      _renderSubtabLanzador();
    } catch (err) {
      _toast('❌ Error cargando Lanzador de Consultas FEDEM: ' + ((err && err.message) || 'Error'));
    }
  }

  function filtrarLanzadorFedem() {
    const tbody = document.getElementById('tbodyFedemLanzador');
    if (!tbody) return;
    const tema = document.getElementById('selFedemLanzTema')?.value || 'TODOS';
    const q = String(document.getElementById('inpFedemLanzBuscar')?.value || '').trim().toLowerCase();
    const lista = state.consultas.filter((c) => {
      if (tema !== 'TODOS' && String(c.codigo_tema || '') !== String(tema)) return false;
      if (q) {
        const hay = `${c.codigo_consulta} ${c.descripcion} ${c.tema_nombre}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!lista.length) {
      tbody.innerHTML = '<tr><td colspan="3" style="padding:16px;text-align:center;color:var(--text-muted,#64748b);font-size:0.82rem;">No se encontraron consultas con ese filtro.</td></tr>';
      return;
    }

    tbody.innerHTML = lista.map((c) => {
      const act = state.consultaActiva && state.consultaActiva.codigo_consulta === c.codigo_consulta;
      return `
        <tr onclick="window.seleccionarConsultaLanzadorFedem && window.seleccionarConsultaLanzadorFedem('${_esc(c.codigo_consulta)}')" style="cursor:pointer;border-bottom:1px solid var(--border-color,#e2e8f0);${act ? 'background:rgba(19,85,150,0.09);' : ''}">
          <td style="padding:7px 8px;">
            <div style="font-size:0.8rem;font-weight:700;color:var(--text-main,#0f172a);">${_esc(c.descripcion)}</div>
            <div class="tabular-nums" style="font-size:0.71rem;color:var(--text-muted,#64748b);">${_esc(c.tema_nombre)} · Cód. ${_esc(c.codigo_consulta)}</div>
          </td>
          <td style="padding:7px 8px;white-space:nowrap;">
            ${c.es_escritura
              ? '<span style="padding:2px 7px;border-radius:999px;background:#fef2f2;color:#991b1b;border:1px solid #fecaca;font-size:0.68rem;font-weight:800;">⚠️ PROCESO</span>'
              : `<span style="padding:2px 7px;border-radius:999px;background:#eff6ff;color:#1e40af;border:1px solid #bfdbfe;font-size:0.68rem;font-weight:700;">${_esc(c.formato_exportacion)}</span>`}
          </td>
          <td style="padding:7px 8px;text-align:right;">
            <button type="button" onclick="event.stopPropagation();window.seleccionarConsultaLanzadorFedem && window.seleccionarConsultaLanzadorFedem('${_esc(c.codigo_consulta)}')" style="min-height:30px;padding:0.2rem 0.6rem;border-radius:7px;border:1px solid ${act ? '#135596' : 'var(--border-color,#cbd5e1)'};background:${act ? '#135596' : 'var(--bg-surface,#ffffff)'};color:${act ? '#ffffff' : 'var(--text-main,#0f172a)'};font-size:0.72rem;font-weight:700;cursor:pointer;">Elegir</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  function seleccionarConsultaLanzadorFedem(codigo) {
    const c = state.consultas.find((x) => String(x.codigo_consulta) === String(codigo));
    if (!c) return;
    state.consultaActiva = c;
    filtrarLanzadorFedem();
    const box = document.getElementById('fedemLanzadorDetalle');
    if (!box) return;

    const vars = Array.isArray(c.variables) ? c.variables : [];
    const tieneFechaDesde = vars.some((v) => String(v.referencia || '').toLowerCase() === '<<fechadesde>>');
    const tieneFechaHasta = vars.some((v) => String(v.referencia || '').toLowerCase() === '<<fechahasta>>');
    const tieneIdOp = vars.some((v) => String(v.referencia || '').toLowerCase() === '<<idoperacion>>');
    const otrasVars = vars.filter((v) => !['<<fechadesde>>', '<<fechahasta>>', '<<idoperacion>>'].includes(String(v.referencia || '').toLowerCase()));

    const hoyIso = new Date().toISOString().slice(0, 10);
    const inpSt = 'width:100%;min-height:36px;padding:0.4rem 0.65rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.82rem;';

    box.innerHTML = `
      <h5 style="margin:0 0 4px;font-size:0.92rem;font-weight:800;color:var(--text-main,#0f172a);">${_esc(c.descripcion)}</h5>
      <div class="tabular-nums" style="font-size:0.75rem;color:var(--text-muted,#475569);margin-bottom:10px;">Código: <strong>${_esc(c.codigo_consulta)}</strong> · Tema: <strong>${_esc(c.tema_nombre)}</strong> · Formato: <strong>${_esc(c.formato_exportacion)}</strong></div>

      ${c.es_escritura ? '<div style="margin-bottom:10px;padding:9px 11px;border-radius:9px;border:1px solid #fecaca;background:#fef2f2;color:#991b1b;font-size:0.78rem;font-weight:700;">⚠️ ATENCIÓN: Esta consulta ejecuta un proceso que MODIFICA DATOS en FEDEM. Requiere confirmación en 2 pasos.</div>' : ''}

      <div style="display:flex;flex-direction:column;gap:10px;">
        ${tieneFechaDesde ? `<div><label for="inpFedemLanzFDesde" style="display:block;font-size:0.74rem;font-weight:700;margin-bottom:3px;">Fecha Desde</label><input type="date" id="inpFedemLanzFDesde" value="${hoyIso}" style="${inpSt}"/></div>` : ''}
        ${tieneFechaHasta ? `<div><label for="inpFedemLanzFHasta" style="display:block;font-size:0.74rem;font-weight:700;margin-bottom:3px;">Fecha Hasta</label><input type="date" id="inpFedemLanzFHasta" value="${hoyIso}" style="${inpSt}"/></div>` : ''}
        ${tieneIdOp ? `<div><label for="inpFedemLanzIdOp" style="display:block;font-size:0.74rem;font-weight:700;margin-bottom:3px;">ID Operación</label><input type="text" id="inpFedemLanzIdOp" class="tabular-nums" placeholder="Ej: 12345" style="${inpSt}"/></div>` : ''}
        ${otrasVars.map((v, idx) => `
          <div>
            <label for="inpFedemLanzVar_${idx}" style="display:block;font-size:0.74rem;font-weight:700;margin-bottom:3px;">${_esc(v.nombre || v.referencia)}</label>
            <input type="text" id="inpFedemLanzVar_${idx}" class="inp-fedem-lanz-var tabular-nums" data-ref="${_esc(v.referencia || '')}" data-nombre="${_esc(v.nombre || v.referencia || '')}" value="${_esc(v.valor_defecto || '')}" placeholder="Ingresar ${_esc(v.nombre || v.referencia)}" style="${inpSt}"/>
          </div>
        `).join('')}
        ${!c.es_escritura ? `
          <div>
            <label for="selFedemLanzFmt" style="display:block;font-size:0.74rem;font-weight:700;margin-bottom:3px;">Formato de Salida</label>
            <select id="selFedemLanzFmt" style="${inpSt}">
              <option value="${_esc(c.formato_exportacion)}" selected>${_esc(c.formato_exportacion)} (por defecto)</option>
              ${c.formato_exportacion !== 'XLS' ? '<option value="XLS">XLS / Excel</option>' : ''}
              ${c.formato_exportacion !== 'CSV' ? '<option value="CSV">CSV</option>' : ''}
              ${c.formato_exportacion !== 'PDF' ? '<option value="PDF">PDF</option>' : ''}
            </select>
          </div>
        ` : ''}
      </div>

      <div id="fedemLanzConfirmBox" style="display:none;margin-top:12px;padding:12px;border-radius:10px;border:2px solid #dc2626;background:#fef2f2;color:#7f1d1d;"></div>

      <div style="margin-top:12px;display:flex;justify-content:flex-end;">
        ${c.es_escritura
          ? '<button type="button" onclick="window.pasoConfirmarLanzadorFedem && window.pasoConfirmarLanzadorFedem()" style="min-height:38px;padding:0.45rem 1rem;border-radius:9px;border:none;background:#b91c1c;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;">⚠️ Solicitar Ejecución de Proceso →</button>'
          : '<button type="button" id="btnFedemEjecutarLanz" onclick="window.ejecutarConsultaLanzadorFedem && window.ejecutarConsultaLanzadorFedem(false)" style="min-height:38px;padding:0.45rem 1rem;border-radius:9px;border:none;background:#135596;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;">📥 Ejecutar y Descargar Reporte</button>'}
      </div>
      <div id="fedemLanzResultado" style="margin-top:12px;"></div>
    `;
  }

  function pasoConfirmarLanzadorFedem() {
    const c = state.consultaActiva;
    const box = document.getElementById('fedemLanzConfirmBox');
    if (!c || !box) return;
    box.style.display = 'block';
    box.innerHTML = `
      <div style="font-weight:800;font-size:0.86rem;">⚠️ Paso 2 de 2 — Confirmar Proceso de Escritura en FEDEM</div>
      <div style="font-size:0.8rem;margin-top:4px;">Vas a ejecutar <strong>${_esc(c.descripcion)}</strong> (Código ${_esc(c.codigo_consulta)}), que modifica registros en FEDEM.</div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
        <button type="button" onclick="document.getElementById('fedemLanzConfirmBox').style.display='none'" style="min-height:34px;padding:0.3rem 0.75rem;border-radius:8px;border:1px solid #dc2626;background:#ffffff;color:#7f1d1d;font-size:0.78rem;font-weight:700;cursor:pointer;">Cancelar</button>
        <button type="button" id="btnFedemEjecutarLanz" onclick="window.ejecutarConsultaLanzadorFedem && window.ejecutarConsultaLanzadorFedem(true)" style="min-height:34px;padding:0.3rem 0.9rem;border-radius:8px;border:none;background:#b91c1c;color:#ffffff;font-size:0.78rem;font-weight:800;cursor:pointer;">⚠️ Confirmar y Ejecutar Proceso</button>
      </div>
    `;
  }

  async function ejecutarConsultaLanzadorFedem(confirmadoEscritura) {
    const c = state.consultaActiva;
    if (!c) return;
    const btn = document.getElementById('btnFedemEjecutarLanz');
    const out = document.getElementById('fedemLanzResultado');
    const fmt = document.getElementById('selFedemLanzFmt')?.value || c.formato_exportacion || 'XLS';
    const fDesde = document.getElementById('inpFedemLanzFDesde')?.value || null;
    const fHasta = document.getElementById('inpFedemLanzFHasta')?.value || null;
    const idOp = document.getElementById('inpFedemLanzIdOp')?.value || null;
    const datosGenericos = Array.from(document.querySelectorAll('.inp-fedem-lanz-var')).map((el) => ({
      nombre: el.getAttribute('data-nombre') || '',
      referenciaVariable: el.getAttribute('data-ref') || '',
      valor: String(el.value || '').trim()
    }));

    if (btn) { btn.disabled = true; btn.textContent = '⏳ Ejecutando en FEDEM...'; }
    try {
      const res = await _apiFedem('/lanzador/ejecutar', {
        method: 'POST',
        body: JSON.stringify({
          codigoConsulta: c.codigo_consulta,
          formatoExportacion: fmt,
          formulario: 'LANZADOR_MUTUAL',
          fechaDesde: fDesde ? new Date(fDesde + 'T00:00:00Z').toISOString() : null,
          fechaHasta: fHasta ? new Date(fHasta + 'T23:59:59Z').toISOString() : null,
          datosGenericos,
          idOperacion: idOp || null,
          esEscritura: Boolean(c.es_escritura),
          confirmado: Boolean(confirmadoEscritura)
        })
      }, 90000);

      const confBox = document.getElementById('fedemLanzConfirmBox');
      if (confBox) confBox.style.display = 'none';

      if (res.tipo_resultado === 'url_externa' && res.url_publica) {
        if (out) {
          out.innerHTML = `<div style="padding:10px 12px;border-radius:9px;border:1px solid #a7f3d0;background:#ecfdf5;color:#065f46;font-size:0.82rem;">✅ Reporte generado. <a href="${_esc(res.url_publica)}" target="_blank" rel="noopener noreferrer" style="font-weight:800;color:#065f46;text-decoration:underline;">Abrir / Descargar Archivo</a></div>`;
        }
        window.open(res.url_publica, '_blank', 'noopener,noreferrer');
      } else if (res.tipo_resultado === 'archivo_base64' && res.archivo_base64) {
        const binStr = atob(res.archivo_base64);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
        const blob = new Blob([bytes], { type: res.mime_type || 'application/octet-stream' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = res.filename || `fedem_${c.codigo_consulta}.${fmt.toLowerCase()}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        if (out) {
          out.innerHTML = `<div style="padding:10px 12px;border-radius:9px;border:1px solid #a7f3d0;background:#ecfdf5;color:#065f46;font-size:0.82rem;">✅ Archivo <strong>${_esc(a.download)}</strong> descargado correctamente.</div>`;
        }
      } else {
        if (out) {
          out.innerHTML = `<div style="padding:10px 12px;border-radius:9px;border:1px solid #bfdbfe;background:#eff6ff;color:#1e40af;font-size:0.82rem;">ℹ️ ${_esc(res.mensaje || JSON.stringify(res.resultado || res))}</div>`;
        }
      }
      _toast('✅ Consulta ejecutada en FEDEM.');
    } catch (err) {
      if (out) {
        out.innerHTML = `<div style="padding:10px 12px;border-radius:9px;border:1px solid #fecaca;background:#fef2f2;color:#991b1b;font-size:0.82rem;">❌ ${_esc((err && err.message) || 'Error ejecutando consulta')}</div>`;
      }
      _toast('❌ Error en Lanzador FEDEM: ' + ((err && err.message) || 'Error'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = c.es_escritura ? '⚠️ Confirmar y Ejecutar Proceso' : '📥 Ejecutar y Descargar Reporte'; }
    }
  }

  function irACalculadorFedemConDni(dni) {
    cambiarSubtabFedem('ayudas');
    const inp = document.getElementById('inpFedemAyudaDni');
    if (inp) inp.value = _soloDigitos(dni);
  }

  function irADocumentosFedemConDni(dni) {
    cambiarSubtabFedem('documentos');
    const dClean = _soloDigitos(dni);
    const inp = document.getElementById('inpFedemDocsFiltroDni');
    const inpUp = document.getElementById('inpFedemDocDni');
    if (inp) inp.value = dClean;
    if (inpUp) inpUp.value = dClean;
    listarDocsFedem(dClean);
  }

  function cerrarDetalleDocFedem() {
    _sincronizarEstadoDetalleDoc(null);
    _renderDetalleDoc();
  }

  function mountEvaluacionesFedemPanel(containerOrId) {
    const el = typeof containerOrId === 'string'
      ? document.getElementById(containerOrId)
      : containerOrId;
    if (!el) return;
    if (!el.querySelector('#fedemPanel_asociados')) {
      el.innerHTML = _buildHubMarkup();
    }
    cambiarSubtabFedem(state.subtab);
  }

  global.mountEvaluacionesFedemPanel = mountEvaluacionesFedemPanel;
  global.cambiarSubtabFedem = cambiarSubtabFedem;
  global.calcularAyudaFedemUi = calcularAyudaFedemUi;
  global.sugerirTipoDocFedemDesdeAuditoria = sugerirTipoDocFedemDesdeAuditoria;
  global.compararAuditoriaConFedemUi = compararAuditoriaConFedemUi;
  global.autocompletarRenglonesDesdeAuditoriaUi = autocompletarRenglonesDesdeAuditoriaUi;
  global.importarDesdeAuditoriaIaFedem = importarDesdeAuditoriaIaFedem;
  global._syncFedemDocDni = _syncFedemDocDni;
  global._syncFedemDocTipo = _syncFedemDocTipo;
  global.editarRenglonDocFedem = editarRenglonDocFedem;
  global.aplicarAutocompletadoAuditoriaFedem = aplicarAutocompletadoAuditoriaFedem;
  global.toggleFormNuevoRenglonFedem = toggleFormNuevoRenglonFedem;
  global.agregarRenglonDocFedem = agregarRenglonDocFedem;
  global.agregarConceptoAmmerAFedem = agregarConceptoAmmerAFedem;
  global.pasoConfirmarReprocesarDocFedem = pasoConfirmarReprocesarDocFedem;
  global.confirmarReprocesarDocFedem = confirmarReprocesarDocFedem;
  global.buscarAsociadoFedem = buscarAsociadoFedem;
  global.ejecutarLoteFedem = ejecutarLoteFedem;
  global.exportarLoteCsvFedem = exportarLoteCsvFedem;
  global.cargarCatalogoYDocsFedem = cargarCatalogoYDocsFedem;
  global.listarDocsFedem = listarDocsFedem;
  global.verResultadoDocFedem = verResultadoDocFedem;
  global.cerrarDetalleDocFedem = cerrarDetalleDocFedem;
  global.seleccionarArchivoDocFedem = seleccionarArchivoDocFedem;
  global.toggleRefiDocFedem = toggleRefiDocFedem;
  global.pasoConfirmarAnalizarDocFedem = pasoConfirmarAnalizarDocFedem;
  global.confirmarAnalizarDocFedem = confirmarAnalizarDocFedem;
  global.toggleSelDocFedem = toggleSelDocFedem;
  global.pasoConfirmarProcesarDocsFedem = pasoConfirmarProcesarDocsFedem;
  global.confirmarProcesarDocsFedem = confirmarProcesarDocsFedem;
  global.cargarLineasAyudaFedem = cargarLineasAyudaFedem;
  global.recalcularAyudaFedem = recalcularAyudaFedem;
  global.validarConvenioFedem = validarConvenioFedem;
  global.pasoConfirmarCrearConvenioFedem = pasoConfirmarCrearConvenioFedem;
  global.confirmarCrearConvenioFedem = confirmarCrearConvenioFedem;
  global.cargarCatalogoLanzadorFedem = cargarCatalogoLanzadorFedem;
  global.filtrarLanzadorFedem = filtrarLanzadorFedem;
  global.seleccionarConsultaLanzadorFedem = seleccionarConsultaLanzadorFedem;
  global.pasoConfirmarLanzadorFedem = pasoConfirmarLanzadorFedem;
  global.ejecutarConsultaLanzadorFedem = ejecutarConsultaLanzadorFedem;
  global.irACalculadorFedemConDni = irACalculadorFedemConDni;
  global.irADocumentosFedemConDni = irADocumentosFedemConDni;
})(typeof window !== 'undefined' ? window : globalThis);
