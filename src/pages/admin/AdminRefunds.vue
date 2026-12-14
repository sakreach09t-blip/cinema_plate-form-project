<template>
  <div class="admin-refunds">
    <header class="page-header">
      <div>
        <span class="eyebrow">Cinema management</span>
        <h1>Refund Management</h1>
        <p class="subtitle">Review refund requests and manage ABA refund processing.</p>
      </div>

      <button
        type="button"
        class="btn-glass"
        :disabled="loading"
        @click="loadRefunds"
      >
        <span class="material-symbols-rounded" :class="{ spinning: loading }">
          refresh
        </span>
        {{ loading ? 'Refreshing...' : 'Refresh' }}
      </button>
    </header>

    <section class="stats-grid">
      <article class="stat-card">
        <span class="stat-icon amber">
          <span class="material-symbols-rounded">pending_actions</span>
        </span>
        <div>
          <span>Pending review</span>
          <strong>{{ pendingCount }}</strong>
        </div>
      </article>

      <article class="stat-card">
        <span class="stat-icon blue">
          <span class="material-symbols-rounded">verified</span>
        </span>
        <div>
          <span>Approved</span>
          <strong>{{ approvedCount }}</strong>
        </div>
      </article>

      <article class="stat-card">
        <span class="stat-icon amber">
          <span class="material-symbols-rounded">sync</span>
        </span>
        <div>
          <span>Processing</span>
          <strong>{{ processingCount }}</strong>
        </div>
      </article>

      <article class="stat-card">
        <span class="stat-icon green">
          <span class="material-symbols-rounded">check_circle</span>
        </span>
        <div>
          <span>Completed</span>
          <strong>{{ completedCount }}</strong>
        </div>
      </article>
    </section>

    <section class="panel">
      <div class="section-header">
        <h2>Refund requests</h2>
        <p>Review customer cancellations and record manual ABA refunds.</p>
      </div>

      <div class="filters" role="tablist" aria-label="Filter refunds">
        <button
          v-for="filter in filters"
          :key="filter.value"
          type="button"
          role="tab"
          :aria-selected="activeFilter === filter.value"
          :class="{ active: activeFilter === filter.value }"
          @click="activeFilter = filter.value"
        >
          {{ filter.label }}
        </button>
      </div>

      <div
        v-if="loading && refunds.length === 0"
        class="skeleton-stack"
        aria-busy="true"
      >
        <div v-for="n in 4" :key="n" class="skeleton row-skeleton"></div>
      </div>

      <div v-else-if="errorMessage" class="alert error" role="alert">
        <span class="material-symbols-rounded">error</span>
        <div>
          {{ errorMessage }}
          <button
            type="button"
            class="btn-secondary btn-sm retry"
            @click="loadRefunds"
          >
            Try again
          </button>
        </div>
      </div>

      <div v-else-if="filteredRefunds.length === 0" class="empty-state">
        <span class="material-symbols-rounded">receipt_long</span>
        <p>No {{ activeFilter === 'all' ? '' : activeFilter }} refunds found.</p>
      </div>

      <div v-else class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Booking</th>
              <th>Customer</th>
              <th>Movie / Showtime</th>
              <th>Seats</th>
              <th>Refund amount</th>
              <th>Payment</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <TransitionGroup name="list" tag="tbody">
            <tr v-for="refund in filteredRefunds" :key="refund.id">
              <td>
                <strong>
                  {{ refund.booking?.booking_reference || refund.booking_id.slice(0, 8) }}
                </strong>
                <small>{{ refund.id.slice(0, 8) }}</small>
              </td>

              <td>
                <strong>{{ refund.customer?.full_name || 'Customer' }}</strong>
                <small>{{ refund.customer?.phone || 'No phone' }}</small>
              </td>

              <td>
                <strong>{{ refund.movie?.title || 'Movie unavailable' }}</strong>
                <small>{{ formatDate(refund.showtime?.starts_at) }}</small>
              </td>

              <td>{{ refund.seats || 'Unavailable' }}</td>

              <td class="amount">
                ${{ Number(refund.refund_amount).toFixed(2) }}
              </td>

              <td>
                <strong>{{ refund.payment?.payment_method || 'Unknown' }}</strong>
                <small>{{ refund.payment?.status || 'Unavailable' }}</small>
              </td>

              <td>
                <span class="badge" :class="refund.status">
                  {{ refund.status.replace('_', ' ') }}
                </span>
              </td>

              <td>
                <button
                  type="button"
                  class="btn-glass btn-sm"
                  @click="openRefund(refund)"
                >
                  <span class="material-symbols-rounded icon-sm">fact_check</span>
                  Review
                </button>
              </td>
            </tr>
          </TransitionGroup>
        </table>
      </div>
    </section>

    <!-- Refund review modal -->
    <Teleport to="body">
      <Transition name="modal">
        <div
          v-if="selectedRefund"
          class="modal-backdrop"
          @click.self="closeRefund"
        >
          <section
            class="modal review-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Refund review"
          >
            <header class="modal-header">
              <div>
                <span class="eyebrow">Refund review</span>
                <h2>Refund details</h2>
              </div>

              <button
                type="button"
                class="icon-btn"
                aria-label="Close review"
                @click="closeRefund"
              >
                <span class="material-symbols-rounded">close</span>
              </button>
            </header>

            <div class="review-details">
              <div>
                <span>Booking reference</span>
                <strong>
                  {{ selectedRefund.booking?.booking_reference || selectedRefund.booking_id }}
                </strong>
              </div>

              <div>
                <span>Customer</span>
                <strong>{{ selectedRefund.customer?.full_name || 'Customer' }}</strong>
              </div>

              <div>
                <span>Movie</span>
                <strong>{{ selectedRefund.movie?.title || 'Unavailable' }}</strong>
              </div>

              <div>
                <span>Showtime</span>
                <strong>{{ formatDate(selectedRefund.showtime?.starts_at) }}</strong>
              </div>

              <div>
                <span>Selected seats</span>
                <strong>{{ selectedRefund.seats || 'Unavailable' }}</strong>
              </div>

              <div>
                <span>Booking status</span>
                <strong>{{ selectedRefund.booking?.status || 'Unavailable' }}</strong>
              </div>

              <div>
                <span>Original payment status</span>
                <strong>{{ selectedRefund.payment?.status || 'Unavailable' }}</strong>
              </div>

              <div>
                <span>Original transaction reference</span>
                <strong>
                  {{ selectedRefund.payment?.transaction_reference || 'Not provided' }}
                </strong>
              </div>

              <div>
                <span>Original payment amount</span>
                <strong class="amount">
                  ${{ Number(selectedRefund.payment?.amount || 0).toFixed(2) }}
                </strong>
              </div>

              <div>
                <span>Full refund amount</span>
                <strong class="amount">
                  ${{ Number(selectedRefund.refund_amount).toFixed(2) }}
                </strong>
              </div>

              <div>
                <span>Refund created</span>
                <strong>{{ formatDate(selectedRefund.created_at) }}</strong>
              </div>

              <div>
                <span>Refund status</span>
                <strong>
                  <span class="badge" :class="selectedRefund.status">
                    {{ selectedRefund.status.replace('_', ' ') }}
                  </span>
                </strong>
              </div>
            </div>

            <!-- Original payment evidence -->
            <div class="proof-section">
              <h3>Original payment screenshot</h3>

              <div v-if="proofLoading" class="skeleton proof-skeleton"></div>

              <div v-else-if="proofError" class="alert error">
                <span class="material-symbols-rounded">error</span>
                {{ proofError }}
              </div>

              <a
                v-else-if="proofUrl"
                :href="proofUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="proof-link"
              >
                <img :src="proofUrl" alt="Original customer payment proof" />
                <span>
                  Open full image
                  <span class="material-symbols-rounded icon-sm">open_in_new</span>
                </span>
              </a>

              <p v-else class="empty-note">
                <span class="material-symbols-rounded icon-sm">image_not_supported</span>
                No payment screenshot available.
              </p>
            </div>

            <div v-if="selectedRefund.admin_note" class="note-card">
              <strong>Admin note</strong>
              <p>{{ selectedRefund.admin_note }}</p>
            </div>

            <div v-if="selectedRefund.refund_transaction_reference" class="note-card">
              <strong>ABA refund transaction reference</strong>
              <p>{{ selectedRefund.refund_transaction_reference }}</p>
              <small>
                Completed at: {{ formatDate(selectedRefund.completed_at) }}
              </small>
            </div>

            <!-- Pending review -->
            <div
              v-if="selectedRefund.status === 'pending_review'"
              class="action-section"
            >
              <div class="alert info">
                <span class="material-symbols-rounded">info</span>
                <div>
                  Independently verify the original ABA payment before approving
                  this refund. Payment evidence marked approved by the system
                  does not itself prove that money was received.
                </div>
              </div>

              <div class="field">
                <label for="refund-note">
                  Admin note
                  <span v-if="decision === 'reject'">(required for rejection)</span>
                </label>
                <textarea
                  id="refund-note"
                  v-model="adminNote"
                  rows="3"
                  placeholder="Enter a review note or rejection reason..."
                ></textarea>
              </div>

              <label class="verification-check">
                <input
                  v-model="originalPaymentVerified"
                  type="checkbox"
                />
                <span>
                  I independently verified the original ABA payment against
                  the actual bank transaction.
                </span>
              </label>

              <div v-if="actionError" class="alert error" role="alert">
                <span class="material-symbols-rounded">error</span>
                {{ actionError }}
              </div>

              <div class="decision-buttons">
                <button
                  type="button"
                  class="btn-danger"
                  :disabled="processing"
                  @click="rejectRefund"
                >
                  <span class="material-symbols-rounded icon-sm">close</span>
                  Reject refund
                </button>

                <button
                  type="button"
                  class="btn-primary"
                  :disabled="processing || !originalPaymentVerified"
                  @click="approveRefund"
                >
                  <span class="material-symbols-rounded icon-sm">check</span>
                  {{ processing ? 'Processing...' : 'Approve refund' }}
                </button>
              </div>
            </div>

            <!-- Approved -->
            <div
              v-else-if="selectedRefund.status === 'approved'"
              class="action-section"
            >
              <div class="alert info">
                <span class="material-symbols-rounded">info</span>
                <div>
                  This refund is approved. Start processing only when you are
                  ready to carry out the manual ABA transfer.
                </div>
              </div>

              <div v-if="actionError" class="alert error" role="alert">
                {{ actionError }}
              </div>

              <button
                type="button"
                class="btn-primary full-button"
                :disabled="processing"
                @click="startProcessing"
              >
                <span class="material-symbols-rounded icon-sm">sync</span>
                {{ processing ? 'Starting...' : 'Start ABA processing' }}
              </button>
            </div>

            <!-- Processing -->
            <div
              v-else-if="selectedRefund.status === 'processing'"
              class="action-section"
            >
              <div class="alert warning">
                <span class="material-symbols-rounded">warning</span>
                <div>
                  Only complete this refund after the actual ABA transfer has
                  successfully been sent to the customer.
                </div>
              </div>

              <div class="field">
                <label for="aba-reference">ABA refund transaction reference</label>
                <input
                  id="aba-reference"
                  v-model="refundTransactionReference"
                  type="text"
                  maxlength="150"
                  placeholder="Enter the actual ABA refund transaction reference"
                />
              </div>

              <div v-if="actionError" class="alert error" role="alert">
                {{ actionError }}
              </div>

              <button
                type="button"
                class="btn-primary full-button"
                :disabled="processing || !refundTransactionReference.trim()"
                @click="completeRefund"
              >
                <span class="material-symbols-rounded icon-sm">check_circle</span>
                {{ processing ? 'Saving...' : 'Confirm actual refund completed' }}
              </button>
            </div>

            <!-- Final statuses -->
            <div
              v-else
              class="alert info processed-message"
            >
              <span class="material-symbols-rounded">info</span>
              <div>
                This refund has already been marked as
                <strong>{{ selectedRefund.status.replace('_', ' ') }}</strong>.
                No further action is available here.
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

const refunds = ref([])
const loading = ref(false)
const errorMessage = ref('')

const selectedRefund = ref(null)
const proofUrl = ref('')
const proofLoading = ref(false)
const proofError = ref('')

const adminNote = ref('')
const originalPaymentVerified = ref(false)
const refundTransactionReference = ref('')

const processing = ref(false)
const actionError = ref('')
const decision = ref('')

const activeFilter = ref('pending_review')

const filters = [
  { label: 'Pending review', value: 'pending_review' },
  { label: 'Approved', value: 'approved' },
  { label: 'Processing', value: 'processing' },
  { label: 'Completed', value: 'completed' },
  { label: 'Rejected', value: 'rejected' },
  { label: 'Failed', value: 'failed' },
  { label: 'All', value: 'all' }
]

const pendingCount = computed(
  () => refunds.value.filter(r => r.status === 'pending_review').length
)

const approvedCount = computed(
  () => refunds.value.filter(r => r.status === 'approved').length
)

const processingCount = computed(
  () => refunds.value.filter(r => r.status === 'processing').length
)

const completedCount = computed(
  () => refunds.value.filter(r => r.status === 'completed').length
)

const filteredRefunds = computed(() => {
  if (activeFilter.value === 'all') return refunds.value

  return refunds.value.filter(
    refund => refund.status === activeFilter.value
  )
})

function unique(values) {
  return [...new Set(values.filter(Boolean))]
}

function formatDate(value) {
  if (!value) return 'Unavailable'

  return new Date(value).toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })
}

async function loadRefunds() {
  loading.value = true
  errorMessage.value = ''

  try {
    const { data: refundRows, error: refundError } = await supabase
      .from('refunds')
      .select(`
        id,
        booking_id,
        payment_id,
        refund_amount,
        status,
        admin_note,
        refund_transaction_reference,
        completed_at,
        created_at
      `)
      .order('created_at', { ascending: false })

    if (refundError) throw refundError

    if (!refundRows?.length) {
      refunds.value = []
      return
    }

    const bookingIds = unique(refundRows.map(r => r.booking_id))
    const paymentIds = unique(refundRows.map(r => r.payment_id))

    const [bookingResult, paymentResult] = await Promise.all([
      supabase
        .from('bookings')
        .select('id, booking_reference, customer_id, showtime_id, status')
        .in('id', bookingIds),
      supabase
        .from('payments')
        .select('id, payment_method, status, transaction_reference, amount, proof_image_url')
        .in('id', paymentIds)
    ])

    if (bookingResult.error) throw bookingResult.error
    if (paymentResult.error) throw paymentResult.error

    const bookings = bookingResult.data || []
    const payments = paymentResult.data || []

    const customerIds = unique(bookings.map(b => b.customer_id))
    const showtimeIds = unique(bookings.map(b => b.showtime_id))

    const [profileResult, showtimeResult, bookingSeatResult] =
      await Promise.all([
        customerIds.length
          ? supabase
              .from('profiles')
              .select('id, full_name, phone')
              .in('id', customerIds)
          : Promise.resolve({ data: [], error: null }),

        showtimeIds.length
          ? supabase
              .from('showtimes')
              .select('id, movie_id, starts_at')
              .in('id', showtimeIds)
          : Promise.resolve({ data: [], error: null }),

        supabase
          .from('booking_seats')
          .select('booking_id, seat_id')
          .in('booking_id', bookingIds)
      ])

    if (profileResult.error) throw profileResult.error
    if (showtimeResult.error) throw showtimeResult.error
    if (bookingSeatResult.error) throw bookingSeatResult.error

    const showtimes = showtimeResult.data || []
    const movieIds = unique(showtimes.map(s => s.movie_id))

    const [movieResult, seatResult] = await Promise.all([
      movieIds.length
        ? supabase
            .from('movies')
            .select('id, title')
            .in('id', movieIds)
        : Promise.resolve({ data: [], error: null }),

      (() => {
        const seatIds = unique(
          (bookingSeatResult.data || []).map(s => s.seat_id)
        )

        return seatIds.length
          ? supabase
              .from('seats')
              .select('id, row_label, seat_number')
              .in('id', seatIds)
          : Promise.resolve({ data: [], error: null })
      })()
    ])

    if (movieResult.error) throw movieResult.error
    if (seatResult.error) throw seatResult.error

    const bookingMap = Object.fromEntries(bookings.map(b => [b.id, b]))
    const paymentMap = Object.fromEntries(payments.map(p => [p.id, p]))
    const profileMap = Object.fromEntries(
      (profileResult.data || []).map(p => [p.id, p])
    )
    const showtimeMap = Object.fromEntries(
      showtimes.map(s => [s.id, s])
    )
    const movieMap = Object.fromEntries(
      (movieResult.data || []).map(m => [m.id, m])
    )
    const seatMap = Object.fromEntries(
      (seatResult.data || []).map(s => [s.id, s])
    )

    const seatsByBooking = {}

    for (const bookingSeat of bookingSeatResult.data || []) {
      const seat = seatMap[bookingSeat.seat_id]
      if (!seat) continue

      if (!seatsByBooking[bookingSeat.booking_id]) {
        seatsByBooking[bookingSeat.booking_id] = []
      }

      seatsByBooking[bookingSeat.booking_id].push(
        `${seat.row_label}${seat.seat_number}`
      )
    }

    refunds.value = refundRows.map(refund => {
      const booking = bookingMap[refund.booking_id]
      const payment = paymentMap[refund.payment_id]

      const showtime = booking
        ? showtimeMap[booking.showtime_id]
        : null

      return {
        ...refund,
        booking,
        payment,
        customer: booking ? profileMap[booking.customer_id] : null,
        showtime,
        movie: showtime ? movieMap[showtime.movie_id] : null,
        seats: (seatsByBooking[refund.booking_id] || []).join(', ')
      }
    })
  } catch (error) {
    console.error('Refund loading error:', error)
    errorMessage.value = error.message || 'Unable to load refunds.'
  } finally {
    loading.value = false
  }
}

async function openRefund(refund) {
  selectedRefund.value = refund
  adminNote.value = ''
  originalPaymentVerified.value = false
  refundTransactionReference.value = ''
  actionError.value = ''
  proofUrl.value = ''
  proofError.value = ''

  const proofPath = typeof refund.payment?.proof_image_url === 'string'
    ? refund.payment.proof_image_url.trim()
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

function closeRefund() {
  if (processing.value) return

  selectedRefund.value = null
  proofUrl.value = ''
  adminNote.value = ''
  originalPaymentVerified.value = false
  refundTransactionReference.value = ''
  actionError.value = ''
}

async function approveRefund() {
  if (!selectedRefund.value || processing.value) return

  if (!originalPaymentVerified.value) {
    actionError.value = 'Independently verify the original ABA payment first.'
    return
  }

  const confirmed = window.confirm(
    'Confirm that you independently verified the original ABA payment and want to approve this full refund request?'
  )

  if (!confirmed) return

  await reviewRefund('approve')
}

async function rejectRefund() {
  if (!selectedRefund.value || processing.value) return

  if (!adminNote.value.trim()) {
    actionError.value = 'Please enter a reason for rejecting this refund.'
    return
  }

  const confirmed = window.confirm(
    'Reject this refund request? No money will be transferred.'
  )

  if (!confirmed) return

  await reviewRefund('reject')
}

async function reviewRefund(action) {
  processing.value = true
  actionError.value = ''
  decision.value = action

  try {
    const { error } = await supabase.rpc('review_refund', {
      p_refund_id: selectedRefund.value.id,
      p_decision: action,
      p_admin_note: adminNote.value.trim() || null,
      p_original_payment_verified:
        action === 'approve' && originalPaymentVerified.value
    })

    if (error) throw error

    alert(
      action === 'approve'
        ? 'Refund request approved.'
        : 'Refund request rejected.'
    )

    selectedRefund.value = null
    await loadRefunds()
  } catch (error) {
    console.error('Refund review error:', error)
    actionError.value = error.message || 'Refund review failed.'
  } finally {
    processing.value = false
    decision.value = ''
  }
}

async function startProcessing() {
  if (!selectedRefund.value || processing.value) return

  const confirmed = window.confirm(
    'Start manual ABA refund processing? This does not transfer money automatically.'
  )

  if (!confirmed) return

  processing.value = true
  actionError.value = ''

  try {
    const { error } = await supabase.rpc('start_refund_processing', {
      p_refund_id: selectedRefund.value.id
    })

    if (error) throw error

    alert('Refund moved to processing. Complete the actual ABA transfer separately.')

    selectedRefund.value = null
    await loadRefunds()
  } catch (error) {
    console.error('Start refund processing error:', error)
    actionError.value = error.message || 'Could not start refund processing.'
  } finally {
    processing.value = false
  }
}

async function completeRefund() {
  if (!selectedRefund.value || processing.value) return

  const reference = refundTransactionReference.value.trim()

  if (!reference) {
    actionError.value = 'Enter the actual ABA refund transaction reference.'
    return
  }

  const confirmed = window.confirm(
    'Have you actually transferred the refund through ABA? Only confirm if the money has been sent successfully.'
  )

  if (!confirmed) return

  processing.value = true
  actionError.value = ''

  try {
    const { error } = await supabase.rpc('complete_refund', {
      p_refund_id: selectedRefund.value.id,
      p_refund_transaction_reference: reference
    })

    if (error) throw error

    alert('Refund completion recorded successfully.')

    selectedRefund.value = null
    await loadRefunds()
  } catch (error) {
    console.error('Complete refund error:', error)
    actionError.value = error.message || 'Could not complete refund.'
  } finally {
    processing.value = false
  }
}

onMounted(loadRefunds)
</script>

<style scoped>
.admin-refunds {
  display: grid;
  gap: 20px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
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

.stat-card > div {
  display: grid;
}

.stat-card > div span {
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

.stat-icon.blue {
  color: var(--azure);
  background: var(--surface-2);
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
  min-width: 1100px;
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
  width: min(680px, 100%);
  max-height: 90vh;
  overflow-y: auto;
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

.proof-link > span {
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

.action-section {
  display: grid;
  gap: 14px;
}

.field {
  display: grid;
  gap: 8px;
}

.field label {
  font-size: 0.86rem;
  font-weight: 600;
}

.field textarea,
.field input {
  width: 100%;
  padding: 12px 14px;
  color: var(--text);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  font: inherit;
}

.field textarea {
  resize: vertical;
}

.verification-check {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 14px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  font-size: 0.86rem;
  line-height: 1.5;
  cursor: pointer;
}

.verification-check input {
  margin-top: 3px;
  accent-color: var(--azure);
}

.decision-buttons {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 12px;
}

.full-button {
  width: 100%;
}

.note-card {
  display: grid;
  gap: 6px;
  padding: 14px 16px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
}

.note-card strong {
  font-size: 0.86rem;
}

.note-card p,
.note-card small {
  font-size: 0.84rem;
  color: var(--text-2);
  overflow-wrap: anywhere;
}

.processed-message {
  margin-top: 4px;
}

@media (max-width: 1000px) {
  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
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

  .decision-buttons > * {
    flex: 1 1 100%;
  }
}
</style>
