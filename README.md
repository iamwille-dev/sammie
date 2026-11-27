# Sammie

Sammie is a Next.js starter backed by an Encore.go API. The homepage checks the Go
service at request time. The same check is available at `/api/health`.

## Local development

Run `encore run --browser=never` from `backend/` and run `npm ci && npm run dev`
from `frontend/`. Open http://localhost:3000. The frontend defaults to
`http://127.0.0.1:4000` for the API. Set `ENCORE_API_URL` if the API uses a
different address.

## Coolify

Coolify builds both images from `compose.yaml` on the deployment server, using
the `main` branch. The `web` service receives requests for `sammie.iamwille.xyz`
on container port 3000. Cloudflare provides HTTPS at the edge. The Next.js
server reaches Encore on the private Compose network.

Verify the deployed services with `curl -fsS https://sammie.iamwille.xyz/api/health`.

The internal deployment worker runs `deploy/watch-main.py` every 30 seconds via
`sammie-auto-deploy.timer`. It detects updates on GitHub and queues the Coolify
application through the worker's private API connection. Coolify clones the
source, builds the images, and starts the containers.

To restore automatic deployments on the worker, install the two systemd units
from `deploy/` in `/etc/systemd/system/` and install `deploy/watch-main.py` at
`/usr/local/lib/sammie/watch-main.py`. Set `SAMMIE_COOLIFY_APP_UUID` to the Coolify
application UUID in `/etc/sammie/coolify.env`. The worker needs the `coolify-api`
client and its private connection. Run `sudo systemctl daemon-reload` and
`sudo systemctl enable --now sammie-auto-deploy.timer`.
