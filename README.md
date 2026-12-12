# Nexus DealRoom

A B2B sales pipeline: deals, quotations, manager approval, PDF proposals and electronic signature in one flow.

**Stack:** MongoDB (Mongoose), Express, React (Vite, Tailwind), Node.js, PDFKit, JWT auth in an httpOnly cookie.

## The workflow

1. A sales rep creates a **deal** (it starts at *Lead*).
2. The rep builds a **quotation** from the product catalogue. Prices and tax come from the catalogue; totals are computed on the server only.
3. The rep submits it. A **sales manager** approves or rejects it (a rejection needs a comment). A manager cannot approve a quotation they created.
4. The rep clicks **Send to client**: a PDF proposal and a private signing link are created. The deal moves to *Proposal*.
5. The client opens the link (no login), reviews the proposal and signs by drawing. The signed PDF and an audit record (name, time, IP, browser, SHA-256 fingerprints) are stored.
6. The deal becomes **Won** and is locked.

## Roles

| Role | Can do |
|---|---|
| Sales representative | Create and manage own deals and quotations, submit for approval, send approved proposals, see the signing record |
| Sales manager | Everything a rep can on every deal, plus assign deals, approve or reject quotations, manage the product catalogue |
| Client (signer) | Open the private link, read the proposal, sign it once |

Public sign-up always creates a **sales representative**. Managers are created with `npm run seed:manager`.

## Project structure

```
nexus-dealroom/
├─ server/                 Express API
│  ├─ src/
│  │  ├─ config/           env validation, database connection
│  │  ├─ constants/        roles, stages, statuses
│  │  ├─ models/           User, Deal, Product, Quotation, Approval, Proposal, Signature, Counter
│  │  ├─ validators/       Zod schemas for every request
│  │  ├─ middleware/       auth, validation, rate limits, error handler
│  │  ├─ controllers/      thin: read the request, call a service, send the response
│  │  ├─ services/         business rules (quote calculator, approvals, PDF, signing, storage)
│  │  ├─ routes/           URL to controller wiring
│  │  ├─ utils/            money maths, tokens, PNG checks, access rules
│  │  └─ scripts/          seedManager.js
│  └─ tests/               Jest + Supertest + in-memory MongoDB
└─ client/                 React app
   └─ src/
      ├─ components/ui/    Button, Input, Select, Modal, Skeleton, states, toasts
      ├─ layouts/          AppShell, AuthLayout, PublicLayout
      ├─ features/         deals, quotes, products, proposals, signing, auth
      ├─ pages/  routes/  hooks/  services/  context/  utils/  validations/  styles/
```

## Run it locally

You need Node 20+ and a MongoDB database (a free MongoDB Atlas cluster is the easiest).

```bash
# 1. API
cd server
cp .env.example .env        # then set MONGO_URI and a real JWT_SECRET
npm install
npm test                    # runs against a temporary in-memory database
npm run seed:manager        # creates a manager from the SEED_MANAGER_* lines in .env
npm run dev                 # http://localhost:5000

# 2. Website (second terminal)
cd client
cp .env.example .env
npm install
npm test
npm run dev                 # http://localhost:5173
```

Generate a secret with: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

## Configuration (`server/.env`)

| Variable | Meaning |
|---|---|
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Random string, at least 32 characters. Production refuses placeholder values |
| `CLIENT_URL` | The website's address. Used for CORS and for the signing links |
| `TRUST_PROXY` | Number of reverse proxies in front of the API. `0` locally, `1` behind one proxy. Needed to record the signer's real IP |
| `STORAGE_DIR` | Where PDFs and signature images are written. Must persist and be backed up |
| `CURRENCY`, `COMPANY_*` | Printed on the proposal PDF |

Client (`client/.env`): `VITE_API_URL` (empty in development) and `VITE_CURRENCY` (keep equal to the server's `CURRENCY`).

## Security notes

- Passwords hashed with bcrypt. Login errors are identical for unknown email and wrong password.
- The session is a JWT in an **httpOnly, SameSite=Lax** cookie (`Secure` in production), never readable by scripts. Every request re-checks that the user still exists and is active.
- Roles are enforced on the server for every route. Reps reaching another rep's deal, quotation or proposal get *404*, so existence is not revealed.
- All input is validated with Zod; unknown fields are rejected. Sort fields are allow-listed; search text is escaped.
- Money is stored as integers and totals are recomputed on the server. The client can never set a price or total.
- Signing links carry 32 random bytes; only a SHA-256 hash is stored. A link works once, expires, can be revoked, and shows the client a trimmed view with no internal data.
- A proposal can be signed exactly once, enforced by an atomic status change and a unique database index.
- Rate limits on login, public pages and signing. Helmet headers. CORS limited to `CLIENT_URL`.
- Files live outside any public folder and are served only through authorised routes. Stored files are never overwritten.

## Deployment

The simplest safe layout is **one domain**: a reverse proxy serves the built website and forwards `/api` to the API. This keeps the login cookie same-site.

1. **Database:** MongoDB Atlas. Replace the `0.0.0.0/0` development rule in *Network Access* with your server's IP address only.
2. **API** (on a server with Node 20+):
   ```bash
   cd server && npm ci --omit=dev
   ```
   Set these in the server's environment: `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET` (a new random value), `CLIENT_URL=https://your-domain`, `TRUST_PROXY=1`, `STORAGE_DIR=/var/lib/nexus-dealroom/storage` (a persistent folder), plus `CURRENCY` and `COMPANY_*`. Run it under a process manager, for example `pm2 start src/server.js --name nexus-api`. Then run `npm run seed:manager` once.
3. **Website:** `cd client && npm ci && npm run build`, and publish `client/dist`.
4. **Proxy (nginx example):**
   ```nginx
   server {
     server_name your-domain;            # add your HTTPS (TLS) settings here
     location /api/ {
       proxy_pass http://127.0.0.1:5000;
       proxy_set_header Host $host;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
       client_max_body_size 1m;          # signatures are up to ~400 KB
     }
     location / {
       root /var/www/nexus/client/dist;
       try_files $uri /index.html;       # lets /sign/<token> and refreshes work
     }
   }
   ```
5. **HTTPS is required.** The cookie is `Secure` in production and will not be sent over plain HTTP.
6. **Backups:** enable Atlas backups and back up `STORAGE_DIR`. A signed PDF that exists only on one disk is a risk.
7. If the website and API must live on *different* domains, the cookie settings need changing (`SameSite=None; Secure`), which this project does not do by default.

## Tests

`cd server && npm test` (API, permissions, money maths, approvals, PDF, signing, audit) and `cd client && npm test` (formatting, validation, signing form rules, status badges, audit card).

## Known limitations

- The signer is identified by a typed name, a consent tick and a drawn signature. There is no email or SMS verification. Check with your legal adviser whether that is enough for your clients.
- A blank signature is blocked in the browser (a minimum amount of pen travel). The server checks that the image is a genuine PNG but cannot tell if it is empty.
- No email sending: the rep copies the link and sends it. No password reset or email verification.
- There is no screen to promote or deactivate users; use the seed script or the database.
- Marking a deal *Lost* does not revoke its signing link; it only blocks signing.
- The PDF uses built-in fonts, so amounts show the currency code (PKR 1,000.00), not a symbol.
- Tests cover the API and key client logic. There are no browser end-to-end tests, and layouts must be checked by hand (see below).

## Manual layout check

At widths 320, 375, 768, 1024 and 1440 px, in both Light and Dark, open: Login, Register, Dashboard, Deals, New deal, Deal detail, Pipeline, Quotation builder, Quotation detail, Approvals (manager), Products (manager) and the public signing page. Nothing should overflow, overlap or be cut off, navigation must be reachable, and the signature pad must work with touch. Quick overflow test: paste `document.documentElement.scrollWidth > innerWidth ? 'OVERFLOW' : 'ok'` in the browser Console.