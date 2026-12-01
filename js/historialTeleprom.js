(function (global) {
  'use strict';

  const TELEPROM_BASES = ['public/data/teleprom', 'data/teleprom'];
  const state = {
    loaded: false,
    loading: false,
    baseUrl: TELEPROM_BASES[0],
    meta: null,
    chats: [],
    filtered: [],
    chunksCache: {},
    selectedPhone: null,
    page: 1,
    pageSize: 20,
    chatQuery: '',
  };

  function escHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatPhoneAr(raw) {
    const d = String(raw || '').replace(/\D/g, '');
    if (d.startsWith('549') && d.length >= 12) {
      const rest = d.slice(3);
      return '+54 9 ' + rest.slice(0, 3) + ' ' + rest.slice(3, 6) + '-' + rest.slice(6);
    }
    if (d.startsWith('54') && d.length >= 11) {
      const rest = d.slice(2);
      return '+54 ' + rest.slice(0, 3) + ' ' + rest.slice(3);
    }
    return d || '-';
  }

  function safeUrl(u) {
    const s = String(u || '').trim();
    if (/^https?:\/\//i.test(s)) return s;
    return '';
  }

  function limpiarTextoTeleprom(raw) {
    let s = String(raw == null ? '' : raw).trim();
    if (s.startsWith('{') && s.includes('"text"')) {
      try {
        const obj = JSON.parse(s);
        if (obj && typeof obj === 'object' && obj.text != null) {
          return String(obj.text);
        }
      } catch (_) {
        const m = s.match(/"text"\s*:\s*"((?:[^"\\]|\\.)*)/);
        if (m && m[1]) {
          return m[1].replace(/\\n/g, '\n').replace(/\\"/g, '"');
        }
      }
    }
    return s;
  }

  function highlightText(txt, q) {
    const safe = escHtml(limpiarTextoTeleprom(txt));
    if (!q) return safe.replace(/\n/g, '<br>');
    const escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    try {
      const re = new RegExp('(' + escapedQ + ')', 'gi');
      return safe.replace(re, '<mark class="tlp-mark">$1</mark>').replace(/\n/g, '<br>');
    } catch (_) {
      return safe.replace(/\n/g, '<br>');
    }
  }

  function tieneRolAdminOAnalista() {
    try {
      const sess = typeof global.getSession === 'function' ? global.getSession() : null;
      const rol = String((sess && sess.rol) || '').trim().toLowerCase();
      return rol === 'admin' || rol === 'administrador' || rol === 'analista';
    } catch (_) {
      return false;
    }
  }

  async function initHistorialTelepromView() {
    if (!tieneRolAdminOAnalista()) return;
    if (state.loaded || state.loading) {
      if (state.loaded) renderChatList();
      return;
    }
    state.loading = true;
    const listEl = document.getElementById('tlpChatList');
    if (listEl) {
      listEl.innerHTML = '<div class="tlp-empty-list">⏳ Cargando historial completo de Teleprom...</div>';
    }
    try {
      let data = null;
      let lastErr = null;
      for (const base of TELEPROM_BASES) {
        try {
          const resp = await fetch(base + '/index.json?v=3', { cache: 'no-cache' });
          if (resp.ok) {
            data = await resp.json();
            state.baseUrl = base;
            break;
          }
          lastErr = new Error('HTTP ' + resp.status);
        } catch (errFetch) {
          lastErr = errFetch;
        }
      }
      if (!data) throw lastErr || new Error('No disponible');
      state.meta = data;
      state.chats = Array.isArray(data.chats) ? data.chats : [];
      state.loaded = true;
      poblarFiltrosMeta();
      renderKpisResumen();
      aplicarFiltrosTeleprom(true);
    } catch (err) {
      if (listEl) {
        listEl.innerHTML = '<div class="tlp-empty-list" style="color:#b91c1c;">❌ No se pudo cargar el historial Teleprom: ' + escHtml((err && err.message) || err) + '</div>';
      }
    } finally {
      state.loading = false;
    }
  }

  function poblarFiltrosMeta() {
    const m = state.meta || {};
    const selOp = document.getElementById('tlpFilterOperator');
    if (selOp) {
      const ops = Array.isArray(m.operators) ? m.operators : [];
      selOp.innerHTML = '<option value="">Todos los operadores</option><option value="__BOT__">🤖 Sin operador (Bot / Plantilla)</option>' +
        ops.map((op) => '<option value="' + escHtml(op) + '">👤 ' + escHtml(op) + '</option>').join('');
    }
    const selCamp = document.getElementById('tlpFilterCampaign');
    if (selCamp) {
      const camps = Array.isArray(m.campaigns) ? m.campaigns : [];
      selCamp.innerHTML = '<option value="">Todas las campañas</option>' +
        camps.map((c) => '<option value="' + escHtml(c) + '">📢 ' + escHtml(c) + '</option>').join('');
    }
  }

  function renderKpisResumen() {
    const m = state.meta || {};
    const kpiChats = document.getElementById('tlpKpiChats');
    const kpiMsgs = document.getElementById('tlpKpiMsgs');
    const kpiRango = document.getElementById('tlpKpiRango');
    const kpiOps = document.getElementById('tlpKpiOps');
    if (kpiChats) kpiChats.textContent = Number(m.total_chats || state.chats.length || 0).toLocaleString('es-AR');
    if (kpiMsgs) kpiMsgs.textContent = Number(m.total_messages || 0).toLocaleString('es-AR');
    if (kpiRango) kpiRango.textContent = (m.min_day && m.max_day) ? (m.min_day + ' — ' + m.max_day) : '-';
    if (kpiOps) kpiOps.textContent = Array.isArray(m.operators) ? String(m.operators.length) : '0';
  }

  function aplicarFiltrosTeleprom(resetPage) {
    const q = String((document.getElementById('tlpSearchInput') || {}).value || '').trim().toLowerCase();
    const op = String((document.getElementById('tlpFilterOperator') || {}).value || '');
    const camp = String((document.getElementById('tlpFilterCampaign') || {}).value || '');
    const flag = String((document.getElementById('tlpFilterFlag') || {}).value || '');

    state.filtered = state.chats.filter((c) => {
      if (op === '__BOT__') {
        if (c.ops && c.ops.length > 0) return false;
      } else if (op) {
        if (!c.ops || !c.ops.includes(op)) return false;
      }
      if (camp && (!c.camps || !c.camps.includes(camp))) return false;
      if (flag === 'in' && !(c.in > 0)) return false;
      if (flag === 'err' && !c.err) return false;
      if (flag === 'out_only' && c.in > 0) return false;
      if (q) {
        const hay = (c.p + ' ' + formatPhoneAr(c.p) + ' ' + (c.pv || '') + ' ' + (c.ops || []).join(' ') + ' ' + (c.camps || []).join(' ')).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (resetPage) state.page = 1;
    renderChatList();
  }

  function renderChatList() {
    const listEl = document.getElementById('tlpChatList');
    const pagEl = document.getElementById('tlpListPagination');
    const countEl = document.getElementById('tlpFilteredCount');
    if (!listEl) return;

    const total = state.filtered.length;
    if (countEl) countEl.textContent = total.toLocaleString('es-AR') + ' chats';

    const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
    state.page = Math.min(Math.max(1, state.page), totalPages);
    const startIdx = (state.page - 1) * state.pageSize;
    const endIdx = Math.min(startIdx + state.pageSize, total);
    const slice = state.filtered.slice(startIdx, endIdx);

    if (slice.length === 0) {
      listEl.innerHTML = '<div class="tlp-empty-list">No se encontraron conversaciones con esos filtros.</div>';
    } else {
      listEl.innerHTML = slice.map((c) => {
        const active = c.p === state.selectedPhone;
        const dirIcon = c.d === 'in' ? '📩' : '↩️';
        const opTag = (c.ops && c.ops.length) ? '<span class="tlp-mini-badge tlp-mini-badge--op">' + escHtml(c.ops[0].split('@')[0]) + '</span>' : '';
        const errTag = c.err ? '<span class="tlp-mini-badge tlp-mini-badge--err" title="Contiene mensajes fallidos">⚠️</span>' : '';
        return '<button type="button" class="tlp-wa-chat-item' + (active ? ' active' : '') + '" onclick="window.seleccionarChatTeleprom(\'' + escHtml(c.p) + '\')">' +
          '<div class="tlp-wa-avatar" aria-hidden="true">' + escHtml(c.p.slice(-2)) + '</div>' +
          '<div class="tlp-wa-chat-meta">' +
            '<div class="tlp-wa-chat-top">' +
              '<span class="tlp-wa-chat-phone">' + escHtml(formatPhoneAr(c.p)) + '</span>' +
              '<span class="tlp-wa-chat-time">' + escHtml(c.dt || c.fdt || '') + '</span>' +
            '</div>' +
            '<div class="tlp-wa-chat-preview">' + dirIcon + ' ' + escHtml(limpiarTextoTeleprom(c.pv) || '(sin texto)') + '</div>' +
            '<div class="tlp-wa-chat-tags">' +
              '<span class="tlp-mini-badge">' + c.n + ' msgs</span>' +
              opTag + errTag +
            '</div>' +
          '</div>' +
        '</button>';
      }).join('');
    }

    if (pagEl) {
      if (total === 0) {
        pagEl.style.display = 'none';
        pagEl.innerHTML = '';
      } else {
        pagEl.style.display = 'flex';
        pagEl.innerHTML =
          '<select class="tlp-pag-select" aria-label="Chats por página" onchange="window.cambiarTamanoPaginaTeleprom(this.value)">' +
            '<option value="5"' + (state.pageSize === 5 ? ' selected' : '') + '>5</option>' +
            '<option value="10"' + (state.pageSize === 10 ? ' selected' : '') + '>10</option>' +
            '<option value="20"' + (state.pageSize === 20 ? ' selected' : '') + '>20</option>' +
            '<option value="50"' + (state.pageSize === 50 ? ' selected' : '') + '>50</option>' +
          '</select>' +
          '<span class="tlp-pag-info">' + (startIdx + 1) + '–' + endIdx + ' / ' + total + '</span>' +
          '<div class="tlp-pag-btns">' +
            '<button type="button" class="tlp-pag-btn" ' + (state.page <= 1 ? 'disabled ' : '') + 'onclick="window.irPaginaTeleprom(' + (state.page - 1) + ')">«</button>' +
            '<span class="tlp-pag-num">' + state.page + '/' + totalPages + '</span>' +
            '<button type="button" class="tlp-pag-btn" ' + (state.page >= totalPages ? 'disabled ' : '') + 'onclick="window.irPaginaTeleprom(' + (state.page + 1) + ')">»</button>' +
          '</div>';
      }
    }
  }

  function irPaginaTeleprom(p) {
    state.page = Math.max(1, Number(p) || 1);
    renderChatList();
    const listEl = document.getElementById('tlpChatList');
    if (listEl) listEl.scrollTop = 0;
  }

  function cambiarTamanoPaginaTeleprom(sz) {
    const n = Number(sz);
    if ([5, 10, 20, 50].includes(n)) {
      state.pageSize = n;
      state.page = 1;
      renderChatList();
    }
  }

  async function cargarChunk(chIdx) {
    const key = String(chIdx).padStart(2, '0');
    if (state.chunksCache[key]) return state.chunksCache[key];
    const ver = (state.meta && state.meta.version) ? ('?v=' + encodeURIComponent(state.meta.version)) : '?v=3';
    const resp = await fetch(state.baseUrl + '/chunks/' + key + '.json' + ver, { cache: 'force-cache' });
    if (!resp.ok) throw new Error('Chunk HTTP ' + resp.status);
    const data = await resp.json();
    state.chunksCache[key] = data;
    return data;
  }

  async function seleccionarChatTeleprom(phone) {
    const chatInfo = state.chats.find((c) => c.p === phone);
    if (!chatInfo) return;
    state.selectedPhone = phone;
    state.chatQuery = '';
    const searchInChat = document.getElementById('tlpChatSearchInput');
    if (searchInChat) searchInChat.value = '';
    renderChatList();

    const shell = document.getElementById('tlpWaShell');
    if (shell) shell.classList.add('tlp-mobile-chat-open');

    const msgContainer = document.getElementById('tlpMessagesBody');
    const headerTitle = document.getElementById('tlpActivePhone');
    const headerSub = document.getElementById('tlpActiveSub');
    const headerAvatar = document.getElementById('tlpActiveAvatar');
    const actionsEl = document.getElementById('tlpActiveActions');

    if (headerTitle) headerTitle.textContent = formatPhoneAr(phone);
    if (headerAvatar) headerAvatar.textContent = phone.slice(-2);
    if (headerSub) headerSub.textContent = chatInfo.n + ' mensajes (' + chatInfo.in + ' entrantes · ' + chatInfo.out + ' salientes)';
    if (actionsEl) actionsEl.style.display = 'inline-flex';
    if (msgContainer) {
      msgContainer.innerHTML = '<div class="tlp-empty-chat">⏳ Cargando mensajes de ' + escHtml(formatPhoneAr(phone)) + '...</div>';
    }

    try {
      const chunk = await cargarChunk(chatInfo.ch);
      if (state.selectedPhone !== phone) return;
      const msgs = Array.isArray(chunk[phone]) ? chunk[phone] : [];
      renderMensajesChat(chatInfo, msgs);
    } catch (err) {
      if (msgContainer) {
        msgContainer.innerHTML = '<div class="tlp-empty-chat" style="color:#b91c1c;">❌ Error cargando mensajes: ' + escHtml((err && err.message) || err) + '</div>';
      }
    }
  }

  function iconoEstadoWa(st) {
    const low = String(st || '').toLowerCase();
    if (low.includes('fallido') || low.includes('invalido')) return '<span class="tlp-tick tlp-tick--err" title="' + escHtml(st) + '">⚠️</span>';
    if (low.includes('leído') || low.includes('leido')) return '<span class="tlp-tick tlp-tick--read" title="Leído">✓✓</span>';
    if (low.includes('entregado')) return '<span class="tlp-tick" title="Entregado">✓✓</span>';
    if (low.includes('enviado') || low.includes('encolado')) return '<span class="tlp-tick" title="' + escHtml(st) + '">✓</span>';
    return '';
  }

  function renderMensajesChat(chatInfo, msgs) {
    const msgContainer = document.getElementById('tlpMessagesBody');
    if (!msgContainer) return;

    const q = String(state.chatQuery || '').trim().toLowerCase();
    const list = q ? msgs.filter((m) => (m.m || '').toLowerCase().includes(q) || (m.op || '').toLowerCase().includes(q) || (m.c || '').toLowerCase().includes(q)) : msgs;

    if (!list.length) {
      msgContainer.innerHTML = '<div class="tlp-empty-chat">No hay mensajes que coincidan con la búsqueda en este chat.</div>';
      return;
    }

    let lastDay = '';
    const htmlParts = [];
    for (const m of list) {
      if (m.day && m.day !== lastDay) {
        lastDay = m.day;
        htmlParts.push('<div class="tlp-date-sep"><span>' + escHtml(m.day) + '</span></div>');
      }
      const isNote = Boolean(m.n);
      const isIn = m.d === 'in';
      const rowCls = isNote ? 'tlp-msg-row tlp-msg-row--note' : (isIn ? 'tlp-msg-row tlp-msg-row--in' : 'tlp-msg-row tlp-msg-row--out');
      const bubCls = isNote ? 'tlp-msg-bubble tlp-msg-note' : (isIn ? 'tlp-msg-bubble tlp-msg-in' : 'tlp-msg-bubble tlp-msg-out');

      let senderHdr = '';
      if (isNote) {
        senderHdr = '<div class="tlp-msg-sender tlp-msg-sender--note">📝 Nota interna' + (m.op ? ' · ' + escHtml(m.op) : '') + '</div>';
      } else if (!isIn && (m.op || m.c)) {
        const parts = [];
        if (m.op) parts.push('👤 ' + escHtml(m.op));
        if (m.c) parts.push('📢 ' + escHtml(m.c));
        senderHdr = '<div class="tlp-msg-sender">' + parts.join(' · ') + '</div>';
      }

      const mediaUrl = safeUrl(m.u);
      let mediaHtml = '';
      if (mediaUrl) {
        const tipoLbl = m.t === 'image' ? '🖼️ Imagen adjunta' : (m.t === 'audio' ? '🎵 Audio' : (m.t === 'video' ? '🎬 Video' : '📎 Archivo adjunto'));
        mediaHtml = '<div class="tlp-msg-media"><a href="' + escHtml(mediaUrl) + '" target="_blank" rel="noopener noreferrer">' + tipoLbl + ' · Abrir enlace ↗</a></div>';
      } else if (m.t && m.t !== 'text' && !m.m) {
        mediaHtml = '<div class="tlp-msg-media-muted">[' + escHtml(m.t) + ']</div>';
      }

      const errHtml = m.e ? '<div class="tlp-msg-error">⚠️ ' + escHtml(m.e) + '</div>' : '';
      const timeOnly = m.dt ? (m.dt.split(' ')[1] || m.dt) : '';
      const tickHtml = isIn ? '' : iconoEstadoWa(m.st);

      htmlParts.push(
        '<div class="' + rowCls + '">' +
          '<div class="' + bubCls + '">' +
            senderHdr +
            mediaHtml +
            (m.m ? '<div class="tlp-msg-text">' + highlightText(m.m, q) + '</div>' : '') +
            errHtml +
            '<div class="tlp-msg-foot"><span>' + escHtml(timeOnly) + '</span>' + tickHtml + '</div>' +
          '</div>' +
        '</div>'
      );
    }

    msgContainer.innerHTML = htmlParts.join('');
    if (!q) msgContainer.scrollTop = msgContainer.scrollHeight;
  }

  async function filtrarDentroDelChatTeleprom() {
    const inp = document.getElementById('tlpChatSearchInput');
    state.chatQuery = inp ? inp.value : '';
    if (!state.selectedPhone) return;
    const chatInfo = state.chats.find((c) => c.p === state.selectedPhone);
    if (!chatInfo) return;
    const chunk = await cargarChunk(chatInfo.ch);
    renderMensajesChat(chatInfo, chunk[state.selectedPhone] || []);
  }

  function volverListaChatsTelepromMobile() {
    const shell = document.getElementById('tlpWaShell');
    if (shell) shell.classList.remove('tlp-mobile-chat-open');
  }

  function copiarTelefonoTeleprom() {
    if (!state.selectedPhone) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(state.selectedPhone).then(() => {
        if (typeof global.showToast === 'function') global.showToast('📋 Teléfono copiado: ' + state.selectedPhone);
      }).catch(() => {});
    }
  }

  async function exportarChatActualTelepromTxt() {
    if (!state.selectedPhone) return;
    const chatInfo = state.chats.find((c) => c.p === state.selectedPhone);
    if (!chatInfo) return;
    const chunk = await cargarChunk(chatInfo.ch);
    const msgs = chunk[state.selectedPhone] || [];
    const lines = msgs.map((m) => {
      const who = m.d === 'in' ? formatPhoneAr(state.selectedPhone) : (m.op || m.c || 'Mutual Modelo');
      const body = [m.m, m.u ? '[Adjunto: ' + m.u + ']' : '', m.e ? '[Error: ' + m.e + ']' : ''].filter(Boolean).join(' ');
      return '[' + (m.dt || '-') + '] ' + who + ': ' + body;
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'teleprom_whatsapp_' + state.selectedPhone + '.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  global.initHistorialTelepromView = initHistorialTelepromView;
  global.aplicarFiltrosTeleprom = aplicarFiltrosTeleprom;
  global.irPaginaTeleprom = irPaginaTeleprom;
  global.cambiarTamanoPaginaTeleprom = cambiarTamanoPaginaTeleprom;
  global.seleccionarChatTeleprom = seleccionarChatTeleprom;
  global.filtrarDentroDelChatTeleprom = filtrarDentroDelChatTeleprom;
  global.volverListaChatsTelepromMobile = volverListaChatsTelepromMobile;
  global.copiarTelefonoTeleprom = copiarTelefonoTeleprom;
  global.exportarChatActualTelepromTxt = exportarChatActualTelepromTxt;
})(window);
