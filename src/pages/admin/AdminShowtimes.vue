<template>
  <div class="admin-showtimes">
    <header class="page-header">
      <div>
        <span class="eyebrow">Cinema management</span>
        <h1>Showtime Management</h1>
        <p class="subtitle">Schedule movie screenings in your cinema halls.</p>
      </div>
      <button type="button" class="btn-glass" :disabled="loading" @click="loadData">
        <span class="material-symbols-rounded" :class="{ spinning: loading }">refresh</span>
        Refresh
      </button>
    </header>

    <Transition name="fade">
      <div v-if="errorMessage" class="alert error" role="alert">
        <span class="material-symbols-rounded">error</span>{{ errorMessage }}
      </div>
    </Transition>
    <Transition name="fade">
      <div v-if="successMessage" class="alert success" role="status">
        <span class="material-symbols-rounded">check_circle</span>{{ successMessage }}
      </div>
    </Transition>

    <!-- Create / Edit Showtime -->
    <section class="panel showtime-form">
      <div class="section-heading">
        <div>
          <h2>{{ isEditing ? 'Edit Showtime' : 'Create New Showtime' }}</h2>
          <p>{{ isEditing ? 'Update the selected screening details.' : 'Choose a movie, hall and screening time.' }}</p>
        </div>
        <span v-if="isEditing" class="badge brand">Editing</span>
      </div>

      <form @submit.prevent="saveShowtime">
        <div class="form-grid three">
          <div class="field">
            <label for="movie">Movie</label>
            <select id="movie" v-model="selectedMovieId" required>
              <option value="" disabled>Select a movie</option>
              <option v-for="movie in movies" :key="movie.id" :value="movie.id">
                {{ movie.title }} ({{ movie.duration_minutes }} min)
              </option>
            </select>
            <small v-if="movies.length === 0">No movies available.</small>
          </div>

          <div class="field">
            <label for="hall">Cinema Hall</label>
            <select id="hall" v-model="selectedHallId" required>
              <option value="" disabled>Select a hall</option>
              <option
                v-for="hall in availableHalls"
                :key="hall.id"
                :value="hall.id"
                :disabled="!hall.is_active && hall.id !== selectedHallId"
              >
                {{ hall.name }}{{ hall.is_active ? '' : ' (Inactive)' }}
              </option>
            </select>
            <small v-if="activeHalls.length === 0 && !isEditing">No active halls available.</small>
          </div>

          <div class="field">
            <label for="basePrice">Ticket Price ($)</label>
            <input id="basePrice" v-model="basePrice" type="number" min="0" step="0.01" required />
          </div>

          <div class="field">
            <label for="showDate">Screening Date (Cambodia Time)</label>
            <input id="showDate" v-model="showDate" type="date" :min="minimumDate" required />
          </div>

          <div class="field">
            <label for="showTime">Start Time (Cambodia Time)</label>
            <input id="showTime" v-model="showTime" type="time" required />
          </div>
        </div>

        <Transition name="fade">
          <div v-if="selectedMovie && calculatedEndTime" class="duration-preview">
            <div>
              <span>Movie Duration</span>
              <strong>{{ selectedMovie.duration_minutes }} minutes</strong>
            </div>
            <div>
              <span>Automatically Calculated End Time</span>
              <strong>{{ calculatedEndTime }}</strong>
            </div>
          </div>
        </Transition>

        <div class="form-actions">
          <button
            type="submit"
            class="btn-primary"
            :disabled="saving || loading || movies.length === 0 || availableHalls.length === 0"
          >
            <span class="material-symbols-rounded">{{ isEditing ? 'save' : 'add' }}</span>
            {{ saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Showtime' }}
          </button>
          <button type="button" class="btn-glass" :disabled="saving" @click="resetForm">
            {{ isEditing ? 'Cancel Editing' : 'Reset' }}
          </button>
        </div>
      </form>
    </section>

    <!-- Showtime List -->
    <section class="panel showtime-list">
      <div class="section-heading">
        <div>
          <h2>All Showtimes</h2>
          <p>{{ showtimes.length }} showtime(s) registered</p>
        </div>
      </div>

      <div v-if="loading && showtimes.length === 0" class="skeleton-stack" aria-busy="true">
        <div v-for="n in 4" :key="n" class="skeleton row-skeleton"></div>
      </div>

      <div v-else-if="showtimes.length === 0" class="empty-state">
        <span class="material-symbols-rounded">event_busy</span>
        <p>No showtimes found. Create your first showtime above.</p>
      </div>

      <div v-else class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Movie</th>
              <th>Hall</th>
              <th>Screening Time</th>
              <th>Ticket Price</th>
              <th>Bookings</th>
              <th>Reservations</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <TransitionGroup name="list" tag="tbody">
            <tr v-for="showtime in showtimes" :key="showtime.id">
              <td class="movie-name">{{ getMovieTitle(showtime.movie_id) }}</td>
              <td>{{ getHallName(showtime.hall_id) }}</td>
              <td>
                <div class="time-cell">
                  <strong>{{ formatDateTime(showtime.starts_at) }}</strong>
                  <span>Until {{ formatDateTime(showtime.ends_at) }}</span>
                </div>
              </td>
              <td class="price">${{ Number(showtime.base_price).toFixed(2) }}</td>
              <td><span class="count">{{ bookingCounts[showtime.id] || 0 }}</span></td>
              <td><span class="count">{{ reservationCounts[showtime.id] || 0 }}</span></td>
              <td>
                <span class="badge" :class="showtime.status">{{ showtime.status.replace('_', ' ') }}</span>
              </td>
              <td>
                <button
                  v-if="canEditShowtime(showtime)"
                  type="button"
                  class="btn-glass btn-sm"
                  :disabled="saving"
                  @click="editShowtime(showtime)"
                >
                  <span class="material-symbols-rounded icon-sm">edit</span>
                  Edit
                </button>
                <span v-else class="locked-label">
                  <span class="material-symbols-rounded icon-sm">lock</span>
                  Protected
                </span>
              </td>
            </tr>
          </TransitionGroup>
        </table>
      </div>

      <p class="table-note">
        <span class="material-symbols-rounded icon-sm">info</span>
        Only scheduled showtimes without existing bookings or reservations can be edited.
        The database independently protects booked showtimes and prevents overlapping screenings.
      </p>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { supabase } from '../../services/supabase'

const movies = ref([])
const halls = ref([])
const showtimes = ref([])
const bookingCounts = ref({})
const reservationCounts = ref({})

const loading = ref(false)
const saving = ref(false)

const selectedShowtimeId = ref('')
const selectedMovieId = ref('')
const selectedHallId = ref('')
const showDate = ref('')
const showTime = ref('')
const basePrice = ref('5.00')

const errorMessage = ref('')
const successMessage = ref('')

const isEditing = computed(() => Boolean(selectedShowtimeId.value))

const selectedMovie = computed(() =>
  movies.value.find(movie => movie.id === selectedMovieId.value)
)

const activeHalls = computed(() =>
  halls.value.filter(hall => hall.is_active)
)

// During editing, keep the current hall selectable even if it
// has since been deactivated.
const availableHalls = computed(() =>
  halls.value.filter(hall =>
    hall.is_active || hall.id === selectedHallId.value
  )
)

function cambodiaDateTime(date, time) {
  // Cambodia uses UTC+7.
  return new Date(`${date}T${time}:00+07:00`)
}

function getCambodiaParts(value) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Phnom_Penh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(new Date(value))

  return Object.fromEntries(
    parts
      .filter(part => part.type !== 'literal')
      .map(part => [part.type, part.value])
  )
}

const minimumDate = computed(() => {
  const parts = getCambodiaParts(new Date())

  return `${parts.year}-${parts.month}-${parts.day}`
})

const calculatedEndTime = computed(() => {
  if (!selectedMovie.value || !showDate.value || !showTime.value) {
    return ''
  }

  const duration = Number(selectedMovie.value.duration_minutes)

  if (!Number.isFinite(duration) || duration <= 0) return ''

  const start = cambodiaDateTime(showDate.value, showTime.value)

  if (Number.isNaN(start.getTime())) return ''

  const end = new Date(start.getTime() + duration * 60000)

  return end.toLocaleTimeString('en-KH', {
    timeZone: 'Asia/Phnom_Penh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  })
})

async function loadData() {
  loading.value = true
  errorMessage.value = ''

  try {
    const [
      movieResult,
      hallResult,
      showtimeResult,
      bookingResult,
      reservationResult
    ] = await Promise.all([
      supabase
        .from('movies')
        .select('id, title, duration_minutes, status')
        .order('title'),

      // Load all halls so historical showtimes still display
      // their correct hall name.
      supabase
        .from('cinema_halls')
        .select('id, name, is_active')
        .order('name'),

      supabase
        .from('showtimes')
        .select('id, movie_id, hall_id, starts_at, ends_at, base_price, status')
        .order('starts_at', { ascending: false }),

      supabase
        .from('bookings')
        .select('showtime_id'),

      // The database trigger also protects showtimes with
      // reservations, so the UI must check them too.
      supabase
        .from('seat_reservations')
        .select('showtime_id')
    ])

    if (movieResult.error) throw movieResult.error
    if (hallResult.error) throw hallResult.error
    if (showtimeResult.error) throw showtimeResult.error
    if (bookingResult.error) throw bookingResult.error
    if (reservationResult.error) throw reservationResult.error

    movies.value = movieResult.data || []
    halls.value = hallResult.data || []
    showtimes.value = showtimeResult.data || []

    const bookings = {}
    const reservations = {}

    for (const booking of bookingResult.data || []) {
      if (!booking.showtime_id) continue

      bookings[booking.showtime_id] =
        (bookings[booking.showtime_id] || 0) + 1
    }

    for (const reservation of reservationResult.data || []) {
      if (!reservation.showtime_id) continue

      reservations[reservation.showtime_id] =
        (reservations[reservation.showtime_id] || 0) + 1
    }

    bookingCounts.value = bookings
    reservationCounts.value = reservations
  } catch (error) {
    errorMessage.value =
      error.message || 'Failed to load showtime information.'
  } finally {
    loading.value = false
  }
}

function getMovieTitle(movieId) {
  return movies.value.find(movie => movie.id === movieId)?.title ||
    'Unknown movie'
}

function getHallName(hallId) {
  return halls.value.find(hall => hall.id === hallId)?.name ||
    'Unknown hall'
}

function formatDateTime(value) {
  if (!value) return '-'

  return new Date(value).toLocaleString('en-KH', {
    timeZone: 'Asia/Phnom_Penh',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  })
}

function hasBookings(showtimeId) {
  return (bookingCounts.value[showtimeId] || 0) > 0
}

function hasReservations(showtimeId) {
  return (reservationCounts.value[showtimeId] || 0) > 0
}

function canEditShowtime(showtime) {
  return (
    showtime.status === 'scheduled' &&
    !hasBookings(showtime.id) &&
    !hasReservations(showtime.id)
  )
}

function resetForm() {
  selectedShowtimeId.value = ''
  selectedMovieId.value = ''
  selectedHallId.value = ''
  showDate.value = ''
  showTime.value = ''
  basePrice.value = '5.00'
}

function editShowtime(showtime) {
  errorMessage.value = ''
  successMessage.value = ''

  if (!canEditShowtime(showtime)) {
    errorMessage.value =
      'This showtime cannot be edited because it has bookings or reservations.'
    return
  }

  const parts = getCambodiaParts(showtime.starts_at)

  selectedShowtimeId.value = showtime.id
  selectedMovieId.value = showtime.movie_id
  selectedHallId.value = showtime.hall_id

  showDate.value = `${parts.year}-${parts.month}-${parts.day}`
  showTime.value = `${parts.hour}:${parts.minute}`

  basePrice.value = Number(showtime.base_price).toFixed(2)

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  })
}

async function saveShowtime() {
  errorMessage.value = ''
  successMessage.value = ''

  if (
    !selectedMovieId.value ||
    !selectedHallId.value ||
    !showDate.value ||
    !showTime.value
  ) {
    errorMessage.value = 'Please complete all required fields.'
    return
  }

  const movie = selectedMovie.value

  const hall = halls.value.find(
    item => item.id === selectedHallId.value
  )

  if (!movie || !hall) {
    errorMessage.value = 'Please select a valid movie and hall.'
    return
  }

  if (!hall.is_active && hall.id !== selectedHallId.value) {
    errorMessage.value = 'Please select an active hall.'
    return
  }

  const duration = Number(movie.duration_minutes)
  const price = Number(basePrice.value)

  if (!Number.isFinite(duration) || duration <= 0) {
    errorMessage.value = 'The selected movie has an invalid duration.'
    return
  }

  if (!Number.isFinite(price) || price < 0) {
    errorMessage.value = 'Please enter a valid ticket price.'
    return
  }

  const startsAt = cambodiaDateTime(showDate.value, showTime.value)

  if (Number.isNaN(startsAt.getTime())) {
    errorMessage.value = 'Please enter a valid showtime.'
    return
  }

  if (startsAt.getTime() <= Date.now()) {
    errorMessage.value = 'The showtime must be in the future.'
    return
  }

  const endsAt = new Date(
    startsAt.getTime() + duration * 60000
  )

  const showtimeData = {
    movie_id: movie.id,
    hall_id: hall.id,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    base_price: price
  }

  saving.value = true

  try {
    if (isEditing.value) {
      // Recheck current UI counts before attempting the update.
      const currentShowtime = showtimes.value.find(
        item => item.id === selectedShowtimeId.value
      )

      if (!currentShowtime || !canEditShowtime(currentShowtime)) {
        throw new Error(
          'This showtime is now protected because it has bookings or reservations. Refresh the page.'
        )
      }

      const { error } = await supabase
        .from('showtimes')
        .update(showtimeData)
        .eq('id', selectedShowtimeId.value)

      if (error) throw error

      successMessage.value = 'Showtime updated successfully.'
    } else {
      const { error } = await supabase
        .from('showtimes')
        .insert({
          ...showtimeData,
          status: 'scheduled'
        })

      if (error) throw error

      successMessage.value = 'Showtime created successfully.'
    }

    resetForm()
    await loadData()
  } catch (error) {
    const message = error.message || ''

    if (
      error.code === '23P01' ||
      message.toLowerCase().includes('no_overlapping')
    ) {
      errorMessage.value =
        'Scheduling conflict! This hall already has another showtime during that period.'
    } else if (
      message.toLowerCase().includes('existing bookings or reservations')
    ) {
      errorMessage.value =
        'This showtime cannot be edited because it has existing bookings or reservations.'
    } else {
      errorMessage.value =
        message || 'Unable to save showtime.'
    }
  } finally {
    saving.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.admin-showtimes { display: grid; gap: 20px; }

.panel { display: grid; gap: 20px; padding: 24px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); box-shadow: var(--shadow-sm); min-width: 0; }
.section-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.section-heading p { font-size: 0.86rem; color: var(--text-2); }

form { display: grid; gap: 20px; }
.form-grid.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.field small { font-size: 0.78rem; color: var(--warning); }

.duration-preview { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; padding: 16px 18px; background: var(--azure-soft); border-radius: var(--radius-md); }
.duration-preview span { display: block; font-size: 0.76rem; color: var(--text-2); }
.duration-preview strong { color: var(--azure); }

.form-actions { display: flex; flex-wrap: wrap; gap: 12px; }

.table-wrap table { min-width: 900px; }
.movie-name { font-weight: 600; }
.price { font-weight: 600; color: var(--azure); }
.time-cell { display: grid; }
.time-cell span { font-size: 0.78rem; color: var(--text-2); }
.count { display: inline-grid; place-items: center; min-width: 30px; padding: 2px 8px; font-weight: 600; background: var(--surface-2); border-radius: var(--radius-pill); }
.locked-label { display: inline-flex; align-items: center; gap: 4px; font-size: 0.82rem; color: var(--text-2); }
.table-note { display: flex; align-items: flex-start; gap: 6px; font-size: 0.82rem; color: var(--text-2); }

.skeleton-stack { display: grid; gap: 10px; }
.row-skeleton { height: 56px; }
.spinning { animation: spin 0.9s linear infinite; }

@media (max-width: 1000px) { .form-grid.three { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) {
  .panel { padding: 18px 16px; }
  .form-grid.three, .duration-preview { grid-template-columns: 1fr; }
  .form-actions > * { flex: 1 1 100%; }
}
</style>
