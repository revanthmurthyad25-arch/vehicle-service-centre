# Dashboard analytics enhancement

This update keeps the existing Angular + Spring Boot + MySQL application and adds dashboard analytics derived from existing API data:

- Six-month booking trend
- Technician workload and completed-job counts
- Estimated job value based on labour estimates (clearly distinguished from collected revenue)
- Completed-job rate and unassigned-job count
- Responsive analytics layout and empty states

No new frontend charting dependency or database schema migration is required.

## Build verification

The project uses Angular 22.3, whose declared Node.js engine requirement is Node `^22.22.3 || ^24.15.0 || >=26.0.0`. Use a compatible Node.js version before running `npm --prefix frontend ci` and `npm --prefix frontend run build`.
