<template>
  <div class="seat-selection-page">
    <!-- PAGE HEADER -->
    <header class="page-header">
      <div>
        <button type="button" class="btn-ghost btn-sm back-button" @click="router.push('/')">
          <span class="material-symbols-rounded icon-sm">arrow_back</span>
          Back to movies
        </button>
        <h1>
          {{ paymentSubmitted ? 'Payment Submitted' : paymentStep ? 'Complete Payment' : 'Choose Your Seats' }}
        </h1>
        <p v-if="!paymentSubmitted && !paymentStep" class="subtitle">Select your preferred seats for the movie.</p>
        <p v-else-if="paymentStep" class="subtitle">Pay with ABA Mobile and submit your transaction details.</p>
        <p v-else class="subtitle">Your booking is waiting for payment verification.</p>
      </div>

      <ol v-if="showtime && !paymentSubmitted" class="steps" aria-label="Booking progress">
        <li :class="{ active: !paymentStep, done: paymentStep }">
          <span class="material-symbols-rounded icon-sm">{{ paymentStep ? 'check' : 'event_seat' }}</span> Seats
        </li>
        <li :class="{ active: paymentStep }">
          <span class="material-symbols-rounded icon-sm">account_balance</span> Payment
        </li>
      </ol>
    </header>

    <!-- LOADING -->
    <div v-if="loading" class="loading-grid" aria-busy="true">
      <div class="skeleton summary-skeleton"></div>
      <div class="skeleton map-skeleton"></div>
    </div>

    <!-- PAGE ERROR -->
    <div v-else-if="errorMessage && !showtime" class="empty-state">
      <span class="material-symbols-rounded">error</span>
      <p>{{ errorMessage }}</p>
      <button type="button" class="btn-primary" @click="loadPage">Try again</button>
    </div>

    <template v-else-if="showtime">
      <!-- MOVIE INFORMATION -->
      <section class="movie-summary">
        <img v-if="showtime.movies?.poster_url" :src="showtime.movies.poster_url" :alt="showtime.movies.title"
          class="movie-poster" />
        <div v-else class="movie-poster poster-placeholder">
          <span class="material-symbols-rounded">movie</span>
        </div>

        <div class="movie-information">
          <h2>{{ showtime.movies?.title }}</h2>
          <p><span class="material-symbols-rounded icon-sm">meeting_room</span> {{ showtime.cinema_halls?.name }}</p>
          <p><span class="material-symbols-rounded icon-sm">event</span> {{ new
            Date(showtime.starts_at).toLocaleString() }}</p>
          <p><span class="material-symbols-rounded icon-sm">schedule</span> {{ showtime.movies?.duration_minutes }}
            minutes</p>
          <strong class="seat-price">${{ Number(showtime.base_price).toFixed(2) }} / seat</strong>
        </div>
      </section>

      <!-- PAYMENT SUCCESS -->
      <section v-if="paymentSubmitted" class="booking-summary confirmation-panel reveal">
        <div class="confirmation-icon">
          <span class="material-symbols-rounded">check</span>
        </div>
        <h2>Payment submitted successfully!</h2>
        <p>Your payment is now waiting for an administrator to verify it.</p>

        <div class="summary-line"><span>Booking ID</span><strong>{{ bookingId }}</strong></div>
        <div class="summary-line"><span>Payment method</span><strong>ABA Bank</strong></div>
        <div class="summary-line"><span>Transaction reference</span><strong>{{ transactionReference }}</strong></div>
        <div class="summary-line total"><span>Amount submitted</span><strong>${{ totalPrice.toFixed(2) }}</strong></div>

        <p class="pending-note">
          <span class="material-symbols-rounded icon-sm">info</span>
          Your selected seats remain protected while the administrator reviews your payment.
          Your digital ticket will be available after approval.
        </p>

        <button type="button" class="btn-primary reserve-button" @click="router.push('/my-bookings')">
          Go to My Bookings
          <span class="material-symbols-rounded icon-sm">arrow_forward</span>
        </button>
      </section>

      <div v-else class="booking-layout">
        <div class="main-column">
          <!-- SEAT SELECTION -->
          <section v-if="!paymentStep" class="seat-section">
            <div class="seat-legend">
              <span><i class="legend-seat available"></i> Available</span>
              <span><i class="legend-seat selected"></i> Selected</span>
              <span><i class="legend-seat reserved"></i> Reserved</span>
              <span><i class="legend-seat booked"></i> Booked</span>
            </div>

            <div v-if="seats.length === 0" class="empty-state">
              <span class="material-symbols-rounded">event_seat</span>
              <p>No active seats were found for this showtime.</p>
            </div>

            <div v-else class="seat-scroll">
              <div class="screen-area">
                <div class="screen"></div>
                <span>Screen</span>
              </div>

              <div class="seat-map">
                <div v-for="row in rows" :key="row.label" class="seat-row">
                  <span class="row-label">{{ row.label }}</span>
                  <button v-for="seat in row.seats" :key="seat.seat_id" type="button" class="seat" :class="{
                    available: seat.seat_status === 'available' && !isSelected(seat.seat_id),
                    selected: isSelected(seat.seat_id),
                    reserved: seat.seat_status === 'reserved',
                    booked: seat.seat_status === 'booked'
                  }" :disabled="seat.seat_status !== 'available' || reservationIds.length > 0"
                    :title="`${seat.row_label}${seat.seat_number} - ${seat.seat_status}`"
                    :aria-label="`Seat ${seat.row_label}${seat.seat_number}, ${seat.seat_status}`"
                    :aria-pressed="isSelected(seat.seat_id)" @click="toggleSeat(seat)">
                    {{ seat.seat_number }}
                  </button>
                  <span class="row-label">{{ row.label }}</span>
                </div>
              </div>
            </div>

            <button type="button" class="btn-glass btn-sm refresh-button" @click="refreshSeats">
              <span class="material-symbols-rounded icon-sm">refresh</span>
              Refresh seat availability
            </button>
          </section>

          <!-- ABA PAYMENT PAGE -->
          <section v-if="paymentStep" class="payment-panel reveal">
            <div class="payment-heading">
              <span class="eyebrow">Secure manual payment</span>
              <h2>Pay with ABA Bank</h2>
              <p>Scan this QR code using ABA Mobile. Enter the exact amount shown below.</p>
            </div>

            <div class="payment-top">
              <div class="qr-card">
                <img :src="ABA_QR_URL" alt="Cinema ABA KHQR payment code" class="aba-qr" />
                <strong>ABA KHQR</strong>
                <span>Scan with ABA Mobile</span>
              </div>

              <div class="amount-card">
                <span>Exact amount to pay</span>
                <strong>${{ totalPrice.toFixed(2) }}</strong>
                <small>Seats: {{ selectedSeatLabels }}</small>
              </div>
            </div>

            <ol class="payment-instructions">
              <li>Open ABA Mobile and scan the QR code above.</li>
              <li>Check the recipient details before confirming the transfer.</li>
              <li>Enter exactly <strong>${{ totalPrice.toFixed(2) }}</strong>.</li>
              <li>Complete the transfer and keep your transaction receipt.</li>
              <li>Enter your transaction reference and upload a screenshot below.</li>
            </ol>

            <form class="payment-form" @submit.prevent="submitPayment">
              <div class="field">
                <label for="transaction-reference">ABA Transaction Reference</label>
                <input id="transaction-reference" v-model="transactionReference" type="text" maxlength="120"
                  autocomplete="off" placeholder="Enter transaction reference" required />
              </div>

              <div class="field">
                <label for="payment-proof">Payment Screenshot</label>
                <input id="payment-proof" type="file" accept="image/jpeg,image/png,image/webp" required
                  @change="handleProofChange" />
                <small class="input-hint">JPG, PNG, or WebP. Maximum file size: 5 MB.</small>
              </div>

              <img v-if="proofPreviewUrl" :src="proofPreviewUrl" alt="Payment screenshot preview"
                class="proof-preview" />

              <p class="privacy-note">
                <span class="material-symbols-rounded icon-sm">lock</span>
                Your payment screenshot is stored privately and can only be accessed by you and authorized
                administrators.
              </p>

              <p v-if="errorMessage" class="alert error" role="alert">
                <span class="material-symbols-rounded">error</span>{{ errorMessage }}
              </p>

              <button type="submit" class="btn-primary reserve-button" :disabled="submittingPayment">
                {{ submittingPayment ? 'Submitting payment...' : `Submit Payment · $${totalPrice.toFixed(2)}` }}
              </button>

              <button type="button" class="btn-ghost" :disabled="submittingPayment" @click="backToSeats">
                <span class="material-symbols-rounded icon-sm">arrow_back</span>
                Back to booking summary
              </button>
            </form>
          </section>
        </div>

        <!-- BOOKING SUMMARY -->
        <aside v-if="!paymentStep" class="booking-summary">
          <h2>Booking Summary</h2>

          <div class="summary-line"><span>Selected seats</span><strong>{{ selectedSeatLabels || 'None' }}</strong></div>
          <div class="summary-line"><span>Number of seats</span><strong>{{ selectedSeatIds.length }}</strong></div>
          <div class="summary-line total"><span>Total price</span><strong>${{ totalPrice.toFixed(2) }}</strong></div>

          <!-- RESERVATION COUNTDOWN -->
          <div v-if="reservationIds.length > 0" class="reservation-timer">
            <p><span class="material-symbols-rounded icon-sm">timer</span> Your seats are temporarily held.</p>
            <strong>{{ countdownText }}</strong>
            <span>Time remaining to submit payment</span>
          </div>

          <p v-if="successMessage" class="alert success" role="status">
            <span class="material-symbols-rounded">check_circle</span>{{ successMessage }}
          </p>
          <p v-if="errorMessage" class="alert error" role="alert">
            <span class="material-symbols-rounded">error</span>{{ errorMessage }}
          </p>

          <button v-if="reservationIds.length === 0" type="button" class="btn-primary reserve-button"
            :disabled="selectedSeatIds.length === 0 || reserving" @click="reserveSeats">
            {{ reserving ? 'Reserving seats...' : 'Reserve Selected Seats' }}
          </button>

          <button v-else type="button" class="btn-primary reserve-button" :disabled="remainingSeconds <= 0"
            @click="continueToPayment">
            Continue to ABA Payment
            <span class="material-symbols-rounded icon-sm">arrow_forward</span>
          </button>
        </aside>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { supabase } from '../../services/supabase'

const route = useRoute()
const router = useRouter()

// ABA KHQR image stored in Supabase Storage.
const ABA_QR_URL =
  'https://aleeuckeosgmfgvuznmm.supabase.co/storage/v1/object/public/payment-qr/aba-khqr.png'

// ==========================================
// PAGE STATE
// ==========================================

const showtime = ref(null)
const seats = ref([])
const selectedSeatIds = ref([])

const loading = ref(true)
const reserving = ref(false)
const submittingPayment = ref(false)

const errorMessage = ref('')
const successMessage = ref('')

// Reservation information
const reservationIds = ref([])
const expiresAt = ref(null)
const remainingSeconds = ref(0)

// Payment information
const paymentStep = ref(false)
const paymentSubmitted = ref(false)
const bookingId = ref(null)

const transactionReference = ref('')
const proofFile = ref(null)
const proofPreviewUrl = ref('')

// Countdown synchronization
let serverTimeOffsetMs = 0
let countdownInterval = null

const showtimeId = route.params.showtimeId

// ==========================================
// COMPUTED VALUES
// ==========================================

const rows = computed(() => {
  const grouped = {}

  seats.value.forEach((seat) => {
    if (!grouped[seat.row_label]) {
      grouped[seat.row_label] = []
    }

    grouped[seat.row_label].push(seat)
  })

  return Object.entries(grouped).map(([label, rowSeats]) => ({
    label,
    seats: rowSeats
  }))
})

const selectedSeats = computed(() => {
  return seats.value.filter((seat) =>
    selectedSeatIds.value.includes(seat.seat_id)
  )
})

const selectedSeatLabels = computed(() => {
  return selectedSeats.value
    .map((seat) => `${seat.row_label}${seat.seat_number}`)
    .join(', ')
})

const totalPrice = computed(() => {
  return (
    selectedSeats.value.length *
    Number(showtime.value?.base_price || 0)
  )
})

const countdownText = computed(() => {
  const minutes = Math.floor(remainingSeconds.value / 60)
  const seconds = remainingSeconds.value % 60

  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
})

// ==========================================
// SEAT SELECTION
// ==========================================

function isSelected(seatId) {
  return selectedSeatIds.value.includes(seatId)
}

function toggleSeat(seat) {
  if (reservationIds.value.length > 0) return
  if (paymentSubmitted.value) return
  if (seat.seat_status !== 'available') return

  if (isSelected(seat.seat_id)) {
    selectedSeatIds.value = selectedSeatIds.value.filter(
      (id) => id !== seat.seat_id
    )
  } else {
    selectedSeatIds.value.push(seat.seat_id)
  }

  errorMessage.value = ''
}

// ==========================================
// LOAD SHOWTIME
// ==========================================

async function loadShowtime() {
  const { data, error } = await supabase
    .from('showtimes')
    .select(`
      id,
      starts_at,
      ends_at,
      base_price,
      cinema_halls (
        name
      ),
      movies (
        title,
        duration_minutes,
        poster_url
      )
    `)
    .eq('id', showtimeId)
    .eq('status', 'scheduled')
    .single()

  if (error) throw error

  showtime.value = data
}

// ==========================================
// LOAD SEAT AVAILABILITY
// ==========================================

async function loadSeats() {
  console.log('[Seat Debug] Showtime ID:', showtimeId)

  const { data, error } = await supabase.rpc(
    'get_showtime_seat_availability',
    {
      p_showtime_id: showtimeId
    }
  )

  if (error) {
    console.error('[Seat Debug] RPC error:', error)
    throw error
  }

  console.log('[Seat Debug] Raw RPC response:')
  console.table(data)

  seats.value = data || []

  console.log('[Seat Debug] Vue seats:', seats.value.length)
  console.log(
    '[Seat Debug] Status counts:',
    seats.value.reduce((counts, seat) => {
      counts[seat.seat_status] =
        (counts[seat.seat_status] || 0) + 1
      return counts
    }, {})
  )
}

// ==========================================
// LOAD PAGE
// ==========================================

async function loadPage() {
  loading.value = true
  errorMessage.value = ''

  try {
    if (!showtimeId) {
      throw new Error('Missing showtime information.')
    }

    await loadShowtime()
    await loadSeats()
  } catch (error) {
    errorMessage.value = error.message
  } finally {
    loading.value = false
  }
}

// ==========================================
// RESERVATION COUNTDOWN
// ==========================================

function stopCountdown() {
  if (countdownInterval) {
    clearInterval(countdownInterval)
    countdownInterval = null
  }
}

function startCountdown() {
  stopCountdown()

  function updateCountdown() {
    if (!expiresAt.value) return

    const expiry = new Date(expiresAt.value).getTime()

    // Synchronize with Supabase server time.
    const serverNow = Date.now() + serverTimeOffsetMs

    remainingSeconds.value = Math.max(
      0,
      Math.ceil((expiry - serverNow) / 1000)
    )

    if (remainingSeconds.value <= 0) {
      stopCountdown()

      reservationIds.value = []
      expiresAt.value = null
      selectedSeatIds.value = []

      paymentStep.value = false

      successMessage.value = ''

      errorMessage.value =
        'Your seat reservation has expired. Please select your seats again.'

      loadSeats()
    }
  }

  updateCountdown()

  countdownInterval = setInterval(updateCountdown, 1000)
}

// ==========================================
// RESERVE SELECTED SEATS
// ==========================================

async function reserveSeats() {
  if (selectedSeatIds.value.length === 0) {
    errorMessage.value = 'Please select at least one seat.'
    return
  }

  reserving.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    // Create all seat reservations atomically.
    const { data, error } = await supabase.rpc(
      'create_seat_reservations',
      {
        p_showtime_id: showtimeId,
        p_seat_ids: selectedSeatIds.value
      }
    )

    if (error) throw error

    if (!data || data.length !== selectedSeatIds.value.length) {
      throw new Error(
        'The reservation could not be completed. Please refresh the seats.'
      )
    }

    reservationIds.value = data

    // Retrieve expiration timestamps and server time.
    const { data: reservations, error: reservationError } =
      await supabase.rpc(
        'get_reservation_expiry',
        {
          p_reservation_ids: data
        }
      )

    if (reservationError) {
      throw new Error(
        'Your seats may be held, but the expiry time could not be loaded. Please refresh the page.'
      )
    }

    if (!reservations || reservations.length !== data.length) {
      throw new Error(
        'Reservation details could not be verified. Please refresh the page.'
      )
    }

    const earliestExpiry = reservations
      .map((reservation) =>
        new Date(reservation.expires_at).getTime()
      )
      .reduce((earliest, current) =>
        Math.min(earliest, current)
      )

    // Synchronize browser clock with database clock.
    const databaseNow = new Date(
      reservations[0].server_now
    ).getTime()

    serverTimeOffsetMs = databaseNow - Date.now()

    expiresAt.value = new Date(
      earliestExpiry
    ).toISOString()

    successMessage.value =
      'Your seats have been temporarily reserved!'

    startCountdown()

    await loadSeats()
  } catch (error) {
    errorMessage.value = error.message

    await loadSeats()
  } finally {
    reserving.value = false
  }
}

// ==========================================
// CONTINUE TO ABA PAYMENT
// ==========================================

function continueToPayment() {
  if (!reservationIds.value.length || remainingSeconds.value <= 0) {
    errorMessage.value =
      'Your reservation has expired. Please select your seats again.'

    return
  }

  paymentStep.value = true

  errorMessage.value = ''
  successMessage.value = ''

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  })
}

// ==========================================
// PAYMENT SCREENSHOT
// ==========================================

function handleProofChange(event) {
  const file = event.target.files?.[0]

  proofFile.value = null

  if (proofPreviewUrl.value) {
    URL.revokeObjectURL(proofPreviewUrl.value)
    proofPreviewUrl.value = ''
  }

  if (!file) return

  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/webp'
  ]

  if (!allowedTypes.includes(file.type)) {
    errorMessage.value =
      'Please choose a JPG, PNG, or WebP image.'

    event.target.value = ''

    return
  }

  if (file.size > 5 * 1024 * 1024) {
    errorMessage.value =
      'Payment screenshot must be 5 MB or smaller.'

    event.target.value = ''

    return
  }

  proofFile.value = file

  proofPreviewUrl.value = URL.createObjectURL(file)

  errorMessage.value = ''
}

// ==========================================
// SUBMIT ABA PAYMENT
// ==========================================

async function submitPayment() {
  if (submittingPayment.value) return

  const reference = transactionReference.value.trim()

  if (!reservationIds.value.length) {
    errorMessage.value =
      'Your seat reservation is missing. Please select your seats again.'

    return
  }

  if (remainingSeconds.value <= 0) {
    errorMessage.value =
      'Your reservation has expired. Please select your seats again.'

    return
  }

  if (!reference) {
    errorMessage.value =
      'Please enter your ABA transaction reference.'

    return
  }

  if (!proofFile.value) {
    errorMessage.value =
      'Please upload your payment screenshot.'

    return
  }

  submittingPayment.value = true

  errorMessage.value = ''
  successMessage.value = ''

  let uploadedPath = ''
  let paymentSubmissionStarted = false

  try {
    // Get the authenticated customer.
    const { data: userData, error: userError } =
      await supabase.auth.getUser()

    if (userError) throw userError

    const userId = userData.user?.id

    if (!userId) {
      throw new Error(
        'Please sign in again before submitting payment.'
      )
    }

    // Generate a unique private storage filename.
    const extensionByType = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp'
    }

    const extension = extensionByType[proofFile.value.type]

    const uniqueName =
      `${crypto.randomUUID()}.${extension}`

    // The first folder must be the authenticated user ID.
    uploadedPath = `${userId}/${uniqueName}`

    // Upload screenshot to the private bucket.
    const { error: uploadError } = await supabase.storage
      .from('payment-proofs')
      .upload(
        uploadedPath,
        proofFile.value,
        {
          contentType: proofFile.value.type,
          upsert: false
        }
      )

    if (uploadError) throw uploadError

    // Submit payment through the secure database function.
    paymentSubmissionStarted = true

    const { data: newBookingId, error: paymentError } =
      await supabase.rpc(
        'submit_booking_payment',
        {
          p_reservation_ids: reservationIds.value,

          p_payment_method: 'ABA Bank',

          p_transaction_reference: reference,

          // Save the private storage path, not a public URL.
          p_proof_image_url: uploadedPath
        }
      )

    if (paymentError) throw paymentError

    // Payment successfully submitted.
    bookingId.value = newBookingId

    paymentSubmitted.value = true
    paymentStep.value = false

    stopCountdown()

    expiresAt.value = null
    remainingSeconds.value = 0

    reservationIds.value = []

    successMessage.value =
      'Your payment has been submitted and is awaiting admin verification.'

  } catch (error) {
    const message = error.message || 'Unable to submit payment.'
    errorMessage.value = paymentSubmissionStarted
      ? `We could not confirm whether your payment was submitted. Your proof was kept. Check My Bookings before trying again. ${message}`
      : message

  } finally {
    submittingPayment.value = false
  }
}

// ==========================================
// BACK TO SEAT SELECTION
// ==========================================

function backToSeats() {
  paymentStep.value = false
  errorMessage.value = ''
}

// ==========================================
// REFRESH SEATS
// ==========================================

async function refreshSeats() {
  try {
    errorMessage.value = ''
    console.log('[Refresh] Before:', seats.value.length)

    await loadSeats()

    console.log('[Refresh] After:', seats.value.length)
    console.table(
      seats.value.map(seat => ({
        seat: `${seat.row_label}${seat.seat_number}`,
        status: seat.seat_status
      }))
    )
  } catch (error) {
    console.error('[Refresh] Failed:', error)
    errorMessage.value = error.message
  }
}

// ==========================================
// PAGE LIFECYCLE
// ==========================================

onMounted(loadPage)

onUnmounted(() => {
  stopCountdown()

  if (proofPreviewUrl.value) {
    URL.revokeObjectURL(proofPreviewUrl.value)
  }
})
</script>

<style scoped>
.seat-selection-page {
  max-width: 1100px;
  margin: 0 auto;
}

.back-button {
  margin: 0 0 8px -14px;
}

.steps {
  display: flex;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.steps li {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  font-size: 0.82rem;
  font-weight: 500;
  color: var(--text-2);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  transition: all var(--t-base) var(--ease);
}

.steps li.active {
  color: #fff;
  background: var(--azure);
  border-color: var(--azure);
}

.steps li.done {
  color: var(--success);
  background: var(--success-bg);
  border-color: transparent;
}

.loading-grid {
  display: grid;
  gap: 16px;
}

.summary-skeleton {
  height: 150px;
  border-radius: var(--radius-lg);
}

.map-skeleton {
  height: 360px;
  border-radius: var(--radius-lg);
}

/* Movie summary */
.movie-summary {
  display: flex;
  gap: 20px;
  padding: 18px;
  margin-bottom: 24px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.movie-poster {
  width: 96px;
  aspect-ratio: 2 / 3;
  flex-shrink: 0;
  object-fit: cover;
  border-radius: var(--radius-md);
}

.poster-placeholder {
  display: grid;
  place-items: center;
  color: var(--azure);
  background: var(--violet);
}

.movie-information {
  display: grid;
  align-content: center;
  gap: 4px;
  min-width: 0;
}

.movie-information h2 {
  overflow-wrap: anywhere;
}

.movie-information p {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.88rem;
  color: var(--text-2);
}

.seat-price {
  margin-top: 4px;
  color: var(--azure);
}

/* Layout */
.booking-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 24px;
  align-items: start;
}

.main-column {
  min-width: 0;
}

.seat-section {
  display: grid;
  gap: 22px;
  padding: 24px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.seat-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  font-size: 0.82rem;
  color: var(--text-2);
}

.seat-legend span {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.legend-seat {
  width: 18px;
  height: 18px;
  border-radius: 6px 6px 4px 4px;
  border: 2px solid transparent;
}

.legend-seat.available {
  background: #fff;
  border-color: var(--azure);
}

.legend-seat.selected {
  background: var(--azure);
  border-color: var(--azure);
}

.legend-seat.reserved {
  background: var(--violet);
  border-color: var(--violet-strong);
}

.legend-seat.booked {
  background: #e4e7ef;
  border-color: #e4e7ef;
}

.seat-scroll {
  overflow-x: auto;
  padding-bottom: 10px;
  -webkit-overflow-scrolling: touch;
}

.seat-scroll>* {
  min-width: max-content;
  margin-inline: auto;
}

.screen-area {
  display: grid;
  justify-items: center;
  gap: 6px;
  margin-bottom: 28px;
}

.screen {
  width: min(420px, 80%);
  height: 10px;
  background: linear-gradient(180deg, var(--azure), rgba(27, 78, 245, 0.2));
  border-radius: 50% 50% 0 0 / 100% 100% 0 0;
  box-shadow: 0 14px 30px rgba(27, 78, 245, 0.25);
}

.screen-area span {
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.3em;
  text-transform: uppercase;
  color: var(--text-3);
}

.seat-map {
  display: grid;
  gap: 8px;
  justify-content: center;
}

.seat-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.row-label {
  width: 22px;
  text-align: center;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-2);
}

.seat {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  font-size: 0.74rem;
  font-weight: 600;
  border: 2px solid transparent;
  border-radius: 10px 10px 6px 6px;
  transition: transform var(--t-fast) var(--ease), background var(--t-base), color var(--t-base), border-color var(--t-base), box-shadow var(--t-base);
}

.seat.available {
  color: var(--azure);
  background: #fff;
  border-color: var(--azure);
}

.seat.available:hover:not(:disabled) {
  transform: translateY(-2px);
  background: var(--azure-soft);
}

.seat.available:active:not(:disabled) {
  transform: scale(0.92);
}

.seat.selected {
  color: #fff;
  background: var(--azure);
  border-color: var(--azure);
  box-shadow: var(--shadow-azure);
  animation: pop 320ms var(--ease);
}

.seat.reserved {
  color: var(--violet-ink);
  background: var(--violet);
  border-color: var(--violet-strong);
}

.seat.booked {
  color: var(--text-3);
  background: #e4e7ef;
  border-color: #e4e7ef;
}

.seat:disabled {
  cursor: not-allowed;
}

.seat.selected:disabled {
  opacity: 1;
}

.refresh-button {
  justify-self: start;
}

/* Summary */
.booking-summary {
  display: grid;
  gap: 14px;
  padding: 22px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  position: sticky;
  top: calc(var(--topbar-h) + 16px);
}

.summary-line {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 12px;
  font-size: 0.9rem;
  border-bottom: 1px solid var(--border);
}

.summary-line span {
  color: var(--text-2);
}

.summary-line strong {
  text-align: right;
  overflow-wrap: anywhere;
}

.summary-line.total {
  padding: 12px 14px;
  background: var(--azure-soft);
  border: 0;
  border-radius: var(--radius-md);
}

.summary-line.total strong {
  font-size: 1.2rem;
  color: var(--azure);
}

.reservation-timer {
  display: grid;
  justify-items: center;
  gap: 2px;
  padding: 16px;
  text-align: center;
  background: var(--warning-bg);
  border-radius: var(--radius-md);
}

.reservation-timer p {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.84rem;
  color: var(--warning);
}

.reservation-timer strong {
  font-size: 2rem;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.04em;
  color: var(--warning);
}

.reservation-timer span {
  font-size: 0.78rem;
  color: var(--text-2);
}

.reserve-button {
  width: 100%;
  min-height: 50px;
}

/* Confirmation */
.confirmation-panel {
  max-width: 560px;
  margin: 0 auto;
  position: static;
  text-align: center;
  padding: 32px 24px;
}

.confirmation-icon {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  margin: 0 auto 4px;
  color: #fff;
  background: var(--success);
  border-radius: 50%;
}

.confirmation-panel p {
  color: var(--text-2);
}

.confirmation-panel .summary-line {
  text-align: left;
}

.pending-note {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 14px;
  font-size: 0.84rem;
  text-align: left;
  background: var(--azure-soft);
  border-radius: var(--radius-md);
}

/* Payment */
.payment-panel {
  display: grid;
  gap: 24px;
  padding: 24px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.payment-heading {
  display: grid;
  gap: 6px;
}

.payment-heading p {
  color: var(--text-2);
}

.payment-top {
  display: grid;
  grid-template-columns: minmax(0, 260px) minmax(0, 1fr);
  gap: 20px;
  align-items: stretch;
}

.qr-card {
  display: grid;
  justify-items: center;
  gap: 6px;
  padding: 18px;
  text-align: center;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
}

.qr-card span {
  font-size: 0.82rem;
  color: var(--text-2);
}

.aba-qr {
  width: 100%;
  max-width: 220px;
  height: auto;
  background: #fff;
  border-radius: var(--radius-md);
}

.amount-card {
  display: grid;
  align-content: center;
  gap: 4px;
  padding: 24px;
  color: #fff;
  background: var(--azure);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-azure);
}

.amount-card span {
  font-size: 0.86rem;
  opacity: 0.85;
}

.amount-card strong {
  font-size: clamp(2rem, 1.4rem + 2vw, 2.8rem);
  letter-spacing: -0.02em;
}

.amount-card small {
  font-size: 0.84rem;
  opacity: 0.9;
  overflow-wrap: anywhere;
}

.payment-instructions {
  display: grid;
  gap: 10px;
  margin: 0;
  padding-left: 22px;
  font-size: 0.9rem;
  color: var(--text-2);
}

.payment-instructions li::marker {
  color: var(--azure);
  font-weight: 700;
}

.payment-instructions strong {
  color: var(--text);
}

.payment-form {
  display: grid;
  gap: 16px;
}

.input-hint {
  font-size: 0.78rem;
  color: var(--text-2);
}

input[type='file'] {
  padding: 9px 12px;
}

input[type='file']::file-selector-button {
  margin-right: 12px;
  padding: 8px 14px;
  border: 0;
  border-radius: 6px;
  background: #1b4ef5;
  color: #fff;
  font-family: inherit;
  font-weight: 700;
  cursor: pointer;
}

input[type='file']::file-selector-button:hover {
  background: var(--azure-hover);
}

input[type='file']::file-selector-button:active {
  background: var(--azure-press);
}

.proof-preview {
  width: 100%;
  max-height: 300px;
  object-fit: contain;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
}

.privacy-note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 0.8rem;
  color: var(--text-2);
}

@media (max-width: 900px) {
  .booking-layout {
    grid-template-columns: 1fr;
  }

  .booking-summary {
    position: static;
  }

  .payment-top {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .movie-summary {
    gap: 14px;
    padding: 14px;
  }

  .movie-poster {
    width: 76px;
  }

  .seat-section,
  .payment-panel,
  .booking-summary {
    padding: 18px 14px;
  }

  .seat {
    width: 34px;
    height: 34px;
  }

  .seat-row {
    gap: 4px;
  }

  .seat-map {
    gap: 6px;
  }
}
</style>
