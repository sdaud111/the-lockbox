# The Lockbox

From the repository root, run both the Express backend and the Vite frontend with one command.

```sh
npm run dev
```

The frontend normally opens at `http://localhost:5173` and the backend listens on `http://localhost:3000`. Press **Ctrl+C** to stop both.

On a fresh checkout, run `npm ci --prefix backend` and `npm ci --prefix client`, then configure each app's `.env` using its `.env.example`.

For Supabase Postgres with `sslmode=verify-full`, download the CA from **Database Settings → SSL Configuration**, save it as `backend/.env.supabase-ca.crt`, and set `DATABASE_CA_FILE=.env.supabase-ca.crt` in `backend/.env`. The backend uses the certificate to verify the pooler. For Drizzle CLI commands, set `NODE_EXTRA_CA_CERTS` to the certificate's absolute path before running them.
