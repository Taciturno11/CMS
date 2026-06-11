Contexto general del proyecto CMS de cartelería digital para restaurantes / Unitek.

Quiero que uses este contexto como base general para todas las respuestas de este proyecto.

Proyecto:
CMS web de cartelería digital para restaurantes.

Objetivo:
Reemplazar el uso de USB para actualizar menús, promociones e imágenes/videos en pantallas, mediante un portal web centralizado, administrable desde cualquier lugar.

Arquitectura general:

* CMS web centralizado.
* Backend API.
* Base de datos PostgreSQL.
* Device Agent instalado en Android Box o mini PC.
* 1 Android Box / mini PC por pantalla o grupo de pantallas según caso.
* 1 TV o monitor por salida HDMI.
* La pantalla solo muestra contenido.
* El Device Agent actúa como player local.
* El CMS asigna imágenes, videos y configuraciones a cada pantalla o agente.

Separación conceptual:
CMS = cerebro central.
Device Agent = reproductor inteligente local.
Pantallas = salidas HDMI/TV/monitor.
Capturadoras = entradas de video para TV + publicidad.

El CMS no controla directamente hardware HDMI. El backend entrega estado, configuración y assets; el Agent interpreta y ejecuta localmente.

Alcance inicial:

* Entre 3 y 5 pantallas por sede.
* Soporte para imágenes y videos.
* Contenido igual o distinto por pantalla.
* Gestión de clientes, sedes, usuarios, agentes/devices, pantallas, contenido y configuración.
* Administración remota desde internet.
* MVP estable antes que funciones avanzadas.

Decisiones ya tomadas:

* Se usará Android Box / mini PC, no Raspberry Pi como prioridad.
* El sistema debe ser agnóstico a la marca de TV/monitor.
* Primera versión sencilla pero escalable a multisede.
* No incluir funciones avanzadas todavía si comprometen estabilidad.
* PostgreSQL es la base activa.
* No usar SQLite como base objetivo real.
* React + Vite + TypeScript en frontend.
* Node/Express + TypeScript + Knex en backend.
* Backend modular por features.

Stack actual:
Frontend:

* React
* Vite
* TypeScript
* Tailwind CSS
* React Router DOM
* lucide-react
* Recharts

Backend:

* Node.js
* Express
* TypeScript
* Knex
* PostgreSQL
* Multer para uploads
* JWT
* bcryptjs
* Nodemailer para 2FA por correo

Base de datos:

* PostgreSQL

Arquitectura backend oficial:
Feature-based Modular MVC.

Estructura:
server/src/modules/<feature>

* <feature>.routes.ts
* <feature>.controller.ts
* <feature>.service.ts
* <feature>.repository.ts
* <feature>.types.ts
* <feature>.validation.ts

Flujo:
route -> controller -> service -> repository -> database/file

Regla:
No reorganizar backend en carpetas globales controllers/services/repositories sin decisión explícita.

Arquitectura frontend:
src/

* App.tsx
* pages/
* layouts/
* components/
* features/
* hooks/
* lib/
* data/mock/
* types/

Experiencias principales:

1. Admin Unitek
2. Portal Cliente
3. Device Agent

Rutas frontend principales:

* /admin/*
* /client/*
* /player

Autenticación:

* Auth real con email/password.
* JWT.
* 2FA opcional por correo.
* Roles:

  * admin_unitek
  * usuario_cliente

Módulos actuales:

* Dashboard admin con datos reales.
* Clientes.
* Sedes.
* Usuarios.
* Agentes/devices.
* Pantallas detectadas.
* Contenido/media.
* Configuración/seguridad/2FA.
* TV Live / TV + publicidad.
* Programación e incidencias aún no son módulos finales completos.

Endpoints internos principales:
Health:

* GET /api/health
* GET /api/health/db

Auth:

* POST /api/auth/login
* POST /api/auth/login/verify-otp
* POST /api/auth/login/resend-otp
* GET /api/auth/me
* POST /api/auth/logout
* POST /api/auth/me/2fa/request-enable
* POST /api/auth/me/2fa/confirm-enable
* POST /api/auth/me/2fa/disable

Admin:

* GET /api/clients

* POST /api/clients

* GET /api/clients/:clientId

* PATCH /api/clients/:clientId

* GET /api/clients/me

* GET /api/locations

* POST /api/locations

* GET /api/locations/:locationId

* PATCH /api/locations/:locationId

* GET /api/users

* POST /api/users

* GET /api/users/:userId

* PATCH /api/users/:userId

* PATCH /api/users/:userId/password

* GET /api/devices

* POST /api/devices/activate

* GET /api/devices/:deviceId

* DELETE /api/devices/:deviceId

* PATCH /api/devices/:deviceId/details

* PUT /api/devices/:deviceId/screens/layout

* PUT /api/devices/:deviceId/screens/order

* PATCH /api/devices/:deviceId/screens/:screenId

* PATCH /api/devices/:deviceId/state

* PUT /api/devices/:deviceId/content

* PUT /api/devices/:deviceId/tv-config

Media:

* GET /api/media
* POST /api/media/upload
* DELETE /api/media/:filename
* GET /uploads/*

Device Agent:

* POST /device/register
* GET /device/config?device_id=uuid
* POST /device/capabilities
* POST /device/status

Regla crítica:
No modificar endpoints /device/* sin decisión explícita.
No cambiar contrato público del Agent sin coordinar con el equipo del Agent.

Estados oficiales del Agent:

* provisioning
* identify_screens
* ready

provisioning:
Device instalado o registrado, pero pendiente de vinculación/configuración.

identify_screens:
Device vinculado. Agent detecta/reporta hardware.

ready:
Device tiene cliente, sede, pantallas y configuración suficiente para reproducir.

Reglas de ready:

* Requiere cliente válido.
* Requiere sede válida.
* Requiere al menos una pantalla detectada.
* Requiere configuración suficiente para runtime.

Modelos de negocio:

* menu_digital
* tv_publicidad

Modos:
menu_digital:

* individual
* videowall

tv_publicidad:

* tv_live

Regla:
1 device/agent = 1 business_model + 1 mode.
No mezclar modos por pantalla en el mismo Agent.

Menú digital:
Modo individual:
Cada salida HDMI puede mostrar contenido distinto.

Modo videowall:
Varias pantallas forman una sola superficie visual.

TV + publicidad:
Usa capturadora como entrada de video y overlay como publicidad.

TV Live usa:

* input_source, ejemplo hdmi_capture_1
* input_width
* input_height
* input_framerate
* overlay_enabled
* overlay_position
* overlay_size_percent
* overlay_left_percent
* overlay_bottom_percent
* visibility_mode
* visible_seconds
* hidden_seconds
* transition_seconds
* contenido overlay imagen/video

Posiciones overlay:

* bottom
* top
* left
* right
* L

Reglas TV Live:

* overlay_enabled = false significa que no se muestra banner.
* overlay puede ser imagen o video.
* position puede ser bottom/top/left/right/L.
* size puede ser 20 o 25.
* visibility puede ser permanent o timed.
* Para timed se usan visible_seconds y hidden_seconds.

Forma L:
La Forma L debe tratarse como una sola imagen/video 16:9 recortado visualmente en forma de L, no como dos banners independientes.

La lógica visual correcta de L:

* Un solo asset.
* Una sola capa completa.
* clip-path/máscara en forma de L.
* No duplicar imagen.
* No escalar imagen por separado.
* TV Live ocupa el área libre:

  * left: leftPercent%
  * top: 0
  * width: 100 - leftPercent%
  * height: 100 - bottomPercent%

Pantallas:

* Son salidas finales HDMI/TV/monitor.
* Se reportan en screens.
* Se guardan en device_screens.
* Sirven para layouts y asignación de contenido.

Capturadoras:

* Son entradas de video, ejemplo /dev/video0, /dev/video1.
* Se reportan como capture_devices.
* Sirven para TV + publicidad.
* No guardar capturadoras dentro de device_screens.
* No tratar hdmi_capture_1 como pantalla.
* Deben modelarse aparte en fase posterior.

Tablas relevantes actuales:

* users
* auth_otp_challenges
* clients
* locations
* screens
* devices
* device_screens
* device_heartbeats
* device_events
* device_config_requests
* device_content_assignments
* device_tv_configs
* device_tv_live_drafts

device_tv_configs:
Representa configuración publicada que consume el Agent.

device_content_assignments:
Representa contenido publicado que consume el Agent.

device_tv_live_drafts:
Representa borrador de TV Live que se ve en CMS pero no afecta al Agent.

Regla actual importante:
GET /device/config debe leer solo publicado:

* device_tv_configs
* device_content_assignments

GET /device/config NO debe leer:

* device_tv_live_drafts

Flujo borrador/publicado en TV Live:
Borrador:

* Lo que el usuario edita en CMS.
* Se muestra en preview.
* Puede guardarse.
* No afecta al Agent.
* No cambia GET /device/config.

Publicado:

* Lo que consume el Agent.
* Solo cambia cuando el usuario presiona Transmitir.

Botones:
Guardar borrador:

* Guarda solo en device_tv_live_drafts.
* No afecta al Agent.

Transmitir:

* Publica configuración + multimedia juntos.
* Actualiza device_tv_configs + device_content_assignments en transacción.
* Evita mezcla de configuración nueva con imagen anterior.

Estados visuales:

* Publicado
* Cambios sin guardar
* Borrador guardado sin transmitir

Reglas operativas:

* No desplegar al servidor público sin aprobación explícita.
* No commitear:

  * .env
  * server/.env
  * runtime_data
  * uploads
  * dist
  * server/dist
* dist/index.html es generado por build; no tratarlo como fuente principal.

Comandos:
npm install
npm run dev
npm run dev:server
npm run dev:simulator
npm run typecheck
npm run build
npm run build:server
npm run build:all
npm run server

Seguridad actual:

* JWT.
* bcryptjs.
* 2FA por correo.
* Rutas internas protegidas.
* Roles admin_unitek y usuario_cliente.
* Media upload/delete restringido.
* No eliminar media usada.
* /device/* público por contrato del Agent.

Pendientes importantes:

* Persistencia real de capture_devices.
* Stale screens.
* Stale capture devices.
* Alertas por capturadora inactiva.
* Device token/API key para /device/*.
* Assets con checksum/cache manifest.
* Versionado de configuración.
* Programación real.
* Incidencias reales.
* Portal cliente completo.
* Multi-tenant y ownership granular de media.
* Auditoría avanzada.

Prioridades recomendadas:

1. Consolidar contrato Agent.
2. Mantener separación screens/capture_devices.
3. Validar flujo TV Live borrador/publicado.
4. Probar que Guardar borrador no afecta Agent.
5. Probar que Transmitir publica configuración + multimedia juntos.
6. Fortalecer monitoreo operativo.
7. Luego seguridad de /device/* con token/API key.

Estilo de respuesta que quiero:

* Respuestas puntuales.
* No sobreexplicar de más.
* Ir paso a paso.
* Dar prompts completos para Codex cuando los pida.
* Revisar críticamente decisiones técnicas.
* No inventar certezas.
* Si algo puede romper el Agent, advertirlo.
* Priorizar MVP estable y mantenible.
