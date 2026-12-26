[![The Lockbox brochure, page 1. A sender revokes a link after sharing a salary sheet with the wrong team.](docs/brochure/lockbox-1.png)](docs/brochure/lockbox-1.png)

[![The Lockbox brochure, page 2. Upload, validation, encryption and sharing, with examples of permissions and expiry times.](docs/brochure/lockbox-2.png)](docs/brochure/lockbox-2.png)

# The Lockbox

The Lockbox is a university information security project for sharing files with named recipients or through expiring links. Owners can grant view or download access, change permissions, and revoke access after sharing.

[Preview the frontend](#preview-the-frontend) · [Run locally](#run-locally) · [Test and build](#test-and-build) · [Deploy to Vercel](#deploy-to-vercel)

## How sharing works

1. **Upload a file** up to 10 MB. The server checks its type and encrypts it with a per-file key before saving it in private Supabase Storage.
2. **Choose who can open it.** Share with a registered user by email or create a public link that expires in 1 hour, 24 hours, or 7 days.
3. **Manage access.** Review activity, verify file integrity, and revoke a link or a recipient's access from the file workspace.

Revoking access stops future requests. It cannot recall downloaded copies, and view-only access cannot prevent screenshots.

## Preview the frontend

Use Node.js 24 and npm. Run the commands below from the repository root. For a preview without a backend, leave `VITE_API_URL` unset in the build environment.

```sh
npm ci --prefix client
npm run build --prefix client
npm run preview --prefix client
```

Open the URL Vite prints, usually [localhost:4173](http://localhost:4173). Public pages work without credentials. Sign-in, registration, and file routes display a temporary availability notice.

## Run locally

The full app uses React and Vite for the client, Express and Better Auth for the API, PostgreSQL with Drizzle for metadata, and Supabase Storage for encrypted files.

### 1. Install dependencies

```sh
npm ci --prefix client
npm ci --prefix backend
```

### 2. Configure the services

On a fresh checkout, copy [the backend template](backend/.env.example) to `backend/.env` and [the client template](client/.env.example) to `client/.env.development.local`. Keep existing environment files if you have already configured the project.

| Service                    | Local configuration                                                                                                                                                             |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PostgreSQL                 | Set `DATABASE_URL` in `backend/.env` to your development database connection string.                                                                                            |
| Supabase Storage           | Create a private bucket named `secure-files`. Set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` in the backend. Use `SUPABASE_STORAGE_BUCKET` for a different bucket name.           |
| Google OAuth               | Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Register `http://localhost:3000/api/auth/callback/google` as the redirect URI. Both credentials are required at startup.     |
| Better Auth and encryption | Set separate values for `BETTER_AUTH_SECRET` and `FILE_ENCRYPTION_KEY` using the commands in the backend template. Keep the encryption key available to decrypt existing files. |
| Local origins              | Set `BETTER_AUTH_URL=http://localhost:3000` and `CLIENT_URL=http://localhost:5173` in the backend. Set `VITE_API_URL=http://localhost:3000` in the client.                      |

**Keep secrets on the server.** Vite exposes `VITE_*` values in the browser bundle. Never put database credentials, Supabase secret keys, auth secrets, or encryption keys in the client.

For Supabase Postgres with `sslmode=verify-full`, download the CA certificate from **Database Settings → SSL Configuration** and save it as `backend/.env.supabase-ca.crt`. Set `DATABASE_CA_FILE=.env.supabase-ca.crt` in `backend/.env`. Before running Drizzle commands, set `NODE_EXTRA_CA_CERTS` to the certificate's absolute path in your shell.

### 3. Apply migrations and start both servers

Confirm that `DATABASE_URL` points to your development database before applying migrations.

```sh
npm run migrate --prefix backend
npm run dev
```

Open [localhost:5173](http://localhost:5173). The API listens on port 3000. Press **Ctrl+C** to stop both servers.

To try the sharing flow, sign up, upload a small text file, and create a one-hour link. Copy it when it appears and open it in a private window. Revoke the link in the workspace, then refresh the private window to check that access has ended.

## Test and build

| Command                         | Purpose                                                                      |
| ------------------------------- | ---------------------------------------------------------------------------- |
| `npm test --prefix client`      | Run the React tests with Vitest.                                             |
| `npm test --prefix backend`     | Run the API and service tests with Node.js.                                  |
| `npm run lint --prefix client`  | Check the client with ESLint.                                                |
| `npm run build --prefix client` | Generate the production site in `client/dist/`.                              |
| `npm run format:check`          | Check repository formatting. Run `npm ci` at the root once to install Oxfmt. |

## Deploy to Vercel

Select **Vite** and use `client` as the project root, `npm run build` as the build command, and `dist` as the output directory. The [SPA rewrite](client/vercel.json) lets React Router handle direct visits and refreshes.

Leave `VITE_API_URL` unset for a public preview. To enable the full app, set it to the backend's HTTPS origin without `/api` and rebuild. Set the backend's `BETTER_AUTH_URL` to that same origin and `CLIENT_URL` to the deployed frontend origin. Register the deployed backend's `/api/auth/callback/google` URL with Google.

## Project documentation

[Project guide](project_description.md) · [Frontend architecture](client/docs/ARCHITECTURE.md) · [Backend architecture](backend/docs/ARCHITECTURE.md) · [API reference](backend/docs/API_SPECIFICATION.md)
