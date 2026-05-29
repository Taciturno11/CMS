#!/bin/bash
# Rollback script for CMS Signage
# Usage: bash rollback.sh <backup-timestamp>
# Example: bash rollback.sh 20260529-152854

set -e

if [ -z "$1" ]; then
  echo "Uso: bash rollback.sh <backup-timestamp>"
  echo ""
  echo "Backups disponibles:"
  ls -1 /opt/backups/ | grep cms-signage
  exit 1
fi

BACKUP_DIR="/opt/backups/cms-signage-$1"
CMS_DIR="/opt/cms-signage"

if [ ! -d "$BACKUP_DIR" ]; then
  echo "ERROR: No existe el backup $BACKUP_DIR"
  exit 1
fi

echo "=== Restaurando backup $1 ==="
echo ""

# Stop service
echo "1. Deteniendo servicio..."
systemctl stop cms-signage

# Restore files
echo "2. Restaurando archivos..."
cp -r "$BACKUP_DIR/dist" "$CMS_DIR/"
cp -r "$BACKUP_DIR/server-dist" "$CMS_DIR/server/dist"
cp -r "$BACKUP_DIR/src" "$CMS_DIR/"
cp -r "$BACKUP_DIR/server-src" "$CMS_DIR/server/src"
cp "$BACKUP_DIR/package.json" "$CMS_DIR/"
cp "$BACKUP_DIR/vite.config.mjs" "$CMS_DIR/"
cp "$BACKUP_DIR/tsconfig.json" "$CMS_DIR/"
cp "$BACKUP_DIR/server-tsconfig.json" "$CMS_DIR/server/tsconfig.json"

# Fix permissions
chown -R root:root "$CMS_DIR/dist" "$CMS_DIR/server/dist" "$CMS_DIR/src" "$CMS_DIR/server/src"

# Start service
echo "3. Iniciando servicio..."
systemctl start cms-signage
sleep 2

# Verify
if systemctl is-active --quiet cms-signage; then
  echo ""
  echo "=== Rollback completado. Servicio activo. ==="
  curl -s http://localhost:8080/api/health
  echo ""
else
  echo "ERROR: El servicio no inicio correctamente."
  systemctl status cms-signage --no-pager -l
  exit 1
fi
