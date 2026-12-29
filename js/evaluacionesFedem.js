// ============================================================================
// MÓDULO FRONTEND: EVALUACIONES FEDEM (Grandi y Asociados — Mutual Modelo 15230)
// Hub integral dentro de Mutual Modelo APP (Admin & Analista):
// 1) Asociados Mutual Modelo (individual + lote)
// 2) Análisis de Recibos IA (historial, detalle renglón, subir/analizar y procesar)
// 3) Calculador Ayuda Económica (líneas en vivo, amortización francesa, validar y crear convenio)
// 4) Refinanciaciones (préstamos vigentes, certificados, composición, PDF y acciones)
// 5) Lanzador de Consultas (LANZADOR_MUTUAL — reportes XLS/CSV/PDF y procesos con 2 pasos)
// ============================================================================
(function (global) {
  'use strict';

  const state = {
    subtab: 'asociados', // asociados | documentos | ayudas | refinanciaciones | lanzador
    saludConexion: null, // { loading, ok, version_detectada, sucursal, codigo_caja, latencia_ms, error }
    // 1. Asociados + Ficha 360° FEDEM
    asociadoActual: null,
    loteResultados: [],
    ficha360: null,
    ficha360Tab: 'datos', // datos | contactos | crm | prestamos | ctacte | documentos
    ficha360Loading: false,
    ficha360Error: '',
    ficha360UltimoAviso: null, // { nivel, titulo, mensaje, alertas }
    altaAsocAbierto: false,
    convenioCuotasMap: {}, // idConvenio -> { loading, abierto, cuotas, error }
    convenioCambioEstado: null, // { idConvenio, codigoEstado, descripcion, esAnalisisLegal, validado, esWarning, alertas, mensaje }
    crmCalificaciones: [],
    crmAccionSel: '',
    contactoPendiente: null, // { accion, label, datos }
    docAsocB64: '',
    docAsocNombre: '',
    docAsocMime: 'application/pdf',
    // 2. Documentos IA
    docsCatalogoCargado: false,
    docsCatalogoError: '',
    docsCatalogoAlertas: [],
    tiposDocumento: [],
    tiposOperacion: [],
    docsLista: [],
    docsTotal: 0,
    docsSeleccionados: new Map(), // id -> obj
    docDetalle: null,
    docRenglonesEdit: [],
    docEditadosIdx: new Set(),
    docAlertas: [],
    docAutoMatchInfo: null,
    docAutoReprocesoInfo: null,
    docAutoReprocesoBackendInfo: null,
    docSanearIafas: true,
    docSaneamientoInfo: null,
    docCodigoOriginal: '',
    docCodigoReproceso: '',
    docPuedeReprocesar: false,
    docIdOrigen: null,
    docDniDetalle: '',
    docDniInput: '',
    docInfoAdicional: '',
    docFiltroDni: '',
    docDualAuditoria: true,
    docTipoSel: '',
    docTipoOpSel: '',
    docProcesarResultado: null,
    docDesdeAuditoriaMsg: '',
    mostrarFormNuevoRenglon: false,
    pendienteImportarAuditoria: false,
    archivoB64: '',
    archivoMime: 'application/pdf',
    archivoNombre: '',
    archivoBytes: 0,
    docMaxBytesIa: null,
    docNotifPrevias: [],
    docNotifLeidas: false,
    prestamosRefinanciables: [],
    // 3. Ayuda Económica
    lineasCargadas: false,
    lineasError: '',
    lineas: [],
    lineaActiva: null,
    ultimoCalculo: null,
    ultimaValidacionAyuda: null,
    ayudaAvisosLeidos: false,
    ayudaGrabando: false,
    ayudaModo: 'neto_a_entregar',
    ayudaMonto: '500000',
    ayudaCuotas: '12',
    ayudaCupo: '0',
    // 4. Refinanciaciones
    refiAccionesCargadas: false,
    refiAccionesError: '',
    refiAccionesPrestamos: [],
    refiAccionesCertificados: [],
    refiDniInput: '',
    refiDniBuscado: '',
    refiLoading: false,
    refiError: '',
    refiPersona: null,
    refiPrestamos: [],
    refiCertificados: [],
    refiCertSelId: null,
    refiComposicion: [],
    refiComposicionLoading: false,
    refiSubVista: 'prestamos', // prestamos | certificados
    refiPrestamosSel: new Set(),
    refiAccionPrestSel: '',
    refiAccionCertSel: '',
    refiConfirmPendiente: null,
    refiEjecutando: false,
    refiResultado: null,
    // 5. Lanzador de Consultas
    lanzadorCargado: false,
    lanzadorError: '',
    temas: [],
    consultas: [],
    consultaActiva: null,
    lanzadorPreview: null,
    lanzadorFavoritos: [],
    lanzadorSoloFavs: false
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

  function _escJs(v) {
    return String(v == null ? '' : v)
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/"/g, '&quot;')
      .replace(/\r?\n/g, ' ');
  }

  function extraerAlertasFedemUi(resOrList) {
    const salida = [];
    const vistos = new Set();
    const pushItem = (raw, defaultNivel = 'warning') => {
      if (raw == null || raw === false || raw === true) return;
      if (Array.isArray(raw)) {
        raw.forEach((it) => pushItem(it, defaultNivel));
        return;
      }
      let nivel = defaultNivel;
      let titulo = '';
      let mensaje = '';
      let bloqueante = false;
      if (typeof raw === 'string') {
        mensaje = raw.trim();
      } else if (typeof raw === 'object') {
        titulo = String(raw.titulo || raw.campo || raw.asunto || raw.tipoNotificacion || '').trim();
        mensaje = String(raw.mensaje || raw.Mensaje || raw.descripcion || raw.Descripcion || raw.texto || raw.valor || raw.observaciones || '').trim();
        if (!mensaje && titulo) {
          mensaje = titulo;
          titulo = '';
        }
        const nivRaw = String(raw.nivel || raw.Nivel || '').toLowerCase().trim();
        if (nivRaw === 'error' || nivRaw === 'warning' || nivRaw === 'info') nivel = nivRaw;
        else if (raw.es_warning || raw.EsWarning || raw.esWarning) nivel = 'warning';
        bloqueante = Boolean(raw.bloqueante);
      }
      if (!mensaje) return;
      const key = `${nivel}|${mensaje.toLowerCase()}`;
      if (vistos.has(key)) return;
      vistos.add(key);
      salida.push({ nivel, titulo, mensaje, bloqueante });
    };

    if (Array.isArray(resOrList)) {
      pushItem(resOrList, 'warning');
      return salida;
    }
    if (!resOrList || typeof resOrList !== 'object') {
      pushItem(resOrList, 'info');
      return salida;
    }
    if (Array.isArray(resOrList.alertas)) pushItem(resOrList.alertas, 'warning');
    if (Array.isArray(resOrList.bloqueos)) pushItem(resOrList.bloqueos, 'warning');
    if (Array.isArray(resOrList.notificaciones)) pushItem(resOrList.notificaciones, 'info');
    if (resOrList.es_warning && resOrList.mensaje) {
      pushItem({ nivel: 'warning', mensaje: resOrList.mensaje, bloqueante: false }, 'warning');
    } else if (resOrList.ok === false && resOrList.mensaje && !salida.length) {
      pushItem({ nivel: 'error', mensaje: resOrList.mensaje, bloqueante: true }, 'error');
    }
    return salida;
  }

  function _renderAlertasFedemHtml(alertas, opts = {}) {
    const lista = extraerAlertasFedemUi(alertas);
    if (!lista.length) return '';
    const idAttr = opts.id ? ` id="${_esc(opts.id)}"` : '';
    const tieneBloqueante = lista.some((a) => a.bloqueante || a.nivel === 'error');
    const tieneWarn = lista.some((a) => a.nivel === 'warning');
    const borderCol = tieneBloqueante ? '#fca5a5' : (tieneWarn ? '#fcd34d' : '#93c5fd');
    const bgCol = tieneBloqueante ? '#fef2f2' : (tieneWarn ? '#fffbeb' : '#eff6ff');
    const txtCol = tieneBloqueante ? '#991b1b' : (tieneWarn ? '#92400e' : '#1e3a8a');
    const titulo = opts.titulo || (
      tieneBloqueante
        ? '⛔ Alertas / Validaciones de FEDEM'
        : '🔔 Avisos y Notificaciones de FEDEM (no frenan la gestión)'
    );
    const subtitulo = opts.subtitulo || (
      tieneBloqueante
        ? ''
        : 'Estos carteles son normales en FEDEM: la gestión continúa y podés seguir operando o reprocesar.'
    );
    const dismissBtn = opts.onDismiss
      ? `<button type="button" onclick="${opts.onDismiss}" style="min-height:26px;padding:0.1rem 0.5rem;border-radius:6px;border:1px solid ${borderCol};background:#ffffff;color:${txtCol};font-size:0.71rem;font-weight:700;cursor:pointer;">×</button>`
      : '';
    return `
      <div${idAttr} style="margin-bottom:10px;padding:10px 13px;border-radius:10px;border:1px solid ${borderCol};background:${bgCol};color:${txtCol};font-size:0.79rem;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <div style="font-weight:800;font-size:0.8rem;">${_esc(titulo)} (${lista.length})</div>
          ${dismissBtn}
        </div>
        ${subtitulo ? `<div style="font-size:0.72rem;opacity:0.9;margin-top:2px;">${_esc(subtitulo)}</div>` : ''}
        <ul style="margin:6px 0 0;padding-left:18px;display:flex;flex-direction:column;gap:3px;">
          ${lista.map((a) => {
            const ic = a.nivel === 'error' ? '⛔' : (a.nivel === 'warning' ? '⚠️' : 'ℹ️');
            return `<li>${ic} ${a.titulo ? `<strong>${_esc(a.titulo)}:</strong> ` : ''}${_esc(a.mensaje)}</li>`;
          }).join('')}
        </ul>
      </div>
    `;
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
    } else if (lastDot !== -1 && /^-?\d{1,3}(?:\.\d{3})+$/.test(cleaned)) {
      // Formato pesos argentinos sin decimales (ej: "$133.544", "$20.388", "$1.250.000")
      norm = cleaned.replace(/\./g, '');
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

  function esTipoDocIdentidadFedemUi(tipoDoc) {
    if (!tipoDoc) return false;
    const txt = _normTxt(`${tipoDoc.descripcion || ''} ${tipoDoc.nombre || ''} ${tipoDoc.codigo || ''}`);
    if (!txt) return false;
    if (/RECIBO|SUELDO|HABER|JUBIL|PENSION|PASIV|CAJA|MUNICIP|DOCENT|CGE|IAFAS|LIQUIDAC/.test(txt)) {
      return false;
    }
    return /\bDNI\b|DOCUMENTO\s+DE\s+IDENTIDAD|DOCUMENTO\s+NACIONAL|ALTA\s+(DE\s+)?AFILIAD|ALTA\s+(DE\s+)?ASOCIAD|IDENTIDAD|FRENTE\s*Y\s*DORSO|CEDULA|PASAPORTE/.test(txt);
  }

  function filtrarTiposReciboFedemUi(tiposDoc) {
    const lista = Array.isArray(tiposDoc) ? tiposDoc : [];
    if (!lista.length) return [];
    const recibos = lista.filter((t) => !esTipoDocIdentidadFedemUi(t));
    return recibos.length ? recibos : lista;
  }

  function esResultadoProcesadorDniFedemUi(renglones, cabecera) {
    const rows = Array.isArray(renglones) ? renglones : [];
    if (!rows.length) return false;
    const cab = cabecera || {};
    const tieneCabeceraRecibo = cab.total_haberes != null || cab.total_descuentos != null || cab.liquido != null;
    if (tieneCabeceraRecibo) return false;
    let tieneCampoDni = false;
    let tieneSeccionRecibo = false;
    for (const r of rows) {
      const sec = _normTxt((r && r.dato3) || '');
      const cmp = _normTxt((r && r.campo) || '');
      const val = _normTxt((r && r.renglon) || '');
      if (sec.includes('HABER') || sec.includes('DESCUENTO') || sec.includes('CABECERA') || sec.includes('LIQUIDO') || sec.includes('DISPONIBLE')) {
        tieneSeccionRecibo = true;
      }
      if (
        sec === 'DOCUMENTO'
        || cmp === 'NUMERO_DOCUMENTO'
        || cmp === 'FECHA_NACIMIENTO'
        || cmp.includes('FECHA NACIMIENTO')
        || val.includes('FECHA_NACIMIENTO')
        || val.includes('FECHA DE NACIMIENTO')
      ) {
        tieneCampoDni = true;
      }
    }
    return tieneCampoDni && !tieneSeccionRecibo;
  }

  function sugerirTipoDocFedemDesdeAuditoria(tiposDoc, auditSnap) {
    const lista = filtrarTiposReciboFedemUi(tiposDoc);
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

  function _fmtMontoArFedemUi(val) {
    const n = Number(val || 0);
    if (!Number.isFinite(n)) return '0,00';
    const neg = n < 0;
    const parts = Math.abs(n).toFixed(2).split('.');
    const ent = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${neg ? '-' : ''}${ent},${parts[1]}`;
  }

  function autocompletarRenglonesDesdeAuditoriaUi(renglonesFedem, conceptosAuditoria, auditSnap) {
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

    // 1) Omitir ítems editables en 0 / 0,00 para no alterar TOTALES ni LIQUIDO A PAGAR
    for (let i = base.length - 1; i >= 0; i--) {
      const r = base[i];
      const dato3 = String(r.dato3 || '').trim().toLowerCase();
      const perm = String(r.permite_editar || '0') === '1' || r.permite_editar === true;
      if (!perm || (dato3 !== 'haber_item' && dato3 !== 'descuento_item')) continue;
      const rawVal = String(r.renglon == null ? '' : r.renglon).trim();
      if (/^-?0([.,]0{1,2})?$/.test(rawVal)) {
        base.splice(i, 1);
        coincidencias.push({
          indice: i,
          tipo: dato3,
          monto: 0,
          codigo: String(r.codigo || '').trim(),
          campo: `${String(r.campo || '').trim()} (0,00 omitida)`
        });
      }
    }

    // Calcular sumas exactas desde los propios ítems de FEDEM (para reparar totales de cabecera en 0)
    let sumaHab = 0;
    let nHab = 0;
    let sumaDesc = 0;
    let nDesc = 0;
    for (const r of base) {
      const dato3 = String(r.dato3 || '').trim().toLowerCase();
      const m = _parseMontoFedem(r.renglon);
      if (m == null) continue;
      if (dato3 === 'haber_item') { sumaHab += m; nHab += 1; }
      else if (dato3 === 'descuento_item') { sumaDesc += m; nDesc += 1; }
    }
    const brutoRef = (nHab > 0 && sumaHab > 0) ? _round2(sumaHab) : (auditSnap && Number(auditSnap.bruto) > 0 ? Number(auditSnap.bruto) : 0);
    const descRef = (nDesc > 0 && Math.abs(sumaDesc) > 0) ? _round2(sumaDesc) : (auditSnap && Number(auditSnap.descuentos) > 0 ? -Math.abs(Number(auditSnap.descuentos)) : 0);

    for (let i = 0; i < base.length; i++) {
      const r = base[i];
      const dato3 = String(r.dato3 || '').trim().toLowerCase();
      const perm = String(r.permite_editar || '0') === '1' || r.permite_editar === true;
      const marca = String(r.marca || '0') === '1' || r.marca === true;
      const cod = String(r.codigo || '').trim();
      const cmp = String(r.campo || '').trim().toUpperCase();
      const esPendiente = perm && (marca || !cod || cmp === '(MODIFIQUE)');
      if (!esPendiente) continue;

      // Caso especial: totales de cabecera en 0 o vacíos (ej. total_haberes = 0 en IAFAS)
      if (dato3 === 'cabecera') {
        const mCab = _parseMontoFedem(r.renglon);
        const estaCero = mCab == null || Math.abs(mCab) < 0.01;
        if (estaCero && (cmp === 'TOTAL_HABERES' || cmp === 'TOTAL_HABER' || cmp === 'BRUTO') && brutoRef > 0) {
          r.renglon = _fmtMontoArFedemUi(brutoRef);
          r.marca = 0;
          if (!indicesAutocompletados.includes(i)) indicesAutocompletados.push(i);
          coincidencias.push({ indice: i, tipo: 'cabecera', monto: brutoRef, codigo: '', campo: r.campo || 'total_haberes' });
          continue;
        }
        if (estaCero && (cmp === 'TOTAL_DESCUENTOS' || cmp === 'TOTAL_DESCUENTO') && Math.abs(descRef) > 0) {
          r.renglon = _fmtMontoArFedemUi(descRef);
          r.marca = 0;
          if (!indicesAutocompletados.includes(i)) indicesAutocompletados.push(i);
          coincidencias.push({ indice: i, tipo: 'cabecera', monto: descRef, codigo: '', campo: r.campo || 'total_descuentos' });
          continue;
        }
        if (estaCero && (cmp === 'LIQUIDO_A_PAGAR' || cmp === 'LIQUIDO' || cmp === 'NETO') && brutoRef > 0) {
          const liqRef = _round2(brutoRef - Math.abs(descRef));
          if (liqRef > 0) {
            r.renglon = _fmtMontoArFedemUi(liqRef);
            r.marca = 0;
            if (!indicesAutocompletados.includes(i)) indicesAutocompletados.push(i);
            coincidencias.push({ indice: i, tipo: 'cabecera', monto: liqRef, codigo: '', campo: r.campo || 'liquido_a_pagar' });
            continue;
          }
        }
        pendientesSinMatch += 1;
        continue;
      }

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
        if (!indicesAutocompletados.includes(i)) indicesAutocompletados.push(i);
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

  function normalizarSnapshotAuditoriaDesdeApi(rawResp, meta = {}) {
    if (!rawResp || typeof rawResp !== 'object') return null;
    const root = rawResp.auditoria || rawResp.resultado || rawResp.data || rawResp;
    if (!root || typeof root !== 'object') return null;
    const r = root.resumenDecision || root.reciboSueldo || root.liquidacion || root;
    const d = root.detalleCompletoRecibo || root.reciboSueldo || root;
    const rec = root.reciboSueldo || {};
    const am = root.analisisMargen || {};
    const tot = (d && typeof d.totales === 'object' && d.totales) ? d.totales : {};

    const rawConceptos = Array.isArray(d.conceptos)
      ? d.conceptos
      : (Array.isArray(rec.conceptos) ? rec.conceptos : (Array.isArray(root.conceptos) ? root.conceptos : []));

    const conceptos = rawConceptos
      .filter((c) => c && typeof c === 'object')
      .map((c) => {
        const hab = Math.abs(_parseMontoFedem(c.haberes ?? c.haber ?? c.remunerativo ?? c.montoHaber) || 0);
        const desc = Math.abs(_parseMontoFedem(c.descuentos ?? c.descuento ?? c.retencion ?? c.montoDescuento) || 0);
        return {
          codigo: String(c.codigo ?? c.cod ?? '').trim(),
          descripcion: String(c.descripcion ?? c.concepto ?? c.nombre ?? '').trim(),
          haberes: hab,
          descuentos: desc,
          clasificacion: String(c.clasificacion || '').trim()
        };
      })
      .filter((c) => c.haberes > 0 || c.descuentos > 0 || c.codigo || c.descripcion);

    const sumHab = _round2(conceptos.reduce((acc, c) => acc + (c.haberes || 0), 0));
    const sumDesc = _round2(conceptos.reduce((acc, c) => acc + (c.descuentos || 0), 0));
    const bruto = _parseMontoFedem(am.totalHaberes ?? r.sueldoBrutoTotal ?? r.sueldoBruto ?? root.sueldoBrutoTotal ?? tot.totalHaberes ?? rec.sueldoBruto) ?? sumHab;
    const descuentosRaw = _parseMontoFedem(am.totalDescuentos ?? r.totalDescuentos ?? r.totalDescuentosRecibo ?? root.totalDescuentos ?? tot.totalDescuentos ?? rec.totalDescuentosRecibo);
    const descuentos = Math.abs(descuentosRaw != null ? descuentosRaw : sumDesc);
    const liquidoParsed = _parseMontoFedem(am.netoLiquido ?? r.sueldoLiquido ?? r.sueldoNeto ?? root.sueldoLiquido ?? tot.liquidoAPagar ?? rec.sueldoNeto);
    const liquido = liquidoParsed != null ? liquidoParsed : _round2(bruto - descuentos);

    if (bruto <= 0 && liquido <= 0 && !conceptos.length) return null;

    const embMonto = Math.abs(_parseMontoFedem(rec.embargoMonto ?? r.embargoMonto ?? root.embargoMonto) || 0);
    const embDetect = Boolean(r.embargosJudiciales || root.embargosJudiciales || rec.embargoDetectado || embMonto > 0);

    return {
      capturadoEn: new Date().toISOString(),
      dni: _soloDigitos(r.dni || rec.dni || d.dni || root.dni || meta.dni || ''),
      titular: String(r.titular || rec.titular || d.nombre || root.titular || '').trim(),
      organismo: String(r.organismo || r.empleador || rec.organismo || root.organismo || '').trim(),
      regimen: String(am.tipoBeneficiario || r.tipoRecibo || rec.tipoRecibo || r.regimen || '').trim(),
      periodo: String(d.periodo || rec.periodo || r.periodo || root.periodo || '').trim(),
      bruto: _round2(bruto),
      descuentos: _round2(descuentos),
      liquido: _round2(liquido),
      embargoDetectado: embDetect,
      embargoMonto: _round2(embMonto),
      conceptos,
      archivo: meta.dataUrl ? {
        nombre: meta.nombre || 'recibo_sueldo.pdf',
        mimeType: meta.mimeType || 'application/pdf',
        dataUrl: meta.dataUrl
      } : null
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
  // SHELL DEL HUB, DIAGNÓSTICO DE CONEXIÓN Y CAMBIO DE SUB-PESTAÑAS
  // --------------------------------------------------------------------------
  function _renderErrorBannerFedem(mensaje, retryExpr, id) {
    if (!mensaje) return '';
    return `
      <div ${id ? `id="${_esc(id)}"` : ''} role="alert" style="margin-bottom:12px;padding:11px 14px;border-radius:10px;border:1px solid #fecaca;background:#fef2f2;color:#991b1b;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div style="font-size:0.81rem;font-weight:700;line-height:1.4;">⚠️ ${_esc(mensaje)}</div>
        ${retryExpr ? `<button type="button" onclick="${retryExpr}" style="min-height:32px;padding:0.3rem 0.8rem;border-radius:8px;border:1px solid #dc2626;background:#ffffff;color:#991b1b;font-size:0.76rem;font-weight:800;cursor:pointer;white-space:nowrap;">🔄 Reintentar</button>` : ''}
      </div>
    `;
  }

  function _renderSaludBadgeFedem() {
    const box = document.getElementById('fedemSaludConexionBar');
    if (!box) return;
    const s = state.saludConexion;
    if (!s) {
      box.innerHTML = '<span style="font-size:0.74rem;color:var(--text-muted,#64748b);">Diagnóstico solo lectura disponible</span>';
      return;
    }
    if (s.loading) {
      box.innerHTML = '<span style="padding:3px 10px;border-radius:999px;background:#eff6ff;color:#1e40af;border:1px solid #bfdbfe;font-size:0.73rem;font-weight:700;">⏳ Verificando conexión FEDEM...</span>';
      return;
    }
    if (s.ok) {
      const ver = s.version_detectada ? String(s.version_detectada).toUpperCase() : 'ACTIVO';
      const cajaTxt = s.codigo_caja ? ` · Caja #${s.codigo_caja}` : '';
      const msTxt = Number.isFinite(Number(s.latencia_ms)) ? ` · ${s.latencia_ms} ms` : '';
      box.innerHTML = `<span id="fedemSaludBadgeOk" style="padding:3px 10px;border-radius:999px;background:#dcfce7;color:#166534;border:1px solid #86efac;font-size:0.73rem;font-weight:800;">🟢 FEDEM ${_esc(ver)} · Suc. ${_esc(s.sucursal || '15230')}${_esc(cajaTxt)}${_esc(msTxt)}</span>`;
      return;
    }
    box.innerHTML = `<span id="fedemSaludBadgeErr" style="padding:3px 10px;border-radius:999px;background:#fef2f2;color:#991b1b;border:1px solid #fecaca;font-size:0.73rem;font-weight:800;" title="${_esc(s.error || '')}">🔴 Error conexión FEDEM: ${_esc(String(s.error || 'Sin respuesta').slice(0, 95))}</span>`;
  }

  async function probarConexionFedem() {
    state.saludConexion = { loading: true };
    _renderSaludBadgeFedem();
    const btn = document.getElementById('btnFedemProbarConexion');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Probando...'; }
    try {
      const res = await _apiFedem('/salud', { method: 'GET' }, 30000);
      state.saludConexion = Object.assign({ loading: false, ok: Boolean(res && res.ok) }, res || {});
      _renderSaludBadgeFedem();
      if (state.saludConexion.ok) {
        _toast(`✅ Conexión FEDEM OK (${state.saludConexion.version_detectada || 'activo'} · ${state.saludConexion.latencia_ms || 0} ms).`);
      }
    } catch (err) {
      const msg = (err && err.message) || 'Error verificando conexión con FEDEM';
      state.saludConexion = { loading: false, ok: false, error: msg };
      _renderSaludBadgeFedem();
      _toast('❌ ' + msg);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🩺 Probar Conexión FEDEM'; }
    }
  }

  function _buildHubMarkup() {
    const subtabs = [
      { id: 'asociados', label: '👥 Asociados Mutual Modelo' },
      { id: 'documentos', label: '📄 Análisis de Recibos IA' },
      { id: 'ayudas', label: '🧮 Calculador Ayuda Económica' },
      { id: 'refinanciaciones', label: '🔄 Refinanciaciones' },
      { id: 'lanzador', label: '📊 Lanzador de Consultas' }
    ];
    return `
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;">
        <div>
          <h3 style="margin:0;font-size:1.12rem;font-weight:800;color:var(--text-main,#0f172a);">Evaluaciones FEDEM — Mutual Modelo (Sucursal 15230)</h3>
          <p style="margin:4px 0 0;font-size:0.82rem;color:var(--text-muted,#475569);">Integración directa vía API REST con Sistema FEDEM GyA: padrón filtrado a <strong>ASOCIACION MUTUAL MODELO DE ENTRE RIOS</strong>, análisis IA de recibos, calculador/alta de convenios, refinanciaciones y lanzador de reportes.</p>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <div id="fedemSaludConexionBar"></div>
          <button type="button" id="btnFedemProbarConexion" onclick="window.probarConexionFedem && window.probarConexionFedem()" style="min-height:34px;padding:0.35rem 0.85rem;border-radius:9px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.76rem;font-weight:700;cursor:pointer;">🩺 Probar Conexión FEDEM</button>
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
      <div id="fedemPanel_refinanciaciones" style="display:${state.subtab === 'refinanciaciones' ? 'block' : 'none'};"></div>
      <div id="fedemPanel_lanzador" style="display:${state.subtab === 'lanzador' ? 'block' : 'none'};"></div>
    `;
  }

  function cambiarSubtabFedem(tabId) {
    const valid = ['asociados', 'documentos', 'ayudas', 'refinanciaciones', 'lanzador'];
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

    _renderSaludBadgeFedem();
    if (target === 'asociados') _renderSubtabAsociados();
    if (target === 'documentos') {
      _renderSubtabDocumentos();
      if (!state.docsCatalogoCargado) cargarCatalogoYDocsFedem();
    }
    if (target === 'ayudas') {
      _renderSubtabAyudas();
      if (!state.lineasCargadas) cargarLineasAyudaFedem();
    }
    if (target === 'refinanciaciones') {
      _renderSubtabRefinanciaciones();
      if (!state.refiAccionesCargadas) cargarAccionesRefinanciacionFedem();
    }
    if (target === 'lanzador') {
      _renderSubtabLanzador();
      if (!state.lanzadorCargado) cargarCatalogoLanzadorFedem();
    }
  }

  // --------------------------------------------------------------------------
  // SUB-TAB 1: ASOCIADOS MUTUAL MODELO + FICHA 360° FEDEM
  // --------------------------------------------------------------------------
  function _renderSubtabAsociados() {
    const pan = document.getElementById('fedemPanel_asociados');
    if (!pan) return;
    if (!pan.querySelector('#inpFedemBuscarDni')) {
      pan.innerHTML = `
        <div style="background:var(--bg-surface,#ffffff);border:1px solid #DDD8CE;border-radius:12px;padding:16px;margin-bottom:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
            <h4 style="margin:0;font-family:'Lora',Georgia,serif;font-size:0.95rem;font-weight:600;color:#0F2744;">Consulta Individual y Ficha 360° FEDEM (Mutual Modelo)</h4>
            <button type="button" id="btnFedemToggleAltaAsoc" class="v6-btn-normal" onclick="window.toggleAltaAsociadoFedem && window.toggleAltaAsociadoFedem()" style="min-height:36px;padding:0.4rem 0.9rem;border-radius:10px;border:1px solid #DDD8CE;background:#FFFFFF;color:#0F2744;font-size:0.8rem;font-weight:700;cursor:pointer;">+ Alta Nuevo Asociado en FEDEM</button>
          </div>
          <div id="fedemAltaAsocWrap"></div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;">
            <div style="flex:1;min-width:190px;">
              <label for="inpFedemBuscarDni" style="display:block;font-size:0.75rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">DNI del Asociado</label>
              <input type="text" id="inpFedemBuscarDni" class="tabular-nums" inputmode="numeric" placeholder="Ingresá DNI sin puntos" onkeydown="if(event.key==='Enter'){event.preventDefault();window.buscarAsociadoFedem && window.buscarAsociadoFedem();}" style="width:100%;min-height:38px;padding:0.45rem 0.7rem;border-radius:8px;border:1px solid var(--border-color,#DDD8CE);background:var(--bg-surface,#ffffff);color:var(--text-main,#0F2744);font-size:0.86rem;"/>
            </div>
            <label style="display:inline-flex;align-items:center;gap:6px;min-height:38px;font-size:0.8rem;font-weight:600;color:var(--text-main,#0F2744);cursor:pointer;">
              <input type="checkbox" id="chkFedemDetalle" checked/>
              Incluir préstamos y alertas de riesgo
            </label>
            <button type="button" id="btnFedemBuscarAsoc" class="btn-primary" onclick="window.buscarAsociadoFedem && window.buscarAsociadoFedem()" style="min-height:38px;padding:0.5rem 1.05rem;font-size:0.82rem;cursor:pointer;">Consultar FEDEM</button>
          </div>
          <div id="fedemAsociadoResultado" style="margin-top:14px;"></div>
        </div>

        <details id="fedemLoteAccordion" class="ui-accordion" style="background:var(--bg-surface,#ffffff);border:1px solid #DDD8CE;border-radius:12px;padding:12px 16px;">
          <summary style="font-size:0.9rem;font-weight:700;cursor:pointer;color:#0F2744;">Consulta Masiva por Lote de DNIs (Solo Mutual Modelo)</summary>
          <div class="ui-accordion-body" style="margin-top:12px;">
            <label for="txtFedemLoteDnis" style="display:block;font-size:0.75rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">Pegá DNIs (uno por línea, separados por coma o punto y coma)</label>
            <textarea id="txtFedemLoteDnis" rows="4" placeholder="Ingresá un DNI por línea" style="width:100%;padding:0.55rem;border-radius:8px;border:1px solid var(--border-color,#DDD8CE);background:var(--bg-surface,#ffffff);color:var(--text-main,#0F2744);font-family:var(--font-mono,monospace);font-size:0.82rem;"></textarea>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
              <button type="button" id="btnFedemEjecutarLote" class="btn-primary" onclick="window.ejecutarLoteFedem && window.ejecutarLoteFedem()" style="min-height:36px;padding:0.45rem 0.95rem;font-size:0.8rem;cursor:pointer;">Evaluar Lote en FEDEM</button>
              <button type="button" class="v6-btn-normal" onclick="window.exportarLoteCsvFedem && window.exportarLoteCsvFedem()" style="min-height:36px;padding:0.45rem 0.95rem;font-size:0.8rem;cursor:pointer;">Exportar CSV</button>
            </div>
            <div id="fedemLoteTablaWrap" style="margin-top:12px;"></div>
          </div>
        </details>
      `;
    }
    _renderAltaAsociadoPanel();
    _renderAsociadoCard();
    _renderLoteResultados();
  }

  function toggleAltaAsociadoFedem(forzar) {
    state.altaAsocAbierto = typeof forzar === 'boolean' ? forzar : !state.altaAsocAbierto;
    _renderAltaAsociadoPanel();
  }

  function _renderAltaAsociadoPanel() {
    const wrap = document.getElementById('fedemAltaAsocWrap');
    const btn = document.getElementById('btnFedemToggleAltaAsoc');
    if (btn) btn.textContent = state.altaAsocAbierto ? '✕ Cerrar Alta de Asociado' : '➕ Alta Nuevo Asociado en FEDEM';
    if (!wrap) return;
    if (!state.altaAsocAbierto) {
      wrap.innerHTML = '';
      return;
    }
    const inpSt = 'width:100%;min-height:36px;padding:0.38rem 0.6rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.82rem;';
    const lblSt = 'display:block;font-size:0.72rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:3px;';
    wrap.innerHTML = `
      <div id="fedemAltaAsocPanel" style="margin-bottom:14px;padding:14px;border-radius:12px;border:1px solid #059669;background:var(--bg-subtle,#f8fafc);">
        <div style="font-size:0.88rem;font-weight:800;color:var(--text-main,#0f172a);margin-bottom:10px;">Alta de Nuevo Asociado en FEDEM (Sucursal 15230 · Mutual Modelo)</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;">
          <div><label for="inpFedemAltaDni" style="${lblSt}">DNI *</label><input id="inpFedemAltaDni" class="tabular-nums" inputmode="numeric" placeholder="Ej: 35111222" style="${inpSt}"/></div>
          <div><label for="inpFedemAltaCuit" style="${lblSt}">CUIT / CUIL *</label><input id="inpFedemAltaCuit" class="tabular-nums" inputmode="numeric" placeholder="Ej: 20351112224" style="${inpSt}"/></div>
          <div><label for="inpFedemAltaApellido" style="${lblSt}">Apellido *</label><input id="inpFedemAltaApellido" placeholder="APELLIDO" style="${inpSt}"/></div>
          <div><label for="inpFedemAltaNombre" style="${lblSt}">Nombre *</label><input id="inpFedemAltaNombre" placeholder="NOMBRE" style="${inpSt}"/></div>
          <div>
            <label for="selFedemAltaSexo" style="${lblSt}">Sexo</label>
            <select id="selFedemAltaSexo" style="${inpSt}"><option value="M">Masculino (M)</option><option value="F">Femenino (F)</option></select>
          </div>
          <div><label for="inpFedemAltaFechaNac" style="${lblSt}">Fecha Nacimiento</label><input id="inpFedemAltaFechaNac" type="date" style="${inpSt}"/></div>
          <div><label for="inpFedemAltaNroAfil" style="${lblSt}">Nro. Afiliado</label><input id="inpFedemAltaNroAfil" style="${inpSt}"/></div>
          <div><label for="inpFedemAltaLegajo" style="${lblSt}">Nro. Legajo</label><input id="inpFedemAltaLegajo" style="${inpSt}"/></div>
          <div><label for="inpFedemAltaDep" style="${lblSt}">Dependencia</label><input id="inpFedemAltaDep" placeholder="Ministerio / Organismo" style="${inpSt}"/></div>
          <div><label for="inpFedemAltaRep" style="${lblSt}">Repartición Laboral</label><input id="inpFedemAltaRep" placeholder="Escuela / Hospital / Área" style="${inpSt}"/></div>
          <div><label for="inpFedemAltaBanco" style="${lblSt}">Banco</label><input id="inpFedemAltaBanco" placeholder="Ej: BANCO BERSA" style="${inpSt}"/></div>
          <div><label for="inpFedemAltaCbu" style="${lblSt}">CBU / Alias</label><input id="inpFedemAltaCbu" class="tabular-nums" style="${inpSt}"/></div>
          <div><label for="inpFedemAltaCuenta" style="${lblSt}">Nro. Cuenta Bancaria</label><input id="inpFedemAltaCuenta" class="tabular-nums" style="${inpSt}"/></div>
          <div><label for="inpFedemAltaObs" style="${lblSt}">Observaciones</label><input id="inpFedemAltaObs" style="${inpSt}"/></div>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:12px;">
          <button type="button" onclick="window.toggleAltaAsociadoFedem && window.toggleAltaAsociadoFedem(false)" style="min-height:36px;padding:0.4rem 0.85rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;font-weight:700;cursor:pointer;">Cancelar</button>
          <button type="button" onclick="window.pasoConfirmarAltaAsociadoFedem && window.pasoConfirmarAltaAsociadoFedem()" style="min-height:36px;padding:0.4rem 0.95rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.8rem;font-weight:700;cursor:pointer;">Dar de Alta en FEDEM →</button>
        </div>
        <div id="fedemAltaAsocConfirmBox" style="display:none;margin-top:10px;padding:12px;border-radius:10px;border:2px solid #f59e0b;background:#fffbeb;color:#78350f;"></div>
      </div>
    `;
  }

  function _recolectarAltaAsociadoForm() {
    const val = (id) => {
      const el = document.getElementById(id);
      return el ? String(el.value || '').trim() : '';
    };
    return {
      documento: _soloDigitos(val('inpFedemAltaDni')),
      cuit: _soloDigitos(val('inpFedemAltaCuit')),
      apellido: val('inpFedemAltaApellido').toUpperCase(),
      nombre: val('inpFedemAltaNombre').toUpperCase(),
      sexo: val('selFedemAltaSexo') || 'M',
      fechaNacimiento: val('inpFedemAltaFechaNac') ? `${val('inpFedemAltaFechaNac')}T03:00:00Z` : null,
      numeroAfiliado: val('inpFedemAltaNroAfil') || null,
      numeroLegajo: val('inpFedemAltaLegajo') || null,
      dependencia: val('inpFedemAltaDep') || null,
      reparticionLaboral: val('inpFedemAltaRep') || null,
      banco: val('inpFedemAltaBanco') || null,
      cbuAlias: val('inpFedemAltaCbu') || null,
      numeroCuentaBancaria: val('inpFedemAltaCuenta') || null,
      observaciones: val('inpFedemAltaObs') || null
    };
  }

  function pasoConfirmarAltaAsociadoFedem() {
    const d = _recolectarAltaAsociadoForm();
    if (d.documento.length < 6 || !d.cuit || !d.apellido || !d.nombre) {
      _toast('Completá DNI, CUIT, Apellido y Nombre para dar de alta al asociado.');
      return;
    }
    const box = document.getElementById('fedemAltaAsocConfirmBox');
    if (!box) return;
    box.style.display = 'block';
    box.innerHTML = `
      <div style="font-size:0.82rem;font-weight:800;margin-bottom:6px;">Paso 2 de 2 — Confirmar Alta de Asociado en FEDEM (Mutual Modelo 15230)</div>
      <div style="font-size:0.78rem;margin-bottom:8px;">
        Se dará de alta a <strong>${_esc(d.apellido)}, ${_esc(d.nombre)}</strong> · DNI <strong class="tabular-nums">${_esc(d.documento)}</strong> · CUIT <strong class="tabular-nums">${_esc(d.cuit)}</strong>${d.banco ? ` · Banco ${_esc(d.banco)}` : ''}.
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" id="btnFedemConfirmAltaAsoc" onclick="window.confirmarAltaAsociadoFedem && window.confirmarAltaAsociadoFedem()" style="min-height:36px;padding:0.4rem 0.9rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.79rem;font-weight:800;cursor:pointer;">✅ Sí, Crear Asociado en FEDEM</button>
        <button type="button" onclick="const b=document.getElementById('fedemAltaAsocConfirmBox');if(b)b.style.display='none';" style="min-height:36px;padding:0.4rem 0.8rem;border-radius:8px;border:1px solid #d97706;background:#ffffff;color:#78350f;font-size:0.79rem;font-weight:700;cursor:pointer;">Cancelar</button>
      </div>
    `;
  }

  function _registrarAvisoFicha360(res, tituloOk) {
    if (!res || typeof res !== 'object') return;
    const alertas = extraerAlertasFedemUi(res);
    if (res.ok === false) {
      state.ficha360UltimoAviso = {
        titulo: '⛔ FEDEM rechazó la acción',
        alertas: alertas.length ? alertas : [{ nivel: 'error', mensaje: res.mensaje || 'Error informado por FEDEM.', bloqueante: true }]
      };
      return;
    }
    if (res.es_warning || alertas.length) {
      state.ficha360UltimoAviso = {
        titulo: `🔔 ${tituloOk || 'Acción completada'} — Aviso de FEDEM`,
        alertas: alertas.length ? alertas : [{ nivel: 'warning', mensaje: res.mensaje || 'FEDEM informó una advertencia.', bloqueante: false }]
      };
      return;
    }
    state.ficha360UltimoAviso = null;
  }

  function descartarAvisoFicha360Fedem() {
    state.ficha360UltimoAviso = null;
    _renderFicha360Panel();
  }

  async function confirmarAltaAsociadoFedem() {
    const d = _recolectarAltaAsociadoForm();
    const btn = document.getElementById('btnFedemConfirmAltaAsoc');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Creando en FEDEM...'; }
    try {
      const res = await _apiFedem('/asociados/crear', {
        method: 'POST',
        body: JSON.stringify(Object.assign({}, d, { confirmado: true }))
      }, 60000);
      if (res && res.ok === false) {
        _toast('⛔ ' + (res.mensaje || 'FEDEM rechazó el alta del asociado.'));
        return;
      }
      _registrarAvisoFicha360(res, 'Alta de asociado en FEDEM');
      _toast((res && res.es_warning ? '⚠️ ' : '✅ ') + (res.mensaje || 'Asociado creado en FEDEM.'));
      state.altaAsocAbierto = false;
      _renderAltaAsociadoPanel();
      buscarAsociadoFedem(d.documento, true);
    } catch (err) {
      _toast('❌ Error dando de alta en FEDEM: ' + ((err && err.message) || 'Error'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '✅ Sí, Crear Asociado en FEDEM'; }
    }
  }

  function _renderNoEncontradoAsociadoFedemHtml(r) {
    const dniTxt = _soloDigitos((r && (r.dni_consultado || r.documento)) || '');
    const mutualObj = (r && r.mutual_nombre) || 'ASOCIACION MUTUAL MODELO DE ENTRE RIOS';
    const otrasRaw = Array.isArray(r && r.otras_mutuales) ? r.otras_mutuales : [];
    const otrasNombres = Array.isArray(r && r.otras_mutuales_nombres) ? r.otras_mutuales_nombres : [];
    const otras = otrasRaw.length
      ? otrasRaw
      : otrasNombres.map((nom) => ({ nombre: nom, activo: null, codigo: null }));
    const esDeOtra = Boolean((r && r.es_asociado_otras_mutuales) || otras.length > 0);
    const refNom = String((r && r.apellido_nombre_referencia) || '').trim();

    return `
      <div id="fedemNoEncontradoCard" style="display:flex;flex-direction:column;gap:8px;">
        <div style="padding:11px 14px;border-radius:10px;border:1px solid #fde68a;background:#fffbeb;color:#92400e;font-size:0.84rem;font-weight:700;">
          ℹ️ No aparece como asociado de <strong>${_esc(mutualObj)}</strong>${dniTxt ? ` <span class="tabular-nums">(DNI ${_esc(dniTxt)})</span>` : ''}.
        </div>
        ${esDeOtra ? `
          <div id="fedemOtrasMutualesBox" style="padding:11px 14px;border-radius:10px;border:1px solid #bfdbfe;background:#eff6ff;color:#1e3a8a;font-size:0.83rem;">
            <div style="font-weight:800;margin-bottom:6px;">
              🏛️ Es asociado de otra(s) mutual(es) en FEDEM${refNom ? ` — <span style="color:#0f172a;">${_esc(refNom)}</span>` : ''}:
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${otras.map((m) => {
                const nom = String((m && m.nombre) || '').trim();
                const estTag = m && m.activo === true
                  ? ' <span style="margin-left:4px;padding:1px 6px;border-radius:999px;background:#dcfce7;color:#166534;font-size:0.68rem;font-weight:800;">ACTIVO</span>'
                  : (m && m.activo === false
                    ? ' <span style="margin-left:4px;padding:1px 6px;border-radius:999px;background:#fee2e2;color:#991b1b;font-size:0.68rem;font-weight:800;">INACTIVO</span>'
                    : '');
                return `<span style="display:inline-flex;align-items:center;padding:4px 10px;border-radius:999px;background:#ffffff;border:1px solid #93c5fd;color:#1e40af;font-size:0.78rem;font-weight:700;">${_esc(nom)}${estTag}</span>`;
              }).join('')}
            </div>
          </div>
        ` : `
          <div id="fedemOtrasMutualesBox" style="padding:9px 14px;border-radius:10px;border:1px solid var(--border-color,#e2e8f0);background:var(--bg-subtle,#f8fafc);color:var(--text-muted,#475569);font-size:0.8rem;">
            Tampoco figura como asociado en otras mutuales dentro de FEDEM.
          </div>
        `}
      </div>
    `;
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
      box.innerHTML = _renderNoEncontradoAsociadoFedemHtml(r);
      return;
    }

    const alertasAsociado = extraerAlertasFedemUi({
      alertas: [].concat(
        Array.isArray(r.alertas) ? r.alertas : [],
        state.ficha360 && Array.isArray(state.ficha360.alertas) ? state.ficha360.alertas : []
      ),
      bloqueos: Array.isArray(r.bloqueos) ? r.bloqueos : [],
      notificaciones: [].concat(
        Array.isArray(r.notificaciones) ? r.notificaciones : [],
        state.ficha360 && Array.isArray(state.ficha360.notificaciones) ? state.ficha360.notificaciones : []
      )
    });

    const badgesRiesgo = [
      r.es_incobrable === true ? '<span style="padding:2px 9px;border-radius:999px;background:#fef2f2;color:#991b1b;border:1px solid #fecaca;font-size:0.72rem;font-weight:700;">Incobrable</span>' : '',
      r.en_analisis_legal === true ? '<span style="padding:2px 9px;border-radius:999px;background:#fef2f2;color:#991b1b;border:1px solid #fecaca;font-size:0.72rem;font-weight:700;">En Análisis Legal</span>' : '',
      (r.bloqueos && r.bloqueos.length) ? `<span style="padding:2px 9px;border-radius:999px;background:#fffbeb;color:#92400e;border:1px solid #fde68a;font-size:0.72rem;font-weight:700;">⚠️ ${r.bloqueos.length} Bloqueo(s)</span>` : '',
      (alertasAsociado.length && !(r.bloqueos && r.bloqueos.length)) ? `<span style="padding:2px 9px;border-radius:999px;background:#eff6ff;color:#1e40af;border:1px solid #bfdbfe;font-size:0.72rem;font-weight:700;">${alertasAsociado.length} Notificación(es)</span>` : '',
      (r.es_incobrable === false && r.en_analisis_legal === false && (!r.bloqueos || !r.bloqueos.length))
        ? '<span style="padding:2px 9px;border-radius:999px;background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;font-size:0.72rem;font-weight:700;">✅ Sin alertas legales ni bloqueos</span>'
        : ''
    ].filter(Boolean).join(' ');

    const cc = state.ficha360 && state.ficha360.cuenta_corriente ? state.ficha360.cuenta_corriente : null;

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
            ${r.codigo_cliente ? `<button type="button" id="btnFedemSincronizarLocal" onclick="window.sincronizarFichaLocalDesdeFedem && window.sincronizarFichaLocalDesdeFedem('${_escJs(r.codigo_cliente)}')" style="min-height:36px;padding:0.4rem 0.85rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.78rem;font-weight:700;cursor:pointer;">Sincronizar a Ficha Local AMMER</button>` : ''}
            ${r.codigo_cliente ? `<button type="button" onclick="window.cargarFicha360Fedem && window.cargarFicha360Fedem('${_escJs(r.codigo_cliente)}')" style="min-height:36px;padding:0.4rem 0.85rem;border-radius:8px;border:1px solid #135596;background:var(--bg-surface,#ffffff);color:#135596;font-size:0.78rem;font-weight:700;cursor:pointer;">Recargar Ficha 360°</button>` : ''}
            <button type="button" onclick="window.irACalculadorFedemConDni && window.irACalculadorFedemConDni('${_escJs(r.documento)}')" style="min-height:36px;padding:0.4rem 0.85rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.78rem;font-weight:700;cursor:pointer;">Simular / Crear Ayuda</button>
            <button type="button" onclick="window.irADocumentosFedemConDni && window.irADocumentosFedemConDni('${_escJs(r.documento)}')" style="min-height:36px;padding:0.4rem 0.85rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.78rem;font-weight:700;cursor:pointer;">Ver Recibos IA</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:12px;">
          <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#e2e8f0);border-radius:10px;padding:10px;">
            <div style="font-size:0.7rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Préstamos Activos</div>
            <div class="tabular-nums" style="font-size:1.12rem;font-weight:800;color:var(--text-main,#0f172a);">${_esc(r.cantidad_prestamos_activos || 0)}</div>
          </div>
          <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#e2e8f0);border-radius:10px;padding:10px;">
            <div style="font-size:0.7rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Monto Activos</div>
            <div class="tabular-nums" style="font-size:1.08rem;font-weight:800;color:#135596;">${_esc(_fmtPesos(r.monto_prestamos_activos))}</div>
          </div>
          <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#e2e8f0);border-radius:10px;padding:10px;">
            <div style="font-size:0.7rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Neto Activos</div>
            <div class="tabular-nums" style="font-size:1.08rem;font-weight:800;color:#059669;">${_esc(_fmtPesos(r.monto_neto_prestamos_activos))}</div>
          </div>
          ${cc ? `
            <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#e2e8f0);border-radius:10px;padding:10px;">
              <div style="font-size:0.7rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Mora / Atraso</div>
              <div class="tabular-nums" style="font-size:1.02rem;font-weight:800;color:${Number(cc.monto_atraso) > 0 ? '#dc2626' : '#059669'};">${Number(cc.dias_atraso || 0)} d · ${_esc(_fmtPesos(cc.monto_atraso))}</div>
            </div>
          ` : ''}
        </div>

        ${alertasAsociado.length ? `<div style="margin-top:12px;">${_renderAlertasFedemHtml(alertasAsociado, { id: 'fedemAsociadoAlertasBox', titulo: '🔔 Avisos, Bloqueos y Notificaciones del Asociado en FEDEM' })}</div>` : ''}

        <div id="fedemFicha360Container" style="margin-top:14px;"></div>
      </div>
    `;
    _renderFicha360Panel();
  }

  async function cargarFicha360Fedem(codigoCliente) {
    const cod = String(codigoCliente || (state.asociadoActual && state.asociadoActual.codigo_cliente) || '').trim();
    if (!cod) return;
    state.ficha360Loading = true;
    state.ficha360Error = '';
    _renderFicha360Panel();
    try {
      const data = await _apiFedem(`/asociados/${encodeURIComponent(cod)}/ficha-360`, {}, 60000);
      state.ficha360 = data;
      state.convenioCambioEstado = null;
      state.contactoPendiente = null;
      _renderAsociadoCard();
    } catch (err) {
      state.ficha360Error = (err && err.message) || 'No se pudo cargar la Ficha 360° en FEDEM.';
      _renderFicha360Panel();
    } finally {
      state.ficha360Loading = false;
      _renderFicha360Panel();
    }
  }

  function cambiarTabFicha360Fedem(tabId) {
    const valid = ['datos', 'contactos', 'crm', 'prestamos', 'ctacte', 'documentos'];
    state.ficha360Tab = valid.includes(tabId) ? tabId : 'datos';
    _renderFicha360Panel();
  }

  async function sincronizarFichaLocalDesdeFedem(codigoCliente) {
    const cod = String(codigoCliente || (state.asociadoActual && state.asociadoActual.codigo_cliente) || '').trim();
    if (!cod) return;
    const btn = document.getElementById('btnFedemSincronizarLocal');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Sincronizando...'; }
    try {
      const res = await _apiFedem(`/asociados/${encodeURIComponent(cod)}/sincronizar-local`, {
        method: 'POST',
        body: JSON.stringify({})
      }, 60000);
      _toast('✅ ' + (res.mensaje || 'Datos sincronizados a la Ficha Local AMMER.'));
    } catch (err) {
      _toast('❌ Error sincronizando a Ficha Local: ' + ((err && err.message) || 'Error'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🔄 Sincronizar a Ficha Local AMMER'; }
    }
  }

  function _renderFicha360Panel() {
    const wrap = document.getElementById('fedemFicha360Container');
    if (!wrap) return;
    if (state.ficha360Loading && !state.ficha360) {
      wrap.innerHTML = `<div style="padding:14px;border-radius:10px;background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);font-size:0.82rem;color:var(--text-muted,#475569);">Cargando Ficha 360° completa desde FEDEM (Datos laborales, CBU, Contactos, CRM, Préstamos, Cuenta Corriente y Documentos)...</div>`;
      return;
    }
    if (state.ficha360Error && !state.ficha360) {
      wrap.innerHTML = `<div style="padding:12px 14px;border-radius:10px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:0.82rem;">❌ ${_esc(state.ficha360Error)}</div>`;
      return;
    }
    const f = state.ficha360;
    if (!f || !f.datos_principales) return;

    const cCont = ((f.contactos && f.contactos.telefonos_mails) || []).length + ((f.contactos && f.contactos.domicilios) || []).length;
    const cCrm = (f.crm || []).length;
    const cPrest = (f.prestamos || []).length;
    const cDocs = (f.documentos || []).length;
    const innerTabs = [
      { id: 'datos', label: '🧾 Datos, Laboral y CBU' },
      { id: 'contactos', label: `📞 Contactos y Domicilios (${cCont})` },
      { id: 'crm', label: `💬 CRM Detalle (${cCrm})` },
      { id: 'prestamos', label: `💰 Préstamos y Cuotas (${cPrest})` },
      { id: 'ctacte', label: '📒 Cta. Cte. y Comprobantes' },
      { id: 'documentos', label: `📎 Documentos (${cDocs})` }
    ];

    let bodyHtml = '';
    if (state.ficha360Tab === 'datos') bodyHtml = _renderF360TabDatos(f);
    else if (state.ficha360Tab === 'contactos') bodyHtml = _renderF360TabContactos(f);
    else if (state.ficha360Tab === 'crm') bodyHtml = _renderF360TabCrm(f);
    else if (state.ficha360Tab === 'prestamos') bodyHtml = _renderF360TabPrestamos(f);
    else if (state.ficha360Tab === 'ctacte') bodyHtml = _renderF360TabCtaCte(f);
    else if (state.ficha360Tab === 'documentos') bodyHtml = _renderF360TabDocumentos(f);

    const ultimoAvisoHtml = state.ficha360UltimoAviso
      ? _renderAlertasFedemHtml(state.ficha360UltimoAviso.alertas, {
          id: 'fedemFicha360UltimoAvisoBox',
          titulo: state.ficha360UltimoAviso.titulo,
          onDismiss: 'window.descartarAvisoFicha360Fedem && window.descartarAvisoFicha360Fedem()'
        })
      : '';

    const alertasFichaHtml = Array.isArray(f.alertas) && f.alertas.length
      ? _renderAlertasFedemHtml(f.alertas, {
          id: 'fedemFicha360NotificacionesBox',
          titulo: '🔔 Notificaciones y Avisos de la Ficha FEDEM'
        })
      : '';

    const valCred = f.validacion_solicitud_credito && typeof f.validacion_solicitud_credito === 'object'
      ? f.validacion_solicitud_credito
      : null;
    const mutAct = Array.isArray(f.mutuales_activas) ? f.mutuales_activas : [];
    const certsRefi = Array.isArray(f.certificados_refinanciacion) ? f.certificados_refinanciacion : [];
    const badgesV560 = [];
    if (valCred) {
      badgesV560.push(valCred.puede_solicitar
        ? '<span id="badgeFedemValCredOk" style="padding:2px 8px;border-radius:999px;background:#dcfce7;color:#166534;font-size:0.7rem;font-weight:800;">✅ Habilitado p/ Crédito FEDEM</span>'
        : `<span id="badgeFedemValCredNo" style="padding:2px 8px;border-radius:999px;background:#fef3c7;color:#92400e;border:1px solid #fcd34d;font-size:0.7rem;font-weight:800;" title="${_esc(valCred.mensaje || '')}">Restricción Crédito FEDEM</span>`);
    }
    if (mutAct.length) {
      const esTope = mutAct.length >= 2;
      badgesV560.push(`<span id="badgeFedemMutualesActivas" style="padding:2px 8px;border-radius:999px;background:${esTope ? '#fef3c7' : '#eff6ff'};color:${esTope ? '#92400e' : '#1e40af'};border:1px solid ${esTope ? '#fcd34d' : '#bfdbfe'};font-size:0.7rem;font-weight:800;">${mutAct.length} mutual${mutAct.length === 1 ? '' : 'es'} activa${mutAct.length === 1 ? '' : 's'}</span>`);
    }
    if (certsRefi.length) {
      const dniRefi = (f.datos_principales && f.datos_principales.documento) || (state.asociadoActual && state.asociadoActual.documento) || '';
      badgesV560.push(`<button type="button" id="badgeFedemCertsRefi" onclick="window.irARefinanciacionesFedemConDni && window.irARefinanciacionesFedemConDni('${_escJs(dniRefi)}')" style="padding:2px 9px;border-radius:999px;background:#f3e8ff;color:#6b21a8;border:1px solid #d8b4fe;font-size:0.7rem;font-weight:800;cursor:pointer;" title="Abrir pestaña Refinanciaciones para este DNI">🔄 ${certsRefi.length} cert. refinanciación →</button>`);
    }

    wrap.innerHTML = `
      <div id="fedemFicha360Card" style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:12px;padding:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span style="font-size:0.88rem;font-weight:800;color:var(--text-main,#0f172a);">Ficha 360° FEDEM — Gestión Integral del Asociado #${_esc(f.codigo_cliente)}</span>
            ${badgesV560.join('')}
          </div>
          ${state.ficha360Loading ? '<span style="font-size:0.74rem;color:#135596;font-weight:700;">Actualizando...</span>' : ''}
        </div>
        ${alertasFichaHtml}
        ${ultimoAvisoHtml}
        <div role="tablist" aria-label="Pestañas Ficha 360 FEDEM" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;padding:5px;border-radius:10px;background:var(--bg-subtle,#f8fafc);border:1px solid var(--border-color,#e2e8f0);">
          ${innerTabs.map((t) => {
            const act = state.ficha360Tab === t.id;
            return `<button type="button" role="tab" id="btnFedemF360Tab_${t.id}" aria-selected="${act ? 'true' : 'false'}" onclick="window.cambiarTabFicha360Fedem && window.cambiarTabFicha360Fedem('${t.id}')" style="min-height:34px;padding:0.35rem 0.75rem;border-radius:8px;border:${act ? 'none' : '1px solid var(--border-color,#cbd5e1)'};background:${act ? '#135596' : 'var(--bg-surface,#ffffff)'};color:${act ? '#ffffff' : 'var(--text-main,#0f172a)'};font-size:0.76rem;font-weight:700;cursor:pointer;">${t.label}</button>`;
          }).join('')}
        </div>
        <div id="fedemFicha360Body">${bodyHtml}</div>
      </div>
    `;
  }

  // --- PESTAÑA 1: DATOS PRINCIPALES, LABORALES Y BANCARIOS ---
  function _renderF360TabDatos(f) {
    const dp = f.datos_principales || {};
    const inpSt = 'width:100%;min-height:36px;padding:0.36rem 0.58rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.81rem;';
    const lblSt = 'display:block;font-size:0.71rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:3px;';
    const fnacIso = dp.fechaNacimiento ? String(dp.fechaNacimiento).slice(0, 10) : '';
    return `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;">
        <div><label for="inpF360Apellido" style="${lblSt}">Apellido</label><input id="inpF360Apellido" value="${_esc(dp.apellido)}" style="${inpSt}"/></div>
        <div><label for="inpF360Nombre" style="${lblSt}">Nombre</label><input id="inpF360Nombre" value="${_esc(dp.nombre)}" style="${inpSt}"/></div>
        <div><label for="inpF360Cuit" style="${lblSt}">CUIT / CUIL</label><input id="inpF360Cuit" class="tabular-nums" value="${_esc(dp.cuit)}" style="${inpSt}"/></div>
        <div>
          <label for="selF360Sexo" style="${lblSt}">Sexo</label>
          <select id="selF360Sexo" style="${inpSt}">
            <option value="M" ${String(dp.sexo).toUpperCase() === 'M' ? 'selected' : ''}>Masculino (M)</option>
            <option value="F" ${String(dp.sexo).toUpperCase() === 'F' ? 'selected' : ''}>Femenino (F)</option>
          </select>
        </div>
        <div><label for="inpF360FechaNac" style="${lblSt}">Fecha Nacimiento</label><input id="inpF360FechaNac" type="date" value="${_esc(fnacIso)}" style="${inpSt}"/></div>
        <div><label for="inpF360NroAfil" style="${lblSt}">Nro. Afiliado</label><input id="inpF360NroAfil" class="tabular-nums" value="${_esc(dp.numeroAfiliado)}" style="${inpSt}"/></div>
        <div><label for="inpF360Legajo" style="${lblSt}">Nro. Legajo</label><input id="inpF360Legajo" class="tabular-nums" value="${_esc(dp.numeroLegajo)}" style="${inpSt}"/></div>
        <div><label for="inpF360Dependencia" style="${lblSt}">Dependencia</label><input id="inpF360Dependencia" value="${_esc(dp.dependencia)}" style="${inpSt}"/></div>
        <div><label for="inpF360Reparticion" style="${lblSt}">Repartición Laboral</label><input id="inpF360Reparticion" value="${_esc(dp.reparticionLaboral)}" style="${inpSt}"/></div>
        <div><label for="inpF360Banco" style="${lblSt}">Banco</label><input id="inpF360Banco" value="${_esc(dp.banco)}" style="${inpSt}"/></div>
        <div><label for="inpF360Cbu" style="${lblSt}">CBU / Alias</label><input id="inpF360Cbu" class="tabular-nums" value="${_esc(dp.cbuAlias)}" style="${inpSt}"/></div>
        <div><label for="inpF360Cuenta" style="${lblSt}">Nro. Cuenta Bancaria</label><input id="inpF360Cuenta" class="tabular-nums" value="${_esc(dp.numeroCuentaBancaria)}" style="${inpSt}"/></div>
        <div><label for="inpF360Conyugue" style="${lblSt}">Cónyuge (Nombre)</label><input id="inpF360Conyugue" value="${_esc(dp.nombreYApellidoConyugue)}" style="${inpSt}"/></div>
        <div><label for="inpF360DniConyugue" style="${lblSt}">DNI Cónyuge</label><input id="inpF360DniConyugue" class="tabular-nums" value="${_esc(dp.numeroDocumentoConyugue)}" style="${inpSt}"/></div>
      </div>
      <div style="margin-top:10px;">
        <label for="txtF360Obs" style="${lblSt}">Observaciones de Ficha FEDEM</label>
        <textarea id="txtF360Obs" rows="2" style="width:100%;padding:0.45rem 0.6rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.81rem;">${_esc(dp.observaciones)}</textarea>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px;padding-top:10px;border-top:1px solid var(--border-color,#e2e8f0);">
        <div style="font-size:0.74rem;color:var(--text-muted,#475569);">
          <label style="display:inline-flex;align-items:center;gap:6px;font-weight:700;color:var(--text-main,#0f172a);margin-right:12px;cursor:pointer;">
            <input type="checkbox" id="chkF360Activo" ${dp.activo ? 'checked' : ''}/> Asociado Activo
          </label>
          ${dp.condicionIva ? `IVA: <strong>${_esc(dp.condicionIva)}</strong> · ` : ''}
          ${dp.fechaAlta ? `Alta: <strong>${_esc(_fmtFechaCorta(dp.fechaAlta))}</strong>` : ''}
          ${dp.usuarioAlta ? ` · Usuario: <strong>${_esc(dp.usuarioAlta)}</strong>` : ''}
        </div>
        <button type="button" onclick="window.pasoConfirmarModificarAsociadoFedem && window.pasoConfirmarModificarAsociadoFedem()" style="min-height:36px;padding:0.42rem 0.95rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.8rem;font-weight:700;cursor:pointer;">Guardar Cambios en FEDEM →</button>
      </div>
      <div id="fedemModAsocConfirmBox" style="display:none;margin-top:10px;padding:12px;border-radius:10px;border:2px solid #f59e0b;background:#fffbeb;color:#78350f;"></div>
    `;
  }

  function _recolectarModAsociadoForm() {
    const val = (id) => {
      const el = document.getElementById(id);
      return el ? String(el.value || '').trim() : '';
    };
    const chk = document.getElementById('chkF360Activo');
    const fnac = val('inpF360FechaNac');
    return {
      apellido: val('inpF360Apellido').toUpperCase(),
      nombre: val('inpF360Nombre').toUpperCase(),
      cuit: _soloDigitos(val('inpF360Cuit')),
      sexo: val('selF360Sexo') || 'M',
      fechaNacimiento: fnac ? `${fnac}T03:00:00Z` : undefined,
      numeroAfiliado: val('inpF360NroAfil'),
      numeroLegajo: val('inpF360Legajo'),
      dependencia: val('inpF360Dependencia'),
      reparticionLaboral: val('inpF360Reparticion'),
      banco: val('inpF360Banco'),
      cbuAlias: val('inpF360Cbu'),
      numeroCuentaBancaria: val('inpF360Cuenta'),
      nombreYApellidoConyugue: val('inpF360Conyugue'),
      numeroDocumentoConyugue: val('inpF360DniConyugue'),
      observaciones: val('txtF360Obs'),
      activo: chk ? Boolean(chk.checked) : true
    };
  }

  function pasoConfirmarModificarAsociadoFedem() {
    if (!state.ficha360) return;
    const c = _recolectarModAsociadoForm();
    const box = document.getElementById('fedemModAsocConfirmBox');
    if (!box) return;
    box.style.display = 'block';
    box.innerHTML = `
      <div style="font-size:0.82rem;font-weight:800;margin-bottom:6px;">Paso 2 de 2 — Confirmar Modificación en FEDEM</div>
      <div style="font-size:0.78rem;margin-bottom:8px;">
        Se actualizará la ficha FEDEM #<strong>${_esc(state.ficha360.codigo_cliente)}</strong> (${_esc(c.apellido)} ${_esc(c.nombre)} · Banco: ${_esc(c.banco || '—')} · CBU/Alias: ${_esc(c.cbuAlias || '—')} · Legajo: ${_esc(c.numeroLegajo || '—')}).
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" id="btnFedemConfirmModAsoc" onclick="window.confirmarModificarAsociadoFedem && window.confirmarModificarAsociadoFedem()" style="min-height:36px;padding:0.4rem 0.9rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.79rem;font-weight:800;cursor:pointer;">✅ Sí, Grabar Cambios en FEDEM</button>
        <button type="button" onclick="const b=document.getElementById('fedemModAsocConfirmBox');if(b)b.style.display='none';" style="min-height:36px;padding:0.4rem 0.8rem;border-radius:8px;border:1px solid #d97706;background:#ffffff;color:#78350f;font-size:0.79rem;font-weight:700;cursor:pointer;">Cancelar</button>
      </div>
    `;
  }

  async function confirmarModificarAsociadoFedem() {
    if (!state.ficha360) return;
    const cod = state.ficha360.codigo_cliente;
    const cambios = _recolectarModAsociadoForm();
    Object.keys(cambios).forEach((k) => { if (cambios[k] === undefined) delete cambios[k]; });
    const btn = document.getElementById('btnFedemConfirmModAsoc');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Guardando en FEDEM...'; }
    try {
      const res = await _apiFedem(`/asociados/${encodeURIComponent(cod)}/modificar`, {
        method: 'POST',
        body: JSON.stringify({ cambios, confirmado: true })
      }, 60000);
      _registrarAvisoFicha360(res, 'Modificación de asociado en FEDEM');
      if (res && res.ok === false) {
        _toast('⛔ ' + (res.mensaje || 'FEDEM rechazó la modificación.'));
        _renderFicha360Panel();
        return;
      }
      _toast((res && res.es_warning ? '⚠️ ' : '✅ ') + (res.mensaje || 'Cambios guardados en FEDEM.'));
      await cargarFicha360Fedem(cod);
    } catch (err) {
      _toast('❌ Error modificando en FEDEM: ' + ((err && err.message) || 'Error'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '✅ Sí, Grabar Cambios en FEDEM'; }
    }
  }

  // --- PESTAÑA 2: DOMICILIOS, TELÉFONOS Y EMAILS ---
  function _renderF360TabContactos(f) {
    const tels = (f.contactos && f.contactos.telefonos_mails) || [];
    const doms = (f.contactos && f.contactos.domicilios) || [];
    const inpSt = 'width:100%;min-height:36px;padding:0.35rem 0.55rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;';

    const telRows = !tels.length
      ? '<tr><td colspan="4" style="padding:10px;text-align:center;color:var(--text-muted,#64748b);font-size:0.78rem;">Sin teléfonos ni emails registrados.</td></tr>'
      : tels.map((t) => {
          const isObj = t && typeof t === 'object';
          const idTe = isObj ? (t.idTelefonoEmail || t.id || '') : '';
          const val = isObj ? (t.valor || '') : String(t || '');
          const esTel = isObj ? Boolean(t.esTelefono) : !val.includes('@');
          const obs = isObj ? (t.observaciones || '') : '';
          return `
            <tr>
              <td>${esTel ? '📞 Teléfono' : '✉️ Email'}</td>
              <td style="font-weight:700;">${_esc(val)}</td>
              <td>${_esc(obs || '—')}</td>
              <td style="text-align:right;">
                ${idTe ? `<button type="button" onclick="window.pasoConfirmarContactoFedem && window.pasoConfirmarContactoFedem('eliminar_telefono_email', { idTelefonoEmail: '${_escJs(idTe)}', valor: '${_escJs(val)}' })" style="min-height:30px;padding:0.2rem 0.55rem;border-radius:7px;border:1px solid #fecaca;background:#fef2f2;color:#991b1b;font-size:0.73rem;font-weight:700;cursor:pointer;">Quitar</button>` : '—'}
              </td>
            </tr>
          `;
        }).join('');

    const domRows = !doms.length
      ? '<tr><td colspan="2" style="padding:10px;text-align:center;color:var(--text-muted,#64748b);font-size:0.78rem;">Sin domicilios cargados en FEDEM.</td></tr>'
      : doms.map((d) => {
          const desc = (d && (d.descripcion || d.descripcionPrincipal)) || (typeof d === 'string' ? d : '—');
          const loc = (d && d.departamentoProvincia && (d.departamentoProvincia.Nombre || d.departamentoProvincia.nombre)) || '—';
          return `<tr><td style="font-weight:600;">${_esc(desc)}</td><td>${_esc(loc)}</td></tr>`;
        }).join('');

    return `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;">
        <div style="border:1px solid var(--border-color,#e2e8f0);border-radius:10px;padding:12px;background:var(--bg-subtle,#f8fafc);">
          <div style="font-size:0.83rem;font-weight:800;margin-bottom:8px;color:var(--text-main,#0f172a);">Teléfonos y Emails</div>
          <div class="mpmvp-table-wrap">
            <table class="mpmvp-table">
              <thead><tr><th>Tipo</th><th>Dato</th><th>Obs.</th><th style="text-align:right;">Acción</th></tr></thead>
              <tbody>${telRows}</tbody>
            </table>
          </div>
          <div style="display:grid;grid-template-columns:110px 1fr;gap:8px;margin-top:10px;">
            <select id="selF360ContactoTipo" aria-label="Tipo de contacto" style="${inpSt}"><option value="tel">Teléfono</option><option value="mail">Email</option></select>
            <input id="inpF360ContactoValor" aria-label="Teléfono o email" placeholder="Teléfono o correo@dominio.com" style="${inpSt}"/>
          </div>
          <div style="display:flex;gap:8px;margin-top:8px;">
            <input id="inpF360ContactoObs" aria-label="Observación contacto" placeholder="Observación (opcional)" style="${inpSt}"/>
            <button type="button" onclick="window.pasoConfirmarContactoFedem && window.pasoConfirmarContactoFedem('alta_telefono_email')" style="min-height:36px;padding:0.35rem 0.85rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.78rem;font-weight:700;cursor:pointer;white-space:nowrap;">Agregar</button>
          </div>
        </div>

        <div style="border:1px solid var(--border-color,#e2e8f0);border-radius:10px;padding:12px;background:var(--bg-subtle,#f8fafc);">
          <div style="font-size:0.83rem;font-weight:800;margin-bottom:8px;color:var(--text-main,#0f172a);">Domicilios</div>
          <div class="mpmvp-table-wrap">
            <table class="mpmvp-table">
              <thead><tr><th>Dirección</th><th>Localidad / Provincia</th></tr></thead>
              <tbody>${domRows}</tbody>
            </table>
          </div>
          <div style="display:flex;gap:8px;margin-top:10px;">
            <input id="inpF360DomicilioDesc" aria-label="Nuevo domicilio" placeholder="Calle, número, piso/depto, localidad..." style="${inpSt}"/>
            <button type="button" onclick="window.pasoConfirmarContactoFedem && window.pasoConfirmarContactoFedem('alta_domicilio')" style="min-height:36px;padding:0.35rem 0.85rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.78rem;font-weight:700;cursor:pointer;white-space:nowrap;">Agregar</button>
          </div>
        </div>
      </div>
      <div id="fedemContactoConfirmBox" style="display:none;margin-top:12px;padding:12px;border-radius:10px;border:2px solid #f59e0b;background:#fffbeb;color:#78350f;"></div>
    `;
  }

  function pasoConfirmarContactoFedem(accion, extra) {
    if (!state.ficha360) return;
    let datos = {};
    let label = '';
    if (accion === 'alta_telefono_email') {
      const tipo = (document.getElementById('selF360ContactoTipo') || {}).value || 'tel';
      const valor = String((document.getElementById('inpF360ContactoValor') || {}).value || '').trim();
      const obs = String((document.getElementById('inpF360ContactoObs') || {}).value || '').trim();
      if (!valor) { _toast('Ingresá un teléfono o email válido.'); return; }
      const esTel = tipo === 'tel';
      datos = { valor, esTelefono: esTel, observaciones: obs };
      label = `Agregar ${esTel ? 'teléfono' : 'email'} "${valor}" en FEDEM`;
    } else if (accion === 'eliminar_telefono_email') {
      datos = { idTelefonoEmail: extra && extra.idTelefonoEmail };
      label = `Eliminar contacto "${(extra && extra.valor) || datos.idTelefonoEmail}" de FEDEM`;
    } else if (accion === 'alta_domicilio') {
      const desc = String((document.getElementById('inpF360DomicilioDesc') || {}).value || '').trim();
      if (!desc) { _toast('Ingresá la dirección del nuevo domicilio.'); return; }
      datos = { descripcion: desc };
      label = `Agregar domicilio "${desc}" en FEDEM`;
    } else {
      return;
    }
    state.contactoPendiente = { accion, label, datos };
    const box = document.getElementById('fedemContactoConfirmBox');
    if (!box) return;
    box.style.display = 'block';
    box.innerHTML = `
      <div style="font-size:0.82rem;font-weight:800;margin-bottom:6px;">Paso 2 de 2 — Confirmar Acción de Contacto en FEDEM</div>
      <div style="font-size:0.78rem;margin-bottom:8px;">${_esc(label)} para el asociado #<strong>${_esc(state.ficha360.codigo_cliente)}</strong>.</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" id="btnFedemConfirmContacto" onclick="window.confirmarContactoFedem && window.confirmarContactoFedem()" style="min-height:36px;padding:0.4rem 0.9rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.79rem;font-weight:800;cursor:pointer;">✅ Sí, Ejecutar en FEDEM</button>
        <button type="button" onclick="const b=document.getElementById('fedemContactoConfirmBox');if(b)b.style.display='none';" style="min-height:36px;padding:0.4rem 0.8rem;border-radius:8px;border:1px solid #d97706;background:#ffffff;color:#78350f;font-size:0.79rem;font-weight:700;cursor:pointer;">Cancelar</button>
      </div>
    `;
  }

  async function confirmarContactoFedem() {
    if (!state.ficha360 || !state.contactoPendiente) return;
    const cod = state.ficha360.codigo_cliente;
    const codPer = state.ficha360.codigo_persona || cod;
    const p = state.contactoPendiente;
    const btn = document.getElementById('btnFedemConfirmContacto');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Ejecutando...'; }
    try {
      const res = await _apiFedem(`/asociados/${encodeURIComponent(cod)}/contactos`, {
        method: 'POST',
        body: JSON.stringify({ accion: p.accion, codigoPersona: codPer, datos: p.datos, confirmado: true })
      }, 45000);
      _registrarAvisoFicha360(res, 'Actualización de contacto en FEDEM');
      if (res && res.ok === false) {
        _toast('⛔ ' + (res.mensaje || 'FEDEM rechazó la acción de contacto.'));
        _renderFicha360Panel();
        return;
      }
      _toast((res && res.es_warning ? '⚠️ ' : '✅ ') + (res.mensaje || 'Contacto actualizado en FEDEM.'));
      state.contactoPendiente = null;
      await cargarFicha360Fedem(cod);
    } catch (err) {
      _toast('❌ Error actualizando contacto en FEDEM: ' + ((err && err.message) || 'Error'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '✅ Sí, Ejecutar en FEDEM'; }
    }
  }

  // --- PESTAÑA 3: CRM DETALLE (GESTIONES Y NOTAS) ---
  function _renderF360TabCrm(f) {
    const items = Array.isArray(f.crm) ? f.crm : [];
    const acciones = (f.catalogos && Array.isArray(f.catalogos.crm_acciones)) ? f.catalogos.crm_acciones : [];
    const inpSt = 'width:100%;min-height:36px;padding:0.35rem 0.55rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;';
    const lblSt = 'display:block;font-size:0.71rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:3px;';

    const accOpts = ['<option value="">Seleccionar acción CRM...</option>']
      .concat(acciones.map((a) => {
        const cod = a.codigoAccion || a.codigo || '';
        const desc = a.descripcion || a.nombre || cod;
        return `<option value="${_esc(cod)}" ${String(state.crmAccionSel) === String(cod) ? 'selected' : ''}>${_esc(desc)}</option>`;
      })).join('');

    const calOpts = ['<option value="">(Sin calificación / Opcional)</option>']
      .concat((state.crmCalificaciones || []).map((c) => {
        const cod = c.codigoCalificacion || c.codigo || '';
        const desc = c.descripcion || c.nombre || cod;
        return `<option value="${_esc(cod)}">${_esc(desc)}</option>`;
      })).join('');

    const rows = !items.length
      ? '<tr><td colspan="5" style="padding:12px;text-align:center;color:var(--text-muted,#64748b);font-size:0.8rem;">Sin registros CRM cargados en FEDEM.</td></tr>'
      : items.map((m) => `
        <tr>
          <td class="tabular-nums">${_esc(_fmtFecha(m.fecha || m.Fecha))}</td>
          <td>${_esc(m.usuario || m.Usuario || '—')}</td>
          <td style="font-weight:700;">${_esc(m.accion || m.Accion || '—')}</td>
          <td>${_esc(m.calificacion || m.Calificacion || '—')}</td>
          <td>${_esc(m.observaciones || m.Observaciones || '—')}</td>
        </tr>
      `).join('');

    return `
      <div style="border:1px solid var(--border-color,#e2e8f0);border-radius:10px;padding:12px;background:var(--bg-subtle,#f8fafc);margin-bottom:12px;">
        <div style="font-size:0.83rem;font-weight:800;margin-bottom:8px;color:var(--text-main,#0f172a);">Registrar Nueva Gestión / Nota en CRM FEDEM</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;">
          <div>
            <label for="selF360CrmAccion" style="${lblSt}">Acción CRM *</label>
            <select id="selF360CrmAccion" onchange="window.cargarCalificacionesCrmFedem && window.cargarCalificacionesCrmFedem(this.value)" style="${inpSt}">${accOpts}</select>
          </div>
          <div>
            <label for="selF360CrmCalif" style="${lblSt}">Calificación</label>
            <select id="selF360CrmCalif" style="${inpSt}">${calOpts}</select>
          </div>
        </div>
        <div style="margin-top:8px;">
          <label for="txtF360CrmObs" style="${lblSt}">Observaciones de la gestión *</label>
          <textarea id="txtF360CrmObs" rows="2" placeholder="Detalle del contacto, acuerdo o seguimiento..." style="width:100%;padding:0.42rem 0.6rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;"></textarea>
        </div>
        <div style="display:flex;justify-content:flex-end;margin-top:8px;">
          <button type="button" onclick="window.pasoConfirmarCrearCrmFedem && window.pasoConfirmarCrearCrmFedem()" style="min-height:36px;padding:0.4rem 0.9rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.79rem;font-weight:700;cursor:pointer;">Registrar Gestión CRM →</button>
        </div>
        <div id="fedemCrmConfirmBox" style="display:none;margin-top:10px;padding:12px;border-radius:10px;border:2px solid #f59e0b;background:#fffbeb;color:#78350f;"></div>
      </div>

      <div class="mpmvp-table-wrap">
        <table class="mpmvp-table">
          <thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Calificación</th><th>Observaciones</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  async function cargarCalificacionesCrmFedem(codigoAccion) {
    state.crmAccionSel = String(codigoAccion || '').trim();
    state.crmCalificaciones = [];
    const sel = document.getElementById('selF360CrmCalif');
    if (sel) sel.innerHTML = '<option value="">Cargando calificaciones...</option>';
    if (!state.crmAccionSel) {
      if (sel) sel.innerHTML = '<option value="">(Sin calificación / Opcional)</option>';
      return;
    }
    try {
      const res = await _apiFedem(`/crm/calificaciones/${encodeURIComponent(state.crmAccionSel)}`);
      state.crmCalificaciones = Array.isArray(res.calificaciones) ? res.calificaciones : [];
      if (sel) {
        sel.innerHTML = ['<option value="">(Sin calificación / Opcional)</option>']
          .concat(state.crmCalificaciones.map((c) => {
            const cod = c.codigoCalificacion || c.codigo || '';
            const desc = c.descripcion || c.nombre || cod;
            return `<option value="${_esc(cod)}">${_esc(desc)}</option>`;
          })).join('');
      }
    } catch (err) {
      if (sel) sel.innerHTML = '<option value="">(Error cargando calificaciones)</option>';
    }
  }

  function pasoConfirmarCrearCrmFedem() {
    if (!state.ficha360) return;
    const acc = String((document.getElementById('selF360CrmAccion') || {}).value || '').trim();
    const obs = String((document.getElementById('txtF360CrmObs') || {}).value || '').trim();
    if (!acc || !obs) {
      _toast('Seleccioná una Acción CRM y escribí las observaciones.');
      return;
    }
    const box = document.getElementById('fedemCrmConfirmBox');
    if (!box) return;
    box.style.display = 'block';
    box.innerHTML = `
      <div style="font-size:0.82rem;font-weight:800;margin-bottom:6px;">Paso 2 de 2 — Confirmar Registro en CRM FEDEM</div>
      <div style="font-size:0.78rem;margin-bottom:8px;">Se grabará una nueva nota CRM en la ficha #<strong>${_esc(state.ficha360.codigo_cliente)}</strong>: "${_esc(obs.slice(0, 140))}".</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" id="btnFedemConfirmCrm" onclick="window.confirmarCrearCrmFedem && window.confirmarCrearCrmFedem()" style="min-height:36px;padding:0.4rem 0.9rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.79rem;font-weight:800;cursor:pointer;">✅ Sí, Grabar en CRM FEDEM</button>
        <button type="button" onclick="const b=document.getElementById('fedemCrmConfirmBox');if(b)b.style.display='none';" style="min-height:36px;padding:0.4rem 0.8rem;border-radius:8px;border:1px solid #d97706;background:#ffffff;color:#78350f;font-size:0.79rem;font-weight:700;cursor:pointer;">Cancelar</button>
      </div>
    `;
  }

  async function confirmarCrearCrmFedem() {
    if (!state.ficha360) return;
    const cod = state.ficha360.codigo_cliente;
    const acc = String((document.getElementById('selF360CrmAccion') || {}).value || '').trim();
    const cal = String((document.getElementById('selF360CrmCalif') || {}).value || '').trim() || null;
    const obs = String((document.getElementById('txtF360CrmObs') || {}).value || '').trim();
    const btn = document.getElementById('btnFedemConfirmCrm');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Grabando CRM...'; }
    try {
      const res = await _apiFedem(`/asociados/${encodeURIComponent(cod)}/crm`, {
        method: 'POST',
        body: JSON.stringify({ codigoAccion: acc, codigoCalificacion: cal, observaciones: obs, confirmado: true })
      }, 45000);
      _registrarAvisoFicha360(res, 'Gestión CRM en FEDEM');
      if (res && res.ok === false) {
        _toast('⛔ ' + (res.mensaje || 'FEDEM rechazó la gestión CRM.'));
        _renderFicha360Panel();
        return;
      }
      _toast((res && res.es_warning ? '⚠️ ' : '✅ ') + (res.mensaje || 'Gestión CRM registrada en FEDEM.'));
      await cargarFicha360Fedem(cod);
    } catch (err) {
      _toast('❌ Error grabando CRM en FEDEM: ' + ((err && err.message) || 'Error'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '✅ Sí, Grabar en CRM FEDEM'; }
    }
  }

  // --- PESTAÑA 4: PRÉSTAMOS, CUOTAS Y CAMBIO DE ESTADO ---
  function _renderF360TabPrestamos(f) {
    const rawConvs = Array.isArray(f.prestamos) && f.prestamos.length
      ? f.prestamos
      : ((state.asociadoActual && state.asociadoActual.convenios) || []);
    const convs = rawConvs.filter((c) => {
      const m = c && (c.Mutual || c.mutual);
      if (!m) return true;
      const cm = String(m.codigoMutual || '').trim();
      return !cm || cm === '15230';
    });
    const estadosCat = (f.catalogos && Array.isArray(f.catalogos.estados_convenio)) ? f.catalogos.estados_convenio : [];

    const rowsHtml = !convs.length
      ? '<tr><td colspan="8" style="padding:12px;text-align:center;color:var(--text-muted,#64748b);font-size:0.8rem;">Sin préstamos/convenios en Mutual Modelo.</td></tr>'
      : convs.map((c) => {
          const id = c.IdConvenioPago || c.id_convenio_pago || 0;
          const linea = c.LineaConvenio || c.linea_convenio || '—';
          const estDesc = (c.EstadoConvenio && c.EstadoConvenio.Descripcion) || c.estado || '—';
          const cuotas = c.CantCuotas != null ? c.CantCuotas : (c.cant_cuotas != null ? c.cant_cuotas : '—');
          const mCuota = c.MontoCuota != null ? c.MontoCuota : c.monto_cuota;
          const neto = c.NetoEntregado != null ? c.NetoEntregado : c.neto_entregado;
          const saldo = c.Saldo != null ? c.Saldo : (c.saldo != null ? c.saldo : (c.ImporteConvenio || c.importe_convenio));
          const cMap = state.convenioCuotasMap[String(id)];
          let subRow = '';
          if (cMap && cMap.abierto) {
            if (cMap.loading) {
              subRow = `<tr><td colspan="8" style="padding:10px;background:var(--bg-subtle,#f8fafc);font-size:0.78rem;">⏳ Cargando cronograma de cuotas del convenio #${_esc(id)}...</td></tr>`;
            } else if (cMap.error) {
              subRow = `<tr><td colspan="8" style="padding:10px;background:#fef2f2;color:#991b1b;font-size:0.78rem;">❌ ${_esc(cMap.error)}</td></tr>`;
            } else {
              const listaC = Array.isArray(cMap.cuotas) ? cMap.cuotas : [];
              subRow = `
                <tr>
                  <td colspan="8" style="padding:10px;background:var(--bg-subtle,#f8fafc);">
                    <div style="font-size:0.76rem;font-weight:800;margin-bottom:6px;color:var(--text-main,#0f172a);">📅 Cronograma Real de Cuotas — Convenio #${_esc(id)} (${listaC.length} cuotas)</div>
                    <div class="mpmvp-table-wrap">
                      <table class="mpmvp-table">
                        <thead><tr><th>Cuota</th><th>Vencimiento</th><th>Comprobante</th><th style="text-align:center;">Días Atraso</th><th style="text-align:right;">Importe</th><th style="text-align:right;">Saldo</th></tr></thead>
                        <tbody>
                          ${!listaC.length ? '<tr><td colspan="6" style="text-align:center;">Sin cuotas detalladas.</td></tr>' : listaC.map((q) => `
                            <tr>
                              <td class="tabular-nums" style="font-weight:700;">${_esc(q.cuota != null ? q.cuota : (q.numeroCuota || '—'))}</td>
                              <td class="tabular-nums">${_esc(_fmtFechaCorta(q.fechaVencimiento || q.vencimiento))}</td>
                              <td class="tabular-nums">${_esc(q.numeroComprobante || q.idMvto || '—')}</td>
                              <td class="tabular-nums" style="text-align:center;color:${Number(q.diasAtraso || 0) > 0 ? '#dc2626' : '#059669'};font-weight:700;">${_esc(q.diasAtraso || 0)}</td>
                              <td class="tabular-nums" style="text-align:right;">${_esc(_fmtPesos(q.importe))}</td>
                              <td class="tabular-nums" style="text-align:right;font-weight:700;">${_esc(_fmtPesos(q.saldo))}</td>
                            </tr>
                          `).join('')}
                        </tbody>
                      </table>
                    </div>
                  </td>
                </tr>
              `;
            }
          }
          return `
            <tr>
              <td class="tabular-nums" style="font-family:var(--font-mono,monospace);font-weight:700;">#${_esc(id)}</td>
              <td>${_esc(linea)}</td>
              <td><span style="padding:2px 8px;border-radius:999px;background:#eff6ff;color:#1e40af;border:1px solid #bfdbfe;font-weight:700;font-size:0.72rem;">${_esc(estDesc)}</span></td>
              <td class="tabular-nums" style="text-align:center;">${_esc(cuotas)}</td>
              <td class="tabular-nums" style="text-align:right;">${_esc(_fmtPesos(mCuota))}</td>
              <td class="tabular-nums" style="text-align:right;">${_esc(_fmtPesos(neto))}</td>
              <td class="tabular-nums" style="text-align:right;font-weight:700;">${_esc(_fmtPesos(saldo))}</td>
              <td>
                <div style="display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;">
                  <button type="button" onclick="window.toggleCuotasConvenioFedem && window.toggleCuotasConvenioFedem(${Number(id)})" style="min-height:30px;padding:0.2rem 0.55rem;border-radius:7px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.72rem;font-weight:700;cursor:pointer;">${cMap && cMap.abierto ? '▲ Ocultar' : '📅 Ver Cuotas'}</button>
                  <button type="button" onclick="window.abrirCambioEstadoConvenioFedem && window.abrirCambioEstadoConvenioFedem(${Number(id)})" style="min-height:30px;padding:0.2rem 0.55rem;border-radius:7px;border:1px solid #135596;background:var(--bg-surface,#ffffff);color:#135596;font-size:0.72rem;font-weight:700;cursor:pointer;">Estado</button>
                </div>
              </td>
            </tr>
            ${subRow}
          `;
        }).join('');

    const chg = state.convenioCambioEstado;
    const chgHtml = chg ? `
      <div style="margin-top:12px;padding:12px;border-radius:10px;border:1px solid #135596;background:var(--bg-subtle,#f8fafc);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <strong style="font-size:0.83rem;">🔁 Cambiar Estado del Convenio #${_esc(chg.idConvenio)} en FEDEM</strong>
          <button type="button" onclick="window.cerrarCambioEstadoConvenioFedem && window.cerrarCambioEstadoConvenioFedem()" style="min-height:28px;padding:0.15rem 0.5rem;border-radius:6px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);font-size:0.72rem;cursor:pointer;">×</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;">
          <div style="flex:1;min-width:200px;">
            <label for="selF360NuevoEstadoConv" style="display:block;font-size:0.71rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:3px;">Nuevo Estado de Convenio</label>
            <select id="selF360NuevoEstadoConv" style="width:100%;min-height:36px;padding:0.35rem 0.55rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;">
              <option value="">Seleccionar estado...</option>
              ${estadosCat.map((e) => {
                const cod = e.CodigoEstado || e.codigoEstado || '';
                const desc = e.Descripcion || e.descripcion || cod;
                const leg = e.AnalisisLegal || e.analisisLegal ? '1' : '0';
                return `<option value="${_esc(cod)}" data-legal="${leg}" ${String(chg.codigoEstado) === String(cod) ? 'selected' : ''}>${_esc(desc)} (${_esc(cod)})</option>`;
              }).join('')}
            </select>
          </div>
          <button type="button" id="btnF360ValidarEstConv" onclick="window.validarCambioEstadoConvenioFedem && window.validarCambioEstadoConvenioFedem()" style="min-height:36px;padding:0.4rem 0.85rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.78rem;font-weight:700;cursor:pointer;">1. Validar Cambio en FEDEM</button>
        </div>
        <div id="fedemEstadoConvConfirmBox" style="display:${chg.validado ? 'block' : 'none'};margin-top:10px;padding:12px;border-radius:10px;border:2px solid #f59e0b;background:#fffbeb;color:#78350f;">
          ${chg.validado ? `
            <div style="font-size:0.82rem;font-weight:800;margin-bottom:6px;">Paso 2 de 2 — Confirmar Cambio de Estado en FEDEM</div>
            ${chg.esWarning && Array.isArray(chg.alertas) && chg.alertas.length ? _renderAlertasFedemHtml(chg.alertas, { titulo: '🔔 Aviso normal de FEDEM (podés continuar)' }) : ''}
            <div style="font-size:0.78rem;margin-bottom:8px;">${chg.esWarning ? '⚠️' : '✅'} ${_esc(chg.mensaje || 'Validación aprobada.')} Se pasará el convenio #<strong>${_esc(chg.idConvenio)}</strong> al estado <strong>${_esc(chg.descripcion || chg.codigoEstado)}</strong>.</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" id="btnF360ConfirmEstConv" onclick="window.confirmarCambioEstadoConvenioFedem && window.confirmarCambioEstadoConvenioFedem()" style="min-height:36px;padding:0.4rem 0.9rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.79rem;font-weight:800;cursor:pointer;">✅ Sí, Cambiar Estado en FEDEM</button>
              <button type="button" onclick="window.cerrarCambioEstadoConvenioFedem && window.cerrarCambioEstadoConvenioFedem()" style="min-height:36px;padding:0.4rem 0.8rem;border-radius:8px;border:1px solid #d97706;background:#ffffff;color:#78350f;font-size:0.79rem;font-weight:700;cursor:pointer;">Cancelar</button>
            </div>
          ` : ''}
        </div>
        ${chg.mensaje && !chg.validado ? `<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:0.78rem;">⛔ ${_esc(chg.mensaje)}</div>` : ''}
      </div>
    ` : '<div id="fedemEstadoConvConfirmBox" style="display:none;"></div>';

    return `
      <div class="mpmvp-table-wrap">
        <table class="mpmvp-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Línea</th>
              <th>Estado</th>
              <th style="text-align:center;">Cuotas</th>
              <th style="text-align:right;">Cuota</th>
              <th style="text-align:right;">Neto</th>
              <th style="text-align:right;">Saldo</th>
              <th style="text-align:right;">Acciones</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      ${chgHtml}
    `;
  }

  async function toggleCuotasConvenioFedem(idConvenio) {
    const key = String(idConvenio);
    const cur = state.convenioCuotasMap[key];
    if (cur && cur.abierto) {
      cur.abierto = false;
      _renderFicha360Panel();
      return;
    }
    if (cur && Array.isArray(cur.cuotas)) {
      cur.abierto = true;
      _renderFicha360Panel();
      return;
    }
    state.convenioCuotasMap[key] = { loading: true, abierto: true, cuotas: null, error: '' };
    _renderFicha360Panel();
    try {
      const res = await _apiFedem(`/convenios/${encodeURIComponent(key)}/cuotas`);
      state.convenioCuotasMap[key] = { loading: false, abierto: true, cuotas: Array.isArray(res.cuotas) ? res.cuotas : [], error: '' };
    } catch (err) {
      state.convenioCuotasMap[key] = { loading: false, abierto: true, cuotas: null, error: (err && err.message) || 'Error cargando cuotas' };
    }
    _renderFicha360Panel();
  }

  function abrirCambioEstadoConvenioFedem(idConvenio) {
    state.convenioCambioEstado = { idConvenio: Number(idConvenio), codigoEstado: '', descripcion: '', esAnalisisLegal: false, validado: false, esWarning: false, alertas: [], mensaje: '' };
    _renderFicha360Panel();
  }

  function cerrarCambioEstadoConvenioFedem() {
    state.convenioCambioEstado = null;
    _renderFicha360Panel();
  }

  async function validarCambioEstadoConvenioFedem() {
    if (!state.ficha360 || !state.convenioCambioEstado) return;
    const sel = document.getElementById('selF360NuevoEstadoConv');
    const codEst = sel ? String(sel.value || '').trim() : '';
    if (!codEst) { _toast('Seleccioná un estado destino.'); return; }
    const opt = sel && sel.options[sel.selectedIndex];
    const esLegal = opt ? opt.getAttribute('data-legal') === '1' : false;
    const desc = opt ? opt.textContent : codEst;
    const btn = document.getElementById('btnF360ValidarEstConv');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Validando...'; }
    try {
      const dp = state.ficha360.datos_principales || {};
      const res = await _apiFedem(`/convenios/${state.convenioCambioEstado.idConvenio}/cambiar-estado`, {
        method: 'POST',
        body: JSON.stringify({
          codigoCliente: state.ficha360.codigo_cliente,
          codigoEstado: codEst,
          dni: dp.documento || (state.asociadoActual && state.asociadoActual.documento) || '',
          esAnalisisLegal: esLegal,
          validarSolo: true,
          confirmado: false
        })
      }, 45000);
      state.convenioCambioEstado = Object.assign({}, state.convenioCambioEstado, {
        codigoEstado: codEst,
        descripcion: desc,
        esAnalisisLegal: esLegal,
        validado: Boolean(res.validado),
        esWarning: Boolean(res.es_warning),
        alertas: extraerAlertasFedemUi(res),
        mensaje: res.mensaje || ''
      });
      _renderFicha360Panel();
    } catch (err) {
      state.convenioCambioEstado.validado = false;
      state.convenioCambioEstado.esWarning = false;
      state.convenioCambioEstado.alertas = [];
      state.convenioCambioEstado.mensaje = (err && err.message) || 'Error validando estado';
      _renderFicha360Panel();
    }
  }

  async function confirmarCambioEstadoConvenioFedem() {
    if (!state.ficha360 || !state.convenioCambioEstado || !state.convenioCambioEstado.validado) return;
    const chg = state.convenioCambioEstado;
    const dp = state.ficha360.datos_principales || {};
    const btn = document.getElementById('btnF360ConfirmEstConv');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Aplicando cambio...'; }
    try {
      const res = await _apiFedem(`/convenios/${chg.idConvenio}/cambiar-estado`, {
        method: 'POST',
        body: JSON.stringify({
          codigoCliente: state.ficha360.codigo_cliente,
          codigoEstado: chg.codigoEstado,
          dni: dp.documento || (state.asociadoActual && state.asociadoActual.documento) || '',
          esAnalisisLegal: chg.esAnalisisLegal,
          validarSolo: false,
          confirmado: true
        })
      }, 45000);
      _registrarAvisoFicha360(res, `Cambio de estado convenio #${chg.idConvenio}`);
      if (res && (res.ok === false || res.cambiado === false)) {
        state.convenioCambioEstado = Object.assign({}, chg, {
          validado: false,
          mensaje: res.mensaje || 'FEDEM no permitió cambiar el estado del convenio.'
        });
        _toast('⛔ ' + (res.mensaje || 'FEDEM rechazó el cambio de estado.'));
        _renderFicha360Panel();
        return;
      }
      _toast((res && res.es_warning ? '⚠️ ' : '✅ ') + (res.mensaje || 'Estado actualizado en FEDEM.'));
      state.convenioCambioEstado = null;
      await cargarFicha360Fedem(state.ficha360.codigo_cliente);
    } catch (err) {
      _toast('❌ Error cambiando estado: ' + ((err && err.message) || 'Error'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '✅ Sí, Cambiar Estado en FEDEM'; }
    }
  }

  // --- PESTAÑA 5: CUENTA CORRIENTE Y COMPROBANTES ---
  function _renderF360TabCtaCte(f) {
    const cc = f.cuenta_corriente || {};
    const mvtos = Array.isArray(cc.movimientos) ? cc.movimientos : [];
    const adeu = Array.isArray(f.comprobantes_adeudados) ? f.comprobantes_adeudados : [];
    const emit = Array.isArray(f.comprobantes_emitidos) ? f.comprobantes_emitidos : [];

    return `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;margin-bottom:12px;">
        <div style="background:var(--bg-subtle,#f8fafc);border:1px solid var(--border-color,#e2e8f0);border-radius:9px;padding:9px;">
          <div style="font-size:0.68rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Saldo Actual</div>
          <div class="tabular-nums" style="font-size:1rem;font-weight:800;color:#135596;">${_esc(_fmtPesos(cc.saldo_actual))}</div>
        </div>
        <div style="background:var(--bg-subtle,#f8fafc);border:1px solid var(--border-color,#e2e8f0);border-radius:9px;padding:9px;">
          <div style="font-size:0.68rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Saldo a Hoy</div>
          <div class="tabular-nums" style="font-size:1rem;font-weight:800;color:var(--text-main,#0f172a);">${_esc(_fmtPesos(cc.saldo_hoy))}</div>
        </div>
        <div style="background:var(--bg-subtle,#f8fafc);border:1px solid var(--border-color,#e2e8f0);border-radius:9px;padding:9px;">
          <div style="font-size:0.68rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Monto Atraso</div>
          <div class="tabular-nums" style="font-size:1rem;font-weight:800;color:${Number(cc.monto_atraso) > 0 ? '#dc2626' : '#059669'};">${_esc(_fmtPesos(cc.monto_atraso))}</div>
        </div>
        <div style="background:var(--bg-subtle,#f8fafc);border:1px solid var(--border-color,#e2e8f0);border-radius:9px;padding:9px;">
          <div style="font-size:0.68rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Días / Cuotas Mora</div>
          <div class="tabular-nums" style="font-size:1rem;font-weight:800;color:${Number(cc.dias_atraso) > 0 ? '#dc2626' : '#059669'};">${_esc(cc.dias_atraso || 0)} d / ${_esc(cc.cantidad_cuotas_atrasadas || 0)} ctas</div>
        </div>
        <div style="background:var(--bg-subtle,#f8fafc);border:1px solid var(--border-color,#e2e8f0);border-radius:9px;padding:9px;">
          <div style="font-size:0.68rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Total Entregas</div>
          <div class="tabular-nums" style="font-size:1rem;font-weight:800;color:#059669;">${_esc(_fmtPesos(cc.total_entregas))}</div>
        </div>
      </div>

      <div style="font-size:0.8rem;font-weight:800;margin-bottom:6px;">Movimientos de Cuenta Corriente (${mvtos.length})</div>
      <div class="mpmvp-table-wrap" style="margin-bottom:12px;">
        <table class="mpmvp-table">
          <thead><tr><th>Fecha</th><th>Comprobante / Concepto</th><th style="text-align:right;">Debe</th><th style="text-align:right;">Haber</th><th style="text-align:right;">Saldo</th></tr></thead>
          <tbody>
            ${!mvtos.length ? '<tr><td colspan="5" style="text-align:center;color:var(--text-muted,#64748b);">Sin movimientos recientes en Cuenta Corriente.</td></tr>' : mvtos.slice(0, 40).map((m) => `
              <tr>
                <td class="tabular-nums">${_esc(_fmtFechaCorta(m.fecha || m.fechaEmision || m.fechaVencimiento))}</td>
                <td>${_esc(m.concepto || m.descripcion || m.tipoComprobante || m.numeroComprobante || '—')}</td>
                <td class="tabular-nums" style="text-align:right;">${_esc(_fmtPesos(m.debe != null ? m.debe : m.importe))}</td>
                <td class="tabular-nums" style="text-align:right;">${_esc(_fmtPesos(m.haber != null ? m.haber : 0))}</td>
                <td class="tabular-nums" style="text-align:right;font-weight:700;">${_esc(_fmtPesos(m.saldo))}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <details class="ui-accordion" ${adeu.length ? 'open' : ''} style="border:1px solid var(--border-color,#e2e8f0);border-radius:9px;padding:8px 10px;margin-bottom:8px;">
        <summary style="font-size:0.8rem;font-weight:700;cursor:pointer;">⚠️ Comprobantes Adeudados (${adeu.length})</summary>
        <div class="ui-accordion-body mpmvp-table-wrap" style="margin-top:8px;">
          <table class="mpmvp-table">
            <thead><tr><th>Comprobante</th><th>Vencimiento</th><th style="text-align:right;">Importe</th><th style="text-align:right;">Saldo Adeudado</th></tr></thead>
            <tbody>
              ${!adeu.length ? '<tr><td colspan="4" style="text-align:center;color:var(--text-muted,#64748b);">Sin comprobantes adeudados.</td></tr>' : adeu.map((a) => `
                <tr>
                  <td class="tabular-nums" style="font-weight:700;">${_esc(a.numero || a.numeroComprobante || a.comprobante || a.idComprobante || '—')}</td>
                  <td class="tabular-nums">${_esc(_fmtFechaCorta(a.fechaVencimiento || a.vencimiento || a.fecha))}</td>
                  <td class="tabular-nums" style="text-align:right;">${_esc(_fmtPesos(a.importe))}</td>
                  <td class="tabular-nums" style="text-align:right;font-weight:700;color:#dc2626;">${_esc(_fmtPesos(a.saldo != null ? a.saldo : a.importe))}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </details>

      <details class="ui-accordion" style="border:1px solid var(--border-color,#e2e8f0);border-radius:9px;padding:8px 10px;">
        <summary style="font-size:0.8rem;font-weight:700;cursor:pointer;">Comprobantes Emitidos (${emit.length})</summary>
        <div class="ui-accordion-body mpmvp-table-wrap" style="margin-top:8px;">
          <table class="mpmvp-table">
            <thead><tr><th>Fecha</th><th>Tipo</th><th>Número</th><th>Estado</th><th style="text-align:right;">Importe</th></tr></thead>
            <tbody>
              ${!emit.length ? '<tr><td colspan="5" style="text-align:center;color:var(--text-muted,#64748b);">Sin comprobantes emitidos.</td></tr>' : emit.map((e) => `
                <tr>
                  <td class="tabular-nums">${_esc(_fmtFechaCorta(e.fecha))}</td>
                  <td>${_esc(e.tipoComprobante || '—')}</td>
                  <td class="tabular-nums" style="font-weight:700;">${_esc(e.numero || e.idOperacion || '—')}</td>
                  <td>${_esc(e.estado || '—')}</td>
                  <td class="tabular-nums" style="text-align:right;font-weight:700;">${_esc(_fmtPesos(e.importe))}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </details>
    `;
  }

  // --- PESTAÑA 6: DOCUMENTOS ASOCIADOS ---
  function _renderF360TabDocumentos(f) {
    const docs = Array.isArray(f.documentos) ? f.documentos : [];
    const tipos = (f.catalogos && Array.isArray(f.catalogos.tipos_documento)) ? f.catalogos.tipos_documento : [];
    const inpSt = 'width:100%;min-height:36px;padding:0.35rem 0.55rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;';
    const lblSt = 'display:block;font-size:0.71rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:3px;';

    const tiposOpts = tipos.length
      ? tipos.map((t) => `<option value="${_esc(t.codigo || t.codigoDefinicionesVariasDetalle || '1')}">${_esc(t.descripcion || t.nombre || t.codigo)}</option>`).join('')
      : '<option value="1">Documento Asociado</option>';

    const rows = !docs.length
      ? '<tr><td colspan="4" style="padding:12px;text-align:center;color:var(--text-muted,#64748b);font-size:0.8rem;">Sin documentos adjuntos en la ficha FEDEM.</td></tr>'
      : docs.map((d) => {
          const id = d.idDatosAdicMvtoDetalle || d.id || 0;
          const desc = d.descripcion || d.descripcionTipoDato || 'Documento';
          const nom = d.valor || d.nombreArchivo || `doc_${id}.pdf`;
          return `
            <tr>
              <td class="tabular-nums" style="font-family:var(--font-mono,monospace);font-weight:700;">#${_esc(id)}</td>
              <td style="font-weight:600;">${_esc(desc)}</td>
              <td>${_esc(nom)}</td>
              <td style="text-align:right;">
                ${id ? `<button type="button" onclick="window.descargarDocAsociadoFedem && window.descargarDocAsociadoFedem(${Number(id)}, '${_escJs(nom)}')" style="min-height:30px;padding:0.2rem 0.6rem;border-radius:7px;border:1px solid #135596;background:var(--bg-surface,#ffffff);color:#135596;font-size:0.73rem;font-weight:700;cursor:pointer;">Descargar / Ver</button>` : '—'}
              </td>
            </tr>
          `;
        }).join('');

    return `
      <div style="border:1px solid var(--border-color,#e2e8f0);border-radius:10px;padding:12px;background:var(--bg-subtle,#f8fafc);margin-bottom:12px;">
        <div style="font-size:0.83rem;font-weight:800;margin-bottom:8px;color:var(--text-main,#0f172a);">Subir Nuevo Documento a la Ficha FEDEM</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;align-items:end;">
          <div>
            <label for="selF360DocTipo" style="${lblSt}">Tipo de Documento</label>
            <select id="selF360DocTipo" style="${inpSt}">${tiposOpts}</select>
          </div>
          <div>
            <label for="inpF360DocArchivo" style="${lblSt}">Archivo (PDF / JPG / PNG)</label>
            <input type="file" id="inpF360DocArchivo" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onchange="window.seleccionarDocAsociadoFedem && window.seleccionarDocAsociadoFedem(this)" style="width:100%;padding:0.3rem;border-radius:8px;border:1px dashed var(--border-color,#94a3b8);background:var(--bg-surface,#ffffff);font-size:0.78rem;"/>
          </div>
          <div>
            <label for="inpF360DocObs" style="${lblSt}">Observación</label>
            <input id="inpF360DocObs" placeholder="Ej: DNI actualizado / CBU" style="${inpSt}"/>
          </div>
          <div>
            <button type="button" onclick="window.pasoConfirmarSubirDocAsociadoFedem && window.pasoConfirmarSubirDocAsociadoFedem()" style="width:100%;min-height:36px;padding:0.4rem 0.85rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.78rem;font-weight:700;cursor:pointer;">Adjuntar a FEDEM →</button>
          </div>
        </div>
        <div id="fedemDocAsocInfo" style="margin-top:6px;font-size:0.74rem;color:var(--text-muted,#475569);">${state.docAsocNombre ? `📎 ${_esc(state.docAsocNombre)} (listo para subir)` : 'Seleccioná un archivo para adjuntar.'}</div>
        <div id="fedemDocAsocConfirmBox" style="display:none;margin-top:10px;padding:12px;border-radius:10px;border:2px solid #f59e0b;background:#fffbeb;color:#78350f;"></div>
      </div>

      <div class="mpmvp-table-wrap">
        <table class="mpmvp-table">
          <thead><tr><th>ID</th><th>Tipo / Descripción</th><th>Archivo</th><th style="text-align:right;">Acción</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  function seleccionarDocAsociadoFedem(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;
    state.docAsocNombre = file.name || 'documento.pdf';
    state.docAsocMime = file.type || 'application/pdf';
    const reader = new FileReader();
    reader.onload = () => {
      state.docAsocB64 = String(reader.result || '');
      const info = document.getElementById('fedemDocAsocInfo');
      if (info) info.textContent = `📎 ${state.docAsocNombre} (${Math.round(file.size / 1024)} KB) listo para adjuntar.`;
    };
    reader.readAsDataURL(file);
  }

  function pasoConfirmarSubirDocAsociadoFedem() {
    if (!state.ficha360) return;
    if (!state.docAsocB64) {
      _toast('Seleccioná primero un archivo (PDF, JPG o PNG).');
      return;
    }
    const box = document.getElementById('fedemDocAsocConfirmBox');
    if (!box) return;
    box.style.display = 'block';
    box.innerHTML = `
      <div style="font-size:0.82rem;font-weight:800;margin-bottom:6px;">Paso 2 de 2 — Confirmar Subida de Documento a FEDEM</div>
      <div style="font-size:0.78rem;margin-bottom:8px;">Se adjuntará <strong>${_esc(state.docAsocNombre)}</strong> a la ficha FEDEM #<strong>${_esc(state.ficha360.codigo_cliente)}</strong>.</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" id="btnFedemConfirmSubirDocAsoc" onclick="window.confirmarSubirDocAsociadoFedem && window.confirmarSubirDocAsociadoFedem()" style="min-height:36px;padding:0.4rem 0.9rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.79rem;font-weight:800;cursor:pointer;">✅ Sí, Subir Documento a FEDEM</button>
        <button type="button" onclick="const b=document.getElementById('fedemDocAsocConfirmBox');if(b)b.style.display='none';" style="min-height:36px;padding:0.4rem 0.8rem;border-radius:8px;border:1px solid #d97706;background:#ffffff;color:#78350f;font-size:0.79rem;font-weight:700;cursor:pointer;">Cancelar</button>
      </div>
    `;
  }

  async function confirmarSubirDocAsociadoFedem() {
    if (!state.ficha360 || !state.docAsocB64) return;
    const cod = state.ficha360.codigo_cliente;
    const tipo = String((document.getElementById('selF360DocTipo') || {}).value || '1');
    const obs = String((document.getElementById('inpF360DocObs') || {}).value || '').trim();
    const btn = document.getElementById('btnFedemConfirmSubirDocAsoc');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Subiendo a FEDEM...'; }
    try {
      const res = await _apiFedem(`/asociados/${encodeURIComponent(cod)}/documentos/subir`, {
        method: 'POST',
        body: JSON.stringify({
          codigoTipoDoc: tipo,
          filename: state.docAsocNombre,
          mimeType: state.docAsocMime,
          contentBase64: state.docAsocB64,
          observacion: obs,
          confirmado: true
        })
      }, 60000);
      _registrarAvisoFicha360(res, 'Subida de documento en FEDEM');
      if (res && res.ok === false) {
        _toast('⛔ ' + (res.mensaje || 'FEDEM rechazó el documento.'));
        _renderFicha360Panel();
        return;
      }
      state.docAsocB64 = '';
      state.docAsocNombre = '';
      _toast((res && res.es_warning ? '⚠️ ' : '✅ ') + (res.mensaje || 'Documento adjuntado en FEDEM.'));
      await cargarFicha360Fedem(cod);
    } catch (err) {
      _toast('❌ Error subiendo documento a FEDEM: ' + ((err && err.message) || 'Error'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '✅ Sí, Subir Documento a FEDEM'; }
    }
  }

  async function descargarDocAsociadoFedem(idDetalle, nombreArchivo) {
    _toast('⏳ Descargando documento desde FEDEM...');
    try {
      const res = await _apiFedem(`/asociados/documentos/${encodeURIComponent(String(idDetalle))}/descargar`, {}, 60000);
      const rawB64 = String(res.content_base64 || '').trim();
      if (!rawB64) {
        _toast('ℹ️ FEDEM devolvió el documento vacío.');
        return;
      }
      const cleanB64 = rawB64.includes(',') ? rawB64.split(',', 2)[1] : rawB64;
      const fname = nombreArchivo || `fedem_doc_${idDetalle}.pdf`;
      const ext = fname.split('.').pop().toLowerCase();
      const mime = ext === 'png' ? 'image/png' : (ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'application/pdf');
      const binStr = atob(cleanB64);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
      const blob = new Blob([bytes], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      _toast(`✅ Documento "${fname}" descargado.`);
    } catch (err) {
      _toast('❌ Error descargando documento: ' + ((err && err.message) || 'Error'));
    }
  }

  async function buscarAsociadoFedem(dniOverride, preservarAviso) {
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
    state.ficha360 = null;
    state.ficha360Error = '';
    if (!preservarAviso) state.ficha360UltimoAviso = null;
    state.convenioCuotasMap = {};
    state.convenioCambioEstado = null;
    try {
      const data = await _apiFedem('/consultar-asociado', {
        method: 'POST',
        body: JSON.stringify({ dni, incluirDetalle: chk ? Boolean(chk.checked) : true })
      });
      state.asociadoActual = data;
      _renderAsociadoCard();
      _toast(data.encontrado ? `✅ Asociado encontrado en Mutual Modelo: ${data.apellido_nombre}` : `ℹ️ ${data.mensaje}`);
      if (data.encontrado && data.codigo_cliente) {
        cargarFicha360Fedem(data.codigo_cliente);
      }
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
      <div class="mpmvp-table-wrap">
        <table class="mpmvp-table">
          <thead>
            <tr>
              <th>DNI</th>
              <th>Apellido y Nombre</th>
              <th>Estado</th>
              <th style="text-align:center;">Prést. Activos</th>
              <th style="text-align:right;">Monto Activos</th>
              <th>Contacto</th>
            </tr>
          </thead>
          <tbody>
            ${state.loteResultados.map((r) => `
              <tr>
                <td class="tabular-nums" style="font-family:var(--font-mono,monospace);font-weight:700;">${_esc(r.dni_consultado || r.documento)}</td>
                <td style="font-weight:600;">${_esc(r.apellido_nombre || '—')}</td>
                <td>${_esc(r.estado)}</td>
                <td class="tabular-nums" style="text-align:center;">${_esc(r.cantidad_prestamos_activos || 0)}</td>
                <td class="tabular-nums" style="text-align:right;">${_esc(_fmtPesos(r.monto_prestamos_activos))}</td>
                <td>${_esc((r.telefonos || []).concat(r.emails || []).slice(0, 2).join(' · ') || '—')}</td>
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

  function debeAutoreprocesarDocFedemUi(opts) {
    const o = opts || {};
    return Boolean(
      Number(o.pendientesIniciales) > 0 &&
      Number(o.autoCompletados) > 0 &&
      o.puedeReprocesar &&
      String(o.codigoOriginal || '').trim()
    );
  }

  function _sincronizarEstadoDetalleDoc(det, codOrigOverride, dniOverride) {
    state.docDetalle = det || null;
    state.docAutoReprocesoInfo = null;
    if (!det) {
      state.docRenglonesEdit = [];
      state.docEditadosIdx = new Set();
      state.docAlertas = [];
      state.docAutoMatchInfo = null;
      state.docSaneamientoInfo = null;
      state.docAutoReprocesoBackendInfo = null;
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
    state.docAlertas = extraerAlertasFedemUi(det);
    state.docAutoMatchInfo = null;
    state.docCodigoOriginal = String(det.codigo_original || codOrigOverride || '').trim();
    state.docCodigoReproceso = String(det.codigo_reproceso || '').trim();
    state.docPuedeReprocesar = det.puede_reprocesar !== undefined
      ? Boolean(det.puede_reprocesar)
      : Boolean(state.docCodigoReproceso || state.docCodigoOriginal);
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
    if (snap.dni) {
      state.docDniInput = _soloDigitos(snap.dni);
      if (!state.docFiltroDni) state.docFiltroDni = state.docDniInput;
    }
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
    _toast('✅ Recibo y DNI traídos desde Auditoría IA. Listo para enviar a FEDEM IA.');
  }

  function _renderDocProcesarResultado() {
    const box = document.getElementById('fedemDocProcesarResultado');
    if (!box) return;
    const r = state.docProcesarResultado;
    if (!r) {
      box.innerHTML = '';
      return;
    }
    const ok = r.ok !== false;
    const esWarn = Boolean(r.es_warning);
    const borderCol = !ok ? '#fecaca' : (esWarn ? '#fcd34d' : '#a7f3d0');
    const bgCol = !ok ? '#fef2f2' : (esWarn ? '#fffbeb' : '#ecfdf5');
    const txtCol = !ok ? '#991b1b' : (esWarn ? '#92400e' : '#065f46');
    const pref = !ok ? '⛔' : (esWarn ? '⚠️ Procesado con avisos normales de FEDEM:' : '✅');
    const alertasHtml = Array.isArray(r.alertas) && r.alertas.length
      ? `<div style="margin-top:8px;">${_renderAlertasFedemHtml(r.alertas, { titulo: ok ? '🔔 Avisos informados por FEDEM' : '⛔ Motivo / Validaciones de FEDEM' })}</div>`
      : '';
    box.innerHTML = `
      <div style="padding:10px 12px;border-radius:10px;border:1px solid ${borderCol};background:${bgCol};color:${txtCol};font-size:0.79rem;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <div><strong>${pref}</strong> ${_esc(r.mensaje || 'Respuesta recibida de FEDEM.')}</div>
          <button type="button" onclick="window.descartarResultadoProcesarDocsFedem && window.descartarResultadoProcesarDocsFedem()" style="min-height:24px;padding:0.1rem 0.45rem;border-radius:6px;border:1px solid ${borderCol};background:#ffffff;color:${txtCol};font-size:0.7rem;font-weight:700;cursor:pointer;">×</button>
        </div>
        ${alertasHtml}
      </div>
    `;
  }

  function descartarResultadoProcesarDocsFedem() {
    state.docProcesarResultado = null;
    _renderDocProcesarResultado();
  }

  function _renderSubtabDocumentos() {
    const pan = document.getElementById('fedemPanel_documentos');
    if (!pan) return;
    const snap = _getAuditSnap();
    const tiposRecibo = filtrarTiposReciboFedemUi(state.tiposDocumento);
    if (tiposRecibo.length) {
      const selValida = state.docTipoSel && tiposRecibo.some((t) => String(t.codigo) === String(state.docTipoSel));
      if (!selValida) {
        const sug = sugerirTipoDocFedemDesdeAuditoria(tiposRecibo, snap);
        if (sug) state.docTipoSel = sug;
      }
    }
    const tiposOpts = tiposRecibo.length
      ? tiposRecibo.map((t) => `<option value="${_esc(t.codigo)}" data-proc="${_esc(t.idProcesador || '')}" ${String(state.docTipoSel) === String(t.codigo) ? 'selected' : ''}>${_esc(t.descripcion || t.codigo)}</option>`).join('')
      : (state.docsCatalogoError
        ? '<option value="">Error cargando tipos desde FEDEM (tocá Reintentar)</option>'
        : '<option value="">Cargando tipos de recibo desde FEDEM...</option>');
    const opsOpts = state.tiposOperacion.length
      ? state.tiposOperacion.map((o) => `<option value="${_esc(o.codigo)}" ${String(state.docTipoOpSel) === String(o.codigo) ? 'selected' : ''}>${_esc(o.descripcion || o.codigo)}</option>`).join('')
      : `<option value="58" ${String(state.docTipoOpSel || '58') === '58' ? 'selected' : ''}>Alta de afiliado con DNI</option>`;

    const errorDocsHtml = _renderErrorBannerFedem(
      state.docsCatalogoError,
      'window.cargarCatalogoYDocsFedem && window.cargarCatalogoYDocsFedem()',
      'fedemDocsErrorBanner'
    );
    const alertasCatHtml = Array.isArray(state.docsCatalogoAlertas) && state.docsCatalogoAlertas.length
      ? `<div style="margin-bottom:12px;">${_renderAlertasFedemHtml(state.docsCatalogoAlertas, { id: 'fedemDocsCatAlertas', titulo: '🔔 Avisos del catálogo FEDEM IA' })}</div>`
      : '';

    pan.innerHTML = `
      ${errorDocsHtml}
      ${alertasCatHtml}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;margin-bottom:16px;">
        <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:14px;padding:16px;">
          <h4 style="margin:0 0 10px;font-size:0.95rem;font-weight:800;color:var(--text-main,#0f172a);">Subir y Analizar Recibo de Sueldo en FEDEM IA</h4>
          ${state.docDesdeAuditoriaMsg ? `<div style="margin-bottom:10px;padding:8px 10px;border-radius:8px;background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;font-size:0.76rem;font-weight:600;">${_esc(state.docDesdeAuditoriaMsg)}</div>` : ''}
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;">
            <div>
              <label for="inpFedemDocDni" style="display:block;font-size:0.74rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">DNI del Asociado *</label>
              <input type="text" id="inpFedemDocDni" value="${_esc(state.docDniInput)}" oninput="window._syncFedemDocDni && window._syncFedemDocDni(this.value)" class="tabular-nums" inputmode="numeric" placeholder="Ingresá DNI sin puntos" style="width:100%;min-height:38px;padding:0.42rem 0.65rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.84rem;"/>
            </div>
            <div>
              <label for="selFedemDocTipo" style="display:block;font-size:0.74rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">Clasificación / Tipo de Recibo *</label>
              <select id="selFedemDocTipo" onchange="window._syncFedemDocTipo && window._syncFedemDocTipo(this.value)" style="width:100%;min-height:38px;padding:0.42rem 0.65rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.82rem;">${tiposOpts}</select>
            </div>
          </div>
          <div style="margin-top:10px;">
            <label for="inpFedemDocInfoAdicional" style="display:block;font-size:0.74rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">Información adicional / Observación (opcional)</label>
            <input type="text" id="inpFedemDocInfoAdicional" value="${_esc(state.docInfoAdicional || '')}" oninput="window._syncFedemDocInfoAdicional && window._syncFedemDocInfoAdicional(this.value)" maxlength="250" placeholder="Ej: Recibo periodo 12/2026, referencia interna..." style="width:100%;min-height:36px;padding:0.38rem 0.65rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.82rem;"/>
          </div>
          <div style="margin-top:10px;">
            <label for="inpFedemDocArchivo" style="display:block;font-size:0.74rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">Archivo del Recibo (PDF, JPG o PNG)</label>
            <input type="file" id="inpFedemDocArchivo" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onchange="window.seleccionarArchivoDocFedem && window.seleccionarArchivoDocFedem(this)" style="width:100%;padding:0.35rem;border-radius:8px;border:1px dashed var(--border-color,#94a3b8);background:var(--bg-subtle,#f8fafc);font-size:0.8rem;"/>
            <div id="fedemDocArchivoInfo" style="margin-top:4px;font-size:0.75rem;color:var(--text-muted,#64748b);">${state.archivoNombre ? '📎 ' + _esc(state.archivoNombre) + ' (listo para analizar)' : 'Ningún archivo seleccionado.'}</div>
          </div>
          <div style="margin-top:10px;padding:8px 10px;border-radius:8px;background:var(--bg-subtle,#f0f9ff);border:1px solid #bae6fd;display:flex;flex-direction:column;gap:6px;">
            <label style="display:flex;align-items:center;gap:7px;font-size:0.77rem;font-weight:700;color:var(--text-main,#0f172a);cursor:pointer;">
              <input type="checkbox" id="chkFedemDualAuditoria" checked onchange="window._syncFedemDualAuditoria && window._syncFedemDualAuditoria(this.checked)"/>
              Analizar con Auditoría IA (AMMER) en paralelo, auto-completar ítems (MODIFIQUE) y reprocesar automáticamente en FEDEM
            </label>
            <label style="display:flex;align-items:center;gap:7px;font-size:0.76rem;font-weight:700;color:var(--text-main,#0f172a);cursor:pointer;">
              <input type="checkbox" id="chkFedemSanearIafas" ${state.docSanearIafas ? 'checked' : ''} onchange="window._syncFedemSanearIafas && window._syncFedemSanearIafas(this.checked)"/>
              Pre-procesar recibos IAFAS automáticamente (quitar marca de agua y omitir filas en 0,00 para FEDEM)
            </label>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:10px;">
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.8rem;font-weight:600;cursor:pointer;">
              <input type="checkbox" id="chkFedemDocRefi" onchange="window.toggleRefiDocFedem && window.toggleRefiDocFedem(this.checked)"/>
              Es Refinanciación
            </label>
            <button type="button" onclick="window.pasoConfirmarAnalizarDocFedem && window.pasoConfirmarAnalizarDocFedem()" style="min-height:38px;padding:0.45rem 1rem;border-radius:9px;border:none;background:#135596;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;">Analizar Recibo (FEDEM + AMMER IA) →</button>
          </div>
          <div id="fedemDocRefiBox" style="margin-top:8px;"></div>
          <div id="fedemDocAnalizarConfirm" style="display:none;margin-top:12px;padding:12px;border-radius:10px;border:2px solid #f59e0b;background:#fffbeb;color:#78350f;"></div>
        </div>

        <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:14px;padding:16px;">
          <h4 style="margin:0 0 10px;font-size:0.95rem;font-weight:800;color:var(--text-main,#0f172a);">Buscar Recibos Analizados en FEDEM</h4>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;">
            <div style="flex:1;min-width:150px;">
              <label for="inpFedemDocsFiltroDni" style="display:block;font-size:0.74rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">Filtrar por DNI (opcional)</label>
              <input type="text" id="inpFedemDocsFiltroDni" value="${_esc(state.docFiltroDni)}" oninput="window._syncFedemDocFiltroDni && window._syncFedemDocFiltroDni(this.value)" class="tabular-nums" inputmode="numeric" placeholder="Todos o DNI..." onkeydown="if(event.key==='Enter'){event.preventDefault();window.listarDocsFedem && window.listarDocsFedem();}" style="width:100%;min-height:38px;padding:0.42rem 0.65rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.84rem;"/>
            </div>
            <button type="button" id="btnFedemListarDocs" onclick="window.listarDocsFedem && window.listarDocsFedem()" style="min-height:38px;padding:0.45rem 0.95rem;border-radius:9px;border:none;background:#135596;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;">Buscar Recibos</button>
          </div>
          <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border-color,#e2e8f0);display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;">
            <div style="flex:1;min-width:170px;">
              <label for="selFedemTipoOp" style="display:block;font-size:0.74rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">Procesar documentos seleccionados como:</label>
              <select id="selFedemTipoOp" onchange="window._syncFedemTipoOp && window._syncFedemTipoOp(this.value)" style="width:100%;min-height:36px;padding:0.4rem 0.6rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;">${opsOpts}</select>
            </div>
            <button type="button" onclick="window.pasoConfirmarProcesarDocsFedem && window.pasoConfirmarProcesarDocsFedem()" style="min-height:36px;padding:0.4rem 0.9rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.8rem;font-weight:700;cursor:pointer;">Procesar (<span id="fedemDocsSelCount">${state.docsSeleccionados.size}</span>) →</button>
          </div>
          <div id="fedemDocProcesarConfirm" style="display:none;margin-top:10px;padding:12px;border-radius:10px;border:2px solid #f59e0b;background:#fffbeb;color:#78350f;"></div>
          <div id="fedemDocProcesarResultado" style="margin-top:10px;"></div>
        </div>
      </div>

      <div id="fedemDocDetalleBox" style="margin-bottom:14px;"></div>

      <details id="fedemDocsListaAccordion" class="ui-accordion" style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:14px;padding:12px 16px;">
        <summary style="font-size:0.86rem;font-weight:800;cursor:pointer;color:var(--text-main,#0f172a);">Mostrando ${state.docsLista.length} de ${state.docsTotal} documentos escaneados en FEDEM</summary>
        <div class="ui-accordion-body" style="margin-top:10px;">
          <div class="mpmvp-table-wrap" style="max-height:340px;overflow-y:auto;">
            <table class="mpmvp-table">
              <thead>
                <tr>
                  <th style="text-align:center;">Sel.</th>
                  <th>ID</th>
                  <th>DNI</th>
                  <th>Tipo de Recibo</th>
                  <th>Fecha</th>
                  <th>Observaciones IA</th>
                  <th style="text-align:right;">Detalle</th>
                </tr>
              </thead>
              <tbody id="tbodyFedemDocsLista"></tbody>
            </table>
          </div>
        </div>
      </details>
    `;
    const chkDual = document.getElementById('chkFedemDualAuditoria');
    if (chkDual) chkDual.checked = Boolean(state.docDualAuditoria);
    _renderDocProcesarResultado();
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
            <button type="button" onclick="window.verResultadoDocFedem && window.verResultadoDocFedem(${Number(id)}, '${_esc(codScr)}', '${_esc(numDoc)}')" style="min-height:32px;padding:0.25rem 0.65rem;border-radius:7px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.74rem;font-weight:700;cursor:pointer;">Ver / Corregir</button>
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
          <div style="font-size:0.82rem;font-weight:800;color:var(--text-main,#0f172a);">Comparador Lado a Lado: Auditoría IA (AMMER) vs. FEDEM IA</div>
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
                  <td style="padding:5px 6px;">${f.estado === 'OK' ? '<span style="color:#15803d;font-weight:700;">✅ Coincide</span>' : (f.estado === 'DIFERENCIA' ? '<span style="color:#b91c1c;font-weight:700;">Discrepancia</span>' : '<span style="color:#64748b;">Sin dato</span>')}</td>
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

  function extraerResumenDisponibleFedemUi(renglones) {
    const lista = Array.isArray(renglones) ? renglones : [];
    let disponibleCuota = null;
    let disponibleLabel = '';
    let disponiblePrioridad = 99;
    const extrasDisponible = [];
    const alertasValidacion = [];
    const planesMap = new Map(); // cuotas -> { cuotas, montoOferta, valorCuota, montoMax, textoOferta }

    const ensurePlan = (n) => {
      const key = Number(n);
      if (!planesMap.has(key)) {
        planesMap.set(key, { cuotas: key, montoOferta: null, valorCuota: null, montoMax: null, textoOferta: '' });
      }
      return planesMap.get(key);
    };

    for (const r of lista) {
      if (!r || typeof r !== 'object') continue;
      const seccion = _normTxt(r.dato3 || '');
      const campoRaw = String(r.campo || '').trim();
      const campoNorm = _normTxt(campoRaw);
      const valRaw = String(r.renglon == null ? '' : r.renglon).trim();
      const valNorm = _normTxt(valRaw);

      // 1) DISPONIBLE para Cuota (con gastos / sin gastos / genérico)
      const esDispCampo = campoNorm.includes('DISPONIBLE');
      const esDispVal = !esDispCampo && valNorm.includes('DISPONIBLE') && /\d/.test(valRaw);
      if (esDispCampo || esDispVal) {
        let num = valRaw.includes('=') ? _parseMontoFedem(valRaw.split('=').pop()) : _parseMontoFedem(valRaw);
        if (num == null) {
          num = _parseMontoFedem(valRaw);
        }
        if (num != null) {
          const txtRef = esDispCampo ? campoNorm : valNorm;
          let prio = 5;
          if (txtRef.includes('CUOTA') && txtRef.includes('GASTO')) prio = 1;
          else if (txtRef.includes('CUOTA')) prio = 2;
          else if (txtRef === 'DISPONIBLE') prio = 3;
          const lbl = esDispCampo ? campoRaw : valRaw.split('=')[0].trim();
          if (prio < disponiblePrioridad || (prio === disponiblePrioridad && disponibleCuota == null)) {
            if (disponibleCuota != null && disponibleLabel) {
              extrasDisponible.push({ label: disponibleLabel, valor: disponibleCuota });
            }
            disponibleCuota = num;
            disponibleLabel = lbl || 'DISPONIBLE para Cuota';
            disponiblePrioridad = prio;
          } else {
            extrasDisponible.push({ label: lbl, valor: num });
          }
          continue;
        }
      }

      // 2) Oferta en N (ej: "Oferta en 12" -> "$133.544 en 12 cuotas fijas de $20.388")
      const mOf = campoNorm.match(/^OFERTA(?:\s+EN)?\s+(\d{1,3})\b/);
      if (mOf) {
        const cuotas = parseInt(mOf[1], 10);
        if (cuotas > 0 && cuotas <= 120) {
          const plan = ensurePlan(cuotas);
          plan.textoOferta = valRaw;
          const mDet = valRaw.match(/\$\s*([\d.,]+)\s+en\s+(\d{1,3})\s+cuotas?(?:\s+fijas?)?\s+de\s+\$\s*([\d.,]+)/i);
          if (mDet) {
            plan.montoOferta = _parseMontoFedem(mDet[1]);
            plan.valorCuota = _parseMontoFedem(mDet[3]);
          } else {
            const montos = valRaw.match(/\$\s*[\d.,]+/g) || [];
            if (montos[0]) plan.montoOferta = _parseMontoFedem(montos[0]);
            if (montos[1]) plan.valorCuota = _parseMontoFedem(montos[1]);
          }
          continue;
        }
      }

      // 3) Monto MAX en N (ej: "Monto MAX en 12" -> "$266.784")
      const mMax = campoNorm.match(/^MONTO\s+MAX(?:IMO)?(?:\s+EN)?\s+(\d{1,3})\b/);
      if (mMax) {
        const cuotas = parseInt(mMax[1], 10);
        if (cuotas > 0 && cuotas <= 120) {
          const plan = ensurePlan(cuotas);
          const numMax = _parseMontoFedem(valRaw);
          if (numMax != null) plan.montoMax = numMax;
          continue;
        }
      }

      // 4) Otras filas de Validacion relevantes (mensajes, topes, rechazos reales)
      // Excluir leyendas de grilla (`Referencia`), métricas numéricas (`Calculos: X = 123`) y estado limpio (`Todo OK`).
      const esLeyendaRef = campoNorm === 'REFERENCIA' || campoNorm === 'REFERENCIAS';
      const esMetricaCalc = (campoNorm === 'CALCULOS' || campoNorm === 'CALCULO')
        && /^[A-Z0-9 _.-]+\s*=\s*[-+]?\$?\s*[\d.,]+$/.test(valNorm);
      const esValidacionOk = campoNorm.includes('VALIDACION')
        && ['OK', 'TODO OK', 'SIN ERRORES', 'CORRECTO', 'VALIDO', 'APROBADO'].includes(valNorm);
      if (seccion.includes('VALIDACION') && (campoRaw || valRaw) && !esLeyendaRef && !esMetricaCalc && !esValidacionOk) {
        alertasValidacion.push({ campo: campoRaw, valor: valRaw });
      }
    }

    const ofertas = Array.from(planesMap.values()).sort((a, b) => a.cuotas - b.cuotas);
    const ofertasConMonto = ofertas.filter((o) => o.montoOferta != null && o.montoOferta > 0);
    const mejorOferta = ofertasConMonto.length
      ? ofertasConMonto.reduce((best, cur) => (cur.montoOferta > best.montoOferta ? cur : best), ofertasConMonto[0])
      : null;
    const maximos = ofertas.map((o) => o.montoMax).filter((v) => v != null && v > 0);
    const montoMaxGlobal = maximos.length ? Math.max(...maximos) : null;

    const tieneDatos = disponibleCuota != null || ofertas.length > 0 || alertasValidacion.length > 0;
    return {
      tieneDatos,
      tieneDisponible: disponibleCuota != null ? disponibleCuota > 0 : ofertasConMonto.length > 0,
      disponibleCuota,
      disponibleLabel: disponibleLabel || 'DISPONIBLE para Cuota',
      extrasDisponible,
      ofertas,
      mejorOferta,
      montoMaxGlobal,
      alertasValidacion
    };
  }

  function _renderResumenDisponibleFedemHtml(renglones, dni) {
    const res = extraerResumenDisponibleFedemUi(renglones);
    if (!res.tieneDatos) return '';
    const okDisp = res.tieneDisponible;
    const borderCol = okDisp ? '#10b981' : '#ef4444';
    const bgHero = okDisp ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)';
    const badgeBg = okDisp ? '#dcfce7' : '#fee2e2';
    const badgeCol = okDisp ? '#166534' : '#991b1b';
    const dispNum = res.disponibleCuota;
    const dniClean = _soloDigitos(dni || state.docDniDetalle || '');

    const cardsHtml = res.ofertas.length ? `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-top:12px;">
        ${res.ofertas.map((o) => {
          const esMejor = res.mejorOferta && res.mejorOferta.cuotas === o.cuotas;
          const pctUso = (dispNum != null && dispNum > 0 && o.valorCuota != null)
            ? Math.min(100, Math.round((o.valorCuota / dispNum) * 100))
            : null;
          const montoBtn = o.montoOferta != null ? o.montoOferta : (o.montoMax || 0);
          return `
            <div style="position:relative;display:flex;flex-direction:column;justify-content:space-between;padding:12px;border-radius:11px;border:${esMejor ? '2px solid #059669' : '1px solid var(--border-color,#cbd5e1)'};background:var(--bg-surface,#ffffff);">
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
                  <span style="padding:2px 8px;border-radius:999px;background:#eff6ff;color:#1e40af;border:1px solid #bfdbfe;font-size:0.72rem;font-weight:800;">${_esc(o.cuotas)} CUOTAS</span>
                  ${esMejor ? '<span style="padding:2px 7px;border-radius:999px;background:#dcfce7;color:#166534;font-size:0.66rem;font-weight:800;">MAYOR MONTO</span>' : ''}
                </div>
                <div style="font-size:0.68rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Oferta Disponible</div>
                <div class="tabular-nums" style="font-size:1.18rem;font-weight:900;color:${o.montoOferta > 0 ? '#059669' : 'var(--text-main,#0f172a)'};margin-top:1px;">
                  ${o.montoOferta != null ? _esc(_fmtPesos(o.montoOferta)) : (o.textoOferta ? _esc(o.textoOferta) : '—')}
                </div>
                ${o.valorCuota != null ? `
                  <div class="tabular-nums" style="font-size:0.78rem;font-weight:700;color:var(--text-main,#0f172a);margin-top:4px;">
                    ${_esc(o.cuotas)}x fijas de <strong style="color:#135596;">${_esc(_fmtPesos(o.valorCuota))}</strong>
                  </div>
                ` : ''}
                ${pctUso != null ? `
                  <div style="margin-top:6px;">
                    <div style="height:5px;border-radius:999px;background:var(--border-color,#e2e8f0);overflow:hidden;">
                      <div style="width:${pctUso}%;height:100%;background:${pctUso >= 95 ? '#059669' : '#135596'};border-radius:999px;"></div>
                    </div>
                    <div class="tabular-nums" style="font-size:0.66rem;color:var(--text-muted,#64748b);margin-top:2px;">Usa ${pctUso}% de la cuota disponible</div>
                  </div>
                ` : ''}
                ${o.montoMax != null ? `
                  <div class="tabular-nums" style="font-size:0.71rem;color:var(--text-muted,#475569);margin-top:5px;padding-top:5px;border-top:1px dashed var(--border-color,#e2e8f0);">
                    Tope Máx. línea: <strong>${_esc(_fmtPesos(o.montoMax))}</strong>
                  </div>
                ` : ''}
              </div>
              ${montoBtn > 0 ? `
                <button type="button" onclick="window.llevarOfertaFedemAlCalculador && window.llevarOfertaFedemAlCalculador('${_esc(dniClean)}', ${Number(o.cuotas)}, ${Number(montoBtn)}, ${Number(dispNum || 0)})" style="margin-top:9px;width:100%;min-height:32px;padding:0.25rem 0.5rem;border-radius:8px;border:1px solid #135596;background:var(--bg-subtle,#f8fafc);color:#135596;font-size:0.73rem;font-weight:700;cursor:pointer;">Simular ${o.cuotas} ctas</button>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    ` : '';

    const extrasHtml = res.extrasDisponible.length ? `
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;padding-top:8px;border-top:1px solid var(--border-color,#e2e8f0);">
        ${res.extrasDisponible.map((e) => `
          <span class="tabular-nums" style="padding:3px 9px;border-radius:999px;background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);font-size:0.72rem;font-weight:700;color:var(--text-main,#0f172a);">${_esc(e.label)}: ${_esc(_fmtPesos(e.valor))}</span>
        `).join('')}
      </div>
    ` : '';

    return `
      <div id="fedemResumenDisponibleCard" style="margin-bottom:12px;padding:14px;border-radius:12px;border:2px solid ${borderCol};background:${bgHero};">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span style="font-size:0.72rem;font-weight:800;text-transform:uppercase;color:var(--text-muted,#475569);letter-spacing:0.03em;">${_esc(res.disponibleLabel)}</span>
                <span style="padding:2px 9px;border-radius:999px;background:${badgeBg};color:${badgeCol};font-size:0.7rem;font-weight:800;">${okDisp ? '✅ CON DISPONIBLE' : '⛔ SIN DISPONIBLE'}</span>
              </div>
              <div class="tabular-nums" style="font-size:1.55rem;font-weight:900;color:${okDisp ? '#059669' : '#dc2626'};line-height:1.15;margin-top:3px;">
                ${dispNum != null ? _esc(_fmtPesos(dispNum)) : (okDisp ? 'Ofertas habilitadas' : '$ 0,00')}
              </div>
            </div>
            ${res.mejorOferta ? `
              <div style="padding:8px 12px;border-radius:10px;background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);">
                <div style="font-size:0.68rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Oferta Hasta (${_esc(res.mejorOferta.cuotas)} ctas)</div>
                <div class="tabular-nums" style="font-size:1.08rem;font-weight:900;color:#135596;">${_esc(_fmtPesos(res.mejorOferta.montoOferta))}</div>
              </div>
            ` : ''}
            ${res.montoMaxGlobal ? `
              <div style="padding:8px 12px;border-radius:10px;background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);">
                <div style="font-size:0.68rem;font-weight:700;color:var(--text-muted,#64748b);text-transform:uppercase;">Monto Máx. Línea</div>
                <div class="tabular-nums" style="font-size:1.02rem;font-weight:800;color:var(--text-main,#0f172a);">${_esc(_fmtPesos(res.montoMaxGlobal))}</div>
              </div>
            ` : ''}
          </div>
          ${res.ofertas.length ? `
            <button type="button" id="btnFedemCopiarOfertasWa" onclick="window.copiarOfertasFedemWhatsApp && window.copiarOfertasFedemWhatsApp()" style="min-height:36px;padding:0.4rem 0.85rem;border-radius:9px;border:1px solid #059669;background:var(--bg-surface,#ffffff);color:#047857;font-size:0.78rem;font-weight:700;cursor:pointer;">Copiar Ofertas (WhatsApp)</button>
          ` : ''}
        </div>
        ${cardsHtml}
        ${extrasHtml}
      </div>
    `;
  }

  function copiarOfertasFedemWhatsApp() {
    const det = state.docDetalle;
    if (!det) return;
    const res = extraerResumenDisponibleFedemUi(state.docRenglonesEdit);
    if (!res.tieneDatos) { _toast('No hay ofertas disponibles para copiar.'); return; }
    const cab = det.cabecera || {};
    const nombre = cab.nombre || '';
    const dni = state.docDniDetalle || cab.numero_dni || '';
    const lineas = [
      `🏛️ *Propuesta Ayuda Económica — Mutual Modelo*`,
      nombre ? `Asociado: ${nombre}${dni ? ` (DNI ${dni})` : ''}` : (dni ? `DNI: ${dni}` : ''),
      res.disponibleCuota != null ? `💰 Cuota disponible: *${_fmtPesos(res.disponibleCuota)}*` : '',
      res.ofertas.length ? '\n*Opciones disponibles:*' : ''
    ].filter(Boolean);
    for (const o of res.ofertas) {
      if (o.montoOferta != null && o.valorCuota != null) {
        lineas.push(`• *${o.cuotas} cuotas:* ${_fmtPesos(o.montoOferta)} en ${o.cuotas} cuotas fijas de ${_fmtPesos(o.valorCuota)}`);
      } else if (o.textoOferta) {
        lineas.push(`• *${o.cuotas} cuotas:* ${o.textoOferta}`);
      }
    }
    const txt = lineas.join('\n');
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(txt)
        .then(() => _toast('📋 Ofertas copiadas al portapapeles listas para WhatsApp.'))
        .catch(() => _toast('No se pudo copiar automáticamente.'));
    } else {
      _toast('Portapapeles no disponible en este navegador.');
    }
  }

  async function llevarOfertaFedemAlCalculador(dni, cuotas, monto, disponibleCuota) {
    cambiarSubtabFedem('ayudas');
    if (!state.lineasCargadas) {
      await cargarLineasAyudaFedem();
    }
    const nCtas = parseInt(cuotas, 10) || 12;
    // Seleccionar la mejor línea activa que admita la cantidad de cuotas elegida
    const lineaMatch = (state.lineas || []).find((l) => {
      const minC = parseInt(l.cantidadMinimaCuotas || 1, 10);
      const maxC = parseInt(l.cantidadMaximaCuotas || 120, 10);
      return nCtas >= minC && nCtas <= maxC;
    });
    if (lineaMatch) {
      state.lineaActiva = lineaMatch;
      const sel = document.getElementById('selFedemLineaAyuda');
      if (sel) sel.value = String(lineaMatch.codigoLinea);
    }
    const selModo = document.getElementById('selFedemModoCalc');
    const inpMonto = document.getElementById('inpFedemMontoCalc');
    const inpCtas = document.getElementById('inpFedemCuotasCalc');
    const inpDni = document.getElementById('inpFedemAyudaDni');
    const inpCupo = document.getElementById('inpFedemAyudaCupo');
    if (selModo) selModo.value = 'neto_a_entregar';
    if (inpMonto && Number(monto) > 0) inpMonto.value = String(Math.round(Number(monto)));
    if (inpCtas) inpCtas.value = String(nCtas);
    if (inpDni && dni) inpDni.value = _soloDigitos(dni);
    if (inpCupo && Number(disponibleCuota) > 0) inpCupo.value = String(_round2(disponibleCuota));
    recalcularAyudaFedem();
    _toast(`🧮 Oferta de ${nCtas} cuotas cargada en el Calculador FEDEM.`);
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
    const esResultadoDni = esResultadoProcesadorDniFedemUi(renglones, cab);
    const pendientesAhora = esResultadoDni ? 0 : _contarPendientesEdit();
    const snap = _getAuditSnap();
    const previewMatch = autocompletarRenglonesDesdeAuditoriaUi(renglones, (snap && snap.conceptos) || [], snap);
    const faltantesAmmer = state.docAutoMatchInfo
      ? state.docAutoMatchInfo.conceptosAmmerFaltantes
      : (previewMatch ? previewMatch.conceptosAmmerFaltantes : []);
    const autoCount = previewMatch ? previewMatch.coincidencias.length : 0;
    const abrirAcordeon = pendientesAhora > 0 || state.docEditadosIdx.size > 0 || state.mostrarFormNuevoRenglon;
    const resumenDisp = extraerResumenDisponibleFedemUi(renglones);
    const alertasDocComb = extraerAlertasFedemUi([
      ...(Array.isArray(state.docAlertas) ? state.docAlertas : []),
      ...(resumenDisp.alertasValidacion || []).map((a) => ({
        nivel: /error|rechaz|bloque|sin disponible|supera|insuficiente|embargo|alerta|advertencia|atenci[oó]n/i.test(`${a.campo} ${a.valor}`) ? 'warning' : 'info',
        titulo: a.campo,
        mensaje: a.valor,
        bloqueante: false
      }))
    ]);
    const alertasDocHtml = _renderAlertasFedemHtml(alertasDocComb, {
      id: 'fedemDocAlertasBanner',
      titulo: '🔔 Avisos y Validaciones de FEDEM IA (no frenan el reproceso)'
    });
    const alertaProcesadorDniHtml = esResultadoDni
      ? `<div id="fedemDocProcesadorDniBanner" style="margin-bottom:12px;padding:11px 13px;border-radius:10px;border:1.5px solid #f59e0b;background:#fffbeb;color:#78350f;font-size:0.8rem;">
          <strong>⚠️ FEDEM analizó este archivo como DNI / Documento de Identidad (Alta de Afiliado), no como Recibo de Haberes.</strong>
          <div style="margin-top:4px;font-size:0.75rem;color:#92400e;">Por eso exige <code>fecha_nacimiento</code> y devuelve solo <code>numero_documento</code>, <code>nombre</code> y <code>apellido</code> sin haberes ni descuentos. Seleccioná un tipo de <strong>Recibo de Haberes</strong> en <strong>Clasificación / Tipo de Recibo</strong> y volvé a analizar el PDF.</div>
        </div>`
      : '';

    box.innerHTML = `
      <div style="border:1px solid var(--border-color,#cbd5e1);border-radius:12px;padding:14px;background:var(--bg-subtle,#f8fafc);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <h5 style="margin:0;font-size:0.9rem;font-weight:800;color:var(--text-main,#0f172a);">Resultado de Análisis IA — Transacción #${_esc(det.id_transaccion || 'Nueva')} (${renglones.length} renglones)</h5>
            ${esResultadoDni
              ? `<span id="badgeFedemProcesadorDni" style="font-size:0.72rem;font-weight:800;padding:2px 8px;border-radius:999px;background:#fef3c7;color:#92400e;border:1px solid #fcd34d;">⚠️ Procesado como DNI (no Recibo)</span>`
              : (pendientesAhora > 0
                ? `<span style="font-size:0.72rem;font-weight:800;padding:2px 8px;border-radius:999px;background:#fee2e2;color:#991b1b;">⚠️ ${pendientesAhora} ítem(s) sin código (MODIFIQUE)</span>`
                : `<span style="font-size:0.72rem;font-weight:800;padding:2px 8px;border-radius:999px;background:#dcfce7;color:#166534;">✅ Todos los ítems con código</span>`)}
            ${state.docAutoReprocesoInfo && state.docAutoReprocesoInfo.ok
              ? `<span id="badgeFedemAutoReprocesado" style="font-size:0.7rem;font-weight:800;padding:2px 8px;border-radius:999px;background:#d1fae5;color:#065f46;border:1px solid #6ee7b7;">Reprocesado vía Auditoría IA</span>`
              : (state.docAutoReprocesoInfo && !state.docAutoReprocesoInfo.ok
                ? `<span style="font-size:0.7rem;font-weight:800;padding:2px 8px;border-radius:999px;background:#fef3c7;color:#92400e;border:1px solid #fcd34d;">Auto-reproceso falló — reintentá abajo</span>`
                : '')}
            ${state.docSaneamientoInfo && state.docSaneamientoInfo.aplicado
              ? `<span id="badgeFedemSaneadoIafas" style="font-size:0.7rem;font-weight:800;padding:2px 8px;border-radius:999px;background:#ccfbf1;color:#115e59;border:1px solid #5eead4;">Pre-procesado IAFAS</span>`
              : ''}
            ${state.docCodigoReproceso ? `<span style="font-size:0.7rem;font-weight:700;padding:2px 8px;border-radius:999px;background:#e0f2fe;color:#075985;">Reproceso #${_esc(state.docCodigoReproceso)}</span>` : ''}
            ${alertasDocComb.length ? `<span style="font-size:0.7rem;font-weight:800;padding:2px 8px;border-radius:999px;background:#fef3c7;color:#92400e;border:1px solid #fcd34d;">${alertasDocComb.length} aviso(s) FEDEM</span>` : ''}
          </div>
          <button type="button" onclick="window.cerrarDetalleDocFedem && window.cerrarDetalleDocFedem()" style="min-height:30px;padding:0.2rem 0.6rem;border-radius:7px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.74rem;font-weight:700;cursor:pointer;">Cerrar</button>
        </div>

        ${alertaProcesadorDniHtml}

        ${state.docSaneamientoInfo && state.docSaneamientoInfo.aplicado ? `
          <div id="fedemSaneamientoIafasBanner" style="margin-bottom:12px;padding:10px 13px;border-radius:10px;border:1px solid #5eead4;background:#f0fdfa;color:#115e59;font-size:0.79rem;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div style="flex:1;min-width:220px;">
              <strong>🧹 ${_esc(state.docSaneamientoInfo.resumen || 'Pre-procesamiento IAFAS aplicado y enviado automáticamente a FEDEM')}</strong>
              ${Array.isArray(state.docSaneamientoInfo.items_cero_corregidos) && state.docSaneamientoInfo.items_cero_corregidos.length > 1
                ? `<div style="margin-top:4px;font-size:0.74rem;color:#0f766e;">${state.docSaneamientoInfo.items_cero_corregidos.map((it) => `• ${_esc(it)}`).join(' &nbsp; ')}</div>`
                : ''}
              <div style="margin-top:3px;font-size:0.72rem;color:#0f766e;">✅ Ya fue enviado y analizado automáticamente en FEDEM (no necesitás descargarlo ni resubirlo). El original del asociado queda intacto.</div>
            </div>
            ${state.docSaneamientoInfo.pdf_saneado_base64 ? `
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" onclick="window.verPdfSaneadoFedem && window.verPdfSaneadoFedem()" style="min-height:30px;padding:0.24rem 0.65rem;border-radius:8px;border:1px solid #14b8a6;background:#ffffff;color:#0f766e;font-size:0.72rem;font-weight:700;cursor:pointer;">Ver PDF enviado</button>
                <button type="button" onclick="window.descargarPdfSaneadoFedem && window.descargarPdfSaneadoFedem()" style="min-height:30px;padding:0.24rem 0.65rem;border-radius:8px;border:1px solid #14b8a6;background:#ffffff;color:#0f766e;font-size:0.72rem;font-weight:700;cursor:pointer;">Copia</button>
              </div>
            ` : ''}
          </div>
        ` : ''}

        ${state.docAutoReprocesoBackendInfo && state.docAutoReprocesoBackendInfo.ok ? `
          <div id="fedemAutoReprocesoBackendBanner" style="margin-bottom:12px;padding:10px 13px;border-radius:10px;border:1px solid #86efac;background:#f0fdf4;color:#166534;font-size:0.79rem;">
            <strong>Totales / ítems en cero reparados y reprocesados automáticamente en FEDEM:</strong>
            ${Array.isArray(state.docAutoReprocesoBackendInfo.correcciones) ? state.docAutoReprocesoBackendInfo.correcciones.map((c) => `<span>• ${_esc(c)}</span>`).join(' &nbsp; ') : ''}
            ${state.docAutoReprocesoBackendInfo.id_nuevo ? ` · Transacción recalculada <strong>#${_esc(state.docAutoReprocesoBackendInfo.id_nuevo)}</strong>` : ''}.
          </div>
        ` : (state.docAutoReprocesoBackendInfo && state.docAutoReprocesoBackendInfo.ok === false ? `
          <div id="fedemAutoReprocesoBackendBanner" style="margin-bottom:12px;padding:10px 13px;border-radius:10px;border:1px solid #fcd34d;background:#fffbeb;color:#92400e;font-size:0.79rem;">
            <strong>Se repararon valores en cero localmente, pero el auto-reproceso informó un aviso:</strong>
            ${_esc(state.docAutoReprocesoBackendInfo.error || 'Podés reprocesar manualmente abajo.')}
          </div>
        ` : '')}

        ${state.docAutoReprocesoInfo && state.docAutoReprocesoInfo.ok ? `
          <div id="fedemAutoReprocesoBanner" style="margin-bottom:12px;padding:10px 13px;border-radius:10px;border:1px solid #6ee7b7;background:#ecfdf5;color:#065f46;font-size:0.8rem;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div>
              <strong>Documento reprocesado automáticamente en FEDEM:</strong>
              se corrigieron <strong>${_esc(state.docAutoReprocesoInfo.autoCompletados)}</strong> campo(s) <code>(MODIFIQUE)</code> mediante <strong>"Auditoría IA"</strong>${state.docAutoReprocesoInfo.idNuevo ? ` · Nueva Transacción <strong>#${_esc(state.docAutoReprocesoInfo.idNuevo)}</strong>` : ''}${state.docAutoReprocesoInfo.pendientesDespues > 0 ? ` (quedan ${state.docAutoReprocesoInfo.pendientesDespues} pendiente(s) manuales)` : ' · Disponible y ofertas ya recalculados'}.
            </div>
          </div>
        ` : (state.docAutoReprocesoInfo && !state.docAutoReprocesoInfo.ok ? `
          <div id="fedemAutoReprocesoBanner" style="margin-bottom:12px;padding:10px 13px;border-radius:10px;border:1px solid #fcd34d;background:#fffbeb;color:#92400e;font-size:0.8rem;">
            <strong>⚠️ Se corrigieron ${_esc(state.docAutoReprocesoInfo.autoCompletados)} campo(s) <code>(MODIFIQUE)</code> mediante "Auditoría IA"</strong>, pero falló el reproceso automático en FEDEM (${_esc(state.docAutoReprocesoInfo.error || 'Error')}). Podés reintentar con <strong>"Reprocesar en FEDEM"</strong>.
          </div>
        ` : '')}

        ${alertasDocHtml}

        ${_renderResumenDisponibleFedemHtml(renglones, state.docDniDetalle || cab.numero_dni)}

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
              <button type="button" id="btnFedemAutoCompletarAuditoria" onclick="window.aplicarAutocompletadoAuditoriaFedem && window.aplicarAutocompletadoAuditoriaFedem()" style="min-height:36px;padding:0.38rem 0.85rem;border-radius:8px;border:none;background:#0369a1;color:#ffffff;font-size:0.78rem;font-weight:700;cursor:pointer;">Auto-completar códigos desde Auditoría IA${autoCount ? ` (${autoCount})` : ''}</button>
            ` : ''}
            <button type="button" onclick="window.toggleFormNuevoRenglonFedem && window.toggleFormNuevoRenglonFedem()" style="min-height:36px;padding:0.38rem 0.8rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.78rem;font-weight:700;cursor:pointer;">Agregar renglón</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${state.docEditadosIdx.size > 0 ? `<span style="font-size:0.74rem;font-weight:700;color:#0369a1;">${state.docEditadosIdx.size} renglón(es) modificado(s)</span>` : ''}
            <button type="button" id="btnFedemReprocesarDoc" onclick="window.pasoConfirmarReprocesarDocFedem && window.pasoConfirmarReprocesarDocFedem()" style="min-height:36px;padding:0.38rem 0.95rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.79rem;font-weight:800;cursor:pointer;">Reprocesar en FEDEM →</button>
          </div>
        </div>

        ${state.docAutoMatchInfo ? `
          <div style="margin-bottom:10px;padding:8px 10px;border-radius:8px;background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;font-size:0.76rem;font-weight:600;">
            Auto-completado aplicado: <strong>${state.docAutoMatchInfo.coincidencias.length}</strong> ítem(s) completados con código y descripción de Auditoría IA${state.docAutoMatchInfo.pendientesSinMatch ? ` · quedan <strong>${state.docAutoMatchInfo.pendientesSinMatch}</strong> sin coincidencia exacta (podés editarlos manualmente abajo)` : ' · ¡0 pendientes! Revisá y presioná "Reprocesar en FEDEM"'}.
          </div>
        ` : ''}

        ${state.mostrarFormNuevoRenglon ? `
          <div style="margin-bottom:10px;padding:12px;border-radius:10px;border:1px solid #0284c7;background:var(--bg-surface,#ffffff);">
            <div style="font-size:0.78rem;font-weight:800;margin-bottom:8px;color:var(--text-main,#0f172a);">Agregar renglón al documento para reproceso</div>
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

  function _syncFedemDocFiltroDni(val) {
    state.docFiltroDni = _soloDigitos(val);
  }

  function _syncFedemDualAuditoria(checked) {
    state.docDualAuditoria = Boolean(checked);
  }

  function _syncFedemTipoOp(val) {
    state.docTipoOpSel = String(val || '');
  }

  function editarRenglonDocFedem(idx, field, value) {
    const r = state.docRenglonesEdit[idx];
    if (!r) return;
    r[field] = String(value == null ? '' : value).trim();
    r.marca = 0;
    state.docEditadosIdx.add(idx);
    _renderDetalleDoc();
  }

  async function aplicarAutocompletadoAuditoriaFedem() {
    const snap = _getAuditSnap();
    const conceptos = (snap && Array.isArray(snap.conceptos)) ? snap.conceptos : [];
    const pendientesAntes = _contarPendientesEdit();
    const res = autocompletarRenglonesDesdeAuditoriaUi(state.docRenglonesEdit, conceptos, snap);
    state.docRenglonesEdit = res.renglonesActualizados;
    res.indicesAutocompletados.forEach((i) => state.docEditadosIdx.add(i));
    state.docAutoMatchInfo = res;
    _renderDetalleDoc();
    const autoCompletados = res.coincidencias.length;
    if (autoCompletados <= 0) {
      _toast('No se encontraron coincidencias nuevas por importe con Auditoría IA (podés editar o agregar renglones manualmente).');
      return;
    }
    const codOrig = state.docCodigoOriginal || (document.getElementById('selFedemDocTipo')?.value || '');
    const dni = state.docDniDetalle || state.docDniInput || '';
    if (debeAutoreprocesarDocFedemUi({
      pendientesIniciales: pendientesAntes,
      autoCompletados,
      puedeReprocesar: state.docPuedeReprocesar,
      codigoOriginal: codOrig
    })) {
      const btn = document.getElementById('btnFedemAutoCompletarAuditoria');
      if (btn) { btn.disabled = true; btn.textContent = `⏳ Auto-reprocesando ${autoCompletados} ítem(s) en FEDEM...`; }
      try {
        const resReproc = await _ejecutarReprocesoDocFedem({ codOrig, dni });
        _sincronizarEstadoDetalleDoc(resReproc, codOrig, dni);
        state.docAutoReprocesoInfo = {
          ok: true,
          autoCompletados,
          idOrigen: resReproc.id_transaccion_origen || null,
          idNuevo: resReproc.id_transaccion || null,
          pendientesAntes,
          pendientesDespues: _contarPendientesEdit()
        };
        _renderDetalleDoc();
        _toast(`✅ ${autoCompletados} ítem(s) (MODIFIQUE) completados y auto-reprocesados en FEDEM → Transacción #${resReproc.id_transaccion || 'OK'}.`);
        listarDocsFedem(dni || undefined);
      } catch (err) {
        state.docAutoReprocesoInfo = { ok: false, autoCompletados, error: (err && err.message) || 'Error' };
        _renderDetalleDoc();
        _toast(`⚠️ ${autoCompletados} ítem(s) completados, pero falló el reproceso automático: ${(err && err.message) || 'Error'}. Podés presionar "🔄 Reprocesar en FEDEM".`);
      } finally {
        if (btn) { btn.disabled = false; }
      }
      return;
    }
    _toast(`✨ ${autoCompletados} código(s) completados desde Auditoría IA. Revisá y presioná "Reprocesar en FEDEM".`);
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
      <div style="font-weight:800;font-size:0.86rem;">Paso 2 de 2 — Confirmar Reprocesamiento en FEDEM GyA</div>
      <div style="font-size:0.79rem;margin-top:4px;">
        Transacción origen <strong>#${_esc(state.docIdOrigen || '—')}</strong> · Script <strong>${_esc(codOrig)}</strong>${state.docCodigoReproceso ? ` · Reproceso <strong>#${_esc(state.docCodigoReproceso)}</strong>` : ''} ·
        <strong>${state.docRenglonesEdit.length}</strong> renglones (${state.docEditadosIdx.size} editados/agregados${pend ? `, ⚠️ ${pend} aún pendientes` : ', 0 pendientes'}).
        FEDEM generará una nueva transacción recalculada con disponible y propuestas actualizadas.
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
        <button type="button" onclick="document.getElementById('fedemDocReprocesarConfirm').style.display='none'" style="min-height:34px;padding:0.3rem 0.75rem;border-radius:8px;border:1px solid #d97706;background:#ffffff;color:#78350f;font-size:0.78rem;font-weight:700;cursor:pointer;">Cancelar</button>
        <button type="button" id="btnFedemConfirmReprocesar" onclick="window.confirmarReprocesarDocFedem && window.confirmarReprocesarDocFedem()" style="min-height:34px;padding:0.3rem 0.9rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.78rem;font-weight:800;cursor:pointer;">✅ Confirmar y Reprocesar en FEDEM</button>
      </div>
    `;
  }

  async function _ejecutarReprocesoDocFedem(opts) {
    const codOrig = (opts && opts.codOrig) || state.docCodigoOriginal || (document.getElementById('selFedemDocTipo')?.value || '');
    const dni = (opts && opts.dni) || state.docDniDetalle || state.docDniInput || null;
    return _apiFedem('/documentos/reprocesar', {
      method: 'POST',
      body: JSON.stringify({
        documentoReprocesar: state.docRenglonesEdit,
        codigoOriginal: codOrig,
        codigoReprocesar: state.docCodigoReproceso || null,
        dni: dni || null,
        idTransaccionOrigen: state.docIdOrigen || null,
        vincularArchivo: true,
        confirmado: true
      })
    }, 90000);
  }

  async function confirmarReprocesarDocFedem() {
    const codOrig = state.docCodigoOriginal || (document.getElementById('selFedemDocTipo')?.value || '');
    const btn = document.getElementById('btnFedemConfirmReprocesar');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Reprocesando en FEDEM...'; }
    try {
      const res = await _ejecutarReprocesoDocFedem({ codOrig, dni: state.docDniDetalle || state.docDniInput || null });
      _sincronizarEstadoDetalleDoc(res, codOrig, state.docDniDetalle);
      const box = document.getElementById('fedemDocReprocesarConfirm');
      if (box) box.style.display = 'none';
      _renderDetalleDoc();
      const sufAviso = state.docAlertas.length ? ` · 🔔 ${state.docAlertas.length} aviso(s) de FEDEM` : '';
      _toast(`✅ Documento reprocesado en FEDEM → Nueva Transacción #${res.id_transaccion || 'OK'} (${res.pendientes_modificar || 0} pendientes)${sufAviso}.`);
      listarDocsFedem(state.docDniDetalle || undefined);
    } catch (err) {
      _toast('❌ Error reprocesando documento en FEDEM: ' + ((err && err.message) || 'Error'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '✅ Confirmar y Reprocesar en FEDEM'; }
    }
  }

  function _syncFedemDocInfoAdicional(val) {
    state.docInfoAdicional = String(val == null ? '' : val).slice(0, 250);
  }

  async function cargarCatalogoYDocsFedem() {
    state.docsCatalogoError = '';
    try {
      const [cat, lista] = await Promise.all([
        _apiFedem('/documentos/catalogo?es_refinanciacion=false'),
        _apiFedem('/documentos/listar', { method: 'POST', body: JSON.stringify({ cantidad: 30, inicio: 0 }) })
      ]);
      state.tiposDocumento = Array.isArray(cat.tipos_documento) ? cat.tipos_documento : [];
      state.tiposOperacion = Array.isArray(cat.tipos_operacion) ? cat.tipos_operacion : [];
      state.docMaxBytesIa = (cat && Number(cat.max_bytes_archivo_ia) > 0) ? Number(cat.max_bytes_archivo_ia) : null;
      state.docsCatalogoAlertas = Array.isArray(cat.alertas) ? cat.alertas : [];
      state.docsLista = Array.isArray(lista.items) ? lista.items : [];
      state.docsTotal = Number(lista.total || state.docsLista.length);
      state.docsCatalogoCargado = true;
      state.docsCatalogoError = '';
      const tiposRecibo = filtrarTiposReciboFedemUi(state.tiposDocumento);
      const selActualValida = state.docTipoSel && tiposRecibo.some((t) => String(t.codigo) === String(state.docTipoSel));
      if (state.pendienteImportarAuditoria && _getAuditSnap()) {
        const sug = sugerirTipoDocFedemDesdeAuditoria(tiposRecibo, _getAuditSnap());
        if (sug) state.docTipoSel = sug;
        state.pendienteImportarAuditoria = false;
      } else if (!selActualValida && tiposRecibo.length) {
        const sug = sugerirTipoDocFedemDesdeAuditoria(tiposRecibo, _getAuditSnap());
        if (sug) state.docTipoSel = sug;
      }
      _renderSubtabDocumentos();
    } catch (err) {
      const msg = (err && err.message) || 'Error cargando catálogo de Documentos IA FEDEM';
      state.docsCatalogoError = msg;
      _renderSubtabDocumentos();
      _toast('❌ Error cargando Documentos IA FEDEM: ' + msg);
    }
  }

  async function listarDocsFedem(dniOverride) {
    const inp = document.getElementById('inpFedemDocsFiltroDni');
    const dni = _soloDigitos(dniOverride !== undefined ? dniOverride : (inp ? inp.value : state.docFiltroDni));
    state.docFiltroDni = dni;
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
      state.archivoBytes = 0;
      if (info) info.textContent = 'Ningún archivo seleccionado.';
      return;
    }
    if (state.docMaxBytesIa && file.size > state.docMaxBytesIa) {
      const maxMb = (state.docMaxBytesIa / 1000000).toFixed(2);
      state.archivoB64 = '';
      state.archivoNombre = '';
      state.archivoBytes = 0;
      if (inputEl) inputEl.value = '';
      if (info) info.textContent = `⛔ El archivo supera el tamaño máximo permitido por FEDEM (${maxMb} MB).`;
      _toast(`⛔ El archivo supera el tamaño máximo permitido por FEDEM (${maxMb} MB).`);
      return;
    }
    state.archivoNombre = file.name;
    state.archivoMime = file.type || 'application/pdf';
    state.archivoBytes = Number(file.size || 0);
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
    box.innerHTML = '<div style="font-size:0.76rem;color:var(--text-muted,#475569);">Consultando préstamos refinanciables...</div>';
    try {
      const data = await _apiFedem(`/documentos/refinanciables/${encodeURIComponent(dni)}`);
      state.prestamosRefinanciables = Array.isArray(data.prestamos) ? data.prestamos : [];
      box.innerHTML = state.prestamosRefinanciables.length
        ? `<div style="font-size:0.76rem;padding:8px;border-radius:8px;background:var(--bg-subtle,#f8fafc);border:1px solid var(--border-color,#e2e8f0);"><strong>Préstamos refinanciables (máx. 20 · misma mutual):</strong><br/>${state.prestamosRefinanciables.map((p) => {
            const idP = p.idConvenioPago || p.IdConvenioPago || '';
            const codM = p.codigoMutual || p.CodigoMutual || '';
            const lbl = p.label || p.descripcion || (p.nombreMutual ? `${p.nombreMutual}` : '');
            return `<label style="display:block;margin-top:4px;"><input type="checkbox" class="chk-fedem-refi-item" value="${_esc(idP)}" data-mutual="${_esc(codM)}"/> #${_esc(idP)} — ${_esc(lbl)}</label>`;
          }).join('')}</div>`
        : '<div style="font-size:0.76rem;color:var(--text-muted,#64748b);">No se encontraron préstamos refinanciables para este DNI.</div>';
    } catch (err) {
      box.innerHTML = `<div style="font-size:0.76rem;color:#b91c1c;">⚠️ ${_esc((err && err.message) || 'Error')}</div>`;
    }
  }

  function toggleNotifDocLeidasFedem(checked) {
    state.docNotifLeidas = Boolean(checked);
    const btn = document.getElementById('btnFedemConfirmAnalizar');
    if (btn) {
      const req = Array.isArray(state.docNotifPrevias) && state.docNotifPrevias.length > 0;
      btn.disabled = req && !state.docNotifLeidas;
      btn.style.opacity = btn.disabled ? '0.55' : '1';
      btn.style.cursor = btn.disabled ? 'not-allowed' : 'pointer';
    }
  }

  async function pasoConfirmarAnalizarDocFedem() {
    const dni = _soloDigitos(document.getElementById('inpFedemDocDni')?.value || state.docDniInput);
    const sel = document.getElementById('selFedemDocTipo');
    const cod = sel ? sel.value : state.docTipoSel;
    const desc = sel && sel.selectedOptions && sel.selectedOptions[0] ? sel.selectedOptions[0].textContent : cod;
    const esRefi = Boolean(document.getElementById('chkFedemDocRefi')?.checked);
    if (!dni) { _toast('Ingresá el DNI del asociado.'); return; }
    if (!cod) { _toast('Seleccioná el tipo de recibo.'); return; }
    if (!state.archivoB64) { _toast('Adjuntá un archivo PDF o imagen del recibo.'); return; }
    if (state.docMaxBytesIa && state.archivoBytes > state.docMaxBytesIa) {
      const maxMb = (state.docMaxBytesIa / 1000000).toFixed(2);
      _toast(`⛔ El archivo supera el tamaño máximo permitido por FEDEM (${maxMb} MB).`);
      return;
    }
    if (esRefi) {
      const refiEls = Array.from(document.querySelectorAll('.chk-fedem-refi-item:checked'));
      if (refiEls.length > 20) {
        _toast('⛔ FEDEM permite refinanciar como máximo 20 préstamos a la vez.');
        return;
      }
      const mutuales = refiEls.map((el) => String(el.getAttribute('data-mutual') || '').trim()).filter(Boolean);
      if (mutuales.length > 1 && mutuales.some((m) => m !== mutuales[0])) {
        _toast('⛔ Los préstamos a refinanciar tienen que ser todos de la misma mutual.');
        return;
      }
    }
    const infoAdic = String(document.getElementById('inpFedemDocInfoAdicional')?.value ?? state.docInfoAdicional ?? '').trim();
    state.docInfoAdicional = infoAdic;
    const box = document.getElementById('fedemDocAnalizarConfirm');
    if (!box) return;
    state.docNotifPrevias = [];
    state.docNotifLeidas = false;
    box.style.display = 'block';
    box.innerHTML = `
      <div style="font-weight:800;font-size:0.84rem;">Verificando notificaciones previas en FEDEM...</div>
      <div style="font-size:0.77rem;margin-top:4px;">DNI <strong class="tabular-nums">${_esc(dni)}</strong> · Tipo: <strong>${_esc(desc)}</strong></div>
    `;

    let notificaciones = [];
    let avisoConsulta = '';
    try {
      const resNotif = await _apiFedem('/documentos/notificaciones', {
        method: 'POST',
        body: JSON.stringify({
          dni,
          codigoTipoDoc: cod,
          esRefinanciacion: esRefi,
          infoAdicional: infoAdic || null
        })
      }, 25000);
      if (resNotif && Array.isArray(resNotif.notificaciones)) {
        notificaciones = resNotif.notificaciones.filter((x) => typeof x === 'string' && x.trim());
      }
    } catch (errNotif) {
      avisoConsulta = (errNotif && errNotif.message) ? String(errNotif.message) : '';
    }

    state.docNotifPrevias = notificaciones;
    state.docNotifLeidas = notificaciones.length === 0;
    const reqCheck = notificaciones.length > 0;
    const notifHtml = reqCheck ? `
      <div id="fedemNotifDocPreviasBox" style="margin-top:10px;padding:10px 12px;border-radius:9px;border:1px solid #f59e0b;background:#ffffff;color:#78350f;">
        <div style="font-weight:800;font-size:0.81rem;margin-bottom:6px;">🔔 Notificaciones de FEDEM para DNI ${_esc(dni)} (${notificaciones.length})</div>
        <ol style="margin:0 0 8px;padding-left:20px;font-size:0.79rem;display:flex;flex-direction:column;gap:4px;">
          ${notificaciones.map((n) => `<li><strong>${_esc(n)}</strong></li>`).join('')}
        </ol>
        <label style="display:inline-flex;align-items:center;gap:7px;font-size:0.79rem;font-weight:800;color:#92400e;cursor:pointer;">
          <input type="checkbox" id="chkFedemNotifDocLeidas" onchange="window.toggleNotifDocLeidasFedem && window.toggleNotifDocLeidasFedem(this.checked)"/>
          Leí las notificaciones
        </label>
      </div>
    ` : (avisoConsulta ? `<div style="margin-top:6px;font-size:0.73rem;color:#92400e;">ℹ️ No se pudieron consultar notificaciones previas (${_esc(avisoConsulta)}). Podés continuar normalmente.</div>` : '');

    box.innerHTML = `
      <div style="font-weight:800;font-size:0.86rem;">Paso 2 de 2 — Confirmar Envío a Motor IA de FEDEM</div>
      <div style="font-size:0.8rem;margin-top:4px;">DNI <strong class="tabular-nums">${_esc(dni)}</strong> · Tipo: <strong>${_esc(desc)}</strong> · Archivo: <strong>${_esc(state.archivoNombre)}</strong>${infoAdic ? ` · Obs.: <strong>${_esc(infoAdic)}</strong>` : ''}</div>
      ${notifHtml}
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
        <button type="button" onclick="document.getElementById('fedemDocAnalizarConfirm').style.display='none'" style="min-height:34px;padding:0.3rem 0.75rem;border-radius:8px;border:1px solid #d97706;background:#ffffff;color:#78350f;font-size:0.78rem;font-weight:700;cursor:pointer;">Cancelar</button>
        <button type="button" id="btnFedemConfirmAnalizar" ${reqCheck ? 'disabled' : ''} onclick="window.confirmarAnalizarDocFedem && window.confirmarAnalizarDocFedem()" style="min-height:34px;padding:0.3rem 0.9rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.78rem;font-weight:800;cursor:${reqCheck ? 'not-allowed' : 'pointer'};opacity:${reqCheck ? '0.55' : '1'};">✅ Confirmar y Analizar en FEDEM</button>
      </div>
    `;
  }

  async function _analizarEnAuditoriaIaAmmer(dni) {
    const raw = String(state.archivoB64 || '').trim();
    if (!raw) return null;
    // Si ya tenemos en memoria el análisis exacto de este mismo archivo, reutilizar sin re-consumir cuota IA
    const prev = _getAuditSnap();
    if (prev && prev.archivo && prev.archivo.dataUrl === raw && Array.isArray(prev.conceptos) && prev.conceptos.length > 0) {
      return prev;
    }
    const pureB64 = raw.includes(',') ? (raw.split(',', 2)[1] || '').trim() : raw;
    const fname = state.archivoNombre || `recibo_${dni || 'asociado'}.pdf`;
    const mime = state.archivoMime || 'application/pdf';
    const url = (typeof global.AUDITOR_API_URL === 'string' && global.AUDITOR_API_URL.startsWith('http'))
      ? global.AUDITOR_API_URL
      : `${_apiBase()}/api/auditar-recibo`;
    const body = {
      archivos: [{
        nombre: fname,
        fileName: fname,
        nombreArchivo: fname,
        mimeType: mime,
        tipoMime: mime,
        base64: pureB64,
        fileBase64: pureB64,
        base64Archivo: pureB64
      }],
      fileBase64: pureB64,
      base64Archivo: pureB64,
      base64: pureB64,
      fileName: fname,
      nombreArchivo: fname,
      mimeType: mime,
      tipoMime: mime
    };
    const fetcher = typeof global.fetchConTimeout === 'function'
      ? (u, o) => global.fetchConTimeout(u, o, 90000)
      : (u, o) => fetch(u, o);
    const resp = await fetcher(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await resp.json().catch(() => null);
    if (!resp.ok || !data) return null;
    const snap = normalizarSnapshotAuditoriaDesdeApi(data, { dni, nombre: fname, mimeType: mime, dataUrl: raw });
    if (snap) {
      global._ultimoReciboAuditoriaIA = snap;
    }
    return snap;
  }

  async function confirmarAnalizarDocFedem() {
    const dni = _soloDigitos(document.getElementById('inpFedemDocDni')?.value || state.docDniInput);
    const sel = document.getElementById('selFedemDocTipo');
    const cod = sel ? sel.value : state.docTipoSel;
    const idProc = sel && sel.selectedOptions && sel.selectedOptions[0] ? sel.selectedOptions[0].getAttribute('data-proc') : null;
    const esRefi = Boolean(document.getElementById('chkFedemDocRefi')?.checked);
    const infoAdic = String(document.getElementById('inpFedemDocInfoAdicional')?.value ?? state.docInfoAdicional ?? '').trim();
    state.docInfoAdicional = infoAdic;
    const usarDualAmmer = document.getElementById('chkFedemDualAuditoria')
      ? Boolean(document.getElementById('chkFedemDualAuditoria').checked)
      : true;
    const usarSanearIafas = document.getElementById('chkFedemSanearIafas')
      ? Boolean(document.getElementById('chkFedemSanearIafas').checked)
      : Boolean(state.docSanearIafas);
    state.docSanearIafas = usarSanearIafas;
    const prestamosRefi = Array.from(document.querySelectorAll('.chk-fedem-refi-item:checked')).map((el) => el.value).filter(Boolean);
    const btn = document.getElementById('btnFedemConfirmAnalizar');
    if (btn) {
      btn.disabled = true;
      btn.textContent = usarDualAmmer
        ? '⏳ Analizando en FEDEM IA + Auditoría IA (AMMER)...'
        : '⏳ Analizando en FEDEM IA...';
    }
    try {
      const promFedem = _apiFedem('/documentos/analizar', {
        method: 'POST',
        body: JSON.stringify({
          dni,
          codigoTipoDoc: cod,
          imageBase64: state.archivoB64,
          mimeType: state.archivoMime,
          idProcesador: idProc || null,
          esRefinanciacion: esRefi,
          prestamosRefinanciar: prestamosRefi.length ? prestamosRefi : null,
          filename: state.archivoNombre || null,
          infoAdicional: infoAdic || null,
          sanearIafasAuto: usarSanearIafas,
          confirmado: true
        })
      }, 95000);
      const promAmmer = usarDualAmmer
        ? _analizarEnAuditoriaIaAmmer(dni).catch((e) => { console.warn('[FEDEM Dual IA]', e); return null; })
        : Promise.resolve(null);

      const [res, snapAmmer] = await Promise.all([promFedem, promAmmer]);
      _sincronizarEstadoDetalleDoc(res, cod, dni);
      state.docSaneamientoInfo = (res && res.saneamiento_pdf && res.saneamiento_pdf.aplicado)
        ? res.saneamiento_pdf
        : null;
      state.docAutoReprocesoBackendInfo = (res && res.auto_reproceso_backend)
        ? res.auto_reproceso_backend
        : null;

      // Si quedaron ítems pendientes (MODIFIQUE, 0,00 o totales de cabecera en 0), auto-completar y reprocesar automáticamente en FEDEM
      let autoCompletados = 0;
      let autoReprocesadoOk = false;
      let autoReprocesoErr = '';
      const pendientesAntes = _contarPendientesEdit();
      const snapFinal = snapAmmer || _getAuditSnap();
      const conceptosAmmer = (snapFinal && Array.isArray(snapFinal.conceptos)) ? snapFinal.conceptos : [];
      if (pendientesAntes > 0) {
        const auto = autocompletarRenglonesDesdeAuditoriaUi(state.docRenglonesEdit, conceptosAmmer, snapFinal);
        state.docRenglonesEdit = auto.renglonesActualizados;
        auto.indicesAutocompletados.forEach((i) => state.docEditadosIdx.add(i));
        state.docAutoMatchInfo = auto;
        autoCompletados = auto.coincidencias.length;

        const codOrigReproc = state.docCodigoOriginal || cod;
        if (debeAutoreprocesarDocFedemUi({
          pendientesIniciales: pendientesAntes,
          autoCompletados,
          puedeReprocesar: state.docPuedeReprocesar,
          codigoOriginal: codOrigReproc
        })) {
          if (btn) {
            btn.textContent = `⏳ Auto-reprocesando ${autoCompletados} campo(s) corregidos en FEDEM...`;
          }
          try {
            const alertasPrevias = Array.isArray(state.docAlertas) ? state.docAlertas.slice() : [];
            const resReproc = await _ejecutarReprocesoDocFedem({ codOrig: codOrigReproc, dni });
            _sincronizarEstadoDetalleDoc(resReproc, codOrigReproc, dni);
            if (alertasPrevias.length) {
              state.docAlertas = extraerAlertasFedemUi([...alertasPrevias, ...state.docAlertas]);
            }
            state.docAutoReprocesoInfo = {
              ok: true,
              autoCompletados,
              idOrigen: res.id_transaccion || null,
              idNuevo: resReproc.id_transaccion || null,
              pendientesAntes,
              pendientesDespues: _contarPendientesEdit()
            };
            autoReprocesadoOk = true;
          } catch (errReproc) {
            autoReprocesoErr = (errReproc && errReproc.message) || 'Error';
            state.docAutoReprocesoInfo = {
              ok: false,
              autoCompletados,
              error: autoReprocesoErr
            };
          }
        }
      }

      const box = document.getElementById('fedemDocAnalizarConfirm');
      if (box) box.style.display = 'none';
      _renderSubtabDocumentos();
      const sufAlertas = state.docAlertas.length ? ` · 🔔 ${state.docAlertas.length} aviso(s) de FEDEM` : '';
      if (autoReprocesadoOk) {
        _toast(`🔄 Documento reprocesado automáticamente en FEDEM: se corrigieron ${autoCompletados} campo(s) mediante "Auditoría IA"${sufAlertas}.`);
      } else if (autoCompletados > 0 && autoReprocesoErr) {
        _toast(`⚠️ Se corrigieron ${autoCompletados} campo(s) mediante "Auditoría IA", pero falló el reproceso automático (${autoReprocesoErr}). Podés presionar "🔄 Reprocesar en FEDEM".`);
      } else if (autoCompletados > 0) {
        _toast(`✅ Recibo analizado en FEDEM + Auditoría IA: ${autoCompletados} ítem(s) (MODIFIQUE) auto-completados y listos para Reprocesar${sufAlertas}.`);
      } else if (snapAmmer) {
        _toast(`✅ Recibo analizado en FEDEM IA + Auditoría IA (${res.total_renglones || 0} renglones · comparador listo)${sufAlertas}.`);
      } else {
        _toast(`✅ Recibo analizado en FEDEM IA (${res.total_renglones || 0} renglones${res.pendientes_modificar ? `, ${res.pendientes_modificar} pendientes` : ''})${sufAlertas}.`);
      }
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
      <div style="font-weight:800;font-size:0.84rem;">Paso 2 de 2 — Confirmar Procesamiento en FEDEM</div>
      <div style="font-size:0.78rem;margin-top:4px;">Se procesarán <strong>${state.docsSeleccionados.size}</strong> documento(s) con la operación <strong>${_esc(opTxt)}</strong>.</div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px;">
        <button type="button" onclick="document.getElementById('fedemDocProcesarConfirm').style.display='none'" style="min-height:32px;padding:0.25rem 0.7rem;border-radius:7px;border:1px solid #d97706;background:#ffffff;color:#78350f;font-size:0.76rem;font-weight:700;cursor:pointer;">Cancelar</button>
        <button type="button" id="btnFedemConfirmProc" onclick="window.confirmarProcesarDocsFedem && window.confirmarProcesarDocsFedem()" style="min-height:32px;padding:0.25rem 0.85rem;border-radius:7px;border:none;background:#135596;color:#ffffff;font-size:0.76rem;font-weight:800;cursor:pointer;">✅ Confirmar Procesamiento</button>
      </div>
    `;
  }

  async function confirmarProcesarDocsFedem() {
    const selOp = document.getElementById('selFedemTipoOp');
    const codOp = selOp ? selOp.value : (state.docTipoOpSel || '58');
    state.docTipoOpSel = codOp;
    const docs = Array.from(state.docsSeleccionados.values());
    const btn = document.getElementById('btnFedemConfirmProc');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Procesando...'; }
    try {
      const res = await _apiFedem('/documentos/procesar', {
        method: 'POST',
        body: JSON.stringify({ codigoConsulta: codOp, documentosSeleccionados: docs, confirmado: true })
      }, 90000);
      const ok = res && res.ok !== false;
      const esWarn = Boolean(res && res.es_warning);
      const alertas = extraerAlertasFedemUi(res);
      const msg = String(
        (res && res.mensaje) ||
        (res && typeof res.resultado === 'string' ? res.resultado : '') ||
        (ok ? 'Documentos procesados correctamente en FEDEM.' : 'FEDEM rechazó el procesamiento de documentos.')
      ).trim();
      state.docProcesarResultado = { ok, es_warning: esWarn, mensaje: msg, alertas };
      if (ok) state.docsSeleccionados.clear();
      const box = document.getElementById('fedemDocProcesarConfirm');
      if (box) box.style.display = 'none';
      if (!ok) _toast('⛔ ' + msg.slice(0, 160));
      else if (esWarn || alertas.length) _toast('⚠️ Documentos procesados con avisos de FEDEM: ' + msg.slice(0, 140));
      else _toast('✅ Documentos procesados en FEDEM: ' + msg.slice(0, 140));
      _renderSubtabDocumentos();
    } catch (err) {
      const errMsg = (err && err.message) || 'Error';
      state.docProcesarResultado = { ok: false, es_warning: false, mensaje: errMsg, alertas: [] };
      _renderDocProcesarResultado();
      _toast('❌ Error procesando documentos: ' + errMsg);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '✅ Confirmar Procesamiento'; }
    }
  }

  // --------------------------------------------------------------------------
  // SUB-TAB 3: CALCULADOR AYUDA ECONÓMICA Y ALTA DE CONVENIO
  // --------------------------------------------------------------------------
  function _buildLineasAyudaOptgroups(lineas, activa) {
    if (!Array.isArray(lineas) || !lineas.length) {
      return state.lineasError
        ? '<option value="">Error cargando líneas desde FEDEM (tocá Reintentar)</option>'
        : '<option value="">Cargando líneas activas de Mutual Modelo...</option>';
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
    const errorLineasHtml = _renderErrorBannerFedem(
      state.lineasError,
      'window.cargarLineasAyudaFedem && window.cargarLineasAyudaFedem()',
      'fedemAyudasErrorBanner'
    );

    const inpSt = 'width:100%;min-height:38px;padding:0.4rem 0.58rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.82rem;box-sizing:border-box;';
    const lblSt = 'display:block;font-size:0.72rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    const modoAct = String(state.ayudaModo || 'neto_a_entregar');
    const montoAct = String(state.ayudaMonto != null && state.ayudaMonto !== '' ? state.ayudaMonto : '500000');
    const cuotasAct = String(state.ayudaCuotas != null && state.ayudaCuotas !== '' ? state.ayudaCuotas : '12');
    const cupoAct = String(state.ayudaCupo != null && state.ayudaCupo !== '' ? state.ayudaCupo : '0');

    pan.innerHTML = `
      ${errorLineasHtml}
      <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:14px;padding:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <h4 style="margin:0;font-size:0.95rem;font-weight:800;color:var(--text-main,#0f172a);">Calculador de Ayuda Económica — Líneas Reales Mutual Modelo (${state.lineas.length})</h4>
          <button type="button" onclick="window.cargarLineasAyudaFedem && window.cargarLineasAyudaFedem()" style="min-height:34px;padding:0.35rem 0.8rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.76rem;font-weight:700;cursor:pointer;">Recargar Tasas FEDEM</button>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;">
          <div style="flex:2.4 1 240px;min-width:220px;">
            <label for="selFedemLineaAyuda" style="${lblSt}" title="Línea de Ayuda Económica (FEDEM Mutual Modelo) agrupada por cuotas">Línea de Ayuda (agrupada por cuotas)</label>
            <select id="selFedemLineaAyuda" onchange="window.recalcularAyudaFedem && window.recalcularAyudaFedem()" style="${inpSt}">${lineasOpts}</select>
          </div>
          <div style="flex:1.1 1 130px;min-width:120px;">
            <label for="selFedemModoCalc" style="${lblSt}">Calcular en base a</label>
            <select id="selFedemModoCalc" onchange="window.recalcularAyudaFedem && window.recalcularAyudaFedem()" style="${inpSt}">
              <option value="neto_a_entregar" ${modoAct === 'neto_a_entregar' ? 'selected' : ''}>Neto a Entregar ($)</option>
              <option value="capital" ${modoAct === 'capital' ? 'selected' : ''}>Capital Original ($)</option>
              <option value="valor_cuota" ${modoAct === 'valor_cuota' ? 'selected' : ''}>Valor de Cuota ($)</option>
            </select>
          </div>
          <div style="flex:1 1 115px;min-width:105px;">
            <label for="inpFedemMontoCalc" style="${lblSt}">Monto ($)</label>
            <input type="number" id="inpFedemMontoCalc" class="tabular-nums" min="1" step="100" value="${_esc(montoAct)}" oninput="window.recalcularAyudaFedem && window.recalcularAyudaFedem()" style="${inpSt}"/>
          </div>
          <div style="flex:0.65 1 78px;min-width:72px;">
            <label for="inpFedemCuotasCalc" style="${lblSt}">Cuotas</label>
            <input type="number" id="inpFedemCuotasCalc" class="tabular-nums" min="1" max="120" step="1" value="${_esc(cuotasAct)}" oninput="window.recalcularAyudaFedem && window.recalcularAyudaFedem()" style="${inpSt}"/>
          </div>
          <div style="flex:1 1 130px;min-width:115px;">
            <label for="inpFedemAyudaDni" style="${lblSt}" title="DNI Asociado (para crear convenio)">DNI Asociado</label>
            <input type="text" id="inpFedemAyudaDni" class="tabular-nums" inputmode="numeric" value="${_esc((state.asociadoActual && state.asociadoActual.documento) || '')}" placeholder="Ingresá DNI sin puntos" style="${inpSt}"/>
          </div>
          <div style="flex:1 1 120px;min-width:110px;">
            <label for="inpFedemAyudaCupo" style="${lblSt}" title="Cupo Disponible ($ opcional)">Cupo Disp. ($ opc.)</label>
            <input type="number" id="inpFedemAyudaCupo" class="tabular-nums" min="0" step="100" value="${_esc(cupoAct)}" oninput="window.recalcularAyudaFedem && window.recalcularAyudaFedem()" style="${inpSt}"/>
          </div>
        </div>

        <div id="fedemAyudaResultadoBox" style="margin-top:14px;"></div>

        <div id="fedemAyudaFeedback" style="display:none;margin-top:12px;padding:10px 12px;border-radius:10px;font-size:0.82rem;font-weight:700;"></div>
        <div id="fedemAyudaConfirmBox" style="display:none;margin-top:12px;padding:14px;border-radius:12px;border:2px solid #f59e0b;background:#fffbeb;color:#78350f;"></div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:14px;padding-top:12px;border-top:1px solid var(--border-color,#e2e8f0);">
          <button type="button" id="btnFedemValidarConv" onclick="window.validarConvenioFedem && window.validarConvenioFedem()" style="min-height:38px;padding:0.45rem 0.95rem;border-radius:9px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;font-weight:700;cursor:pointer;">Validar Convenio en FEDEM</button>
          <button type="button" onclick="window.pasoConfirmarCrearConvenioFedem && window.pasoConfirmarCrearConvenioFedem()" style="min-height:38px;padding:0.45rem 1.05rem;border-radius:9px;border:none;background:#135596;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;">✅ Revisar y Crear Convenio en FEDEM →</button>
        </div>
      </div>
    `;
    recalcularAyudaFedem();
  }

  async function cargarLineasAyudaFedem() {
    state.lineasError = '';
    try {
      const asoc = state.asociadoActual;
      const dp = state.ficha360 && state.ficha360.datos_principales;
      const codCli = (asoc && asoc.codigo_cliente) || (state.ficha360 && state.ficha360.codigo_cliente) || '';
      const codClas = (dp && dp.codigoClasificacion) || (asoc && asoc.codigo_clasificacion) || '';
      const qsParts = [];
      if (codClas) {
        qsParts.push(`codigo_clasificacion=${encodeURIComponent(String(codClas))}`);
        if (codCli) qsParts.push(`codigo_cliente=${encodeURIComponent(String(codCli))}`);
      }
      const path = qsParts.length ? `/ayudas/lineas?${qsParts.join('&')}` : '/ayudas/lineas';
      const data = await _apiFedem(path);
      state.lineas = Array.isArray(data.lineas) ? data.lineas : [];
      state.lineaActiva = (data.linea_defecto && state.lineas.find((l) => String(l.codigoLinea) === String(data.linea_defecto.codigoLinea))) || state.lineas[0] || null;
      state.lineasCargadas = true;
      state.lineasError = '';
      _renderSubtabAyudas();
    } catch (err) {
      const msg = (err && err.message) || 'Error cargando líneas de Ayuda Económica FEDEM';
      state.lineasError = msg;
      _renderSubtabAyudas();
      _toast('❌ Error cargando líneas de Ayuda Económica FEDEM: ' + msg);
    }
  }

  function _leerDatosCalcAyuda() {
    const sel = document.getElementById('selFedemLineaAyuda');
    const cod = sel ? sel.value : '';
    const linea = state.lineas.find((l) => String(l.codigoLinea) === String(cod)) || state.lineas[0] || null;
    state.lineaActiva = linea;
    const modoEl = document.getElementById('selFedemModoCalc');
    const montoEl = document.getElementById('inpFedemMontoCalc');
    const cuotasEl = document.getElementById('inpFedemCuotasCalc');
    const cupoEl = document.getElementById('inpFedemAyudaCupo');
    const modo = (modoEl && modoEl.value) || state.ayudaModo || 'neto_a_entregar';
    const montoRaw = montoEl ? montoEl.value : state.ayudaMonto;
    const cuotasRaw = cuotasEl ? cuotasEl.value : state.ayudaCuotas;
    const cupoRaw = cupoEl ? cupoEl.value : state.ayudaCupo;
    state.ayudaModo = modo;
    state.ayudaMonto = String(montoRaw != null ? montoRaw : '');
    state.ayudaCuotas = String(cuotasRaw != null ? cuotasRaw : '');
    state.ayudaCupo = String(cupoRaw != null ? cupoRaw : '0');
    const monto = Number(montoRaw || 0);
    const cuotas = parseInt(cuotasRaw || 0, 10);
    const dni = _soloDigitos(document.getElementById('inpFedemAyudaDni')?.value);
    const cupo = Number(cupoRaw || 0);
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

  function _renderAyudaFeedbackBox(fb, res, contexto) {
    if (!fb) return;
    const ok = Boolean(res && res.ok);
    const esWarn = ok && Boolean(res && res.es_warning);
    const alertas = extraerAlertasFedemUi(res);
    fb.style.display = 'block';
    fb.style.background = !ok ? '#fef2f2' : (esWarn ? '#fffbeb' : '#ecfdf5');
    fb.style.border = `1px solid ${!ok ? '#fecaca' : (esWarn ? '#fcd34d' : '#a7f3d0')}`;
    fb.style.color = !ok ? '#991b1b' : (esWarn ? '#92400e' : '#065f46');
    const msg = (res && res.mensaje) || (ok ? 'Operación validada en FEDEM.' : 'Rechazado por FEDEM.');
    const encabezado = !ok
      ? `⛔ ${_esc(msg)}`
      : (esWarn
        ? `⚠️ Aviso normal de FEDEM (${contexto === 'alta' ? 'convenio grabado' : 'podés continuar con el alta'}): ${_esc(msg)}`
        : `✅ ${_esc(msg)}`);
    const alertasHtml = alertas.length
      ? `<div style="margin-top:8px;font-weight:400;">${_renderAlertasFedemHtml(alertas, {
          titulo: !ok ? '⛔ Validaciones / Bloqueos de FEDEM' : '🔔 Avisos informados por FEDEM (no frenan la gestión)'
        })}</div>`
      : '';
    fb.innerHTML = `<div>${encabezado}</div>${alertasHtml}`;
  }

  async function validarConvenioFedem() {
    const d = _leerDatosCalcAyuda();
    const fb = document.getElementById('fedemAyudaFeedback');
    const btn = document.getElementById('btnFedemValidarConv');
    if (!d.dni) { _toast('Ingresá el DNI del asociado para validar el convenio.'); return null; }
    if (!d.cod || !d.cuotas || d.monto <= 0) { _toast('Completá línea, cuotas y monto.'); return null; }
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Validando en FEDEM...'; }
    try {
      const res = await _apiFedem('/ayudas/validar', {
        method: 'POST',
        body: JSON.stringify({ dni: d.dni, codigoLinea: d.cod, cuotas: d.cuotas, monto: d.monto, modo: d.modo, cupoDisponible: d.cupo })
      });
      state.ultimaValidacionAyuda = Object.assign(
        { dni: d.dni, codigoLinea: String(d.cod), cuotas: Number(d.cuotas), monto: Number(d.monto), modo: String(d.modo) },
        res
      );
      _renderAyudaFeedbackBox(fb, res, 'validacion');
      if (res && res.ok && res.es_warning) {
        _toast('⚠️ Validación FEDEM con avisos normales — podés continuar con el alta.');
      }
      return state.ultimaValidacionAyuda;
    } catch (err) {
      state.ultimaValidacionAyuda = null;
      if (fb) {
        fb.style.display = 'block';
        fb.style.background = '#fef2f2';
        fb.style.border = '1px solid #fecaca';
        fb.style.color = '#991b1b';
        fb.textContent = '❌ ' + ((err && err.message) || 'Error validando convenio');
      }
      return { ok: false, error_red: true, mensaje: (err && err.message) || 'Error validando convenio en FEDEM.' };
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '🛡️ Validar Convenio en FEDEM'; }
    }
  }

  function toggleAyudaAvisosLeidosFedem(checked) {
    state.ayudaAvisosLeidos = Boolean(checked);
    const btn = document.getElementById('btnFedemConfirmAltaConv');
    if (btn) {
      const val = state.ultimaValidacionAyuda;
      const bloqueado = Boolean(val && val.ok === false);
      const reqCheck = Boolean(val && val.ok && (val.es_warning || (Array.isArray(val.alertas) && val.alertas.length > 0)));
      const dis = bloqueado || (reqCheck && !state.ayudaAvisosLeidos) || state.ayudaGrabando;
      btn.disabled = dis;
      btn.style.opacity = dis ? '0.55' : '1';
      btn.style.cursor = dis ? 'not-allowed' : 'pointer';
    }
  }

  async function pasoConfirmarCrearConvenioFedem() {
    const d = _leerDatosCalcAyuda();
    const c = state.ultimoCalculo;
    if (!d.dni) { _toast('Ingresá el DNI del asociado antes de crear el convenio.'); return; }
    if (!c || c.fueraRango) { _toast('Corregí el rango de cuotas o el monto antes de continuar.'); return; }
    const box = document.getElementById('fedemAyudaConfirmBox');
    if (!box) return;

    const prev = state.ultimaValidacionAyuda;
    const coincidePrev = Boolean(
      prev
      && prev.dni === d.dni
      && String(prev.codigoLinea) === String(d.cod)
      && Number(prev.cuotas) === Number(d.cuotas)
      && Number(prev.monto) === Number(d.monto)
      && String(prev.modo || '') === String(d.modo || '')
    );

    box.style.display = 'block';
    let val = coincidePrev ? prev : null;
    if (!val) {
      box.innerHTML = `
        <div style="font-weight:800;font-size:0.88rem;">⏳ Pre-validando reglas y alertas del convenio en FEDEM...</div>
        <div class="tabular-nums" style="font-size:0.8rem;margin-top:4px;">DNI <strong>${_esc(d.dni)}</strong> · ${_esc(d.linea.descripcion)} (${c.cuotas} cuotas)</div>
      `;
      val = await validarConvenioFedem();
    }

    const bloqueado = Boolean(val && val.ok === false);
    const alertas = extraerAlertasFedemUi(val);
    const tieneWarnings = Boolean(!bloqueado && val && (val.es_warning || alertas.length > 0));
    state.ayudaAvisosLeidos = !tieneWarnings;
    const deshabilitado = bloqueado || tieneWarnings;

    const bloqueadoHtml = bloqueado ? `
      <div id="fedemAyudaBloqueoBox" style="margin-top:10px;padding:10px 12px;border-radius:9px;border:1px solid #fecaca;background:#fef2f2;color:#991b1b;">
        <div style="font-weight:800;font-size:0.82rem;">⛔ Alta bloqueada por validación de FEDEM</div>
        <div style="font-size:0.79rem;margin-top:4px;">${_esc((val && val.mensaje) || 'FEDEM rechazó las condiciones de este convenio.')}</div>
        ${alertas.length ? `<div style="margin-top:6px;">${_renderAlertasFedemHtml(alertas, { titulo: 'Motivos informados por FEDEM' })}</div>` : ''}
      </div>
    ` : '';

    const warningsHtml = tieneWarnings ? `
      <div id="fedemAyudaWarningsBox" style="margin-top:10px;padding:10px 12px;border-radius:9px;border:1px solid #f59e0b;background:#ffffff;color:#78350f;">
        ${alertas.length
          ? _renderAlertasFedemHtml(alertas, { titulo: '🔔 Avisos de FEDEM (no impiden grabar el convenio)' })
          : `<div style="font-weight:700;font-size:0.8rem;">⚠️ ${_esc((val && val.mensaje) || 'FEDEM informó avisos no bloqueantes.')}</div>`}
        <label style="display:inline-flex;align-items:center;gap:7px;margin-top:8px;font-size:0.79rem;font-weight:800;color:#92400e;cursor:pointer;">
          <input type="checkbox" id="chkFedemAyudaAvisosLeidos" onchange="window.toggleAyudaAvisosLeidosFedem && window.toggleAyudaAvisosLeidosFedem(this.checked)"/>
          Leí los avisos de FEDEM
        </label>
      </div>
    ` : '';

    box.style.borderColor = bloqueado ? '#dc2626' : '#f59e0b';
    box.style.background = bloqueado ? '#fef2f2' : '#fffbeb';
    box.style.color = bloqueado ? '#7f1d1d' : '#78350f';
    box.innerHTML = `
      <div style="font-weight:800;font-size:0.9rem;">Paso 2 de 2 — Confirmar Alta Real de Convenio en FEDEM GyA</div>
      <div class="tabular-nums" style="font-size:0.82rem;margin-top:6px;line-height:1.55;">
        DNI Asociado: <strong>${_esc(d.dni)}</strong> · Línea: <strong>${_esc(d.linea.descripcion)}</strong><br/>
        Plan: <strong>${c.cuotas} cuotas de ${_esc(_fmtPesos(c.valor_cuota))}</strong> (Total: <strong>${_esc(_fmtPesos(c.total_prestamo))}</strong>)<br/>
        Capital: <strong>${_esc(_fmtPesos(c.capital))}</strong> · Neto a Entregar: <strong>${_esc(_fmtPesos(c.neto_entregado))}</strong>
      </div>
      ${bloqueadoHtml}
      ${warningsHtml}
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
        <button type="button" onclick="document.getElementById('fedemAyudaConfirmBox').style.display='none'" style="min-height:36px;padding:0.4rem 0.85rem;border-radius:8px;border:1px solid ${bloqueado ? '#dc2626' : '#d97706'};background:#ffffff;color:${bloqueado ? '#991b1b' : '#78350f'};font-size:0.8rem;font-weight:700;cursor:pointer;">← Volver</button>
        <button type="button" id="btnFedemConfirmAltaConv" ${deshabilitado ? 'disabled' : ''} onclick="window.confirmarCrearConvenioFedem && window.confirmarCrearConvenioFedem()" style="min-height:36px;padding:0.4rem 1.05rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.82rem;font-weight:800;cursor:${deshabilitado ? 'not-allowed' : 'pointer'};opacity:${deshabilitado ? '0.55' : '1'};">✅ Confirmar y Grabar Convenio en FEDEM</button>
      </div>
    `;
  }

  async function confirmarCrearConvenioFedem() {
    if (state.ayudaGrabando) return;
    const val = state.ultimaValidacionAyuda;
    if (val && val.ok === false) {
      _toast('⛔ El convenio tiene un rechazo bloqueante en FEDEM y no puede grabarse.');
      return;
    }
    state.ayudaGrabando = true;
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
      _renderAyudaFeedbackBox(fb, res, 'alta');
      if (!res.ok) _toast('⛔ ' + (res.mensaje || 'Rechazado por FEDEM.'));
      else if (res.es_warning) _toast('⚠️ Convenio creado en FEDEM con avisos: ' + (res.mensaje || ''));
      else _toast('✅ Convenio de Ayuda Económica creado en FEDEM.');
    } catch (err) {
      _toast('❌ Error creando convenio FEDEM: ' + ((err && err.message) || 'Error'));
    } finally {
      state.ayudaGrabando = false;
      if (btn) { btn.disabled = false; btn.textContent = '✅ Confirmar y Grabar Convenio en FEDEM'; }
    }
  }

  // --------------------------------------------------------------------------
  // SUB-TAB 4: LANZADOR DE CONSULTAS (`LANZADOR_MUTUAL`)
  // --------------------------------------------------------------------------
  const LANZADOR_FAVS_STORAGE_KEY = 'ammer_fedem_lanzador_favs_v1';

  function _cargarFavoritosLanzador() {
    try {
      const raw = typeof global.localStorage !== 'undefined' && global.localStorage
        ? global.localStorage.getItem(LANZADOR_FAVS_STORAGE_KEY)
        : null;
      if (!raw) return [];
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      return Array.from(new Set(arr.map((x) => String(x || '').trim()).filter(Boolean)));
    } catch (_) {
      return [];
    }
  }

  function _guardarFavoritosLanzador(lista) {
    try {
      if (typeof global.localStorage !== 'undefined' && global.localStorage) {
        global.localStorage.setItem(LANZADOR_FAVS_STORAGE_KEY, JSON.stringify(lista));
      }
    } catch (_) {
      // Ignorar si el almacenamiento local no está disponible
    }
  }

  function _asegurarFavoritosCargados() {
    if (!state._lanzadorFavsInit) {
      state.lanzadorFavoritos = _cargarFavoritosLanzador();
      state._lanzadorFavsInit = true;
    }
  }

  function ordenarConsultasLanzadorConFavoritosUi(consultas, favoritos) {
    const lista = Array.isArray(consultas) ? consultas : [];
    const favOrder = new Map();
    (Array.isArray(favoritos) ? favoritos : []).forEach((cod, idx) => {
      const k = String(cod || '').trim();
      if (k && !favOrder.has(k)) favOrder.set(k, idx);
    });
    if (!favOrder.size) return lista.slice();
    const favs = [];
    const resto = [];
    for (const c of lista) {
      const k = String((c && c.codigo_consulta) || '').trim();
      if (favOrder.has(k)) favs.push(c);
      else resto.push(c);
    }
    favs.sort((a, b) => favOrder.get(String(a.codigo_consulta).trim()) - favOrder.get(String(b.codigo_consulta).trim()));
    return favs.concat(resto);
  }

  function _renderBarraFavoritosLanzador() {
    const bar = document.getElementById('fedemLanzadorFavoritosBar');
    if (!bar) return;
    _asegurarFavoritosCargados();
    const favMap = new Map(state.consultas.map((c) => [String(c.codigo_consulta), c]));
    const favConsultas = state.lanzadorFavoritos.map((cod) => favMap.get(String(cod))).filter(Boolean);

    const btnSolo = document.getElementById('btnFedemLanzSoloFavs');
    if (btnSolo) {
      btnSolo.textContent = state.lanzadorSoloFavs
        ? `⭐ Favoritas (${favConsultas.length})`
        : `☆ Favoritas (${favConsultas.length})`;
      btnSolo.style.background = state.lanzadorSoloFavs ? '#fef3c7' : 'var(--bg-surface,#ffffff)';
      btnSolo.style.borderColor = state.lanzadorSoloFavs ? '#f59e0b' : 'var(--border-color,#cbd5e1)';
      btnSolo.style.color = state.lanzadorSoloFavs ? '#92400e' : 'var(--text-main,#0f172a)';
    }

    if (!favConsultas.length) {
      bar.style.display = 'none';
      bar.innerHTML = '';
      return;
    }

    bar.style.display = 'block';
    bar.innerHTML = `
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:#fffbeb;border:1px solid #fde68a;">
        <span style="font-size:0.72rem;font-weight:800;color:#92400e;text-transform:uppercase;letter-spacing:0.02em;margin-right:2px;">Fijadas (${favConsultas.length}):</span>
        ${favConsultas.map((c) => {
          const act = state.consultaActiva && String(state.consultaActiva.codigo_consulta) === String(c.codigo_consulta);
          return `
            <span style="display:inline-flex;align-items:center;border-radius:999px;border:1px solid ${act ? '#135596' : '#fcd34d'};background:${act ? '#135596' : '#ffffff'};overflow:hidden;">
              <button type="button" onclick="window.seleccionarConsultaLanzadorFedem && window.seleccionarConsultaLanzadorFedem('${_esc(c.codigo_consulta)}')" style="border:none;background:transparent;color:${act ? '#ffffff' : '#78350f'};padding:4px 9px;font-size:0.75rem;font-weight:700;cursor:pointer;line-height:1.2;" title="Abrir ${_esc(c.descripcion)}">${_esc(c.descripcion)}</button>
              <button type="button" onclick="window.toggleFavoritoLanzadorFedem && window.toggleFavoritoLanzadorFedem('${_esc(c.codigo_consulta)}')" aria-label="Quitar ${_esc(c.descripcion)} de favoritos" title="Quitar de favoritos" style="border:none;border-left:1px solid ${act ? 'rgba(255,255,255,0.25)' : '#fde68a'};background:transparent;color:${act ? '#fde68a' : '#b45309'};padding:4px 7px;font-size:0.7rem;font-weight:800;cursor:pointer;line-height:1.2;">Eliminar</button>
            </span>
          `;
        }).join('')}
      </div>
    `;
  }

  function toggleFavoritoLanzadorFedem(codigo) {
    _asegurarFavoritosCargados();
    const k = String(codigo || '').trim();
    if (!k) return;
    const idx = state.lanzadorFavoritos.indexOf(k);
    if (idx >= 0) {
      state.lanzadorFavoritos.splice(idx, 1);
      _guardarFavoritosLanzador(state.lanzadorFavoritos);
      _toast('☆ Consulta quitada de favoritos.');
    } else {
      state.lanzadorFavoritos.push(k);
      _guardarFavoritosLanzador(state.lanzadorFavoritos);
      _toast('⭐ Consulta fijada en favoritos arriba del listado.');
    }
    _renderBarraFavoritosLanzador();
    filtrarLanzadorFedem();
    if (state.consultaActiva && String(state.consultaActiva.codigo_consulta) === k) {
      seleccionarConsultaLanzadorFedem(k);
    }
  }

  function toggleSoloFavoritosLanzadorFedem() {
    state.lanzadorSoloFavs = !state.lanzadorSoloFavs;
    _renderBarraFavoritosLanzador();
    filtrarLanzadorFedem();
  }

  function _renderSubtabLanzador() {
    const pan = document.getElementById('fedemPanel_lanzador');
    if (!pan) return;
    _asegurarFavoritosCargados();
    const temasOpts = [
      '<option value="TODOS">Todos los Temas</option>',
      ...state.temas.map((t) => `<option value="${_esc(t.codigo)}">${_esc(t.tema)} (${_esc(t.codigo)})</option>`)
    ].join('');

    if (!pan.querySelector('#selFedemLanzTema')) {
      pan.innerHTML = `
        <div id="fedemLanzadorErrorWrap"></div>
        <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:14px;padding:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
            <div>
              <h4 style="margin:0;font-size:0.95rem;font-weight:800;color:var(--text-main,#0f172a);">Lanzador de Consultas FEDEM (<span id="fedemLanzCount">${state.consultas.length}</span> consultas habilitadas)</h4>
              <div style="font-size:0.76rem;color:var(--text-muted,#64748b);margin-top:2px;">Reportes oficiales XLS/CSV/PDF y procesos administrativos. Tocá <strong>☆</strong> para fijar tus consultas frecuentes arriba.</div>
            </div>
            <button type="button" onclick="window.cargarCatalogoLanzadorFedem && window.cargarCatalogoLanzadorFedem()" style="min-height:34px;padding:0.35rem 0.8rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.76rem;font-weight:700;cursor:pointer;">Actualizar Catálogo</button>
          </div>

          <div id="fedemLanzadorFavoritosBar" style="display:none;margin-bottom:10px;"></div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
            <select id="selFedemLanzTema" aria-label="Filtrar consultas por tema" onchange="window.filtrarLanzadorFedem && window.filtrarLanzadorFedem()" style="min-height:36px;padding:0.4rem 0.65rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.82rem;">${temasOpts}</select>
            <input type="search" id="inpFedemLanzBuscar" aria-label="Buscar consulta en lanzador FEDEM" oninput="window.filtrarLanzadorFedem && window.filtrarLanzadorFedem()" placeholder="Buscar reporte, código o palabra clave (ej: Padrón, Vikingo, DNI, Saldos)..." style="flex:1;min-width:200px;min-height:36px;padding:0.4rem 0.7rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.82rem;"/>
            <button type="button" id="btnFedemLanzSoloFavs" onclick="window.toggleSoloFavoritosLanzadorFedem && window.toggleSoloFavoritosLanzadorFedem()" style="min-height:36px;padding:0.35rem 0.8rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.78rem;font-weight:700;cursor:pointer;white-space:nowrap;">Favoritas (0)</button>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:14px;">
            <div style="max-height:360px;overflow-y:auto;border:1px solid var(--border-color,#cbd5e1);border-radius:10px;">
              <table style="width:100%;border-collapse:collapse;text-align:left;">
                <thead>
                  <tr style="border-bottom:1px solid var(--border-color,#cbd5e1);background:var(--bg-subtle,#f8fafc);font-size:0.72rem;color:var(--text-muted,#475569);text-transform:uppercase;">
                    <th style="padding:7px 4px 7px 8px;width:30px;text-align:center;" title="Favoritos"></th>
                    <th style="padding:7px 8px;">Consulta</th>
                    <th style="padding:7px 8px;">Formato</th>
                    <th style="padding:7px 8px;text-align:right;">Abrir</th>
                  </tr>
                </thead>
                <tbody id="tbodyFedemLanzador"></tbody>
              </table>
            </div>
            <div id="fedemLanzadorDetalle" style="border:1px solid var(--border-color,#cbd5e1);border-radius:10px;padding:14px;background:var(--bg-subtle,#f8fafc);">
              <div style="color:var(--text-muted,#64748b);font-size:0.84rem;">Seleccioná una consulta de la izquierda para ver sus parámetros y previsualizar el resultado online.</div>
            </div>
          </div>
          <div id="fedemLanzadorPreviewPanel" style="margin-top:16px;"></div>
        </div>
      `;
    } else {
      const sel = document.getElementById('selFedemLanzTema');
      if (sel && sel.options.length <= 1 && state.temas.length) sel.innerHTML = temasOpts;
      const cnt = document.getElementById('fedemLanzCount');
      if (cnt) cnt.textContent = String(state.consultas.length);
    }
    const errWrap = document.getElementById('fedemLanzadorErrorWrap');
    if (errWrap) {
      errWrap.innerHTML = _renderErrorBannerFedem(
        state.lanzadorError,
        'window.cargarCatalogoLanzadorFedem && window.cargarCatalogoLanzadorFedem()',
        'fedemLanzadorErrorBanner'
      );
    }
    _renderBarraFavoritosLanzador();
    filtrarLanzadorFedem();
    _renderLanzadorPreview();
  }

  async function cargarCatalogoLanzadorFedem() {
    state.lanzadorError = '';
    try {
      const data = await _apiFedem('/lanzador/catalogo?formulario=LANZADOR_MUTUAL');
      state.temas = Array.isArray(data.temas) ? data.temas : [];
      state.consultas = Array.isArray(data.consultas) ? data.consultas : [];
      state.lanzadorCargado = true;
      state.lanzadorError = '';
      _renderSubtabLanzador();
    } catch (err) {
      const msg = (err && err.message) || 'Error cargando Lanzador de Consultas FEDEM';
      state.lanzadorError = msg;
      _renderSubtabLanzador();
      _toast('❌ Error cargando Lanzador de Consultas FEDEM: ' + msg);
    }
  }

  function filtrarLanzadorFedem() {
    const tbody = document.getElementById('tbodyFedemLanzador');
    if (!tbody) return;
    _asegurarFavoritosCargados();
    const favSet = new Set(state.lanzadorFavoritos.map((x) => String(x)));
    const tema = document.getElementById('selFedemLanzTema')?.value || 'TODOS';
    const q = String(document.getElementById('inpFedemLanzBuscar')?.value || '').trim().toLowerCase();
    const filtradas = state.consultas.filter((c) => {
      if (state.lanzadorSoloFavs && !favSet.has(String(c.codigo_consulta))) return false;
      if (tema !== 'TODOS' && String(c.codigo_tema || '') !== String(tema)) return false;
      if (q) {
        const hay = `${c.codigo_consulta} ${c.descripcion} ${c.tema_nombre} ${c.observaciones || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const lista = ordenarConsultasLanzadorConFavoritosUi(filtradas, state.lanzadorFavoritos);

    if (!lista.length) {
      tbody.innerHTML = `<tr><td colspan="4" style="padding:16px;text-align:center;color:var(--text-muted,#64748b);font-size:0.82rem;">${state.lanzadorSoloFavs ? 'Todavía no fijaste consultas en favoritos. Tocá ☆ en cualquier consulta para fijarla arriba.' : 'No se encontraron consultas con ese filtro.'}</td></tr>`;
      return;
    }

    tbody.innerHTML = lista.map((c) => {
      const cod = String(c.codigo_consulta);
      const act = state.consultaActiva && String(state.consultaActiva.codigo_consulta) === cod;
      const esFav = favSet.has(cod);
      const rowBg = act ? 'background:rgba(19,85,150,0.09);' : (esFav ? 'background:rgba(245,158,11,0.08);' : '');
      const obsResumen = String(c.observaciones || '').trim();
      return `
        <tr onclick="window.seleccionarConsultaLanzadorFedem && window.seleccionarConsultaLanzadorFedem('${_esc(cod)}')" style="cursor:pointer;border-bottom:1px solid var(--border-color,#e2e8f0);${rowBg}"${obsResumen ? ` title="${_esc(obsResumen)}"` : ''}>
          <td style="padding:7px 4px 7px 8px;text-align:center;vertical-align:middle;">
            <button type="button" onclick="event.stopPropagation();window.toggleFavoritoLanzadorFedem && window.toggleFavoritoLanzadorFedem('${_esc(cod)}')" aria-label="${esFav ? 'Quitar de favoritos' : 'Fijar en favoritos'}" title="${esFav ? 'Quitar de favoritos' : 'Fijar en favoritos'}" style="border:none;background:transparent;font-size:1rem;line-height:1;cursor:pointer;padding:2px;color:${esFav ? '#f59e0b' : '#94a3b8'};">${esFav ? '★' : '☆'}</button>
          </td>
          <td style="padding:7px 8px;">
            <div style="font-size:0.8rem;font-weight:700;color:var(--text-main,#0f172a);">${_esc(c.descripcion)}</div>
            <div class="tabular-nums" style="font-size:0.71rem;color:var(--text-muted,#64748b);">${esFav ? '<span style="color:#b45309;font-weight:700;">Fijada</span> · ' : ''}${_esc(c.tema_nombre)} · Cód. ${_esc(cod)}</div>
            ${obsResumen ? `<div style="font-size:0.71rem;color:#1e40af;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:340px;">📝 ${_esc(obsResumen)}</div>` : ''}
          </td>
          <td style="padding:7px 8px;white-space:nowrap;">
            ${c.es_escritura
              ? '<span style="padding:2px 7px;border-radius:999px;background:#fef2f2;color:#991b1b;border:1px solid #fecaca;font-size:0.68rem;font-weight:800;">PROCESO</span>'
              : `<span style="padding:2px 7px;border-radius:999px;background:#eff6ff;color:#1e40af;border:1px solid #bfdbfe;font-size:0.68rem;font-weight:700;">${_esc(c.formato_exportacion)}</span>`}
          </td>
          <td style="padding:7px 8px;text-align:right;">
            <button type="button" onclick="event.stopPropagation();window.seleccionarConsultaLanzadorFedem && window.seleccionarConsultaLanzadorFedem('${_esc(cod)}')" style="min-height:30px;padding:0.2rem 0.6rem;border-radius:7px;border:1px solid ${act ? '#135596' : 'var(--border-color,#cbd5e1)'};background:${act ? '#135596' : 'var(--bg-surface,#ffffff)'};color:${act ? '#ffffff' : 'var(--text-main,#0f172a)'};font-size:0.72rem;font-weight:700;cursor:pointer;">Elegir</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  function seleccionarConsultaLanzadorFedem(codigo) {
    const c = state.consultas.find((x) => String(x.codigo_consulta) === String(codigo));
    if (!c) return;
    _asegurarFavoritosCargados();
    state.consultaActiva = c;
    _renderBarraFavoritosLanzador();
    filtrarLanzadorFedem();
    const box = document.getElementById('fedemLanzadorDetalle');
    if (!box) return;

    const esFav = state.lanzadorFavoritos.includes(String(c.codigo_consulta));
    const obsTxt = String(c.observaciones || '').trim();
    const vars = Array.isArray(c.variables) ? c.variables : [];
    const tieneFechaDesde = vars.some((v) => String(v.referencia || '').toLowerCase() === '<<fechadesde>>');
    const tieneFechaHasta = vars.some((v) => String(v.referencia || '').toLowerCase() === '<<fechahasta>>');
    const tieneIdOp = vars.some((v) => String(v.referencia || '').toLowerCase() === '<<idoperacion>>');
    const otrasVars = vars.filter((v) => !['<<fechadesde>>', '<<fechahasta>>', '<<idoperacion>>'].includes(String(v.referencia || '').toLowerCase()));

    const hoyIso = new Date().toISOString().slice(0, 10);
    const inpSt = 'width:100%;min-height:36px;padding:0.4rem 0.65rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.82rem;';

    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:4px;">
        <h5 style="margin:0;font-size:0.92rem;font-weight:800;color:var(--text-main,#0f172a);">${_esc(c.descripcion)}</h5>
        <button type="button" onclick="window.toggleFavoritoLanzadorFedem && window.toggleFavoritoLanzadorFedem('${_esc(c.codigo_consulta)}')" style="min-height:28px;padding:0.2rem 0.65rem;border-radius:999px;border:1px solid ${esFav ? '#f59e0b' : 'var(--border-color,#cbd5e1)'};background:${esFav ? '#fef3c7' : 'var(--bg-surface,#ffffff)'};color:${esFav ? '#92400e' : 'var(--text-main,#0f172a)'};font-size:0.72rem;font-weight:700;cursor:pointer;white-space:nowrap;">${esFav ? '★ Fijada' : '☆ Fijar'}</button>
      </div>
      <div class="tabular-nums" style="font-size:0.75rem;color:var(--text-muted,#475569);margin-bottom:10px;">Código: <strong>${_esc(c.codigo_consulta)}</strong> · Tema: <strong>${_esc(c.tema_nombre)}</strong> · Formato: <strong>${_esc(c.formato_exportacion)}</strong></div>

      ${obsTxt ? `
        <div id="fedemLanzObservacionesBox" style="margin-bottom:10px;padding:9px 12px;border-radius:9px;border:1px solid #bfdbfe;background:#eff6ff;color:#1e3a8a;font-size:0.79rem;line-height:1.45;">
          <div style="font-size:0.7rem;font-weight:800;text-transform:uppercase;letter-spacing:0.03em;color:#1d4ed8;margin-bottom:2px;">Observaciones de la consulta</div>
          <div style="white-space:pre-line;">${_esc(obsTxt)}</div>
        </div>
      ` : ''}

      ${c.es_escritura ? '<div style="margin-bottom:10px;padding:9px 11px;border-radius:9px;border:1px solid #fecaca;background:#fef2f2;color:#991b1b;font-size:0.78rem;font-weight:700;">ATENCIÓN: Esta consulta ejecuta un proceso que MODIFICA DATOS en FEDEM. Requiere confirmación en 2 pasos.</div>' : ''}

      <div style="display:flex;flex-direction:column;gap:10px;">
        ${tieneFechaDesde ? `<div><label for="inpFedemLanzFDesde" style="display:block;font-size:0.74rem;font-weight:700;margin-bottom:3px;">Fecha Desde</label><input type="date" id="inpFedemLanzFDesde" value="${hoyIso}" style="${inpSt}"/></div>` : ''}
        ${tieneFechaHasta ? `<div><label for="inpFedemLanzFHasta" style="display:block;font-size:0.74rem;font-weight:700;margin-bottom:3px;">Fecha Hasta</label><input type="date" id="inpFedemLanzFHasta" value="${hoyIso}" style="${inpSt}"/></div>` : ''}
        ${tieneIdOp ? `<div><label for="inpFedemLanzIdOp" style="display:block;font-size:0.74rem;font-weight:700;margin-bottom:3px;">ID Operación</label><input type="text" id="inpFedemLanzIdOp" class="tabular-nums" placeholder="Número de operación" style="${inpSt}"/></div>` : ''}
        ${otrasVars.map((v, idx) => `
          <div>
            <label for="inpFedemLanzVar_${idx}" style="display:block;font-size:0.74rem;font-weight:700;margin-bottom:3px;">${_esc(v.nombre || v.referencia)}</label>
            <input type="text" id="inpFedemLanzVar_${idx}" class="inp-fedem-lanz-var tabular-nums" data-ref="${_esc(v.referencia || '')}" data-nombre="${_esc(v.nombre || v.referencia || '')}" value="${_esc(v.valor_defecto || '')}" placeholder="Ingresar ${_esc(v.nombre || v.referencia)}" style="${inpSt}"/>
            ${v.observacion ? `<div style="font-size:0.71rem;color:#1e40af;margin-top:3px;">ℹ️ ${_esc(v.observacion)}</div>` : ''}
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

      <div style="margin-top:12px;display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">
        ${c.es_escritura
          ? '<button type="button" onclick="window.pasoConfirmarLanzadorFedem && window.pasoConfirmarLanzadorFedem()" style="min-height:38px;padding:0.45rem 1rem;border-radius:9px;border:none;background:#b91c1c;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;">Solicitar Ejecución de Proceso →</button>'
          : '<button type="button" id="btnFedemEjecutarLanz" onclick="window.ejecutarConsultaLanzadorFedem && window.ejecutarConsultaLanzadorFedem(false)" style="min-height:38px;padding:0.45rem 1rem;border-radius:9px;border:none;background:#135596;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;">Ejecutar y Previsualizar Online</button>'}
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
      <div style="font-weight:800;font-size:0.86rem;">Paso 2 de 2 — Confirmar Proceso de Escritura en FEDEM</div>
      <div style="font-size:0.8rem;margin-top:4px;">Vas a ejecutar <strong>${_esc(c.descripcion)}</strong> (Código ${_esc(c.codigo_consulta)}), que modifica registros en FEDEM.</div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
        <button type="button" onclick="document.getElementById('fedemLanzConfirmBox').style.display='none'" style="min-height:34px;padding:0.3rem 0.75rem;border-radius:8px;border:1px solid #dc2626;background:#ffffff;color:#7f1d1d;font-size:0.78rem;font-weight:700;cursor:pointer;">Cancelar</button>
        <button type="button" id="btnFedemEjecutarLanz" onclick="window.ejecutarConsultaLanzadorFedem && window.ejecutarConsultaLanzadorFedem(true)" style="min-height:34px;padding:0.3rem 0.9rem;border-radius:8px;border:none;background:#b91c1c;color:#ffffff;font-size:0.78rem;font-weight:800;cursor:pointer;">Confirmar y Ejecutar Proceso</button>
      </div>
    `;
  }

  function _revocarPreviewLanzadorUrl() {
    if (state.lanzadorPreview && state.lanzadorPreview.blobUrl) {
      try { URL.revokeObjectURL(state.lanzadorPreview.blobUrl); } catch (_) {}
    }
  }

  function cerrarPreviewLanzadorFedem() {
    _revocarPreviewLanzadorUrl();
    state.lanzadorPreview = null;
    _renderLanzadorPreview();
  }

  function _decodificarTextoBytes(bytes) {
    if (typeof TextDecoder === 'function') {
      try {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      } catch (_) {
        try { return new TextDecoder('windows-1252').decode(bytes); } catch (_2) {}
      }
    }
    let out = '';
    for (let i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
    return out;
  }

  function parsearTablaCsvLanzadorFedem(texto) {
    const clean = String(texto || '').replace(/^\uFEFF/, '');
    if (!clean.trim()) return [];
    const primeraLinea = clean.split(/\r?\n/, 1)[0] || '';
    const cSemi = (primeraLinea.match(/;/g) || []).length;
    const cComma = (primeraLinea.match(/,/g) || []).length;
    const cTab = (primeraLinea.match(/\t/g) || []).length;
    const delim = (cTab > cSemi && cTab > cComma) ? '\t' : (cSemi >= cComma && cSemi > 0 ? ';' : ',');

    const filas = [];
    let fila = [];
    let celda = '';
    let enComillas = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (enComillas) {
        if (ch === '"') {
          if (clean[i + 1] === '"') { celda += '"'; i++; }
          else enComillas = false;
        } else {
          celda += ch;
        }
      } else if (ch === '"') {
        enComillas = true;
      } else if (ch === delim) {
        fila.push(celda.trim());
        celda = '';
      } else if (ch === '\r') {
        // esperar \n
      } else if (ch === '\n') {
        fila.push(celda.trim());
        if (fila.some((x) => x !== '')) filas.push(fila);
        fila = [];
        celda = '';
      } else {
        celda += ch;
      }
    }
    if (celda !== '' || fila.length) {
      fila.push(celda.trim());
      if (fila.some((x) => x !== '')) filas.push(fila);
    }
    return filas;
  }

  function _extraerTablaDesdeHtmlSeguro(htmlStr) {
    if (typeof DOMParser !== 'function') return [];
    try {
      const doc = new DOMParser().parseFromString(String(htmlStr || ''), 'text/html');
      const trs = Array.from(doc.querySelectorAll('table tr'));
      if (!trs.length) return [];
      return trs
        .map((tr) => Array.from(tr.querySelectorAll('th, td')).map((td) => String(td.textContent || '').replace(/\s+/g, ' ').trim()))
        .filter((r) => r.some((x) => x !== ''));
    } catch (_) {
      return [];
    }
  }

  let _sheetJsFedemPromise = null;
  function _cargarSheetJsFedem() {
    if (global.XLSX && typeof global.XLSX.read === 'function') return Promise.resolve(global.XLSX);
    if (_sheetJsFedemPromise) return _sheetJsFedemPromise;
    _sheetJsFedemPromise = new Promise((resolve, reject) => {
      if (typeof document === 'undefined') { reject(new Error('Sin DOM')); return; }
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
      s.async = true;
      s.onload = () => (global.XLSX ? resolve(global.XLSX) : reject(new Error('XLSX no disponible')));
      s.onerror = () => reject(new Error('No se pudo cargar visor Excel online (SheetJS).'));
      document.head.appendChild(s);
    });
    return _sheetJsFedemPromise;
  }

  async function _construirPreviewLanzador(c, fmt, res) {
    _revocarPreviewLanzadorUrl();
    const b64 = res && res.archivo_base64 ? String(res.archivo_base64).trim() : '';
    const urlPub = res && res.url_publica ? String(res.url_publica).trim() : '';
    const filename = (res && res.filename) || `fedem_${c.codigo_consulta}.${String(fmt || 'xls').toLowerCase()}`;
    const mimeRaw = String((res && res.mime_type) || '').toLowerCase();

    if (!b64 && urlPub) {
      state.lanzadorPreview = {
        codigo: c.codigo_consulta,
        descripcion: c.descripcion,
        formato: fmt,
        filename,
        mimeType: mimeRaw || 'application/octet-stream',
        blobUrl: null,
        urlPublica: urlPub,
        tipoPreview: 'url_externa',
        hojas: [],
        hojaActiva: 0,
        filtroTexto: '',
        textoPlano: ''
      };
      return;
    }

    let binStr = '';
    try {
      binStr = atob(b64.replace(/\s+/g, ''));
    } catch (_eB64) {
      if (urlPub) {
        state.lanzadorPreview = {
          codigo: c.codigo_consulta,
          descripcion: c.descripcion,
          formato: fmt,
          filename,
          mimeType: mimeRaw || 'application/octet-stream',
          blobUrl: null,
          urlPublica: urlPub,
          tipoPreview: 'url_externa',
          hojas: [],
          hojaActiva: 0,
          filtroTexto: '',
          textoPlano: ''
        };
      } else {
        state.lanzadorPreview = {
          codigo: c.codigo_consulta,
          descripcion: c.descripcion,
          formato: fmt,
          filename,
          mimeType: 'text/plain',
          blobUrl: null,
          urlPublica: null,
          tipoPreview: 'texto',
          hojas: [],
          hojaActiva: 0,
          filtroTexto: '',
          textoPlano: String((res && res.mensaje) || b64 || 'No se pudo decodificar el archivo devuelto por FEDEM.')
        };
      }
      return;
    }
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);

    const esPdf = mimeRaw.includes('pdf') || filename.toLowerCase().endsWith('.pdf') ||
      (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46);
    const esImg = mimeRaw.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(filename);
    const esZipXlsx = bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4B;
    const esOleXls = bytes.length >= 4 && bytes[0] === 0xD0 && bytes[1] === 0xCF && bytes[2] === 0x11 && bytes[3] === 0xE0;

    const mimeBlob = esPdf ? 'application/pdf' : (mimeRaw || 'application/octet-stream');
    const blob = new Blob([bytes], { type: mimeBlob });
    const blobUrl = URL.createObjectURL(blob);

    const basePrev = {
      codigo: c.codigo_consulta,
      descripcion: c.descripcion,
      formato: fmt,
      filename,
      mimeType: mimeBlob,
      tamanoKb: Math.max(1, Math.round(bytes.length / 1024)),
      blobUrl,
      urlPublica: urlPub || null,
      tipoPreview: 'binario',
      hojas: [],
      hojaActiva: 0,
      filtroTexto: '',
      textoPlano: ''
    };

    if (esPdf) {
      basePrev.tipoPreview = 'pdf';
      state.lanzadorPreview = basePrev;
      return;
    }
    if (esImg) {
      basePrev.tipoPreview = 'imagen';
      state.lanzadorPreview = basePrev;
      return;
    }

    // Excel binario (.xlsx / .xls) -> SheetJS
    if (esZipXlsx || esOleXls) {
      try {
        const XLSX = await _cargarSheetJsFedem();
        const wb = XLSX.read(bytes, { type: 'array' });
        const hojas = (wb.SheetNames || []).map((name) => {
          const ws = wb.Sheets[name];
          const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })
            .map((row) => (Array.isArray(row) ? row.map((v) => String(v == null ? '' : v).trim()) : []))
            .filter((row) => row.some((v) => v !== ''));
          return { nombre: name, filas: aoa };
        }).filter((h) => h.filas.length > 0);
        if (hojas.length) {
          basePrev.tipoPreview = 'tabla';
          basePrev.hojas = hojas;
          state.lanzadorPreview = basePrev;
          return;
        }
      } catch (eXls) {
        console.warn('[FEDEM Preview Excel]', eXls);
      }
    }

    // Texto / HTML-como-XLS / CSV / XML / JSON
    const texto = _decodificarTextoBytes(bytes);
    const low = texto.slice(0, 1200).toLowerCase();
    if (low.includes('<table') || low.includes('<html') || mimeRaw.includes('html')) {
      const filasHtml = _extraerTablaDesdeHtmlSeguro(texto);
      if (filasHtml.length) {
        basePrev.tipoPreview = 'tabla';
        basePrev.hojas = [{ nombre: 'Reporte', filas: filasHtml }];
        state.lanzadorPreview = basePrev;
        return;
      }
    }
    const esCsvOFmtTabla = mimeRaw.includes('csv') || filename.toLowerCase().endsWith('.csv') ||
      (String(fmt || '').toUpperCase() === 'XLS' && !esZipXlsx && !esOleXls && !low.startsWith('<?xml'));
    if (esCsvOFmtTabla) {
      const filasCsv = parsearTablaCsvLanzadorFedem(texto);
      if (filasCsv.length >= 1 && (filasCsv[0].length > 1 || filasCsv.length > 1)) {
        basePrev.tipoPreview = 'tabla';
        basePrev.hojas = [{ nombre: 'Datos', filas: filasCsv }];
        state.lanzadorPreview = basePrev;
        return;
      }
    }

    basePrev.tipoPreview = 'texto';
    basePrev.textoPlano = texto;
    state.lanzadorPreview = basePrev;
  }

  function descargarPreviewLanzadorFedem() {
    const p = state.lanzadorPreview;
    if (!p) return;
    if (p.blobUrl) {
      const a = document.createElement('a');
      a.href = p.blobUrl;
      a.download = p.filename || 'reporte_fedem';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      _toast(`📥 Archivo "${a.download}" descargado.`);
    } else if (p.urlPublica) {
      window.open(p.urlPublica, '_blank', 'noopener,noreferrer');
    }
  }

  function abrirPreviewLanzadorNuevaPestana() {
    const p = state.lanzadorPreview;
    if (!p) return;
    const target = p.blobUrl || p.urlPublica;
    if (target) window.open(target, '_blank', 'noopener,noreferrer');
  }

  function cambiarHojaPreviewLanzadorFedem(idx) {
    if (!state.lanzadorPreview) return;
    state.lanzadorPreview.hojaActiva = Number(idx) || 0;
    _renderLanzadorPreview();
  }

  function filtrarPreviewLanzadorFedem(val) {
    if (!state.lanzadorPreview) return;
    state.lanzadorPreview.filtroTexto = String(val || '');
    _renderLanzadorPreviewTablaBody();
  }

  function _renderLanzadorPreviewTablaBody() {
    const wrap = document.getElementById('fedemLanzadorPreviewTablaWrap');
    const metaEl = document.getElementById('fedemLanzadorPreviewMeta');
    const p = state.lanzadorPreview;
    if (!wrap || !p || p.tipoPreview !== 'tabla') return;
    const hoja = p.hojas[p.hojaActiva] || p.hojas[0];
    if (!hoja || !hoja.filas.length) {
      wrap.innerHTML = '<div style="padding:14px;text-align:center;color:var(--text-muted,#64748b);font-size:0.82rem;">La hoja está vacía.</div>';
      return;
    }
    const headers = hoja.filas[0];
    const bodyAll = hoja.filas.slice(1);
    const q = String(p.filtroTexto || '').trim().toLowerCase();
    const filtradas = q
      ? bodyAll.filter((row) => row.some((cell) => String(cell || '').toLowerCase().includes(q)))
      : bodyAll;
    const LIMITE = 500;
    const visibles = filtradas.slice(0, LIMITE);
    if (metaEl) {
      metaEl.textContent = `Mostrando ${visibles.length} de ${filtradas.length} filas${q ? ` (total sin filtro: ${bodyAll.length})` : ''}${filtradas.length > LIMITE ? ' · Descargá el archivo para ver todas' : ''}`;
    }
    const maxCols = Math.max(headers.length, ...visibles.slice(0, 50).map((r) => r.length));
    const ths = Array.from({ length: maxCols }, (_, i) => `<th>${_esc(headers[i] || `Col ${i + 1}`)}</th>`).join('');
    const trs = !visibles.length
      ? `<tr><td colspan="${maxCols}" style="text-align:center;color:var(--text-muted,#64748b);padding:14px;">Sin filas que coincidan con el filtro.</td></tr>`
      : visibles.map((row) => `<tr>${Array.from({ length: maxCols }, (_, i) => `<td>${_esc(row[i] || '')}</td>`).join('')}</tr>`).join('');
    wrap.innerHTML = `
      <div class="mpmvp-table-wrap" style="max-height:540px;overflow-y:auto;">
        <table class="mpmvp-table">
          <thead><tr>${ths}</tr></thead>
          <tbody>${trs}</tbody>
        </table>
      </div>
    `;
  }

  function _renderLanzadorPreview() {
    const panel = document.getElementById('fedemLanzadorPreviewPanel');
    if (!panel) return;
    const p = state.lanzadorPreview;
    if (!p) {
      panel.innerHTML = '';
      return;
    }

    const badgeTipo = p.tipoPreview === 'pdf'
      ? '📄 PDF Online'
      : (p.tipoPreview === 'tabla' ? '📊 Planilla Online' : (p.tipoPreview === 'imagen' ? '🖼️ Imagen Online' : (p.tipoPreview === 'texto' ? '📝 Texto / XML' : '🔗 Enlace Externo')));

    let bodyHtml = '';
    if (p.tipoPreview === 'pdf') {
      bodyHtml = `
        <iframe id="iframeFedemLanzPdf" title="Vista previa PDF ${_esc(p.filename)}" src="${_esc(p.blobUrl)}#view=FitH" style="width:100%;height:680px;border:1px solid var(--border-color,#cbd5e1);border-radius:10px;background:#ffffff;"></iframe>
      `;
    } else if (p.tipoPreview === 'imagen') {
      bodyHtml = `
        <div style="text-align:center;padding:12px;background:var(--bg-subtle,#f8fafc);border-radius:10px;border:1px solid var(--border-color,#e2e8f0);">
          <img src="${_esc(p.blobUrl)}" alt="Vista previa ${_esc(p.filename)}" style="max-width:100%;max-height:660px;border-radius:8px;"/>
        </div>
      `;
    } else if (p.tipoPreview === 'tabla') {
      const sheetTabs = p.hojas.length > 1 ? `
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
          ${p.hojas.map((h, i) => `
            <button type="button" onclick="window.cambiarHojaPreviewLanzadorFedem && window.cambiarHojaPreviewLanzadorFedem(${i})" style="min-height:30px;padding:0.2rem 0.65rem;border-radius:7px;border:1px solid ${i === p.hojaActiva ? '#135596' : 'var(--border-color,#cbd5e1)'};background:${i === p.hojaActiva ? '#135596' : 'var(--bg-surface,#ffffff)'};color:${i === p.hojaActiva ? '#ffffff' : 'var(--text-main,#0f172a)'};font-size:0.74rem;font-weight:700;cursor:pointer;">${_esc(h.nombre)} (${Math.max(0, h.filas.length - 1)})</button>
          `).join('')}
        </div>
      ` : '';
      bodyHtml = `
        ${sheetTabs}
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
          <input type="search" id="inpFedemLanzPreviewFiltro" aria-label="Filtrar filas de la vista previa" value="${_esc(p.filtroTexto)}" oninput="window.filtrarPreviewLanzadorFedem && window.filtrarPreviewLanzadorFedem(this.value)" placeholder="🔎 Buscar dentro de la tabla (DNI, nombre, importe, estado)..." style="flex:1;min-width:220px;min-height:34px;padding:0.35rem 0.65rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.8rem;"/>
          <span id="fedemLanzadorPreviewMeta" class="tabular-nums" style="font-size:0.74rem;font-weight:700;color:var(--text-muted,#475569);"></span>
        </div>
        <div id="fedemLanzadorPreviewTablaWrap"></div>
      `;
    } else if (p.tipoPreview === 'texto') {
      const snippet = p.textoPlano.slice(0, 60000);
      bodyHtml = `
        <pre style="margin:0;padding:12px;max-height:540px;overflow:auto;border-radius:10px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-subtle,#f8fafc);color:var(--text-main,#0f172a);font-family:var(--font-mono,monospace);font-size:0.76rem;white-space:pre-wrap;word-break:break-word;">${_esc(snippet)}${p.textoPlano.length > 60000 ? '\n\n... (vista previa truncada; usá "Descargar Archivo" para ver el archivo completo)' : ''}</pre>
      `;
    } else if (p.tipoPreview === 'url_externa' && p.urlPublica) {
      bodyHtml = `
        <div style="padding:14px;border-radius:10px;border:1px solid #bfdbfe;background:#eff6ff;color:#1e40af;font-size:0.82rem;">
          Este reporte está alojado en almacenamiento externo de FEDEM y no permitió previsualización embebida directa. Usá <strong>↗️ Abrir en Pestaña Nueva</strong> o <strong>Descargar Archivo</strong> arriba.
        </div>
      `;
    } else {
      bodyHtml = `
        <div style="padding:14px;border-radius:10px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-subtle,#f8fafc);font-size:0.82rem;color:var(--text-muted,#475569);">
          Formato binario (${_esc(p.filename)}). Presioná <strong>Descargar Archivo</strong> arriba si deseás guardarlo en tu equipo.
        </div>
      `;
    }

    panel.innerHTML = `
      <div id="fedemLanzadorPreviewCard" style="border:2px solid #135596;border-radius:14px;padding:14px;background:var(--bg-surface,#ffffff);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid var(--border-color,#e2e8f0);">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:0.9rem;color:var(--text-main,#0f172a);">👁️ Vista Previa Online — ${_esc(p.descripcion)}</strong>
              <span style="padding:2px 8px;border-radius:999px;background:#eff6ff;color:#1e40af;border:1px solid #bfdbfe;font-size:0.71rem;font-weight:700;">${badgeTipo}</span>
            </div>
            <div class="tabular-nums" style="font-size:0.74rem;color:var(--text-muted,#475569);margin-top:3px;">Archivo: <strong>${_esc(p.filename)}</strong>${p.tamanoKb ? ` · ${p.tamanoKb} KB` : ''} · Solo lectura en pantalla (no se descarga automáticamente)</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="btnFedemLanzDescargarPreview" onclick="window.descargarPreviewLanzadorFedem && window.descargarPreviewLanzadorFedem()" style="min-height:36px;padding:0.4rem 0.9rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.79rem;font-weight:700;cursor:pointer;">Descargar Archivo</button>
            <button type="button" onclick="window.abrirPreviewLanzadorNuevaPestana && window.abrirPreviewLanzadorNuevaPestana()" style="min-height:36px;padding:0.4rem 0.85rem;border-radius:8px;border:1px solid #135596;background:var(--bg-surface,#ffffff);color:#135596;font-size:0.78rem;font-weight:700;cursor:pointer;">↗️ Pestaña Nueva</button>
            <button type="button" onclick="window.cerrarPreviewLanzadorFedem && window.cerrarPreviewLanzadorFedem()" style="min-height:36px;padding:0.4rem 0.8rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.78rem;font-weight:700;cursor:pointer;">Cerrar</button>
          </div>
        </div>
        ${bodyHtml}
      </div>
    `;

    if (p.tipoPreview === 'tabla') _renderLanzadorPreviewTablaBody();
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

    if (btn) { btn.disabled = true; btn.textContent = '⏳ Generando vista previa...'; }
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
      }, 95000);

      const confBox = document.getElementById('fedemLanzConfirmBox');
      if (confBox) confBox.style.display = 'none';

      const ok = res && res.ok !== false;
      const esWarn = Boolean(res && res.es_warning);
      const alertasLanz = extraerAlertasFedemUi(res);
      const alertasHtml = alertasLanz.length
        ? `<div style="margin-top:8px;">${_renderAlertasFedemHtml(alertasLanz, {
            id: 'fedemLanzAlertasBox',
            titulo: !ok ? '⛔ Error / Bloqueo de FEDEM' : '🔔 Avisos de FEDEM en la consulta'
          })}</div>`
        : '';

      if ((res.tipo_resultado === 'archivo_base64' && res.archivo_base64) || (res.tipo_resultado === 'url_externa' && (res.archivo_base64 || res.url_publica))) {
        await _construirPreviewLanzador(c, fmt, res);
        _renderLanzadorPreview();
        const prevPanel = document.getElementById('fedemLanzadorPreviewPanel');
        if (prevPanel && typeof prevPanel.scrollIntoView === 'function') {
          prevPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        if (out) {
          const borderCol = esWarn ? '#fcd34d' : '#a7f3d0';
          const bgCol = esWarn ? '#fffbeb' : '#ecfdf5';
          const txtCol = esWarn ? '#92400e' : '#065f46';
          out.innerHTML = `<div style="padding:10px 12px;border-radius:9px;border:1px solid ${borderCol};background:${bgCol};color:${txtCol};font-size:0.82rem;">${esWarn ? '⚠️' : '✅'} Vista previa online lista abajo (<strong>${_esc((state.lanzadorPreview && state.lanzadorPreview.filename) || fmt)}</strong>). Podés revisarlo online o presionar <strong>Descargar Archivo</strong>.</div>${alertasHtml}`;
        }
        _toast(esWarn ? '⚠️ Reporte listo con avisos de FEDEM.' : '✅ Reporte listo en vista previa online.');
      } else {
        const msgTxt = String(
          (res && res.mensaje) ||
          (res && typeof res.resultado === 'string' ? res.resultado : '') ||
          (ok ? 'Consulta / proceso finalizado en FEDEM.' : 'FEDEM rechazó la ejecución de la consulta.')
        ).trim();
        if (out) {
          const borderCol = !ok ? '#fecaca' : (esWarn ? '#fcd34d' : '#bfdbfe');
          const bgCol = !ok ? '#fef2f2' : (esWarn ? '#fffbeb' : '#eff6ff');
          const txtCol = !ok ? '#991b1b' : (esWarn ? '#92400e' : '#1e40af');
          const pref = !ok ? '⛔' : (esWarn ? '⚠️ Aviso normal de FEDEM:' : 'ℹ️');
          out.innerHTML = `<div style="padding:10px 12px;border-radius:9px;border:1px solid ${borderCol};background:${bgCol};color:${txtCol};font-size:0.82rem;"><strong>${pref}</strong> ${_esc(msgTxt)}</div>${alertasHtml}`;
        }
        if (!ok) _toast('⛔ ' + msgTxt.slice(0, 150));
        else if (esWarn) _toast('⚠️ Consulta ejecutada con avisos de FEDEM.');
        else _toast('✅ Consulta ejecutada en FEDEM.');
      }
    } catch (err) {
      if (out) {
        out.innerHTML = `<div style="padding:10px 12px;border-radius:9px;border:1px solid #fecaca;background:#fef2f2;color:#991b1b;font-size:0.82rem;">❌ ${_esc((err && err.message) || 'Error ejecutando consulta')}</div>`;
      }
      _toast('❌ Error en Lanzador FEDEM: ' + ((err && err.message) || 'Error'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = c.es_escritura ? '⚠️ Confirmar y Ejecutar Proceso' : '👁️ Ejecutar y Previsualizar Online'; }
    }
  }

  function irACalculadorFedemConDni(dni) {
    cambiarSubtabFedem('ayudas');
    const inp = document.getElementById('inpFedemAyudaDni');
    if (inp) inp.value = _soloDigitos(dni);
  }

  function irADocumentosFedemConDni(dni) {
    const dClean = _soloDigitos(dni);
    state.docDniInput = dClean;
    state.docFiltroDni = dClean;
    cambiarSubtabFedem('documentos');
    const inp = document.getElementById('inpFedemDocsFiltroDni');
    const inpUp = document.getElementById('inpFedemDocDni');
    if (inp) inp.value = dClean;
    if (inpUp) inpUp.value = dClean;
    listarDocsFedem(dClean);
  }

  function _syncFedemSanearIafas(checked) {
    state.docSanearIafas = Boolean(checked);
  }

  function _blobPdfSaneadoFedem() {
    const info = state.docSaneamientoInfo;
    if (!info || !info.pdf_saneado_base64) return null;
    try {
      const bin = atob(String(info.pdf_saneado_base64).replace(/\s+/g, ''));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const mime = info.pdf_saneado_mime || 'application/pdf';
      const filename = info.pdf_saneado_filename || 'recibo_iafas_saneado.pdf';
      return { blob: new Blob([bytes], { type: mime }), filename };
    } catch (_e) {
      return null;
    }
  }

  function verPdfSaneadoFedem() {
    const pack = _blobPdfSaneadoFedem();
    if (!pack) { _toast('No hay PDF saneado disponible para previsualizar.'); return; }
    const url = URL.createObjectURL(pack.blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_e) {} }, 60000);
  }

  function descargarPdfSaneadoFedem() {
    const pack = _blobPdfSaneadoFedem();
    if (!pack) { _toast('No hay PDF saneado disponible para descargar.'); return; }
    const url = URL.createObjectURL(pack.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = pack.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_e) {} }, 5000);
  }

  function cerrarDetalleDocFedem() {
    _sincronizarEstadoDetalleDoc(null);
    _renderDetalleDoc();
  }

  // --------------------------------------------------------------------------
  // SUB-TAB 4: REFINANCIACIONES (Módulo v560 `Refinanciacion/AdministrarRefinanciacion`)
  // --------------------------------------------------------------------------
  async function cargarAccionesRefinanciacionFedem() {
    state.refiAccionesError = '';
    try {
      const data = await _apiFedem('/refinanciaciones/acciones');
      state.refiAccionesPrestamos = Array.isArray(data.acciones_prestamos) ? data.acciones_prestamos : [];
      state.refiAccionesCertificados = Array.isArray(data.acciones_certificados) ? data.acciones_certificados : [];
      if (!state.refiAccionPrestSel && state.refiAccionesPrestamos.length) {
        state.refiAccionPrestSel = String(state.refiAccionesPrestamos[0].Codigo || state.refiAccionesPrestamos[0].codigo || '');
      }
      if (!state.refiAccionCertSel && state.refiAccionesCertificados.length) {
        state.refiAccionCertSel = String(state.refiAccionesCertificados[0].Codigo || state.refiAccionesCertificados[0].codigo || '');
      }
      state.refiAccionesCargadas = true;
      state.refiAccionesError = '';
      _renderSubtabRefinanciaciones();
    } catch (err) {
      const msg = (err && err.message) || 'Error cargando acciones de Refinanciaciones FEDEM';
      state.refiAccionesError = msg;
      _renderSubtabRefinanciaciones();
      _toast('❌ Error cargando acciones de Refinanciación: ' + msg);
    }
  }

  async function buscarRefinanciacionFedem(dniOverride) {
    const inp = document.getElementById('inpFedemRefiDni');
    const dni = _soloDigitos(dniOverride !== undefined ? dniOverride : (inp ? inp.value : state.refiDniInput));
    state.refiDniInput = dni;
    if (inp && dniOverride !== undefined) inp.value = dni;
    if (!dni) {
      _toast('Ingresá un DNI para consultar Refinanciaciones en FEDEM.');
      return;
    }
    state.refiLoading = true;
    state.refiError = '';
    state.refiConfirmPendiente = null;
    state.refiResultado = null;
    state.refiPrestamosSel = new Set();
    _renderSubtabRefinanciaciones();
    try {
      const data = await _apiFedem(`/refinanciaciones/consultar/${encodeURIComponent(dni)}`);
      state.refiLoading = false;
      state.refiDniBuscado = dni;
      if (!data.encontrado) {
        state.refiPersona = null;
        state.refiPrestamos = [];
        state.refiCertificados = [];
        state.refiCertSelId = null;
        state.refiComposicion = [];
        state.refiError = data.mensaje || 'No se encontró la persona en Refinanciaciones FEDEM.';
      } else {
        state.refiPersona = data.persona || null;
        state.refiPrestamos = Array.isArray(data.prestamos) ? data.prestamos : [];
        state.refiCertificados = Array.isArray(data.certificados) ? data.certificados : [];
        state.refiCertSelId = data.certificado_inicial_id != null ? String(data.certificado_inicial_id) : null;
        state.refiComposicion = Array.isArray(data.composicion_inicial) ? data.composicion_inicial : [];
      }
      _renderSubtabRefinanciaciones();
    } catch (err) {
      state.refiLoading = false;
      state.refiError = (err && err.message) || 'Error consultando Refinanciaciones en FEDEM.';
      _renderSubtabRefinanciaciones();
      _toast('❌ ' + state.refiError);
    }
  }

  function cambiarVistaRefinanciacionFedem(vista) {
    state.refiSubVista = vista === 'certificados' ? 'certificados' : 'prestamos';
    state.refiConfirmPendiente = null;
    _renderSubtabRefinanciaciones();
  }

  function toggleSelPrestamoRefiFedem(idPrestamo, checked) {
    const key = String(idPrestamo || '').trim();
    if (!key) return;
    if (checked) state.refiPrestamosSel.add(key);
    else state.refiPrestamosSel.delete(key);
    _renderSubtabRefinanciaciones();
  }

  async function seleccionarCertificadoRefiFedem(idCertificado) {
    const idStr = String(idCertificado || '').trim();
    if (!idStr || !state.refiDniBuscado) return;
    state.refiCertSelId = idStr;
    state.refiComposicion = [];
    state.refiComposicionLoading = true;
    state.refiConfirmPendiente = null;
    _renderSubtabRefinanciaciones();
    try {
      const data = await _apiFedem(
        `/refinanciaciones/certificados/${encodeURIComponent(idStr)}/composicion?dni=${encodeURIComponent(state.refiDniBuscado)}`
      );
      if (state.refiCertSelId === idStr) {
        state.refiComposicion = Array.isArray(data.composicion) ? data.composicion : [];
      }
    } catch (err) {
      _toast('❌ Error cargando composición del certificado: ' + ((err && err.message) || 'Error'));
    } finally {
      state.refiComposicionLoading = false;
      _renderSubtabRefinanciaciones();
    }
  }

  async function descargarPdfCertificadoRefiFedem(idCertificado) {
    const idStr = String(idCertificado || '').trim();
    if (!idStr) return;
    _toast(`⏳ Generando PDF del certificado #${idStr} en FEDEM...`);
    try {
      const data = await _apiFedem(`/refinanciaciones/certificados/${encodeURIComponent(idStr)}/pdf`, { method: 'GET' }, 90000);
      const b64 = String(data.archivo_base64 || '').trim();
      if (!b64) {
        _toast('⚠️ FEDEM no devolvió contenido PDF para este certificado.');
        return;
      }
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: data.mime_type || 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = data.filename || `Certificado de cancelacion ${idStr}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 10000);
      _toast(`✅ Descargado ${a.download}`);
    } catch (err) {
      _toast('❌ Error descargando certificado PDF: ' + ((err && err.message) || 'Error'));
    }
  }

  function pasoConfirmarAccionRefiFedem(tipo) {
    const tipoNorm = String(tipo || '').toUpperCase();
    const sel = document.getElementById(tipoNorm === 'PRESTAMOS' ? 'selFedemRefiAccPrest' : 'selFedemRefiAccCert');
    const cod = sel ? sel.value : (tipoNorm === 'PRESTAMOS' ? state.refiAccionPrestSel : state.refiAccionCertSel);
    const listaAcc = tipoNorm === 'PRESTAMOS' ? state.refiAccionesPrestamos : state.refiAccionesCertificados;
    const accObj = listaAcc.find((a) => String(a.Codigo || a.codigo) === String(cod));
    const desc = accObj ? (accObj.Descripcion || accObj.descripcion || cod) : cod;

    if (!state.refiDniBuscado) { _toast('Primero consultá un DNI.'); return; }
    if (!cod) { _toast('Seleccioná una acción para ejecutar.'); return; }

    let idsPrestamos = [];
    let idCertificado = null;
    let detalle = '';
    if (tipoNorm === 'PRESTAMOS') {
      idsPrestamos = Array.from(state.refiPrestamosSel).map((x) => parseInt(x, 10)).filter((n) => Number.isFinite(n));
      if (!idsPrestamos.length) { _toast('Seleccioná al menos un préstamo vigente.'); return; }
      detalle = `${idsPrestamos.length} préstamo(s) vigente(s) (#${idsPrestamos.join(', #')})`;
    } else {
      if (!state.refiCertSelId) { _toast('Seleccioná un certificado de la lista.'); return; }
      idCertificado = state.refiCertSelId;
      detalle = `el certificado #${idCertificado}`;
    }

    state.refiConfirmPendiente = { tipo: tipoNorm, codigoScript: cod, descripcion: desc, idsPrestamos, idCertificado, detalle };
    _renderSubtabRefinanciaciones();
  }

  function cancelarConfirmAccionRefiFedem() {
    state.refiConfirmPendiente = null;
    _renderSubtabRefinanciaciones();
  }

  async function confirmarAccionRefiFedem() {
    const pend = state.refiConfirmPendiente;
    if (!pend || state.refiEjecutando) return;
    state.refiEjecutando = true;
    _renderSubtabRefinanciaciones();
    try {
      const res = await _apiFedem('/refinanciaciones/ejecutar', {
        method: 'POST',
        body: JSON.stringify({
          tipo: pend.tipo,
          codigoScript: pend.codigoScript,
          dni: state.refiDniBuscado,
          idsPrestamos: pend.idsPrestamos,
          idCertificado: pend.idCertificado,
          confirmar: true
        })
      }, 60000);
      state.refiConfirmPendiente = null;
      state.refiResultado = res;
      if (res && res.ok) {
        _toast((res.es_warning ? '⚠️ ' : '✅ ') + (res.mensaje || 'Acción ejecutada en FEDEM.'));
        await buscarRefinanciacionFedem(state.refiDniBuscado);
        state.refiResultado = res;
      } else {
        _toast('⛔ ' + ((res && res.mensaje) || 'Acción rechazada por FEDEM.'));
      }
    } catch (err) {
      state.refiResultado = { ok: false, mensaje: (err && err.message) || 'Error ejecutando acción en FEDEM.' };
      _toast('❌ ' + state.refiResultado.mensaje);
    } finally {
      state.refiEjecutando = false;
      _renderSubtabRefinanciaciones();
    }
  }

  function irARefinanciacionesFedemConDni(dni) {
    const limpio = _soloDigitos(dni);
    if (limpio) state.refiDniInput = limpio;
    cambiarSubtabFedem('refinanciaciones');
    if (limpio) buscarRefinanciacionFedem(limpio);
  }

  function _renderSubtabRefinanciaciones() {
    const pan = document.getElementById('fedemPanel_refinanciaciones');
    if (!pan) return;

    const errAccHtml = _renderErrorBannerFedem(
      state.refiAccionesError,
      'window.cargarAccionesRefinanciacionFedem && window.cargarAccionesRefinanciacionFedem()',
      'fedemRefiAccErrorBanner'
    );
    const errBusqHtml = _renderErrorBannerFedem(
      state.refiError,
      state.refiDniInput ? `window.buscarRefinanciacionFedem && window.buscarRefinanciacionFedem('${_escJs(state.refiDniInput)}')` : '',
      'fedemRefiBusqErrorBanner'
    );

    const p = state.refiPersona;
    const personaNom = p ? (p.NombreCompleto || p.nombreCompleto || p.RazonSocial || p.razonSocial || `${p.Apellido || p.apellido || ''} ${p.Nombre || p.nombre || ''}`.trim() || `DNI ${state.refiDniBuscado}`) : '';
    const personaHtml = p ? `
      <div id="fedemRefiPersonaBox" style="margin-bottom:12px;padding:12px 14px;border-radius:10px;background:var(--bg-subtle,#f8fafc);border:1px solid var(--border-color,#cbd5e1);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <div style="font-size:0.9rem;font-weight:800;color:var(--text-main,#0f172a);">${_esc(personaNom)}</div>
          <div style="font-size:0.77rem;color:var(--text-muted,#475569);margin-top:2px;">DNI <strong class="tabular-nums">${_esc(state.refiDniBuscado)}</strong> · Préstamos vigentes: <strong>${state.refiPrestamos.length}</strong> · Certificados: <strong>${state.refiCertificados.length}</strong></div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" id="btnFedemRefiVistaPrest" onclick="window.cambiarVistaRefinanciacionFedem && window.cambiarVistaRefinanciacionFedem('prestamos')" style="min-height:32px;padding:0.3rem 0.75rem;border-radius:8px;border:${state.refiSubVista === 'prestamos' ? 'none' : '1px solid var(--border-color,#cbd5e1)'};background:${state.refiSubVista === 'prestamos' ? '#135596' : '#ffffff'};color:${state.refiSubVista === 'prestamos' ? '#ffffff' : '#0f172a'};font-size:0.76rem;font-weight:700;cursor:pointer;">Préstamos Vigentes (${state.refiPrestamos.length})</button>
          <button type="button" id="btnFedemRefiVistaCert" onclick="window.cambiarVistaRefinanciacionFedem && window.cambiarVistaRefinanciacionFedem('certificados')" style="min-height:32px;padding:0.3rem 0.75rem;border-radius:8px;border:${state.refiSubVista === 'certificados' ? 'none' : '1px solid var(--border-color,#cbd5e1)'};background:${state.refiSubVista === 'certificados' ? '#135596' : '#ffffff'};color:${state.refiSubVista === 'certificados' ? '#ffffff' : '#0f172a'};font-size:0.76rem;font-weight:700;cursor:pointer;">Certificados (${state.refiCertificados.length})</button>
        </div>
      </div>
    ` : '';

    const resAccHtml = state.refiResultado ? `
      <div id="fedemRefiResultadoBox" style="margin-bottom:12px;padding:10px 12px;border-radius:10px;border:1px solid ${state.refiResultado.ok ? (state.refiResultado.es_warning ? '#fcd34d' : '#a7f3d0') : '#fecaca'};background:${state.refiResultado.ok ? (state.refiResultado.es_warning ? '#fffbeb' : '#ecfdf5') : '#fef2f2'};color:${state.refiResultado.ok ? (state.refiResultado.es_warning ? '#92400e' : '#065f46') : '#991b1b'};font-size:0.8rem;font-weight:700;">
        ${state.refiResultado.ok ? (state.refiResultado.es_warning ? '⚠️ ' : '✅ ') : '⛔ '}${_esc(state.refiResultado.mensaje || 'Resultado informado por FEDEM.')}
      </div>
    ` : '';

    const confirmHtml = state.refiConfirmPendiente ? `
      <div id="fedemRefiConfirmBox" style="margin-bottom:12px;padding:12px 14px;border-radius:10px;border:2px solid #dc2626;background:#fef2f2;color:#7f1d1d;">
        <div style="font-weight:800;font-size:0.86rem;">Paso 2 de 2 — Confirmar Acción de Refinanciación en FEDEM</div>
        <div style="font-size:0.8rem;margin-top:4px;">Vas a ejecutar <strong>${_esc(state.refiConfirmPendiente.descripcion)}</strong> (<code>${_esc(state.refiConfirmPendiente.codigoScript)}</code>) sobre <strong>${_esc(state.refiConfirmPendiente.detalle)}</strong> para DNI <strong class="tabular-nums">${_esc(state.refiDniBuscado)}</strong>.</div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
          <button type="button" onclick="window.cancelarConfirmAccionRefiFedem && window.cancelarConfirmAccionRefiFedem()" style="min-height:34px;padding:0.3rem 0.75rem;border-radius:8px;border:1px solid #dc2626;background:#ffffff;color:#7f1d1d;font-size:0.78rem;font-weight:700;cursor:pointer;">Cancelar</button>
          <button type="button" id="btnFedemRefiConfirmEjecutar" ${state.refiEjecutando ? 'disabled' : ''} onclick="window.confirmarAccionRefiFedem && window.confirmarAccionRefiFedem()" style="min-height:34px;padding:0.3rem 0.9rem;border-radius:8px;border:none;background:#b91c1c;color:#ffffff;font-size:0.78rem;font-weight:800;cursor:${state.refiEjecutando ? 'not-allowed' : 'pointer'};">${state.refiEjecutando ? '⏳ Ejecutando...' : '✅ Confirmar y Ejecutar en FEDEM'}</button>
        </div>
      </div>
    ` : '';

    let bodyHtml = '';
    if (p && state.refiSubVista === 'prestamos') {
      const accOpts = state.refiAccionesPrestamos.length
        ? state.refiAccionesPrestamos.map((a) => {
            const c = String(a.Codigo || a.codigo || '');
            const d = a.Descripcion || a.descripcion || c;
            return `<option value="${_esc(c)}" ${state.refiAccionPrestSel === c ? 'selected' : ''}>${_esc(d)} (${_esc(c)})</option>`;
          }).join('')
        : '<option value="">Sin acciones disponibles</option>';
      const filas = state.refiPrestamos.length
        ? state.refiPrestamos.map((pr) => {
            const idP = String(pr.IdPrestamo || pr.idPrestamo || pr.IdConvenioPago || '');
            const sel = state.refiPrestamosSel.has(idP);
            const mut = pr.Mutual || pr.mutual || pr.NombreMutual || '—';
            const linea = pr.Linea || pr.linea || pr.Descripcion || '—';
            const cuotas = pr.CuotasPendientes != null ? pr.CuotasPendientes : (pr.Cuotas || '—');
            const saldo = pr.Saldo != null ? _fmtPesos(pr.Saldo) : (pr.SaldoCapital != null ? _fmtPesos(pr.SaldoCapital) : '—');
            return `
              <tr style="border-bottom:1px solid var(--border-color,#e2e8f0);">
                <td style="padding:7px;text-align:center;"><input type="checkbox" class="chk-fedem-refi-prest" value="${_esc(idP)}" ${sel ? 'checked' : ''} onchange="window.toggleSelPrestamoRefiFedem && window.toggleSelPrestamoRefiFedem('${_escJs(idP)}', this.checked)"/></td>
                <td class="tabular-nums" style="padding:7px;font-weight:700;">#${_esc(idP)}</td>
                <td style="padding:7px;">${_esc(mut)}</td>
                <td style="padding:7px;">${_esc(linea)}</td>
                <td class="tabular-nums" style="padding:7px;text-align:right;">${_esc(cuotas)}</td>
                <td class="tabular-nums" style="padding:7px;text-align:right;font-weight:700;">${_esc(saldo)}</td>
              </tr>
            `;
          }).join('')
        : '<tr><td colspan="6" style="padding:14px;text-align:center;color:var(--text-muted,#64748b);font-size:0.82rem;">No hay préstamos vigentes para refinanciar en este DNI.</td></tr>';
      bodyHtml = `
        <div class="mpmvp-table-wrap" style="max-height:300px;overflow-y:auto;border:1px solid var(--border-color,#cbd5e1);border-radius:10px;margin-bottom:12px;">
          <table class="mpmvp-table" style="width:100%;">
            <thead>
              <tr>
                <th style="text-align:center;width:40px;">Sel.</th>
                <th>Préstamo</th>
                <th>Mutual</th>
                <th>Línea / Detalle</th>
                <th style="text-align:right;">Cuotas</th>
                <th style="text-align:right;">Saldo</th>
              </tr>
            </thead>
            <tbody>${filas}</tbody>
          </table>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;">
          <div style="flex:1;min-width:220px;">
            <label for="selFedemRefiAccPrest" style="display:block;font-size:0.74rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">Acción sobre préstamos seleccionados (${state.refiPrestamosSel.size})</label>
            <select id="selFedemRefiAccPrest" onchange="window._syncFedemRefiAccPrest && window._syncFedemRefiAccPrest(this.value)" style="width:100%;min-height:36px;padding:0.4rem 0.6rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.81rem;">${accOpts}</select>
          </div>
          <button type="button" id="btnFedemRefiSolicitarPrest" onclick="window.pasoConfirmarAccionRefiFedem && window.pasoConfirmarAccionRefiFedem('PRESTAMOS')" style="min-height:36px;padding:0.4rem 0.95rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.8rem;font-weight:700;cursor:pointer;">Ejecutar Acción sobre Préstamos →</button>
        </div>
      `;
    } else if (p && state.refiSubVista === 'certificados') {
      const accOpts = state.refiAccionesCertificados.length
        ? state.refiAccionesCertificados.map((a) => {
            const c = String(a.Codigo || a.codigo || '');
            const d = a.Descripcion || a.descripcion || c;
            return `<option value="${_esc(c)}" ${state.refiAccionCertSel === c ? 'selected' : ''}>${_esc(d)} (${_esc(c)})</option>`;
          }).join('')
        : '<option value="">Sin acciones disponibles</option>';
      const certRows = state.refiCertificados.length
        ? state.refiCertificados.map((ce) => {
            const idC = String(ce.IdCertificado || ce.idCertificado || '');
            const act = state.refiCertSelId === idC;
            const est = ce.Estado || ce.estado || '—';
            const fec = ce.Fecha || ce.fecha || ce.FechaEmision || '—';
            const imp = ce.Importe != null ? _fmtPesos(ce.Importe) : (ce.Total != null ? _fmtPesos(ce.Total) : '—');
            return `
              <tr style="border-bottom:1px solid var(--border-color,#e2e8f0);background:${act ? '#eff6ff' : 'transparent'};cursor:pointer;" onclick="window.seleccionarCertificadoRefiFedem && window.seleccionarCertificadoRefiFedem('${_escJs(idC)}')">
                <td class="tabular-nums" style="padding:7px;font-weight:800;">#${_esc(idC)}</td>
                <td style="padding:7px;">${_esc(est)}</td>
                <td class="tabular-nums" style="padding:7px;">${_esc(String(fec).slice(0, 10))}</td>
                <td class="tabular-nums" style="padding:7px;text-align:right;font-weight:700;">${_esc(imp)}</td>
                <td style="padding:7px;text-align:right;">
                  <button type="button" onclick="event.stopPropagation();window.descargarPdfCertificadoRefiFedem && window.descargarPdfCertificadoRefiFedem('${_escJs(idC)}')" style="min-height:28px;padding:0.2rem 0.6rem;border-radius:7px;border:1px solid #0284c7;background:#ffffff;color:#0369a1;font-size:0.74rem;font-weight:700;cursor:pointer;">📄 PDF</button>
                </td>
              </tr>
            `;
          }).join('')
        : '<tr><td colspan="5" style="padding:14px;text-align:center;color:var(--text-muted,#64748b);font-size:0.82rem;">No hay certificados de refinanciación emitidos para este DNI.</td></tr>';
      const compHtml = state.refiComposicionLoading
        ? '<div style="font-size:0.8rem;color:var(--text-muted,#64748b);">⏳ Cargando composición del certificado...</div>'
        : (state.refiComposicion.length
          ? `<div class="mpmvp-table-wrap" style="max-height:220px;overflow-y:auto;"><table class="mpmvp-table" style="width:100%;"><thead><tr><th>Préstamo</th><th>Mutual / Detalle</th><th style="text-align:right;">Importe</th></tr></thead><tbody>${state.refiComposicion.map((it) => `<tr><td class="tabular-nums">#${_esc(it.IdPrestamo || it.idPrestamo || '—')}</td><td>${_esc(it.Mutual || it.Linea || it.Descripcion || '—')}</td><td class="tabular-nums" style="text-align:right;font-weight:700;">${_esc(it.Importe != null ? _fmtPesos(it.Importe) : (it.Saldo != null ? _fmtPesos(it.Saldo) : '—'))}</td></tr>`).join('')}</tbody></table></div>`
          : '<div style="font-size:0.8rem;color:var(--text-muted,#64748b);">Seleccioná un certificado para inspeccionar su composición.</div>');

      bodyHtml = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;margin-bottom:12px;">
          <div style="border:1px solid var(--border-color,#cbd5e1);border-radius:10px;overflow:hidden;">
            <table class="mpmvp-table" style="width:100%;">
              <thead><tr><th>Certificado</th><th>Estado</th><th>Fecha</th><th style="text-align:right;">Importe</th><th style="text-align:right;">PDF</th></tr></thead>
              <tbody>${certRows}</tbody>
            </table>
          </div>
          <div style="border:1px solid var(--border-color,#cbd5e1);border-radius:10px;padding:12px;background:var(--bg-subtle,#f8fafc);">
            <div style="font-size:0.82rem;font-weight:800;margin-bottom:8px;color:var(--text-main,#0f172a);">Composición del Certificado ${state.refiCertSelId ? '#' + _esc(state.refiCertSelId) : ''}</div>
            ${compHtml}
          </div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;">
          <div style="flex:1;min-width:220px;">
            <label for="selFedemRefiAccCert" style="display:block;font-size:0.74rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">Acción sobre certificado seleccionado (${state.refiCertSelId ? '#' + _esc(state.refiCertSelId) : 'ninguno'})</label>
            <select id="selFedemRefiAccCert" onchange="window._syncFedemRefiAccCert && window._syncFedemRefiAccCert(this.value)" style="width:100%;min-height:36px;padding:0.4rem 0.6rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.81rem;">${accOpts}</select>
          </div>
          <button type="button" id="btnFedemRefiSolicitarCert" onclick="window.pasoConfirmarAccionRefiFedem && window.pasoConfirmarAccionRefiFedem('CERTIFICADOS')" style="min-height:36px;padding:0.4rem 0.95rem;border-radius:8px;border:none;background:#135596;color:#ffffff;font-size:0.8rem;font-weight:700;cursor:pointer;">Ejecutar Acción sobre Certificado →</button>
        </div>
      `;
    } else if (!state.refiLoading && !state.refiError) {
      bodyHtml = '<div style="font-size:0.82rem;color:var(--text-muted,#64748b);">Ingresá el DNI del asociado para consultar sus préstamos vigentes, certificados de cancelación y composición en FEDEM.</div>';
    }

    pan.innerHTML = `
      ${errAccHtml}
      ${errBusqHtml}
      <div style="background:var(--bg-surface,#ffffff);border:1px solid var(--border-color,#cbd5e1);border-radius:14px;padding:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <h4 style="margin:0;font-size:0.95rem;font-weight:800;color:var(--text-main,#0f172a);">Refinanciaciones y Certificados de Cancelación — FEDEM</h4>
          <button type="button" onclick="window.cargarAccionesRefinanciacionFedem && window.cargarAccionesRefinanciacionFedem()" style="min-height:34px;padding:0.35rem 0.8rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.76rem;font-weight:700;cursor:pointer;">Recargar Acciones</button>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:14px;">
          <div style="flex:1;min-width:190px;">
            <label for="inpFedemRefiDni" style="display:block;font-size:0.74rem;font-weight:700;color:var(--text-muted,#475569);margin-bottom:4px;">DNI del Asociado</label>
            <input type="text" id="inpFedemRefiDni" class="tabular-nums" inputmode="numeric" value="${_esc(state.refiDniInput || (state.asociadoActual && state.asociadoActual.documento) || '')}" placeholder="Ingresá DNI sin puntos" onkeydown="if(event.key==='Enter'){event.preventDefault();window.buscarRefinanciacionFedem && window.buscarRefinanciacionFedem();}" style="width:100%;min-height:38px;padding:0.42rem 0.65rem;border-radius:8px;border:1px solid var(--border-color,#cbd5e1);background:var(--bg-surface,#ffffff);color:var(--text-main,#0f172a);font-size:0.84rem;"/>
          </div>
          <button type="button" id="btnFedemRefiBuscar" ${state.refiLoading ? 'disabled' : ''} onclick="window.buscarRefinanciacionFedem && window.buscarRefinanciacionFedem()" style="min-height:38px;padding:0.45rem 1.05rem;border-radius:9px;border:none;background:#135596;color:#ffffff;font-size:0.82rem;font-weight:700;cursor:pointer;">${state.refiLoading ? '⏳ Consultando...' : '🔍 Consultar Refinanciaciones'}</button>
        </div>
        ${resAccHtml}
        ${confirmHtml}
        ${personaHtml}
        ${bodyHtml}
      </div>
    `;
  }

  function _syncFedemRefiAccPrest(val) { state.refiAccionPrestSel = String(val || ''); }
  function _syncFedemRefiAccCert(val) { state.refiAccionCertSel = String(val || ''); }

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
  global.probarConexionFedem = probarConexionFedem;
  global.calcularAyudaFedemUi = calcularAyudaFedemUi;
  global.extraerAlertasFedemUi = extraerAlertasFedemUi;
  global.descartarAvisoFicha360Fedem = descartarAvisoFicha360Fedem;
  global.descartarResultadoProcesarDocsFedem = descartarResultadoProcesarDocsFedem;
  global.esTipoDocIdentidadFedemUi = esTipoDocIdentidadFedemUi;
  global.filtrarTiposReciboFedemUi = filtrarTiposReciboFedemUi;
  global.esResultadoProcesadorDniFedemUi = esResultadoProcesadorDniFedemUi;
  global.sugerirTipoDocFedemDesdeAuditoria = sugerirTipoDocFedemDesdeAuditoria;
  global.compararAuditoriaConFedemUi = compararAuditoriaConFedemUi;
  global.autocompletarRenglonesDesdeAuditoriaUi = autocompletarRenglonesDesdeAuditoriaUi;
  global.importarDesdeAuditoriaIaFedem = importarDesdeAuditoriaIaFedem;
  global._syncFedemDocDni = _syncFedemDocDni;
  global._syncFedemDocTipo = _syncFedemDocTipo;
  global._syncFedemDocInfoAdicional = _syncFedemDocInfoAdicional;
  global._syncFedemDocFiltroDni = _syncFedemDocFiltroDni;
  global._syncFedemDualAuditoria = _syncFedemDualAuditoria;
  global._syncFedemTipoOp = _syncFedemTipoOp;
  global._syncFedemSanearIafas = _syncFedemSanearIafas;
  global.verPdfSaneadoFedem = verPdfSaneadoFedem;
  global.descargarPdfSaneadoFedem = descargarPdfSaneadoFedem;
  global.editarRenglonDocFedem = editarRenglonDocFedem;
  global.aplicarAutocompletadoAuditoriaFedem = aplicarAutocompletadoAuditoriaFedem;
  global.toggleFormNuevoRenglonFedem = toggleFormNuevoRenglonFedem;
  global.agregarRenglonDocFedem = agregarRenglonDocFedem;
  global.agregarConceptoAmmerAFedem = agregarConceptoAmmerAFedem;
  global.pasoConfirmarReprocesarDocFedem = pasoConfirmarReprocesarDocFedem;
  global.confirmarReprocesarDocFedem = confirmarReprocesarDocFedem;
  global.buscarAsociadoFedem = buscarAsociadoFedem;
  global.toggleAltaAsociadoFedem = toggleAltaAsociadoFedem;
  global.pasoConfirmarAltaAsociadoFedem = pasoConfirmarAltaAsociadoFedem;
  global.confirmarAltaAsociadoFedem = confirmarAltaAsociadoFedem;
  global.cargarFicha360Fedem = cargarFicha360Fedem;
  global.cambiarTabFicha360Fedem = cambiarTabFicha360Fedem;
  global.sincronizarFichaLocalDesdeFedem = sincronizarFichaLocalDesdeFedem;
  global.pasoConfirmarModificarAsociadoFedem = pasoConfirmarModificarAsociadoFedem;
  global.confirmarModificarAsociadoFedem = confirmarModificarAsociadoFedem;
  global.pasoConfirmarContactoFedem = pasoConfirmarContactoFedem;
  global.confirmarContactoFedem = confirmarContactoFedem;
  global.cargarCalificacionesCrmFedem = cargarCalificacionesCrmFedem;
  global.pasoConfirmarCrearCrmFedem = pasoConfirmarCrearCrmFedem;
  global.confirmarCrearCrmFedem = confirmarCrearCrmFedem;
  global.toggleCuotasConvenioFedem = toggleCuotasConvenioFedem;
  global.abrirCambioEstadoConvenioFedem = abrirCambioEstadoConvenioFedem;
  global.cerrarCambioEstadoConvenioFedem = cerrarCambioEstadoConvenioFedem;
  global.validarCambioEstadoConvenioFedem = validarCambioEstadoConvenioFedem;
  global.confirmarCambioEstadoConvenioFedem = confirmarCambioEstadoConvenioFedem;
  global.seleccionarDocAsociadoFedem = seleccionarDocAsociadoFedem;
  global.pasoConfirmarSubirDocAsociadoFedem = pasoConfirmarSubirDocAsociadoFedem;
  global.confirmarSubirDocAsociadoFedem = confirmarSubirDocAsociadoFedem;
  global.descargarDocAsociadoFedem = descargarDocAsociadoFedem;
  global.ejecutarLoteFedem = ejecutarLoteFedem;
  global.exportarLoteCsvFedem = exportarLoteCsvFedem;
  global.cargarCatalogoYDocsFedem = cargarCatalogoYDocsFedem;
  global.listarDocsFedem = listarDocsFedem;
  global.verResultadoDocFedem = verResultadoDocFedem;
  global.cerrarDetalleDocFedem = cerrarDetalleDocFedem;
  global.seleccionarArchivoDocFedem = seleccionarArchivoDocFedem;
  global.toggleRefiDocFedem = toggleRefiDocFedem;
  global.toggleNotifDocLeidasFedem = toggleNotifDocLeidasFedem;
  global.pasoConfirmarAnalizarDocFedem = pasoConfirmarAnalizarDocFedem;
  global.confirmarAnalizarDocFedem = confirmarAnalizarDocFedem;
  global.toggleSelDocFedem = toggleSelDocFedem;
  global.pasoConfirmarProcesarDocsFedem = pasoConfirmarProcesarDocsFedem;
  global.confirmarProcesarDocsFedem = confirmarProcesarDocsFedem;
  global.cargarLineasAyudaFedem = cargarLineasAyudaFedem;
  global.recalcularAyudaFedem = recalcularAyudaFedem;
  global.validarConvenioFedem = validarConvenioFedem;
  global.toggleAyudaAvisosLeidosFedem = toggleAyudaAvisosLeidosFedem;
  global.pasoConfirmarCrearConvenioFedem = pasoConfirmarCrearConvenioFedem;
  global.confirmarCrearConvenioFedem = confirmarCrearConvenioFedem;
  global.cargarAccionesRefinanciacionFedem = cargarAccionesRefinanciacionFedem;
  global.buscarRefinanciacionFedem = buscarRefinanciacionFedem;
  global.cambiarVistaRefinanciacionFedem = cambiarVistaRefinanciacionFedem;
  global.toggleSelPrestamoRefiFedem = toggleSelPrestamoRefiFedem;
  global.seleccionarCertificadoRefiFedem = seleccionarCertificadoRefiFedem;
  global.descargarPdfCertificadoRefiFedem = descargarPdfCertificadoRefiFedem;
  global.pasoConfirmarAccionRefiFedem = pasoConfirmarAccionRefiFedem;
  global.cancelarConfirmAccionRefiFedem = cancelarConfirmAccionRefiFedem;
  global.confirmarAccionRefiFedem = confirmarAccionRefiFedem;
  global.irARefinanciacionesFedemConDni = irARefinanciacionesFedemConDni;
  global._syncFedemRefiAccPrest = _syncFedemRefiAccPrest;
  global._syncFedemRefiAccCert = _syncFedemRefiAccCert;
  global.cargarCatalogoLanzadorFedem = cargarCatalogoLanzadorFedem;
  global.filtrarLanzadorFedem = filtrarLanzadorFedem;
  global.seleccionarConsultaLanzadorFedem = seleccionarConsultaLanzadorFedem;
  global.pasoConfirmarLanzadorFedem = pasoConfirmarLanzadorFedem;
  global.ejecutarConsultaLanzadorFedem = ejecutarConsultaLanzadorFedem;
  global.descargarPreviewLanzadorFedem = descargarPreviewLanzadorFedem;
  global.abrirPreviewLanzadorNuevaPestana = abrirPreviewLanzadorNuevaPestana;
  global.cerrarPreviewLanzadorFedem = cerrarPreviewLanzadorFedem;
  global.cambiarHojaPreviewLanzadorFedem = cambiarHojaPreviewLanzadorFedem;
  global.filtrarPreviewLanzadorFedem = filtrarPreviewLanzadorFedem;
  global.parsearTablaCsvLanzadorFedem = parsearTablaCsvLanzadorFedem;
  global.irACalculadorFedemConDni = irACalculadorFedemConDni;
  global.irADocumentosFedemConDni = irADocumentosFedemConDni;
  global.normalizarSnapshotAuditoriaDesdeApi = normalizarSnapshotAuditoriaDesdeApi;
  global.extraerResumenDisponibleFedemUi = extraerResumenDisponibleFedemUi;
  global.copiarOfertasFedemWhatsApp = copiarOfertasFedemWhatsApp;
  global.llevarOfertaFedemAlCalculador = llevarOfertaFedemAlCalculador;
  global.debeAutoreprocesarDocFedemUi = debeAutoreprocesarDocFedemUi;
  global.toggleFavoritoLanzadorFedem = toggleFavoritoLanzadorFedem;
  global.toggleSoloFavoritosLanzadorFedem = toggleSoloFavoritosLanzadorFedem;
  global.ordenarConsultasLanzadorConFavoritosUi = ordenarConsultasLanzadorConFavoritosUi;
})(typeof window !== 'undefined' ? window : globalThis);
