<template>
  <div class="admin-seats">
    <header class="page-header">
      <div>
        <span class="eyebrow">Cinema management</span>
        <h1>Seat Layout Management</h1>
        <p class="subtitle">View and manage the seat layout of each cinema hall.</p>
      </div>
      <button type="button" class="btn-glass" :disabled="loading || !selectedHallId" @click="loadSeats">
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

    <section class="panel hall-selector">
      <div class="field">
        <label for="hallSelect">Select Cinema Hall</label>
        <select id="hallSelect" v-model="selectedHallId" @change="loadSeats">
          <option value="" disabled>Select a hall</option>
          <option v-for="hall in halls" :key="hall.id" :value="hall.id" :disabled="!hall.is_active">
            {{ hall.name }}{{ hall.is_active ? '' : ' (Inactive)' }}
          </option>
        </select>
      </div>
      <p v-if="selectedHall" class="managing">
        <span class="material-symbols-rounded icon-sm">meeting_room</span>
        Managing layout for <strong>{{ selectedHall.name }}</strong>
      </p>
    </section>

    <section v-if="selectedHallId" class="stats-grid">
      <div class="stat-card">
        <span>Total Seats</span>
        <strong>{{ seats.length }}</strong>
      </div>
      <div class="stat-card">
        <span>Active Seats</span>
        <strong class="active-number">{{ activeSeats }}</strong>
      </div>
      <div class="stat-card">
        <span>Inactive Seats</span>
        <strong class="inactive-number">{{ inactiveSeats }}</strong>
      </div>
    </section>

    <div v-if="selectedHallId" class="seat-forms">
      <section class="panel">
        <div class="section-heading">
          <h2>Add a Seat</h2>
          <p>Add an individual seat to the selected hall.</p>
        </div>
        <form class="seat-form" @submit.prevent="addSeat">
          <div class="field">
            <label for="rowLabel">Row Label</label>
            <input id="rowLabel" v-model="rowLabel" type="text" placeholder="Example: A" maxlength="3" required />
          </div>
          <div class="field">
            <label for="seatNumber">Seat Number</label>
            <input id="seatNumber" v-model="seatNumber" type="number" min="1" step="1" placeholder="Example: 1"
              required />
          </div>
          <button type="submit" class="btn-primary" :disabled="saving">
            <span class="material-symbols-rounded icon-sm">add</span>
            {{ saving ? 'Adding...' : 'Add Seat' }}
          </button>
        </form>
      </section>

      <section class="panel">
        <div class="section-heading">
          <h2>Remove a Seat</h2>
          <p>Remove an unused seat or deactivate a seat with booking history.</p>
        </div>
        <form class="seat-form" @submit.prevent="removeSeatByPosition">
          <div class="field">
            <label for="removeRowLabel">Row Label</label>
            <input id="removeRowLabel" v-model="removeRowLabel" type="text" placeholder="Example: A" maxlength="3"
              required />
          </div>
          <div class="field">
            <label for="removeSeatNumber">Seat Number</label>
            <input id="removeSeatNumber" v-model="removeSeatNumber" type="number" min="1" step="1"
              placeholder="Example: 1" required />
          </div>
          <button type="submit" class="btn-danger">
            <span class="material-symbols-rounded icon-sm">delete</span>
            Remove Seat
          </button>
        </form>
      </section>
    </div>

    <section v-if="selectedHallId" class="panel layout-card">
      <div class="section-heading">
        <h2>Seat Layout</h2>
        <p>Click a seat to activate or deactivate it.</p>
      </div>

      <div class="legend">
        <span><i class="legend-box available"></i> Active</span>
        <span><i class="legend-box unavailable"></i> Inactive</span>
      </div>

      <div v-if="loading" class="skeleton layout-skeleton" aria-busy="true"></div>

      <div v-else-if="seats.length === 0" class="empty-state">
        <span class="material-symbols-rounded">event_seat</span>
        <p>No seats found in this hall.</p>
      </div>

      <div v-else class="seat-scroll">
        <div class="screen">Screen</div>
        <div class="seat-layout">
          <div v-for="row in seatRows" :key="row.label" class="seat-row">
            <span class="row-label">{{ row.label }}</span>
            <div class="seat-list">
              <button v-for="seat in row.seats" :key="seat.id" type="button" class="seat"
                :class="seat.is_active ? 'seat-active' : 'seat-inactive'"
                :title="`Seat ${seat.row_label}${seat.seat_number} - ${seat.is_active ? 'Active' : 'Inactive'}`"
                :aria-label="`Seat ${seat.row_label}${seat.seat_number}, ${seat.is_active ? 'active' : 'inactive'}`"
                @click="toggleSeatStatus(seat)">
                {{ seat.seat_number }}
              </button>
            </div>
            <span class="row-label">{{ row.label }}</span>
          </div>
        </div>
      </div>

      <p class="layout-note">
        <span class="material-symbols-rounded icon-sm">info</span>
        Seat status controls availability for new reservations. Existing booking records are not deleted.
      </p>
    </section>

    <div v-else class="empty-state">
      <span class="material-symbols-rounded">event_seat</span>
      <p>{{ halls.length ? 'Select a hall to manage its seat layout.' : 'No cinema halls available.' }}</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { supabase } from '../../services/supabase'

const halls = ref([])
const seats = ref([])
const selectedHallId = ref('')

const loading = ref(false)
const saving = ref(false)

const rowLabel = ref('')
const seatNumber = ref('')
const removeRowLabel = ref('')
const removeSeatNumber = ref('')

const errorMessage = ref('')
const successMessage = ref('')

const selectedHall = computed(() =>
  halls.value.find(hall => hall.id === selectedHallId.value)
)

const activeSeats = computed(() =>
  seats.value.filter(seat => seat.is_active).length
)

const inactiveSeats = computed(() =>
  seats.value.filter(seat => !seat.is_active).length
)

const seatRows = computed(() => {
  const grouped = {}

  seats.value.forEach(seat => {
    if (!grouped[seat.row_label]) {
      grouped[seat.row_label] = []
    }

    grouped[seat.row_label].push(seat)
  })

  return Object.keys(grouped)
    .sort()
    .map(row => ({
      label: row,
      seats: grouped[row].sort(
        (a, b) => Number(a.seat_number) - Number(b.seat_number)
      )
    }))
})

async function loadHalls() {
  errorMessage.value = ''

  const { data, error } = await supabase
    .from('cinema_halls')
    .select('id, name, is_active')
    .order('name')

  if (error) {
    errorMessage.value = error.message
    return
  }

  halls.value = data || []

  if (!selectedHallId.value && halls.value.length > 0) {
    selectedHallId.value = halls.value[0].id
  }

  if (
    selectedHallId.value &&
    !halls.value.some(hall => hall.id === selectedHallId.value)
  ) {
    selectedHallId.value = halls.value[0]?.id || ''
  }

  if (selectedHallId.value) {
    await loadSeats()
  }
}

async function loadSeats() {
  if (!selectedHallId.value) {
    seats.value = []
    return
  }

  loading.value = true
  errorMessage.value = ''

  try {
    const { data, error } = await supabase
      .from('seats')
      .select('id, hall_id, row_label, seat_number, is_active')
      .eq('hall_id', selectedHallId.value)
      .order('row_label')
      .order('seat_number')

    if (error) throw error

    seats.value = data || []
  } catch (error) {
    errorMessage.value = error.message || 'Unable to load seats.'
  } finally {
    loading.value = false
  }
}

async function addSeat() {
  errorMessage.value = ''
  successMessage.value = ''

  const row = rowLabel.value.trim().toUpperCase()
  const number = Number(seatNumber.value)

  if (!selectedHallId.value) {
    errorMessage.value = 'Please select a hall.'
    return
  }

  if (!row || !/^[A-Z]+$/.test(row)) {
    errorMessage.value = 'Enter a valid row label, such as A or AA.'
    return
  }

  if (!Number.isInteger(number) || number < 1) {
    errorMessage.value = 'Seat number must be a positive whole number.'
    return
  }

  const duplicate = seats.value.some(
    seat =>
      seat.row_label.toUpperCase() === row &&
      Number(seat.seat_number) === number
  )

  if (duplicate) {
    errorMessage.value = `Seat ${row}${number} already exists.`
    return
  }

  saving.value = true

  try {
    const { error } = await supabase
      .from('seats')
      .insert({
        hall_id: selectedHallId.value,
        row_label: row,
        seat_number: number,
        is_active: true
      })

    if (error) throw error

    successMessage.value = `Seat ${row}${number} added successfully.`

    rowLabel.value = ''
    seatNumber.value = ''

    await loadSeats()
  } catch (error) {
    errorMessage.value = error.message || 'Unable to add seat.'
  } finally {
    saving.value = false
  }
}

async function toggleSeatStatus(seat) {
  const nextStatus = !seat.is_active
  const seatName = `${seat.row_label}${seat.seat_number}`

  const message = nextStatus
    ? `Activate seat ${seatName}?`
    : `Deactivate seat ${seatName}? It will no longer be available for new reservations.`

  if (!window.confirm(message)) return

  errorMessage.value = ''
  successMessage.value = ''

  try {
    const { error } = await supabase
      .from('seats')
      .update({ is_active: nextStatus })
      .eq('id', seat.id)
      .eq('hall_id', selectedHallId.value)

    if (error) throw error

    successMessage.value = nextStatus
      ? `Seat ${seatName} activated.`
      : `Seat ${seatName} deactivated.`

    await loadSeats()
  } catch (error) {
    errorMessage.value = error.message || 'Unable to update seat.'
  }
}

async function removeSeat(seat) {
  const seatName = `${seat.row_label}${seat.seat_number}`

  errorMessage.value = ''
  successMessage.value = ''

  try {
    // Check booking history
    const { data: bookings, error: bookingError } = await supabase
      .from('booking_seats')
      .select('booking_id')
      .eq('seat_id', seat.id)
      .limit(1)

    if (bookingError) throw bookingError

    // Check reservation history
    const { data: reservations, error: reservationError } = await supabase
      .from('seat_reservations')
      .select('id')
      .eq('seat_id', seat.id)
      .limit(1)

    if (reservationError) throw reservationError

    // Referenced seats must be preserved
    if (bookings.length > 0 || reservations.length > 0) {
      const { error } = await supabase
        .from('seats')
        .update({ is_active: false })
        .eq('id', seat.id)

      if (error) throw error

      successMessage.value =
        `Seat ${seatName} has booking or reservation history. It was deactivated instead of deleted.`

      await loadSeats()
      return
    }

    const confirmed = window.confirm(
      `Permanently remove seat ${seatName}? This cannot be undone.`
    )

    if (!confirmed) return

    const { error } = await supabase
      .from('seats')
      .delete()
      .eq('id', seat.id)

    if (error) throw error

    successMessage.value = `Seat ${seatName} permanently removed.`

    await loadSeats()
  } catch (error) {
    errorMessage.value = error.message || 'Unable to remove seat.'
  }
}

async function removeSeatByPosition() {
  errorMessage.value = ''
  successMessage.value = ''

  const row = removeRowLabel.value.trim().toUpperCase()
  const number = Number(removeSeatNumber.value)

  if (!row || !Number.isInteger(number) || number < 1) {
    errorMessage.value = 'Enter a valid row and seat number.'
    return
  }

  const seat = seats.value.find(
    item =>
      item.row_label.toUpperCase() === row &&
      Number(item.seat_number) === number
  )

  if (!seat) {
    errorMessage.value = `Seat ${row}${number} does not exist.`
    return
  }

  await removeSeat(seat)

  if (successMessage.value) {
    removeRowLabel.value = ''
    removeSeatNumber.value = ''
  }
}

onMounted(loadHalls)
</script>

<style scoped>
.admin-seats {
  display: grid;
  gap: 16px;
}

.panel {
  display: grid;
  gap: 16px;
  padding: 24px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  min-width: 0;
}

.section-heading p {
  font-size: 0.86rem;
  color: var(--text-2);
}

.hall-selector {
  grid-template-columns: minmax(220px, 360px) 1fr;
  align-items: end;
}

.managing {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-bottom: 12px;
  color: var(--text-2);
}

.managing strong {
  color: var(--text);
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.stat-card {
  display: grid;
  gap: 2px;
  padding: 18px 20px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.stat-card span {
  font-size: 0.82rem;
  color: var(--text-2);
}

.stat-card strong {
  font-size: 1.8rem;
  letter-spacing: -0.02em;
}

.active-number {
  color: var(--success);
}

.inactive-number {
  color: var(--danger);
}

.seat-forms {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.seat-form {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  align-items: end;
}

.seat-form button {
  grid-column: 1 / -1;
}

.legend {
  display: flex;
  gap: 20px;
  font-size: 0.84rem;
  color: var(--text-2);
}

.legend span {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.legend-box {
  width: 16px;
  height: 16px;
  border-radius: 5px;
}

.legend-box.available {
  background: var(--azure);
}

.legend-box.unavailable {
  background: #fff;
  border: 2px dashed var(--border-strong);
}

.seat-scroll {
  overflow-x: auto;
  padding-bottom: 8px;
  -webkit-overflow-scrolling: touch;
}

.seat-scroll>* {
  min-width: max-content;
  margin-inline: auto;
}

.screen {
  width: min(70%, 520px);
  margin-bottom: 26px;
  padding: 8px 0;
  text-align: center;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.3em;
  text-transform: uppercase;
  color: var(--azure);
  background: linear-gradient(180deg, var(--violet), transparent);
  border-top: 3px solid var(--azure);
  border-radius: 50% 50% 0 0 / 14px 14px 0 0;
}

.seat-layout {
  display: grid;
  gap: 8px;
  justify-content: center;
}

.seat-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.row-label {
  width: 22px;
  text-align: center;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-2);
}

.seat-list {
  display: flex;
  gap: 6px;
}

.seat {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  font-size: 0.76rem;
  font-weight: 600;
  border-radius: 10px 10px 6px 6px;
  border: 2px solid transparent;
  transition: transform var(--t-fast) var(--ease), background var(--t-base), border-color var(--t-base);
}

.seat:hover {
  transform: translateY(-2px);
}

.seat:active {
  transform: scale(0.92);
}

.seat-active {
  color: #fff;
  background: var(--azure);
}

.seat-inactive {
  color: var(--text-3);
  background: #fff;
  border-color: var(--border-strong);
  border-style: dashed;
}

.layout-note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 0.82rem;
  color: var(--text-2);
}

.layout-skeleton {
  height: 240px;
  border-radius: var(--radius-lg);
}

.spinning {
  animation: spin 0.9s linear infinite;
}

@media (max-width: 900px) {
  .seat-forms {
    grid-template-columns: 1fr;
  }

  .hall-selector {
    grid-template-columns: 1fr;
  }

  .managing {
    padding-bottom: 0;
  }
}

@media (max-width: 560px) {
  .panel {
    padding: 18px 16px;
  }

  .stats-grid {
    grid-template-columns: 1fr;
    gap: 10px;
  }

  .seat {
    width: 36px;
    height: 36px;
  }
}
</style>
