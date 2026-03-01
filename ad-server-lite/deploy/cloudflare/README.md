# Cloudflare Option A (Recommended for current architecture)

Use Cloudflare at the edge and keep the existing API on a VM/container.

## Architecture
- API + Redis + SQLite run on your VM (Docker Compose)
- `cloudflared` tunnel exposes API to Cloudflare
- Cloudflare DNS + WAF + DDoS + Access protect your domain
- Admin UI deploys to Cloudflare Pages and calls API domain

## 1) Run API on VM
```bash
cd /opt/ad-server-lite
cat > .env <<'ENV'
PORT=3000
HOST=0.0.0.0
REDIS_URL=redis://redis:6379
ADMIN_TOKEN=REPLACE_WITH_LONG_RANDOM_TOKEN
UID_SALT=REPLACE_WITH_LONG_RANDOM_SALT
DB_PATH=/app/data/admin.db
CONFIG_PATH=/app/config/config.yaml
ENV

docker compose up -d --build
curl -i http://127.0.0.1:3000/health
```

## 2) Install and authenticate cloudflared
Ubuntu/Debian example:
```bash
sudo mkdir -p --mode=0755 /usr/share/keyrings
curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg | \
  sudo tee /usr/share/keyrings/cloudflare-main.gpg >/dev/null

echo 'deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared stable main' | \
  sudo tee /etc/apt/sources.list.d/cloudflared.list

sudo apt update && sudo apt install -y cloudflared
cloudflared tunnel login
```

## 3) Create tunnel and route DNS
```bash
cloudflared tunnel create ad-router-prod
cloudflared tunnel route dns ad-router-prod api.yourdomain.com
```

Copy `/Users/roeyharari/Documents/New project/ad-server-lite/deploy/cloudflare/cloudflared-config.example.yml`
to `/etc/cloudflared/config.yml` and replace:
- `<TUNNEL_UUID>`
- `api.yourdomain.com`

Then start service:
```bash
sudo cloudflared service install
sudo systemctl enable --now cloudflared
sudo systemctl status cloudflared
```

Test:
```bash
curl -i https://api.yourdomain.com/health
```

## 4) Deploy Admin UI to Cloudflare Pages
From repo root:
```bash
cd apps/admin
npm ci
npm run build
```

Pages settings:
- Framework preset: Vite
- Build command: `npm run build`
- Build output directory: `dist`
- Environment variable: `VITE_API_BASE=https://api.yourdomain.com`

## 5) Protect admin endpoints with Cloudflare Access
In Cloudflare Zero Trust:
1. Access -> Applications -> Add application (Self-hosted)
2. Domain: `api.yourdomain.com`
3. Path include: `/admin/*`
4. Policy: allow only your emails/IPs

Keep API token auth enabled too (`ADMIN_TOKEN`).

## 6) Production checks
```bash
curl -i https://api.yourdomain.com/health
curl -i "https://api.yourdomain.com/vast?placement_id=pre_roll_home&cb=1"
curl -i https://api.yourdomain.com/admin/placements -H "Authorization: Bearer <ADMIN_TOKEN>"
```
