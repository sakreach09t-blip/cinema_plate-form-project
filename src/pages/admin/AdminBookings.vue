<template>
  <div class="admin-bookings">
    <header class="page-header">
      <div>
        <span class="eyebrow">Cinema management</span>
        <h1>Booking Management</h1>
        <p class="subtitle">Search and manage customer booking records.</p>
      </div>
      <button type="button" class="btn-glass" :disabled="loading" @click="loadBookings">
        <span class="material-symbols-rounded" :class="{ spinning: loading }">refresh</span>
        Refresh
      </button>
    </header>

    <section class="summary-card">
      <div>
        <span>Total Bookings</span>
        <h2>{{ bookings.length }}</h2>
      </div>
      <span class="material-symbols-rounded summary-icon">confirmation_number</span>
    </section>

    <section class="panel">
      <div class="panel-header">
        <h2>All Bookings</h2>
        <p>{{ filteredBookings.length }} records found</p>
      </div>

      <div class="filters">
        <div class="search-box">
          <span class="material-symbols-rounded">search</span>
          <input v-model="searchQuery" type="search" placeholder="Search reference, customer or movie..."
            aria-label="Search bookings" />
        </div>
        <select v-model="selectedStatus" aria-label="Filter by status">
          <option v-for="status in statuses" :key="status" :value="status">
            {{ status === 'all' ? 'All Statuses' : statusLabel(status) }}
          </option>
        </select>
      </div>

      <div v-if="loading && bookings.length === 0" class="skeleton-stack" aria-busy="true">
        <div v-for="n in 5" :key="n" class="skeleton row-skeleton"></div>
      </div>

      <div v-else-if="errorMessage" class="alert error" role="alert">
        <span class="material-symbols-rounded">error</span>
        <div>
          {{ errorMessage }}
          <button type="button" class="btn-secondary btn-sm retry" @click="loadBookings">Try again</button>
        </div>
      </div>

      <div v-else-if="filteredBookings.length === 0" class="empty-state">
        <span class="material-symbols-rounded">search_off</span>
        <p>No bookings found.</p>
      </div>

      <div v-else class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Booking Reference</th>
              <th>Customer</th>
              <th>Movie</th>
              <th>Showtime</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <TransitionGroup name="list" tag="tbody">
            <tr v-for="booking in filteredBookings" :key="booking.id">
              <td class="reference">{{ booking.booking_reference }}</td>
              <td>
                <strong>{{ booking.customer_name }}</strong>
                <small>{{ booking.customer_phone }}</small>
              </td>
              <td>{{ booking.movie_title }}</td>
              <td>{{ formatDate(booking.showtime_date) }}</td>
              <td class="amount">{{ formatMoney(booking.total_amount) }}</td>
              <td><span class="badge" :class="booking.status">{{ statusLabel(booking.status) }}</span></td>
              <td>
                <button type="button" class="btn-glass btn-sm" @click="openDetails(booking)">
                  <span class="material-symbols-rounded icon-sm">visibility</span>
                  View
                </button>
              </td>
            </tr>
          </TransitionGroup>
        </table>
      </div>
    </section>

    <!-- Booking Details -->
    <Teleport to="body">
      <Transition name="modal">
        <div v-if="selectedBooking" class="modal-backdrop" @click.self="closeDetails">
          <section class="modal details-modal" role="dialog" aria-modal="true" aria-label="Booking details">
            <header>
              <div>
                <span class="eyebrow">Booking details</span>
                <h2>{{ selectedBooking.booking_reference }}</h2>
              </div>
              <button type="button" class="icon-btn" aria-label="Close details" @click="closeDetails">
                <span class="material-symbols-rounded">close</span>
              </button>
            </header>

            <div class="detail-content">
              <div class="detail-row"><span>Customer</span><strong>{{ selectedBooking.customer_name }}</strong></div>
              <div class="detail-row"><span>Phone</span><strong>{{ selectedBooking.customer_phone }}</strong></div>
              <div class="detail-row"><span>Movie</span><strong>{{ selectedBooking.movie_title }}</strong></div>
              <div class="detail-row"><span>Cinema Hall</span><strong>{{ selectedBooking.hall_name }}</strong></div>
              <div class="detail-row"><span>Showtime</span><strong>{{ formatDate(selectedBooking.showtime_date)
                  }}</strong></div>
              <div class="detail-row"><span>Seats</span><strong>{{ selectedBooking.seats.join(', ') || 'No seats'
                  }}</strong></div>
              <div class="detail-row"><span>Booking Date</span><strong>{{ formatDate(selectedBooking.created_at)
                  }}</strong></div>
              <div class="detail-row"><span>Payment Method</span><strong>{{ selectedBooking.payment?.payment_method ||
                  'Not submitted' }}</strong></div>
              <div class="detail-row"><span>Transaction Reference</span><strong>{{
                selectedBooking.payment?.transaction_reference || 'Not available' }}</strong></div>
              <div class="detail-row"><span>Payment Status</span><strong>{{ statusLabel(selectedBooking.payment?.status
                || 'not_submitted') }}</strong></div>
              <div class="detail-row">
                <span>Checked In</span>
                <strong>{{ selectedBooking.checked_in_at ? formatDate(selectedBooking.checked_in_at) : 'Not checked in'
                  }}</strong>
              </div>
              <div class="detail-total">
                <span>Total Amount</span>
                <strong>{{ formatMoney(selectedBooking.total_amount) }}</strong>
              </div>
            </div>

            <button type="button" class="btn-primary done-button" @click="closeDetails">Close Details</button>
          </section>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { supabase } from '../../services/supabase'

const bookings = ref([])
const loading = ref(true)
const errorMessage = ref('')
const searchQuery = ref('')
const selectedStatus = ref('all')
const selectedBooking = ref(null)

const statuses = [
  'all',
  'pending_payment',
  'payment_submitted',
  'confirmed',
  'cancelled',
  'expired'
]

const filteredBookings = computed(() => {
  return bookings.value.filter((booking) => {
    const query = searchQuery.value.toLowerCase().trim()

    const matchesSearch =
      !query ||
      booking.booking_reference?.toLowerCase().includes(query) ||
      booking.customer_name?.toLowerCase().includes(query) ||
      booking.movie_title?.toLowerCase().includes(query)

    const matchesStatus =
      selectedStatus.value === 'all' ||
      booking.status === selectedStatus.value

    return matchesSearch && matchesStatus
  })
})

function formatDate(value) {
  if (!value) return 'Not available'

  return new Date(value).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function formatMoney(value) {
  return `$${Number(value || 0).toFixed(2)}`
}

function statusLabel(status) {
  return (status || 'unknown')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, char => char.toUpperCase())
}

async function loadBookings() {
  loading.value = true
  errorMessage.value = ''

  try {
    // 1. Get all bookings
    const { data: bookingData, error: bookingError } =
      await supabase
        .from('bookings')
        .select('*')
        .order('created_at', { ascending: false })

    if (bookingError) throw bookingError

    if (!bookingData?.length) {
      bookings.value = []
      return
    }

    const unique = (values) => [...new Set(values.filter(Boolean))]

    const bookingIds = bookingData.map(b => b.id)
    const customerIds = unique(bookingData.map(b => b.customer_id))
    const showtimeIds = unique(bookingData.map(b => b.showtime_id))

    // 2. Fetch related records
    const [
      profileResult,
      showtimeResult,
      seatResult,
      paymentResult
    ] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, full_name, phone')
        .in('id', customerIds),

      supabase
        .from('showtimes')
        .select('id, movie_id, hall_id, starts_at, ends_at, base_price')
        .in('id', showtimeIds),

      supabase
        .from('booking_seats')
        .select('booking_id, seat_id, price, status')
        .in('booking_id', bookingIds),

      supabase
        .from('payments')
        .select('booking_id, payment_method, amount, transaction_reference, status, verified_at')
        .in('booking_id', bookingIds)
    ])

    if (profileResult.error) throw profileResult.error
    if (showtimeResult.error) throw showtimeResult.error
    if (seatResult.error) throw seatResult.error
    if (paymentResult.error) throw paymentResult.error

    const profiles = profileResult.data || []
    const showtimes = showtimeResult.data || []
    const bookingSeats = seatResult.data || []
    const payments = paymentResult.data || []

    const movieIds = unique(showtimes.map(s => s.movie_id))
    const hallIds = unique(showtimes.map(s => s.hall_id))
    const seatIds = unique(bookingSeats.map(s => s.seat_id))

    // 3. Fetch movies, halls and seat information
    const [movieResult, hallResult, seatInfoResult] =
      await Promise.all([
        movieIds.length
          ? supabase
            .from('movies')
            .select('id, title, poster_url')
            .in('id', movieIds)
          : Promise.resolve({ data: [], error: null }),

        hallIds.length
          ? supabase
            .from('cinema_halls')
            .select('id, name')
            .in('id', hallIds)
          : Promise.resolve({ data: [], error: null }),

        seatIds.length
          ? supabase
            .from('seats')
            .select('id, row_label, seat_number')
            .in('id', seatIds)
          : Promise.resolve({ data: [], error: null })
      ])

    if (movieResult.error) throw movieResult.error
    if (hallResult.error) throw hallResult.error
    if (seatInfoResult.error) throw seatInfoResult.error

    const movies = movieResult.data || []
    const halls = hallResult.data || []
    const seatInfo = seatInfoResult.data || []

    // 4. Create lookup maps
    const profileMap = new Map(profiles.map(p => [p.id, p]))
    const showtimeMap = new Map(showtimes.map(s => [s.id, s]))
    const movieMap = new Map(movies.map(m => [m.id, m]))
    const hallMap = new Map(halls.map(h => [h.id, h]))
    const seatMap = new Map(seatInfo.map(s => [s.id, s]))

    // 5. Combine all booking information
    bookings.value = bookingData.map(booking => {
      const showtime = showtimeMap.get(booking.showtime_id)
      const movie = showtime
        ? movieMap.get(showtime.movie_id)
        : null

      const hall = showtime
        ? hallMap.get(showtime.hall_id)
        : null

      const customer = profileMap.get(booking.customer_id)

      const seats = bookingSeats
        .filter(s => s.booking_id === booking.id)
        .map(s => {
          const seat = seatMap.get(s.seat_id)

          return seat
            ? `${seat.row_label}${seat.seat_number}`
            : 'Unknown seat'
        })

      const payment = payments
        .filter(p => p.booking_id === booking.id)
        .sort((a, b) =>
          new Date(b.verified_at || 0) -
          new Date(a.verified_at || 0)
        )[0] || null

      return {
        ...booking,
        customer_name: customer?.full_name || 'Unknown customer',
        customer_phone: customer?.phone || 'Not provided',
        movie_title: movie?.title || 'Unknown movie',
        poster_url: movie?.poster_url || '',
        hall_name: hall?.name || 'Unknown hall',
        showtime_date: showtime?.starts_at,
        seats,
        payment
      }
    })

  } catch (error) {
    console.error('Admin bookings error:', error)
    errorMessage.value =
      error.message || 'Failed to load bookings.'
  } finally {
    loading.value = false
  }
}

function openDetails(booking) {
  selectedBooking.value = booking
}

function closeDetails() {
  selectedBooking.value = null
}

onMounted(loadBookings)
</script>

<style scoped>
.admin-bookings {
  display: grid;
  gap: 20px;
}

.summary-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 22px 26px;
  color: #fff;
  background: var(--azure);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-azure);
}

.summary-card span:first-child {
  font-size: 0.85rem;
  opacity: 0.85;
}

.summary-card h2 {
  font-size: 2.2rem;
  line-height: 1.1;
}

.summary-icon {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  font-size: 28px;
  color: var(--azure);
  background: var(--violet);
  border-radius: 16px;
}

.panel {
  display: grid;
  gap: 18px;
  padding: 24px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  min-width: 0;
}

.panel-header p {
  font-size: 0.86rem;
  color: var(--text-2);
}

.filters {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 220px;
  gap: 12px;
}

.search-box {
  position: relative;
}

.search-box .material-symbols-rounded {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-3);
  pointer-events: none;
}

.search-box input {
  padding-left: 44px;
}

.table-wrap {
  box-shadow: none;
}

.table-wrap table {
  min-width: 860px;
}

.reference {
  font-weight: 600;
  color: var(--azure);
}

td small {
  display: block;
  color: var(--text-2);
  font-size: 0.78rem;
}

.amount {
  font-weight: 600;
}

.skeleton-stack {
  display: grid;
  gap: 10px;
}

.row-skeleton {
  height: 54px;
}

.retry {
  margin-left: 8px;
}

.spinning {
  animation: spin 0.9s linear infinite;
}

/* Details modal */
.details-modal {
  display: grid;
  gap: 20px;
  padding: 24px;
  width: min(520px, 100%);
}

.details-modal header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.details-modal h2 {
  overflow-wrap: anywhere;
}

.detail-content {
  display: grid;
}

.detail-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding: 11px 0;
  border-bottom: 1px solid var(--border);
}

.detail-row span {
  font-size: 0.84rem;
  color: var(--text-2);
  flex-shrink: 0;
}

.detail-row strong {
  text-align: right;
  font-size: 0.9rem;
  overflow-wrap: anywhere;
}

.detail-total {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
  padding: 14px 16px;
  background: var(--azure-soft);
  border-radius: var(--radius-md);
}

.detail-total strong {
  font-size: 1.2rem;
  color: var(--azure);
}

.done-button {
  width: 100%;
}

@media (max-width: 640px) {
  .panel {
    padding: 18px 16px;
  }

  .filters {
    grid-template-columns: 1fr;
  }

  .details-modal {
    padding: 20px 16px;
  }

  .detail-row {
    flex-direction: column;
    gap: 2px;
  }

  .detail-row strong {
    text-align: left;
  }
}
</style>
