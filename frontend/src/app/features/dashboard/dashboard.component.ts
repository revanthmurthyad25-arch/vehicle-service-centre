import { Component, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Booking, Customer, DashboardSummary, JobCard, StatusCount, Technician, Vehicle } from '../../core/models';
import { DataTableComponent, ErrorMessageComponent, PageHeaderComponent, StatusBadgeComponent, TableColumn } from '../../shared/ui';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, DecimalPipe, DataTableComponent, ErrorMessageComponent, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <div class="page dashboard-page">
      <app-page-header title="Workshop analytics" description="Tableau visualization dashboard and live workshop overview">
        <button actions class="btn btn-secondary" type="button" (click)="load()" [disabled]="loading()">Refresh data</button>
        <a actions class="btn btn-primary" routerLink="/bookings/new">New booking</a>
      </app-page-header>

      @if (error()) {
        <app-error-message [message]="error()" [canRetry]="true" (retry)="load()" />
      } @else if (loading()) {
        <section class="card dashboard-loading" aria-live="polite">
          <div class="skeleton-row"></div>
          <h2>Connecting to the workshop database…</h2>
          <p class="muted">The free backend may take a moment to wake up after inactivity.</p>
        </section>
      } @else {
        <div class="dashboard-meta"><span class="live-dot"></span> Live database records <span>·</span> Demo workspace — use fictional data only <span>·</span> Updated {{ lastUpdated() }}</div>

        <div class="stat-grid analytics-kpis">
          <a class="stat stat-link" routerLink="/job-cards">
            <span class="stat-label">Total job cards</span>
            <span class="stat-value num">{{ totalJobs() }}</span>
            <span class="stat-hint">{{ activeJobs() }} active · {{ completedJobs() }} closed</span>
          </a>
          <a class="stat stat-link" routerLink="/reports">
            <span class="stat-label">Completion rate</span>
            <span class="stat-value num">{{ completionRate() | number:'1.0-0' }}%</span>
            <span class="stat-hint">{{ completedJobs() }} completed or delivered</span>
          </a>
          <a class="stat stat-link" routerLink="/job-cards" [queryParams]="{ overdue: true }">
            <span class="stat-label">Overdue jobs</span>
            <span class="stat-value num overdue-value">{{ summary()?.overdueJobs ?? 0 }}</span>
            <span class="stat-hint">{{ summary()?.upcomingJobs ?? 0 }} active jobs not overdue</span>
          </a>
          <div class="stat">
            <span class="stat-label">Estimated labour value</span>
            <span class="stat-value num">₹{{ estimatedJobValue() | number:'1.0-0' }}</span>
            <span class="stat-hint">Not collected revenue</span>
          </div>
        </div>

      }

      <section class="card" aria-labelledby="tableau-dashboard-heading">
        <div class="section-heading chart-heading">
          <div>
            <h2 id="tableau-dashboard-heading">Tableau workshop analytics</h2>
            <p class="muted">Interactive Tableau Public dashboard · Anonymized demo-data snapshot, 17 Dec 2026</p>
          </div>
          <a class="btn btn-secondary" href="https://public.tableau.com/app/profile/revanth.murthy/viz/VehicleServiceCentreJobCardAnalytics/WorkshopAnalytics" target="_blank" rel="noopener noreferrer">Open in Tableau ↗</a>
        </div>
        <div style="overflow-x: auto; border-radius: 8px; background: #fff;">
          <iframe
            title="Tableau vehicle service centre workshop analytics"
            src="https://public.tableau.com/views/VehicleServiceCentreJobCardAnalytics/WorkshopAnalytics?:embed=yes&amp;:showVizHome=no&amp;:tabs=no&amp;:toolbar=yes&amp;:device=desktop"
            style="display: block; width: 100%; min-width: 1000px; height: 1230px; border: 0;"
            loading="eager"
            allowfullscreen
            referrerpolicy="strict-origin-when-cross-origin">
          </iframe>
        </div>
        <p class="chart-footnote">The Tableau charts reflect the published demo extract. Live workshop records, totals and charts below refresh separately; Tableau needs a new extract to reflect later changes.</p>
      </section>

      @if (!error() && !loading()) {
        <details class="card" style="margin-bottom: 1rem;">
          <summary style="cursor: pointer; font-weight: 600;">View live database charts</summary>
          <p class="muted">These charts update from current workshop records independently of the published Tableau extract.</p>
        <div class="analytics-grid dashboard-hero">
          <section class="card analytics-card">
            <div class="section-heading chart-heading">
              <div><h2>Booking & job-card activity</h2><p class="muted">Last six calendar months</p></div>
              <span class="chart-total num">{{ recentBookingCount() }} bookings</span>
            </div>
            <div class="chart-legend"><span><i class="chart-key booking-key"></i> Bookings</span><span><i class="chart-key jobs-key"></i> Jobs opened</span></div>
            <div class="trend-chart grouped-trend" role="img" aria-label="Monthly booking and job-card counts">
              @for (month of monthlyActivity(); track month.label) {
                <div class="trend-column">
                  <div class="group-bars">
                    <div class="group-bar"><strong class="num">{{ month.bookings }}</strong><div class="group-track"><div class="trend-fill booking-fill" [style.height.%]="activityHeight(month.bookings)"></div></div></div>
                    <div class="group-bar"><strong class="num">{{ month.jobs }}</strong><div class="group-track"><div class="trend-fill jobs-fill" [style.height.%]="activityHeight(month.jobs)"></div></div></div>
                  </div>
                  <span>{{ month.label }}</span>
                </div>
              }
            </div>
          </section>

          <section class="card analytics-card">
            <div class="section-heading chart-heading">
              <div><h2>Job status distribution</h2><p class="muted">Select a status to view matching job cards</p></div>
            </div>
            <div class="status-donut-layout">
              <div class="status-donut" [style.background]="donutGradient()" role="img" [attr.aria-label]="totalJobs() + ' total job cards'">
                <div class="donut-centre"><strong class="num">{{ totalJobs() }}</strong><span>Job cards</span></div>
              </div>
              <div class="donut-legend">
                @for (item of counts(); track item.status) {
                  <a class="donut-row" routerLink="/job-cards" [queryParams]="{ status: item.status }">
                    <i class="chart-key" [style.background]="statusColor(item.status)"></i>
                    <span>{{ statusLabel(item.status) }}</span>
                    <strong class="num">{{ item.count }}</strong>
                    <span class="muted num">{{ totalJobs() ? (item.count / totalJobs() * 100 | number:'1.0-0') : 0 }}%</span>
                  </a>
                }
              </div>
            </div>
          </section>
        </div>

        <div class="analytics-grid">
          <section class="card analytics-card">
            <div class="section-heading chart-heading">
              <div><h2>Monthly estimated labour value</h2><p class="muted">Labour estimates by job opening month</p></div>
            </div>
            <div class="trend-chart labour-chart" role="img" aria-label="Monthly labour estimates in Indian rupees">
              @for (month of monthlyLabour(); track month.label) {
                <div class="trend-column">
                  <strong class="num" [attr.title]="'₹' + month.count">₹{{ compactMoney(month.count) }}</strong>
                  <div class="trend-track"><div class="trend-fill labour-fill" [style.height.%]="labourHeight(month.count)"></div></div>
                  <span>{{ month.label }}</span>
                </div>
              }
            </div>
            <p class="chart-footnote">Estimate = service task hours × hourly rate. No invoice or payment data is included.</p>
          </section>

          <section class="card analytics-card">
            <div class="section-heading chart-heading">
              <div><h2>Technician workload</h2><p class="muted">Assigned job cards by technician</p></div>
              <a routerLink="/technicians" class="btn btn-text">View team</a>
            </div>
            <div class="chart-legend"><span><i class="chart-key jobs-key"></i> Active</span><span><i class="chart-key done-key"></i> Closed</span></div>
            <div class="status-chart">
              @for (person of technicianWorkload(); track person.id) {
                <a class="workload-link" routerLink="/job-cards" [queryParams]="{ technicianId: person.id }">
                  <div class="workload-label"><span>{{ person.name }}</span><strong class="num">{{ person.count }} jobs</strong></div>
                  <div class="stack-track"><div class="stack-active" [style.width.%]="workloadWidth(person.count - person.completed)"></div><div class="stack-done" [style.width.%]="workloadWidth(person.completed)"></div></div>
                </a>
              } @empty { <p class="muted">No technician assignments yet.</p> }
            </div>
            <p class="chart-footnote">{{ unassignedJobs() }} active job cards currently have no technician.</p>
          </section>
        </div>

        <div class="analytics-grid">
          <section class="card analytics-card">
            <div class="section-heading chart-heading">
              <div><h2>Most requested service tasks</h2><p class="muted">Top six tasks across all job cards</p></div>
            </div>
            <div class="status-chart">
              @for (task of serviceBreakdown(); track task.name) {
                <div class="workload-label"><span>{{ task.name }}</span><strong class="num">{{ task.count }}</strong></div>
                <div class="bar-track"><div class="bar-fill task-fill" [style.width.%]="taskWidth(task.count)"></div></div>
              } @empty { <p class="muted">No service tasks recorded.</p> }
            </div>
          </section>

          <section class="card analytics-card">
            <div class="section-heading chart-heading">
              <div><h2>Booking conversion</h2><p class="muted">Current booking status</p></div>
              <span class="chart-total num">{{ bookings().length }} bookings</span>
            </div>
            <div class="status-chart">
              @for (item of bookingStatuses(); track item.status) {
                <a class="workload-link" routerLink="/bookings" [queryParams]="{ status: item.status }">
                  <div class="workload-label"><span>{{ statusLabel(item.status) }}</span><strong class="num">{{ item.count }}</strong></div>
                  <div class="bar-track"><div class="bar-fill booking-status-fill" [style.width.%]="bookings().length ? item.count / bookings().length * 100 : 0"></div></div>
                </a>
              }
            </div>
            <p class="chart-footnote">{{ bookingConversion() | number:'1.0-0' }}% of bookings converted to job cards.</p>
          </section>
        </div>

        </details>

        <div class="stat-grid dashboard-secondary">
          <a class="stat stat-link" routerLink="/customers"><span class="stat-label">Customers</span><span class="stat-value num">{{ summary()?.customers ?? 0 }}</span></a>
          <a class="stat stat-link" routerLink="/vehicles"><span class="stat-label">Vehicles</span><span class="stat-value num">{{ summary()?.vehicles ?? 0 }}</span></a>
          <a class="stat stat-link" routerLink="/bookings"><span class="stat-label">Bookings</span><span class="stat-value num">{{ summary()?.bookings ?? 0 }}</span></a>
          <a class="stat stat-link" routerLink="/technicians"><span class="stat-label">Technicians</span><span class="stat-value num">{{ technicians().length }}</span></a>
        </div>

        <section class="card">
          <div class="section-heading"><h2>Current workshop jobs</h2><a class="btn btn-text" routerLink="/job-cards">View all</a></div>
          <app-data-table [columns]="jobColumns" [rows]="currentJobs()" emptyMessage="No active workshop jobs" emptyDetail="Create a booking, then convert it into a job card." emptyActionLabel="New booking" emptyActionLink="/bookings/new" />
        </section>
        <section class="card">
          <div class="section-heading"><h2>Recent bookings</h2><a class="btn btn-text" routerLink="/bookings">View all</a></div>
          <app-data-table [columns]="bookingColumns" [rows]="recentBookings()" emptyMessage="No bookings yet" emptyDetail="Register a customer and vehicle, then create a booking." />
        </section>
      }
    </div>
  `
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly summary = signal<DashboardSummary | null>(null);
  readonly counts = signal<StatusCount[]>([]);
  readonly delayed = signal<JobCard[]>([]);
  readonly upcoming = signal<JobCard[]>([]);
  readonly bookings = signal<Booking[]>([]);
  readonly vehicles = signal<Vehicle[]>([]);
  readonly customers = signal<Customer[]>([]);
  readonly allJobs = signal<JobCard[]>([]);
  readonly technicians = signal<Technician[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly lastUpdated = signal('');

  readonly jobColumns: TableColumn[] = [
    { key: 'jobCardNumber', label: 'Job card', type: 'link', linkKey: 'id', linkPrefix: '/job-cards' },
    { key: 'registrationNumber', label: 'Vehicle' },
    { key: 'customerName', label: 'Customer' },
    { key: 'technicianName', label: 'Technician' },
    { key: 'jobStatus', label: 'Status', type: 'badge' },
    { key: 'promisedDate', label: 'Promised date', type: 'promisedDate' }
  ];

  readonly bookingColumns: TableColumn[] = [
    { key: 'bookingNumber', label: 'Booking', type: 'link', linkKey: 'id', linkPrefix: '/bookings' },
    { key: 'registrationNumber', label: 'Vehicle' },
    { key: 'vehicleDescription', label: 'Description' },
    { key: 'preferredDate', label: 'Preferred date', type: 'date' },
    { key: 'bookingStatus', label: 'Status', type: 'badge' }
  ];

  readonly currentJobs = signal<Record<string, unknown>[]>([]);
  readonly recentBookings = signal<Booking[]>([]);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      summary: this.api.dashboardSummary(),
      counts: this.api.jobStatusCounts(),
      delayed: this.api.delayedJobs(),
      upcoming: this.api.upcomingJobs(),
      bookings: this.api.bookings({}),
      vehicles: this.api.vehicles({}),
      customers: this.api.customers(),
      jobs: this.api.jobCards({}),
      technicians: this.api.technicians({})
    }).subscribe({
      next: (result) => {
        this.summary.set(result.summary);
        this.counts.set(result.counts);
        this.delayed.set(result.delayed);
        this.upcoming.set(result.upcoming);
        this.bookings.set(result.bookings);
        this.vehicles.set(result.vehicles);
        this.customers.set(result.customers);
        this.allJobs.set(result.jobs);
        this.technicians.set(result.technicians);
        this.currentJobs.set([...result.delayed, ...result.upcoming].slice(0, 8).map((card) => this.toJobRow(card)));
        this.recentBookings.set([...result.bookings].sort((a, b) => b.bookingDate.localeCompare(a.bookingDate)).slice(0, 5));
        this.lastUpdated.set(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
        this.loading.set(false);
      },
      error: (failure: unknown) => {
        this.error.set(this.api.fail(failure).message);
        this.loading.set(false);
      }
    });
  }

  countFor(status: string): number {
    return this.counts().find((item) => item.status === status)?.count ?? 0;
  }

  totalJobs(): number {
    return this.counts().reduce((total, item) => total + item.count, 0);
  }

  barWidth(count: number): number {
    const maximum = Math.max(...this.counts().map((item) => item.count), 0);
    return maximum > 0 ? (count / maximum) * 100 : 0;
  }

  estimatedJobValue(): number {
    return this.allJobs().reduce((total, job) => total + Number(job.labourEstimate ?? 0), 0);
  }

  completedJobs(): number {
    return this.allJobs().filter((job) => ['COMPLETED', 'DELIVERED'].includes(job.jobStatus)).length;
  }

  completionRate(): number {
    return this.allJobs().length ? (this.completedJobs() / this.allJobs().length) * 100 : 0;
  }

  unassignedJobs(): number {
    return this.allJobs().filter((job) => job.technicianId == null && !['COMPLETED', 'DELIVERED'].includes(job.jobStatus)).length;
  }

  activeJobs(): number {
    return this.totalJobs() - this.completedJobs();
  }

  statusLabel(status: string): string {
    return status.toLowerCase().replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());
  }

  statusColor(status: string): string {
    return ({ OPEN: '#f4b860', IN_PROGRESS: '#7c9aff', ON_HOLD: '#e57883', COMPLETED: '#2dd4bf', DELIVERED: '#89d96b' } as Record<string, string>)[status] ?? '#64748b';
  }

  donutGradient(): string {
    const total = this.totalJobs();
    if (!total) return 'var(--surface-raised)';
    let start = 0;
    const stops = this.counts().filter(item => item.count > 0).map(item => {
      const end = start + item.count / total * 100;
      const stop = this.statusColor(item.status) + ' ' + start + '% ' + end + '%';
      start = end;
      return stop;
    });
    return 'conic-gradient(' + stops.join(', ') + ')';
  }

  monthlyActivity(): { label: string; bookings: number; jobs: number }[] {
    const now = new Date();
    return Array.from({length: 6}, (_, i) => {
      const date = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      const key = date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0');
      return {
        label: date.toLocaleDateString('en-IN', {month: 'short'}),
        bookings: this.bookings().filter(b => b.bookingDate.startsWith(key)).length,
        jobs: this.allJobs().filter(j => j.openedDate.startsWith(key)).length
      };
    });
  }

  recentBookingCount(): number {
    return this.monthlyActivity().reduce((total, month) => total + month.bookings, 0);
  }

  activityHeight(count: number): number {
    return count / Math.max(1, ...this.monthlyActivity().flatMap(m => [m.bookings, m.jobs])) * 100;
  }

  serviceBreakdown(): { name: string; count: number }[] {
    const counts = new Map<string, number>();
    for (const card of this.allJobs()) {
      for (const task of card.serviceTasks ?? []) {
        const name = task.taskName.trim();
        if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
      }
    }
    return [...counts].map(([name, count]) => ({name, count})).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 6);
  }

  taskWidth(count: number): number {
    return count / Math.max(1, ...this.serviceBreakdown().map(t => t.count)) * 100;
  }

  bookingStatuses(): StatusCount[] {
    return ['PENDING', 'CONFIRMED', 'CONVERTED', 'CANCELLED'].map(status => ({
      status, count: this.bookings().filter(b => b.bookingStatus === status).length
    }));
  }

  bookingConversion(): number {
    return this.bookings().length ? this.bookings().filter(b => b.bookingStatus === 'CONVERTED').length / this.bookings().length * 100 : 0;
  }

  compactMoney(value: number): string {
    return new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
  }

  technicianWorkload(): { id: number; name: string; count: number; completed: number }[] {
    return this.technicians().map((technician) => {
      const jobs = this.allJobs().filter((job) => job.technicianId === technician.id);
      return {
        id: technician.id,
        name: technician.fullName,
        count: jobs.length,
        completed: jobs.filter((job) => ['COMPLETED', 'DELIVERED'].includes(job.jobStatus)).length
      };
    }).sort((a, b) => b.count - a.count).slice(0, 6);
  }

  workloadWidth(count: number): number {
    const max = Math.max(...this.technicianWorkload().map((person) => person.count), 1);
    return (count / max) * 100;
  }

  monthlyLabour(): { label: string; count: number }[] {
    const now = new Date();
    return Array.from({ length: 6 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
      const key = date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0');
      return { label: date.toLocaleDateString('en-IN', { month: 'short' }), count: this.allJobs().filter(job => job.openedDate.startsWith(key)).reduce((sum, job) => sum + Number(job.labourEstimate ?? 0), 0) };
    });
  }

  labourHeight(count: number): number {
    return count / Math.max(1, ...this.monthlyLabour().map(month => month.count)) * 100;
  }

  private toJobRow(card: JobCard): Record<string, unknown> {
    const booking = this.bookings().find((item) => item.id === card.bookingId);
    const vehicle = this.vehicles().find((item) => item.id === booking?.vehicleId);
    const customer = this.customers().find((item) => item.id === vehicle?.customerId);
    return {
      ...card,
      registrationNumber: vehicle?.registrationNumber ?? 'Not set',
      customerName: customer?.fullName ?? 'Not set'
    };
  }
}
