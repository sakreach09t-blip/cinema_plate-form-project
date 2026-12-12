<script setup>
import { ref, onMounted } from 'vue'
import { supabase } from '../../services/supabase'
import MovieCard from '../../components/MovieCard.vue'
import MovieDetailsModal from '../../components/MovieDetailsModal.vue'

const lastJourneyPosterUrl =
  'https://aleeuckeosgmfgvuznmm.supabase.co/storage/v1/object/public/movie-posters/The-Last-Journey.jpg'

// ==========================================
// MOVIE STATE
// ==========================================

const featuredMovie = ref(null)
const movies = ref([])
const comingSoonMovies = ref([])

const loading = ref(true)
const errorMessage = ref('')

const selectedMovie = ref(null)
const favorites = ref([])
const heroPosterLoaded = ref(false)
const heroPosterFailed = ref(false)

// ==========================================
// FETCH MOVIES
// ==========================================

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

    const formattedMovies = (data ?? []).map(movie => ({
      ...movie,

      statusLabel: movie.status === 'now_showing'
        ? 'Now Showing'
        : 'Coming Soon',

      duration: Number.isFinite(movie.duration_minutes)
        ? `${movie.duration_minutes} min`
        : 'Runtime unavailable'
    }))

    movies.value = formattedMovies.filter(
      movie => movie.status === 'now_showing'
    )

    comingSoonMovies.value = formattedMovies.filter(
      movie => movie.status === 'coming_soon'
    )

    featuredMovie.value = movies.value[0] ?? null
    heroPosterLoaded.value = false
    heroPosterFailed.value = false

  } catch (error) {
    console.error('Failed to fetch movies:', error)
    errorMessage.value = 'Unable to load movies. Please try again.'

  } finally {
    loading.value = false
  }
}

// ==========================================
// FAVORITE MOVIES
// ==========================================

function toggleFavorite(movieId) {
  if (favorites.value.includes(movieId)) {
    favorites.value = favorites.value.filter(id => id !== movieId)
  } else {
    favorites.value.push(movieId)
  }
}

onMounted(fetchMovies)
</script>

<template>
  <div class="home-page">

    <!-- ================================== -->
    <!-- FEATURED MOVIE -->
    <!-- ================================== -->

    <section class="hero" aria-live="polite">

      <div v-if="featuredMovie" class="hero-content">
        <span class="eyebrow">
          <span class="material-symbols-rounded icon-sm">movie</span>
          Featured Movie
        </span>

        <h1>{{ featuredMovie.title }}</h1>

        <p class="hero-description">
          {{ featuredMovie.synopsis || 'Discover this movie at our cinema.' }}
        </p>

        <div class="hero-meta">
          <span class="badge now_showing">Now Showing</span>
          <span class="meta">
            <span class="material-symbols-rounded icon-sm">schedule</span>
            {{ featuredMovie.duration }}
          </span>
        </div>

        <div class="hero-actions">
          <button type="button" class="btn-primary" @click="selectedMovie = featuredMovie">
            <span class="material-symbols-rounded">confirmation_number</span>
            Book Tickets
          </button>
          <RouterLink to="/movies" class="btn-glass">
            Browse all movies
          </RouterLink>
        </div>
      </div>

      <div v-else-if="loading" class="hero-content" aria-busy="true">
        <div class="skeleton line sm"></div>
        <div class="skeleton line xl"></div>
        <div class="skeleton line"></div>
        <div class="skeleton line"></div>
        <div class="skeleton line btn"></div>
      </div>

      <div v-else-if="errorMessage" class="hero-content">
        <h1>Unable to Load Movies</h1>
        <p class="hero-description">{{ errorMessage }}</p>
        <div class="hero-actions">
          <button type="button" class="btn-primary" @click="fetchMovies">
            <span class="material-symbols-rounded">refresh</span>
            Try Again
          </button>
        </div>
      </div>

      <div v-else class="hero-content">
        <span class="eyebrow">CineMax Cinema</span>
        <h1>Welcome to Our Cinema</h1>
        <p class="hero-description">
          There are currently no movies showing. Please check again later.
        </p>
      </div>

      <div class="hero-art" aria-hidden="true">
        <div class="hero-poster">
          <img
            v-if="(featuredMovie?.poster_url || featuredMovie?.title === 'The Last Journey') && !heroPosterFailed"
            :src="featuredMovie.poster_url || lastJourneyPosterUrl"
            alt=""
            class="img-fade"
            :class="{ loaded: heroPosterLoaded }"
            @load="heroPosterLoaded = true"
            @error="heroPosterFailed = true"
          />
          <span v-else class="material-symbols-rounded">movie_filter</span>
        </div>
      </div>
    </section>

    <!-- ================================== -->
    <!-- NOW SHOWING -->
    <!-- ================================== -->

    <section class="movie-section" aria-labelledby="now-showing-title">
      <div class="section-heading">
        <h2 id="now-showing-title">Now Showing</h2>
        <span class="count">{{ movies.length }} {{ movies.length === 1 ? 'movie' : 'movies' }}</span>
      </div>

      <div v-if="loading" class="movie-grid" aria-busy="true">
        <div v-for="n in 4" :key="n" class="skeleton card-skeleton"></div>
      </div>

      <div v-else-if="errorMessage" class="empty-state">
        <span class="material-symbols-rounded">cloud_off</span>
        <p>{{ errorMessage }}</p>
        <button type="button" class="btn-primary" @click="fetchMovies">Try Again</button>
      </div>

      <div v-else-if="movies.length === 0" class="empty-state">
        <span class="material-symbols-rounded">movie_off</span>
        <p>No movies are currently showing.</p>
      </div>

      <div v-else class="movie-grid">
        <MovieCard
          v-for="(movie, i) in movies"
          :key="movie.id"
          :movie="movie"
          :index="i"
          :favorite="favorites.includes(movie.id)"
          @select="selectedMovie = $event"
          @toggle-favorite="toggleFavorite"
        />
      </div>
    </section>

    <!-- ================================== -->
    <!-- COMING SOON -->
    <!-- ================================== -->

    <section class="movie-section" aria-labelledby="coming-soon-title">
      <div class="section-heading">
        <h2 id="coming-soon-title">Coming Soon</h2>
        <span class="count">{{ comingSoonMovies.length }} {{ comingSoonMovies.length === 1 ? 'movie' : 'movies' }}</span>
      </div>

      <div v-if="loading" class="movie-grid" aria-busy="true">
        <div v-for="n in 4" :key="n" class="skeleton card-skeleton"></div>
      </div>

      <div v-else-if="errorMessage" class="empty-state">
        <span class="material-symbols-rounded">cloud_off</span>
        <p>{{ errorMessage }}</p>
      </div>

      <div v-else-if="comingSoonMovies.length === 0" class="empty-state">
        <span class="material-symbols-rounded">movie_off</span>
        <p>No upcoming movies yet.</p>
      </div>

      <div v-else class="movie-grid">
        <MovieCard
          v-for="(movie, i) in comingSoonMovies"
          :key="movie.id"
          :movie="movie"
          :index="i"
          :show-favorite="false"
          @select="selectedMovie = $event"
        />
      </div>
    </section>

    <MovieDetailsModal :movie="selectedMovie" @close="selectedMovie = null" />
  </div>
</template>

<style scoped>
.home-page { display: grid; gap: 48px; }

/* ---------- Hero ---------- */
.hero {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr);
  align-items: center;
  gap: 32px;
  padding: clamp(24px, 4vw, 48px);
  background: linear-gradient(135deg, var(--violet) 0%, #fdf1ff 55%, #ffffff 100%);
  border: 1px solid #efd3f9;
  border-radius: var(--radius-xl);
  overflow: hidden;
}

.hero-content { display: grid; gap: 16px; justify-items: start; min-width: 0; }
.hero-content h1 { font-size: clamp(1.8rem, 1.2rem + 2.6vw, 3rem); overflow-wrap: anywhere; }

.hero-description {
  max-width: 56ch;
  color: #4a5064;
  display: -webkit-box;
  -webkit-line-clamp: 4;
  line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.hero-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; }
.meta { display: inline-flex; align-items: center; gap: 6px; font-size: 0.88rem; color: var(--text-2); }
.hero-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 8px; }

.hero-art { display: grid; place-items: center; }

.hero-poster {
  display: grid;
  place-items: center;
  width: min(260px, 100%);
  aspect-ratio: 2 / 3;
  color: var(--azure);
  background: #fff;
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  transform: rotate(3deg);
  overflow: hidden;
  transition: transform var(--t-slow) var(--ease);
}
.hero:hover .hero-poster { transform: rotate(0deg) scale(1.02); }
.hero-poster img { width: 100%; height: 100%; object-fit: cover; }
.hero-poster .material-symbols-rounded { font-size: 72px; }

/* ---------- Sections ---------- */
.section-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 20px; }
.count { font-size: 0.85rem; font-weight: 500; color: var(--text-2); }

.movie-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 24px; }

.card-skeleton { aspect-ratio: 2 / 3.7; border-radius: var(--radius-lg); }

.line { height: 16px; width: 100%; }
.line.sm { width: 120px; height: 12px; }
.line.xl { height: 44px; width: 70%; }
.line.btn { height: 44px; width: 160px; border-radius: var(--radius-pill); }

@media (max-width: 860px) {
  .hero { grid-template-columns: 1fr; }
  .hero-art { display: none; }
  .home-page { gap: 36px; }
}

@media (max-width: 520px) {
  .movie-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
  .hero-actions > * { flex: 1 1 100%; }
}
</style>
