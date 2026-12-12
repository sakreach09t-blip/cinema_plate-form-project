
<template>
  <main class="ticket-page">
    <header class="page-header no-print">
      <div>
        <button type="button" class="btn-ghost btn-sm back" @click="router.push('/my-bookings')">
          <span class="material-symbols-rounded icon-sm">arrow_back</span>
          My Bookings
        </button>
        <div class="ticket-title">
          <span class="eyebrow">Your digital cinema ticket</span>
          <h1>Movie Ticket</h1>
        </div>
      </div>
    </header>

    <div v-if="loading" class="ticket-card skeleton-card" aria-busy="true">
      <div class="skeleton banner-skeleton"></div>
      <div class="skeleton row-skeleton"></div>
      <div class="skeleton row-skeleton"></div>
    </div>

    <div v-else-if="errorMessage" class="alert error" role="alert">
      <span class="material-symbols-rounded">error</span>
      {{ errorMessage }}
    </div>

    <section v-else-if="booking" class="ticket-card reveal">
      <div class="ticket-banner">
        <img
          v-if="movie?.poster_url"
          :src="movie.poster_url"
          :alt="movie.title"
        />
        <div class="banner-overlay"></div>
        <div class="banner-content">
          <span class="confirmed-label">
            <span class="material-symbols-rounded icon-sm icon-fill">check_circle</span>
            Booking confirmed
          </span>
          <h2>{{ movie?.title || 'Cinema Movie' }}</h2>
          <p>
            <span class="material-symbols-rounded icon-sm">schedule</span>
            {{ movie?.duration_minutes || '—' }} minutes
          </p>
        </div>
      </div>

      <div class="ticket-details">
        <div class="reference">
          <span>Booking reference</span>
          <strong>{{ booking.booking_reference }}</strong>
        </div>

        <div class="detail-grid">
          <div class="detail">
            <span>
              <span class="material-symbols-rounded icon-sm">event</span>
              Date &amp; time
            </span>
            <strong>{{ formatDate(showtime?.starts_at) }}</strong>
          </div>

          <div class="detail">
            <span>
              <span class="material-symbols-rounded icon-sm">meeting_room</span>
              Cinema hall
            </span>
            <strong>{{ hall?.name || 'Not available' }}</strong>
          </div>

          <div class="detail">
            <span>
              <span class="material-symbols-rounded icon-sm">event_seat</span>
              Seat number
            </span>
            <strong>{{ seatLabels || 'Not available' }}</strong>
          </div>

          <div class="detail">
            <span>
              <span class="material-symbols-rounded icon-sm">payments</span>
              Booking total
            </span>
            <strong>${{ Number(booking.total_amount).toFixed(2) }}</strong>
          </div>

          <div class="detail">
            <span>
              <span class="material-symbols-rounded icon-sm">account_balance</span>
              Payment method
            </span>
            <strong>{{ payment?.payment_method || 'ABA Bank' }}</strong>
          </div>

          <div class="detail">
            <span>
              <span class="material-symbols-rounded icon-sm">verified</span>
              Payment status
            </span>

            <strong
              class="payment-status"
              :class="paymentStatusClass"
            >
              {{ paymentStatusLabel }}
            </strong>
          </div>
        </div>

        <!-- Payment rejection notice -->
        <div
          v-if="paymentStatus === 'rejected'"
          class="payment-notice payment-notice--rejected"
          role="alert"
        >
          <span class="material-symbols-rounded">error</span>
          <div>
            <strong>Payment evidence rejected</strong>
            <p>
              Your booking is still confirmed, but your payment evidence
              was rejected. Please contact cinema staff for assistance.
            </p>
          </div>
        </div>

        <!-- Payment awaiting verification notice -->
        <div
          v-else-if="paymentStatus === 'submitted'"
          class="payment-notice payment-notice--submitted"
          role="status"
        >
          <span class="material-symbols-rounded">schedule</span>
          <div>
            <strong>Payment verification pending</strong>
            <p>
              Your booking is confirmed. Your submitted ABA payment
              evidence is awaiting verification.
            </p>
          </div>
        </div>
      </div>

      <div class="ticket-divider" aria-hidden="true">
        <span></span>
        <span></span>
      </div>

      <div class="qr-section">
        <h3>Entry QR Code</h3>

        <p v-if="canShowQr">
          Show this QR code to cinema staff when you arrive.
        </p>

        <div v-if="canShowQr && qrCode" class="qr-frame">
          <img :src="qrCode" alt="Booking entry QR code" />
        </div>

        <div
          v-else-if="paymentStatus === 'submitted'"
          class="payment-notice payment-notice--submitted"
          role="status"
        >
          <span class="material-symbols-rounded">schedule</span>
          <div>
            <strong>QR code not available yet</strong>
            <p>Your payment evidence is awaiting verification. Your QR code will become available after approval.</p>
          </div>
        </div>

        <div
          v-else-if="paymentStatus === 'rejected'"
          class="payment-notice payment-notice--rejected"
          role="alert"
        >
          <span class="material-symbols-rounded">block</span>
          <div>
            <strong>QR code unavailable</strong>
            <p>Your payment evidence was rejected. Please contact cinema staff for assistance.</p>
          </div>
        </div>

        <p v-else-if="paymentStatus === 'approved' && !booking?.ticket_token">
          Ticket QR token is not available. Please contact cinema staff.
        </p>

        <p v-else>
          Your QR code is unavailable because payment has not been approved.
        </p>

        <span v-if="canShowQr && qrCode" class="qr-note">
          <span class="material-symbols-rounded icon-sm">info</span>
          Keep this ticket safe. Each ticket can only be checked in once.
        </span>
      </div>

      <div class="ticket-bottom no-print">
        <span>Thank you for booking with us!</span>
        <button
          v-if="booking.status === 'confirmed' && !booking.checked_in_at"
          type="button"
          class="btn-danger-outline"
          :disabled="cancellingBooking"
          @click="openCancelModal"
        >
          <span class="material-symbols-rounded icon-sm">cancel</span>
          Cancel Booking
        </button>
        <button type="button" class="btn-primary btn-sm" @click="windowPrint">
          <span class="material-symbols-rounded icon-sm">print</span>
          Print Ticket
        </button>
      </div>
    </section>

    <Transition name="modal">
      <div
        v-if="showCancelModal"
        class="modal-overlay"
        @click.self="closeCancelModal"
      >
        <section
          class="cancel-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-title"
        >
          <div class="modal-icon">
            <span class="material-symbols-rounded">event_busy</span>
          </div>

          <h2 id="cancel-title">Cancel your booking?</h2>

          <p class="modal-description">
            Are you sure you want to cancel
            <strong>{{ booking?.booking_reference }}</strong>?
            This action cannot be undone.
          </p>

          <div v-if="booking" class="cancel-summary">
            <span>Booking total</span>
            <strong>${{ Number(booking.total_amount).toFixed(2) }}</strong>
          </div>

          <label for="cancel-reason">
            Cancellation reason
            <span class="optional-label">(Optional)</span>
          </label>

          <textarea
            id="cancel-reason"
            v-model="cancellationReason"
            rows="3"
            maxlength="500"
            placeholder="Tell us why you are cancelling..."
            :disabled="cancellingBooking"
          ></textarea>

          <p v-if="cancellationError" class="cancel-error" role="alert">
            {{ cancellationError }}
          </p>

          <p class="modal-warning">
            <span class="material-symbols-rounded icon-sm">info</span>
            Cancelling releases your seats immediately. A full refund request
            will be submitted for review. Refund approval and payment are
            handled separately.
          </p>

          <div class="modal-actions">
            <button
              type="button"
              class="btn-glass"
              :disabled="cancellingBooking"
              @click="closeCancelModal"
            >
              Keep Booking
            </button>

            <button
              type="button"
              class="btn-danger"
              :disabled="cancellingBooking"
              @click="confirmCancellation"
            >
              <span
                v-if="cancellingBooking"
                class="material-symbols-rounded spinning"
              >
                progress_activity
              </span>
              {{ cancellingBooking ? 'Cancelling...' : 'Confirm Cancellation' }}
            </button>
          </div>
        </section>
      </div>
    </Transition>
  </main>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import QRCode from 'qrcode'
import { supabase } from '../../services/supabase'

const route = useRoute()
const router = useRouter()

const loading = ref(true)
const errorMessage = ref('')
const booking = ref(null)
const showtime = ref(null)
const movie = ref(null)
const hall = ref(null)
const payment = ref(null)
const seatLabels = ref('')
const qrCode = ref('')
const showCancelModal = ref(false)
const cancellationReason = ref('')
const cancellationError = ref('')
const cancellingBooking = ref(false)

// Normalize payment status safely.
const paymentStatus = computed(() => {
  return String(payment.value?.status || '').toLowerCase()
})

const canShowQr = computed(() => {
  return (
    booking.value?.status === 'confirmed' &&
    paymentStatus.value === 'approved' &&
    Boolean(booking.value?.ticket_token)
  )
})

// Display a readable payment status.
const paymentStatusLabel = computed(() => {
  const labels = {
    submitted: 'Submitted',
    approved: 'Approved',
    rejected: 'Rejected'
  }

  return labels[paymentStatus.value] || 'Not available'
})

// Apply a different color for each payment status.
const paymentStatusClass = computed(() => {
  const classes = {
    submitted: 'payment-status--submitted',
    approved: 'payment-status--approved',
    rejected: 'payment-status--rejected'
  }

  return classes[paymentStatus.value] || 'payment-status--unknown'
})

function formatDate(value) {
  if (!value) return 'Not available'

  return new Intl.DateTimeFormat('en-KH', {
    dateStyle: 'full',
    timeStyle: 'short'
  }).format(new Date(value))
}

function windowPrint() {
  window.print()
}

function openCancelModal() {
  cancellationReason.value = ''
  cancellationError.value = ''
  showCancelModal.value = true
}

function closeCancelModal() {
  if (cancellingBooking.value) return

  showCancelModal.value = false
  cancellationReason.value = ''
  cancellationError.value = ''
}

async function confirmCancellation() {
  if (!booking.value || cancellingBooking.value) return

  cancellingBooking.value = true
  cancellationError.value = ''

  try {
    const { data, error } = await supabase.rpc('cancel_booking', {
      p_booking_id: booking.value.id,
      p_cancellation_reason: cancellationReason.value.trim() || null
    })

    if (error) throw error

    if (!data?.success) {
      throw new Error(data?.message || 'Cancellation could not be completed.')
    }

    showCancelModal.value = false
    await router.push('/my-bookings')
  } catch (error) {
    console.error('Booking cancellation error:', error)
    cancellationError.value =
      error.message || 'Could not cancel this booking.'
  } finally {
    cancellingBooking.value = false
  }
}

async function loadTicket() {
  loading.value = true
  errorMessage.value = ''

  try {
    const { data: userData, error: userError } =
      await supabase.auth.getUser()

    if (userError) throw userError

    const user = userData.user

    if (!user) {
      throw new Error('Please sign in to view your ticket.')
    }

    const bookingId = route.query.bookingId

    if (!bookingId) {
      throw new Error(
        'No booking was selected. Please open a ticket from My Bookings.'
      )
    }

    const { data: bookingData, error: bookingError } =
      await supabase
        .from('bookings')
        .select(`
          id,
          booking_reference,
          showtime_id,
          total_amount,
          status,
          checked_in_at,
          ticket_token
        `)
        .eq('id', bookingId)
        .eq('customer_id', user.id)
        .maybeSingle()

    if (bookingError) throw bookingError

    if (!bookingData) {
      throw new Error(
        'Booking not found or you do not have permission to view it.'
      )
    }

    if (bookingData.status !== 'confirmed') {
      throw new Error('This booking has not been confirmed yet.')
    }

    booking.value = bookingData

    const { data: showtimeData, error: showtimeError } =
      await supabase
        .from('showtimes')
        .select('id, movie_id, hall_id, starts_at, ends_at')
        .eq('id', bookingData.showtime_id)
        .single()

    if (showtimeError) throw showtimeError

    showtime.value = showtimeData

    const [
      movieResult,
      hallResult,
      paymentResult,
      bookingSeatsResult
    ] = await Promise.all([
      supabase
        .from('movies')
        .select('id, title, duration_minutes, poster_url')
        .eq('id', showtimeData.movie_id)
        .single(),

      supabase
        .from('cinema_halls')
        .select('id, name')
        .eq('id', showtimeData.hall_id)
        .single(),

      supabase
        .from('payments')
        .select('payment_method, status')
        .eq('booking_id', bookingData.id)
        .maybeSingle(),

      supabase
        .from('booking_seats')
        .select('seat_id')
        .eq('booking_id', bookingData.id)
    ])

    if (movieResult.error) throw movieResult.error
    if (hallResult.error) throw hallResult.error
    if (paymentResult.error) throw paymentResult.error
    if (bookingSeatsResult.error) throw bookingSeatsResult.error

    movie.value = movieResult.data
    hall.value = hallResult.data
    payment.value = paymentResult.data

    const seatIds = (bookingSeatsResult.data || [])
      .map(item => item.seat_id)

    if (seatIds.length) {
      const { data: seats, error: seatsError } =
        await supabase
          .from('seats')
          .select('row_label, seat_number')
          .in('id', seatIds)

      if (seatsError) throw seatsError

      seatLabels.value = (seats || [])
        .map(seat => `${seat.row_label}${seat.seat_number}`)
        .join(', ')
    }

    // Generate the QR only after payment evidence is approved.
    qrCode.value = ''

    if (canShowQr.value) {
      qrCode.value = await QRCode.toDataURL(
        bookingData.ticket_token,
        {
          width: 260,
          margin: 2,
          errorCorrectionLevel: 'H'
        }
      )
    }

  } catch (error) {
    console.error('Ticket loading error:', error)
    errorMessage.value = error.message || 'Could not load your ticket.'
  } finally {
    loading.value = false
  }
}

onMounted(loadTicket)
</script>

<style scoped>
.ticket-page {
  max-width: 620px;
  margin: 0 auto;
}

.back {
  margin: 0 0 12px -14px;
}

.ticket-title {
  display: grid;
  gap: 6px;
}

.ticket-card {
  position: relative;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-md);
  overflow: hidden;
}

.skeleton-card {
  padding: 16px;
  display: grid;
  gap: 14px;
}

.banner-skeleton {
  height: 200px;
  border-radius: var(--radius-lg);
}

.row-skeleton {
  height: 60px;
}

/* Banner */
.ticket-banner {
  position: relative;
  min-height: 210px;
  display: flex;
  align-items: flex-end;
  background: var(--azure);
  overflow: hidden;
}

.ticket-banner img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.banner-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(21, 24, 39, 0.1) 0%,
    rgba(21, 24, 39, 0.85) 100%
  );
}

.banner-content {
  position: relative;
  display: grid;
  gap: 8px;
  justify-items: start;
  padding: 24px;
  color: #fff;
}

.banner-content h2 {
  font-size: clamp(1.4rem, 1.1rem + 1.4vw, 2rem);
  overflow-wrap: anywhere;
}

.banner-content p {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.9rem;
  opacity: 0.9;
}

.confirmed-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--success);
  background: var(--success-bg);
  border-radius: var(--radius-pill);
}

/* Details */
.ticket-details {
  display: grid;
  gap: 20px;
  padding: 24px;
}

.reference {
  display: grid;
  gap: 4px;
  padding: 14px 16px;
  background: var(--azure-soft);
  border-radius: var(--radius-md);
}

.reference span {
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--text-2);
}

.reference strong {
  font-size: 1.15rem;
  color: var(--azure);
  letter-spacing: 0.04em;
  word-break: break-all;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px 20px;
}

.detail {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.detail span {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-2);
}

.detail strong {
  font-size: 0.95rem;
  overflow-wrap: anywhere;
}

/* Dynamic payment status */
.payment-status {
  text-transform: capitalize;
}

.payment-status--approved {
  color: var(--success);
}

.payment-status--submitted {
  color: #b7791f;
}

.payment-status--rejected {
  color: #dc2626;
}

.payment-status--unknown {
  color: var(--text-2);
}

/* Payment notices */
.payment-notice {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 14px 16px;
  border-radius: var(--radius-md);
}

.payment-notice > .material-symbols-rounded {
  flex-shrink: 0;
  font-size: 22px;
}

.payment-notice strong {
  display: block;
  margin-bottom: 5px;
  font-size: 0.9rem;
}

.payment-notice p {
  font-size: 0.85rem;
  line-height: 1.55;
  margin: 0;
}

.payment-notice--rejected {
  color: #b42318;
  background: #fef3f2;
  border: 1px solid #fecdca;
}

.payment-notice--submitted {
  color: #92400e;
  background: #fffbeb;
  border: 1px solid #fde68a;
}

/* Perforation */
.ticket-divider {
  position: relative;
  height: 0;
  border-top: 2px dashed var(--border-strong);
  margin: 0 24px;
}

.ticket-divider span {
  position: absolute;
  top: -14px;
  width: 26px;
  height: 26px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 50%;
}

.ticket-divider span:first-child {
  left: -37px;
}

.ticket-divider span:last-child {
  right: -37px;
}

/* QR */
.qr-section {
  display: grid;
  justify-items: center;
  gap: 12px;
  padding: 28px 24px;
  text-align: center;
}

.qr-section p {
  color: var(--text-2);
  font-size: 0.9rem;
}

.qr-frame {
  padding: 14px;
  background: #fff;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.qr-frame img {
  width: min(240px, 60vw);
  height: auto;
  image-rendering: pixelated;
}

.qr-note {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.78rem;
  color: var(--text-2);
}

/* Footer */
.ticket-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px 24px;
  font-size: 0.85rem;
  color: var(--text-2);
  background: var(--surface-2);
  border-top: 1px solid var(--border);
}

.btn-danger-outline {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 36px;
  padding: 0 14px;
  color: var(--danger, #dc2626);
  background: transparent;
  border: 1px solid var(--danger, #dc2626);
  border-radius: var(--radius-pill);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  box-shadow: 0 8px 20px rgba(196, 40, 59, 0.28);
  transition: background 0.2s, color 0.2s, box-shadow 0.2s;
}

.btn-danger-outline:hover:not(:disabled),
.btn-danger-outline:active:not(:disabled) {
  background: var(--danger, #dc2626);
  color: white;
}

.btn-danger-outline:disabled { opacity: 0.5; cursor: not-allowed; }

.spinning { animation: spin 0.9s linear infinite; }

.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.62);
  backdrop-filter: blur(5px);
}

.cancel-modal {
  width: min(100%, 460px);
  max-height: calc(100vh - 40px);
  overflow-y: auto;
  padding: 26px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
}

.modal-icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  margin-bottom: 16px;
  color: var(--danger, #dc2626);
  background: rgba(220, 38, 38, 0.1);
  border-radius: 50%;
}

.modal-icon .material-symbols-rounded { font-size: 26px; }

.cancel-modal h2 { margin: 0 0 10px; font-size: 1.3rem; }

.modal-description {
  margin: 0 0 18px;
  color: var(--text-2);
  font-size: 0.9rem;
  line-height: 1.6;
}

.cancel-summary {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
  padding: 12px;
  background: var(--surface-secondary, var(--surface));
  border-radius: var(--radius-md);
}

.cancel-modal label {
  display: block;
  margin-bottom: 7px;
  font-size: 0.85rem;
  font-weight: 600;
}

.optional-label {
  color: var(--text-2);
  font-weight: 400;
}

.cancel-modal textarea {
  display: block;
  width: 100%;
  box-sizing: border-box;
  resize: vertical;
  padding: 11px 12px;
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  font: inherit;
  font-size: 0.9rem;
}

.cancel-modal textarea:focus {
  outline: 2px solid var(--azure);
  outline-offset: 1px;
}

.cancel-error {
  margin: 10px 0 0;
  color: var(--danger, #dc2626);
  font-size: 0.85rem;
}

.modal-warning {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 14px 0 20px;
  color: var(--text-2);
  font-size: 0.8rem;
  line-height: 1.5;
}

.modal-warning .material-symbols-rounded { flex-shrink: 0; }

.modal-actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 10px;
}

.btn-danger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 10px 14px;
  color: white;
  background: var(--danger, #dc2626);
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  font: inherit;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-danger:hover:not(:disabled) { filter: brightness(0.92); }
.btn-danger:disabled { opacity: 0.6; cursor: not-allowed; }

.modal-enter-active, .modal-leave-active { transition: opacity 0.2s ease; }
.modal-enter-active .cancel-modal, .modal-leave-active .cancel-modal { transition: transform 0.2s ease; }
.modal-enter-from, .modal-leave-to { opacity: 0; }
.modal-enter-from .cancel-modal, .modal-leave-to .cancel-modal { transform: translateY(12px); }

@media (max-width: 520px) {
  .ticket-details {
    padding: 18px 16px;
  }

  .detail-grid {
    grid-template-columns: 1fr 1fr;
    gap: 14px;
  }

  .banner-content {
    padding: 18px 16px;
  }

  .ticket-divider {
    margin: 0 16px;
  }

  .ticket-divider span:first-child {
    left: -29px;
  }

  .ticket-divider span:last-child {
    right: -29px;
  }

  .ticket-bottom {
    flex-direction: column;
    align-items: stretch;
    text-align: center;
  }

  .ticket-bottom .btn-danger-outline,
  .ticket-bottom .btn-primary {
    width: 100%;
  }

  .modal-actions { flex-direction: column-reverse; }
  .modal-actions button { width: 100%; }
}

@media print {
  .no-print {
    display: none !important;
  }

  .ticket-card {
    box-shadow: none;
    border-color: #999;
  }
}
</style>
