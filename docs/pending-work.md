# Pendientes y roadmap del proyecto

Fecha de referencia: 2026-05-14

## Resumen

El proyecto ya tiene base SPA modular, vistas admin/cliente, mock data y backend local simple. Falta convertir demo en sistema real multi-tenant con persistencia, permisos, publicacion por sede/pantalla y monitoreo de players.

## Prioridad alta

### 1. Definir modelo de datos real

Crear entidades principales:

- Usuario
- Rol
- Cliente
- Sede
- Pantalla
- Player
- Contenido
- Campana
- Programacion
- Incidencia
- Publicacion
- Layout de pantallas por sede

Relaciones clave:

- Cliente tiene muchas sedes.
- Sede tiene muchas pantallas.
- Pantalla puede tener un player asociado.
- Sede tiene layout visual editable.
- Contenido puede asignarse a cliente, sede o pantalla.
- Programacion publica contenido por fecha/hora.

### 2. Backend real

El backend actual solo sirve config/media. Falta API de dominio:

- Auth/login/logout
- CRUD clientes
- CRUD sedes
- CRUD pantallas
- CRUD players
- CRUD contenido
- CRUD programaciones
- CRUD incidencias
- Guardado de layout visual
- Publicacion por sede/pantalla

### 3. Base de datos

Elegir DB.

Recomendacion inicial:

- PostgreSQL para produccion.
- SQLite solo si sera demo/local.

Tablas minimas:

- `users`
- `clients`
- `locations`
- `screens`
- `players`
- `media_assets`
- `campaigns`
- `schedules`
- `incidents`
- `screen_layouts`
- `publications`

### 4. Auth y permisos

Reemplazar `localStorage` demo por auth real.

Roles:

- `unitek_admin`
- `unitek_support`
- `client_admin`
- `client_viewer`

Reglas:

- Admin Unitek ve todo.
- Cliente ve solo sus sedes, pantallas, contenido y programaciones.
- Soporte puede ver/editar incidencias y players.
- Viewer solo lectura.

### 5. Persistir portal cliente

Actualmente la pizarra y contenido por sede son demo/local state.

Falta persistir:

- Posicion de pantalla
- Tamano de pantalla
- Nombre de pantalla
- Estado de pantalla
- Contenido asignado a sede
- Contenido asignado a pantalla

### 6. Upload real de contenido por cliente/sede

El upload actual es general.

Falta:

- Asociar archivo a cliente.
- Asociar archivo a sede.
- Asociar archivo a pantalla.
- Validar tipo/tamano.
- Generar URLs persistentes.
- Borrar archivo de storage y DB.
- Miniaturas para videos.

## Prioridad media

### 7. Publicacion real

Botones actuales de publicar son demo/parciales.

Falta flujo:

1. Cliente/admin sube contenido.
2. Asigna a sede o pantalla.
3. Crea campana.
4. Programa fechas/horas.
5. Publica.
6. Player consulta contenido asignado.
7. Player reporta estado.

### 8. Player por pantalla

El player debe saber:

- `playerId`
- cliente
- sede
- pantalla
- orientacion
- contenido asignado
- programacion activa

Falta endpoint tipo:

- `GET /api/players/:playerId/config`
- `POST /api/players/:playerId/heartbeat`
- `POST /api/players/:playerId/logs`

### 9. Monitoreo

Falta monitoreo real:

- Heartbeat de player
- Ultima conexion
- Version del player
- Contenido actual
- Errores de descarga/reproduccion
- Screenshot opcional

### 10. Incidencias reales

Falta:

- Crear incidencia desde offline/error.
- Asignar responsable.
- Estado: abierta, en proceso, resuelta.
- Historial.
- Comentarios.

### 11. Programacion avanzada

Falta:

- Calendario por sede.
- Calendario por pantalla.
- Rango de fechas.
- Horarios por dia.
- Prioridad de campana.
- Reglas de fallback.

### 12. Multi-tenant limpio

Todo query debe filtrar por cliente cuando rol es cliente.

Necesario:

- Middleware auth.
- Middleware tenant.
- Politicas de acceso.

## Prioridad baja / mejora UX

### 13. Refinar mobile

Falta revisar:

- Sidebar mobile.
- Pizarra en tablets.
- Formularios de carga.
- Tablas grandes.

### 14. Mejorar editor de pizarra

Mejoras posibles:

- Snap grid.
- Rotar pantalla.
- Duplicar pantalla.
- Zoom.
- Pan.
- Medidas en pixeles/metraje.
- Agrupar pantallas.
- Deshacer/rehacer.

### 15. Vista real tipo Smart TV

La pizarra cliente ya simula pantallas. Puede mejorar:

- Marcos mas realistas.
- Relacion 16:9 / 9:16.
- Preview de contenido con crop/fit.
- Estados visuales mas claros.

### 16. Recharts y performance

Graficos estan lazy-loaded parcialmente. Futuro:

- Code splitting por pagina.
- Evitar cargar Recharts fuera dashboard/reportes.
- Memoizar datasets grandes.

## Deuda tecnica

### 17. Alinear componentes viejos y nuevos

Hay rastros de arquitectura anterior y nueva.

Revisar:

- `src/components/client/ClientPanel.tsx`
- `src/pages/client/*`
- `src/components/admin/*`
- `src/pages/admin/*`

Objetivo:

- Una sola fuente de verdad por vista.
- Evitar duplicidad visual/logica.

### 18. Limpiar README

`README.md` describe una version antigua con `App.jsx`.

Actualizarlo con:

- React + TS
- React Router
- roles admin/cliente
- backend actual
- scripts reales
- rutas reales

### 19. Tipado estricto

Falta mejorar typing en varios componentes.

Pendiente:

- Props typed.
- Tipos compartidos para mock data.
- Evitar `any` implicito.
- Tipos para layout de pantallas.

### 20. Tests

No hay tests.

Agregar:

- Unit tests para helpers.
- Tests de auth role.
- Tests de layout editor.
- Tests de rutas.
- Tests de API backend.

## Roadmap sugerido

### Fase 1: ordenar base actual

- Actualizar README.
- Eliminar duplicidades admin/cliente.
- Tipar props principales.
- Definir modelos TypeScript definitivos.

### Fase 2: backend + DB

- Elegir DB.
- Crear schema.
- Implementar auth real.
- Implementar CRUD clientes/sedes/pantallas.

### Fase 3: contenido real

- Upload por cliente/sede.
- Biblioteca por cliente.
- Asignacion a sede/pantalla.
- Persistencia layout.

### Fase 4: player real

- Registro de player.
- Heartbeat.
- Config por player.
- Descarga/cache de contenido.
- Estado online/offline.

### Fase 5: programacion y publicacion

- Calendario.
- Campanas.
- Publicacion.
- Versionado de contenido.
- Rollback.

### Fase 6: produccion

- Seguridad.
- Logs.
- Backups.
- Monitoreo.
- Deploy.
- Dominio/SSL.
