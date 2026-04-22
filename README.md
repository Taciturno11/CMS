# Panel local de digital signage con React

Ahora el frontend usa:

- `React`
- `Vite`
- `Tailwind CSS`
- `Node.js` minimo en `server.js` para API local y entrega del build

El proyecto mantiene dos modos:

- `panel`: administracion desde la PC
- `player`: reproduccion fullscreen para la TV

## Estructura

```text
CMS/
|-- index.html
|-- package.json
|-- vite.config.mjs
|-- server.js
|-- start_signage_server.ps1
|-- README.md
|-- src/
|   |-- App.jsx
|   |-- main.jsx
|   |-- index.css
|   |-- components/
|   |   `-- PlayerView.jsx
|   `-- lib/
|       |-- configApi.js
|       `-- defaultState.js
|-- public/
|   `-- assets/
|       |-- promo-hero.svg
|       `-- media/
|           `-- README.txt
|-- topologias_digital_signage_proyecto.txt
`-- runtime_data/
    `-- signage-config.json
```

## Que incluye ahora el panel web

- formulario de configuracion general
- control de segundos por escena
- activar o desactivar escenas
- edicion de hero principal
- carga de imagen local desde la PC
- edicion completa del menu
- agregar y eliminar items del menu
- configuracion de escena de video
- exportar configuracion a JSON
- importar configuracion desde JSON
- restablecer demo
- vista previa en vivo del player
- sincronizacion basica entre panel y player a traves del servidor local

## Modos de uso

### Panel de administracion

Abre la raiz normal:

```text
http://TU-IP:8080/
```

### Player para la TV

Abre esta URL:

```text
http://TU-IP:8080/?mode=player
```

Ese modo oculta el panel y muestra solo la pantalla signage fullscreen.

## Como ejecutar en Windows para uso real en la red local

```powershell
.\start_signage_server.ps1
```

Ese script:

1. compila el frontend con `vite build`
2. sirve `dist/` con Node.js en `0.0.0.0:8080`
3. mantiene la API local de configuracion

## Desarrollo del frontend

Para trabajar en React con recarga en caliente:

Terminal 1:

```powershell
npm run server
```

Terminal 2:

```powershell
npm run dev
```

Vite quedara disponible normalmente en:

```text
http://localhost:5173
```

La ruta `/api` se redirige al servidor Node local.

## Flujo recomendado de prueba

1. Abre el panel en tu PC.
2. Edita textos, imagen, menu y video.
3. Verifica la vista previa en vivo.
4. En la TV abre `http://TU-IP:8080/?mode=player`.
5. Comprueba rotacion, reloj, imagen y video.

## Importante sobre guardado y sincronizacion

El panel guarda la configuracion compartida en:

```text
runtime_data/signage-config.json
```

Eso permite que:

- edites desde la PC
- la TV lea el mismo contenido desde `?mode=player`
- el player haga refresco periodico de configuracion

## Video

Para un uso simple, deja el video en:

```text
assets/media/promo-loop.mp4
```

Tambien puedes escribir otra ruta o URL accesible desde la red.

## Limitaciones actuales

- no hay login
- no hay multiusuario
- no hay base de datos real
- no hay subida de video al servidor
- no hay scheduler por fechas ni playlists avanzadas

## Siguiente evolucion natural

Si este panel te sirve, el siguiente paso serio seria:

```text
Panel web -> API/backend -> player web o Android Box -> TV
```

Con eso ya puedes tener:

- contenido compartido entre dispositivos
- panel administrativo real
- playlists por pantalla
- programacion por horarios
- monitoreo de players
