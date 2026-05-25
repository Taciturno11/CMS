# Estado Actual: Auth y Seguridad CMS

Documento de referencia del estado real del CMS despues de las fases de autenticacion, proteccion de rutas internas y 2FA opcional por usuario.

## 1. Alcance de lo ya implementado

Estado general ya trabajado en el proyecto:

- Fase 1: autenticacion real basica.
- Fase 1.1: separacion de configuracion backend a `server/.env`.
- Fase 1.2: validacion de `usuario_cliente` real.
- Fase 2: proteccion de rutas internas del CMS con JWT y roles.
- Fase 2.1: endurecimiento de media para `admin_unitek`.
- Fase 3: 2FA opcional por usuario con OTP por correo.

Stack real usado:

- Frontend: React + Vite + TypeScript
- Backend: Node.js + Express + TypeScript
- DB objetivo: PostgreSQL
- Acceso a datos: Knex
- Arquitectura backend: Feature-based Modular MVC

No se usa:

- Prisma
- cookies httpOnly
- refresh tokens
- 2FA por app autenticadora

## 2. Configuracion actual por entorno

Convencion vigente:

- frontend: `.env` en raiz
- backend: `server/.env`

Plantilla backend:

- `server/.env.example`

Archivo principal que carga entorno backend:

- `server/src/config/env.ts`

Estado deseado:

- `INITIAL_ADMIN_*` es solo bootstrap para `npm run seed:initial-admin`
- el backend no debe depender de `INITIAL_ADMIN_*` para arrancar

## 3. Modelo de usuarios y roles

Roles MVP activos:

- `admin_unitek`
- `usuario_cliente`

Reglas:

- el rol pertenece al usuario, no al cliente
- `admin_unitek` usa `client_id = null`
- `usuario_cliente` debe quedar asociado a un `client_id`

Tabla `users` hoy soporta:

- `id`
- `name`
- `email`
- `username`
- `password_hash`
- `role`
- `client_id`
- `is_active`
- `last_login_at`
- `two_factor_enabled`
- `two_factor_method`
- `two_factor_enabled_at`
- `created_at`
- `updated_at`

## 4. Base de datos y migraciones

Archivo de migraciones:

- `server/src/database/database.migrations.ts`

Tablas relevantes ya existentes:

- `users`
- `clients`
- `locations`
- `screens`
- `device_config_requests`
- `devices`
- `device_screens`
- `device_heartbeats`
- `device_events`
- `device_content_assignments`
- `device_tv_configs`
- `auth_otp_challenges`

Tabla `auth_otp_challenges`:

- `id`
- `user_id`
- `email`
- `purpose`
- `code_hash`
- `expires_at`
- `consumed_at`
- `attempts_count`
- `resend_count`
- `last_sent_at`
- `ip_address`
- `user_agent`
- `created_at`
- `updated_at`

## 5. Auth real basica implementada

Modulo:

- `server/src/modules/auth/`

Piezas backend principales:

- `auth.routes.ts`
- `auth.controller.ts`
- `auth.service.ts`
- `auth.repository.ts`
- `auth.types.ts`
- `auth.validation.ts`
- `auth.otp.ts`
- `auth.mailer.ts`
- `auth.templates.ts`

Piezas compartidas:

- `server/src/shared/auth/auth.middleware.ts`
- `server/src/shared/auth/jwt.ts`
- `server/src/shared/auth/password.ts`
- `server/src/types/express.d.ts`

Flujo base activo:

- login por `email/password`
- validacion con `bcryptjs`
- generacion JWT con expiracion
- `GET /api/auth/me`
- `POST /api/auth/logout`

Respuesta normal de login:

```json
{
  "user": {
    "id": "...",
    "name": "...",
    "email": "...",
    "role": "admin_unitek",
    "clientId": null,
    "twoFactorEnabled": false,
    "twoFactorMethod": null
  },
  "token": "jwt..."
}
```

## 6. Script de bootstrap inicial

Script vigente:

- `npm run seed:initial-admin`

Archivo:

- `server/src/scripts/seed-initial-admin.ts`

Comportamiento esperado:

- usa `INITIAL_ADMIN_EMAIL`
- usa `INITIAL_ADMIN_PASSWORD`
- usa `INITIAL_ADMIN_NAME`
- falla claro si faltan
- no debe ser necesario para arrancar backend

Estado del flujo `DEV_CLIENT_*`:

- retirado como flujo oficial de bootstrap
- ya no aparece como camino principal en `package.json`
- ya no forma parte de la plantilla oficial `server/.env.example`

## 7. Proteccion de rutas internas

Archivo de middleware:

- `server/src/shared/auth/auth.middleware.ts`

Middleware disponibles:

- `requireAuth`
- `requireAnyRole`
- `requireRole`

Comportamiento:

- lee `Authorization: Bearer <token>`
- valida JWT
- adjunta `req.authUser`
- devuelve `401` sin token
- devuelve `401` con token invalido o expirado
- devuelve `403` con rol insuficiente

## 8. Rutas publicas y protegidas

### Rutas publicas vigentes

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/health`
- `GET /api/health/db`
- `GET /api/config`
- `GET /api/config/stream`
- `GET /api/media`
- `GET /uploads/*`
- todo `/device/*`

### Rutas protegidas vigentes

Solo `admin_unitek`:

- todo `/api/devices/*`
- `POST /api/config`
- `POST /api/media/upload`
- `DELETE /api/media/:filename`

Notas:

- `/device/*` no usa JWT web
- no se cambió el contrato publico del Device Agent

## 9. Endurecimiento de media

Decision MVP aplicada:

- media administrable solo por `admin_unitek`

Estado:

- `GET /api/media` sigue publico por compatibilidad actual
- `POST /api/media/upload` requiere `admin_unitek`
- `DELETE /api/media/:filename` requiere `admin_unitek`

No implementado todavia:

- ownership por `client_id`
- tabla `media_assets`
- permisos multi-tenant reales para media

## 10. Frontend de autenticacion

Archivos relevantes:

- `src/api/auth.api.ts`
- `src/hooks/useAuthSession.ts`
- `src/pages/LoginPage.tsx`
- `src/App.tsx`
- `src/pages/ProfilePage.tsx`
- `src/lib/authSessionStorage.ts`

Estado actual:

- ya no existe login demo con `admin/admin`
- la sesion usa `localStorage`
- se guarda token JWT y usuario actual
- `GET /api/auth/me` revalida sesion al refrescar
- `admin_unitek` entra por `/admin/*`
- `usuario_cliente` entra por `/client/*`

## 11. 2FA opcional por usuario

Decision funcional:

- 2FA depende del usuario, no del rol
- si `two_factor_enabled = false`, login normal
- si `two_factor_enabled = true`, login exige OTP por correo

Configuracion esperada en `server/.env`:

- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`
- `SMTP_USER`
- `SMTP_PASS`
- `SMTP_FROM_EMAIL`
- `SMTP_FROM_NAME`
- `AUTH_OTP_TTL_MINUTES`
- `AUTH_OTP_LENGTH`
- `AUTH_OTP_MAX_ATTEMPTS`
- `AUTH_OTP_RESEND_COOLDOWN_SECONDS`
- `AUTH_OTP_PEPPER`

Reglas de seguridad implementadas:

- OTP no se guarda en texto plano
- OTP se hashea
- se usa `AUTH_OTP_PEPPER`
- OTP expira
- OTP se consume una sola vez
- se cuentan intentos
- existe cooldown de reenvio
- no se devuelve token antes de verificar OTP

## 12. Endpoints 2FA implementados

Login:

- `POST /api/auth/login`
- `POST /api/auth/login/verify-otp`
- `POST /api/auth/login/resend-otp`

2FA del usuario autenticado:

- `POST /api/auth/me/2fa/request-enable`
- `POST /api/auth/me/2fa/confirm-enable`
- `POST /api/auth/me/2fa/disable`

### Flujo sin 2FA

`POST /api/auth/login`

- valida email/password
- devuelve `{ user, token }`

### Flujo con 2FA activa

`POST /api/auth/login`

- valida email/password
- genera challenge OTP con `purpose = LOGIN_2FA`
- envia correo
- no devuelve token
- responde:

```json
{
  "requiresTwoFactor": true,
  "challengeId": "...",
  "expiresInSeconds": 600,
  "resendAvailableInSeconds": 60
}
```

`POST /api/auth/login/verify-otp`

- valida challenge
- valida expiracion
- valida no consumido
- valida intentos
- si es correcto:
  - consume OTP
  - actualiza `last_login_at`
  - devuelve `{ user, token }`

`POST /api/auth/login/resend-otp`

- aplica cooldown
- refresca challenge
- reenvia OTP

### Activacion de 2FA

`POST /api/auth/me/2fa/request-enable`

- requiere JWT
- genera OTP con `purpose = ENABLE_2FA`
- envia correo

`POST /api/auth/me/2fa/confirm-enable`

- requiere JWT
- valida OTP
- activa:
  - `two_factor_enabled = true`
  - `two_factor_method = email`
  - `two_factor_enabled_at = now`

### Desactivacion de 2FA

`POST /api/auth/me/2fa/disable`

- requiere JWT
- requiere password actual
- si valida:
  - `two_factor_enabled = false`
  - `two_factor_method = null`
  - `two_factor_enabled_at = null`

## 13. Frontend de 2FA

Archivos principales:

- `src/pages/LoginPage.tsx`
- `src/api/auth.api.ts`
- `src/hooks/useAuthSession.ts`
- `src/components/settings/TwoFactorSettingsPanel.tsx`
- `src/pages/admin/SettingsPage.tsx`
- `src/pages/client/SettingsPage.tsx`
- `src/layouts/client/clientNavigation.ts`

Estado actual:

- login soporta 2 pasos:
  - email/password
  - OTP
- el usuario puede reenviar codigo
- existe vista minima de Seguridad para admin y cliente
- se puede activar 2FA
- se puede confirmar con OTP
- se puede desactivar con password actual

## 14. Validaciones ya logradas

Compilacion:

- `npm run typecheck`
- `npm run build:server`
- `npm run build:all`

Flujos ya validados en distintas etapas:

- login normal con JWT
- `GET /api/auth/me`
- roles `admin_unitek` y `usuario_cliente`
- redireccion a `/admin` y `/client`
- proteccion de `/api/devices`
- proteccion admin de media
- `GET /api/config` publico
- `/device/*` sigue publico

Validacion funcional de 2FA a nivel de backend ya lograda con transporte mock:

- activacion de 2FA
- login con challenge OTP
- intento incorrecto incrementa contador
- reenvio de OTP
- OTP consumido no reutilizable
- desactivacion con password

## 15. Estado de validacion SMTP real

Estado actual:

- el envio real por Gmail SMTP depende de `SMTP_PASS` valido en `server/.env`
- la validacion completa end-to-end con correo real puede quedar bloqueada si:
  - `DATABASE_URL` no conecta
  - `SMTP_PASS` no autentica

Este documento refleja implementacion y validaciones tecnicas hechas. La prueba final de correo real puede depender del entorno local y sus credenciales reales.

## 16. Pendientes y riesgos abiertos

Pendientes intencionalmente fuera de alcance actual:

- rate limiting por IP/correo
- limpieza automatica de OTP vencidos
- invalidacion de sesiones tras cambios sensibles
- cookies `httpOnly`
- refresh tokens
- multi-tenant real por `client_id`
- auditoria de eventos de auth
- ownership real de media

Riesgos actuales:

- `GET /api/media` sigue publico por compatibilidad
- no hay aislamiento multi-tenant completo
- 2FA depende de SMTP externo
- la base debe estar correctamente configurada en `server/.env`

## 17. Estado recomendado para continuar

Siguiente paso tecnico recomendado:

1. confirmar `DATABASE_URL` real y conectividad a PostgreSQL
2. validar SMTP real end-to-end
3. estabilizar `server/.env`
4. luego pasar a endurecimiento adicional de seguridad

