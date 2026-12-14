<template>
  <div class="admin-dashboard">
    <header class="page-header">
      <div>
        <span class="eyebrow">Cinema management</span>
        <h1>Admin Dashboard</h1>
        <p class="subtitle">Welcome back. Here's your cinema overview.</p>
      </div>

      <button type="button" class="btn-glass" :disabled="loading" @click="loadDashboard">
        <span class="material-symbols-rounded" :class="{ spinning: loading }">refresh</span>
        Refresh
      </button>
    </header>

    <!-- Loading -->
    <section v-if="loading" aria-busy="true">
      <div class="stats-grid">
        <div v-for="n in 9" :key="n" class="skeleton stat-skeleton"></div>
      </div>
      <div class="skeleton table-skeleton"></div>
    </section>

    <!-- Error -->
    <section v-else-if="errorMessage" class="alert error" role="alert">
      <span class="material-symbols-rounded">error</span>
      <div>
        <strong>Unable to load dashboard</strong>
        <p>{{ errorMessage }}</p>
        <button type="button" class="btn-secondary btn-sm retry" @click="loadDashboard">Try Again</button>
      </div>
    </section>

    <template v-else>
      <!-- Statistics -->
      <section class="block" aria-labelledby="overview-title">
        <div class="section-heading">
          <h2 id="overview-title">Overview</h2>
          <p>Your cinema's current performance</p>
        </div>

        <div class="stats-grid">
          <article class="stat-card reveal" style="--i: 0">
            <div class="stat-icon azure"><span class="material-symbols-rounded">confirmation_number</span></div>
            <p>Total Bookings</p>
            <h3>{{ stats.totalBookings }}</h3>
            <span class="stat-description">All booking records</span>
          </article>

          <article class="stat-card reveal" style="--i: 1">
            <div class="stat-icon green"><span class="material-symbols-rounded">verified</span></div>
            <p>Confirmed Bookings</p>
            <h3>{{ stats.confirmedBookings }}</h3>
            <span class="stat-description">Approved and confirmed</span>
          </article>

          <article class="stat-card reveal" style="--i: 2">
            <div class="stat-icon amber"><span class="material-symbols-rounded">pending_actions</span></div>
            <p>Pending Payments</p>
            <h3>{{ stats.pendingPayments }}</h3>
            <span class="stat-description">Waiting for admin review</span>
          </article>

          <article class="stat-card reveal" style="--i: 3">
            <div class="stat-icon violet"><span class="material-symbols-rounded">payments</span></div>
            <p>Approved Revenue</p>
            <h3>${{ formatMoney(stats.revenue) }}</h3>
            <span class="stat-description">Approved payments only</span>
          </article>

          <article class="stat-card reveal" style="--i: 4">
            <div class="stat-icon azure"><span class="material-symbols-rounded">movie</span></div>
            <p>Total Movies</p>
            <h3>{{ stats.totalMovies }}</h3>
            <span class="stat-description">Movie records</span>
          </article>

          <article class="stat-card reveal" style="--i: 5">
            <div class="stat-icon violet"><span class="material-symbols-rounded">event</span></div>
            <p>Upcoming Showtimes</p>
            <h3>{{ stats.upcomingShowtimes }}</h3>
            <span class="stat-description">Scheduled future screenings</span>
          </article>

          <article class="stat-card reveal" style="--i: 6">
            <div class="stat-icon green"><span class="material-symbols-rounded">currency_exchange</span></div>
            <p>Completed Refunds</p>
            <h3>{{ stats.completedRefunds }}</h3>
            <span class="stat-description">Refunds marked completed</span>
          </article>

          <!-- Total Customers -->
          <article class="stat-card reveal" style="--i: 7">
            <div class="stat-icon azure">
              <span class="material-symbols-rounded">groups</span>
            </div>
            <p>Total Customers</p>
            <h3>{{ stats.totalCustomers }}</h3>
            <span class="stat-description">All registered customer accounts</span>
          </article>

          <!-- VIP Customers -->
          <article class="stat-card reveal" style="--i: 8">
            <div class="stat-icon violet">
              <span class="material-symbols-rounded">workspace_premium</span>
            </div>
            <p>VIP Customers</p>
            <h3>{{ stats.vipCustomers }}</h3>
            <span class="stat-description">Customers with active VIP memberships</span>
          </article>
        </div>
      </section>

      <!-- Quick Actions -->
      <section class="block" aria-labelledby="actions-title">
        <div class="section-heading">
          <h2 id="actions-title">Quick Actions</h2>
          <p>Manage your cinema operations</p>
        </div>

        <div class="actions-grid">
          <RouterLink to="/admin/movies" class="action-card card-hover">
            <span class="material-symbols-rounded lead">movie_edit</span>
            <div>
              <h3>Manage Movies</h3>
              <p>Add and update movie information</p>
            </div>
            <span class="material-symbols-rounded arrow">arrow_forward</span>
          </RouterLink>

          <RouterLink to="/admin/payments" class="action-card card-hover">
            <span class="material-symbols-rounded lead">account_balance_wallet</span>
            <div>
              <h3>Review Payments</h3>
              <p>Approve or reject customer payments</p>
            </div>
            <span class="material-symbols-rounded arrow">arrow_forward</span>
          </RouterLink>

          <RouterLink to="/admin/scanner" class="action-card card-hover">
            <span class="material-symbols-rounded lead">qr_code_scanner</span>
            <div>
              <h3>Scan Tickets</h3>
              <p>Verify customer tickets at entry</p>
            </div>
            <span class="material-symbols-rounded arrow">arrow_forward</span>
          </RouterLink>

          <RouterLink to="/admin/vip-customers" class="action-card card-hover">
            <span class="material-symbols-rounded lead">workspace_premium</span>
            <div>
              <h3>Manage VIP Customers</h3>
              <p>View VIP customer names and unique identities</p>
            </div>
            <span class="material-symbols-rounded arrow">arrow_forward</span>
          </RouterLink>
        </div>
      </section>

      <!-- Recent Bookings -->
      <section class="block" aria-labelledby="recent-title">
        <div class="section-heading">
          <h2 id="recent-title">Recent Bookings</h2>
          <p>Latest customer booking activity</p>
        </div>

        <div v-if="recentBookings.length === 0" class="empty-state">
          <span class="material-symbols-rounded">confirmation_number</span>
          <p>No bookings found yet.</p>
        </div>

        <div v-else class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Booking Reference</th>
                <th>Total Amount</th>
                <th>Status</th>
                <th>Created</th>
              </tr>
            </thead>

            <TransitionGroup name="list" tag="tbody">
              <tr v-for="booking in recentBookings" :key="booking.id">
                <td class="booking-reference">{{ booking.booking_reference }}</td>
                <td>${{ formatMoney(booking.total_amount) }}</td>
                <td>
                  <span class="badge" :class="booking.status">
                    {{ booking.status.replaceAll('_', ' ') }}
                  </span>
                </td>
                <td>{{ formatDate(booking.created_at) }}</td>
              </tr>
            </TransitionGroup>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { supabase } from '../../services/supabase'

const loading = ref(true)
const errorMessage = ref('')

const stats = ref({
  totalBookings: 0,
  confirmedBookings: 0,
  pendingPayments: 0,
  revenue: 0,
  totalMovies: 0,
  upcomingShowtimes: 0,
  completedRefunds: 0,
  totalCustomers: 0,
  vipCustomers: 0
})

const recentBookings = ref([])

async function loadDashboard() {
  loading.value = true
  errorMessage.value = ''

  try {
    const now = new Date().toISOString()

    const [
      bookingsResult,
      confirmedResult,
      pendingPaymentsResult,
      revenueResult,
      moviesResult,
      showtimesResult,
      refundsResult,
      customersResult,
      vipMembershipsResult,
      recentBookingsResult
    ] = await Promise.all([
      supabase
        .from('bookings')
        .select('id', { count: 'exact', head: true }),

      supabase
        .from('bookings')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'confirmed'),

      supabase
        .from('payments')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'submitted'),

      supabase
        .from('payments')
        .select('amount')
        .eq('status', 'approved'),

      supabase
        .from('movies')
        .select('id', { count: 'exact', head: true }),

      supabase
        .from('showtimes')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'scheduled')
        .gt('starts_at', now),

      supabase
        .from('refunds')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'completed'),

      supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'customer'),

      // Currently active VIP memberships
      supabase
        .from('vip_memberships')
        .select('user_id')
        .eq('status', 'active')
        .lte('starts_at', now)
        .gt('expires_at', now),

      supabase
        .from('bookings')
        .select('id, booking_reference, total_amount, status, created_at')
        .order('created_at', { ascending: false })
        .limit(5)
    ])

    const results = [
      bookingsResult,
      confirmedResult,
      pendingPaymentsResult,
      revenueResult,
      moviesResult,
      showtimesResult,
      refundsResult,
      customersResult,
      vipMembershipsResult,
      recentBookingsResult
    ]

    const failedResult = results.find(result => result.error)

    if (failedResult) {
      throw failedResult.error
    }

    const approvedRevenue = (revenueResult.data || []).reduce(
      (total, payment) => total + Number(payment.amount || 0),
      0
    )

    // Count unique customers, not membership records.
    const uniqueVIPCustomers = new Set(
      (vipMembershipsResult.data || []).map(
        membership => membership.user_id
      )
    )

    stats.value = {
      totalBookings: bookingsResult.count || 0,
      confirmedBookings: confirmedResult.count || 0,
      pendingPayments: pendingPaymentsResult.count || 0,
      revenue: approvedRevenue,
      totalMovies: moviesResult.count || 0,
      upcomingShowtimes: showtimesResult.count || 0,
      completedRefunds: refundsResult.count || 0,
      totalCustomers: customersResult.count || 0,
      vipCustomers: uniqueVIPCustomers.size
    }

    recentBookings.value = recentBookingsResult.data || []

  } catch (error) {
    console.error('Dashboard loading error:', error)
    errorMessage.value =
      error.message || 'Something went wrong while loading dashboard data.'
  } finally {
    loading.value = false
  }
}

function formatMoney(value) {
  return Number(value || 0).toFixed(2)
}

function formatDate(value) {
  if (!value) return '—'

  return new Date(value).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

onMounted(loadDashboard)
</script>

<style scoped>
.admin-dashboard {
  display: grid;
  gap: 8px;
}

.block {
  display: grid;
  gap: 16px;
  margin-bottom: 24px;
}

.section-heading p {
  margin-top: 2px;
  font-size: 0.88rem;
  color: var(--text-2);
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
}

.stat-card {
  display: grid;
  gap: 4px;
  padding: 20px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  transition: transform var(--t-base) var(--ease), box-shadow var(--t-base) var(--ease);
}

.stat-card:hover {
  transform: translateY(-3px);
  box-shadow: var(--shadow-md);
}

.stat-card p {
  font-size: 0.85rem;
  color: var(--text-2);
}

.stat-card h3 {
  font-size: 1.85rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.stat-description {
  font-size: 0.76rem;
  color: var(--text-3);
}

.stat-icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-bottom: 10px;
  border-radius: 13px;
}

.stat-icon.azure {
  color: var(--azure);
  background: var(--azure-soft);
}

.stat-icon.violet {
  color: var(--violet-ink);
  background: var(--violet);
}

.stat-icon.green {
  color: var(--success);
  background: var(--success-bg);
}

.stat-icon.amber {
  color: var(--warning);
  background: var(--warning-bg);
}

.actions-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
}

.action-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  transition: transform var(--t-base) var(--ease), box-shadow var(--t-base) var(--ease), border-color var(--t-base);
}

.action-card:hover {
  transform: translateY(-3px);
  box-shadow: var(--shadow-md);
  border-color: var(--azure);
}

.action-card div {
  flex: 1;
  min-width: 0;
}

.action-card p {
  font-size: 0.82rem;
  color: var(--text-2);
}

.lead {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  color: #fff;
  background: var(--azure);
  border-radius: 14px;
}

.arrow {
  color: var(--text-3);
  transition: transform var(--t-base) var(--ease), color var(--t-base);
}

.action-card:hover .arrow {
  color: var(--azure);
  transform: translateX(4px);
}

.booking-reference {
  font-weight: 600;
  color: var(--azure);
}

.alert p {
  margin: 2px 0 10px;
}

.stat-skeleton {
  height: 160px;
  border-radius: var(--radius-lg);
}

.table-skeleton {
  height: 280px;
  margin-top: 24px;
  border-radius: var(--radius-lg);
}

.spinning {
  animation: spin 0.9s linear infinite;
}

@media (max-width: 560px) {
  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .stat-card {
    padding: 16px;
  }

  .stat-card h3 {
    font-size: 1.5rem;
  }
}
</style>
