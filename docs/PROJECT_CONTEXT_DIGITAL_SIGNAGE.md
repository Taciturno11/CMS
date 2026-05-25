# Documento de contexto técnico para Codex

**Proyecto:** CMS Web de Cartelería Digital para restaurantes y locales  
**Empresa:** UNITEK  
**Responsable CMS/backend/frontend:** Martin  
**Responsable agent/player local:** Jamir  
**Objetivo de este documento:** Dar contexto completo a Codex para avanzar el desarrollo del backend, frontend CMS, base de datos y APIs de integración con el agent/player.

---

## 1. Resumen del proyecto

El proyecto consiste en un **CMS web centralizado de cartelería digital** para restaurantes, locales comerciales y sedes de clientes.

La finalidad es reemplazar la actualización manual por USB y permitir que UNITEK o el cliente administren remotamente contenido multimedia para pantallas instaladas en locales físicos.

El sistema permitirá administrar:

- Clientes / empresas.
- Sedes / locales.
- Agentes o players instalados en mini PCs/computadoras locales.
- Displays o pantallas conectadas al player.
- Layouts de reproducción.
- Contenido multimedia.
- Modelos de negocio como menú digital y TV/publicidad.

La idea principal es que el **player local descargue y guarde contenido en caché**, para que las pantallas sigan funcionando aunque falle internet.

---

## 2. Separación de responsabilidades

### 2.1 Sistema de Martin: CMS + Backend + Base de datos

Martin desarrolla:

- Backend.
- Frontend CMS.
- Base de datos.
- APIs.
- Panel administrativo.
- Gestión de clientes, sedes, agentes, displays, layouts y contenido.
- Flujo visual de registro y vinculación de agentes.
- Configuración que será enviada al agent/player.

### 2.2 Sistema de Jamir: Agent / Player local

Jamir desarrolla:

- Agent instalado en la computadora o mini PC de cada sede.
- Generación o recuperación de `device_id`.
- Generación o recuperación de `enrollment_code`.
- Registro automático contra el CMS.
- Polling de configuración.
- Detección de pantallas HDMI.
- Reproducción de contenido.
- Caché local de assets.
- Operación offline.
- Captura HDMI si aplica.

---

## 3. Conceptos clave del sistema

### 3.1 Agent / Player

El **agent/player** es la computadora, mini PC o dispositivo local instalado físicamente en la sede.

Este equipo:

- Se comunica con el CMS.
- Tiene un `device_id`.
- Tiene un `enrollment_code`.
- Controla una o varias pantallas.
- Descarga contenido.
- Reproduce imágenes, videos, menús, TV o banners.
- Reporta estado y heartbeat.

> Importante: el `device_id` y el `enrollment_code` pertenecen al **agent/player**, no a las pantallas.

### 3.2 Display / Screen

El **display** o **screen** es cada pantalla física conectada al player.

Ejemplos:

- HDMI-1.
- HDMI-2.
- HDMI-3.

Un player puede tener varias pantallas conectadas.

Relación correcta:

```text
Empresa / Cliente
 └── Sede
      └── Agent / Player / Computadora
           ├── Display HDMI-1
           ├── Display HDMI-2
           └── Display HDMI-N
```

### 3.3 device_id

Identificador permanente del agent/player.

Características:

- Lo genera o recupera el agent.
- Se guarda localmente en el player.
- Se envía al CMS.
- Debe ser único.
- No debe cambiar en cada reinicio.
- Es la clave recomendada para crear o actualizar el registro del dispositivo.

Ejemplo:

```json
{
  "device_id": "49ab7e05-c44e-453b-863e-47cac2775593"
}
```

### 3.4 enrollment_code

Código temporal o visible de activación/vinculación.

Características:

- Lo genera o recupera el agent.
- Se muestra en pantalla cuando el player aún no está vinculado.
- El usuario del CMS lo usa para asociar el player a una empresa y sede.

Ejemplo:

```json
{
  "enrollment_code": "BEBI-P6DJ"
}
```

---

## 4. Estados del agent/player

Los estados principales del player son:

| Estado | Significado | Responsable principal |
|---|---|---|
| `provisioning` | El player existe, pero aún no está vinculado o configurado en el CMS. | Agent + CMS |
| `identify_screens` | El player ya fue vinculado, pero falta detectar o confirmar pantallas. | Agent + CMS |
| `ready` | El player ya está configurado y listo para reproducir contenido. | CMS + Agent |

Estados adicionales sugeridos para monitoreo:

| Estado visual | Descripción |
|---|---|
| `offline` | No necesariamente se guarda como estado principal; puede calcularse si el último heartbeat es antiguo. |
| `error` | Puede usarse si el agent reporta fallos de reproducción, descarga o hardware. |

---

## 5. Flujo completo CMS ↔ Agent

### 5.1 Preparación en el CMS

Antes de instalar el agent, el CMS debe permitir crear:

```text
Empresa / Cliente
 └── Sede
```

Ejemplo:

```text
Empresa: Pollos Chicken
Sede: Miraflores
```

En este momento todavía no existe un agent vinculado.

---

### 5.2 Instalación del agent en la computadora local

Jamir instala el agent en una mini PC o computadora ubicada en la sede.

Al iniciar, el agent:

1. Genera o recupera un `device_id` persistente.
2. Genera o recupera un `enrollment_code` persistente.
3. Guarda estos datos localmente.
4. Intenta registrarse frente al CMS.

---

### 5.3 Registro automático del agent

El agent llama al backend de Martin:

```http
POST /device/register
```

Request:

```json
{
  "device": {
    "device_id": "49ab7e05-c44e-453b-863e-47cac2775593",
    "enrollment_code": "BEBI-P6DJ"
  }
}
```

Este endpoint registra o actualiza el **agent/player**.

El backend debe buscar por `device_id`:

- Si existe, actualiza datos básicos y mantiene el registro.
- Si no existe, crea un nuevo player en estado `provisioning`.

Registro inicial esperado en BD:

```text
Tabla: players / agents

id: 1
device_id: 49ab7e05-c44e-453b-863e-47cac2775593
enrollment_code: BEBI-P6DJ
state: provisioning
company_id: null
branch_id: null
```

Response:

```json
{
  "state": "provisioning"
}
```

---

### 5.4 Estado provisioning

En `provisioning`, el player existe en el CMS, pero todavía no está vinculado a empresa/sede.

El agent debe mostrar en pantalla el código de enrolamiento:

```text
Código de activación: BEBI-P6DJ
```

En el CMS debe existir una vista tipo:

```text
Agentes pendientes
```

Ejemplo de lista:

| Código | Device ID | Estado | Acción |
|---|---|---|---|
| BEBI-P6DJ | 49ab7e05... | provisioning | Vincular |

---

### 5.5 Vinculación administrativa desde el CMS

Desde el CMS, el usuario selecciona el agent pendiente y lo vincula con:

- Empresa.
- Sede.
- Modelo de negocio.
- Modo inicial.
- Nombre interno del player.

Ejemplo:

```text
Código: BEBI-P6DJ
Empresa: Pollos Chicken
Sede: Miraflores
Modelo de negocio: menu_digital
Modo: individual
Nombre interno: Player comedor principal
```

Endpoint interno sugerido para el CMS:

```http
POST /admin/agents/enroll
```

Request sugerido:

```json
{
  "enrollment_code": "BEBI-P6DJ",
  "company_id": 1,
  "branch_id": 1,
  "business_model": "menu_digital",
  "mode": "individual",
  "name": "Player comedor principal"
}
```

Backend actualiza:

```text
company_id = 1
branch_id = 1
business_model = menu_digital
mode = individual
state = identify_screens
```

Response sugerido:

```json
{
  "status": "ok",
  "player_id": 1,
  "next_state": "identify_screens"
}
```

---

### 5.6 Agent consulta configuración

El agent entra en loop y consulta:

```http
GET /device/config?device_id=49ab7e05-c44e-453b-863e-47cac2775593
```

Si todavía no está vinculado:

```json
{
  "state": "provisioning"
}
```

Si ya fue vinculado:

```json
{
  "state": "identify_screens",
  "business_model": "menu_digital"
}
```

Regla importante:

```text
/device/config debe devolver siempre JSON válido.
Si no hay configuración, la respuesta mínima segura es:
{ "state": "provisioning" }
```

---

### 5.7 Estado identify_screens

Cuando el CMS responde `identify_screens`, el agent debe:

1. Detectar displays conectados.
2. Obtener nombre de salida.
3. Obtener resolución.
4. Obtener posición `x/y`.
5. Mostrar visualmente en cada pantalla un identificador como `HDMI-1`, `HDMI-2`.
6. Enviar los displays detectados al CMS.

Request:

```http
POST /device/capabilities
```

Body:

```json
{
  "device_id": "49ab7e05-c44e-453b-863e-47cac2775593",
  "screens": [
    {
      "output": "HDMI-1",
      "resolution": "1920x1080",
      "x": 0,
      "y": 0
    },
    {
      "output": "HDMI-2",
      "resolution": "1920x1080",
      "x": 1920,
      "y": 0
    }
  ]
}
```

Response:

```json
{
  "status": "ok"
}
```

El backend guarda cada pantalla en la tabla `screens`, relacionada al `player_id`.

Ejemplo:

```text
screens

id: 1
player_id: 1
output: HDMI-1
resolution: 1920x1080
x: 0
y: 0

id: 2
player_id: 1
output: HDMI-2
resolution: 1920x1080
x: 1920
y: 0
```

---

### 5.8 Configuración de layout y contenido

Luego de detectar pantallas, el CMS permite configurar:

- Layout.
- Modo de reproducción.
- Contenido por pantalla.
- Playlist.
- Assets.
- Banners.
- Overlays.
- Horarios.

Cuando la configuración esté completa, el player pasa a:

```text
state = ready
```

---

### 5.9 Estado ready

Cuando el player está listo, el endpoint de configuración devuelve:

```json
{
  "state": "ready",
  "business_model": "menu_digital",
  "mode": "individual",
  "layout": {
    "screens": [
      {
        "output": "HDMI-1",
        "content": "https://cms/menu1.html"
      },
      {
        "output": "HDMI-2",
        "content": "https://cms/menu2.html"
      }
    ]
  }
}
```

El agent:

1. Lee la configuración.
2. Descarga los assets necesarios.
3. Guarda caché local.
4. Reproduce contenido.
5. Continúa consultando cambios.
6. Envía heartbeat.

---

## 6. Modelos de negocio

Actualmente se manejarán dos modelos principales.

---

### 6.1 Modelo A: Menú digital

`business_model`:

```text
menu_digital
```

Sirve para mostrar:

- Menús.
- Promociones.
- Combos.
- Precios.
- Imágenes.
- Videos.
- Contenido propio del restaurante/local.

Modos soportados:

| Modo | Descripción |
|---|---|
| `individual` | Cada pantalla muestra contenido distinto. |
| `videowall` | Varias pantallas forman una sola superficie visual. |

#### Modo individual

Ejemplo:

```json
{
  "state": "ready",
  "business_model": "menu_digital",
  "mode": "individual",
  "layout": {
    "screens": [
      {
        "output": "HDMI-1",
        "content": "https://cms/assets/menu-principal.mp4"
      },
      {
        "output": "HDMI-2",
        "content": "https://cms/assets/promociones.mp4"
      }
    ]
  }
}
```

#### Modo videowall

Ejemplo:

```json
{
  "state": "ready",
  "business_model": "menu_digital",
  "mode": "videowall",
  "layout": {
    "rows": 1,
    "cols": 2,
    "content": "video.mp4"
  }
}
```

---

### 6.2 Modelo B: TV + publicidad

`business_model`:

```text
tv_publicidad
```

Modo:

```text
tv_live
```

Este modelo contempla:

- Capturadora HDMI.
- Señal en vivo.
- Audio embebido.
- Banner/overlay encima del video capturado.

Ejemplo:

```json
{
  "state": "ready",
  "business_model": "tv_publicidad",
  "mode": "tv_live",
  "layout": {
    "device": "/dev/video0",
    "banner": "/home/signage/signage-agent/storage/assets/images/banner_bottom.png"
  }
}
```

Nota técnica:

- El ejemplo usa una ruta local del agent.
- Para el CMS es mejor enviar URL, checksum y versión del asset.
- El agent decide dónde guardar el archivo localmente.

Ejemplo recomendado:

```json
{
  "state": "ready",
  "config_version": 3,
  "business_model": "tv_publicidad",
  "mode": "tv_live",
  "layout": {
    "input_device": "/dev/video0",
    "overlays": [
      {
        "type": "banner",
        "position": "bottom",
        "asset": {
          "id": "banner_001",
          "url": "https://cms/assets/banner_bottom.png",
          "checksum": "abc123",
          "version": 1
        }
      }
    ]
  }
}
```

---

## 7. Funcionalidades para segunda etapa

No implementar en el primer MVP, salvo que se indique lo contrario:

- Sistema híbrido complejo en un mismo layout.
- TV live + videowall.
- Menú digital + TV/publicidad combinado en zonas avanzadas.
- Editor visual avanzado tipo drag and drop.
- Plantillas premium.
- Programación comercial avanzada.
- Métricas avanzadas de reproducción.

Para el primer avance, priorizar:

```text
Modelo A: menu_digital
  - individual
  - videowall

Modelo B: tv_publicidad
  - tv_live
```

---

## 8. Endpoints mínimos del MVP

### 8.1 Registrar agent/player

```http
POST /device/register
```

Uso:

- Lo llama el agent.
- Registra o actualiza el player.
- Usa `device_id` como clave única.

Request:

```json
{
  "device": {
    "device_id": "49ab7e05-c44e-453b-863e-47cac2775593",
    "enrollment_code": "BEBI-P6DJ"
  }
}
```

Response:

```json
{
  "state": "provisioning"
}
```

---

### 8.2 Consultar configuración

```http
GET /device/config?device_id=49ab7e05-c44e-453b-863e-47cac2775593
```

Uso:

- Lo llama el agent constantemente.
- El CMS le dice al agent qué debe hacer.

Responses posibles:

```json
{
  "state": "provisioning"
}
```

```json
{
  "state": "identify_screens",
  "business_model": "menu_digital"
}
```

```json
{
  "state": "ready",
  "business_model": "menu_digital",
  "mode": "individual",
  "layout": {
    "screens": []
  }
}
```

---

### 8.3 Enviar displays detectados

```http
POST /device/capabilities
```

Uso:

- Lo llama el agent cuando está en `identify_screens`.
- Envía pantallas detectadas.

Request:

```json
{
  "device_id": "49ab7e05-c44e-453b-863e-47cac2775593",
  "screens": [
    {
      "output": "HDMI-1",
      "resolution": "1920x1080",
      "x": 0,
      "y": 0
    }
  ]
}
```

Response:

```json
{
  "status": "ok"
}
```

---

### 8.4 Heartbeat / estado

```http
POST /device/status
```

Uso:

- Lo llama el agent periódicamente.
- Permite saber si el player está online/offline.

Request:

```json
{
  "device_id": "49ab7e05-c44e-453b-863e-47cac2775593",
  "state": "ready",
  "mode": "tv_live"
}
```

Response:

```json
{
  "status": "ok"
}
```

---

### 8.5 Vincular agent desde CMS

```http
POST /admin/agents/enroll
```

Uso:

- Lo llama el frontend CMS.
- Vincula un agent pendiente con empresa/sede.

Request sugerido:

```json
{
  "enrollment_code": "BEBI-P6DJ",
  "company_id": 1,
  "branch_id": 1,
  "business_model": "menu_digital",
  "mode": "individual",
  "name": "Player comedor principal"
}
```

Response sugerido:

```json
{
  "status": "ok",
  "player_id": 1,
  "next_state": "identify_screens"
}
```

---

## 9. Base de datos sugerida

### 9.1 companies

Clientes o empresas.

Campos sugeridos:

```text
id
name
ruc
status
created_at
updated_at
```

---

### 9.2 branches

Sedes o locales.

Campos sugeridos:

```text
id
company_id
name
address
status
created_at
updated_at
```

---

### 9.3 players / agents

Computadoras, mini PCs o players instalados en sede.

Campos sugeridos:

```text
id
company_id
branch_id
name
device_id
enrollment_code
state
business_model
mode
agent_version
os
hostname
local_ip
last_heartbeat_at
is_active
created_at
updated_at
```

Reglas:

- `device_id` debe ser único.
- `company_id` y `branch_id` pueden ser `null` mientras esté en `provisioning`.
- `last_heartbeat_at` permite calcular si está online/offline.

---

### 9.4 screens / displays

Pantallas detectadas por cada player.

Campos sugeridos:

```text
id
player_id
output_name
resolution_width
resolution_height
orientation
x
y
logical_order
is_primary
created_at
updated_at
```

Ejemplo:

```text
HDMI-1 | 1920x1080 | horizontal | x:0 | y:0
HDMI-2 | 1920x1080 | horizontal | x:1920 | y:0
```

---

### 9.5 assets

Archivos multimedia.

Campos sugeridos:

```text
id
company_id
name
type
url
storage_path
checksum
file_size
duration_seconds
version
status
created_at
updated_at
```

Tipos sugeridos:

```text
image
video
html
stream
banner
overlay
```

---

### 9.6 playlists

Listas de reproducción.

Campos sugeridos:

```text
id
company_id
name
status
created_at
updated_at
```

---

### 9.7 playlist_items

Relación entre playlist y assets.

Campos sugeridos:

```text
id
playlist_id
asset_id
sort_order
duration_seconds
start_date
end_date
start_time
end_time
days_of_week
created_at
updated_at
```

---

### 9.8 layouts

Configuración visual enviada al player.

Campos sugeridos:

```text
id
player_id
name
business_model
mode
config_version
status
created_at
updated_at
```

---

### 9.9 layout_screens

Relación de pantallas con contenido o zonas.

Campos sugeridos:

```text
id
layout_id
screen_id
zone_name
asset_id
playlist_id
x
y
width
height
sort_order
created_at
updated_at
```

---

### 9.10 player_status_logs

Logs de estado, errores o heartbeat.

Campos sugeridos:

```text
id
player_id
state
mode
level
message
metadata
created_at
```

---

## 10. Versionado y caché

El agent debe poder operar sin internet usando:

- Última configuración válida.
- Assets descargados.
- Manifiesto local de assets.
- Caché local.

Para facilitar esto, el CMS debería enviar:

```json
{
  "config_version": 12,
  "assets": [
    {
      "id": "asset_001",
      "type": "video",
      "url": "https://cms/assets/menu.mp4",
      "checksum": "abc123",
      "version": 3,
      "size_bytes": 15000000
    }
  ]
}
```

Regla sugerida:

```text
Si config_version no cambió, el agent puede seguir usando la configuración local.
Si config_version cambió, el agent valida assets y descarga solo los archivos nuevos o modificados.
```

---

## 11. Offline, polling y reintentos

Frecuencias definidas por el documento técnico del agent:

| Estado | Frecuencia |
|---|---|
| `provisioning` | polling cada 5–10 segundos |
| `identify_screens` | polling cada 5–10 segundos |
| `ready` | heartbeat cada 30–60 segundos |
| Consulta de nueva configuración | cada 10–30 segundos |

Comportamiento si falla internet o CMS:

- Reintentos con backoff progresivo.
- Usar última configuración válida.
- Usar caché local.
- Seguir reproduciendo contenido si existe configuración válida.
- El CMS marcará al player como offline si no recibe heartbeat reciente.

---

## 12. Seguridad pendiente

Todavía no está cerrado el mecanismo de autenticación del agent.

Opciones:

- API key por player.
- Token por player.
- JWT de dispositivo.
- Firma con secreto compartido.

Para MVP se recomienda mínimo:

```text
device_id + player_token
```

Flujo sugerido:

1. Agent se registra con `device_id` y `enrollment_code`.
2. CMS genera un `player_token`.
3. Agent guarda el token localmente.
4. En siguientes requests envía:

```http
Authorization: Bearer <player_token>
```

Si no se implementa seguridad en MVP, dejar marcado como deuda técnica.

---

## 13. Vistas principales del CMS

### 13.1 Dashboard

Debe mostrar:

- Total de empresas.
- Total de sedes.
- Players online.
- Players offline.
- Displays activos.
- Últimos errores.

### 13.2 Empresas

CRUD de clientes/empresas.

### 13.3 Sedes

CRUD de sedes por empresa.

### 13.4 Agentes / Players

Vista clave del sistema.

Debe permitir:

- Ver agents registrados.
- Ver agents pendientes.
- Vincular por `enrollment_code`.
- Asignar empresa/sede.
- Asignar modelo de negocio.
- Ver estado.
- Ver último heartbeat.
- Ver pantallas detectadas.

### 13.5 Displays / Pantallas

Debe mostrar:

- Pantallas detectadas por player.
- HDMI/output.
- Resolución.
- Orientación.
- Posición.
- Orden lógico.

### 13.6 Layouts

Debe permitir configurar:

- Individual.
- Videowall.
- TV + publicidad.
- Contenido por pantalla.
- Overlay/banner.

### 13.7 Assets / Multimedia

Debe permitir subir o registrar:

- Imágenes.
- Videos.
- HTML.
- Banners.
- Overlays.
- Streams.

---

## 14. Reglas importantes para el desarrollo

1. No registrar pantallas antes de registrar el player.
2. `POST /device/register` registra el agent/player, no las pantallas.
3. Las pantallas se registran después con `POST /device/capabilities`.
4. El `device_id` es la clave única técnica del player.
5. El `enrollment_code` se usa para vincular desde el CMS.
6. El player puede existir sin empresa/sede mientras esté en `provisioning`.
7. El CMS debe poder mostrar agentes pendientes de vinculación.
8. El player debe pasar a `identify_screens` después de vincularse.
9. El player pasa a `ready` solo cuando tiene layout/contenido válido.
10. Si no hay internet, el agent usa caché local.
11. El CMS debe calcular online/offline usando `last_heartbeat_at`.
12. No implementar híbridos complejos en el primer MVP.

---

## 15. Diagrama de secuencia Mermaid

```mermaid
sequenceDiagram
    participant Agent as Agent/Player de Jamir
    participant API as Backend API de Martin
    participant DB as Base de Datos
    participant CMS as Panel CMS
    participant Display as Displays HDMI

    Agent->>Agent: Genera o recupera device_id
    Agent->>Agent: Genera o recupera enrollment_code

    Agent->>API: POST /device/register
    API->>DB: Crear/actualizar player por device_id
    DB-->>API: Player guardado en provisioning
    API-->>Agent: { state: "provisioning" }

    Agent->>Display: Muestra enrollment_code

    CMS->>API: POST /admin/agents/enroll
    API->>DB: Asignar company_id, branch_id, business_model, mode
    API->>DB: Cambiar state = identify_screens
    API-->>CMS: Agent vinculado correctamente

    Agent->>API: GET /device/config?device_id=...
    API->>DB: Consultar player
    DB-->>API: state = identify_screens
    API-->>Agent: { state: "identify_screens", business_model: "menu_digital" }

    Agent->>Display: Muestra HDMI-1, HDMI-2...
    Agent->>Agent: Detecta pantallas, resolución y posición

    Agent->>API: POST /device/capabilities
    API->>DB: Guardar screens relacionadas al player
    API-->>Agent: { status: "ok" }

    CMS->>API: Configurar layout y contenido
    API->>DB: Guardar layout, assets y modo
    API->>DB: Cambiar state = ready

    Agent->>API: GET /device/config?device_id=...
    API->>DB: Obtener configuración final
    API-->>Agent: { state: "ready", business_model, mode, layout }

    Agent->>Agent: Descarga assets
    Agent->>Agent: Guarda caché local
    Agent->>Display: Reproduce contenido

    loop Cada 30-60 segundos
        Agent->>API: POST /device/status
        API->>DB: Actualizar last_heartbeat_at
        API-->>Agent: { status: "ok" }
    end

    alt Sin internet o CMS caído
        Agent->>Agent: Usa última configuración válida
        Agent->>Agent: Usa caché local
        Agent->>Display: Sigue reproduciendo
    end
```

---

## 16. Diagrama ERD Mermaid sugerido

```mermaid
erDiagram
    COMPANIES ||--o{ BRANCHES : has
    COMPANIES ||--o{ ASSETS : owns
    COMPANIES ||--o{ PLAYLISTS : owns
    BRANCHES ||--o{ PLAYERS : has
    PLAYERS ||--o{ SCREENS : controls
    PLAYERS ||--o{ LAYOUTS : has
    PLAYERS ||--o{ PLAYER_STATUS_LOGS : reports
    LAYOUTS ||--o{ LAYOUT_SCREENS : contains
    SCREENS ||--o{ LAYOUT_SCREENS : assigned
    PLAYLISTS ||--o{ PLAYLIST_ITEMS : contains
    ASSETS ||--o{ PLAYLIST_ITEMS : used_in
    ASSETS ||--o{ LAYOUT_SCREENS : assigned

    COMPANIES {
        int id
        string name
        string ruc
        string status
        datetime created_at
        datetime updated_at
    }

    BRANCHES {
        int id
        int company_id
        string name
        string address
        string status
        datetime created_at
        datetime updated_at
    }

    PLAYERS {
        int id
        int company_id
        int branch_id
        string name
        string device_id
        string enrollment_code
        string state
        string business_model
        string mode
        string agent_version
        string os
        string hostname
        string local_ip
        datetime last_heartbeat_at
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    SCREENS {
        int id
        int player_id
        string output_name
        int resolution_width
        int resolution_height
        string orientation
        int x
        int y
        int logical_order
        boolean is_primary
        datetime created_at
        datetime updated_at
    }

    ASSETS {
        int id
        int company_id
        string name
        string type
        string url
        string storage_path
        string checksum
        int file_size
        int duration_seconds
        int version
        string status
        datetime created_at
        datetime updated_at
    }

    PLAYLISTS {
        int id
        int company_id
        string name
        string status
        datetime created_at
        datetime updated_at
    }

    PLAYLIST_ITEMS {
        int id
        int playlist_id
        int asset_id
        int sort_order
        int duration_seconds
        datetime start_date
        datetime end_date
        string days_of_week
    }

    LAYOUTS {
        int id
        int player_id
        string name
        string business_model
        string mode
        int config_version
        string status
        datetime created_at
        datetime updated_at
    }

    LAYOUT_SCREENS {
        int id
        int layout_id
        int screen_id
        string zone_name
        int asset_id
        int playlist_id
        int x
        int y
        int width
        int height
        int sort_order
    }

    PLAYER_STATUS_LOGS {
        int id
        int player_id
        string state
        string mode
        string level
        string message
        json metadata
        datetime created_at
    }
```

---

## 17. Estructura backend sugerida

Si el backend se desarrolla con Node.js + TypeScript + Express, se recomienda:

```text
src/
├── config/
├── database/
│   ├── migrations/
│   └── seeders/
├── modules/
│   ├── auth/
│   ├── companies/
│   ├── branches/
│   ├── players/
│   ├── screens/
│   ├── layouts/
│   ├── assets/
│   ├── playlists/
│   └── device-api/
├── shared/
│   ├── middlewares/
│   ├── errors/
│   ├── validators/
│   └── utils/
├── routes/
├── app.ts
└── server.ts
```

Módulo especial:

```text
device-api/
```

Este módulo debería contener los endpoints que consume el agent:

```text
POST /device/register
GET  /device/config
POST /device/capabilities
POST /device/status
```

---

## 18. Pendientes por confirmar con Jamir

Todavía falta cerrar:

1. Formato final del JSON `ready`.
2. Estructura exacta de assets.
3. Manejo de `config_version`.
4. Checksums.
5. Seguridad/autenticación del agent.
6. Formatos multimedia soportados.
7. Sistema operativo final del player.
8. Motor de reproducción final.
9. Manejo de errores específicos.
10. Expiración o regeneración del `enrollment_code`.
11. Reglas para capturadora HDMI.
12. Cómo reportar errores del agent al CMS.

---

## 19. Prioridad recomendada para Codex

Para iniciar el avance, Codex debe priorizar:

1. Crear modelo de datos base.
2. Crear migraciones.
3. Implementar CRUD de empresas.
4. Implementar CRUD de sedes.
5. Implementar tabla y endpoints de players/agents.
6. Implementar `POST /device/register`.
7. Implementar vista de agentes pendientes.
8. Implementar vinculación por `enrollment_code`.
9. Implementar `GET /device/config`.
10. Implementar `POST /device/capabilities`.
11. Guardar pantallas detectadas.
12. Implementar `POST /device/status`.
13. Implementar cálculo online/offline por heartbeat.
14. Implementar layouts básicos.
15. Implementar assets básicos.
16. Devolver configuración `ready` mínima.

---

## 20. Decisión actual del MVP

Para el MVP, el sistema debe ser sencillo pero escalable.

No construir todavía una arquitectura demasiado compleja.

Priorizar:

```text
CMS estable
Registro de agents
Vinculación a empresa/sede
Detección y guardado de displays
Layouts básicos
Contenido por pantalla
Operación con caché local
Heartbeat
```

Dejar para segunda etapa:

```text
Híbridos avanzados
Editor visual complejo
TV live + videowall
Plantillas premium
Analíticas avanzadas
Automatización comercial
```
