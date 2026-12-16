# Dashboard analytics

All metrics are derived from live Spring Boot API records backed by the database. The dashboard contains no mock data or chart-specific constants.

- **Job cards, active queue, completion rate, overdue counts**: current job statuses and API summary.
- **Monthly booking and job card activity**: count bookings by bookingDate and job cards by openedDate, for six months on a shared scale.
- **Status distribution**: donut displaying count and percentage, with click-through to a filtered list.
- **Estimated labour value**: total labour estimates (hours × hourly rate); the month chart groups by openedDate. This is not collected revenue.
- **Technician workload**: active versus closed assigned jobs on a shared scale; click a technician to inspect their jobs.
- **Top requested service tasks**: counts task entries across job cards.
- **Booking conversion**: counts by booking status and converted share.
- **Current jobs and recent bookings**: actual database rows linked to details.

The Refresh data button re-fetches all records. Empty datasets produce zero or empty states. Chart data is intentionally grouped in Angular for a small college project; the Spring Boot backend remains the source of truth. For large datasets, move aggregations into SQL and use pagination.
