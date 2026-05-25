# Contexto actual Codex - CMS Unitek

Fecha de referencia: 2026-05-25

Este documento resume el contexto trabajado en la sesion para que un chat nuevo de Codex pueda continuar sin perder estado. No contiene secretos de `server/.env`.

## 1. Repo y arquitectura

Ruta del proyecto:

```text
C:\Users\marti\OneDrive\Escritorio\Proyectos_Martin\CMS
```

Arquitectura real del repo:

```text
CMS/
  package.json        # scripts unificados frontend + backend
  src/                # frontend React/Vite/TypeScript
  server/
    src/              # backend Express/TypeScript
    .env              # config local backend, no imprimir secretos
    tsconfig.json
  docs/
```

Importante:

```text
server/ no tiene package.json propio.
npm run dev ejecutado desde server/ usa el package.json de la raiz.
```

Comandos correctos desde la raiz:

```bash
npm run dev:server
npm run dev
npm run typecheck
npm run build:server
npm run build:all
```

Puertos locales esperados:

```text
Backend:  http://localhost:8080
Frontend: http://localhost:5174
```

`vite.config.mjs` usa puerto frontend `5174` y proxy:

```text
/api -> http://127.0.0.1:8080
/uploads -> http://127.0.0.1:8080
```

## 2. Backend y base de datos

Backend:

```text
Node.js + Express + TypeScript + Knex
Feature-based Modular MVC
```

Estructura backend oficial:

```text
server/src/modules/<feature>
  <feature>.routes.ts
  <feature>.controller.ts
  <feature>.service.ts
  <feature>.repository.ts
  <feature>.types.ts
```

No reorganizar a carpetas globales `controllers/`, `services/`, `repositories/`.

Base de datos activa:

```text
PostgreSQL local
database: unitek_signage
schema: public
```

Se corrigio la conexion de PostgreSQL en `server/.env` para usar el rol local correcto. No documentar ni imprimir la password.

Validado:

```text
/api/health/db responde OK
```

Tablas observadas en PostgreSQL:

```text
auth_otp_challenges
clients
device_config_requests
device_content_assignments
device_events
device_heartbeats
device_screens
device_tv_configs
devices
locations
screens
users
```

## 3. Usuario admin real

Existe usuario real en `public.users`:

```text
email: martinsitonauca@gmail.com
role: admin_unitek
client_id: null
is_active: true
two_factor_enabled: false
```

Antes era:

```text
admin@unitek.pe
```

Se actualizo porque ese correo no existia y no permitia recibir OTP real.

El `password_hash` no fue modificado durante el cambio de email.

Nota para futuros chats:

```text
No crear otro admin duplicado si ya existe role=admin_unitek.
No imprimir password ni password_hash.
```

## 4. Cambio en seed inicial

Archivo modificado:

```text
server/src/scripts/seed-initial-admin.ts
```

Decision tecnica aplicada:

```text
INITIAL_ADMIN_EMAIL
INITIAL_ADMIN_PASSWORD
INITIAL_ADMIN_NAME
```

solo se usan para:

```bash
npm run seed:initial-admin
```

Ya no deben ser requeridas para arrancar backend.

Estado actual:

```text
server/src/config/env.ts no valida INITIAL_ADMIN_* para runtime.
seed-initial-admin.ts si falla claro si falta alguna INITIAL_ADMIN_*.
```

Se retiro `DEV_CLIENT_*` como flujo oficial. Si aparece, debe tratarse como historico.

Validaciones realizadas:

```text
backend arranca sin INITIAL_ADMIN_*
seed falla claro si faltan INITIAL_ADMIN_*
seed funciona si INITIAL_ADMIN_* existen
npm run typecheck OK
npm run build:server OK
npm run build:all OK
```

## 5. Auth real y rutas protegidas

Auth backend ya existe y fue validado:

```text
server/src/modules/auth/
server/src/shared/auth/
```

Flujo:

```text
POST /api/auth/login
GET  /api/auth/me
POST /api/auth/logout
```

Roles activos MVP:

```text
admin_unitek
usuario_cliente
```

Rutas protegidas validadas:

```text
/api/devices requiere JWT admin_unitek
POST /api/config requiere admin_unitek
POST /api/media/upload requiere admin_unitek
DELETE /api/media/:filename requiere admin_unitek
```

Rutas publicas que siguen funcionando:

```text
GET /api/health
GET /api/health/db
GET /api/config
GET /api/config/stream
GET /api/media
GET /uploads/*
/device/*
```

Login real validado con `martinsitonauca@gmail.com`.

Credenciales demo:

```text
admin/admin
cliente/cliente
```

ya no funcionan en auth real.

## 6. SMTP real y 2FA

SMTP Gmail real fue diagnosticado y validado.

Variables existentes en `server/.env`:

```text
SMTP_HOST
SMTP_PORT
SMTP_SECURE
SMTP_USER
SMTP_PASS
SMTP_FROM_EMAIL
SMTP_FROM_NAME
```

No imprimir `SMTP_PASS`.

Resultado de diagnostico:

```text
transporter.verify() OK
POST /api/auth/me/2fa/request-enable OK
```

El error anterior:

```text
535 5.7.8 Username and Password not accepted
```

se debio probablemente a backend corriendo con config vieja o sin reiniciar.

2FA validado extremo a extremo:

```text
1. request-enable envia OTP real al correo
2. confirm-enable activa 2FA
3. logout OK
4. login con 2FA activo devuelve requiresTwoFactor=true y no devuelve token
5. verify-otp devuelve user + token
6. disable desactiva 2FA con password actual
7. login vuelve a ser normal
```

Estado final dejado:

```text
two_factor_enabled = false
```

Endpoints 2FA:

```text
POST /api/auth/me/2fa/request-enable
POST /api/auth/me/2fa/confirm-enable
POST /api/auth/me/2fa/disable
POST /api/auth/login/verify-otp
POST /api/auth/login/resend-otp
```

OTP:

```text
El backend genera el codigo.
Gmail solo envia el correo.
El codigo no se guarda en texto plano.
Se guarda hash en auth_otp_challenges.code_hash.
```

Config OTP en `server/.env`:

```text
AUTH_OTP_TTL_MINUTES
AUTH_OTP_LENGTH
AUTH_OTP_MAX_ATTEMPTS
AUTH_OTP_RESEND_COOLDOWN_SECONDS
AUTH_OTP_PEPPER
```

No imprimir `AUTH_OTP_PEPPER`.

## 7. UI de login y 2FA

Archivos modificados:

```text
src/pages/LoginPage.tsx
src/components/settings/TwoFactorSettingsPanel.tsx
src/pages/admin/SettingsPage.tsx
src/pages/client/SettingsPage.tsx
src/api/auth.api.ts
src/hooks/useAuthSession.ts
src/App.tsx
src/layouts/client/clientNavigation.ts
src/pages/admin/SettingsPage.tsx
src/pages/client/SettingsPage.tsx
```

Nota: algunos de esos archivos ya tenian cambios previos de auth/2FA antes de esta sesion. No revertirlos.

LoginPage:

```text
Mejorada visualmente.
Campos: correo, contrasena.
Sin referencias a admin/admin o cliente/cliente.
Loading al enviar.
Errores amigables.
Si backend devuelve requiresTwoFactor=true, cambia a vista OTP.
OTP limitado a 6 digitos numericos.
No guarda token hasta verify-otp.
Reenvio de OTP usa /api/auth/login/resend-otp.
Muestra cooldown y expiracion aproximada.
```

Ajustes > Seguridad:

```text
Componente reutilizable TwoFactorSettingsPanel.
Usado por admin y cliente.
Muestra estado activo/inactivo.
Muestra correo y metodo.
Permite solicitar OTP de activacion.
Permite confirmar activacion.
Permite cancelar activacion.
Permite desactivar 2FA con contrasena.
Muestra mensajes success/error.
```

Rutas:

```text
/admin/settings
/client/settings
```

Navegacion:

```text
Admin: Configuracion
Cliente: Seguridad
```

## 8. Ajuste de layout de Configuracion

Problema:

```text
La tarjeta de Verificacion en dos pasos quedaba centrada artificialmente.
```

Archivo modificado:

```text
src/components/settings/TwoFactorSettingsPanel.tsx
```

Causa:

```text
mx-auto en el wrapper principal.
```

Cambio:

```text
Antes: mx-auto grid w-full max-w-4xl gap-5
Ahora: grid w-full max-w-5xl gap-5
```

Resultado:

```text
Configuracion queda alineada a la izquierda como Dashboard y demas paginas.
```

## 9. Sidebar y Dashboard

Archivo principal:

```text
src/components/layout/Sidebar.tsx
```

Cambios aplicados:

```text
Sidebar expandido reducido de 280px a 244px.
Sidebar colapsado reducido de 84px a 76px.
Padding lateral reducido.
Logo expandido reducido.
```

Problema posterior:

```text
Al colapsar/expandir se sentia tembloroso.
```

Analisis:

```text
En paginas simples era fluido.
El problema fuerte solo se veia en Dashboard.
Dashboard usa Recharts ResponsiveContainer.
Al animar ancho del sidebar, cambia ancho del main en muchos pasos.
Recharts redibujaba graficos muchas veces.
```

Cambios en Sidebar:

```text
Se evito desmontar labels del nav.
Los iconos quedan en la misma fila.
Los textos se ocultan con opacity.
Se restauro el hover para expandir.
En colapsado: icono Unitek visible.
En hover: aparece flecha keyboard_double_arrow_right.
```

Cambios para Recharts:

```text
src/components/admin/AdminDashboardView.tsx
src/components/admin/AdminSectionViews.tsx
```

Se agrego:

```tsx
debounce={180}
```

a los `ResponsiveContainer`.

Problema posterior:

```text
Al expandir sidebar, por milisegundos los graficos sobresalian del card.
```

Fix:

```text
src/components/admin/adminShared.tsx
```

En `ChartCard` se agrego:

```text
min-w-0 overflow-hidden
```

al `section` y al contenedor interno:

```text
h-[260px] min-w-0 overflow-hidden
```

Resultado:

```text
Los graficos ya no se salen visualmente mientras Recharts recalcula.
```

## 10. Device Agent

No se toco `/device/*` durante estas fases.

Recordatorio de contrato:

```text
provisioning -> identify_screens -> ready
```

No cambiar nombres de estado sin confirmar.

Regla aceptada:

```text
1 device/agent = 1 business_model + 1 mode
```

El modo pertenece al agent, no a cada pantalla.

## 11. Validaciones realizadas

Comandos ejecutados varias veces durante la sesion:

```bash
npm run typecheck
npm run build:server
npm run build:all
```

Resultados:

```text
OK
```

Regresion API validada con backend temporal:

```text
/api/health OK
/api/health/db OK
/api/auth/login OK
/api/auth/me OK
/api/devices con admin_unitek OK
/api/media OK
/api/config OK
/api/config/stream OK
/device/register OK
/uploads/* OK
```

Frontend Vite smoke:

```text
OK
```

## 12. Estado actual recomendado para continuar

El proyecto esta listo para seguir puliendo frontend o avanzar backend real.

Prioridades razonables:

```text
1. Revisar visualmente sidebar en Dashboard despues de los ultimos cambios.
2. Revisar LoginPage y Ajustes > Seguridad en navegador real.
3. Si UI auth esta aprobada, pasar a siguiente modulo backend.
4. Posibles proximos modulos: usuarios reales, clientes, sedes.
```

Evitar en el siguiente chat:

```text
No tocar /device/* salvo que el usuario lo pida.
No tocar SMTP si ya funciona.
No cambiar schema DB sin plan.
No desplegar a 72.60.138.218 sin aprobacion explicita.
No imprimir secretos de server/.env.
No hacer git reset.
No revertir cambios locales.
```

## 13. Archivos tocados o relevantes

Archivos de auth/backend:

```text
server/src/config/env.ts
server/src/scripts/seed-initial-admin.ts
server/src/modules/auth/
server/src/shared/auth/
```

Archivos frontend auth:

```text
src/pages/LoginPage.tsx
src/api/auth.api.ts
src/hooks/useAuthSession.ts
src/components/settings/TwoFactorSettingsPanel.tsx
src/pages/admin/SettingsPage.tsx
src/pages/client/SettingsPage.tsx
src/App.tsx
src/layouts/client/clientNavigation.ts
```

Archivos sidebar/dashboard:

```text
src/components/layout/Sidebar.tsx
src/components/admin/AdminDashboardView.tsx
src/components/admin/AdminSectionViews.tsx
src/components/admin/adminShared.tsx
```

Docs relacionados:

```text
docs/estado-actual-auth-seguridad-cms.md
docs/contexto-completo-avances-actuales.md
docs/device-enrollment-state-machine.md
docs/cms-player-backend-design.md
docs/ADR/
```

