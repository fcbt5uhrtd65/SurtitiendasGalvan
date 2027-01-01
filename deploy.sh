#!/usr/bin/env bash
# Despliegue en el servidor: bash deploy.sh
# Trae lo ultimo de GitHub, crea .env.prod la primera vez, construye y arranca.
set -euo pipefail
cd "$(dirname "$0")"

COMPOSE="docker compose -f docker-compose.prod.yml"

git pull --ff-only

if [ ! -f .env.prod ]; then
  if docker volume ls -q | grep -qx surtitiendas-prod_postgres_data; then
    echo "ALTO: ya existe una base de datos pero falta .env.prod. Recupera ese archivo antes de seguir."
    exit 1
  fi
  IP=$(hostname -I | awk '{print $1}')
  (umask 077; cat > .env.prod <<ENV
DJANGO_SETTINGS_MODULE=config.settings.production
DJANGO_SECRET_KEY=$(openssl rand -hex 32)
DJANGO_DEBUG=False
DJANGO_SECURE_SSL=False
DJANGO_ALLOWED_HOSTS=$IP,localhost
DJANGO_CSRF_TRUSTED_ORIGINS=http://$IP:8090
CORS_ALLOWED_ORIGINS=http://$IP:8090
POSTGRES_DB=surtiweb
POSTGRES_USER=surtiweb
POSTGRES_PASSWORD=$(openssl rand -hex 24)
FRONTEND_URL=http://$IP:8090
ENV
  )
  echo "Se creo .env.prod (no lo borres: guarda las claves de la base de datos)"
fi

$COMPOSE up -d --build

echo "Esperando a que arranque..."
for i in $(seq 1 60); do
  if curl -fs -o /dev/null http://localhost:8090/api/v1/catalog/products/; then break; fi
  if [ "$i" = 60 ]; then
    echo "No respondio. Ultimos mensajes:"
    $COMPOSE logs --tail 40 backend nginx
    exit 1
  fi
  sleep 3
done

HAY_ADMIN=$($COMPOSE exec -T backend python manage.py shell -c \
  "from django.contrib.auth import get_user_model as g; print(g().objects.filter(role__name='ADMIN').exists())" | tail -n 1)
if [ "$HAY_ADMIN" = "False" ]; then
  echo "Crea tu usuario administrador:"
  $COMPOSE exec backend python manage.py createsuperuser
fi

echo "Listo. Tienda arriba en el puerto 8090."
