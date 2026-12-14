<template>
  <div class="admin-movies-page">
    <header class="page-header">
      <div>
        <span class="eyebrow">Administration</span>
        <h1>Movie Management</h1>
        <p class="subtitle">Manage your cinema movie collection.</p>
      </div>
      <button type="button" class="btn-glass" :disabled="loading" @click="loadMovies">
        <span class="material-symbols-rounded" :class="{ spinning: loading }">refresh</span>
        {{ loading ? 'Refreshing...' : 'Refresh' }}
      </button>
    </header>

    <section class="panel movie-form">
      <h2>{{ editingMovieId ? 'Edit Movie' : 'Add New Movie' }}</h2>

      <form @submit.prevent="saveMovie">
        <div class="form-grid">
          <div class="field">
            <label for="movie-title">Movie Title *</label>
            <input id="movie-title" v-model="movieForm.title" type="text" placeholder="Enter movie title" required />
          </div>

          <div class="field">
            <label for="movie-duration">Duration (minutes) *</label>
            <input id="movie-duration" v-model="movieForm.duration_minutes" type="number" min="1" placeholder="120"
              required />
          </div>

          <div class="field full">
            <label for="movie-synopsis">Synopsis</label>
            <textarea id="movie-synopsis" v-model="movieForm.synopsis" rows="4"
              placeholder="Write a short movie description..."></textarea>
          </div>

          <div class="field">
            <label for="movie-release">Release Date</label>
            <input id="movie-release" v-model="movieForm.release_date" type="date" />
          </div>

          <div class="field">
            <label for="movie-status">Movie Status *</label>
            <select id="movie-status" v-model="movieForm.status">
              <option value="coming_soon">Coming Soon</option>
              <option value="now_showing">Now Showing</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div class="field full">
            <label for="movie-trailer">Trailer URL</label>
            <input id="movie-trailer" v-model="movieForm.trailer_url" type="url"
              placeholder="https://youtube.com/..." />
          </div>

          <div class="field full">
            <MoviePosterUpload :key="posterResetKey" @uploaded="handlePosterUploaded" />

            <Transition name="fade">
              <div v-if="posterUrl" class="poster-preview">
                <img :src="posterUrl" alt="Movie poster preview" />
                <div>
                  <p class="poster-status">
                    <span class="material-symbols-rounded">check_circle</span>
                    Poster ready to save with movie.
                  </p>
                  <p class="poster-hint">Upload another poster to replace this one.</p>
                </div>
              </div>
            </Transition>
          </div>
        </div>

        <Transition name="fade">
          <p v-if="errorMessage" class="alert error" role="alert">
            <span class="material-symbols-rounded">error</span>
            {{ errorMessage }}
          </p>
        </Transition>
        <Transition name="fade">
          <p v-if="successMessage" class="alert success" role="status">
            <span class="material-symbols-rounded">check_circle</span>
            {{ successMessage }}
          </p>
        </Transition>

        <div class="form-actions">
          <button type="button" class="btn-glass" :disabled="saving" @click="resetForm">
            {{ editingMovieId ? 'Cancel Editing' : 'Clear Form' }}
          </button>
          <button type="submit" class="btn-primary" :disabled="saving">
            <span class="material-symbols-rounded">{{ editingMovieId ? 'save' : 'add' }}</span>
            {{ saving ? 'Saving...' : editingMovieId ? 'Update Movie' : 'Save Movie' }}
          </button>
        </div>
      </form>
    </section>

    <section class="movie-list-section">
      <div class="section-heading">
        <h2>Movie Collection</h2>
        <p>{{ movies.length }} movies registered</p>
      </div>

      <div v-if="loading && movies.length === 0" class="movie-grid" aria-busy="true">
        <div v-for="n in 4" :key="n" class="skeleton card-skeleton"></div>
      </div>

      <div v-else-if="movies.length === 0" class="empty-state">
        <span class="material-symbols-rounded">movie_off</span>
        <p>No movies found.</p>
      </div>

      <TransitionGroup v-else name="list" tag="div" class="movie-grid">
        <article v-for="movie in movies" :key="movie.id" class="movie-card">
          <img v-if="movie.poster_url" :src="movie.poster_url" :alt="movie.title" class="movie-poster" loading="lazy" />
          <div v-else class="poster-placeholder">
            <span class="material-symbols-rounded">movie</span>
          </div>

          <div class="movie-info">
            <h3>{{ movie.title }}</h3>
            <p>{{ movie.duration_minutes ? `${movie.duration_minutes} minutes` : 'Duration unavailable' }}</p>
            <p v-if="movie.release_date" class="release-date">Release: {{ movie.release_date }}</p>
            <span class="badge" :class="movie.status">{{ formatStatus(movie.status) }}</span>

            <button type="button" class="btn-glass btn-sm edit" @click="editMovie(movie)">
              <span class="material-symbols-rounded icon-sm">edit</span>
              Edit
            </button>
          </div>
        </article>
      </TransitionGroup>
    </section>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { supabase } from '../../services/supabase'
import MoviePosterUpload from '../../components/MoviePosterUpload.vue'

const movies = ref([])
const loading = ref(false)
const saving = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

const posterUrl = ref('')
const posterResetKey = ref(0)
const editingMovieId = ref(null)

const movieForm = ref({
  title: '',
  synopsis: '',
  duration_minutes: '',
  trailer_url: '',
  release_date: '',
  status: 'coming_soon'
})

function handlePosterUploaded(result) {
  posterUrl.value = result.url
}

function resetForm() {
  editingMovieId.value = null

  movieForm.value = {
    title: '',
    synopsis: '',
    duration_minutes: '',
    trailer_url: '',
    release_date: '',
    status: 'coming_soon'
  }

  posterUrl.value = ''
  posterResetKey.value += 1
}

function editMovie(movie) {
  errorMessage.value = ''
  successMessage.value = ''

  editingMovieId.value = movie.id

  movieForm.value = {
    title: movie.title || '',
    synopsis: movie.synopsis || '',
    duration_minutes: movie.duration_minutes || '',
    trailer_url: movie.trailer_url || '',
    release_date: movie.release_date || '',
    status: movie.status || 'coming_soon'
  }

  posterResetKey.value += 1
  posterUrl.value = movie.poster_url || ''

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  })
}

function formatStatus(status) {
  if (!status) return 'Unknown'
  return status.replaceAll('_', ' ')
}

async function saveMovie() {
  errorMessage.value = ''
  successMessage.value = ''

  if (!movieForm.value.title.trim()) {
    errorMessage.value = 'Movie title is required.'
    return
  }

  const duration = Number(movieForm.value.duration_minutes)

  if (!Number.isInteger(duration) || duration <= 0) {
    errorMessage.value = 'Enter a valid movie duration.'
    return
  }

  saving.value = true

  const movieData = {
    title: movieForm.value.title.trim(),
    synopsis: movieForm.value.synopsis.trim() || null,
    duration_minutes: duration,
    poster_url: posterUrl.value || null,
    trailer_url: movieForm.value.trailer_url.trim() || null,
    release_date: movieForm.value.release_date || null,
    status: movieForm.value.status
  }

  try {
    let error

    if (editingMovieId.value) {
      const result = await supabase
        .from('movies')
        .update(movieData)
        .eq('id', editingMovieId.value)

      error = result.error

      if (error) throw error

      successMessage.value = 'Movie updated successfully!'
    } else {
      const result = await supabase
        .from('movies')
        .insert(movieData)

      error = result.error

      if (error) throw error

      successMessage.value = 'Movie added successfully!'
    }

    resetForm()
    await loadMovies()
  } catch (error) {
    console.error('Save movie failed:', error)
    errorMessage.value = error.message || 'Could not save movie.'
  } finally {
    saving.value = false
  }
}

async function loadMovies() {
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
        trailer_url,
        release_date,
        status
      `)
      .order('created_at', { ascending: false })

    if (error) throw error

    movies.value = data || []
  } catch (error) {
    console.error('Load movies failed:', error)
    errorMessage.value = error.message || 'Could not load movies.'
  } finally {
    loading.value = false
  }
}

onMounted(loadMovies)
</script>

<style scoped>
.admin-movies-page {
  display: grid;
  gap: 8px;
}

.panel {
  padding: 24px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  margin-bottom: 32px;
}

.panel h2 {
  margin-bottom: 20px;
}

form {
  display: grid;
  gap: 20px;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 12px;
}

.poster-preview {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 14px;
  padding: 14px;
  background: var(--azure-soft);
  border-radius: var(--radius-md);
}

.poster-preview img {
  width: 70px;
  aspect-ratio: 2 / 3;
  object-fit: cover;
  border-radius: var(--radius-sm);
}

.poster-status {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  color: var(--success);
}

.poster-hint {
  font-size: 0.82rem;
  color: var(--text-2);
}

.section-heading {
  margin-bottom: 16px;
}

.section-heading p {
  font-size: 0.88rem;
  color: var(--text-2);
}

.movie-grid {
  position: relative;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
}

.card-skeleton {
  height: 190px;
  border-radius: var(--radius-lg);
}

.movie-card {
  display: flex;
  gap: 16px;
  padding: 14px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  transition: box-shadow var(--t-base) var(--ease), transform var(--t-base) var(--ease);
}

.movie-card:hover {
  box-shadow: var(--shadow-md);
  transform: translateY(-2px);
}

.movie-poster,
.poster-placeholder {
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

.movie-info {
  display: grid;
  align-content: start;
  justify-items: start;
  gap: 6px;
  min-width: 0;
}

.movie-info h3 {
  overflow-wrap: anywhere;
}

.movie-info p {
  font-size: 0.84rem;
  color: var(--text-2);
}

.edit {
  margin-top: 6px;
}

.spinning {
  animation: spin 0.9s linear infinite;
}

@media (max-width: 560px) {
  .panel {
    padding: 18px 16px;
  }

  .movie-grid {
    grid-template-columns: 1fr;
  }

  .form-actions>* {
    flex: 1 1 100%;
  }
}
</style>
