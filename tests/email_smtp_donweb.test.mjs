import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

test('index.html incluye proveedor SMTP DonWeb y canal combinado WA Link + Email Token', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('value="smtp"'), 'Debe existir la opción SMTP DonWeb en selFirmaEmailProvider');
  assert.ok(html.includes('value="wa_link_email_pin"'), 'Debe existir opción Link por WhatsApp + Token por Email');
  assert.ok(html.includes('id="badgeEstadoEmailFirmas"'), 'Debe mostrar badge de estado del servidor de email');
  assert.ok(html.includes('id="btnProbarEmailSmtpFirma"'), 'Debe incluir botón de prueba SMTP para Admin');
});

test('js/firmasAmmer.js soporta SMTP DonWeb, chkGenReqPinEmail y envío por API en botón Enviar por Email', () => {
  const firmasJs = fs.readFileSync(path.join(ROOT, 'js/firmasAmmer.js'), 'utf8');
  assert.ok(
    firmasJs.includes("getC('chkGenReqPin', false) || getC('chkGenReqPinEmail', false)"),
    'obtenerValidacionesGenerador debe activar requiere_pin_otp cuando se marca chkGenReqPinEmail'
  );
  assert.ok(firmasJs.includes('wa_link_email_pin'), 'generarEnlaceFirmaMovil debe manejar canal wa_link_email_pin');
  assert.ok(firmasJs.includes('/api/firmas/email/estado'), 'Debe consultar estado de correo SMTP/Resend');
  assert.ok(firmasJs.includes('/api/firmas/email/probar'), 'Debe permitir probar envío SMTP');
  assert.ok(firmasJs.includes('enviarEmailSolicitudBackend'), 'Botón Enviar por Email debe despachar vía backend API');
  assert.ok(firmasJs.includes('emailErrorBox'), 'Debe mostrar un bloque visible emailErrorBox con el detalle del error de email en la tarjeta');
});
