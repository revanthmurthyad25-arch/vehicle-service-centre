# Cloud deployment and viva guide

## Architecture
Angular (Vercel) → same-origin /api proxy → Java 21 Spring Boot REST API (Render Docker web service) → TiDB Cloud Starter (MySQL-compatible, JDBC over TLS).

The dashboard uses existing REST endpoints and calculates all chart values from the returned rows. No random chart values or mock API are used. The monthly charts cover the current and previous five months. Labour estimates are hours multiplied by rate, not actual collected revenue.

## Cloud database
Create one **free, MySQL-compatible** TiDB Cloud Starter instance (no paid spend limit). Select the Southeast Asia region nearest Render Singapore if offered. Use the database named `test` or create an empty `vsc_job_card` database in SQL Editor. Use the public TLS endpoint on port 4000; secure credentials belong in Render, not GitHub or Vercel.

## Render web service
- Git repository: this repository, main branch
- Root directory: backend
- Runtime: Docker (`./Dockerfile`), context `.`
- Plan: Free; region: Singapore
- Health check: /api/health
- Environment variables:
  - SPRING_PROFILES_ACTIVE=cloud
  - VSC_DB_HOST=the TiDB host name only (no scheme or port)
  - VSC_DB_NAME=test (or the database created above)
  - VSC_DB_USERNAME=the exact TiDB username, including cluster prefix if supplied
  - VSC_DB_PASSWORD=the database password
  - VSC_SEED_DEMO=true

On startup, Spring creates missing tables without deleting anything. The demo seeder runs only if all five tables are empty. It inserts 24 fictional customers, 30 cars, 6 technicians, 84 bookings and 70 job cards in a transaction with dates relative to first startup. All contacts and registrations are invented. Restarting the service preserves edits and will not reseed an existing database. To disable demonstration seeding completely, set VSC_SEED_DEMO=false.

## Vercel
Set BACKEND_URL (production) to the Render service origin, e.g. https://your-service.onrender.com. Redeploy the frontend. The public site uses the same-origin API proxy so no database credentials are sent to browsers. The timeout allows for slow free-tier startup. If the backend is asleep, allow it to start and press Refresh data.

## Testing

Run `node --test scripts/proxy-tests.cjs` to check the Vercel proxy locally. Run `API_BASE_URL=https://vehicle-service-centre-frontend.vercel.app/api node scripts/cloud-smoke.mjs` after the cloud stack is connected for dashboard consistency and a temporary, cleaned-up CRUD workflow.
- GET /api/health should report status UP and database UP.
- GET /api/dashboard/summary should show the seeded totals on a fresh database.
- Compare /api/dashboard/job-status-counts with /api/job-cards and /api/dashboard/summary.
- Charts group records by dates, status, technician and service task. Clicking a status opens the filtered list.
- Create and delete a temporary customer. Create a vehicle, confirm a booking, convert to an OPEN job card, update and delete that job card, then clean up the temporary booking, vehicle and customer.
- Test completion/invalid transitions on a disposable database using `API_BASE_URL=https://<host>/api npm run test:api`. The existing exhaustive test creates a completed job that cannot be deleted by design; do not run it on the permanent demo dataset unless you intend to retain that test record.
- Refresh the dashboard and restart the Render service to check that database records persist.

This is a public, fictional-data college demonstration, not a production customer-record system. Do not enter real customer details; authentication and authorization would be needed before operational use. Free plans can have cold starts and usage limits.
