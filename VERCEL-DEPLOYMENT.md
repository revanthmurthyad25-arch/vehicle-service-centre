# Vercel deployment notes

## What Vercel hosts

Vercel hosts the Angular frontend and the `/api/*` proxy function. The Spring Boot API and MySQL database must be hosted separately; Vercel does not run this repository's Java/MySQL stack as part of the static frontend deployment.

## Deploy the frontend

1. Push this project folder to a GitHub repository you own or have permission to use. Keep `vercel.json` and the `api/` directory at the repository root.
2. In Vercel, choose **Add New → Project** and import that GitHub repository.
3. Use Node.js 22.22.3 or newer compatible release (the repository includes `.nvmrc` and Node engine declarations). Keep the project root as the repository root (do not set it to `frontend`). The checked-in `vercel.json` supplies the install command, Angular build command, output directory, SPA rewrites, and API proxy.
4. Before deploying, add the environment variable `BACKEND_URL` with the public base URL of the separately hosted Spring Boot service, for example `https://your-api-host.example` (do not include `/api`; the proxy adds it).
5. Deploy, then test the dashboard and one API-backed page.

## Backend and database

- Deploy the Spring Boot app in `backend/` on a Java 21-capable host.
- Provision a managed MySQL 8.x database reachable by that backend.
- Configure the backend host's `VSC_DB_HOST`, `VSC_DB_PORT`, `VSC_DB_NAME`, `VSC_DB_USERNAME`, and `VSC_DB_PASSWORD` environment variables.
- Apply `database/schema.sql` and, if demonstration records are wanted, `database/sample_data.sql` to the hosted database.
- Set Vercel's `BACKEND_URL` to the backend's public base URL and redeploy after changing environment variables.

Never commit real database passwords or API secrets. The `.env.example` file contains placeholders only.
