# Dashboard analytics

The workshop dashboard combines the existing Spring Boot API records into operational summaries. No separate analytics database or fabricated sample metrics are used.

## Included indicators

- **Estimated job value:** sum of the labour estimates on all job cards. This is an estimate of recorded labour value, not invoiced or collected revenue.
- **Completed jobs and completion rate:** job cards in `COMPLETED` or `DELIVERED` status divided by all job cards.
- **Unassigned jobs:** open/non-closed job cards without a technician assignment.
- **Booking trend:** number of bookings created in each of the latest six calendar months, grouped by `bookingDate`.
- **Technician workload:** assigned job-card count per technician, with completed/delivered count.
- **Job status distribution:** existing live status-count chart.

All indicators update when the dashboard is refreshed and reflect the records returned by the API. Empty datasets display zero values or an empty-state message. For accurate financial reporting, the application would need invoice/payment records; labour estimates must not be presented as actual revenue.

## Data requirements

The dashboard uses the existing `/api/dashboard/*`, `/api/job-cards`, `/api/service-bookings`, and `/api/technicians` endpoints. The backend and database must be running and seeded with records for populated analytics.
