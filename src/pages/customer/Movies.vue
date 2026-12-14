<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { supabase } from '../../services/supabase'
import MovieCard from '../../components/MovieCard.vue'
import MovieDetailsModal from '../../components/MovieDetailsModal.vue'

const route = useRoute()
const router = useRouter()

const movies = ref([])
const loading = ref(true)
const errorMessage = ref('')

const selectedMovie = ref(null)
const favorites = ref([])

// Filters (the search text lives in the URL so the header search box can drive it)
const query = ref(typeof route.query.q === 'string' ? route.query.q : '')
const statusFilter = ref('all')

const statusTabs = [
  { value: 'all', label: 'All' },
  { value: 'now_showing', label: 'Now Showing' },
  { value: 'coming_soon', label: 'Coming Soon' }
]

watch(
  () => route.query.q,
  value => {
    query.value = typeof value === 'string' ? value : ''
  }
)

function updateQuery(value) {
  query.value = value
  const q = value.trim()
  router.replace({ query: q ? { q } : {} })
}

async function fetchMovies() {
  loading.value = true
  errorMessage.value = ''

  try {
    const { data, error } = await supabase
      .from('movies')
      .select(`
        id,
        title,
        synopsis,
        duration_minutes,
        poster_url,
        release_date,
        status
      `)
      .in('status', ['now_showing', 'coming_soon'])
      .order('release_date', {
        ascending: true,
        nullsFirst: false
      })

    if (error) throw error

    movies.value = (data ?? []).map(movie => ({
      ...movie,

      statusLabel: movie.status === 'now_showing'
        ? 'Now Showing'
        : 'Coming Soon',

      duration: Number.isFinite(movie.duration_minutes)
        ? `${movie.duration_minutes} min`
        : 'Runtime unavailable'
    }))
  } catch (error) {
    console.error('Failed to fetch movies:', error)
    errorMessage.value = 'Unable to load movies. Please try again.'
  } finally {
    loading.value = false
  }
}

const counts = computed(() => ({
  all: movies.value.length,
  now_showing: movies.value.filter(m => m.status === 'now_showing').length,
  coming_soon: movies.value.filter(m => m.status === 'coming_soon').length
}))

const filteredMovies = computed(() => {
  const text = query.value.toLowerCase().trim()

  return movies.value.filter(movie => {
    const matchesStatus = statusFilter.value === 'all' || movie.status === statusFilter.value
    const matchesText =
      !text ||
      movie.title?.toLowerCase().includes(text) ||
      movie.synopsis?.toLowerCase().includes(text)

    return matchesStatus && matchesText
  })
})

const nowShowingMovies = computed(() =>
  filteredMovies.value.filter(movie => movie.status === 'now_showing')
)

const comingSoonMovies = computed(() =>
  filteredMovies.value.filter(movie => movie.status === 'coming_soon')
)

function clearFilters() {
  statusFilter.value = 'all'
  updateQuery('')
}

function toggleFavorite(movieId) {
  favorites.value = favorites.value.includes(movieId)
    ? favorites.value.filter(id => id !== movieId)
    : [...favorites.value, movieId]
}

onMounted(fetchMovies)
</script>

<template>
  <div class="movies-page">
    <header class="page-header">
      <div>
        <span class="eyebrow">Catalogue</span>
        <h1>Movies</h1>
        <p class="subtitle">Browse everything that is showing now or arriving soon, then pick a showtime.</p>
      </div>
    </header>

    <div class="toolbar">
      <div class="search">
        <span class="material-symbols-rounded">search</span>
        <input
          type="search"
          :value="query"
          placeholder="Search by title or description"
          aria-label="Search movies"
          @input="updateQuery($event.target.value)"
        />
      </div>

      <div class="tabs" role="tablist" aria-label="Filter by status">
        <button
          v-for="tab in statusTabs"
          :key="tab.value"
          type="button"
          role="tab"
          class="tab"
          :class="{ active: statusFilter === tab.value }"
          :aria-selected="statusFilter === tab.value"
          @click="statusFilter = tab.value"
        >
          {{ tab.label }}
          <span class="tab-count">{{ counts[tab.value] }}</span>
        </button>
      </div>
    </div>

    <div v-if="loading" class="movie-grid" aria-busy="true">
      <div v-for="n in 8" :key="n" class="skeleton card-skeleton"></div>
    </div>

    <div v-else-if="errorMessage" class="empty-state">
      <span class="material-symbols-rounded">cloud_off</span>
      <p>{{ errorMessage }}</p>
      <button type="button" class="btn-primary" @click="fetchMovies">Try Again</button>
    </div>

    <div v-else-if="movies.length === 0" class="empty-state">
      <span class="material-symbols-rounded">movie_off</span>
      <p>There are no movies in the catalogue yet.</p>
    </div>

    <div v-else-if="filteredMovies.length === 0" class="empty-state">
      <span class="material-symbols-rounded">search_off</span>
      <p>No movies match your search.</p>
      <button type="button" class="btn-glass" @click="clearFilters">Clear filters</button>
    </div>

    <template v-else>
      <p class="result-count" aria-live="polite">
        Showing {{ filteredMovies.length }} {{ filteredMovies.length === 1 ? 'movie' : 'movies' }}
      </p>

      <section
        v-if="nowShowingMovies.length"
        class="movie-section"
        aria-labelledby="now-showing-title"
      >
        <div class="section-heading">
          <h2 id="now-showing-title">Now Showing</h2>
          <span class="count">{{ nowShowingMovies.length }} {{ nowShowingMovies.length === 1 ? 'movie' : 'movies' }}</span>
        </div>

        <TransitionGroup name="cards" tag="div" class="movie-grid">
          <MovieCard
            v-for="(movie, i) in nowShowingMovies"
            :key="movie.id"
            :movie="movie"
            :index="i"
            :show-favorite="true"
            :favorite="favorites.includes(movie.id)"
            @select="selectedMovie = $event"
            @toggle-favorite="toggleFavorite"
          />
        </TransitionGroup>
      </section>

      <section
        v-if="comingSoonMovies.length"
        class="movie-section"
        aria-labelledby="coming-soon-title"
      >
        <div class="section-heading">
          <h2 id="coming-soon-title">Coming Soon</h2>
          <span class="count">{{ comingSoonMovies.length }} {{ comingSoonMovies.length === 1 ? 'movie' : 'movies' }}</span>
        </div>

        <TransitionGroup name="cards" tag="div" class="movie-grid">
          <MovieCard
            v-for="(movie, i) in comingSoonMovies"
            :key="movie.id"
            :movie="movie"
            :index="i"
            :show-favorite="false"
            :favorite="favorites.includes(movie.id)"
            @select="selectedMovie = $event"
            @toggle-favorite="toggleFavorite"
          />
        </TransitionGroup>
      </section>
    </template>

    <MovieDetailsModal :movie="selectedMovie" @close="selectedMovie = null" />
  </div>
</template>

<style scoped>
.movies-page { display: grid; gap: 4px; }

.toolbar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 16px; margin-bottom: 24px; }

.search { position: relative; flex: 1 1 280px; max-width: 420px; }
.search .material-symbols-rounded { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); color: var(--text-3); pointer-events: none; }
.search input { padding-left: 44px; border-radius: var(--radius-pill); }

.tabs { display: flex; gap: 4px; padding: 4px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-pill); overflow-x: auto; max-width: 100%; }

.tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  padding: 0 16px;
  font-size: 0.86rem;
  font-weight: 500;
  color: var(--text-2);
  white-space: nowrap;
  background: transparent;
  border: 0;
  border-radius: var(--radius-pill);
  transition: all var(--t-base) var(--ease);
}
.tab:hover { color: var(--azure); }
.tab.active { color: #fff; background: var(--azure); box-shadow: var(--shadow-azure); }

.tab-count {
  min-width: 22px;
  padding: 1px 7px;
  font-size: 0.72rem;
  font-weight: 600;
  text-align: center;
  color: var(--azure);
  background: var(--azure-soft);
  border-radius: var(--radius-pill);
}
.tab.active .tab-count { color: var(--azure); background: #fff; }

.result-count { margin-bottom: 16px; font-size: 0.85rem; color: var(--text-2); }

.movie-section { margin-top: 24px; }
.section-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 20px; }
.section-heading h2 { margin: 0; font-size: 1.2rem; }
.count { font-size: 0.85rem; font-weight: 500; color: var(--text-2); }

.movie-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 24px; }
.card-skeleton { aspect-ratio: 2 / 3.7; border-radius: var(--radius-lg); }

.cards-move { transition: transform var(--t-slow) var(--ease); }
.cards-leave-active { display: none; }

@media (max-width: 520px) {
  .movie-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
  .toolbar { align-items: stretch; }
  .search { max-width: none; }
}
</style>
