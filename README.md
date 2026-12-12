# QuickShare+

QuickShare+ is a student portfolio project for private cloud file storage and expiring file shares. Its dashboard uses the SecureShare visual language verified from the provided SecureShare source: teal and pale green accents, clean white panels, a compact side navigation, file rows, storage details, and responsive spacing. The dashboard content placement follows the screenshot supplied in this chat. The actual cloud services need credentials before uploads, email, and AI features can run.

## What is implemented

- React, Vite, React Router, Tailwind CSS, Lucide icons, and Recharts client.
- Express API with Mongoose models, Zod input validation, JWT access sessions, bcrypt password hashing, email OTP registration and sign-in, and password reset endpoints.
- Private S3 storage. The API encrypts file bytes with AES-256-GCM before writing them and also requests S3 server-side encryption. It stores only file metadata in MongoDB.
- File listing, multi-file upload, download, inline preview response, rename, move, star, soft delete, restore, permanent delete, folder creation and rename, and expiring/password-protected share links.
- Gemini document Q&A and summarisation, scanned-PDF OCR fallback (up to 15 MB), and on-demand document insights for suggested tags/categories, action items, and key dates. PDF and text content is decrypted by the API only for a requested AI operation; OCR and analysis send the selected document to the configured Gemini service.
- A separate Flask service using scikit-learn, pandas, and NumPy for cosine similarity, TF-IDF similar-document comparison, and Isolation Forest anomaly scoring.
- Responsive dashboard with real counts from the account’s stored files; no seeded account statistics.

## Architecture

```mermaid
flowchart LR
  Web[Caddy + React frontend]
  API[Express API]
  DB[(MongoDB in Docker Compose or Atlas)]
  S3[(Private S3 bucket)]
  Gemini[Gemini API]
  SMTP[SMTP email]
  ML[Flask ML service]
  Browser[User browser] -->|HTTPS| Web
  Web -->|/api| API
  API --> DB
  API -->|AES-256-GCM ciphertext| S3
  API -->|OTP email| SMTP
  API -->|user-requested PDF/text context and embeddings| Gemini
  API -->|authenticated embeddings and similarity requests| ML
```

### Authentication: registration and sign-in

```mermaid
sequenceDiagram
  participant U as User
  participant C as React client
  participant A as Express API
  participant D as MongoDB
  participant E as Email service
  U->>C: Submit registration details
  C->>A: POST /api/auth/register
  A->>D: Store bcrypt password hash and unverified user
  A->>E: Send six-digit OTP
  U->>C: Enter OTP
  C->>A: POST /api/auth/verify-otp
  A->>D: Verify OTP hash, expiry and attempt limit
  A-->>C: Short-lived JWT after verification
```

### Encrypted upload and download

```mermaid
sequenceDiagram
  participant C as React client
  participant A as Express API
  participant K as AES-256-GCM
  participant S as Private S3
  participant D as MongoDB
  C->>A: Authenticated multipart upload
  A->>A: Validate size and file signature
  A->>K: Encrypt bytes with random 96-bit nonce
  K-->>A: Ciphertext, nonce and authentication tag
  A->>S: Store ciphertext with S3 server-side encryption
  A->>D: Store owner, key, checksum and encryption metadata
  C->>A: Authenticated download request
  A->>D: Check ownership and lifecycle state
  A->>S: Read ciphertext
  S-->>A: Ciphertext
  A->>K: Verify tag and decrypt
  K-->>C: Original bytes
```

## Repository layout

```text
client/       React/Vite application
server/       Express API, MongoDB models, S3/AES/email/Gemini services
ml-service/   Flask similarity and anomaly API
docs/         API, security, and viva notes
```

## Requirements

- Node.js 22 or newer and npm.
- Python 3.11 or newer and pip.
- MongoDB local, MongoDB Atlas, or the protected Compose MongoDB service for the EC2 deployment.
- Docker Engine and Docker Compose plugin for the EC2 deployment.
- Private AWS S3 bucket and an IAM identity limited to that bucket.
- SMTP credentials for email OTP outside development.
- Gemini API key for Q&A, summaries, embeddings, and semantic search.

## Local setup

1. Install client and API dependencies:

   ```sh
   npm install
   npm --prefix client install
   npm --prefix server install
   ```

2. Copy `server/.env.example` to `server/.env`. Set `MONGODB_URI`, `JWT_SECRET`, and `AES_KEY_HEX`. Generate a 32-byte key without printing it into shell history, for example in Node: `node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))"`.

3. Create a private S3 bucket. Block all public access, enable bucket versioning if desired, and grant the API role only `s3:PutObject`, `s3:GetObject`, and `s3:DeleteObject` on the bucket’s object prefix. Set `AWS_REGION` and `S3_BUCKET`. Prefer hosting identity credentials over long-lived access keys.

4. Set `GEMINI_API_KEY` and `GEMINI_MODEL`. The default text model in the example uses Gemini Interactions API. Embeddings use the stable `gemini-embedding-2` model. Set the same randomly generated `ML_SERVICE_SECRET` in `server/.env` and `ml-service/.env`.

5. Configure SMTP in `server/.env`. In development, when SMTP values are missing, OTP codes are printed to the API terminal; use this only locally.

6. Start the Flask service in one terminal:

   ```sh
   cd ml-service
   python -m venv .venv
   # Windows PowerShell: .venv\Scripts\Activate.ps1
   # macOS/Linux: source .venv/bin/activate
   pip install -r requirements.txt
   copy .env.example .env   # use cp on macOS/Linux
   python -m app.main
   ```

7. Start MongoDB, then run the API from the repository root:

   ```sh
   npm --prefix server run dev
   ```

8. In another terminal, run the frontend:

   ```sh
   npm --prefix client run dev
   ```

   In local development, the client sends requests to `/api`; Vite proxies those requests to `http://localhost:5002`. If your API uses another port, set `API_PROXY_TARGET` before starting Vite. Production serves the same `/api` path through Caddy.

## Deploy to one EC2 server with Docker Compose

The repository includes a production Compose stack for the React frontend, Express API, ML service, MongoDB, and Caddy HTTPS proxy. Start with [the EC2 Docker deployment guide](docs/EC2-DOCKER-DEPLOYMENT.md). The deployment uses a persistent Docker volume for MongoDB and does not publish the database, API, or ML ports to the internet.

## Environment variables

See `server/.env.example`, `client/.env.example`, and `ml-service/.env.example`. Never commit `.env` files or credentials. The AES key is required before any upload; the code fails closed and does not store plaintext if it is missing.

| Variable | Service | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | API | MongoDB connection |
| `JWT_SECRET` | API | Signs 15-minute access JWTs |
| `AES_KEY_HEX` | API | 32-byte AES-256-GCM key encoded as 64 hex characters |
| `AWS_REGION`, `S3_BUCKET` | API | Private file object storage |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | API | Gemini document Q&A and summarisation |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | API | OTP email delivery |
| `ML_SERVICE_URL`, `ML_SERVICE_SECRET` | API | Authenticated private connection to Flask |
| `FRONTEND_ORIGIN` | API | CORS allowlist |
| `VITE_API_URL` | Client | API base URL |
| `PORT`, `ML_SERVICE_SECRET`, `MAX_DOCUMENTS` | ML service | Flask listener, service auth, request limit |

## REST API overview

All protected routes use `Authorization: Bearer <access-token>`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | API health |
| POST | `/api/auth/register` | Create account and send OTP |
| POST | `/api/auth/login` | Verify password and send OTP |
| POST | `/api/auth/verify-otp` | Verify register/login/reset OTP |
| POST | `/api/auth/forgot-password` | Send reset OTP without account enumeration |
| POST | `/api/auth/reset-password` | Set password with reset token |
| GET/PATCH | `/api/auth/profile` | Read/update profile |
| GET/POST | `/api/files` and `/api/files/upload` | List/upload files |
| GET | `/api/files/:id/download` | Authorised download |
| GET | `/api/files/:id/preview` | Authorised inline preview |
| PATCH/DELETE | `/api/files/:id` | Rename/move/star or soft-delete |
| GET | `/api/files/trash/list` | Recycle bin |
| POST | `/api/files/:id/restore` | Restore a file |
| DELETE | `/api/files/:id/permanent` | Permanently delete a trashed object |
| GET/POST | `/api/files/folders/list`, `/api/files/folders` | List/create folders |
| POST | `/api/share/:fileId` | Create expiring/password-protected link |
| GET | `/api/share/mine` | List current account’s links |
| DELETE | `/api/share/:id` | Revoke a link |
| POST | `/api/share/access/:token` | Validate and download a share |
| POST | `/api/ai/chat` | RAG question answering for owned documents |
| POST | `/api/ai/summarize/:fileId` | PDF/text summary |
| POST | `/api/ai/analyze/:fileId` | Suggested category/tags, action items, and key dates |
| POST | `/api/ai/semantic-search` | Semantic search across indexed documents |
| POST | `/api/ai/index/:fileId` | Create embedding chunks for a document |
| POST | `/api/ai/similarity` | Similar-document recommendations |

## ML service algorithms

- **Cosine similarity** compares Gemini text embeddings. The API creates an embedding for a search query, and the Flask service scores it against document chunks. This measures meaning more effectively than matching the same words.
- **TF-IDF** weights terms by how distinctive they are in a document collection; it is used as a fallback for text-only similar-document requests.
- **Isolation Forest** separates activity points that differ from the observed file-size and hour pattern. It is a demo alert, not a fraud decision. The endpoint requires authenticated service access; production event collection and a user-facing alert workflow remain to be wired.

## Security and operational notes

- File content is encrypted by the API with AES-256-GCM using a random 12-byte nonce and an authentication tag; invalid tags fail decryption. S3 also receives ciphertext with its server-side encryption option enabled.
- The AES key must be backed up securely. Losing it makes encrypted objects unrecoverable. Rotation needs an explicit decrypt/re-encrypt job and a tracked key version; the sample currently uses one configured key.
- Access tokens are short-lived bearer tokens held in browser local storage for this portfolio implementation. A production system should add rotating refresh sessions in Secure, HttpOnly, SameSite cookies and a CSRF strategy.
- The API enforces file owner checks before storage operations and returns generic errors for server failures. CORS is restricted by `FRONTEND_ORIGIN`.
- File preview endpoint currently supports browser-inline content types, but the dashboard action for opening the preview is not yet exposed.
- Sharing currently creates expiring password-protected links and supports revocation. Recipient-email invitations and download limits are not implemented.
- The ML service is a separate HTTP service with shared-secret authentication. Place it on a private network in production and use HTTPS between services.
- Deployment configuration is provided, but the EC2 server has not been provisioned or launched from this workspace. No live uptime, security audit, certification, or model accuracy is claimed here.

## Deployment

Use [the EC2 Docker Compose deployment guide](docs/EC2-DOCKER-DEPLOYMENT.md) for the production stack. It describes domain and security-group setup, Docker installation, secrets, HTTPS, startup, and updates.

## Testing and checks

Run frontend production build with `npm --prefix client run build`. Run API tests with `npm --prefix server test`. Run ML tests with `python -m unittest discover -s ml-service/tests` from the repository root. Tests and builds should be reported only after they have actually completed in the current environment.
