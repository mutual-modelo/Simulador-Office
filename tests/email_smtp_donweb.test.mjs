import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

test('index.html incluye proveedor único y por defecto SMTP DonWeb y canal combinado WA Link + Email Token', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const mSel = html.match(/<select[^>]*id="selFirmaEmailProvider"[^>]*>([\s\S]*?)<\/select>/);
  assert.ok(mSel, 'Debe existir el selector selFirmaEmailProvider');
  const selBody = mSel[1];
  assert.ok(selBody.includes('value="smtp" selected'), 'La opción SMTP Directo debe existir y estar seleccionada por defecto');
  assert.ok(!selBody.includes('value="auto"'), 'No debe ofrecer proveedor Automático');
  assert.ok(!selBody.includes('value="resend"'), 'No debe ofrecer proveedor Resend API');
  assert.ok(!selBody.includes('value="apps_script"'), 'No debe ofrecer proveedor Apps Script');
  assert.ok(html.includes('value="wa_link_email_pin"'), 'Debe existir opción Canal Hibrido (wa_link_email_pin)');
  assert.ok(html.includes('Canal Presencial'), 'Debe mostrar etiqueta Canal Presencial');
  assert.ok(html.includes('Canal Whatsapp'), 'Debe mostrar etiqueta Canal Whatsapp');
  assert.ok(html.includes('Canal Email'), 'Debe mostrar etiqueta Canal Email');
  assert.ok(html.includes('Canal Hibrido'), 'Debe mostrar etiqueta Canal Hibrido');
  assert.ok(html.includes('id="badgeEstadoEmailFirmas"'), 'Debe mostrar badge de estado del servidor de email');
  assert.ok(html.includes('id="btnProbarEmailSmtpFirma"'), 'Debe incluir botón de prueba SMTP para Admin');
});

test('js/firmasAmmer.js soporta SMTP DonWeb como único proveedor por defecto y envío por API', () => {
  const firmasJs = fs.readFileSync(path.join(ROOT, 'js/firmasAmmer.js'), 'utf8');
  assert.ok(
    firmasJs.includes("getC('chkGenReqPin', false) || getC('chkGenReqPinEmail', false)"),
    'obtenerValidacionesGenerador debe activar requiere_pin_otp cuando se marca chkGenReqPinEmail'
  );
  assert.ok(firmasJs.includes("setVal('selFirmaEmailProvider', 'smtp')"), 'Al limpiar formulario debe fijar selFirmaEmailProvider en smtp');
  assert.ok(!firmasJs.includes("selEmailProv && selEmailProv.value) || 'auto'"), 'generarEnlaceFirmaMovil no debe usar auto como default');
  assert.ok(!firmasJs.includes("selProv && selProv.value) || 'auto'"), 'enviarEmailSolicitudBackend no debe usar auto como default');
  assert.ok(!firmasJs.includes('Resend API Activo'), 'El badge de estado no debe reportar Resend');
  assert.ok(!firmasJs.includes('Fallback MailApp'), 'El badge de estado no debe reportar MailApp');
  assert.ok(firmasJs.includes('wa_link_email_pin'), 'generarEnlaceFirmaMovil debe manejar canal wa_link_email_pin');
  assert.ok(firmasJs.includes('/api/firmas/email/estado'), 'Debe consultar estado de correo SMTP');
  assert.ok(firmasJs.includes('/api/firmas/email/probar'), 'Debe permitir probar envío SMTP');
  assert.ok(firmasJs.includes('enviarEmailSolicitudBackend'), 'Botón Enviar por Email debe despachar vía backend API');
  assert.ok(firmasJs.includes('emailErrorBox'), 'Debe mostrar un bloque visible emailErrorBox con el detalle del error de email en la tarjeta');
});
