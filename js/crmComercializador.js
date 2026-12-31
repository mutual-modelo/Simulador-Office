    /* ========================================================================
       4. ESTADO DE VISTAS CONMUTABLES (TABLA, KANBAN, CALENDARIO)
       ======================================================================== */
    const vistaModulosState = {
      comercializador: 'tabla', // 'tabla' | 'kanban' | 'calendario'
      mutualPropias: 'tabla',
      mutual: 'tabla',
      calDateComercializador: new Date(),
      calDateMutualPropias: new Date(),
      calDateMutual: new Date()
    };

    function setVistaModulo(moduloKey, modo) {
      if (modo === undefined && (moduloKey === 'auditoria' || moduloKey === 'tabla' || moduloKey === 'kanban' || moduloKey === 'calendario')) {
        modo = moduloKey;
        moduloKey = 'mutual';
      }
      if (modo === 'auditoria' || moduloKey === 'auditoria-ia') {
        cambiarVistaPrincipal('auditoria-ia');
        return;
      }
      vistaModulosState[moduloKey] = modo;
      if (moduloKey === 'comercializador') {
        document.querySelectorAll('#view-comercializador .view-switcher-btn').forEach(b => b.classList.remove('active'));
        document.getElementById('btnViewCom-' + modo)?.classList.add('active');
        document.getElementById('wrapperComercialTabla').style.display = (modo === 'tabla') ? 'block' : 'none';
        document.getElementById('wrapperComercialKanban').style.display = (modo === 'kanban') ? 'block' : 'none';
        document.getElementById('wrapperComercialCalendario').style.display = (modo === 'calendario') ? 'block' : 'none';
        renderModuloComercializador();
      } else if (moduloKey === 'mutualPropias') {
        document.querySelectorAll('#view-mutual-propias .view-switcher-btn').forEach(b => b.classList.remove('active'));
        document.getElementById('btnViewMutProp-' + modo)?.classList.add('active');
        document.getElementById('wrapperMutualPropiasTabla').style.display = (modo === 'tabla') ? 'block' : 'none';
        document.getElementById('wrapperMutualPropiasKanban').style.display = (modo === 'kanban') ? 'block' : 'none';
        document.getElementById('wrapperMutualPropiasCalendario').style.display = (modo === 'calendario') ? 'block' : 'none';
        renderModuloMutualPropias();
      } else {
        document.querySelectorAll('#view-mutual .view-switcher-btn').forEach(b => b.classList.remove('active'));
        document.getElementById('btnViewMut-' + modo)?.classList.add('active');
        document.getElementById('wrapperMutualTabla').style.display = (modo === 'tabla') ? 'block' : 'none';
        document.getElementById('wrapperMutualKanban').style.display = (modo === 'kanban') ? 'block' : 'none';
        document.getElementById('wrapperMutualCalendario').style.display = (modo === 'calendario') ? 'block' : 'none';
        renderModuloMutual();
      }
    }

    function cambiarVista(moduloKey, modo) {
      setVistaModulo(moduloKey, modo);
    }

    function matchLineaFiltro(prestamo, filtroLinea) {
      if (!filtroLinea) return true;
      if (!prestamo) return false;
      const l = String(prestamo.linea || '').toLowerCase().trim();
      const ln = String(prestamo.lineaNombre || '').toLowerCase().trim();
      const f = String(filtroLinea).toLowerCase().trim();
      if (f.includes('fedem')) {
        return l.includes('fedem') || ln.includes('fedem') || l === 'fedem';
      }
      if (f.includes('quad') || f.includes('muni')) {
        return l.includes('muni') || l.includes('quad') || ln.includes('muni') || ln.includes('quad');
      }
      if (f.includes('sidecreer')) {
        return l.includes('sidecreer') || ln.includes('sidecreer');
      }
      return l === f || ln === f;
    }

    function limpiarFiltros(modulo) {
      if (modulo === 'comercializador') {
        const ids = ['filtroComercialTexto', 'filtroComercialLinea', 'filtroComercialEstado', 'filtroComercialAsesor', 'filtroComercialFechaDesde', 'filtroComercialFechaHasta'];
        ids.forEach(id => {
          const el = document.getElementById(id);
          if (el) el.value = '';
        });
        filtrarGestionesComercializador();
      } else if (modulo === 'mutualPropias') {
        const ids = ['filtroMutualPropiasTexto', 'filtroMutualPropiasLinea', 'filtroMutualPropiasEstado', 'filtroMutualPropiasCanal', 'filtroMutualPropiasOrganismo', 'filtroMutualPropiasFechaDesde', 'filtroMutualPropiasFechaHasta'];
        ids.forEach(id => {
          const el = document.getElementById(id);
          if (el) el.value = '';
        });
        filtrarGestionesMutualPropias();
      } else if (modulo === 'mutual') {
        const ids = ['filtroMutualTexto', 'filtroMutualLinea', 'filtroMutualEstado', 'filtroMutualOrganizacion', 'filtroMutualComercial', 'filtroMutualOrganismo', 'filtroMutualFechaDesde', 'filtroMutualFechaHasta'];
        ids.forEach(id => {
          const el = document.getElementById(id);
          if (el) el.value = '';
        });
        filtrarGestionesMutual();
      }
      if (typeof _vistaActivaPorModulo === 'object') {
        _vistaActivaPorModulo[modulo] = 'preset_todas';
        renderVistasGuardadas(modulo);
      }
    }

    function navegarCalendario(moduloKey, delta) {
      const prop = (moduloKey === 'comercializador') ? 'calDateComercializador' :
                   (moduloKey === 'mutualPropias') ? 'calDateMutualPropias' : 'calDateMutual';
      if (delta === 0) {
        vistaModulosState[prop] = new Date();
      } else {
        const d = new Date(vistaModulosState[prop]);
        d.setMonth(d.getMonth() + delta);
        vistaModulosState[prop] = d;
      }
      if (moduloKey === 'comercializador') renderCalendarioModulo('comercializador');
      else if (moduloKey === 'mutualPropias') renderCalendarioModulo('mutualPropias');
      else renderCalendarioModulo('mutual');
    }

    /* ========================================================================
       4.B REGLAS DE VISIBILIDAD Y PERMISOS (RBAC EN BANDEJAS)
       ======================================================================== */
    function filtrarSolicitudesParaBandeja(solicitudes, usuarioActual) {
      if (!Array.isArray(solicitudes) || !usuarioActual) return [];
      const rol = String(usuarioActual.rol || '').toLowerCase().trim();
      const userId = String(usuarioActual.id || usuarioActual.usuario_id || usuarioActual.idUsuario || '').trim();
      const miNombre = String(usuarioActual.nombre || '').toLowerCase().trim();
      const userOrgId = String(usuarioActual.organizacion_id || usuarioActual.idOrganizacion || '').trim();

      return solicitudes.filter(sol => {
        if (!sol) return false;
        // 1. El Admin ve el 100%
        if (rol === 'admin' || rol === 'administrador') {
          return true;
        }

        const solAsesorId = String(sol.usuario_id || sol.idAsesor || sol.idUsuarioAsesor || sol.ID_Usuario_Asesor || '').trim();
        const analistaAsignado = String(sol.analistaAsignado || sol.Analista_Asignado || '').toLowerCase().trim();
        const origenCanal = String(sol.origen_canal || sol.origenCanal || sol.Origen_Canal || '').toLowerCase();
        const orgIdSol = String(sol.organizacion_id || sol.idOrganizacion || sol.ID_Organizacion || '').toLowerCase();
        const comercializadorLower = String(sol.comercializador || '').toLowerCase().trim();

        // 2. El Analista / Personal Interno Mutual ve toda la cartera (Sede Central + Red Comercial)
        if (rol === 'analista' || rol.includes('analista') || rol.includes('asesor mutual')) {
          return true;
        }

        // 3. El Titular de Organización ve todas las de su Organización
        if (usuarioActual.esTitular === true || usuarioActual.es_titular_organizacion === true || rol.includes('titular')) {
          const rawOrgSol = String(sol.organizacion_id || sol.idOrganizacion || sol.ID_Organizacion || '').toLowerCase().trim();
          const rawOrgNomSol = String(sol.nombre_organizacion || sol.nombreOrganizacion || sol.Nombre_Organizacion || '').toLowerCase().trim();
          const userOrgNom = String(usuarioActual.nombre_organizacion || usuarioActual.nombreOrganizacion || '').toLowerCase().trim();
          return (userOrgId && rawOrgSol === userOrgId.toLowerCase()) || (userOrgNom && rawOrgNomSol === userOrgNom);
        }

        // 4. El Asesor Comercial solo ve sus propias solicitudes creadas
        const solNombreClean = comercializadorLower.replace(/\s*\(sede central\)\s*/gi, '').trim();
        return Boolean(
          (userId && solAsesorId && solAsesorId === userId) ||
          (miNombre && (comercializadorLower === miNombre || solNombreClean === miNombre))
        );
      });
    }

    /* ========================================================================
       5. GESTIONES DEL COMERCIALIZADOR (TAB 2)
       ======================================================================== */
    function getListaFiltradaComercializador() {
      const session = getSession(); if (!session) return [];
      const all = getStoredSolicitudes();
      const isTitular = !!session.es_titular_organizacion;
      const isAdmin = (session.rol === 'Admin');

      const list = filtrarSolicitudesParaBandeja(all, session);

      const q = (document.getElementById('filtroComercialTexto')?.value || '').toLowerCase().trim();
      const linea = document.getElementById('filtroComercialLinea')?.value || '';
      const fDesde = document.getElementById('filtroComercialFechaDesde')?.value || '';
      const fHasta = document.getElementById('filtroComercialFechaHasta')?.value || '';
      const est = document.getElementById('filtroComercialEstado')?.value || '';
      const cboAsesor = document.getElementById('filtroComercialAsesor');
      const filAsesor = (cboAsesor && (isTitular || isAdmin)) ? cboAsesor.value : '';

      return list.filter(s => {
        const idDef = (s.id_definitivo || '').toLowerCase();
        const idProv = (s.id_provisorio || '').toLowerCase();
        const matchQ = !q || String(s.id).includes(q) || idDef.includes(q) || idProv.includes(q) ||
          (s.solicitante?.dni && String(s.solicitante.dni).includes(q)) ||
          (s.solicitante?.nombre && s.solicitante.nombre.toLowerCase().includes(q)) ||
          (s.comercializador && s.comercializador.toLowerCase().includes(q));

        const matchLinea = matchLineaFiltro(s.prestamo, linea);
        const matchEst = !est || (s.estado === est || (est === 'En Análisis' && (s.estado === 'En Análisis' || s.estado === 'En Gestión' || s.estado === 'En Evaluación')));
        const matchAsesor = !filAsesor || s.comercializador === filAsesor;

        let matchFecha = true;
        if (fDesde || fHasta) {
          const sFecha = formatearFechaClaveLocal(obtenerFechaSolicitud(s));
          if (!sFecha || (fDesde && sFecha < fDesde) || (fHasta && sFecha > fHasta)) matchFecha = false;
        }

        return matchQ && matchLinea && matchEst && matchAsesor && matchFecha;
      });
    }

    function renderModuloComercializador() {
      const session = getSession(); if (!session) return;
      renderVistasGuardadas('comercializador');
      const isTitular = !!session.es_titular_organizacion;
      const isAdmin = (session.rol === 'Admin');

      const thAsesor = document.getElementById('colHeadAsesor');
      const cboAsesor = document.getElementById('filtroComercialAsesor');
      const wrapAsesor = document.getElementById('wrapFiltroComercialAsesor');
      const showAsesorCol = (isTitular || isAdmin);
      if (thAsesor) thAsesor.style.display = showAsesorCol ? '' : 'none';
      if (wrapAsesor) wrapAsesor.style.display = showAsesorCol ? 'flex' : 'none';

      const titMod = document.getElementById('lblTituloModuloComercial');
      const subMod = document.getElementById('lblSubtituloModuloComercial');
      if (titMod && subMod) {
        if (isTitular && !isAdmin) {
          titMod.innerHTML = '🏢 Gestiones de ' + (session.nombre_organizacion || 'la Organización') + ' <span style="font-size:0.75rem;background:#e0f2fe;color:#0369a1;padding:2px 8px;border-radius:12px;font-weight:700;">Vista Titular</span>';
          subMod.textContent = 'Control de solicitudes propias y de todos los asesores asignados a tu organización.';
        } else {
          titMod.textContent = '📁 Mis Gestiones de Ayudas Económicas';
          subMod.textContent = 'Registro, carga de documentación y seguimiento de solicitudes originadas.';
        }
      }

      if (cboAsesor && showAsesorCol) {
        cboAsesor.style.display = '';
        const all = getStoredSolicitudes();
        const list = isAdmin ? all : all.filter(s => s.organizacion_id === session.organizacion_id);
        const currentVal = cboAsesor.value;
        const asesores = [...new Set(list.map(s => s.comercializador).filter(Boolean))];
        poblarSelectPorLotes(cboAsesor, asesores, 'Todos los Asesores (' + asesores.length + ')', currentVal);
      } else if (cboAsesor) {
        cboAsesor.style.display = 'none';
      }

      const filtered = getListaFiltradaComercializador();
      const lbl = document.getElementById('lblTotalComercializador');
      if (lbl) lbl.textContent = filtered.length + ' solicitudes registradas';

      const modo = vistaModulosState.comercializador;
      if (modo === 'tabla') renderTablaComercializador(filtered, showAsesorCol);
      else if (modo === 'kanban') renderKanbanModulo('comercializador', filtered);
      else if (modo === 'calendario') renderCalendarioModulo('comercializador', filtered);
    }

    window.crmPaginacionState = window.crmPaginacionState || {};
    window._crmPaginarCallbacks = window._crmPaginarCallbacks || {};

    window.resetearPaginacionTabla_ = function (key) {
      if (!window.crmPaginacionState[key]) {
        window.crmPaginacionState[key] = { page: 1, pageSize: 10 };
      } else {
        window.crmPaginacionState[key].page = 1;
      }
    };

    window._crmPaginarCambiar = function (key, newPage, newPageSize) {
      const st = window.crmPaginacionState[key] || { page: 1, pageSize: 10 };
      if (newPageSize !== undefined && newPageSize !== null) {
        const parsedSize = Number(newPageSize);
        if ([5, 10, 20].includes(parsedSize)) {
          st.pageSize = parsedSize;
          st.page = 1;
        }
      }
      if (newPage !== undefined && newPage !== null) {
        const parsedPage = Number(newPage);
        if (Number.isFinite(parsedPage) && parsedPage >= 1) {
          st.page = parsedPage;
        }
      }
      window.crmPaginacionState[key] = st;
      const cb = window._crmPaginarCallbacks[key];
      if (typeof cb === 'function') cb();
    };

    window.paginarYRenderizarBarra_ = function (key, items, containerId, onChangeCb) {
      const lista = Array.isArray(items) ? items : [];
      const st = window.crmPaginacionState[key] || { page: 1, pageSize: 10 };
      if (![5, 10, 20].includes(Number(st.pageSize))) st.pageSize = 10;
      const total = lista.length;
      const totalPages = Math.max(1, Math.ceil(total / st.pageSize));
      st.page = Math.min(Math.max(1, Number(st.page) || 1), totalPages);
      window.crmPaginacionState[key] = st;
      if (typeof onChangeCb === 'function') window._crmPaginarCallbacks[key] = onChangeCb;

      const startIdx = (st.page - 1) * st.pageSize;
      const endIdx = Math.min(startIdx + st.pageSize, total);
      const slice = lista.slice(startIdx, endIdx);

      const cont = document.getElementById(containerId);
      if (cont) {
        if (total === 0) {
          cont.style.display = 'none';
          cont.innerHTML = '';
        } else {
          cont.style.display = 'flex';
          const keySafe = String(key).replace(/[^a-zA-Z0-9_-]/g, '');
          const pages = [];
          if (totalPages <= 7) {
            for (let p = 1; p <= totalPages; p++) pages.push(p);
          } else {
            pages.push(1);
            if (st.page > 3) pages.push('...');
            const pMin = Math.max(2, st.page - 1);
            const pMax = Math.min(totalPages - 1, st.page + 1);
            for (let p = pMin; p <= pMax; p++) pages.push(p);
            if (st.page < totalPages - 2) pages.push('...');
            pages.push(totalPages);
          }

          const btnsHtml = pages.map((p) => {
            if (p === '...') return '<span class="crm-pagination-ellipsis" aria-hidden="true">…</span>';
            const act = p === st.page;
            return '<button type="button" class="crm-pagination-btn' + (act ? ' active' : '') + '"' +
              (act ? ' aria-current="page"' : '') +
              ' onclick="window._crmPaginarCambiar(\'' + keySafe + '\',' + p + ',null)">' + p + '</button>';
          }).join('');

          cont.innerHTML =
            '<div class="crm-pagination-left">' +
              '<label class="crm-pagination-size-label">' +
                '<span>Mostrar</span>' +
                '<select class="crm-pagination-select" aria-label="Resultados por página" onchange="window._crmPaginarCambiar(\'' + keySafe + '\',1,this.value)">' +
                  '<option value="5"' + (st.pageSize === 5 ? ' selected' : '') + '>5</option>' +
                  '<option value="10"' + (st.pageSize === 10 ? ' selected' : '') + '>10</option>' +
                  '<option value="20"' + (st.pageSize === 20 ? ' selected' : '') + '>20</option>' +
                '</select>' +
                '<span>por pág.</span>' +
              '</label>' +
              '<span class="crm-pagination-info">Mostrando ' + (startIdx + 1) + '–' + endIdx + ' de ' + total + '</span>' +
            '</div>' +
            '<div class="crm-pagination-controls" role="navigation" aria-label="Paginación de tabla">' +
              '<button type="button" class="crm-pagination-btn" ' + (st.page <= 1 ? 'disabled ' : '') +
                'onclick="window._crmPaginarCambiar(\'' + keySafe + '\',' + (st.page - 1) + ',null)">« Anterior</button>' +
              btnsHtml +
              '<button type="button" class="crm-pagination-btn" ' + (st.page >= totalPages ? 'disabled ' : '') +
                'onclick="window._crmPaginarCambiar(\'' + keySafe + '\',' + (st.page + 1) + ',null)">Siguiente »</button>' +
            '</div>';
        }
      }
      return slice;
    };

    function renderTablaComercializador(filtered, showAsesorCol) {
      const session = getSession();
      const tbody = document.getElementById('tablaComercializadorBody'); if (!tbody) return;
      const pageItems = window.paginarYRenderizarBarra_('comercializador', filtered, 'paginacionComercialTabla', () => renderModuloComercializador());
      if (!filtered.length) {
        const msgVacio = (getStoredSolicitudes().length === 0)
          ? 'No se registran solicitudes en el período seleccionado. Presione "+ Nueva Solicitud" para iniciar un trámite.'
          : 'No se registran solicitudes en el período seleccionado.';
        renderHtmlPorLotes(tbody, '<tr><td colspan="' + (showAsesorCol ? 7 : 6) + '" style="text-align:center;padding:1.5rem;color:var(--text-muted);">' + msgVacio + '</td></tr>');
        return;
      }

      const rowsHtml = pageItems.map(s => {
        const esMio = (s.usuario_id === session.id || s.comercializador === session.nombre);
        const colAsesorHtml = showAsesorCol ?
          '<td><div style="font-weight:700;color:#0f172a;font-size:0.74rem;">' + sanitizeHTML(s.comercializador || '—') + (esMio ? ' <span style="font-size:0.65rem;color:var(--color-brand-blue);font-weight:700;">(Tú)</span>' : '') + '</div><span class="badge-org-tag" style="display:inline-block;margin-top:2px;">' + sanitizeHTML(s.nombre_organizacion || 'Paraná Centro') + '</span></td>' : '';
        const fechaStr = formatearFechaTabla24hs(s.fecha || s.Fecha_Registro);
        const idBadge = renderBadgeIdentificadorExpediente(s);

        const prop = s.propuestaMutual;
        const propHtml = prop && prop.activa ?
          '<div style="font-size:0.71rem;white-space:nowrap;"><span style="color:#166534;font-weight:700;">' + formatMoney(prop.monto) + '</span> (' + prop.cuotas + 'c)<div style="font-size:0.65rem;color:#0369a1;">' + sanitizeHTML(prop.estadoPropuesta || 'Oferta lista') + '</div></div>' :
          '<span style="font-size:0.69rem;color:var(--text-muted);">Sin oferta</span>';

        const domHistTxt = sanitizeHTML(s.domicilio_historico || s.solicitante?.domicilio || 'Sin domicilio declarado');
        const cantObsDocs = (s.adjuntos || []).filter(a => a && a.observado).length +
          (s.requerimientosDocumentales || []).filter(r => r && !r.resuelto).length;
        const alertaDocHtml = cantObsDocs > 0
          ? '<div style="font-size:0.65rem;color:#b45309;font-weight:700;margin-top:2px;">⚠️ ' + cantObsDocs + ' alerta doc.</div>'
          : '';
        const puedeVerDrive = esUsuarioMutualConAccesoDrive(session);
        const docsCount = (s.archivosAdjuntos ? s.archivosAdjuntos.length : (s.adjuntos ? s.adjuntos.length : 0));
        const driveLinkHtml = puedeVerDrive
          ? (s.carpetaDriveUrl
              ? '<a href="' + (sanitizeSafeUrl(s.carpetaDriveUrl) || '#') + '" target="_blank" rel="noopener noreferrer" class="crm-btn-docs" data-boveda-id="' + sanitizeHTML(String(s.id)) + '" title="Abrir Legajo Digital en Drive (' + docsCount + ' docs)" onclick="event.stopPropagation()">' +
                  '<svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z"/></svg>' +
                  '<span data-boveda-count="1">' + docsCount + '</span>' +
                '</a>'
              : '<span class="crm-btn-docs" data-boveda-id="' + sanitizeHTML(String(s.id)) + '" title="Legajo Digital (' + docsCount + ' docs)">' +
                  '<svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"/></svg>' +
                  '<span data-boveda-count="1">' + docsCount + '</span>' +
                '</span>')
          : '';

        const sIdEsc = sanitizeHTML(String(s.id || ''));
        return '<tr ondragover="handleDragOverExpedienteRow(event, this)" ondragleave="handleDragLeaveExpedienteRow(this, event)" ondrop="handleDropEnExpedienteItem(event, this, \'' + sIdEsc + '\')">' +
          '<td>' + idBadge + '<div style="font-size:0.67rem;color:#64748b;margin-top:3px;white-space:nowrap;">' + fechaStr + '</div></td>' +
          colAsesorHtml +
          '<td><div class="text-sm font-semibold text-slate-900">' + sanitizeHTML(s.solicitante?.nombre || '—') + '</div><div class="text-xs text-slate-500" style="margin-top:2px;"><span class="font-mono text-slate-600">DNI ' + sanitizeHTML(s.solicitante?.dni || '—') + '</span> · <span class="cell-domicilio-hist" style="max-width:150px;" title="' + domHistTxt + '">📍 ' + domHistTxt + '</span></div></td>' +
          '<td><div class="text-xs font-mono font-bold text-slate-900" style="white-space:nowrap;">' + formatMoney(s.prestamo?.monto || 0) + ' <span class="font-semibold text-slate-500">(' + (s.prestamo?.cuotas || '—') + 'c)</span></div><div class="text-[11px] font-medium text-slate-500" style="margin-top:1px;">' + sanitizeHTML(s.prestamo?.lineaNombre || 'Ayuda Económica') + '</div></td>' +
          '<td>' + propHtml + '</td>' +
          '<td><span class="badge-status badge-' + String(s.estado || 'Pendiente').replace(/\s/g, '') + '">' + sanitizeHTML(s.estado || 'Pendiente') + '</span>' + alertaDocHtml + '</td>' +
          '<td style="text-align:center;"><div class="crm-actions-group">' +
            '<button type="button" class="btn-ver-expediente crm-btn-expediente" data-id="' + sIdEsc + '" data-id-provisorio="' + sanitizeHTML(String(s.id_provisorio || s.idProvisorio || s.id || '')) + '" title="Abrir Ficha del Expediente">' +
              '<svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>' +
              '<span>Ver Ficha</span>' +
            '</button>' +
            renderMenuAccionesFilaCrm_(s, driveLinkHtml, '') +
          '</div></td>' +
          '</tr>';
      }).join('');
      renderHtmlPorLotes(tbody, rowsHtml);
    }

    function filtrarGestionesComercializador() {
      window.resetearPaginacionTabla_('comercializador');
      renderModuloComercializador();
    }

    function esUsuarioRolMutualOAdmin(sessionObj) {
      const s = sessionObj || (typeof getSession === 'function' ? getSession() : null);
      if (!s || !s.rol) return false;
      const rolLow = String(s.rol).toLowerCase();
      return (
        rolLow.includes('admin') ||
        rolLow.includes('analista') ||
        rolLow.includes('asesor mutual') ||
        rolLow.includes('supervisor') ||
        (rolLow.includes('mutual') && !rolLow.includes('comercial'))
      );
    }

    window._origenModalAlta = 'comercializador';
    function abrirModalAltaSolicitud(origen = 'comercializador') {
      const session = getSession();
      const esMutualOAdmin = esUsuarioRolMutualOAdmin(session);
      const origenEfectivo = (origen === 'mutual_sede' && esMutualOAdmin) ? 'mutual_sede' : 'comercializador';
      window._origenModalAlta = origenEfectivo;
      document.getElementById('formAltaSolicitud')?.reset();
      window._bloqueoAntiguedadMinima = false;
      window._bloqueoEdadMaxima = false;
      calcularAntiguedadReactiva('');
      const bannerAud = document.getElementById('bannerResumenAuditoriaModalAlta');
      if (bannerAud) {
        bannerAud.style.display = 'none';
        bannerAud.innerHTML = '';
      }
      const bannerRech = document.getElementById('bannerAlertaDocsRechazadosAlta');
      if (bannerRech) {
        bannerRech.style.display = 'none';
        bannerRech.innerHTML = '';
      }

      // Sincronizar con el simulador activo para no perder el Plan Deseado ni el Monto simulado
      const lineaSim = (typeof state !== 'undefined' && state.linea) ? state.linea : 'fedem';
      const selLinea = document.getElementById('solLinea');
      if (selLinea) selLinea.value = lineaSim;
      ajustarPlazosModalAlta(lineaSim);

      let plazoSim = (typeof state !== 'undefined' && state.plazo) ? state.plazo : 12;
      if (lineaSim === 'muni' && plazoSim !== 12 && plazoSim !== 24) plazoSim = 12;
      const selPlazo = document.getElementById('solPlazo');
      if (selPlazo) selPlazo.value = String(plazoSim);

      let montoNetoSim = 100000;
      if (typeof state !== 'undefined' && state.montoInputRaw > 0) {
        if (state.modo === 'cuota' && typeof calculateSimulation === 'function') {
          const calc = calculateSimulation(lineaSim, plazoSim, 'cuota', state.montoInputRaw);
          montoNetoSim = (calc && calc.neto > 0) ? Math.round(calc.neto) : state.montoInputRaw;
        } else {
          montoNetoSim = Math.round(state.montoInputRaw);
        }
      }
      const inpMonto = document.getElementById('solMonto');
      if (inpMonto) {
        inpMonto.value = String(montoNetoSim);
        inpMonto.dataset.lastValid = String(montoNetoSim);
      }

      handleOrganismoChange('Provincial', 'solLegajo');
      resetDocumentRows('formAltaSolicitud');
      recalcularValidacionesEdadYCuotas();
      const b = document.getElementById('badgePadronDni'); if (b) b.style.display = 'none';
      const groupCanal = document.getElementById('groupCanalIngresoModal');
      const titleSpan = document.getElementById('lblAltaModalTitle');
      const grpDocsMut = document.getElementById('groupDocsInternosMutual');
      if (grpDocsMut) grpDocsMut.style.display = (origenEfectivo === 'mutual_sede' || esMutualOAdmin) ? 'block' : 'none';
      if (origenEfectivo === 'mutual_sede') {
        if (groupCanal) groupCanal.style.display = 'block';
        if (titleSpan) titleSpan.textContent = '🏛️ Nueva Solicitud Mutual (Sede Central / WhatsApp)';
      } else {
        if (groupCanal) groupCanal.style.display = 'none';
        if (titleSpan) titleSpan.textContent = '📝 Nueva Solicitud de Ayuda Económica';
      }
      abrirModal('modalAltaSolicitud');
      if (typeof window.vincularLeyendaCamposFaltantes === 'function') {
        window.vincularLeyendaCamposFaltantes('formAltaSolicitud');
      }
    }

    function ajustarPlazosModalAlta(linea) {
      const cbo = document.getElementById('solPlazo'); if (!cbo) return;
      cbo.innerHTML = (linea === 'muni') ? '<option value="12" selected>12 cuotas</option><option value="24">24 cuotas</option>' :
        '<option value="6">6 cuotas</option><option value="12" selected>12 cuotas</option><option value="18">18 cuotas</option><option value="24">24 cuotas</option><option value="36">36 cuotas</option><option value="48">48 cuotas</option>';
      if (typeof recalcularValidacionesEdadYCuotas === 'function') {
        recalcularValidacionesEdadYCuotas();
      }
    }

    function obtenerValorInput(listaIds, valorDefault = '') {
      if (!Array.isArray(listaIds)) listaIds = [listaIds];
      for (const id of listaIds) {
        if (!id) continue;
        const el = document.getElementById(id);
        if (!el) continue;
        const raw = (el.value !== undefined && el.value !== null) ? String(el.value).trim() : String(el.textContent || '').trim();
        if (raw !== '') return raw;
      }
      return valorDefault;
    }

    function parsearNumeroTolerante(rawVal, fallback = 0) {
      if (typeof rawVal === 'number') return isFinite(rawVal) ? rawVal : fallback;
      if (rawVal === null || rawVal === undefined) return fallback;
      let str = String(rawVal).replace(/[$ARS\s]/gi, '').trim();
      if (!str) return fallback;
      if (str.includes(',') && str.includes('.')) {
        str = str.replace(/\./g, '').replace(',', '.');
      } else if (str.includes(',')) {
        str = str.replace(',', '.');
      } else if (/^\d{1,3}(\.\d{3})+$/.test(str)) {
        str = str.replace(/\./g, '');
      }
      const num = parseFloat(str);
      return isFinite(num) ? num : fallback;
    }

    async function guardarNuevaSolicitud(e) {
      if (e && e.preventDefault) e.preventDefault();
      const session = getSession(); if (!session) return;

      // 1. Detección silenciosa de bots (Honeypot)
      const botTrap = document.getElementById('form-trap-field-alta')?.value;
      if (botTrap) {
        console.warn('Bot submission blocked.');
        return;
      }

      // 2. Cooldown local anti-spam (3 segundos)
      if (!checkSubmitCooldown('btnGuardarSolicitud', 3000) && !checkSubmitCooldown('btnSubmitAlta', 3000)) return;

      // 3. Extracción tolerante multi-ID de todos los datos del solicitante y simulación
      const dniVal = obtenerValorInput(['solDni', 'solicitud-dni', 'solicitud_dni', 'dni', 'modal-dni'], '').replace(/\D/g, '');
      if (!validarDni(dniVal)) {
        showToast('⚠️ Error: El DNI debe ser numérico y contener entre 7 y 8 dígitos.');
        return;
      }

      const nombreInputVal = obtenerValorInput(['solNombre', 'solicitud-nombre', 'solicitud_nombre', 'apellido_nombre', 'modal-nombre', 'nombre'], '');
      if (!nombreInputVal) {
        showToast('⚠️ Error: Ingrese el Apellido y Nombres del solicitante.');
        return;
      }
      const finalNombre = sanitizeHTML(nombreInputVal);

      const emailVal = obtenerValorInput(['solEmail', 'solicitud-email', 'solicitud_email', 'email'], '');
      if (emailVal && !validarEmail(emailVal)) {
        showToast('⚠️ Error: Ingrese una dirección de email válida.');
        return;
      }

      const celVal = obtenerValorInput(['solCelular', 'solicitud-telefono', 'solicitud_celular', 'telefono', 'celular'], '');
      if (!validarCelular(celVal)) {
        showToast('⚠️ Error: Ingrese un número de celular/teléfono válido (entre 8 y 15 dígitos).');
        return;
      }

      const localidadVal = obtenerValorInput(['solLocalidad', 'solicitud-localidad', 'solicitud_localidad', 'localidad'], 'Entre Ríos');
      const domVal = obtenerValorInput(['solDomicilio', 'solicitud-domicilio', 'solicitud_domicilio', 'domicilio'], '');
      const domHistVal = sanitizeHTML(domVal) || sanitizeHTML(localidadVal) || 'Sin domicilio declarado';
      const cuilVal = obtenerValorInput(['solCuil', 'solicitud-cuil', 'solicitud_cuil', 'cuil'], '');

      const legajoVal = obtenerValorInput(['solLegajo', 'solicitud-legajo', 'solicitud_legajo', 'legajo'], '');
      const categoriaMunicipalVal = obtenerValorInput(['solicitud-categoria-municipal', 'solCategoriaMunicipal', 'categoriaMunicipal'], '');
      const fechaNacVal = obtenerValorInput(['solicitud-fecha-nacimiento', 'solFechaNac', 'fecha_nacimiento', 'solicitud-fecha-nac', 'fecha_nac'], '');
      const sexoVal = obtenerValorInput(['solSexo', 'solicitud-sexo', 'sexo'], '');
      const estadoCivilVal = obtenerValorInput(['solEstadoCivil', 'solicitud-estado-civil', 'estado_civil', 'estadoCivil'], '');
      const condicionVal = obtenerValorInput(['solCondicion', 'solicitud-condicion', 'condicion'], 'Activo');
      const organismoVal = obtenerValorInput(['solOrganismo', 'solicitud-organismo', 'organismo'], 'Provincial');
      if (String(organismoVal).toLowerCase().includes('municipal')) {
        if (!legajoVal) {
          showToast('⚠️ Error: Ingrese el Legajo Municipal del solicitante.');
          return;
        }
        if (!categoriaMunicipalVal) {
          showToast('⚠️ Error: Ingrese la Categoría Municipal del solicitante.');
          return;
        }
      }
      const dependenciaVal = obtenerValorInput(['solDependencia', 'solicitud-dependencia', 'dependencia'], '');
      const cargoVal = obtenerValorInput(['solicitud-cargo', 'solCargo', 'cargo'], '');
      if (!cargoVal) {
        showToast('⚠️ Error: Seleccione el Cargo (Titular o Suplente).');
        return;
      }
      const situacionRevistaVal = '';
      const fechaIngresoVal = obtenerValorInput(['solicitud-fecha-ingreso', 'solFechaIngreso', 'Fecha_Ingreso_Laboral', 'fecha_ingreso_laboral'], '');
      const antiguedadVal = fechaIngresoVal
        ? calcularAntiguedadReactiva(fechaIngresoVal)
        : obtenerValorInput(['solicitud-antiguedad-formateada', 'solAntiguedad', 'solicitud-antiguedad', 'antiguedad'], '');

      if (window._bloqueoAntiguedadMinima) {
        showToast('⛔ El solicitante no cumple con la antigüedad laboral mínima requerida (10 meses).');
        return;
      }

      const lineaRaw = obtenerValorInput(['solLinea', 'solicitud-linea', 'linea_ayuda', 'simulador-linea', 'linea'], (typeof state !== 'undefined' && state.linea) ? state.linea : 'fedem');
      const lineaLow = lineaRaw.toLowerCase();
      const lineaKey = (lineaLow.includes('muni') || lineaLow.includes('quad') || lineaLow.includes('vikingo')) ? 'muni' :
                       lineaLow.includes('sidecreer') ? 'sidecreer' : 'fedem';
      const lineaNombre = (FINANCIAL_DATA[lineaKey] && FINANCIAL_DATA[lineaKey].name) || 'FEDEM Provincial';

      const cuotas = parseInt(obtenerValorInput(['solPlazo', 'solicitud-cuotas', 'cuotas', 'sim-cuotas', 'termSelect'], String((typeof state !== 'undefined' && state.plazo) ? state.plazo : 12)), 10) || 12;

      const edadSubmit = calcularEdadDesdeFecha(fechaNacVal);
      if (edadSubmit !== null && (edadSubmit + (cuotas / 12)) > 80) {
        showToast('⛔ La edad del solicitante (' + edadSubmit + ' años) más el plazo (' + cuotas + ' cuotas) supera el límite de 80 años al finalizar el plan.');
        return;
      }
      if (String(organismoVal).toLowerCase().includes('municipal') && categoriaMunicipalVal) {
        const catNumSubmit = parseInt(categoriaMunicipalVal, 10);
        if (!isNaN(catNumSubmit) && catNumSubmit >= 25 && cuotas > 12) {
          showToast('⛔ Por Categoría Municipal ' + catNumSubmit + ' (≥ 25), el plazo máximo autorizado es de 12 cuotas.');
          return;
        }
        if (!isNaN(catNumSubmit) && catNumSubmit <= 24 && cuotas > 24) {
          showToast('⛔ Por Categoría Municipal ' + catNumSubmit + ' (≤ 24), el plazo máximo autorizado es de 24 cuotas.');
          return;
        }
      }

      let monto = parsearNumeroTolerante(obtenerValorInput(['solMonto', 'solicitud-monto', 'monto_solicitado', 'sim-monto-neto'], '0'), 0);
      if (monto <= 0) {
        const lastValidModal = parsearNumeroTolerante(document.getElementById('solMonto')?.dataset?.lastValid || '0', 0);
        if (lastValidModal > 0) monto = lastValidModal;
      }
      if (monto <= 0) {
        const simRaw = parsearNumeroTolerante(obtenerValorInput(['amountInput'], '0'), 0);
        if (typeof state !== 'undefined' && state.modo === 'cuota' && simRaw > 0 && typeof calculateSimulation === 'function') {
          const calcSim = calculateSimulation(lineaKey, cuotas, 'cuota', simRaw);
          monto = (calcSim && calcSim.neto > 0) ? Math.round(calcSim.neto) : simRaw;
        } else {
          monto = simRaw || ((typeof state !== 'undefined' && state.montoInputRaw > 0) ? state.montoInputRaw : 0);
        }
      }
      if (isNaN(monto) || monto <= 0) {
        showToast('⚠️ Error: El monto solicitado debe ser mayor a $0.');
        return;
      }
      if (monto > 5000000) {
        showToast('⚠️ Error: El monto excede el tope operativo de $5.000.000 para la línea seleccionada.');
        return;
      }

      const sim = calculateSimulation(lineaKey, cuotas, 'neto', monto);
      const cuotaEstimada = (sim && sim.cuota > 0)
        ? Number(sim.cuota.toFixed(2))
        : parsearNumeroTolerante(obtenerValorInput(['solCuotaEstimada', 'solicitud-cuota', 'valor_cuota', 'sim-cuota-mensual'], '0'), 0);
      const totalADevolverCalc = (sim && sim.totalAyuda > 0)
        ? Number(sim.totalAyuda.toFixed(2))
        : (Number((cuotaEstimada * cuotas).toFixed(2)) ||
           parsearNumeroTolerante(obtenerValorInput(['solTotalDevolver', 'solicitud-total', 'total_devolver', 'sim-total-devolver'], '0'), 0));

      const rawRand = String(Math.floor(10000 + Math.random() * 90000));
      const provId = 'PROV-' + rawRand;
      const nowStr = obtenerFechaHora24hs();

      // 4. Mapeo exhaustivo de archivos: memoria reactiva + verificación DOM con Promise.all
      const fileInputs = [
        { el: document.getElementById('fileDni'), tipo: 'DNI', key: 'fileDni' },
        { el: document.getElementById('fileRecibo'), tipo: 'RECIBO DE SUELDO', key: 'fileRecibo' },
        { el: document.getElementById('fileMovimientos'), tipo: 'COMPROBANTE DE MOVIMIENTOS BANCARIOS', key: 'fileMovimientos' },
        { el: document.getElementById('fileSage'), tipo: 'CERTIFICADO SAGE', key: 'fileSage' },
        { el: document.getElementById('fileContrato'), tipo: 'CONTRATO DE SERVICIO', key: 'fileContrato' },
        { el: document.getElementById('fileNotaUniversidad'), tipo: 'NOTA DE SERVICIO OFICIAL', key: 'fileNotaUniversidad' },
        { el: document.getElementById('fileServicio'), tipo: 'SERVICIO', key: 'fileServicio' },
        { el: document.getElementById('fileCbu'), tipo: 'CONSTANCIA DE CBU', key: 'fileCbu' },
        { el: document.getElementById('fileSidecreer'), tipo: 'TARJETA SIDECREER', key: 'fileSidecreer' },
        { el: document.getElementById('fileOtros'), tipo: 'OTROS DOCUMENTOS', key: 'fileOtros' },
        { el: document.getElementById('fileTransferencia'), tipo: 'TRANSFERENCIA', key: 'fileTransferencia' },
        { el: document.getElementById('fileSolicitudAyuda'), tipo: 'SOLICITUD DE AYUDA ECONOMICA', key: 'fileSolicitudAyuda' },
        { el: document.getElementById('fileAutorizacionDescuento'), tipo: 'AUTORIZACION PARA DESCUENTO DE HABERES', key: 'fileAutorizacionDescuento' }
      ];

      // Pre-validar archivos físicos presentes
      for (const item of fileInputs) {
        if (item.el && item.el.files && item.el.files.length > 0) {
          for (let i = 0; i < item.el.files.length; i++) {
            const f = item.el.files[i];
            const check = validarArchivoAdjunto(f);
            if (!check.valido) {
              showToast('⚠️ ' + check.error);
              return;
            }
          }
        }
      }

      mostrarCargando('Codificando documentación...', 'Preparando archivos para transferencia al Legajo Digital');

      const adjuntosBase64 = [];
      const listaAdjuntosObj = [];

      const operadorActualSol = obtenerNombreOperadorActivo();
      for (const item of fileInputs) {
        // A. Verificar si ya fue procesado en memoria reactiva
        const memoriaArr = window.stateArchivosAdjuntos ? window.stateArchivosAdjuntos[item.key] : null;
        if (Array.isArray(memoriaArr) && memoriaArr.length > 0) {
          memoriaArr.forEach((m, idx) => {
            const nombreFormateado = normalizarNombreArchivoDrive(rawRand, item.tipo, 'PDF', idx);
            const tipoUpper = String(item.tipo || 'OTROS DOCUMENTOS').toUpperCase();
            adjuntosBase64.push({
              tipo: tipoUpper,
              nombre: nombreFormateado,
              nombreArchivo: nombreFormateado,
              name: nombreFormateado,
              nombreOriginal: m.nombreOriginal || m.nombre,
              tipoMime: m.tipoMime || m.mimeType || 'application/pdf',
              mimeType: m.mimeType || m.tipoMime || 'application/pdf',
              type: m.mimeType || m.tipoMime || 'application/pdf',
              tamanio: m.tamanio || m.size || 0,
              size: m.size || m.tamanio || 0,
              cargadoPor: operadorActualSol,
              usuarioOperador: operadorActualSol,
              autor: operadorActualSol,
              dataUrl: m.dataUrl || '',
              base64: m.base64
            });
            listaAdjuntosObj.push({
              tipo: tipoUpper,
              nombre: nombreFormateado,
              fecha: nowStr,
              cargadoPor: operadorActualSol,
              autor: operadorActualSol,
              dataUrl: m.dataUrl || '',
              urlDrive: ''
            });
          });
        } else if (item.el && item.el.files && item.el.files.length > 0) {
          // B. Lectura asíncrona robusta directa del input DOM
          for (let i = 0; i < item.el.files.length; i++) {
            const f = item.el.files[i];
            try {
              const b64 = await fileToBase64(f);
              if (b64) {
                const nombreFormateado = normalizarNombreArchivoDrive(rawRand, item.tipo, 'PDF', i);
                const tipoUpper = String(item.tipo || 'OTROS DOCUMENTOS').toUpperCase();
                adjuntosBase64.push({
                  tipo: tipoUpper,
                  nombre: nombreFormateado,
                  nombreArchivo: nombreFormateado,
                  name: nombreFormateado,
                  nombreOriginal: f.name,
                  tipoMime: b64.tipoMime,
                  mimeType: b64.tipoMime,
                  type: b64.tipoMime,
                  tamanio: b64.tamanio,
                  size: b64.tamanio,
                  cargadoPor: operadorActualSol,
                  usuarioOperador: operadorActualSol,
                  autor: operadorActualSol,
                  dataUrl: b64.dataUrl,
                  base64: b64.base64
                });
                listaAdjuntosObj.push({
                  tipo: tipoUpper,
                  nombre: nombreFormateado,
                  fecha: nowStr,
                  cargadoPor: operadorActualSol,
                  autor: operadorActualSol,
                  dataUrl: b64.dataUrl,
                  urlDrive: ''
                });
              }
            } catch (err) {
              console.warn('Error leyendo archivo:', f.name, err);
              ocultarCargando();
              showToast('⚠️ ' + (err.message || 'Error en archivo adjunto'));
              return;
            }
          }
        }
      }

      if (listaAdjuntosObj.length === 0) {
        listaAdjuntosObj.push(
          { tipo: 'DNI', nombre: rawRand + ' DNI.PDF', fecha: nowStr, cargadoPor: operadorActualSol, autor: operadorActualSol },
          { tipo: 'RECIBO DE SUELDO', nombre: rawRand + ' RECIBO DE SUELDO.PDF', fecha: nowStr, cargadoPor: operadorActualSol, autor: operadorActualSol },
          { tipo: 'SERVICIO', nombre: rawRand + ' SERVICIO.PDF', fecha: nowStr, cargadoPor: operadorActualSol, autor: operadorActualSol }
        );
      }

      const isSedeCentral = (window._origenModalAlta === 'mutual_sede') ||
        session.rol === 'Admin' || session.rol === 'Analista' || session.rol === 'Asesor Mutual';
      const canalIngreso = isSedeCentral ?
        (document.getElementById('solCanalIngreso')?.value || 'Presencial Sede Central') :
        'Comercializador Externo';

      const orgId = isSedeCentral ? (session.idOrganizacion || session.organizacion_id || 'org_sede_central') : (session.idOrganizacion || session.organizacion_id || 'org_parana_centro');
      const orgNombre = isSedeCentral ? (session.nombreOrganizacion || session.nombre_organizacion || 'Sede Central Mutual') : (session.nombreOrganizacion || session.nombre_organizacion || 'Organización Paraná Centro');
      const asesorNombre = (window._origenModalAlta === 'mutual_sede') ? (session.nombre + ' (Sede Central)') : session.nombre;
      const analistaAsig = isSedeCentral ? session.nombre : 'Sin Asignar';

      const totalADevolver = totalADevolverCalc;
      const datosContactoObj = {
        cuil: sanitizeHTML(cuilVal),
        localidad: sanitizeHTML(localidadVal),
        fechaNac: sanitizeHTML(fechaNacVal),
        fechaNacimiento: sanitizeHTML(fechaNacVal),
        sexo: sanitizeHTML(sexoVal),
        estadoCivil: sanitizeHTML(estadoCivilVal),
        email: sanitizeHTML(emailVal),
        celular: sanitizeHTML(celVal),
        telefono: sanitizeHTML(celVal),
        domicilio: domHistVal,
        banco: sanitizeHTML((document.getElementById('altaBanco')?.value || '').trim()),
        tipoCuenta: sanitizeHTML(document.getElementById('altaTipoCuenta')?.value || ''),
        nroCuenta: sanitizeHTML((document.getElementById('altaNroCuenta')?.value || '').trim()),
        cbu: sanitizeHTML((document.getElementById('altaCbu')?.value || '').trim()),
        alias: sanitizeHTML((document.getElementById('altaAlias')?.value || '').trim()),
        tarjetaSidecreerNumero: sanitizeHTML((document.getElementById('altaTarjetaSidecreerNumero')?.value || '').trim()),
        tarjetaSidecreerVencimiento: sanitizeHTML((document.getElementById('altaTarjetaSidecreerVencimiento')?.value || '').trim()),
        tarjetaSidecreerCvv: sanitizeHTML((document.getElementById('altaTarjetaSidecreerCvv')?.value || '').trim()),
        tarjetaSidecreerTitular: sanitizeHTML((document.getElementById('altaTarjetaSidecreerTitular')?.value || '').trim())
      };
      const datosLaboralesObj = {
        condicion: sanitizeHTML(condicionVal),
        organismo: sanitizeHTML(organismoVal),
        dependencia: sanitizeHTML(dependenciaVal),
        cargo: sanitizeHTML(cargoVal),
        situacionRevista: sanitizeHTML(situacionRevistaVal),
        fechaIngresoLaboral: sanitizeHTML(fechaIngresoVal),
        Fecha_Ingreso_Laboral: sanitizeHTML(fechaIngresoVal),
        antiguedad: sanitizeHTML(antiguedadVal),
        legajo: sanitizeHTML(legajoVal),
        categoriaMunicipal: sanitizeHTML(categoriaMunicipalVal)
      };

      const nueva = {
        id: rawRand,
        id_provisorio: provId,
        idProvisorio: provId,
        id_definitivo: '',
        Nro_Definitivo: '',
        ID_Definitivo_Expediente: '',
        fecha: nowStr,
        _createdAtMs: Date.now(),
        _localPendingSync: true,
        usuario_id: session.id,
        idUsuarioAsesor: session.id,
        idAsesor: session.id,
        comercializador: asesorNombre,
        nombreAsesor: asesorNombre,
        organizacion_id: orgId,
        idOrganizacion: orgId,
        nombre_organizacion: orgNombre,
        nombreOrganizacion: orgNombre,
        origen_canal: canalIngreso,
        origenCanal: canalIngreso,
        domicilio_historico: domHistVal,
        // Campos planos requeridos dentro de solicitud
        dni: sanitizeHTML(dniVal),
        apellidoNombre: finalNombre,
        domicilio: domHistVal,
        localidad: sanitizeHTML(localidadVal),
        montoNeto: monto,
        cuotas: cuotas,
        montoCuota: cuotaEstimada,
        valorCuota: cuotaEstimada,
        totalDevolver: totalADevolver,
        lineaAyuda: lineaNombre,
        organismo: sanitizeHTML(organismoVal),
        dependencia: sanitizeHTML(dependenciaVal),
        cargo: sanitizeHTML(cargoVal),
        situacionRevista: sanitizeHTML(situacionRevistaVal),
        fechaIngresoLaboral: sanitizeHTML(fechaIngresoVal),
        Fecha_Ingreso_Laboral: sanitizeHTML(fechaIngresoVal),
        antiguedad: sanitizeHTML(antiguedadVal),
        legajo: sanitizeHTML(legajoVal),
        categoriaMunicipal: sanitizeHTML(categoriaMunicipalVal),
        cuil: sanitizeHTML(cuilVal),
        fechaNac: sanitizeHTML(fechaNacVal),
        fechaNacimiento: sanitizeHTML(fechaNacVal),
        sexo: sanitizeHTML(sexoVal),
        estadoCivil: sanitizeHTML(estadoCivilVal),
        telefono: sanitizeHTML(celVal),
        email: sanitizeHTML(emailVal),
        datosContacto: datosContactoObj,
        datosLaborales: datosLaboralesObj,
        solicitante: {
          dni: sanitizeHTML(dniVal),
          cuil: sanitizeHTML(cuilVal),
          legajo: sanitizeHTML(legajoVal),
          categoriaMunicipal: sanitizeHTML(categoriaMunicipalVal),
          nombre: finalNombre,
          fechaNac: sanitizeHTML(fechaNacVal),
          fechaNacimiento: sanitizeHTML(fechaNacVal),
          sexo: sanitizeHTML(sexoVal),
          estadoCivil: sanitizeHTML(estadoCivilVal),
          email: sanitizeHTML(emailVal),
          celular: sanitizeHTML(celVal),
          domicilio: domHistVal,
          domicilio_historico: domHistVal,
          localidad: sanitizeHTML(localidadVal),
          condicion: sanitizeHTML(condicionVal),
          organismo: sanitizeHTML(organismoVal),
          dependencia: sanitizeHTML(dependenciaVal),
          cargo: sanitizeHTML(cargoVal),
          situacionRevista: sanitizeHTML(situacionRevistaVal),
          fechaIngresoLaboral: sanitizeHTML(fechaIngresoVal),
          Fecha_Ingreso_Laboral: sanitizeHTML(fechaIngresoVal),
          antiguedad: sanitizeHTML(antiguedadVal),
          banco: sanitizeHTML((document.getElementById('altaBanco')?.value || '').trim()),
          tipoCuenta: sanitizeHTML(document.getElementById('altaTipoCuenta')?.value || ''),
          nroCuenta: sanitizeHTML((document.getElementById('altaNroCuenta')?.value || '').trim()),
          cbu: sanitizeHTML((document.getElementById('altaCbu')?.value || '').trim()),
          alias: sanitizeHTML((document.getElementById('altaAlias')?.value || '').trim()),
          tarjetaSidecreerNumero: sanitizeHTML((document.getElementById('altaTarjetaSidecreerNumero')?.value || '').trim()),
          tarjetaSidecreerVencimiento: sanitizeHTML((document.getElementById('altaTarjetaSidecreerVencimiento')?.value || '').trim()),
          tarjetaSidecreerCvv: sanitizeHTML((document.getElementById('altaTarjetaSidecreerCvv')?.value || '').trim()),
          tarjetaSidecreerTitular: sanitizeHTML((document.getElementById('altaTarjetaSidecreerTitular')?.value || '').trim())
        },
        prestamo: {
          linea: lineaKey,
          lineaNombre: lineaNombre,
          monto,
          cuotas,
          cuotaEstimada,
          totalADevolver,
          capitalBruto: sim ? sim.capitalBruto : 0,
          gastosAdmin: sim ? sim.gastosAdmin : 0,
          gastosPct: sim ? sim.gastosPct : 0,
          seguroMensual: sim ? sim.seguroMensual : 0,
          seguroPct: sim ? sim.seguroPct : 0,
          interesesFinancieros: sim ? sim.interesesFinancieros : 0,
          tna: sim ? sim.tna : 0,
          tem: sim ? sim.tem : 0,
          tea: sim ? sim.tea : 0,
          cft: sim ? sim.cft : 0,
          tipoTasa: 'TASA FIJA',
          cancelacionAnticipadaSaldo: 'Capital adeudado + intereses devengados a la fecha',
          cancelacionAnticipadaCapital: 'Capital adeudado + intereses devengados a la fecha',
          cancelacionAnticipadaCuotas: 'Capital adeudado + intereses devengados a la fecha'
        },
        propuestaMutual: {
          activa: false,
          linea: lineaKey,
          lineaNombre: lineaNombre,
          monto,
          cuotas,
          cuotaEstimada,
          totalAPagar: totalADevolver,
          capitalComputable: sim ? sim.capitalBruto : 0,
          capitalBruto: sim ? sim.capitalBruto : 0,
          gastosAdmin: sim ? sim.gastosAdmin : 0,
          gastosPct: sim ? sim.gastosPct : 0,
          seguroMensual: sim ? sim.seguroMensual : 0,
          seguroPct: sim ? sim.seguroPct : 0,
          interesesFinancieros: sim ? sim.interesesFinancieros : 0,
          tna: sim ? sim.tna : 0,
          tem: sim ? sim.tem : 0,
          tea: sim ? sim.tea : 0,
          cft: sim ? sim.cft : 0,
          tipoTasa: 'TASA FIJA',
          cancelacionAnticipadaSaldo: 'Capital adeudado + intereses devengados a la fecha',
          cancelacionAnticipadaCapital: 'Capital adeudado + intereses devengados a la fecha',
          cancelacionAnticipadaCuotas: 'Capital adeudado + intereses devengados a la fecha',
          estadoPropuesta: 'En Evaluación',
          detalle: isSedeCentral ? ('Ingresado por canal ' + canalIngreso) : 'Plan preliminar cargado por el asesor'
        },
        adjuntos: listaAdjuntosObj,
        estado: 'Pendiente',
        analistaAsignado: analistaAsig,
        Analista_Asignado: analistaAsig,
        observaciones: [
          {
            autor: session.nombre,
            rol: isSedeCentral ? 'Analista Mutual (Sede Central)' : (session.rol + (session.es_titular_organizacion ? ' - Titular' : ' - Asesor')),
            fecha: nowStr,
            texto: isSedeCentral ? ('Solicitud mutual originada vía ' + canalIngreso + ' con legajo digital inicial.') : 'Solicitud originada en plataforma con legajo digital inicial.'
          }
        ]
      };

      const dictamenAAsentar = window._dictamenAuditoriaParaNuevaSolicitud || (document.getElementById('solDictamenIA')?.value ? parseJSONCampoSeguro(document.getElementById('solDictamenIA').value, null) : null);
      if (dictamenAAsentar) {
        const payloadBit = construirPayloadBitacoraAuditoria(dictamenAAsentar);
        nueva.observaciones.push({
          tipo: 'AUDITORIA_IA_DOCUMENTAL',
          autor: operadorActualSol + ' [Auditoría IA]',
          usuarioOperador: operadorActualSol,
          rol: isSedeCentral ? 'Analista Mutual (Sede Central)' : 'Auditoría IA',
          fecha: nowStr,
          texto: payloadBit.textoFormateado,
          resumenAuditoria: payloadBit.resumenAuditoria
        });
        nueva.auditoriaIA = {
          estado: 'completado',
          fechaFin: nowStr,
          usuarioOperador: operadorActualSol,
          resumenAuditoria: payloadBit.resumenAuditoria,
          analisisMargen: dictamenAAsentar.analisisMargen || null,
          ofertasPorPlazo: dictamenAAsentar.ofertasPorPlazo || null,
          resultado: dictamenAAsentar
        };
      }

      // 5. Payload alineado exactamente a las 27 columnas de la Base Central + objeto completo
      const payloadParaBackend = {
        action: 'crearSolicitud',
        usuarioActivo: session,
        usuarioOperador: operadorActualSol,

        // 27 Columnas exactas de Solicitudes_Ayudas
        ID_Solicitud: rawRand,
        Fecha_Registro: nowStr,
        ID_Usuario_Asesor: session.id,
        Nombre_Asesor: asesorNombre,
        ID_Organizacion: orgId,
        Nombre_Organizacion: orgNombre,
        Origen_Canal: canalIngreso,
        DNI_Asociado: sanitizeHTML(dniVal),
        Apellido_Nombre: finalNombre,
        Domicilio_Historico_Solicitud: domHistVal,
        Legajo_Municipal: sanitizeHTML(legajoVal),
        Datos_Contacto_JSON: JSON.stringify(datosContactoObj),
        Datos_Laborales_JSON: JSON.stringify(datosLaboralesObj),
        Linea_Ayuda: lineaNombre,
        Monto_Solicitado_Neto: monto,
        Cantidad_Cuotas: cuotas,
        Monto_Cuota: cuotaEstimada,
        Total_A_Devolver: totalADevolver,
        Estado_Tramite: 'Pendiente',
        Carpeta_Drive_URL: '',
        Archivos_Adjuntos_JSON: JSON.stringify(adjuntosBase64),
        Historial_Comentarios_JSON: JSON.stringify(nueva.observaciones),
        Nro_Definitivo: '',
        Historial_Ofertas_JSON: JSON.stringify({ propuestaMutual: nueva.propuestaMutual, historialPropuestas: [] }),
        Dictamen_IA_JSON: dictamenAAsentar ? JSON.stringify(dictamenAAsentar) : '',
        Dictamen_Texto: window._dictamenAuditoriaTexto || (document.getElementById('solTextoDictamen')?.value || ''),
        Analista_Asignado: analistaAsig,
        Ultima_Actualizacion: nowStr,

        // Alias de compatibilidad y archivos Base64 para Bóveda Documental y Padron_Asociados
        ID_OPERACION: rawRand,
        id: rawRand,
        id_provisorio: provId,
        id_definitivo: '',
        fecha: nowStr,
        Fecha: nowStr,
        idUsuarioAsesor: session.id,
        usuario_id: session.id,
        nombreAsesor: asesorNombre,
        Comercializador: asesorNombre,
        comercializador: asesorNombre,
        idOrganizacion: orgId,
        organizacion_id: orgId,
        nombreOrganizacion: orgNombre,
        nombre_organizacion: orgNombre,
        origenCanal: canalIngreso,
        origen_canal: canalIngreso,
        analistaAsignado: analistaAsig,
        apellido_nombre: finalNombre,
        apellidoNombre: finalNombre,
        nombre: finalNombre,
        DNI: dniVal,
        dni: dniVal,
        CUIL: cuilVal,
        cuil: cuilVal,
        Legajo: legajoVal,
        legajo: legajoVal,
        Categoria_Municipal: categoriaMunicipalVal,
        categoriaMunicipal: categoriaMunicipalVal,
        Fecha_Nac: fechaNacVal,
        Fecha_Nacimiento: fechaNacVal,
        fechaNac: fechaNacVal,
        fechaNacimiento: fechaNacVal,
        Sexo: sexoVal,
        sexo: sexoVal,
        Estado_Civil: estadoCivilVal,
        estadoCivil: estadoCivilVal,
        Email: emailVal,
        email: emailVal,
        Celular: celVal,
        celular: celVal,
        Localidad: localidadVal,
        localidad: localidadVal,
        Domicilio: domHistVal,
        domicilio: domHistVal,
        domicilio_historico: domHistVal,
        Condicion: condicionVal,
        condicion: condicionVal,
        Organismo: organismoVal,
        organismo: organismoVal,
        Dependencia: dependenciaVal,
        dependencia: dependenciaVal,
        Cargo: cargoVal,
        cargo: cargoVal,
        Situacion_Revista: situacionRevistaVal,
        situacionRevista: situacionRevistaVal,
        Fecha_Ingreso_Laboral: fechaIngresoVal,
        fechaIngresoLaboral: fechaIngresoVal,
        fechaIngreso: fechaIngresoVal,
        Antiguedad: antiguedadVal,
        antiguedad: antiguedadVal,
        Monto: monto,
        monto: monto,
        montoNeto: monto,
        Cuotas: cuotas,
        cuotas: cuotas,
        Plazo: cuotas,
        plazo: cuotas,
        Cuota_Estimada: cuotaEstimada,
        cuotaEstimada: cuotaEstimada,
        montoCuota: cuotaEstimada,
        valorCuota: cuotaEstimada,
        cuota: cuotaEstimada,
        totalDevolver: totalADevolver,
        totalADevolver: totalADevolver,
        Linea: lineaKey,
        linea: lineaKey,
        Linea_Nombre: lineaNombre,
        lineaNombre: lineaNombre,
        lineaAyuda: lineaNombre,
        archivosBase64: adjuntosBase64,
        archivos: adjuntosBase64,
        adjuntos: adjuntosBase64,
        adjuntosBase64: adjuntosBase64,

        // Objeto anidado completo
        solicitud: nueva
      };

      const lineaCodigoApi = (lineaKey === 'muni' || lineaKey === 'quad')
        ? 'QUAD'
        : (lineaKey === 'sidecreer' ? 'SIDECREER' : 'FEDEM');
      const idAsesorReal = String((session && (session.id || session.idUsuario || session.usuario_id)) || 'USR-001').trim();
      const renderSolicitudPayload = {
        id_provisorio: provId || `SOL-${Date.now().toString().slice(-6)}`,
        asociado: {
          dni: String(dniVal || '').trim(),
          cuil: String(cuilVal || '').trim() || null,
          apellido_nombres: String(finalNombre || '').trim(),
          telefono: String(celVal || '').trim() || null,
          celular: String(celVal || '').trim() || null,
          email: String(emailVal || '').trim() || null,
          domicilio: String(domHistVal || '').trim() || null,
          localidad: String(localidadVal || '').trim() || null,
          banco: String(nueva.solicitante?.banco || '').trim() || null,
          tipo_cuenta: String(nueva.solicitante?.tipoCuenta || '').trim() || null,
          nro_cuenta: String(nueva.solicitante?.nroCuenta || '').trim() || null,
          cbu: String(nueva.solicitante?.cbu || '').trim() || null,
          alias: String(nueva.solicitante?.alias || '').trim() || null,
          tarjeta_sidecreer_numero: String(nueva.solicitante?.tarjetaSidecreerNumero || '').trim() || null,
          tarjeta_sidecreer_vencimiento: String(nueva.solicitante?.tarjetaSidecreerVencimiento || '').trim() || null,
          tarjeta_sidecreer_cvv: String(nueva.solicitante?.tarjetaSidecreerCvv || '').trim() || null,
          tarjeta_sidecreer_titular: String(nueva.solicitante?.tarjetaSidecreerTitular || '').trim() || null,
          organismo: String(organismoVal || 'POLICIA DE ENTRE RIOS').trim(),
          dependencia_laboral: String(dependenciaVal || '').trim() || null,
          tipo_empleo: String(organismoVal || '').toLowerCase().includes('municipal') ? 'MUNICIPAL' : 'PROVINCIAL',
          situacion_revista: String(situacionRevistaVal || 'TITULAR').trim(),
          antiguedad_anios: parseInt(antiguedadVal, 10) || 0,
          antiguedad_meses: 0,
          legajo: String(legajoVal || '').trim() || null,
          cargo: String(cargoVal || '').trim() || null,
          condicion: String(condicionVal || 'Activo').trim(),
          fecha_nacimiento: String(fechaNacVal || '').trim() || null,
          sexo: String(sexoVal || '').trim() || null,
          estado_civil: String(estadoCivilVal || '').trim() || null,
          fecha_ingreso_laboral: String(fechaIngresoVal || '').trim() || null,
          antiguedad_texto: String(antiguedadVal || '').trim() || null
        },
        linea_ayuda: lineaCodigoApi,
        monto_solicitado: Number(monto) || 0,
        cuotas_pactadas: parseInt(cuotas, 10) || 6,
        valor_cuota_estimada: Number(cuotaEstimada) || 0,
        total_a_devolver: Number(totalADevolver) || 0,
        tna_aplicada: Number(nueva.prestamo?.tna || 0) || 0,
        tem_aplicada: Number(nueva.prestamo?.tem || 0) || 0,
        tea_aplicada: Number(nueva.prestamo?.tea || 0) || 0,
        cft_aplicado: Number(nueva.prestamo?.cft || 0) || 0,
        capital_bruto: Number(nueva.prestamo?.capitalBruto || 0) || 0,
        gastos_admin: Number(nueva.prestamo?.gastosAdmin || 0) || 0,
        gastos_pct: Number(nueva.prestamo?.gastosPct || 0) || 0,
        seguro_mensual: Number(nueva.prestamo?.seguroMensual || 0) || 0,
        seguro_pct: Number(nueva.prestamo?.seguroPct || 0) || 0,
        intereses_financieros: Number(nueva.prestamo?.interesesFinancieros || 0) || 0,
        tipo_tasa: nueva.prestamo?.tipoTasa || 'TASA FIJA',
        cancelacion_anticipada_saldo: nueva.prestamo?.cancelacionAnticipadaSaldo || 'Capital adeudado + intereses devengados a la fecha',
        cancelacion_anticipada_capital: nueva.prestamo?.cancelacionAnticipadaCapital || 'Capital adeudado + intereses devengados a la fecha',
        cancelacion_anticipada_cuotas: nueva.prestamo?.cancelacionAnticipadaCuotas || 'Capital adeudado + intereses devengados a la fecha',
        prestamo_detalle: nueva.prestamo || {},
        propuesta_mutual: nueva.propuestaMutual || null,
        historial_propuestas: Array.isArray(nueva.historialPropuestas) ? nueva.historialPropuestas : [],
        destino_fondos: 'Libre disponibilidad',
        asesor_id: idAsesorReal,
        asesor_codigo: idAsesorReal,
        asesor_nombre: asesorNombre,
        analista_asignado: analistaAsig,
        org_id: orgId,
        org_nombre: orgNombre,
        origen_canal: canalIngreso,
        domicilio: domHistVal,
        localidad: localidadVal
      };

      if (dictamenAAsentar) {
        const resDec = dictamenAAsentar.resumenDecision || dictamenAAsentar;
        const amAudit = dictamenAAsentar.analisisMargen || {};
        renderSolicitudPayload.auditoria = {
          periodo_recibo: String(resDec.periodo || '').trim() || null,
          sueldo_bruto_total: Number(amAudit.totalHaberes ?? resDec.sueldoBrutoTotal ?? resDec.sueldoBruto ?? 0) || 0,
          descuentos_ley: Number(amAudit.totalSubtotal1Desc ?? resDec.totalSubtotal1Desc ?? resDec.descuentosLey ?? 0) || 0,
          total_descuentos: Number(amAudit.totalDescuentos ?? resDec.totalDescuentos ?? 0) || 0,
          sueldo_liquido: Number(amAudit.netoLiquido ?? resDec.sueldoLiquido ?? resDec.sueldoNeto ?? 0) || 0,
          margen_computable: Number(amAudit.disponibleRecibo ?? resDec.disponibleRecibo ?? resDec.margenDisponiblePlanilla ?? resDec.margenDisponible ?? resDec.margen ?? 0) || 0,
          dictamen_canal: lineaCodigoApi === 'QUAD' ? 'PLANILLA_QUAD' : (lineaCodigoApi === 'SIDECREER' ? 'DEBITO_SIDECREER' : 'PLANILLA_FEDEM'),
          conceptos_detalle: Array.isArray(dictamenAAsentar.detalleCompletoRecibo?.conceptos) ? dictamenAAsentar.detalleCompletoRecibo.conceptos : (Array.isArray(dictamenAAsentar.conceptos) ? dictamenAAsentar.conceptos : []),
          raw_dictamen: dictamenAAsentar
        };
      }

      const capturasIdentidadNueva = (() => {
        try {
          const dniAud = window._auditoria20Estado && window._auditoria20Estado.dni;
          if (!dniAud) return null;
          const dniAudClean = String((dniAud.validacion_determinista && dniAud.validacion_determinista.dni_extraido) || (dniAud.datos_extraidos && dniAud.datos_extraidos.dni) || '').replace(/\D/g, '');
          const dniSolClean = String(dniVal || '').replace(/\D/g, '');
          if (dniAudClean && dniSolClean && dniAudClean !== dniSolClean) return null;
          const cap = {
            recorte_foto_dni_b64: dniAud.recorte_foto_dni_b64 || null,
            recorte_foto_dni_mejorada_b64: dniAud.recorte_foto_dni_mejorada_b64 || null,
            recorte_foto_meta: (dniAud.capturas_recortes && dniAud.capturas_recortes.foto_meta) || dniAud.recorte_foto_meta || {},
            recorte_firma_dni_b64: dniAud.recorte_firma_dni_b64 || null,
            recorte_firma_dni_original_b64: dniAud.recorte_firma_dni_original_b64 || null,
            dni_frente_b64: dniAud.dni_frente_b64 || null
          };
          return (cap.recorte_foto_dni_b64 || cap.recorte_firma_dni_b64 || cap.recorte_firma_dni_original_b64) ? cap : null;
        } catch (_) {
          return null;
        }
      })();
      if (capturasIdentidadNueva) {
        nueva.capturasIdentidad = capturasIdentidadNueva;
      }

      if (typeof mostrarCargando === 'function') {
        mostrarCargando('Guardando Solicitud...', 'Creando carpeta en Google Drive, subiendo legajo digital y registrando expediente ' + provId + '...');
      }

      // 6.A. Persistencia primaria en Google Apps Script + Google Drive (27+ columnas y archivos binarios reales)
      let gasOk = false;
      let gasData = null;
      let adjuntosDriveFinales = null;
      let carpetaDriveFinal = '';

      const normalizarAdjuntoRespuestaDrive = (arr) => {
        if (!Array.isArray(arr)) return [];
        return arr.map((a) => {
          if (!a || typeof a !== 'object') return null;
          const copia = Object.assign({}, a);
          if (copia.urlDrive || copia.url || copia.fileId) {
            delete copia.base64;
            delete copia.dataUrl;
          }
          return copia;
        }).filter(Boolean);
      };

      try {
        const resGas = await callApi(payloadParaBackend, { silent: true });
        if (resGas && resGas.ok && resGas.data && resGas.data.ok !== false) {
          gasOk = true;
          gasData = resGas.data;
        } else if (adjuntosBase64.length > 0) {
          // Fallback automático por tamaño de payload: crear primero la solicitud sin binarios y luego subir cada archivo 1 a 1
          console.warn('callApi(crearSolicitud) con binarios no respondió OK; reintentando con fallback secuencial por archivo...');
          const payloadSinBinarios = Object.assign({}, payloadParaBackend, {
            Archivos_Adjuntos_JSON: '[]',
            archivosBase64: [],
            archivos: [],
            adjuntos: [],
            adjuntosBase64: [],
            solicitud: Object.assign({}, nueva, { adjuntos: [], archivosAdjuntos: [], archivos: [] })
          });
          const resGasBase = await callApi(payloadSinBinarios, { silent: true });
          if (resGasBase && resGasBase.ok && resGasBase.data && resGasBase.data.ok !== false) {
            gasOk = true;
            gasData = resGasBase.data;
            const idSubida = String(gasData.id || gasData.idSolicitud || rawRand).trim();
            let subidosAcum = [];
            for (let idxAdj = 0; idxAdj < adjuntosBase64.length; idxAdj++) {
              const adj = adjuntosBase64[idxAdj];
              if (!adj || !adj.base64) continue;
              try {
                if (typeof mostrarCargando === 'function') {
                  mostrarCargando('Subiendo documentación a Drive...', `Archivo ${idxAdj + 1} de ${adjuntosBase64.length}: ${adj.tipo || adj.nombre || 'Documento'}`);
                }
                const resUp = await callApi({
                  action: 'subirAdjuntoAdicional',
                  idSolicitud: idSubida,
                  id: idSubida,
                  tipo: adj.tipo || 'OTROS DOCUMENTOS',
                  nombre: adj.nombre || adj.nombreArchivo || adj.name || 'DOCUMENTO.PDF',
                  tipoMime: adj.tipoMime || adj.mimeType || 'application/pdf',
                  base64: adj.base64,
                  usuarioOperador: operadorActualSol,
                  cargadoPor: operadorActualSol,
                  usuarioActivo: session
                }, { silent: true });
                if (resUp && resUp.ok && resUp.data && resUp.data.ok !== false) {
                  if (resUp.data.carpetaDriveUrl) carpetaDriveFinal = resUp.data.carpetaDriveUrl;
                  if (Array.isArray(resUp.data.archivosLegajo) && resUp.data.archivosLegajo.length) {
                    subidosAcum = resUp.data.archivosLegajo;
                  } else if (Array.isArray(resUp.data.archivos) && resUp.data.archivos.length) {
                    subidosAcum = resUp.data.archivos;
                  } else if (resUp.data.archivo) {
                    subidosAcum.push(resUp.data.archivo);
                  }
                }
              } catch (errSub) {
                console.warn('Error subiendo adjunto individual en fallback:', adj.nombre, errSub);
              }
            }
            if (subidosAcum.length > 0) {
              adjuntosDriveFinales = normalizarAdjuntoRespuestaDrive(subidosAcum);
            }
          }
        }
      } catch (errGas) {
        console.warn('Error llamando a Apps Script en guardarNuevaSolicitud:', errGas);
      }

      if (gasData) {
        if (!carpetaDriveFinal && gasData.carpetaDriveUrl) {
          carpetaDriveFinal = String(gasData.carpetaDriveUrl).trim();
        }
        if (!adjuntosDriveFinales) {
          const listaDriveResp = gasData.archivosLegajo || gasData.archivos || gasData.adjuntos;
          if (Array.isArray(listaDriveResp) && listaDriveResp.length > 0) {
            adjuntosDriveFinales = normalizarAdjuntoRespuestaDrive(listaDriveResp);
          }
        }
      }

      if (carpetaDriveFinal) {
        nueva.carpetaDriveUrl = carpetaDriveFinal;
        nueva.Carpeta_Drive_URL = carpetaDriveFinal;
      }
      if (Array.isArray(adjuntosDriveFinales) && adjuntosDriveFinales.length > 0) {
        nueva.adjuntos = adjuntosDriveFinales;
        nueva.archivosAdjuntos = adjuntosDriveFinales;
        nueva.archivosLegajo = adjuntosDriveFinales;
        nueva.archivos = adjuntosDriveFinales;
      }

      // 6.B. Persistencia espejo completa en Supabase / Render (con Drive URL, adjuntos reales, observaciones y capturas de identidad)
      renderSolicitudPayload.carpeta_drive_url = nueva.carpetaDriveUrl || null;
      renderSolicitudPayload.archivos_adjuntos = Array.isArray(nueva.adjuntos)
        ? nueva.adjuntos.map((a) => ({
            tipo: a.tipo || 'OTROS DOCUMENTOS',
            nombre: a.nombre || a.nombreArchivo || a.name || 'DOCUMENTO',
            nombreArchivo: a.nombreArchivo || a.nombre || a.name || 'DOCUMENTO',
            tipoMime: a.tipoMime || a.mimeType || 'application/pdf',
            tamanio: a.tamanio || a.size || 0,
            fileId: a.fileId || null,
            urlDrive: a.urlDrive || a.url || a.webViewLink || null,
            cargadoPor: a.cargadoPor || operadorActualSol,
            fecha: a.fecha || nowStr
          }))
        : [];
      renderSolicitudPayload.observaciones = Array.isArray(nueva.observaciones) ? nueva.observaciones : [];
      renderSolicitudPayload.capturas_identidad = capturasIdentidadNueva || null;
      // Si Apps Script ya creó la fila con adjuntos, evitar que el BackgroundTask de Render duplique la fila en Sheets
      renderSolicitudPayload.omitir_replica_sheets = Boolean(gasOk);

      let resData = null;
      let renderOk = false;
      try {
        if (typeof mostrarCargando === 'function') {
          mostrarCargando('Sincronizando con Supabase...', 'Registrando expediente ' + provId + ' en base SQL central...');
        }
        const resp = await fetchConTimeout(`${RENDER_API_URL}/api/solicitudes`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(renderSolicitudPayload)
        }, 45000);

        resData = await resp.json().catch(() => ({}));
        if (resp.ok) {
          renderOk = true;
        } else {
          console.error('Detalle error /api/solicitudes:', resp.status, resData);
          if (!gasOk) {
            const errMsg = resData.detail || resData.error || ('Error HTTP ' + resp.status);
            showToast('⚠️ Error al guardar solicitud: ' + errMsg);
            mostrarNotificacionToast('Error al guardar solicitud: ' + errMsg, 'error');
            return;
          }
        }
      } catch (errPost) {
        console.error('Error enviando solicitud a Render:', errPost);
        if (!gasOk) {
          showToast('⚠️ Error de conexión con el servidor al guardar la solicitud.');
          mostrarNotificacionToast('Error de conexión con el servidor al guardar la solicitud.', 'error');
          return;
        }
      } finally {
        if (typeof ocultarCargando === 'function') ocultarCargando();
      }

      if (!gasOk && !renderOk) {
        showToast('⚠️ No se pudo confirmar el guardado de la solicitud en la nube.');
        mostrarNotificacionToast('No se pudo confirmar el guardado de la solicitud en la nube.', 'error');
        return;
      }

      const idConfirmado = (resData && (resData.id_provisorio || resData.solicitud_id)) || (gasData && gasData.id_provisorio) || provId;
      if (resData && resData.solicitud_id) {
        nueva.supabase_id = resData.solicitud_id;
      }
      nueva._localPendingSync = !gasOk;
      nueva._createdAtMs = Date.now();

      // Agregar inmediatamente al inicio de la tabla visible local
      const actuales = getStoredSolicitudes();
      actuales.unshift(nueva);
      saveStoredSolicitudes(actuales);

      // Limpiar archivos adjuntos de solicitud solo tras confirmar el guardado
      const solFileKeys = ['fileDni', 'fileRecibo', 'fileMovimientos', 'fileSage', 'fileContrato', 'fileNotaUniversidad', 'fileServicio', 'fileCbu', 'fileOtros'];
      if (window.stateArchivosAdjuntos) {
        solFileKeys.forEach((k) => { delete window.stateArchivosAdjuntos[k]; });
      }
      if (window.state && window.state.archivosAdjuntos) {
        solFileKeys.forEach((k) => { delete window.state.archivosAdjuntos[k]; });
      }

      document.getElementById('formAltaSolicitud')?.reset();
      if (typeof window.actualizarLeyendaCamposFaltantes === 'function') {
        window.actualizarLeyendaCamposFaltantes('formAltaSolicitud');
      }
      cerrarModal('modalAltaSolicitud');

      if (typeof renderModuloComercializador === 'function') renderModuloComercializador();
      if (typeof renderModuloMutualPropias === 'function') renderModuloMutualPropias();
      if (typeof renderModuloMutual === 'function') renderModuloMutual();
      actualizarCentroNotificaciones();

      const msgExito = gasOk && renderOk
        ? ('✅ Solicitud guardada en Drive, Sheets y Supabase (' + idConfirmado + ')')
        : (gasOk
          ? ('✅ Solicitud guardada en Google Drive y Sheets (' + idConfirmado + ')')
          : ('✅ Solicitud guardada en Supabase (' + idConfirmado + ')'));
      showToast(msgExito);
      mostrarNotificacionToast(msgExito.replace(/^✅\s*/, ''), 'success');

      // Disparo automático e inteligente de Auditoría IA en segundo plano solo si no venía ya auditada
      if (!dictamenAAsentar) {
        ejecutarAuditoriaAutomaticaExpediente(nueva.id, adjuntosBase64);
      }
      window._dictamenAuditoriaParaNuevaSolicitud = null;
      window._dictamenAuditoriaTexto = null;

      // Cambiar a la pestaña de destino sin disparar la sincronización inmediata en frío (evita pisar localStorage antes de que termine la persistencia remota)
      if (isSedeCentral) {
        cambiarPestana('view-mutual-propias', { skipCloudSync: true });
      } else {
        cambiarPestana('view-comercializador', { skipCloudSync: true });
      }

      if (typeof renderModuloComercializador === 'function') renderModuloComercializador();
      if (typeof renderModuloMutualPropias === 'function') renderModuloMutualPropias();
      if (typeof renderModuloMutual === 'function') renderModuloMutual();
      actualizarCentroNotificaciones();

      // Reconciliación diferida con Supabase / Google Sheets una vez confirmada la solicitud
      setTimeout(() => {
        cargarSolicitudesDesdeNube(true);
      }, 1500);
    }

    /* ========================================================================
       VISTAS GUARDADAS PERSISTENTES (PATRÓN TWENTY CRM - FASE A3)
       ======================================================================== */
    const _vistaActivaPorModulo = {
      comercializador: 'preset_todas',
      mutualPropias: 'preset_todas',
      mutual: 'preset_todas',
    };

    const _MODULO_FILTROS_MAP = {
      comercializador: {
        containerId: 'vistasGuardadasComercializador',
        fields: {
          texto: 'filtroComercialTexto',
          estado: 'filtroComercialEstado',
          linea: 'filtroComercialLinea',
          fechaDesde: 'filtroComercialFechaDesde',
          fechaHasta: 'filtroComercialFechaHasta',
          asesor: 'filtroComercialAsesor',
        },
        applyFn: () => typeof filtrarGestionesComercializador === 'function' && filtrarGestionesComercializador(),
      },
      mutualPropias: {
        containerId: 'vistasGuardadasMutualPropias',
        fields: {
          texto: 'filtroMutualPropiasTexto',
          estado: 'filtroMutualPropiasEstado',
          linea: 'filtroMutualPropiasLinea',
          fechaDesde: 'filtroMutualPropiasFechaDesde',
          fechaHasta: 'filtroMutualPropiasFechaHasta',
          canal: 'filtroMutualPropiasCanal',
          organismo: 'filtroMutualPropiasOrganismo',
        },
        applyFn: () => typeof filtrarGestionesMutualPropias === 'function' && filtrarGestionesMutualPropias(),
      },
      mutual: {
        containerId: 'vistasGuardadasMutual',
        fields: {
          texto: 'filtroMutualTexto',
          estado: 'filtroMutualEstado',
          linea: 'filtroMutualLinea',
          fechaDesde: 'filtroMutualFechaDesde',
          fechaHasta: 'filtroMutualFechaHasta',
          organizacion: 'filtroMutualOrganizacion',
          comercial: 'filtroMutualComercial',
          organismo: 'filtroMutualOrganismo',
        },
        applyFn: () => typeof filtrarGestionesMutual === 'function' && filtrarGestionesMutual(),
      },
    };

    function _fechaHaceDiasIso(dias) {
      const d = new Date(Date.now() - dias * 86400000);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }

    function _getPresetsModulo(modulo) {
      return [
        { id: 'preset_todas', nombre: 'Todas', builtin: true, filtros: {} },
        { id: 'preset_pend_48h', nombre: '⏳ Pendientes >48h', builtin: true, filtros: { estado: 'Pendiente', fechaHasta: _fechaHaceDiasIso(2) } },
        { id: 'preset_sidecreer_pend', nombre: '💳 Sidecreer Pendientes', builtin: true, filtros: { linea: 'Convenio Sidecreer', estado: 'Pendiente' } },
        { id: 'preset_observados', nombre: '🟠 Observados', builtin: true, filtros: { estado: 'Observado' } },
        { id: 'preset_aprobados', nombre: '🟢 Aprobados', builtin: true, filtros: { estado: 'Aprobado' } },
      ];
    }

    function _storageKeyVistas(modulo) {
      const ses = typeof getSession === 'function' ? getSession() : null;
      const uid = String((ses && (ses.id || ses.usuario_id || ses.idUsuario || ses.usuario)) || 'anon').trim();
      return `ammer_vistas_guardadas_v1_${uid}_${modulo}`;
    }

    function _leerVistasCustom(modulo) {
      try {
        const raw = localStorage.getItem(_storageKeyVistas(modulo));
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
      } catch (_e) {
        return [];
      }
    }

    function _guardarVistasCustom(modulo, lista) {
      try {
        localStorage.setItem(_storageKeyVistas(modulo), JSON.stringify(lista || []));
      } catch (_e) {}
    }

    function _escVista(s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function renderVistasGuardadas(modulo) {
      const cfg = _MODULO_FILTROS_MAP[modulo];
      if (!cfg) return;
      const box = document.getElementById(cfg.containerId);
      if (!box) return;
      const vistas = [..._getPresetsModulo(modulo), ..._leerVistasCustom(modulo)];
      const activeId = _vistaActivaPorModulo[modulo] || 'preset_todas';

      box.innerHTML = vistas.map((v) => {
        const isAct = v.id === activeId;
        const delBtn = !v.builtin
          ? `<span class="saved-view-del" role="button" tabindex="0" title="Eliminar vista" onclick="event.stopPropagation();window.eliminarVistaGuardada('${_escVista(modulo)}','${_escVista(v.id)}')">×</span>`
          : '';
        return `<button type="button" class="saved-view-chip${isAct ? ' is-active' : ''}" onclick="window.aplicarVistaGuardada('${_escVista(modulo)}','${_escVista(v.id)}')">${_escVista(v.nombre)}${delBtn}</button>`;
      }).join('') +
      `<button type="button" class="saved-view-add-btn" onclick="window.guardarVistaActual('${_escVista(modulo)}')" title="Guardar combinación actual de filtros">+ Guardar vista</button>`;
    }

    function aplicarVistaGuardada(modulo, vistaId) {
      const cfg = _MODULO_FILTROS_MAP[modulo];
      if (!cfg) return;
      const vistas = [..._getPresetsModulo(modulo), ..._leerVistasCustom(modulo)];
      const vista = vistas.find((v) => v.id === vistaId);
      if (!vista) return;

      const filtros = vista.filtros || {};
      Object.entries(cfg.fields).forEach(([key, elId]) => {
        const el = document.getElementById(elId);
        if (el) el.value = filtros[key] != null ? String(filtros[key]) : '';
      });
      _vistaActivaPorModulo[modulo] = vista.id;
      cfg.applyFn();
      renderVistasGuardadas(modulo);
    }

    function guardarVistaActual(modulo) {
      const cfg = _MODULO_FILTROS_MAP[modulo];
      if (!cfg) return;
      const current = {};
      let hasAny = false;
      Object.entries(cfg.fields).forEach(([key, elId]) => {
        const val = String(document.getElementById(elId)?.value || '').trim();
        if (val) {
          current[key] = val;
          hasAny = true;
        }
      });
      if (!hasAny) {
        if (typeof mostrarNotificacionToast === 'function') mostrarNotificacionToast('Aplicá al menos un filtro antes de guardar la vista.', 'warning');
        return;
      }
      const nombre = (typeof window.prompt === 'function' ? window.prompt('Nombre para esta vista guardada (ej: Mis Sidecreer Hoy):', '') : '') || '';
      const cleanName = nombre.trim().slice(0, 40);
      if (!cleanName) return;

      const custom = _leerVistasCustom(modulo);
      const id = 'cv_' + Date.now();
      custom.push({ id, nombre: cleanName, builtin: false, filtros: current });
      _guardarVistasCustom(modulo, custom);
      _vistaActivaPorModulo[modulo] = id;
      renderVistasGuardadas(modulo);
      if (typeof mostrarNotificacionToast === 'function') mostrarNotificacionToast(`Vista "${cleanName}" guardada.`, 'success');
    }

    function eliminarVistaGuardada(modulo, vistaId) {
      const custom = _leerVistasCustom(modulo).filter((v) => v.id !== vistaId);
      _guardarVistasCustom(modulo, custom);
      if (_vistaActivaPorModulo[modulo] === vistaId) {
        _vistaActivaPorModulo[modulo] = 'preset_todas';
      }
      renderVistasGuardadas(modulo);
    }

    function _toDateInputIsoAlta(valRaw) {
      const s = String(valRaw || '').trim();
      if (!s) return '';
      if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
      const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
      if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
      return '';
    }

    async function abrirModalAltaSolicitudConAsociado(dniOAsoc, docOpcional = null) {
      const session = (typeof getSession === 'function') ? getSession() : null;
      const esMutualOAdmin = (typeof esUsuarioRolMutualOAdmin === 'function') ? esUsuarioRolMutualOAdmin(session) : false;
      abrirModalAltaSolicitud(esMutualOAdmin ? 'mutual_sede' : 'comercializador');

      let asoc = (dniOAsoc && typeof dniOAsoc === 'object') ? dniOAsoc : null;
      const dniClean = String(asoc ? (asoc.dni || '') : (dniOAsoc || '')).replace(/\D/g, '').trim();
      let docsLegajo = [];

      const cacheFicha = window._fichaAsociadoActivoCache;
      if (cacheFicha && cacheFicha.asociado && String(cacheFicha.asociado.dni || '').replace(/\D/g, '') === dniClean && Array.isArray(cacheFicha.documentos_legajo)) {
        docsLegajo = cacheFicha.documentos_legajo;
      }

      if ((!asoc || docsLegajo.length === 0) && dniClean.length >= 7 && typeof fetchConTimeout === 'function' && typeof RENDER_API_URL === 'string') {
        try {
          const resp = await fetchConTimeout(`${RENDER_API_URL}/api/asociados/${encodeURIComponent(dniClean)}/ficha`, { method: 'GET' }, 15000);
          if (resp && resp.ok) {
            const data = await resp.json().catch(() => ({}));
            if (!asoc && data && data.asociado) asoc = data.asociado;
            if (docsLegajo.length === 0 && data && Array.isArray(data.documentos_legajo)) docsLegajo = data.documentos_legajo;
          }
        } catch (err) {
          console.warn('No se pudo precargar ficha de asociado:', err);
        }
      }

      const dataAsoc = asoc || { dni: dniClean };
      const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el && val !== undefined && val !== null && String(val).trim() !== '') {
          el.value = String(val).trim();
        }
      };

      setVal('solDni', dniClean || dataAsoc.dni || '');
      setVal('solNombre', dataAsoc.apellido_nombres || dataAsoc.nombre || '');
      setVal('solicitud-fecha-nacimiento', _toDateInputIsoAlta(dataAsoc.fecha_nacimiento));
      setVal('solCuil', dataAsoc.cuil || '');
      setVal('solSexo', dataAsoc.sexo || '');
      setVal('solEstadoCivil', dataAsoc.estado_civil || '');
      setVal('solCelular', dataAsoc.celular || dataAsoc.telefono || '');
      setVal('solEmail', dataAsoc.email || '');
      setVal('solDomicilio', dataAsoc.domicilio || dataAsoc.servicio_domicilio || '');
      setVal('solLocalidad', dataAsoc.localidad || '');

      const orgRaw = String(dataAsoc.organismo || '').trim();
      const orgSelectVal = /muni/i.test(orgRaw) ? 'Municipal' : 'Provincial';
      const elOrg = document.getElementById('solOrganismo');
      if (elOrg) {
        elOrg.value = orgSelectVal;
        if (typeof handleOrganismoChange === 'function') handleOrganismoChange(orgSelectVal, 'solLegajo');
      }
      setVal('solCondicion', dataAsoc.condicion || '');
      setVal('solicitud-cargo', dataAsoc.cargo || '');
      setVal('solLegajo', dataAsoc.legajo || '');
      setVal('solDependencia', dataAsoc.dependencia || dataAsoc.dependencia_laboral || '');
      const fIng = _toDateInputIsoAlta(dataAsoc.fecha_ingreso_laboral);
      if (fIng) {
        setVal('solicitud-fecha-ingreso', fIng);
        if (typeof calcularAntiguedadReactiva === 'function') calcularAntiguedadReactiva(fIng);
      }

      setVal('altaBanco', dataAsoc.banco || '');
      setVal('altaTipoCuenta', dataAsoc.tipo_cuenta || '');
      setVal('altaNroCuenta', dataAsoc.nro_cuenta || '');
      setVal('altaCbu', dataAsoc.cbu || '');
      setVal('altaAlias', dataAsoc.alias || '');
      setVal('altaTarjetaSidecreerNumero', dataAsoc.tarjeta_sidecreer_numero || '');
      setVal('altaTarjetaSidecreerVencimiento', dataAsoc.tarjeta_sidecreer_vencimiento || '');
      setVal('altaTarjetaSidecreerCvv', dataAsoc.tarjeta_sidecreer_cvv || '');
      setVal('altaTarjetaSidecreerTitular', dataAsoc.tarjeta_sidecreer_titular || '');

      const badgePad = document.getElementById('badgePadronDni');
      if (badgePad && asoc) badgePad.style.display = 'inline-flex';
      if (typeof recalcularValidacionesEdadYCuotas === 'function') recalcularValidacionesEdadYCuotas();
      if (typeof evaluarDocumentacionRequerida === 'function') evaluarDocumentacionRequerida();
      if (typeof window.actualizarLeyendaCamposFaltantes === 'function') window.actualizarLeyendaCamposFaltantes('formAltaSolicitud');

      // Advertencia operativa visible si existen documentos RECHAZADOS en la Ficha 360°
      const docsRechazados = docsLegajo.filter(d => {
        const est = String((d && (d.auditoria_estado || d.estado)) || '').toUpperCase();
        return est === 'RECHAZADO' || est === 'VENCIDO';
      });
      const bannerRech = document.getElementById('bannerAlertaDocsRechazadosAlta');
      if (bannerRech && docsRechazados.length > 0) {
        const itemsHtml = docsRechazados.slice(0, 6).map(d => {
          const mot = String(d.auditoria_resumen || 'Revisar dictamen en Ficha 360°').trim();
          return '<li style="margin-top:3px;"><strong>' + sanitizeHTML(d.tipo_documento || 'DOCUMENTO') + '</strong> (<span style="font-family:monospace;">' + sanitizeHTML(d.nombre_archivo || '') + '</span>): ' + sanitizeHTML(mot) + '</li>';
        }).join('');
        bannerRech.style.display = 'block';
        bannerRech.innerHTML =
          '<div style="padding:0.75rem 0.95rem;border-radius:12px;background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;font-size:0.78rem;line-height:1.45;">' +
            '<div style="font-weight:800;margin-bottom:4px;">Atención: este asociado registra ' + docsRechazados.length + ' documento(s) RECHAZADO(S) o VENCIDO(S) en su Ficha 360°</div>' +
            '<div>Verificá y solicitá documentación actualizada antes de aprobar la ayuda económica:</div>' +
            '<ul style="margin:4px 0 0 1.1rem;padding:0;font-size:0.74rem;">' + itemsHtml + '</ul>' +
          '</div>';
        if (typeof showToast === 'function') {
          showToast('Atención: el asociado tiene ' + docsRechazados.length + ' documento(s) rechazado(s) o vencido(s) en Ficha 360°.');
        }
      }

      const bannerAud = document.getElementById('bannerResumenAuditoriaModalAlta');
      if (bannerAud) {
        const msgs = [];
        if (asoc) {
          msgs.push(`✓ Datos personales, laborales y bancarios precargados desde Ficha 360° (DNI ${sanitizeHTML(dniClean || dataAsoc.dni || '')}).`);
        }
        if (docOpcional && docOpcional.nombre_archivo) {
          msgs.push(`Documentación vinculada: <strong>${sanitizeHTML(docOpcional.nombre_archivo)}</strong> (${sanitizeHTML(docOpcional.tipo_documento || 'DOCUMENTO')}).`);
          window._docPendienteNuevaSolicitud = docOpcional;
        }
        if (msgs.length > 0) {
          bannerAud.style.display = 'block';
          bannerAud.innerHTML = `<div style="padding:0.65rem 0.85rem;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;font-size:0.78rem;line-height:1.45;">${msgs.join('<br/>')}</div>`;
        }
      }
    }

    window.renderVistasGuardadas = renderVistasGuardadas;
    window.aplicarVistaGuardada = aplicarVistaGuardada;
    window.guardarVistaActual = guardarVistaActual;
    window.eliminarVistaGuardada = eliminarVistaGuardada;
    window.abrirModalAltaSolicitudConAsociado = abrirModalAltaSolicitudConAsociado;



