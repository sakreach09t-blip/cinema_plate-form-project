<script setup>
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { currentProfile, currentUser } from '../services/auth'
import { supabase } from '../services/supabase'

const route = useRoute()
const router = useRouter()

const navigation = [
  { label: 'Home', icon: 'home', path: '/', exact: true },
  { label: 'Movies', icon: 'movie', path: '/movies' },
  { label: 'My Bookings', icon: 'confirmation_number', path: '/my-bookings' }
]

const accountLinks = [
  { label: 'Profile', icon: 'person', path: '/profile' },
  { label: 'Settings', icon: 'settings', path: '/settings' }
]

const displayName = computed(
  () => currentProfile.value?.full_name || currentUser.value?.email || 'My Account'
)

const initials = computed(() => {
  const parts = displayName.value.trim().split(/\s+/).slice(0, 2)
  return parts.map(part => part[0]?.toUpperCase() || '').join('') || 'U'
})

function isActive(item) {
  return item.exact ? route.path === item.path : route.path.startsWith(item.path)
}

/* ---------- Search (opens the Movies catalogue) ---------- */
const searchText = ref(typeof route.query.q === 'string' ? route.query.q : '')

watch(
  () => route.query.q,
  value => {
    searchText.value = typeof value === 'string' ? value : ''
  }
)

function submitSearch() {
  const q = searchText.value.trim()
  router.push({ path: '/movies', query: q ? { q } : {} })
}

/* ---------- Account dropdown ---------- */
const menuOpen = ref(false)
const menuRoot = ref(null)

function onDocumentClick(event) {
  if (menuOpen.value && menuRoot.value && !menuRoot.value.contains(event.target)) {
    menuOpen.value = false
  }
}

/* ---------- Mobile drawer ---------- */
const drawerOpen = ref(false)

function closeAll() {
  drawerOpen.value = false
  menuOpen.value = false
}

function onKeydown(event) {
  if (event.key === 'Escape') closeAll()
}

watch(() => route.fullPath, closeAll)

watch(drawerOpen, open => {
  document.body.style.overflow = open ? 'hidden' : ''
})

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  window.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = ''
})

const signOutError = ref('')

async function handleSignOut() {
  signOutError.value = ''

  const { error } = await supabase.auth.signOut()

  if (error) {
    console.error('Sign out failed:', error.message)
    signOutError.value = error.message
    return
  }

  await router.push('/login')
}
</script>

<template>
  <div class="customer-layout">
    <header class="header">
      <div class="header-inner">
        <button
          type="button"
          class="menu-btn"
          aria-label="Open menu"
          :aria-expanded="drawerOpen"
          @click="drawerOpen = true"
        >
          <span class="material-symbols-rounded">menu</span>
        </button>

        <RouterLink to="/" class="brand" aria-label="CineMax home">
          <span class="brand-mark">
            <span class="material-symbols-rounded icon-fill">movie_filter</span>
          </span>
          <span class="brand-name">CineMax</span>
        </RouterLink>

        <nav class="main-nav" aria-label="Main navigation">
          <RouterLink
            v-for="item in navigation"
            :key="item.path"
            :to="item.path"
            class="nav-link"
            :class="{ active: isActive(item) }"
            :aria-current="isActive(item) ? 'page' : undefined"
          >
            <span class="material-symbols-rounded">{{ item.icon }}</span>
            {{ item.label }}
          </RouterLink>
        </nav>

        <form class="search" role="search" @submit.prevent="submitSearch">
          <span class="material-symbols-rounded">search</span>
          <input
            v-model="searchText"
            type="search"
            placeholder="Search movies"
            aria-label="Search movies"
          />
        </form>

        <div ref="menuRoot" class="account">
          <button
            type="button"
            class="account-btn"
            aria-haspopup="menu"
            :aria-expanded="menuOpen"
            @click="menuOpen = !menuOpen"
          >
            <span class="avatar" aria-hidden="true">{{ initials }}</span>
            <span class="account-name">{{ displayName }}</span>
            <span class="material-symbols-rounded chevron" :class="{ open: menuOpen }">expand_more</span>
          </button>

          <Transition name="pop">
            <div v-if="menuOpen" class="menu" role="menu">
              <div class="menu-user">
                <strong>{{ displayName }}</strong>
                <small>{{ currentUser?.email }}</small>
              </div>

              <RouterLink
                v-for="item in accountLinks"
                :key="item.path"
                :to="item.path"
                class="menu-item"
                role="menuitem"
              >
                <span class="material-symbols-rounded">{{ item.icon }}</span>
                {{ item.label }}
              </RouterLink>

              <button type="button" class="menu-item danger" role="menuitem" @click="handleSignOut">
                <span class="material-symbols-rounded">logout</span>
                Sign Out
              </button>
            </div>
          </Transition>
        </div>
      </div>
    </header>

    <!-- Mobile drawer -->
    <Transition name="drawer">
      <div v-if="drawerOpen" class="drawer" @click.self="drawerOpen = false">
        <aside class="drawer-panel" aria-label="Menu">
          <div class="drawer-head">
            <RouterLink to="/" class="brand">
              <span class="brand-mark">
                <span class="material-symbols-rounded icon-fill">movie_filter</span>
              </span>
              <span class="brand-name">CineMax</span>
            </RouterLink>

            <button type="button" class="icon-btn" aria-label="Close menu" @click="drawerOpen = false">
              <span class="material-symbols-rounded">close</span>
            </button>
          </div>

          <nav class="drawer-nav">
            <RouterLink
              v-for="item in [...navigation, ...accountLinks]"
              :key="item.path"
              :to="item.path"
              class="nav-link"
              :class="{ active: isActive(item) }"
            >
              <span class="material-symbols-rounded">{{ item.icon }}</span>
              {{ item.label }}
            </RouterLink>
          </nav>

          <button type="button" class="btn-glass drawer-signout" @click="handleSignOut">
            <span class="material-symbols-rounded">logout</span>
            Sign Out
          </button>
        </aside>
      </div>
    </Transition>

    <p v-if="signOutError" class="alert error signout-error" role="alert">
      <span class="material-symbols-rounded">error</span>
      {{ signOutError }}
    </p>

    <main class="page-content">
      <RouterView v-slot="{ Component, route: viewRoute }">
        <Transition name="page" mode="out-in">
          <component :is="Component" :key="viewRoute.path" />
        </Transition>
      </RouterView>
    </main>

    <footer class="footer">
      <span>CineMax Cinema</span>
      <span>Pay with ABA Bank QR · Show your digital ticket at the entrance</span>
    </footer>
  </div>
</template>

<style scoped>
.customer-layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--bg);
}

/* ---------- Header ---------- */
.header {
  position: sticky;
  top: 0;
  z-index: 50;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--border);
}

.header-inner {
  display: flex;
  align-items: center;
  gap: 20px;
  max-width: 1280px;
  height: 72px;
  margin: 0 auto;
  padding: 0 var(--page-pad);
}

.brand { display: inline-flex; align-items: center; gap: 10px; flex-shrink: 0; }
.brand-name { font-size: 1.2rem; font-weight: 700; letter-spacing: -0.02em; }

.brand-mark {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  color: #fff;
  background: var(--azure);
  border-radius: 12px;
  box-shadow: var(--shadow-azure);
}

.main-nav { display: flex; align-items: center; gap: 4px; margin-left: 12px; }

.nav-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 42px;
  padding: 0 16px;
  font-size: 0.9rem;
  font-weight: 500;
  color: var(--text-2);
  border-radius: var(--radius-pill);
  transition: background var(--t-base) var(--ease), color var(--t-base) var(--ease), transform var(--t-fast);
}
.nav-link .material-symbols-rounded { font-size: 20px; }
.nav-link:hover { color: var(--azure); background: var(--azure-soft); }
.nav-link:active { transform: scale(0.97); }
.nav-link.active { color: var(--azure); background: var(--violet); font-weight: 600; }

.search {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1;
  max-width: 340px;
  margin-left: auto;
}
.search .material-symbols-rounded { position: absolute; left: 14px; color: var(--text-3); pointer-events: none; }
.search input {
  min-height: 44px;
  padding-left: 44px;
  background: var(--surface-2);
  border-color: transparent;
  border-radius: var(--radius-pill);
}
.search input:focus { background: #fff; }

/* ---------- Account dropdown ---------- */
.account { position: relative; flex-shrink: 0; }

.account-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 0 10px 0 5px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  transition: border-color var(--t-base) var(--ease), box-shadow var(--t-base) var(--ease);
}
.account-btn:hover { border-color: var(--azure); }

.avatar {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--azure);
  background: var(--violet);
  border-radius: 50%;
}

.account-name { max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.86rem; font-weight: 500; }
.chevron { font-size: 20px; color: var(--text-2); transition: transform var(--t-base) var(--ease); }
.chevron.open { transform: rotate(180deg); }

.menu {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  width: 250px;
  padding: 8px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-lg);
  transform-origin: top right;
}

.menu-user { display: grid; padding: 10px 12px 12px; margin-bottom: 6px; border-bottom: 1px solid var(--border); }
.menu-user strong { font-size: 0.9rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.menu-user small { color: var(--text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.menu-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 42px;
  padding: 0 12px;
  font-size: 0.9rem;
  color: var(--text);
  background: transparent;
  border: 0;
  border-radius: var(--radius-sm);
  text-align: left;
  transition: background var(--t-fast);
}
.menu-item:hover { background: var(--azure-soft); color: var(--azure); }
.menu-item.danger { color: var(--danger); }
.menu-item.danger:hover { background: var(--danger-bg); color: var(--danger); }

/* ---------- Mobile ---------- */
.menu-btn {
  display: none;
  place-items: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
}

.drawer { position: fixed; inset: 0; z-index: 1100; background: rgba(21, 24, 39, 0.5); backdrop-filter: blur(3px); }

.drawer-panel {
  display: flex;
  flex-direction: column;
  gap: 18px;
  width: min(320px, 88vw);
  height: 100%;
  padding: 18px 16px;
  background: var(--surface);
  box-shadow: var(--shadow-lg);
  overflow-y: auto;
}

.drawer-head { display: flex; align-items: center; justify-content: space-between; }
.drawer-nav { display: grid; gap: 4px; flex: 1; align-content: start; }
.drawer-nav .nav-link { min-height: 48px; border-radius: var(--radius-sm); }
.drawer-signout { width: 100%; }

.signout-error { margin: 16px var(--page-pad) 0; }

/* ---------- Content & footer ---------- */
.page-content {
  flex: 1;
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  padding: 28px var(--page-pad) 56px;
  min-width: 0;
}

.footer {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 24px;
  max-width: 1280px;
  width: 100%;
  margin: 0 auto;
  padding: 24px var(--page-pad);
  font-size: 0.8rem;
  color: var(--text-2);
  border-top: 1px solid var(--border);
}

@media (max-width: 1023px) {
  .menu-btn { display: grid; }
  .main-nav { display: none; }
  .header-inner { gap: 12px; }
  .search { min-width: 0; }
  .account { margin-left: auto; }
  .account-name, .chevron { display: none; }
  .account-btn { padding: 0 5px; }
}

@media (max-width: 480px) {
  .header-inner { height: 64px; gap: 8px; }
  .brand-name { font-size: 1.05rem; }
  .search input { min-height: 40px; padding-left: 36px; font-size: 0.8rem; }
  .search .material-symbols-rounded { left: 10px; }
}
</style>
