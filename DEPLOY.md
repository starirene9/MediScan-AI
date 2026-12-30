# Demo deployment (quick taste)

Single-container deploy: FastAPI serves the API, uploaded X-rays, and the built React app on one URL.

**Not for production.** Uses SQLite, demo login credentials, and CPU inference.

## Option 1 — Local Docker (fastest try)

```bash
docker compose up --build
```

Open http://localhost:8000

- Login: `admin` / `admin123` (or `user` / `user123`)
- Health: http://localhost:8000/api/health
- API docs: http://localhost:8000/docs

First start may take 1–2 minutes while the TorchXRayVision model loads.

## Option 2 — Railway (public demo URL)

1. Push `main` to GitHub (already done).
2. Go to [railway.app](https://railway.app) → **New Project** → **Deploy from GitHub repo** → select `MediScan-AI`.
3. Railway detects the root `Dockerfile` automatically.
4. Optional env vars (defaults work for a demo):

   | Variable | Demo default |
   |----------|----------------|
   | `VITE_ADMIN_USERNAME` | set at **build** via Dockerfile ARG |
   | `SERVE_FRONTEND` | `true` (already in Dockerfile) |
   | `DATABASE_URL` | `sqlite:////app/backend/data/mediscan.db` |

5. Deploy → copy the public URL (e.g. `https://mediscan-ai-production.up.railway.app`).
6. Login with `admin` / `admin123`.

**Note:** Free tier may sleep; cold start + model load can take 1–3 minutes.

## Option 3 — Render

1. [render.com](https://render.com) → **New** → **Web Service** → connect GitHub repo.
2. **Environment:** Docker
3. **Dockerfile path:** `./Dockerfile`
4. **Health check path:** `/api/ready`
5. Create service → use the `.onrender.com` URL.

`render.yaml` in the repo can be used for blueprint deploys.

## Build-time login credentials

Demo login is baked into the frontend at **image build** time:

```dockerfile
ARG VITE_ADMIN_USERNAME=admin
ARG VITE_ADMIN_PASSWORD=admin123
```

To change them on Railway/Render, set these as **build arguments** (not runtime env) if the platform supports it.

## Public demo protection

The Docker image sets `DEMO_MODE=true`. Local `uvicorn` development keeps it off.

| Behavior | Setting (default) |
|----------|-------------------|
| Deleting studies and editing patient details return `403` | always on in demo mode |
| Clinical Assistant chat: N requests per client per window | `DEMO_CHAT_LIMIT=10`, `DEMO_CHAT_WINDOW_SECONDS=600` |
| Analyze / save / review / notes: N requests per client per window | `DEMO_WRITE_LIMIT=20`, `DEMO_WRITE_WINDOW_SECONDS=600` |
| Restore seed studies and clear uploads | `DEMO_RESET_INTERVAL_MINUTES=60` (`0` disables) |

Rate limits are in-memory and keyed by `X-Forwarded-For`, which fits a single demo container. Set `DEMO_MODE=false` to turn all of this off.

## What persists on demo deploy

| Data | Persists? |
|------|-----------|
| SQLite DB | Only if the platform provides a persistent disk/volume |
| Uploaded X-rays | Same — use a volume or they reset on redeploy |

For a throwaway demo, ephemeral storage is usually fine.

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Blank page | Check `SERVE_FRONTEND=true` and that the image built the `static/` folder |
| 502 on first request | Wait for model load (up to ~2 min) |
| Login fails | Rebuild image with correct `VITE_ADMIN_*` build args |
| AI analyze slow | Expected on CPU; demo tier has limited RAM |

## Local dev vs Docker

| | Local dev | Docker demo |
|--|-----------|-------------|
| Frontend | `npm run dev` (:5173) | built into image |
| Backend | `uvicorn` (:8000) | same process, :8000 |
| API proxy | Vite proxy | same origin, no proxy needed |

## Phase 7 · Deployment checks and optional private access

The browser login is a demo control. Its build-time credentials are visible to visitors. By default, the API, uploaded files and activity feed are public. Use synthetic data only.

For a private single-workspace demonstration, set **PRIVATE_WORKSPACE=true** and supply **WORKSPACE_PASSWORD** at runtime through a secret store. Use a long random ASCII value, at least 16 characters. Never use a VITE variable for this password. Serve the frontend and API from the same HTTPS origin behind a trusted proxy that sets the correct forwarded scheme and host. Use the browser's HTTP Basic prompt with username **reviewer**, then the existing demo login. With private mode enabled and a missing or short password, readiness and workspace requests fail closed. Private access is independent of DEMO_MODE and its periodic reset.

- GET /api/health reports process status and model warmup.
- GET /api/ready verifies database schema access, temporary upload writes, the built index when served and basic private configuration. Both probes remain public. A cold model can still return ready.
- Verify that anonymous requests to /api/studies, /api/quality and /uploads/ fail with 401 in private mode. Test an authenticated sample analysis separately before routing traffic.
- Use a trusted ingress with request limits and sanitized forwarding headers. Shared Basic access provides neither individual user authorization nor a clinical audit log.
- Before rollout, back up the database and uploads together. Startup adds a nullable override reason to existing SQLite studies and creates the event table. For rollback, restore the previous image and matched backup in an isolated environment before changing traffic.
