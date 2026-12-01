# Tareas: Unificación "Fichas y Validaciones"

## Reglas Transversales
- **Fechas y Hora Argentina:** Toda fecha en UI en formato **`DD/MM/AAAA`** y toda fecha+hora en **`America/Argentina/Buenos_Aires` (`DD/MM/AAAA HH:mm`)**.
- **Edad en Grupo Familiar:** Mostrar fecha + edad calculada al lado en formato `16/01/1995 (31 años)` (reactiva al editar).
- **Rol Admin Completo:** Conservar 100% de herramientas actuales de **Auditoría IA** (validaciones, controles forenses, informes técnicos/JSON, Datuar, limpieza) y **Firmas AMMER** (Generar/Paquetes, Bandeja/eKYC/RENAPER, Eliminados, Editor Visual de Plantillas PDF, Regenerar con Nuevo Modelo y Reparar PDFs en Cola).

## Fase 1: Base de Datos y Endpoints Backend (`ammer-auditor-api`)
- [x] **Task 1 — Migración SQL `supabase_schema_v5_fichas_unificadas.sql`:**
  - Ampliar `public.asociados`: contacto, laborales, económicos (`ultimo_recibo_periodo`), bancarias, **Tarjeta Sidecreer** (`tarjeta_sidecreer_numero`, `tarjeta_sidecreer_vencimiento`, `tarjeta_sidecreer_cvv`, `tarjeta_sidecreer_titular`) y **`grupo_familiar_json JSONB`**.
  - Crear tabla `public.asociado_documentos` con índices y RLS.
- [x] **Task 2 — Edición integral, período de recibo y documentación histórica (`fichas_asociados.py`, `routers/boletin_fichas_router.py`):**
  - `PATCH /api/asociados/{dni}` (`requerir_rol_analista_o_admin`).
  - Persistir automáticamente `ultimo_recibo_periodo` en validaciones `RECIBO`.
  - `POST /api/asociados/{dni}/documentos` (libre o vinculado a `expediente_id`, Drive en **MAYÚSCULAS**) + consolidado `documentos_legajo` en `GET /api/asociados/{dni}/ficha`.
- [x] **Task 3 — Vinculación de validaciones a expedientes y carga individual de expediente (`main.py`, `routers/solicitudes_router.py`):**
  - `POST /api/firmas/solicitudes/{solicitud_id}/vincular-expediente`.
  - Carga individual para `verFichaCompleta(id)`.

### Checkpoint 1 (Backend)
- [x] `py_compile` y `pytest` verdes en `ammer-auditor-api`.

---

## Fase 2: Navegación Sidebar, Buscador Autocompletado y Roles (`Simulador-Office`)
- [x] **Task 4 — Unificación de sidebar y 3 sub-vistas superiores (`index.html`):**
  - Botón único **`🗂️ Fichas y Validaciones`** (visible `Admin` y `Analista`; oculto `Comercializador`), compatibilidad en `cambiarVistaPrincipal()` y preservación íntegra de sub-módulos Admin de Auditoría IA y Firmas AMMER.
- [x] **Task 5 — Buscador con sugerencias tipo recomendación + Gating por rol (`index.html`, `js/fichasAsociados.js`, `js/firmasAmmer.js`):**
  - Barra de búsqueda con sugerencias desplegables sin listado lateral fijo.
  - Admin ve todas las herramientas, controles e informes técnicos; Analista ve vista simplificada sin plantillas PDF, eliminados, regenerar modelos ni JSON técnico.

### Checkpoint 2 (Navegación, Buscador y Roles)
- [x] `node --test`, `bun run lint` y `bun run build` verdes.

---

## Fase 3: Nuevo Workspace del Asociado (`Simulador-Office`)
- [x] **Task 6 — Resumen Superior, Ficha Completa y Estándar Fechas AR (`js/fichasAsociados.js`, `src/styles/simulador.css`):**
  - Helper de fechas `DD/MM/AAAA` + hora AR (`America/Argentina/Buenos_Aires`).
  - Grupo Familiar con `DD/MM/AAAA (N años)` calculado en tiempo real; Tarjeta Sidecreer completa; Período del recibo en Económicos; historial documental completo.
  - **Verificación:** `node --test tests/*.test.mjs`, `node --test tests/a11y_wcag.test.mjs`.
- [x] **Task 7 — Modales y Flujos Interactivos (`index.html`, `js/fichasAsociados.js`, `js/crmComercializador.js`, `js/fichaExpediente.js`):**
  - `abrirModalAltaSolicitudConAsociado(dni, docOpcional)` precargado.
  - `#modalEditarAsociadoUnificado` (Personales + Grupo Familiar con edad reactiva | Laborales | Económicos + Período | Bancarios + Sidecreer).
  - `#modalSubirDocumentoAsociado` (Sin asignar / Expediente existente / Nueva solicitud) + Drive en MAYÚSCULAS.
  - `verFichaCompleta(id)` completo en `Ayudas Económicas` + `🔗 Vincular a Expediente en Curso` + `tests/fichas_unificadas.test.mjs`.

### Checkpoint Final (Entrega)
- [x] `pytest` completo en `ammer-auditor-api`.
- [x] `node --test tests/*.test.mjs` + `bun run lint` + `bun run build` en `Simulador-Office`.
- [x] `graphify update .` tras finalizar los cambios.
