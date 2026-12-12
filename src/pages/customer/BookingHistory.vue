<template>
  <main class="booking-page">
    <header class="page-header">
      <div>
        <span class="eyebrow">Your cinema experience</span>
        <h1>My Bookings</h1>
        <p class="subtitle">View your reservations and movie tickets.</p>
      </div>

      <button
        type="button"
        class="btn-glass"
        :disabled="loading"
        @click="loadBookings"
      >
        <span
          class="material-symbols-rounded"
          :class="{ spinning: loading }"
        >refresh</span>
        {{ loading ? 'Loading' : 'Refresh' }}
      </button>
    </header>

    <div v-if="errorMessage" class="alert error" role="alert">
      <span class="material-symbols-rounded">error</span>
      {{ errorMessage }}
    </div>

    <div
      v-if="loading && bookings.length === 0"
      class="booking-list"
      aria-busy="true"
    >
      <div v-for="n in 3" :key="n" class="skeleton card-skeleton"></div>
    </div>

    <div
      v-else-if="!loading && bookings.length === 0 && !errorMessage"
      class="empty-state"
    >
      <span class="material-symbols-rounded">confirmation_number</span>
      <h2>No bookings yet</h2>
      <p>Your movie reservations will appear here.</p>
      <button type="button" class="btn-primary" @click="router.push('/')">
        <span class="material-symbols-rounded">movie</span>
        Explore Movies
      </button>
    </div>

    <TransitionGroup v-else name="list" tag="section" class="booking-list">
      <article
        v-for="booking in bookings"
        :key="booking.id"
        class="booking-card"
      >
        <div class="booking-top">
          <span class="booking-reference">
            <span class="material-symbols-rounded icon-sm">
              confirmation_number
            </span>
            {{ booking.booking_reference }}
          </span>

          <span class="badge" :class="booking.status">
            {{ formatStatus(booking.status) }}
          </span>
        </div>

        <div class="booking-content">
          <img
            v-if="booking.movie?.poster_url"
            :src="booking.movie.poster_url"
            :alt="booking.movie.title"
            class="poster"
            loading="lazy"
          />

          <div
            v-else
            class="poster poster-placeholder"
            aria-hidden="true"
          >
            <span class="material-symbols-rounded">movie</span>
          </div>

          <div class="booking-info">
            <h2>{{ booking.movie?.title || 'Movie booking' }}</h2>

            <dl class="facts">
              <div>
                <dt>
                  <span class="material-symbols-rounded icon-sm">event</span>
                  Showtime
                </dt>
                <dd>{{ formatDate(booking.showtime?.starts_at) }}</dd>
              </div>

              <div>
                <dt>
                  <span class="material-symbols-rounded icon-sm">
                    meeting_room
                  </span>
                  Hall
                </dt>
                <dd>{{ booking.hall?.name || 'Not available' }}</dd>
              </div>

              <div>
                <dt>
                  <span class="material-symbols-rounded icon-sm">
                    event_seat
                  </span>
                  Seats
                </dt>
                <dd>{{ booking.seatLabels || 'Not available' }}</dd>
              </div>

              <div>
                <dt>
                  <span class="material-symbols-rounded icon-sm">
                    payments
                  </span>
                  Total
                </dt>
                <dd class="total">
                  ${{ Number(booking.total_amount).toFixed(2) }}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div class="booking-footer">
          <span class="payment-status">
            <span class="material-symbols-rounded icon-sm">
              account_balance
            </span>
            Payment: {{ booking.paymentStatus || 'Not submitted' }}
          </span>

          <button
            v-if="canViewTicket(booking)"
            type="button"
            class="btn-primary btn-sm"
            @click="openTicket(booking.id)"
          >
            View Digital Ticket
            <span class="material-symbols-rounded icon-sm">
              arrow_forward
            </span>
          </button>

          <span
            v-else-if="booking.status === 'confirmed' && booking.paymentStatus === 'submitted'"
            class="pending-note"
          >
            <span class="material-symbols-rounded icon-sm">schedule</span>
            Payment awaiting verification. QR unavailable.
          </span>

          <span
            v-else-if="booking.status === 'confirmed' && booking.paymentStatus === 'rejected'"
            class="rejected-note"
          >
            <span class="material-symbols-rounded icon-sm">warning</span>
            Payment evidence rejected. QR unavailable.
          </span>

          <span
            v-else-if="booking.status === 'confirmed'"
            class="pending-note"
          >
            <span class="material-symbols-rounded icon-sm">info</span>
            Ticket unavailable
          </span>

          <span v-else class="pending-note">
            <span class="material-symbols-rounded icon-sm">info</span>
            {{
              booking.status === 'payment_submitted'
                ? 'Waiting for payment verification'
                : booking.status === 'pending_payment'
                  ? 'Payment required'
                  : booking.status === 'cancelled'
                    ? 'This booking was cancelled'
                    : booking.status === 'expired'
                      ? 'This booking has expired'
                      : 'Ticket unavailable'
            }}
          </span>
        </div>

        <!-- Cancellation and refund information -->
        <div
          v-if="booking.status === 'cancelled' && booking.refund"
          class="refund-info"
        >
          <div class="refund-heading">
            <span class="material-symbols-rounded">currency_exchange</span>
            Refund request
          </div>

          <div class="refund-details">
            <span>
              Amount:
              <strong>${{ Number(booking.refund.refund_amount).toFixed(2) }}</strong>
            </span>

            <span>
              Status:
              <strong class="refund-status">
                {{ formatStatus(booking.refund.status) }}
              </strong>
            </span>
          </div>

          <p
            v-if="booking.refund.status === 'pending_review'"
            class="refund-note"
          >
            Your refund request is waiting for cinema staff to review.
          </p>

          <p
            v-else-if="booking.refund.status === 'completed'"
            class="refund-note"
          >
            Your refund has been completed.
          </p>

          <p
            v-else-if="booking.refund.status === 'rejected'"
            class="refund-note"
          >
            Your refund request was rejected. Please contact cinema staff.
          </p>
        </div>

        <div
          v-if="booking.status === 'cancelled' && !booking.refund"
          class="refund-info"
        >
          <p class="refund-note">
            No refund request is currently available. Please contact cinema staff.
          </p>
        </div>

      </article>
    </TransitionGroup>

  </main>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '../../services/supabase'

const router = useRouter()

const bookings = ref([])
const loading = ref(true)
const errorMessage = ref('')

function formatStatus(status) {
  return (status || 'unknown').replaceAll('_', ' ')
}

function formatDate(value) {
  if (!value) return 'Not available'

  return new Intl.DateTimeFormat('en-KH', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date(value))
}

function openTicket(bookingId) {
  router.push({
    name: 'CustomerTicket',
    query: { bookingId }
  })
}

function canViewTicket(booking) {
  return (
    booking.status === 'confirmed' &&
    booking.paymentStatus === 'approved'
  )
}

async function loadBookings() {
  loading.value = true
  errorMessage.value = ''

  try {
    const { data: userData, error: userError } =
      await supabase.auth.getUser()

    if (userError) throw userError

    const user = userData.user

    if (!user) {
      throw new Error('Please sign in to view your bookings.')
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
          cancelled_at,
          cancellation_reason
        `)
        .eq('customer_id', user.id)

    if (bookingError) throw bookingError

    if (!bookingData?.length) {
      bookings.value = []
      return
    }

    const showtimeIds = [
      ...new Set(bookingData.map(b => b.showtime_id))
    ]

    const bookingIds = bookingData.map(b => b.id)

    const { data: showtimes, error: showtimeError } =
      await supabase
        .from('showtimes')
        .select('id, movie_id, hall_id, starts_at, ends_at')
        .in('id', showtimeIds)

    if (showtimeError) throw showtimeError

    const movieIds = [
      ...new Set((showtimes || []).map(s => s.movie_id))
    ]

    const hallIds = [
      ...new Set((showtimes || []).map(s => s.hall_id))
    ]

    const [
      movieResult,
      hallResult,
      paymentResult,
      seatResult,
      refundResult
    ] = await Promise.all([
      movieIds.length
        ? supabase.from('movies')
            .select('id, title, poster_url')
            .in('id', movieIds)
        : Promise.resolve({ data: [], error: null }),

      hallIds.length
        ? supabase.from('cinema_halls')
            .select('id, name')
            .in('id', hallIds)
        : Promise.resolve({ data: [], error: null }),

      supabase.from('payments')
        .select('booking_id, status, payment_method, created_at')
        .in('booking_id', bookingIds)
        .order('created_at', { ascending: false }),

      supabase.from('booking_seats')
        .select('booking_id, seat_id')
        .in('booking_id', bookingIds),

      supabase.from('refunds')
        .select('id, booking_id, refund_amount, status, created_at')
        .in('booking_id', bookingIds)
    ])

    if (movieResult.error) throw movieResult.error
    if (hallResult.error) throw hallResult.error
    if (paymentResult.error) throw paymentResult.error
    if (seatResult.error) throw seatResult.error
    if (refundResult.error) throw refundResult.error

    const seatIds = [
      ...new Set((seatResult.data || []).map(s => s.seat_id))
    ]

    const { data: seats, error: seatsError } = seatIds.length
      ? await supabase
          .from('seats')
          .select('id, row_label, seat_number')
          .in('id', seatIds)
      : { data: [], error: null }

    if (seatsError) throw seatsError

    const showtimeMap = new Map(
      (showtimes || []).map(item => [item.id, item])
    )

    const movieMap = new Map(
      (movieResult.data || []).map(item => [item.id, item])
    )

    const hallMap = new Map(
      (hallResult.data || []).map(item => [item.id, item])
    )

    // Latest payment evidence per booking.
    const paymentMap = new Map()

    for (const payment of paymentResult.data || []) {
      if (!paymentMap.has(payment.booking_id)) {
        paymentMap.set(payment.booking_id, payment)
      }
    }

    const seatMap = new Map(
      (seats || []).map(item => [item.id, item])
    )

    const refundMap = new Map(
      (refundResult.data || []).map(item => [item.booking_id, item])
    )

    bookings.value = bookingData.map(booking => {
      const showtime = showtimeMap.get(booking.showtime_id)

      const bookingSeats = (seatResult.data || [])
        .filter(item => item.booking_id === booking.id)

      const seatLabels = bookingSeats
        .map(item => seatMap.get(item.seat_id))
        .filter(Boolean)
        .map(seat => `${seat.row_label}${seat.seat_number}`)
        .join(', ')

      const payment = paymentMap.get(booking.id)
      const refund = refundMap.get(booking.id)

      return {
        ...booking,
        showtime,
        movie: showtime
          ? movieMap.get(showtime.movie_id)
          : null,
        hall: showtime
          ? hallMap.get(showtime.hall_id)
          : null,
        seatLabels,
        paymentStatus: payment?.status || null,
        refund: refund || null
      }
    })

    bookings.value.sort((a, b) => {
      const dateA = new Date(a.showtime?.starts_at || 0)
      const dateB = new Date(b.showtime?.starts_at || 0)
      return dateB - dateA
    })

  } catch (error) {
    console.error('Booking history error:', error)
    errorMessage.value = error.message || 'Could not load bookings.'
  } finally {
    loading.value = false
  }
}

onMounted(loadBookings)
</script>

<style scoped>
.booking-page { max-width: 960px; margin: 0 auto; }

.booking-list { position: relative; display: grid; gap: 16px; }

.booking-card {
  display: grid;
  gap: 16px;
  padding: 20px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  transition: box-shadow var(--t-base) var(--ease), border-color var(--t-base);
}
.booking-card:hover { box-shadow: var(--shadow-md); border-color: var(--border-strong); }

.booking-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }

.booking-reference {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--azure);
  word-break: break-all;
}

.booking-content { display: flex; gap: 20px; min-width: 0; }

.poster { width: 96px; aspect-ratio: 2 / 3; flex-shrink: 0; object-fit: cover; border-radius: var(--radius-md); box-shadow: var(--shadow-sm); }
.poster-placeholder { display: grid; place-items: center; color: var(--azure); background: var(--violet); }
.poster-placeholder .material-symbols-rounded { font-size: 32px; }

.booking-info { display: grid; align-content: start; gap: 12px; min-width: 0; flex: 1; }
.booking-info h2 { overflow-wrap: anywhere; }

.facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 24px; margin: 0; }
.facts dt { display: flex; align-items: center; gap: 6px; font-size: 0.75rem; color: var(--text-2); }
.facts dd { margin: 2px 0 0; font-size: 0.92rem; font-weight: 500; overflow-wrap: anywhere; }
.facts .total { color: var(--azure); font-weight: 700; }

.booking-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding-top: 16px;
  border-top: 1px solid var(--border);
}

.payment-status, .pending-note, .rejected-note {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.84rem;
  color: var(--text-2);
  text-transform: capitalize;
}

.pending-note { text-transform: none; color: var(--warning); }
.rejected-note { text-transform: none; color: var(--danger, #dc2626); }

.refund-info {
  display: grid;
  gap: 8px;
  padding: 14px;
  background: var(--surface-secondary, var(--surface));
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
}

.refund-heading {
  display: flex;
  align-items: center;
  gap: 7px;
  font-weight: 650;
  font-size: 0.9rem;
}

.refund-details {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
  font-size: 0.85rem;
}

.refund-status { text-transform: capitalize; color: var(--azure); }
.refund-note { margin: 0; font-size: 0.82rem; color: var(--text-2); }

.card-skeleton { height: 230px; border-radius: var(--radius-lg); }

.spinning { animation: spin 0.9s linear infinite; }

@media (max-width: 560px) {
  .booking-card { padding: 16px; }
  .booking-content { gap: 14px; }
  .poster { width: 76px; }
  .facts { grid-template-columns: 1fr; gap: 8px; }
  .booking-footer { flex-direction: column; align-items: stretch; }
  .booking-footer .btn-primary { width: 100%; }
}
</style>