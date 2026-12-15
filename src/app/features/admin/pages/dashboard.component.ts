import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideClipboardList, LucideCreditCard, LucidePackage, LucideUsers } from '@lucide/angular';
import { orderStatus } from '../../../core/utils/order-status';
import { OrderChartComponent, WeekOrders } from '../components/order-chart.component';
import { PageHeaderComponent } from '../components/page-header.component';
import { RevenueChartComponent } from '../components/revenue-chart.component';
import { RupeesPipe } from '../components/rupees.pipe';
import { StatCardComponent } from '../components/stat-card.component';
import { UsersTableComponent } from '../components/users-table.component';
import { AdminDataService } from '../data/admin-data.service';
import { monthKey, monthName, percentChange, shiftMonth } from '../data/month.utils';

@Component({
  selector: 'app-admin-dashboard',
  imports: [
    DatePipe, DecimalPipe, LucideClipboardList, LucideCreditCard, LucidePackage, LucideUsers, OrderChartComponent,
    PageHeaderComponent, RevenueChartComponent, RouterLink, RupeesPipe, StatCardComponent, UsersTableComponent,
  ],
  templateUrl: './dashboard.component.html',
})
export class DashboardComponent {
  protected readonly data = inject(AdminDataService);

  private readonly previous = computed(() => shiftMonth(this.data.month(), -1));

  /** Totals up to the end of the selected month, compared with the month before. */
  protected readonly totals = computed(() => {
    const until = <T>(list: readonly T[], date: (item: T) => string, month: string) =>
      list.filter((item) => monthKey(date(item)) <= month);
    const at = (month: string) => {
      const orders = until(this.data.orders(), (o) => o.placedAt, month);
      return {
        users: until(this.data.users(), (u) => u.joinedAt, month).length,
        orders: orders.length,
        revenue: orders.reduce((sum, o) => sum + o.summary.total, 0),
      };
    };
    const now = at(this.data.month());
    const before = at(this.previous());
    return {
      ...now,
      usersChange: percentChange(now.users, before.users),
      ordersChange: percentChange(now.orders, before.orders),
      revenueChange: percentChange(now.revenue, before.revenue),
    };
  });

  /** Revenue for the six months ending with the selected one. */
  protected readonly sales = computed(() => {
    const keys = [-5, -4, -3, -2, -1, 0].map((n) => shiftMonth(this.data.month(), n));
    const points = keys.map((key) => ({
      label: monthName(key),
      value: this.data.orders()
        .filter((o) => monthKey(o.placedAt) === key)
        .reduce((sum, o) => sum + o.summary.total, 0),
    }));
    return {
      points,
      total: points.reduce((sum, p) => sum + p.value, 0),
      growth: percentChange(points[5].value, points[4].value),
    };
  });

  protected readonly orderStats = computed(() => {
    const orders = this.data.orders().filter((o) => monthKey(o.placedAt) === this.data.month());
    const weeks: WeekOrders[] = ['W1', 'W2', 'W3', 'W4', 'W5'].map((label) => ({ label, delivered: 0, pending: 0 }));
    for (const order of orders) {
      const week = weeks[Math.floor((new Date(order.placedAt).getDate() - 1) / 7)];
      week[orderStatus(order) === 'Delivered' ? 'delivered' : 'pending']++;
    }
    const delivered = weeks.reduce((sum, w) => sum + w.delivered, 0);
    return { weeks, total: orders.length, delivered, pending: orders.length - delivered };
  });

  protected readonly recentUsers = computed(() =>
    [...this.data.users()].sort((a, b) => b.joinedAt.localeCompare(a.joinedAt)).slice(0, 5),
  );
}
