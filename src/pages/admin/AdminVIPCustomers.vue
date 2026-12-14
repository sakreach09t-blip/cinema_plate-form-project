
<template>
  <div class="vip-customers-page">
    <!-- Page Header -->
    <header class="page-header">
      <div>
        <span class="eyebrow">Cinema management</span>
        <h1>VIP Customers</h1>
        <p class="subtitle">
          View and manage CineMax VIP membership accounts.
        </p>
      </div>

      <RouterLink to="/admin" class="btn-glass">
        <span class="material-symbols-rounded">arrow_back</span>
        Dashboard
      </RouterLink>
    </header>

    <!-- Summary -->
    <section class="summary-card">
      <div class="summary-icon">
        <span class="material-symbols-rounded">workspace_premium</span>
      </div>

      <div>
        <p>Total VIP Customers</p>
        <h2>{{ activeVIPCount }}</h2>
        <span>Currently active VIP customers</span>
      </div>
    </section>

    <!-- Customer List -->
    <section class="customer-section">
      <div class="section-heading">
        <div>
          <h2>Membership Accounts</h2>
          <p>Search and view VIP customer information.</p>
        </div>

        <button
          type="button"
          class="btn-glass"
          :disabled="isLoading"
          @click="loadCustomers"
        >
          <span class="material-symbols-rounded">refresh</span>
          {{ isLoading ? 'Loading...' : 'Refresh' }}
        </button>
      </div>

      <!-- Search -->
      <div class="search-box">
        <span class="material-symbols-rounded">search</span>
        <input
          v-model="searchQuery"
          type="search"
          placeholder="Search name, email, or customer ID..."
          aria-label="Search VIP customers"
        />
      </div>

      <!-- Table -->
      <div class="table-wrap">
        <div v-if="isLoading" class="empty-state">
          <p>Loading VIP customer records...</p>
        </div>

        <div v-else-if="loadError" class="empty-state">
          <span class="material-symbols-rounded">error</span>
          <h3>Unable to load VIP customers</h3>
          <p>{{ loadError }}</p>
          <button type="button" class="btn-glass" @click="loadCustomers">
            Try Again
          </button>
        </div>

        <table v-else>
          <thead>
            <tr>
              <th>Customer</th>
              <th>Customer ID</th>
              <th>Membership</th>
              <th>Started Date</th>
              <th>Expiration Date</th>
            </tr>
          </thead>

          <tbody v-if="filteredCustomers.length">
            <tr
              v-for="customer in filteredCustomers"
              :key="customer.id"
            >
              <td>
                <div class="customer-info">
                  <strong>{{ customer.name }}</strong>
                  <span>{{ customer.email }}</span>
                </div>
              </td>

              <td class="customer-id">{{ customer.id }}</td>

              <td>
                <span
                  class="membership-badge"
                  :class="`status-${customer.status.toLowerCase()}`"
                >
                  {{ customer.status }}
                </span>
              </td>

              <td>{{ formatDate(customer.startedAt) }}</td>
              <td>{{ formatDate(customer.expiresAt) }}</td>
            </tr>
          </tbody>
        </table>

        <!-- Empty State -->
        <div
          v-if="!isLoading && !loadError && !filteredCustomers.length"
          class="empty-state"
        >
          <span class="material-symbols-rounded">
            workspace_premium
          </span>

          <h3>No VIP customers to display</h3>
          <p>
            {{ searchQuery
              ? 'No customers match your search.'
              : 'VIP membership records will appear here when available.'
            }}
          </p>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { supabase } from '../../services/supabase'

const customers = ref([])
const searchQuery = ref('')
const isLoading = ref(false)
const loadError = ref('')

const filteredCustomers = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()

  if (!query) return customers.value

  return customers.value.filter(customer =>
    customer.name?.toLowerCase().includes(query) ||
    customer.email?.toLowerCase().includes(query) ||
    customer.id?.toLowerCase().includes(query)
  )
})

// Count only customers whose latest membership is currently active.
const activeVIPCount = computed(() =>
  customers.value.filter(
    customer => customer.status.toLowerCase() === 'active'
  ).length
)

async function loadCustomers() {
  isLoading.value = true
  loadError.value = ''

  try {
    const { data, error } = await supabase.rpc('get_admin_vip_customers')

    if (error) throw error

    customers.value = (data || []).map(item => {
      const membershipStatus = String(item.membership_status || 'Unknown')

      return {
        id: item.customer_id,
        name: item.customer_name || 'Unnamed customer',
        email: item.customer_email || 'No email available',
        status:
          membershipStatus.charAt(0).toUpperCase() +
          membershipStatus.slice(1).toLowerCase(),
        startedAt: item.started_at,
        expiresAt: item.expires_at
      }
    })
  } catch (error) {
    console.error('Unable to load VIP customers:', error)
    loadError.value =
      error.message || 'Unable to retrieve VIP customer records.'
    customers.value = []
  } finally {
    isLoading.value = false
  }
}

function formatDate(value) {
  if (!value) return '—'

  const date = new Date(value)

  if (!Number.isFinite(date.getTime())) return '—'

  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })
}

onMounted(loadCustomers)
</script>

<style scoped>
.vip-customers-page {
  display: grid;
  gap: 24px;
}

.summary-card {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 22px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.summary-icon {
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  color: var(--violet-ink);
  background: var(--violet);
  border-radius: 16px;
}

.summary-icon span {
  font-size: 22px;
}

.summary-card p {
  color: var(--text-2);
  font-size: 0.85rem;
}

.summary-card h2 {
  margin: 3px 0;
  font-size: 1.8rem;
  font-weight: 700;
}

.summary-card > div:last-child > span:last-child {
  color: var(--text-3);
  font-size: 0.76rem;
}

.customer-section {
  display: grid;
  gap: 18px;
}

.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.section-heading p {
  margin-top: 3px;
  color: var(--text-2);
  font-size: 0.88rem;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 520px;
  padding: 0 14px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
}

.search-box > span {
  color: var(--text-3);
}

.search-box input {
  width: 100%;
  min-height: 48px;
  color: var(--text);
  background: transparent;
  border: none;
  outline: none;
  font: inherit;
}

.table-wrap {
  overflow-x: auto;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
}

table {
  width: 100%;
  min-width: 760px;
  border-collapse: collapse;
  text-align: left;
}

th,
td {
  padding: 16px;
  border-bottom: 1px solid var(--border);
}

th {
  color: var(--text-2);
  background: var(--surface-2);
  font-size: 0.78rem;
  font-weight: 600;
}

td {
  font-size: 0.85rem;
}

.customer-info {
  display: grid;
  gap: 4px;
}

.customer-info span {
  color: var(--text-2);
  font-size: 0.78rem;
}

.customer-id {
  max-width: 180px;
  overflow-wrap: anywhere;
  color: var(--text-2);
  font-size: 0.76rem;
}

.membership-badge {
  display: inline-flex;
  padding: 5px 10px;
  color: var(--success);
  background: var(--success-bg);
  border-radius: var(--radius-pill);
  font-size: 0.75rem;
  font-weight: 600;
}

.membership-badge.status-active {
  color: var(--success);
  background: var(--success-bg);
}

.membership-badge.status-expired,
.membership-badge.status-cancelled {
  color: var(--text-2);
  background: var(--surface-2);
}

.membership-badge.status-scheduled {
  color: var(--azure);
  background: var(--azure-soft);
}

.empty-state {
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: 55px 20px;
  text-align: center;
}

.empty-state > span {
  color: var(--text-3);
  font-size: 42px;
}

.empty-state h3 {
  font-size: 1rem;
}

.empty-state p {
  color: var(--text-2);
  font-size: 0.85rem;
}

@media (max-width: 600px) {
  .summary-card {
    padding: 16px;
  }

  .search-box {
    max-width: none;
  }
}
</style>
