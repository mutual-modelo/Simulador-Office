# Plan de Implementación: Unificación "Fichas y Validaciones" (Padrón + Auditoría IA + Firmas AMMER)

## Visión General
Unificar las 3 pantallas y botones laterales actuales (**Padrón y Fichas**, **Auditoría IA** y **Firmas AMMER**) en un único módulo centrado en el asociado llamado **🗂️ Fichas y Validaciones** (`#view-ficha-asociado`), aplicando las reglas de diseño de `fintech-vanilla-ui` (Regla 3–5–1, Progressive Disclosure, retícula de 8px, `.tabular-nums`, WCAG 2.1 AA y nomenclatura Drive en MAYÚSCULAS).

## Reglas Transversales Obligatorias
1. **Fechas y Hora Argentina (`es-AR` / `America/Argentina/Buenos_Aires`):**
   - **Todas las fechas visibles** en tarjetas, tablas, fichas, expedientes, documentos, validaciones e historial se formatean obligatoriamente como **`DD/MM/AAAA`** (primero día, luego mes y año).
   - **Todas las marcas con hora** se convierten y muestran en **hora de Argentina (`America/Argentina/Buenos_Aires`, `DD/MM/AAAA HH:mm`)**.
2. **Edad Calculada en Titular y Grupo Familiar:**
   - Tanto el titular como cada integrante del **Grupo Familiar** muestran su fecha de nacimiento y edad calculada al lado en formato **`DD/MM/AAAA (N años)`** (p. ej. `16/01/1995 (31 años)`), calculándose reactivamente al editar.
3. **Preservación Total de Herramientas para Rol Admin:**
   - **Admin mantiene el 100% de las funciones y herramientas actuales** de **Auditoría IA** y **Firmas AMMER**:
     - *Auditoría IA:* validaciones cruzadas completas (Recibo Haberes, DNI + PDF417 + RENAPER, Domicilio ≤ 60 días, CajaJper, Boletín ER), consolidado multi-recibos, controles forenses/scoring, **informes técnicos y JSON completo**, consulta Datuar Split View, limpieza de pruebas.
     - *Firmas AMMER:* **Generar y Enviar** completo (paquetes multi-documento, campos dinámicos/borradores, sello institucional PNG, prueba presencial, PIN WhatsApp/Email/Link), **Bandeja y Trazabilidad** completa (revisión manual, RENAPER Mi Ejemplar, respaldo/envío a Drive, descarga `.tsr`, renovar enlace, baja/anulación), **Eliminados / Cancelados**, **Editor Visual de Plantillas PDF** (crear/editar nuevos formularios PDF, detección IA, edición directa de PDF base, reordenar/rotar/insertar/eliminar hojas, normalizar fuentes), **🔄 Regenerar con Nuevo Modelo** y **🔧 Reparar PDFs en Cola**.
   - **Analista:** vista operativa simplificada (sin JSON/informes técnicos crudos, sin crear/editar plantillas PDF, sin Eliminados/Cancelados, sin Regenerar con Nuevo Modelo).
   - **Comercializadores ("Comerciales"):** **no ven** el menú ni la pantalla **Fichas y Validaciones**.

---

## Decisiones de Arquitectura y UX Aprobadas
1. **Navegación Lateral Única + 3 Sub-vistas Superiores:**
   - En el sidebar queda **1 único botón operativo**: **`🗂️ Fichas y Validaciones`**.
   - Compatibilidad retroactiva en [`cambiarVistaPrincipal()`](file:///home/antigravity/mutual-modelo/Simulador-Office/index.html#L7571) para `'auditoria-ia'`, `'firmas-ammer'` y `'ficha-asociado'`.
   - Arriba de **Fichas y Validaciones** conviven 3 sub-vistas claras:
     1. **`👥 Asociados`** *(Principal por defecto)*: Buscador con sugerencias en vivo + Workspace a ancho completo de la persona seleccionada.
     2. **`🤖 Auditoría IA Rápida`**: Consola de Auditoría IA (completa para Admin con informes técnicos/controles; simplificada para Analista) con guardado directo a la ficha del socio.
     3. **`✍️ Bandeja y Plantillas de Firmas`**: Consola completa de Firmas AMMER (Bandeja global + todas las pestañas/herramientas Admin: Generar, Eliminados, Editor de Plantillas PDF, Regenerar con Nuevo Modelo y Reparar PDFs en Cola).
2. **Buscador Inteligente sin Listado Fijo Lateral:**
   - **No** se muestra un listado lateral permanente de asociados.
   - Barra de búsqueda superior con **sugerencias desplegables en vivo** (DNI, Apellido/Nombre o CUIL + filtro de estado opcional + `➕ Nuevo Asociado`). Al elegir una sugerencia, la Ficha 360° ocupa todo el ancho disponible.
3. **Flujo de "➕ Solicitud Nueva":**
   - Presionar **`➕ Solicitud Nueva`** dentro de la ficha abre directamente `#modalAltaSolicitud` precargando sus datos **personales, laborales, económicos y bancarios**.

---

## Arquitectura Visual del Workspace "Fichas y Validaciones" (Sub-vista Asociados)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ [👥 Asociados]  [🤖 Auditoría IA Rápida]  [✍️ Bandeja y Plantillas de Firmas] │
├──────────────────────────────────────────────────────────────────────────────┤
│ BUSCADOR CON AUTOCOMPLETADO                                                  │
│ [🔍 Buscar asociado por DNI, Apellido o CUIL...        ] [Estado▼] [➕ Nuevo]│
│   └─ Sugerencias: PEREZ JUAN CARLOS · DNI 38447382 · Disp. $145.800 · APTO   │
├──────────────────────────────────────────────────────────────────────────────┤
│ RESUMEN SUPERIOR (Ancho Completo · Regla 3–5–1)                              │
│ Nombre Completo · DNI · CUIL · Organismo · [APTO]        [📁 Drive] [🗑️]     │
│ KPI 1: Disponible (Período Recibo) | KPI 2: Pilares X/5 | KPI 3: eKYC/Firmas │
├──────────────────────────────────────────────────────────────────────────────┤
│ BARRA DE ACCIONES RÁPIDAS (Ley de Fitts)                                     │
│ [➕ Solicitud Nueva (CTA)] [🤖 Validar Documentos] [✍️ Nueva Validación]      │
│ [✏️ Modificar Datos]       [📤 Nueva Documentación]                          │
├──────────────────────────────────────────────────────────────────────────────┤
│ PESTAÑAS DE LA FICHA (Progressive Disclosure)                                │
│ (👤 Ficha Completa) (💼 Ayudas Económicas) (📄 Documentación & Auditoría)    │
│ (🛡️ Validaciones de Identidad)             (🌐 Timeline 360°)                │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Detalle de Pestañas dentro de la Ficha del Asociado
1. **`👤 Ficha Completa`:** 4 bloques ordenados en ancho completo con botón `✏️ Editar` directo:
   - **Datos Personales + Grupo Familiar:** DNI, CUIL, Ejemplar/Emisión (`DD/MM/AAAA`)/Vigencia (`DD/MM/AAAA`), F. Nacimiento y edad (`16/01/1995 (31 años)`), Sexo, Estado Civil, Celular, Email, Domicilio, Localidad **+ sub-sección `👨‍👩‍👧‍👦 Grupo Familiar`** (Pareja, Hijos, etc.) mostrando *Apellido y Nombre, DNI, F. Nacimiento (`DD/MM/AAAA`) + Edad calculada al lado (`31 años`), Email y Teléfono*.
   - **Datos Laborales:** Condición, Organismo, Legajo, Dependencia, Cargo, F. Ingreso (`DD/MM/AAAA`), Antigüedad.
   - **Datos Económicos:** Último Disponible, Cuota Segura, Sueldo Líquido/Bruto, **leyenda destacada de `Período del recibo analizado`** (ej. `Noviembre 2026`), Riesgo CajaJper y Boletín ER.
   - **Datos Bancarios + Tarjeta Sidecreer:** Banco/Entidad, Tipo de Cuenta, Nro. Cuenta, CBU (`tabular-nums`), Alias **+ sub-sección `💳 Datos de Tarjeta Sidecreer`** (*Nro. de Tarjeta, Fecha de Vencimiento, Código de Seguridad, Titular*).
2. **`💼 Ayudas Económicas`:** Historial de gestiones/expedientes (`N° Provisorio/Definitivo`, Línea, Monto/Cuotas, Estado, Fecha `DD/MM/AAAA`) + estado de firma/validación vinculada. **`👁️ Ver Ficha Completa`** abre `#modalFichaCompleta` (`verFichaCompleta(id)`) con fetch de respaldo si falta en caché, idéntico a *Mis Gestiones* y *Red Comercial*.
3. **`📄 Documentación & Auditoría IA`:**
   - Resumen de los 5 pilares (`DNI`, `Domicilio`, `Recibo`, `Boletín ER`, `CajaJper`).
   - **Historial completo de todas las documentaciones cargadas a lo largo del tiempo**: *Tipo de Documentación, Nombre del Archivo (Drive en MAYÚSCULAS), Origen, Vínculo Expediente, Fecha (`DD/MM/AAAA`), Estado*.
   - Flujo **`📤 Nueva Documentación`**: *Sin asignar a expediente (libre)*, *Vincular a expediente existente* o *Vincular a nueva solicitud de ayuda económica*.
   - Historial de Auditoría IA con fechas/horas en **hora Argentina (`DD/MM/AAAA HH:mm`)** e **informe técnico/JSON completo visible para Admin** (oculto para Analista).
4. **`🛡️ Validaciones de Identidad`:** Historial de eKYC & Firmas AMMER vinculadas al socio o expedientes, **`🔗 Vincular a Expediente en Curso`** y **`👁️ Ver Ficha Validación`** (`abrirFichaSolicitudFirma` con todas las herramientas Admin intactas: revisión manual, RENAPER Mi Ejemplar, Drive, `.tsr`, renovar, baja y `🔄 Cambiar Modelo`).
5. **`🌐 Timeline 360°`:** Cronología unificada filtrable con fechas y horas en formato argentino (`DD/MM/AAAA HH:mm`).

---

## Lista de Tareas (Vertical Slices)

### Fase 1: Base de Datos y Endpoints Backend (`ammer-auditor-api`)
- **Task 1:** Crear migración SQL idempotente `supabase_schema_v5_fichas_unificadas.sql`:
  - En `public.asociados`: contacto (`celular`, `email`, `telefono`), laborales (`condicion`, `organismo`, `legajo`, `dependencia`, `antiguedad`), económicos (`ultimo_sueldo_bruto`, `ultimo_sueldo_liquido`, `ultimo_recibo_periodo`), bancarias (`banco`, `tipo_cuenta`, `nro_cuenta`, `cbu`, `alias`), **Tarjeta Sidecreer** (`tarjeta_sidecreer_numero`, `tarjeta_sidecreer_vencimiento`, `tarjeta_sidecreer_cvv`, `tarjeta_sidecreer_titular`) y **Grupo Familiar** (`grupo_familiar_json JSONB NOT NULL DEFAULT '[]'::jsonb`).
  - Crear tabla `public.asociado_documentos` (`id`, `asociado_id`, `dni`, `tipo_documento`, `nombre_archivo`, `origen`, `expediente_id`, `estado`, `drive_url`, `subido_por`, `created_at`) + índices y RLS.
- **Task 2:** Implementar en `fichas_asociados.py` y `routers/boletin_fichas_router.py`:
  - `PATCH /api/asociados/{dni}` (personales, grupo familiar con validación de DNI/fecha nacimiento, laborales, económicos/`ultimo_recibo_periodo`, bancarios + Tarjeta Sidecreer).
  - Persistir automáticamente `ultimo_recibo_periodo` al auditar un `RECIBO`.
  - `POST /api/asociados/{dni}/documentos` (libre o vinculado a `expediente_id`, Drive en **MAYÚSCULAS**) y consolidar `documentos_legajo` en `GET /api/asociados/{dni}/ficha`.
- **Task 3:** Implementar `POST /api/firmas/solicitudes/{solicitud_id}/vincular-expediente` y consulta puntual de expediente para `verFichaCompleta(id)` + `pytest`.

### Checkpoint 1 (Backend)
- [ ] `py_compile` y `pytest` pasan en `ammer-auditor-api`.

### Fase 2: Unificación Estructural del Sidebar, Buscador con Sugerencias y Roles (`Simulador-Office`)
- **Task 4:** Unificar los 3 botones laterales en **`🗂️ Fichas y Validaciones`** (visible `Admin` y `Analista`; oculto `Comercializador`), mantener `cambiarVistaPrincipal()` retrocompatible y alojar `#vistaAuditoriaIA` y `#vistaFirmasAMMER` en las sub-vistas superiores preservando el **100% de herramientas Admin** (Editor de Plantillas, Eliminados, Regenerar con Nuevo Modelo, Reparar PDFs en Cola, Informes Técnicos IA).
- **Task 5:** Reemplazar el listado lateral fijo por el **buscador superior con sugerencias en vivo** y enforzar separación estricta **Admin completo vs. Analista simplificado**.

### Checkpoint 2 (Navegación, Buscador y Roles)
- [ ] `node --test`, `bun run lint` y `bun run build` verdes.

### Fase 3: Nuevo Workspace del Asociado, Fechas AR y Flujos Interactivos (`Simulador-Office`)
- **Task 6:** Rediseñar `js/fichasAsociados.js` y `src/styles/simulador.css` con helper global de fecha/hora Argentina (`DD/MM/AAAA` y `DD/MM/AAAA HH:mm`), cálculo de edad junto a fecha nacimiento en Titular y Grupo Familiar (`16/01/1995 (31 años)`), Tarjeta Sidecreer completa, Período del Recibo e historial documental completo.
- **Task 7:** Implementar modales y flujos (`abrirModalAltaSolicitudConAsociado`, `#modalEditarAsociadoUnificado` con Grupo Familiar y Sidecreer reactivos, `#modalSubirDocumentoAsociado` libre/existente/nuevo, `verFichaCompleta` completa, vinculación a expediente) + `tests/fichas_unificadas.test.mjs`.

### Checkpoint Final (Entrega)
- [ ] `pytest` completo en `ammer-auditor-api`.
- [ ] `node --test tests/*.test.mjs` (incluyendo `tests/a11y_axe.test.mjs`), `bun run lint` y `bun run build` en `Simulador-Office`.
- [ ] Ejecutar `graphify update .` tras finalizar los cambios.
