# Bundle Builder

Build a home security system across Cameras, Plan, Sensors, and Extra Protection. The responsive React prototype renders products from a JSON catalog and keeps each variant's quantity independent. The builder and live review panel share quantity controls, and prices and savings update with each selection. Shoppers can save their configuration in the browser and try a demo checkout. An Express API serves the catalog as the assignment bonus.

**Stack** — React 19, TypeScript, Vite, plain CSS, Node.js 26, Express 5, and JSON. Docker Compose runs the local services, and nginx serves the optional production frontend preview.

| Path | Purpose |
|---|---|
| `frontend/src/` | React UI, review panel, pricing, and localStorage persistence |
| `frontend/public/` | Product images, icons, and reference artwork |
| `backend/src/` | Express API and catalog validation |
| `backend/data/bundle-config.json` | Product catalog and starting configuration |
| `frontend/test/`, `backend/test/` | Node.js test suites |

## Run with Docker

Install Docker with Compose v2 and start the Docker engine. From the repository root:

```sh
docker compose up --build
```

Open [the builder](http://127.0.0.1:5173). The initial basket is **$187.89 due today**, **$50.92 in savings**, and **$9.99/month**. The API exposes [the catalog](http://127.0.0.1:3000/api/bundle-config) and [a health endpoint](http://127.0.0.1:3000/api/health). The frontend proxies relative `/api` requests. Stop the services with `docker compose down`.

No environment file is needed for the defaults. To override Compose settings, copy `.env.example` to `.env` in the repository root. Set `FRONTEND_PORT` (default 5173), `BACKEND_PORT` (3000), or `PRODUCTION_PORT` (8080) if a port is occupied. `BUNDLE_CONFIG_PATH` defaults to `./data/bundle-config.json` relative to the backend working directory.

To preview the built frontend, run `docker compose --profile production up --build frontend-production` and open [the nginx preview](http://127.0.0.1:8080).

## Run locally

Use Node.js 26 and npm. Open two terminals at the repository root.

Terminal 1:

```sh
cd backend
npm ci
npm run dev
```

Terminal 2:

```sh
cd frontend
npm ci
npm run dev
```

Use the same builder and API URLs as above. For local port overrides, set `PORT` in the corresponding terminal before starting the process. If the backend port changes, set `API_PROXY_TARGET` in the frontend terminal to the new API origin. It defaults to `http://localhost:3000`. Local processes use shell variables. The root `.env` is used by Compose.

## Tests and builds

After installing both packages, run from the repository root:

```sh
npm --prefix frontend test
npm --prefix backend test
npm --prefix frontend run lint
npm --prefix backend run lint
npm --prefix frontend exec -- tsc --project frontend/tsconfig.json --noEmit
npm --prefix backend exec -- tsc --project backend/tsconfig.json --noEmit
npm --prefix frontend run build
npm --prefix backend run build
node scripts/check-catalog-contract.mjs
```

Lint runs ESLint and Prettier. The contract check verifies that both packages use matching catalog definitions and validators.

## Decisions and limitations

- **Pan v3 pricing.** The reference card and seeded review show conflicting prices. The catalog uses the seeded review's $23.99 unit price and $28.99 compare-at price throughout. This preserves the reference basket total. The decision remains provisional pending company clarification.
- **Financing and shipping.** The $19.19/month value is illustrative reference copy shown only for the exact priced reference basket. There is no financing service or formula. Shipping costs $0, and the crossed-out $5.99 contributes nothing to savings.
- **Guarantee and returns.** The supplied artwork and returns wording reproduce the design for the demo. The prototype provides no guarantee or returns service. Commercial wording and artwork redistribution clearance remain outstanding.
- **Plan and hub.** Cam Unlimited is optional and limited to one. Its first payment contributes to the current total, with subsequent payments shown separately. The required hub is fixed at one and both quantity controls are disabled.
- **Save and checkout.** The save action writes to localStorage. Returning to the same browser and origin restores the last explicitly saved configuration. Demo checkout confirms the action locally and creates no order or payment.
- **Responsive fidelity and verification.** Some static-design details differ to support dynamic values, accessible controls, and reflow. Browser testing covered Edge and Chrome. Other browsers, physical devices, and actual screen-reader speech remain unverified.
