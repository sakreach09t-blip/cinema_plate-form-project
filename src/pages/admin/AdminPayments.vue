<template>
  <div class="admin-payments">
    <header class="page-header">
      <div>
        <span class="eyebrow">Cinema management</span>
        <h1>Payment Verification</h1>
        <p class="subtitle">Review and verify customer payments.</p>
      </div>
      <button type="button" class="btn-glass" :disabled="loading" @click="loadPayments">
        <span class="material-symbols-rounded" :class="{ spinning: loading }">refresh</span>
        {{ loading ? 'Refreshing...' : 'Refresh' }}
      </button>
    </header>

    <section class="stats-grid">
      <article class="stat-card">
        <span class="stat-icon amber"><span class="material-symbols-rounded">pending_actions</span></span>
        <div><span>Pending payments</span><strong>{{ pendingCount }}</strong></div>
      </article>
      <article class="stat-card">
        <span class="stat-icon green"><span class="material-symbols-rounded">check_circle</span></span>
        <div><span>Approved</span><strong>{{ approvedCount }}</strong></div>
      </article>
      <article class="stat-card">
        <span class="stat-icon red"><span class="material-symbols-rounded">cancel</span></span>
        <div><span>Rejected</span><strong>{{ rejectedCount }}</strong></div>
      </article>
    </section>

    <section class="panel">
      <div class="section-header">
        <h2>Payment submissions</h2>
        <p>Review transaction details and uploaded payment proof.</p>
      </div>

      <div class="filters" role="tablist" aria-label="Filter payments">
        <button v-for="filter in filters" :key="filter.value" type="button" role="tab"
          :aria-selected="activeFilter === filter.value" :class="{ active: activeFilter === filter.value }"
          @click="activeFilter = filter.value">
          {{ filter.label }}
        </button>
      </div>

      <div v-if="loading && payments.length === 0" class="skeleton-stack" aria-busy="true">
        <div v-for="n in 4" :key="n" class="skeleton row-skeleton"></div>
      </div>

      <div v-else-if="errorMessage" class="alert error" role="alert">
        <span class="material-symbols-rounded">error</span>
        <div>
          {{ errorMessage }}
          <button type="button" class="btn-secondary btn-sm retry" @click="loadPayments">Try again</button>
        </div>
      </div>

      <div v-else-if="filteredPayments.length === 0" class="empty-state">
        <span class="material-symbols-rounded">receipt_long</span>
        <p>No {{ activeFilter === 'all' ? '' : activeFilter }} payments found.</p>
      </div>

      <div v-else class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Booking</th>
              <th>Customer</th>
              <th>Movie / Showtime</th>
              <th>Seats</th>
              <th>Amount</th>
              <th>Payment</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <TransitionGroup name="list" tag="tbody">
            <tr v-for="payment in filteredPayments" :key="payment.id">
              <td>
                <strong>{{ payment.booking?.booking_reference || payment.booking_id.slice(0, 8) }}</strong>
                <small>{{ payment.id.slice(0, 8) }}</small>
              </td>
              <td>
                <strong>{{ payment.customer?.full_name || 'Customer' }}</strong>
                <small>{{ payment.customer?.phone || 'No phone' }}</small>
              </td>
              <td>
                <strong>{{ payment.movie?.title || 'Movie unavailable' }}</strong>
                <small>{{ formatDate(payment.showtime?.starts_at) }}</small>
              </td>
              <td>{{ payment.seats || 'Unavailable' }}</td>
              <td class="amount">${{ Number(payment.amount).toFixed(2) }}</td>
              <td>
                <strong>{{ payment.payment_method }}</strong>
                <small>{{ payment.transaction_reference || 'No reference' }}</small>
              </td>
              <td><span class="badge" :class="payment.status">{{ payment.status }}</span></td>
              <td>
                <button type="button" class="btn-glass btn-sm" @click="openPayment(payment)">
                  <span class="material-symbols-rounded icon-sm">fact_check</span>
                  Review
                </button>
              </td>
            </tr>
          </TransitionGroup>
        </table>
      </div>
    </section>

    <!-- Payment review modal -->
    <Teleport to="body">
      <Transition name="modal">
        <div v-if="selectedPayment" class="modal-backdrop" @click.self="closePayment">
          <section class="modal review-modal" role="dialog" aria-modal="true" aria-label="Payment review">
            <header class="modal-header">
              <div>
                <span class="eyebrow">Payment review</span>
                <h2>Verify transaction</h2>
              </div>
              <button type="button" class="icon-btn" aria-label="Close review" @click="closePayment">
                <span class="material-symbols-rounded">close</span>
              </button>
            </header>

            <div class="review-details">
              <div><span>Booking reference</span><strong>{{ selectedPayment.booking?.booking_reference ||
                  selectedPayment.booking_id }}</strong></div>
              <div><span>Customer</span><strong>{{ selectedPayment.customer?.full_name || 'Customer' }}</strong></div>
              <div><span>Movie</span><strong>{{ selectedPayment.movie?.title || 'Unavailable' }}</strong></div>
              <div><span>Showtime</span><strong>{{ formatDate(selectedPayment.showtime?.starts_at) }}</strong></div>
              <div><span>Selected seats</span><strong>{{ selectedPayment.seats || 'Unavailable' }}</strong></div>
              <div><span>Payment method</span><strong>{{ selectedPayment.payment_method }}</strong></div>
              <div><span>Transaction reference</span><strong>{{ selectedPayment.transaction_reference || 'Not provided'
                  }}</strong></div>
              <div><span>Payment amount</span><strong class="amount">${{ Number(selectedPayment.amount).toFixed(2)
                  }}</strong></div>
            </div>

            <div class="proof-section">
              <h3>Payment screenshot</h3>
              <div v-if="proofLoading" class="skeleton proof-skeleton" aria-busy="true"></div>
              <div v-else-if="proofError" class="alert error">
                <span class="material-symbols-rounded">error</span>{{ proofError }}
              </div>
              <a v-else-if="proofUrl" :href="proofUrl" target="_blank" rel="noopener noreferrer" class="proof-link">
                <img :src="proofUrl" alt="Customer payment proof" />
                <span>
                  Open full image
                  <span class="material-symbols-rounded icon-sm">open_in_new</span>
                </span>
              </a>
              <p v-else class="empty-note">
                <span class="material-symbols-rounded icon-sm">image_not_supported</span>
                No payment screenshot was uploaded.
              </p>
            </div>

            <div v-if="selectedPayment.status === 'submitted'" class="decision-section">
              <div class="field">
                <label for="admin-note">
                  Admin note
                  <span v-if="decision === 'reject'">(required for rejection)</span>
                </label>
                <textarea id="admin-note" v-model="adminNote" rows="3"
                  placeholder="Enter a verification note or rejection reason..."></textarea>
              </div>

              <p v-if="actionError" class="alert error" role="alert">
                <span class="material-symbols-rounded">error</span>{{ actionError }}
              </p>

              <div class="decision-buttons">
                <button type="button" class="btn-danger" :disabled="processing" @click="rejectPayment">
                  <span class="material-symbols-rounded icon-sm">close</span>
                  Reject payment
                </button>
                <button type="button" class="btn-primary" :disabled="processing" @click="approvePayment">
                  <span class="material-symbols-rounded icon-sm">check</span>
                  {{ processing ? 'Processing...' : 'Approve payment' }}
                </button>
              </div>
            </div>

            <div v-else class="alert info processed-message">
              <span class="material-symbols-rounded">info</span>
              <div>
                This payment has already been {{ selectedPayment.status }}.
                <p v-if="selectedPayment.admin_note">Admin note: {{ selectedPayment.admin_note }}</p>
              </div>
            </div>
          </section>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { supabase } from '../../services/supabase'


const payments = ref([])
const loading = ref(false)
const errorMessage = ref('')

const selectedPayment = ref(null)
const proofUrl = ref('')
const proofLoading = ref(false)
const proofError = ref('')

const adminNote = ref('')
const processing = ref(false)
const actionError = ref('')
const decision = ref('')

const activeFilter = ref('submitted')

const filters = [
  { label: 'Pending', value: 'submitted' },
  { label: 'Approved', value: 'approved' },
  { label: 'Rejected', value: 'rejected' },
  { label: 'All', value: 'all' }
]

const pendingCount = computed(
  () => payments.value.filter(p => p.status === 'submitted').length
)

const approvedCount = computed(
  () => payments.value.filter(p => p.status === 'approved').length
)

const rejectedCount = computed(
  () => payments.value.filter(p => p.status === 'rejected').length
)

const filteredPayments = computed(() => {
  if (activeFilter.value === 'all') return payments.value

  return payments.value.filter(
    payment => payment.status === activeFilter.value
  )
})

function unique(values) {
  return [...new Set(values.filter(Boolean))]
}

function formatDate(value) {
  if (!value) return 'Showtime unavailable'

  return new Date(value).toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })
}

async function loadPayments() {
  loading.value = true
  errorMessage.value = ''

  try {
    const { data: paymentRows, error: paymentError } = await supabase
      .from('payments')
      .select('id, booking_id, amount, payment_method, transaction_reference, proof_image_url, status, admin_note, created_at')
      .order('created_at', { ascending: false })

    if (paymentError) throw paymentError

    if (!paymentRows?.length) {
      payments.value = []
      return
    }

    const bookingIds = unique(paymentRows.map(p => p.booking_id))

    const { data: bookingRows, error: bookingError } = await supabase
      .from('bookings')
      .select('id, customer_id, showtime_id, booking_reference')
      .in('id', bookingIds)

    if (bookingError) throw bookingError

    const bookings = bookingRows || []

    const customerIds = unique(bookings.map(b => b.customer_id))
    const showtimeIds = unique(bookings.map(b => b.showtime_id))

    const [profileResult, showtimeResult, bookingSeatResult] =
      await Promise.all([
        customerIds.length
          ? supabase.from('profiles').select('id, full_name, phone').in('id', customerIds)
          : Promise.resolve({ data: [], error: null }),

        showtimeIds.length
          ? supabase.from('showtimes').select('id, movie_id, hall_id, starts_at').in('id', showtimeIds)
          : Promise.resolve({ data: [], error: null }),

        supabase.from('booking_seats').select('booking_id, seat_id').in('booking_id', bookingIds)
      ])

    if (profileResult.error) throw profileResult.error
    if (showtimeResult.error) throw showtimeResult.error
    if (bookingSeatResult.error) throw bookingSeatResult.error

    const showtimes = showtimeResult.data || []
    const movieIds = unique(showtimes.map(s => s.movie_id))
    const hallIds = unique(showtimes.map(s => s.hall_id))

    const [movieResult, hallResult] = await Promise.all([
      movieIds.length
        ? supabase.from('movies').select('id, title').in('id', movieIds)
        : Promise.resolve({ data: [], error: null }),

      hallIds.length
        ? supabase.from('cinema_halls').select('id').in('id', hallIds)
        : Promise.resolve({ data: [], error: null })
    ])

    if (movieResult.error) throw movieResult.error
    if (hallResult.error) throw hallResult.error

    const bookingSeatRows = bookingSeatResult.data || []
    const seatIds = unique(bookingSeatRows.map(s => s.seat_id))

    const seatResult = seatIds.length
      ? await supabase.from('seats').select('id, row_label, seat_number').in('id', seatIds)
      : { data: [], error: null }

    if (seatResult.error) throw seatResult.error

    const profileMap = Object.fromEntries(
      (profileResult.data || []).map(p => [p.id, p])
    )
    const bookingMap = Object.fromEntries(
      bookings.map(b => [b.id, b])
    )
    const showtimeMap = Object.fromEntries(
      showtimes.map(s => [s.id, s])
    )
    const movieMap = Object.fromEntries(
      (movieResult.data || []).map(m => [m.id, m])
    )
    const hallMap = Object.fromEntries(
      (hallResult.data || []).map(h => [h.id, h])
    )
    const seatMap = Object.fromEntries(
      (seatResult.data || []).map(s => [s.id, s])
    )

    const seatsByBooking = {}

    for (const bookingSeat of bookingSeatRows) {
      const seat = seatMap[bookingSeat.seat_id]
      if (!seat) continue

      if (!seatsByBooking[bookingSeat.booking_id]) {
        seatsByBooking[bookingSeat.booking_id] = []
      }

      seatsByBooking[bookingSeat.booking_id].push(
        `${seat.row_label}${seat.seat_number}`
      )
    }

    payments.value = paymentRows.map(payment => {
      const booking = bookingMap[payment.booking_id]
      const showtime = booking
        ? showtimeMap[booking.showtime_id]
        : null

      return {
        ...payment,
        booking,
        customer: booking ? profileMap[booking.customer_id] : null,
        showtime,
        movie: showtime ? movieMap[showtime.movie_id] : null,
        hall: showtime ? hallMap[showtime.hall_id] : null,
        seats: (seatsByBooking[payment.booking_id] || []).join(', ')
      }
    })
  } catch (error) {
    console.error('Payment loading error:', error)
    errorMessage.value = error.message || 'Unable to load payments.'
  } finally {
    loading.value = false
  }
}

async function openPayment(payment) {
  selectedPayment.value = payment
  adminNote.value = ''
  actionError.value = ''
  proofUrl.value = ''
  proofError.value = ''
  decision.value = ''

  const proofPath = typeof payment.proof_image_url === 'string'
    ? payment.proof_image_url.trim()
    : ''

  if (!proofPath) return

  proofLoading.value = true

  try {
    const { data, error } = await supabase.storage
      .from('payment-proofs')
      .createSignedUrl(proofPath, 300)

    if (error) throw error

    if (!data?.signedUrl) {
      throw new Error('Storage did not return a signed URL.')
    }

    proofUrl.value = data.signedUrl
  } catch (error) {
    console.error('Payment proof error:', error)
    proofError.value = error.message || 'Could not load payment proof.'
  } finally {
    proofLoading.value = false
  }
}

function closePayment() {
  if (processing.value) return

  selectedPayment.value = null
  proofUrl.value = ''
  adminNote.value = ''
  actionError.value = ''
}

async function approvePayment() {
  if (!selectedPayment.value || processing.value) return

  const confirmed = window.confirm(
    'Approve this payment and confirm the booking?'
  )

  if (!confirmed) return

  await processPayment('approve')
}

async function rejectPayment() {
  if (!selectedPayment.value || processing.value) return

  if (!adminNote.value.trim()) {
    actionError.value = 'Please enter a reason for rejecting this payment.'
    return
  }

  const confirmed = window.confirm(
    'Reject this payment? The booking will be cancelled and its seats released.'
  )

  if (!confirmed) return

  await processPayment('reject')
}

async function processPayment(action) {
  processing.value = true
  actionError.value = ''
  decision.value = action

  try {
    const rpcName = action === 'approve'
      ? 'approve_booking_payment'
      : 'reject_booking_payment'

    const { data, error } = await supabase.rpc(rpcName, {
      p_payment_id: selectedPayment.value.id,
      p_admin_note: adminNote.value.trim() || null
    })

    if (error) throw error

    console.log(`${action} booking result:`, data)

    const message = action === 'approve'
      ? 'Payment approved. Booking confirmed!'
      : 'Payment rejected. Booking cancelled and seats released.'

    alert(message)

    selectedPayment.value = null
    proofUrl.value = ''

    await loadPayments()
  } catch (error) {
    console.error('Payment processing error:', error)
    actionError.value = error.message || 'Payment action failed.'
  } finally {
    processing.value = false
    decision.value = ''
  }
}

onMounted(loadPayments)
</script>

<style scoped>
.admin-payments {
  display: grid;
  gap: 20px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 20px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.stat-card>div {
  display: grid;
}

.stat-card>div span {
  font-size: 0.82rem;
  color: var(--text-2);
}

.stat-card strong {
  font-size: 1.7rem;
  letter-spacing: -0.02em;
}

.stat-icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: 14px;
}

.stat-icon.amber {
  color: var(--warning);
  background: var(--warning-bg);
}

.stat-icon.green {
  color: var(--success);
  background: var(--success-bg);
}

.stat-icon.red {
  color: var(--danger);
  background: var(--danger-bg);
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

.section-header p {
  font-size: 0.86rem;
  color: var(--text-2);
}

.filters {
  display: flex;
  gap: 4px;
  padding: 4px;
  width: fit-content;
  max-width: 100%;
  overflow-x: auto;
  background: var(--surface-2);
  border-radius: var(--radius-pill);
}

.filters button {
  min-height: 38px;
  padding: 0 18px;
  font-size: 0.86rem;
  font-weight: 500;
  color: var(--text-2);
  white-space: nowrap;
  background: transparent;
  border: 0;
  border-radius: var(--radius-pill);
  transition: all var(--t-base) var(--ease);
}

.filters button:hover {
  color: var(--azure);
}

.filters button.active {
  color: #fff;
  background: var(--azure);
  box-shadow: var(--shadow-azure);
}

.table-wrap {
  box-shadow: none;
}

.table-wrap table {
  min-width: 960px;
}

td small {
  display: block;
  color: var(--text-2);
  font-size: 0.78rem;
}

.amount {
  font-weight: 600;
  color: var(--azure);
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

/* Review modal */
.review-modal {
  display: grid;
  gap: 22px;
  padding: 24px;
  width: min(640px, 100%);
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.review-details {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 20px;
  padding: 16px;
  background: var(--surface-2);
  border-radius: var(--radius-md);
}

.review-details span {
  display: block;
  font-size: 0.74rem;
  color: var(--text-2);
}

.review-details strong {
  font-size: 0.9rem;
  overflow-wrap: anywhere;
}

.proof-section {
  display: grid;
  gap: 10px;
}

.proof-link {
  display: grid;
  gap: 8px;
  justify-items: start;
  color: var(--azure);
  font-size: 0.85rem;
  font-weight: 500;
}

.proof-link img {
  width: 100%;
  max-height: 320px;
  object-fit: contain;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
}

.proof-link>span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.proof-skeleton {
  height: 200px;
}

.empty-note {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.88rem;
  color: var(--text-2);
}

.decision-section {
  display: grid;
  gap: 14px;
}

.decision-buttons {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 12px;
}

@media (max-width: 720px) {
  .stats-grid {
    grid-template-columns: 1fr;
    gap: 10px;
  }

  .panel {
    padding: 18px 16px;
  }
}

@media (max-width: 560px) {
  .review-modal {
    padding: 20px 16px;
  }

  .review-details {
    grid-template-columns: 1fr;
  }

  .decision-buttons>* {
    flex: 1 1 100%;
  }
}
</style>
