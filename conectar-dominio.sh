#!/usr/bin/env bash
# Conecta surtitiendasgalvan.shop (con HTTPS) a traves del nginx de JuhniosRold,
# que es quien tiene los puertos 80 y 443. Se puede ejecutar varias veces.
set -euo pipefail
cd "$(dirname "$0")"

DOMINIO=surtitiendasgalvan.shop
NG=juhniosrold-prod-nginx-1
COMPOSE="docker compose -f docker-compose.prod.yml"

# 1. El dominio ya debe apuntar a este servidor
IP=$(hostname -I | awk '{print $1}')
for h in "$DOMINIO" "www.$DOMINIO"; do
  VE=$(getent ahostsv4 "$h" | awk '{print $1}' | sort -u | tr '\n' ' ' || true)
  if [ "$VE" != "$IP " ]; then
    echo "Todavia no: $h apunta a '${VE:-nada}' y debe apuntar a $IP."
    echo "Espera un rato y vuelve a ejecutar este comando. No se cambio nada."
    exit 1
  fi
done

# 2. Donde esta la configuracion de JuhniosRold y sus certificados
montaje() { docker inspect -f "{{range .Mounts}}{{if eq .Destination \"$1\"}}{{.$2}}{{end}}{{end}}" "$NG"; }
CONF=$(montaje /etc/nginx/conf.d/default.conf Source)
CERTS=$(montaje /etc/letsencrypt Name)
RETO=$(montaje /var/www/certbot Name)
if [ ! -f "$CONF" ] || [ -z "$CERTS" ] || [ -z "$RETO" ]; then
  echo "No encontre la configuracion HTTPS de JuhniosRold. No se cambio nada."
  exit 1
fi

# 3. El nginx de JuhniosRold debe alcanzar la tienda
DESTINO=""
for h in $(docker network inspect bridge -f '{{(index .IPAM.Config 0).Gateway}}') "$IP"; do
  if docker exec "$NG" wget -q -T 5 -O /dev/null "http://$h:8090/"; then DESTINO="$h:8090"; break; fi
done
if [ -z "$DESTINO" ]; then
  echo "El nginx de JuhniosRold no logra llegar a la tienda (puerto 8090). No se cambio nada."
  exit 1
fi

# 4. Cambios en nginx, con copia y vuelta atras si algo falla
COPIA=/root/nginx-juhnios-antes-de-surtitiendas.conf
cp "$CONF" "$COPIA"
volver() {
  echo "Algo fallo: dejo la configuracion de JuhniosRold como estaba."
  cat "$COPIA" > "$CONF"
  docker exec "$NG" nginx -s reload || true
}
trap volver ERR

recargar() { docker exec "$NG" nginx -t && docker exec "$NG" nginx -s reload; }

if ! grep -q "SURTITIENDAS-HTTP" "$CONF"; then
  cat >> "$CONF" <<NGINX

# SURTITIENDAS-HTTP
server {
    listen 80;
    server_name $DOMINIO www.$DOMINIO;
    location /.well-known/acme-challenge/ { root /var/www/certbot; }
    location / { return 301 https://\$host\$request_uri; }
}
NGINX
  recargar
  sleep 2
fi

# 5. Certificado HTTPS
if ! docker run --rm -v "$CERTS":/etc/letsencrypt certbot/certbot certificates 2>/dev/null | grep -q "Certificate Name: $DOMINIO"; then
  docker run --rm -v "$CERTS":/etc/letsencrypt -v "$RETO":/var/www/certbot certbot/certbot \
    certonly --webroot -w /var/www/certbot -d "$DOMINIO" -d "www.$DOMINIO" \
    --non-interactive --agree-tos --register-unsafely-without-email
fi

if ! grep -q "SURTITIENDAS-HTTPS" "$CONF"; then
  cat >> "$CONF" <<NGINX

# SURTITIENDAS-HTTPS
server {
    listen 443 ssl http2;
    server_name $DOMINIO www.$DOMINIO;
    ssl_certificate /etc/letsencrypt/live/$DOMINIO/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$DOMINIO/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    client_max_body_size 20M;

    location / {
        proxy_pass http://$DESTINO;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
    }
}
NGINX
  recargar
fi
trap - ERR

# 6. Avisarle a la tienda cual es su dominio
poner() { if grep -q "^$1=" .env.prod; then sed -i "s|^$1=.*|$1=$2|" .env.prod; else echo "$1=$2" >> .env.prod; fi; }
poner DJANGO_ALLOWED_HOSTS "$DOMINIO,www.$DOMINIO,localhost"
poner DJANGO_CSRF_TRUSTED_ORIGINS "https://$DOMINIO,https://www.$DOMINIO"
poner CORS_ALLOWED_ORIGINS "https://$DOMINIO,https://www.$DOMINIO"
poner FRONTEND_URL "https://$DOMINIO"
poner DJANGO_SECURE_SSL True
$COMPOSE up -d --build

# 7. Comprobar las dos paginas
sleep 15
for u in "https://$DOMINIO/" "https://$DOMINIO/api/v1/catalog/products/" "https://juhniosrold.cloud/"; do
  echo "$(curl -s -o /dev/null -w '%{http_code}' "$u" || true)  $u"
done
echo "Los tres deben decir 200."
