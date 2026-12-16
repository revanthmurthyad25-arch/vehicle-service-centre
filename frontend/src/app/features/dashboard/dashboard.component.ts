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
    <div class="page">
      <app-page-header title="Workshop dashboard" description="Overview of bookings and workshop jobs">
        <a actions class="btn btn-primary" routerLink="/bookings/new">New booking</a>
        <a actions class="btn btn-secondary" routerLink="/customers/new">Register customer</a>
      </app-page-header>

      @if (error()) {
        <app-error-message [message]="error()" [canRetry]="true" (retry)="load()" />
      } @else if (loading()) {
        <div class="stat-grid">
          @for (item of [1, 2, 3, 4, 5, 6, 7]; track item) {
            <div class="stat"><div class="skeleton-row"></div></div>
          }
        </div>
      } @else {
        <div class="stat-grid">
          <a class="stat stat-link" routerLink="/customers">
            <span class="stat-label">Total customers</span>
            <span class="stat-value num">{{ summary()?.customers ?? 0 }}</span>
          </a>
          <a class="stat stat-link" routerLink="/vehicles">
            <span class="stat-label">Vehicles</span>
            <span class="stat-value num">{{ summary()?.vehicles ?? 0 }}</span>
          </a>
          <a class="stat stat-link" routerLink="/bookings">
            <span class="stat-label">Bookings</span>
            <span class="stat-value num">{{ summary()?.bookings ?? 0 }}</span>
          </a>
          <a class="stat stat-link" routerLink="/job-cards">
            <span class="stat-label">Job cards</span>
            <span class="stat-value num">{{ summary()?.jobCards ?? 0 }}</span>
          </a>
          <a class="stat stat-link" routerLink="/job-cards" [queryParams]="{ status: 'OPEN' }">
            <span class="stat-label">Open jobs</span>
            <span class="stat-value num">{{ countFor('OPEN') }}</span>
          </a>
          <a class="stat stat-link" routerLink="/job-cards" [queryParams]="{ status: 'IN_PROGRESS' }">
            <span class="stat-label">In progress</span>
            <span class="stat-value num">{{ countFor('IN_PROGRESS') }}</span>
          </a>
          <a class="stat stat-link" routerLink="/job-cards" [queryParams]="{ overdue: true }">
            <span class="stat-label">Overdue jobs</span>
            <span class="stat-value num">{{ summary()?.overdueJobs ?? 0 }}</span>
          </a>
        </div>

        <div class="stat-grid analytics-kpis">
          <div class="stat">
            <span class="stat-label">Estimated job value</span>
            <span class="stat-value num">₹{{ estimatedJobValue() | number:'1.0-0' }}</span>
            <span class="stat-hint">Based on labour estimates, not collected revenue</span>
          </div>
          <div class="stat">
            <span class="stat-label">Completed jobs</span>
            <span class="stat-value num">{{ completedJobs() }}</span>
            <span class="stat-hint">{{ completionRate() | number:'1.0-0' }}% of all job cards</span>
          </div>
          <div class="stat">
            <span class="stat-label">Unassigned jobs</span>
            <span class="stat-value num">{{ unassignedJobs() }}</span>
            <span class="stat-hint">Jobs waiting for a technician</span>
          </div>
          <div class="stat">
            <span class="stat-label">Technicians</span>
            <span class="stat-value num">{{ technicians().length }}</span>
            <span class="stat-hint">Registered workshop team</span>
          </div>
        </div>

        <div class="analytics-grid">
          <section class="card analytics-card">
            <div class="section-heading chart-heading">
              <div><h2>Booking trend</h2><p class="muted">Bookings created over the last six months</p></div>
              <span class="chart-total num">{{ bookings().length }} total</span>
            </div>
            <div class="trend-chart" role="img" aria-label="Bookings created in each of the last six months">
              @for (month of monthlyBookings(); track month.label) {
                <div class="trend-column">
                  <strong class="num">{{ month.count }}</strong>
                  <div class="trend-track"><div class="trend-fill" [style.height.%]="trendHeight(month.count)"></div></div>
                  <span>{{ month.label }}</span>
                </div>
              }
            </div>
          </section>

          <section class="card analytics-card">
            <div class="section-heading chart-heading">
              <div><h2>Technician workload</h2><p class="muted">Assigned job cards by technician</p></div>
            </div>
            <div class="status-chart">
              @for (person of technicianWorkload(); track person.name) {
                <div class="bar-row workload-row">
                  <div class="bar-label"><span>{{ person.name }}</span><strong class="num">{{ person.count }}</strong></div>
                  <div class="bar-track"><div class="bar-fill workload-fill" [style.width.%]="workloadWidth(person.count)"></div></div>
                  <span class="bar-percent">{{ person.completed }} done</span>
                </div>
              } @empty {
                <p class="muted">No technician assignments yet.</p>
              }
            </div>
            <div class="chart-footnote">Completion counts include job cards marked COMPLETED or DELIVERED.</div>
          </section>
        </div>

        <section class="card analytics-card">
          <h2>Monthly estimated labour value</h2>
          <p class="muted">Labour estimates by job opening month — not collected revenue</p>
          <div class="trend-chart">
            @for (month of monthlyLabour(); track month.label) {
              <div class="trend-column">
                <strong class="num">₹{{ month.count | number:'1.0-0' }}</strong>
                <div class="trend-track"><div class="trend-fill" [style.height.%]="labourHeight(month.count)"></div></div>
                <span>{{ month.label }}</span>
              </div>
            }
          </div>
        </section>

        <div class="split">
          <section class="card">
            <div class="section-heading">
              <h2>Current workshop jobs</h2>
              <a class="btn btn-text" routerLink="/job-cards">View all</a>
            </div>
            <app-data-table
              [columns]="jobColumns"
              [rows]="currentJobs()"
              emptyMessage="No active workshop jobs"
              emptyDetail="Create a booking, then convert it into a job card."
              emptyActionLabel="New booking"
              emptyActionLink="/bookings/new"
            />
          </section>

          <section class="card analytics-card">
            <div class="section-heading chart-heading">
              <div>
                <h2>Job status analytics</h2>
                <p class="muted">Live distribution of workshop jobs</p>
              </div>
              <span class="chart-total num">{{ totalJobs() }} total</span>
            </div>
            <div class="status-chart" role="img" aria-label="Horizontal bar chart showing job counts by status">
              @for (item of counts(); track item.status) {
                <div class="bar-row">
                  <div class="bar-label">
                    <app-status-badge [status]="item.status" />
                    <strong class="num">{{ item.count }}</strong>
                  </div>
                  <div class="bar-track">
                    <div class="bar-fill" [class]="'bar-fill bar-fill--' + item.status.toLowerCase().replace('_', '-')" [style.width.%]="barWidth(item.count)"></div>
                  </div>
                  <span class="bar-percent num">{{ totalJobs() ? ((item.count / totalJobs()) * 100 | number:'1.0-0') : 0 }}%</span>
                </div>
              } @empty {
                <p class="muted">No job status data available yet.</p>
              }
            </div>
            <div class="chart-footnote">Percentages are calculated from current job-card records.</div>
          </section>
        </div>

        <section class="card">
          <div class="section-heading">
            <h2>Recent bookings</h2>
            <a class="btn btn-text" routerLink="/bookings">View all</a>
          </div>
          <app-data-table
            [columns]="bookingColumns"
            [rows]="recentBookings()"
            emptyMessage="No bookings yet"
            emptyDetail="Register a customer and vehicle, then create a booking."
          />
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

  monthlyBookings(): { label: string; count: number }[] {
    const now = new Date();
    const months = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
      return { year: date.getFullYear(), month: date.getMonth(), label: date.toLocaleDateString('en-IN', { month: 'short' }), count: 0 };
    });
    for (const booking of this.bookings()) {
      const date = new Date(`${booking.bookingDate}T00:00:00`);
      const month = months.find((item) => item.year === date.getFullYear() && item.month === date.getMonth());
      if (month) month.count += 1;
    }
    return months;
  }

  trendHeight(count: number): number {
    const max = Math.max(...this.monthlyBookings().map((month) => month.count), 1);
    return count ? Math.max((count / max) * 100, 4) : 0;
  }

  technicianWorkload(): { name: string; count: number; completed: number }[] {
    return this.technicians().map((technician) => {
      const jobs = this.allJobs().filter((job) => job.technicianId === technician.id);
      return {
        name: technician.fullName,
        count: jobs.length,
        completed: jobs.filter((job) => ['COMPLETED', 'DELIVERED'].includes(job.jobStatus)).length
      };
    }).filter((person) => person.count > 0).sort((a, b) => b.count - a.count).slice(0, 6);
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
