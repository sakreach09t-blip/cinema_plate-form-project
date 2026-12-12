<script setup>
import { ref } from 'vue'

const props = defineProps({
  movie: { type: Object, required: true },
  favorite: { type: Boolean, default: false },
  showFavorite: { type: Boolean, default: true },
  index: { type: Number, default: 0 }
})

const emit = defineEmits(['select', 'toggle-favorite'])

const posterLoaded = ref(false)
const posterFailed = ref(false)

const isNowShowing = () => props.movie.status === 'now_showing'
</script>

<template>
  <article class="movie-card reveal" :style="{ '--i': Math.min(index, 8) }">
    <div class="poster" :class="`tone-${index % 3}`">
      <img
        v-if="movie.poster_url && !posterFailed"
        :src="movie.poster_url"
        :alt="movie.title + ' poster'"
        class="poster-image img-fade"
        :class="{ loaded: posterLoaded }"
        loading="lazy"
        @load="posterLoaded = true"
        @error="posterFailed = true"
      />

      <div v-else class="poster-placeholder">
        <span class="material-symbols-rounded">movie</span>
        <span class="placeholder-title">{{ movie.title }}</span>
      </div>

      <span class="badge status" :class="movie.status">{{ movie.statusLabel }}</span>

      <button
        v-if="showFavorite"
        type="button"
        class="favorite"
        :class="{ on: favorite }"
        :aria-label="favorite ? 'Remove from favorites' : 'Add to favorites'"
        :aria-pressed="favorite"
        @click.stop="emit('toggle-favorite', movie.id)"
      >
        <span class="material-symbols-rounded" :class="{ 'icon-fill': favorite }">favorite</span>
      </button>
    </div>

    <div class="info">
      <h3 :title="movie.title">{{ movie.title }}</h3>
      <p class="meta">
        <span class="material-symbols-rounded icon-sm">schedule</span>
        {{ movie.duration }}
      </p>

      <button type="button" class="btn-primary cta" :class="{ secondary: !isNowShowing() }" @click="emit('select', movie)">
        {{ isNowShowing() ? 'Book Now' : 'View Details' }}
        <span class="material-symbols-rounded icon-sm">arrow_forward</span>
      </button>
    </div>
  </article>
</template>

<style scoped>
.movie-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
  transition: transform var(--t-base) var(--ease), box-shadow var(--t-base) var(--ease), border-color var(--t-base);
}

.movie-card:hover { transform: translateY(-4px); box-shadow: var(--shadow-md); border-color: var(--border-strong); }

.poster {
  position: relative;
  aspect-ratio: 2 / 3;
  background: var(--violet);
  overflow: hidden;
}
.tone-1 { background: var(--azure-soft); }
.tone-2 { background: #efe9ff; }

.poster-image { width: 100%; height: 100%; object-fit: cover; transition: opacity var(--t-slow) ease, transform 600ms var(--ease); }
.movie-card:hover .poster-image { transform: scale(1.04); }

.poster-placeholder {
  height: 100%;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 10px;
  padding: 20px;
  text-align: center;
  color: var(--azure);
}
.poster-placeholder .material-symbols-rounded { font-size: 44px; }
.placeholder-title { font-weight: 600; font-size: 0.95rem; color: var(--text); }

.status { position: absolute; top: 12px; left: 12px; background: rgba(255, 255, 255, 0.95); box-shadow: var(--shadow-xs); }

.favorite {
  position: absolute;
  top: 10px;
  right: 10px;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  color: var(--text-2);
  background: rgba(255, 255, 255, 0.95);
  border: 0;
  border-radius: 50%;
  box-shadow: var(--shadow-xs);
  transition: transform var(--t-fast) var(--ease), color var(--t-base);
}
.favorite:hover { color: var(--danger); }
.favorite:active { transform: scale(0.9); }
.favorite.on { color: var(--danger); animation: pop 420ms var(--ease); }

.info { display: grid; gap: 8px; padding: 16px; flex: 1; align-content: start; }
.info h3 { overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; min-height: 2.6em; }
.meta { display: flex; align-items: center; gap: 6px; font-size: 0.85rem; color: var(--text-2); }
.cta { width: 100%; margin-top: 6px; min-height: 42px; }
.cta.secondary { color: var(--azure); background: var(--azure-soft); box-shadow: none; }
.cta.secondary:hover:not(:disabled) { background: var(--violet); }
</style>
