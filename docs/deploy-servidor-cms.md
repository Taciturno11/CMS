# Deploy seguro al servidor CMS

Este documento define el proceso recomendado para subir cambios desde el entorno local al servidor `72.60.138.218` sin volver a sobrescribir secretos ni archivos productivos especiales.

## 1. Principios

- Desplegar al servidor solo cuando el usuario lo pida explicitamente.
- Validar localmente antes de subir.
- Crear siempre un checkpoint remoto antes de tocar `/opt/cms-signage`.
- No subir `.env`, `server/.env`, `uploads`, `runtime_data`, `node_modules` ni `.git`.
- No sobrescribir `server.js` del servidor: el servidor usa una version productiva especial compatible con `/opt/cms-signage/index.js`.
- No imprimir secretos en consola.
- Validar health checks despues del reinicio.

## 2. Diferencia entre local y servidor

El entorno local y el servidor usan configuraciones distintas.

Local:
- Usa el `server/.env` local.
- Normalmente conecta a PostgreSQL local.
- Puede tener credenciales de prueba/desarrollo.

Servidor:
- Usa `/opt/cms-signage/.env` y `/opt/cms-signage/server/.env`.
- Conecta a la base PostgreSQL del servidor.
- Tiene secretos productivos propios.

Nunca se debe asumir que ambos `.env` son iguales.

## 3. Checkpoint remoto obligatorio

Antes de desplegar, crear un checkpoint del estado actual del servidor:

```bash
ssh root@72.60.138.218 'set -e; ts=$(date -u +%Y%m%d-%H%M%S); mkdir -p /opt/cms-signage-checkpoints; tar -czf /opt/cms-signage-checkpoints/cms-signage-$ts.tar.gz -C /opt --exclude="cms-signage/.env" --exclude="cms-signage/server/.env" --exclude="cms-signage/node_modules" --exclude="cms-signage/.git" --exclude="cms-signage/uploads" --exclude="cms-signage/runtime_data" --exclude="cms-signage/*.zip" --exclude="cms-signage/dist.backup-*" cms-signage; echo /opt/cms-signage-checkpoints/cms-signage-$ts.tar.gz'
```

Guardar la ruta que imprime el comando. Ejemplo:

```text
/opt/cms-signage-checkpoints/cms-signage-20260611-201006.tar.gz
```

## 4. Validacion local antes de deploy

Ejecutar:

```bash
npm run typecheck
npm run build:all
```

Si falla cualquiera, no desplegar.

## 5. Crear paquete local seguro

Crear un paquete excluyendo archivos sensibles y evitando `server.js`.

Ejemplo PowerShell desde la raiz del repo:

```powershell
$archive = Join-Path $env:TEMP 'cms-signage-deploy.tgz'
if (Test-Path $archive) { Remove-Item -LiteralPath $archive -Force }
tar -czf $archive dist src server public docs package.json package-lock.json tsconfig.json vite.config.mjs index.html AGENTS.md
```

Importante:
- No incluir `.env`.
- No incluir `server/.env`.
- No incluir `server.js`.
- No incluir `uploads`.
- No incluir `runtime_data`.
- No incluir `node_modules`.
- No incluir `.git`.

## 6. Subir paquete

```powershell
scp $env:TEMP\cms-signage-deploy.tgz root@72.60.138.218:/tmp/cms-signage-deploy.tgz
```

## 7. Aplicar deploy en servidor

```bash
ssh root@72.60.138.218 'set -e; cd /opt/cms-signage; rm -rf dist; tar -xzf /tmp/cms-signage-deploy.tgz -C /opt/cms-signage; systemctl restart cms-signage.service; sleep 3; systemctl is-active cms-signage.service'
```

Si `systemctl is-active` no devuelve `active`, revisar logs:

```bash
ssh root@72.60.138.218 'journalctl -u cms-signage.service -n 80 --no-pager'
```

## 8. Validaciones post-deploy

Ejecutar:

```bash
ssh root@72.60.138.218 'curl -fsS http://127.0.0.1:8080/api/health; echo; curl -fsS http://127.0.0.1:8080/api/health/db; echo; curl -s -o /tmp/device_register_response.txt -w "%{http_code}" -X POST http://127.0.0.1:8080/device/register -H "Content-Type: application/json" -d "{}"; echo; cat /tmp/device_register_response.txt; rm -f /tmp/device_register_response.txt'
```

Resultados esperados:
- `/api/health` responde `{"status":"ok","service":"cms-signage-api"}`.
- `/api/health/db` responde conectado.
- `/device/register` con payload incompleto responde `400`, no `401`.

Validar tambien el frontend:

```bash
ssh root@72.60.138.218 'curl -fsS -I http://127.0.0.1:8080/ | sed -n "1,8p"'
```

Debe devolver `HTTP/1.1 200 OK`.

## 9. Limpieza

Eliminar el paquete temporal remoto:

```bash
ssh root@72.60.138.218 'rm -f /tmp/cms-signage-deploy.tgz'
```

Eliminar el paquete temporal local si aplica:

```powershell
if (Test-Path $env:TEMP\cms-signage-deploy.tgz) { Remove-Item -LiteralPath $env:TEMP\cms-signage-deploy.tgz -Force }
```

## 10. Rollback

Si el deploy falla y no se puede reparar rapido, restaurar desde el checkpoint.

Ejemplo:

```bash
ssh root@72.60.138.218 'set -e; systemctl stop cms-signage.service; rm -rf /opt/cms-signage; tar -xzf /opt/cms-signage-checkpoints/cms-signage-YYYYMMDD-HHMMSS.tar.gz -C /opt; systemctl start cms-signage.service; sleep 3; systemctl is-active cms-signage.service; curl -fsS http://127.0.0.1:8080/api/health'
```

Reemplazar `cms-signage-YYYYMMDD-HHMMSS.tar.gz` por el checkpoint real.

## 11. Incidente detectado el 2026-06-11

Durante un deploy manual se subio accidentalmente:

- `server.js` local, que no exportaba `startServer`.
- `server/.env` local, con credenciales de DB local.

Efectos:

- El servicio fallo con `startServer is not a function`.
- Luego fallo con autenticacion PostgreSQL porque `server/.env` apuntaba a usuario local.

Correccion aplicada:

- Restaurar `server.js` productivo desde checkpoint.
- Reparar `server/.env` del servidor sin imprimir secretos.
- Validar `health`, `health/db`, frontend y `/device/register`.

Leccion:

- El paquete de deploy no debe incluir `server.js`.
- El paquete de deploy nunca debe incluir `.env` ni `server/.env`.

## 12. Automatizacion recomendada

Script versionado disponible:

```text
scripts/deploy-server.ps1
```

Uso recomendado desde la raiz del repo:

```powershell
.\scripts\deploy-server.ps1
```

Responsabilidades del script:

- Ejecutar `npm run typecheck`.
- Ejecutar `npm run build:all`.
- Crear checkpoint remoto.
- Crear paquete local con lista blanca de archivos.
- Rechazar el paquete si contiene `.env`, `server/.env`, `server.js`, `uploads`, `runtime_data`, `node_modules` o `.git`.
- Subir por `scp`.
- Extraer en `/opt/cms-signage`.
- Reiniciar `cms-signage.service`.
- Validar `/api/health`, `/api/health/db`, `/` y `/device/register`.
- Limpiar temporales.
- Mostrar ruta del checkpoint para rollback.

Si el script falla, revisar el mensaje, consultar logs del servidor y usar el checkpoint mostrado para rollback si hace falta.
