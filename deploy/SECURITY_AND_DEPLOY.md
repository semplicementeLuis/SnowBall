# Production Security & Anti-DDoS Runbook

## 1. Layered Defense Architecture

```text
Internet / Botnet
   │
   ▼  (L3/L4 Volumetric + L7 WAF + Edge Rate Limiting)
Cloudflare Proxy (Proxied Orange Cloud)
   │  Only Cloudflare IPs allowed on VPS firewall (ports 80/443)
   ▼  (TLS termination, CSP/HSTS, static SPA assets)
Caddy Reverse Proxy (docker-compose: caddy)
   │  X-Forwarded-For / X-Real-IP -> internal Docker bridge network
   ▼  (TRUST_PROXY=1, Origin allowlist, per-IP WS cap, Zod, backpressure)
Fastify + WebSocket Server (docker-compose: server, non-root, read-only FS)
```

---

## 2. Cloudflare Edge Configuration (Required Before Launch)

No Node.js process alone can absorb a volumetric flood. Put the domain behind **Cloudflare** before sharing a public URL:

1. **DNS**: Enable Proxied mode (**Orange Cloud**) on `A` / `AAAA` records. Never expose port `3001` publicly.
2. **Origin VPS Firewall (`ufw` / cloud security group)**:
   - Allow `22/tcp` (SSH key-only, Fail2Ban enabled).
   - Allow `80/tcp` and `443/tcp` **strictly from Cloudflare published IPv4/IPv6 ranges**.
   - Drop all direct traffic to `3001/tcp`.
3. **SSL/TLS**: Set mode to **Full (Strict)** (`Caddy` terminates valid TLS on origin).
4. **Network / WebSockets**: Ensure **WebSockets = ON** and **Authenticated Origin Pulls** (recommended).
5. **Cloudflare Rate Limiting Rules**:
   - **Rule A — WebSocket Upgrade Guard**:
     - Expression: `(http.request.uri.path eq "/ws")`
     - Threshold: `20 requests / 1 minute` per IP → Action: **Managed Challenge** or **Block** (60s).
   - **Rule B — HTTP API Guard**:
     - Expression: `(starts_with(http.request.uri.path, "/api/"))`
     - Threshold: `60 requests / 10 seconds` per IP → Action: **Block** (60s).
6. **WAF Custom Rules**:
   - Enable **Bot Fight Mode** / **Super Bot Fight Mode**.
   - Keep **Under Attack Mode** ready during viral Crypto Twitter / TikTok spikes if suspicious floods target `/ws`.

---

## 3. Environment Hardening Checklist

Set in `.env` on the production host (never commit `.env`):

```env
NODE_ENV=production
PUBLIC_DOMAIN=snowglobe.yourdomain.com
PUBLIC_URL=https://snowglobe.yourdomain.com
ALLOWED_ORIGINS=https://snowglobe.yourdomain.com
TRUST_PROXY=1
MAX_USERS_PER_GLOBE=14
MAX_GLOBES=50
MAX_SPECTATORS=300
MAX_TOTAL_CONNECTIONS=1000
MAX_CONNECTIONS_PER_IP=6
HTTP_RATE_LIMIT_MAX=120
HTTP_RATE_LIMIT_WINDOW_MS=60000
```

- When deploying behind **both Cloudflare and Caddy** (2 proxy hops), keep `TRUST_PROXY=1` because Caddy sets `X-Real-IP` / appends 1 hop (`server:3001` only sees Caddy), OR configure Caddy `trusted_proxies` to Cloudflare IPs so `X-Forwarded-For` cannot be spoofed.
- Never mount `apps/server/data` as writable inside the container (`:ro` in `docker-compose.yml`). Updating `apps/server/data/billboards.json` on the host takes effect within **15 seconds** (cache TTL) with **zero downtime**.

---

## 4. Verification Before Going Live

1. Run full CI verification locally:
   ```bash
   pnpm --filter @snowglobe/shared build
   pnpm typecheck
   pnpm test
   pnpm build
   ```
2. Verify container security & healthcheck:
   ```bash
   docker compose config -q
   docker compose up -d --build
   curl -fsS https://your-domain/api/health
   ```
