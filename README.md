# The Lockbox

From the repository root, run both the Express backend and the Vite frontend with one command.

```sh
npm run dev
```

The frontend normally opens at `http://localhost:5173` and the backend listens on `http://localhost:3000`. Press **Ctrl+C** to stop both.

On a fresh checkout, run `npm ci --prefix backend` and `npm ci --prefix client`, then configure each app's `.env` using its `.env.example`. If your Supabase setup uses a CA certificate, set `NODE_EXTRA_CA_CERTS` in the terminal before starting the servers.
