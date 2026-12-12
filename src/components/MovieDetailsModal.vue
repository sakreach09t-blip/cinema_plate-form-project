<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '../services/supabase'

// `movie` is null while the dialog is closed. The dialog keeps showing the
// last movie while it plays its leave animation.
const props = defineProps({
  movie: { type: Object, default: null }
})

const emit = defineEmits(['close'])

const router = useRouter()

const availableShowtimes = ref([])
const showtimesLoading = ref(false)
const showtimesError = ref('')
const posterFailed = ref(false)
const closeButton = ref(null)

const open = computed(() => Boolean(props.movie))
const current = ref(props.movie)

// Prevent outdated requests from replacing newer results.
let showtimeRequestId = 0

async function loadShowtimes() {
  const requestId = ++showtimeRequestId

  availableShowtimes.value = []
  showtimesError.value = ''
  showtimesLoading.value = false

  if (!current.value) return

  // Coming Soon movies do not have bookable showtimes.
  if (current.value.status !== 'now_showing') return

  showtimesLoading.value = true

  try {
    const { data, error } = await supabase
      .from('showtimes')
      .select(`
        id,
        starts_at,
        ends_at,
        base_price,
        cinema_halls (
          name
        )
      `)
      .eq('movie_id', current.value.id)
      .eq('status', 'scheduled')
      .gte('starts_at', new Date().toISOString())
      .order('starts_at', { ascending: true })

    if (error) throw error

    if (requestId !== showtimeRequestId) return

    availableShowtimes.value = data ?? []
  } catch (error) {
    if (requestId !== showtimeRequestId) return

    console.error('Failed to load showtimes:', error)
    showtimesError.value = 'Unable to load showtimes. Please try again.'
  } finally {
    if (requestId === showtimeRequestId) {
      showtimesLoading.value = false
    }
  }
}

function formatShowtime(date) {
  return new Date(date).toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function close() {
  showtimeRequestId++
  emit('close')
}

// Navigate to the seat map for the selected showtime.
function goToSeatSelection(showtimeId) {
  if (!showtimeId) return

  close()

  router.push({
    name: 'SeatSelection',
    params: { showtimeId }
  })
}

function onKeydown(event) {
  if (event.key === 'Escape' && open.value) close()
}

watch(
  () => props.movie,
  async movie => {
    if (!movie) {
      showtimeRequestId++
      document.body.style.overflow = ''
      return
    }

    current.value = movie
    posterFailed.value = false
    document.body.style.overflow = 'hidden'
    loadShowtimes()

    await nextTick()
    closeButton.value?.focus()
  },
  { immediate: true }
)

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  showtimeRequestId++
  window.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
    <div v-if="open && current" class="modal-backdrop" @click.self="close">
      <section class="modal modal-lg details" role="dialog" aria-modal="true" :aria-label="current.title + ' details'">
        <button ref="closeButton" type="button" class="close icon-btn" aria-label="Close movie details" @click="close">
          <span class="material-symbols-rounded">close</span>
        </button>

        <div class="header">
          <img
            v-if="current.poster_url && !posterFailed"
            :src="current.poster_url"
            :alt="current.title + ' poster'"
            class="poster"
            @error="posterFailed = true"
          />
          <div v-else class="poster placeholder">
            <span class="material-symbols-rounded">movie</span>
          </div>

          <div class="header-info">
            <span class="badge" :class="current.status">{{ current.statusLabel }}</span>
            <h2>{{ current.title }}</h2>
            <p class="meta">
              <span class="material-symbols-rounded icon-sm">schedule</span>
              {{ current.duration }}
            </p>
            <p v-if="current.release_date" class="meta">
              <span class="material-symbols-rounded icon-sm">event</span>
              Release date: {{ current.release_date }}
            </p>
          </div>
        </div>

        <div class="section">
          <h3>About This Movie</h3>
          <p class="text-muted">{{ current.synopsis || 'No movie description available yet.' }}</p>
        </div>

        <div class="section">
          <h3>{{ current.status === 'now_showing' ? 'Available Showtimes' : 'Coming Soon' }}</h3>

          <template v-if="current.status === 'now_showing'">
            <div v-if="showtimesLoading" class="showtime-list" aria-busy="true">
              <div v-for="n in 2" :key="n" class="skeleton skeleton-row"></div>
            </div>

            <div v-else-if="showtimesError" class="alert error">
              <span class="material-symbols-rounded">error</span>
              <div>
                {{ showtimesError }}
                <button type="button" class="btn-secondary btn-sm retry" @click="loadShowtimes">Try Again</button>
              </div>
            </div>

            <div v-else-if="availableShowtimes.length === 0" class="empty">
              <span class="material-symbols-rounded">event_busy</span>
              No upcoming showtimes are available for this movie.
            </div>

            <div v-else class="showtime-list">
              <article v-for="(showtime, i) in availableShowtimes" :key="showtime.id" class="showtime reveal" :style="{ '--i': i }">
                <div class="showtime-info">
                  <strong>{{ formatShowtime(showtime.starts_at) }}</strong>
                  <p>
                    <span class="material-symbols-rounded icon-sm">meeting_room</span>
                    {{ showtime.cinema_halls?.name || 'Cinema Hall' }}
                  </p>
                </div>

                <div class="showtime-action">
                  <div class="price">
                    <small>Ticket price</small>
                    <strong>${{ Number(showtime.base_price).toFixed(2) }}</strong>
                  </div>
                  <button type="button" class="btn-primary btn-sm" @click="goToSeatSelection(showtime.id)">
                    Select Seats
                    <span class="material-symbols-rounded icon-sm">arrow_forward</span>
                  </button>
                </div>
              </article>
            </div>
          </template>

          <p v-else class="empty">
            <span class="material-symbols-rounded">hourglass_top</span>
            This movie is not available for booking yet. Please check again when showtimes are announced.
          </p>
        </div>
      </section>
    </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.details { position: relative; padding: 28px; display: grid; gap: 24px; }

.close { position: absolute; top: 16px; right: 16px; z-index: 2; width: 40px; height: 40px; }

.header { display: flex; gap: 20px; padding-right: 44px; }

.poster {
  width: 130px;
  aspect-ratio: 2 / 3;
  flex-shrink: 0;
  object-fit: cover;
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-md);
}
.poster.placeholder { display: grid; place-items: center; color: var(--azure); background: var(--violet); }
.poster.placeholder .material-symbols-rounded { font-size: 40px; }

.header-info { display: grid; align-content: center; gap: 8px; min-width: 0; justify-items: start; }
.header-info h2 { overflow-wrap: anywhere; }
.meta { display: flex; align-items: center; gap: 6px; font-size: 0.88rem; color: var(--text-2); }

.section { display: grid; gap: 10px; }

.showtime-list { display: grid; gap: 10px; }

.showtime {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  transition: border-color var(--t-base), background var(--t-base);
}
.showtime:hover { border-color: var(--azure); background: var(--azure-soft); }

.showtime-info strong { display: block; font-size: 0.95rem; }
.showtime-info p { display: flex; align-items: center; gap: 6px; margin-top: 2px; font-size: 0.84rem; color: var(--text-2); }

.showtime-action { display: flex; align-items: center; gap: 16px; }
.price { display: grid; text-align: right; line-height: 1.25; }
.price small { font-size: 0.7rem; color: var(--text-2); }
.price strong { font-size: 1.05rem; color: var(--azure); }

.skeleton-row { height: 70px; }

.empty {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px;
  font-size: 0.9rem;
  color: var(--text-2);
  background: var(--surface-2);
  border-radius: var(--radius-md);
}
.empty .material-symbols-rounded { color: var(--azure); }
.retry { margin-left: 8px; }

@media (max-width: 560px) {
  .details { padding: 20px 16px; gap: 20px; }
  .header { flex-direction: column; padding-right: 0; align-items: flex-start; padding-top: 28px; }
  .poster { width: 110px; }
  .showtime { flex-direction: column; align-items: stretch; }
  .showtime-action { justify-content: space-between; }
}
</style>
