<script setup>
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { currentProfile, currentUser } from '../services/auth'
import { supabase } from '../services/supabase'

const route = useRoute()
const router = useRouter()

const navigation = [
  {
    group: 'Overview',
    items: [
      { label: 'Dashboard', icon: 'dashboard', path: '/admin', exact: true }
    ]
  },
  {
    group: 'Catalog',
    items: [
      { label: 'Movies', icon: 'movie', path: '/admin/movies' },
      { label: 'Halls', icon: 'meeting_room', path: '/admin/halls' },
      { label: 'Seat Layouts', icon: 'event_seat', path: '/admin/seats' },
      { label: 'Showtimes', icon: 'schedule', path: '/admin/showtimes' },
      { label: 'VIP Member', icon: 'workspace_premium', path: '/admin/vip-customers' }
    ]
  },
  {
    group: 'Sales',
    items: [
      { label: 'Bookings', icon: 'confirmation_number', path: '/admin/bookings' },
      { label: 'Payments', icon: 'payments', path: '/admin/payments' },
      { label: 'Refunds', icon: 'currency_exchange', path: '/admin/refunds' }
    ]
  },
  {
    group: 'Operations',
    items: [
      { label: 'QR Scanner', icon: 'qr_code_scanner', path: '/admin/scanner' }
    ]
  }
]

const pageTitle = computed(() => {
  const all = navigation.flatMap(group => group.items)
  return all.find(item => item.path === route.path)?.label || 'Admin'
})

const adminName = computed(
  () => currentProfile.value?.full_name || currentUser.value?.email || 'Administrator'
)

const initials = computed(() => {
  const parts = adminName.value.trim().split(/\s+/).slice(0, 2)
  return parts.map(part => part[0]?.toUpperCase() || '').join('') || 'A'
})

function isActive(item) {
  return item.exact ? route.path === item.path : route.path.startsWith(item.path)
}

// Mobile navigation drawer
const drawerOpen = ref(false)

function closeDrawer() {
  drawerOpen.value = false
}

function onKeydown(event) {
  if (event.key === 'Escape') closeDrawer()
}

watch(() => route.path, closeDrawer)

watch(drawerOpen, open => {
  document.body.style.overflow = open ? 'hidden' : ''
})

onMounted(() => window.addEventListener('keydown', onKeydown))

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = ''
})

const signOutError = ref('')

async function handleSignOut() {
  signOutError.value = ''

  const { error } = await supabase.auth.signOut()

  if (error) {
    signOutError.value = error.message
    return
  }

  router.replace('/login')
}
</script>

<template>
  <div class="admin-shell">
    <!-- Desktop sidebar -->
    <aside class="sidebar" aria-label="Admin navigation">
      <div class="brand">
        <span class="brand-mark">
          <span class="material-symbols-rounded icon-fill">movie_filter</span>
        </span>
        <div>
          <strong>CineMax</strong>
          <span>Admin Console</span>
        </div>
      </div>

      <nav class="nav">
        <div v-for="group in navigation" :key="group.group" class="nav-group">
          <p class="nav-heading">{{ group.group }}</p>

          <RouterLink
            v-for="item in group.items"
            :key="item.path"
            :to="item.path"
            class="nav-link"
            :class="{ active: isActive(item) }"
            :aria-current="isActive(item) ? 'page' : undefined"
          >
            <span class="material-symbols-rounded">{{ item.icon }}</span>
            {{ item.label }}
          </RouterLink>
        </div>
      </nav>

      <button type="button" class="signout" @click="handleSignOut">
        <span class="material-symbols-rounded">logout</span>
        Sign Out
      </button>
    </aside>

    <!-- Mobile drawer -->
    <Transition name="drawer">
      <div v-if="drawerOpen" class="drawer" @click.self="closeDrawer">
        <aside class="drawer-panel sidebar" aria-label="Admin navigation">
          <div class="brand">
            <span class="brand-mark">
              <span class="material-symbols-rounded icon-fill">movie_filter</span>
            </span>
            <div>
              <strong>CineMax</strong>
              <span>Admin Console</span>
            </div>
            <button type="button" class="drawer-close" aria-label="Close menu" @click="closeDrawer">
              <span class="material-symbols-rounded">close</span>
            </button>
          </div>

          <nav class="nav">
            <div v-for="group in navigation" :key="group.group" class="nav-group">
              <p class="nav-heading">{{ group.group }}</p>

              <RouterLink
                v-for="item in group.items"
                :key="item.path"
                :to="item.path"
                class="nav-link"
                :class="{ active: isActive(item) }"
              >
                <span class="material-symbols-rounded">{{ item.icon }}</span>
                {{ item.label }}
              </RouterLink>
            </div>
          </nav>

          <button type="button" class="signout" @click="handleSignOut">
            <span class="material-symbols-rounded">logout</span>
            Sign Out
          </button>
        </aside>
      </div>
    </Transition>

    <div class="workspace">
      <header class="topbar">
        <button
          type="button"
          class="menu-btn"
          aria-label="Open menu"
          :aria-expanded="drawerOpen"
          @click="drawerOpen = true"
        >
          <span class="material-symbols-rounded">menu</span>
        </button>

        <div class="topbar-title">
          <span class="eyebrow">Cinema Management</span>
          <strong>{{ pageTitle }}</strong>
        </div>

        <div class="topbar-user">
          <span class="avatar" aria-hidden="true">{{ initials }}</span>
          <span class="user-text">
            <strong>{{ adminName }}</strong>
            <small>Administrator</small>
          </span>
        </div>
      </header>

      <p v-if="signOutError" class="alert error signout-error" role="alert">
        <span class="material-symbols-rounded">error</span>
        {{ signOutError }}
      </p>

      <main class="content">
        <RouterView v-slot="{ Component, route: viewRoute }">
          <Transition name="page" mode="out-in">
            <component :is="Component" :key="viewRoute.path" />
          </Transition>
        </RouterView>
      </main>
    </div>
  </div>
</template>

<style scoped>
.admin-shell {
  min-height: 100vh;
  display: grid;
  grid-template-columns: var(--sidebar-w) minmax(0, 1fr);
  background: var(--bg);
}

/* ---------- Sidebar (dark ink: clearly "admin") ---------- */
.sidebar {
  position: sticky;
  top: 0;
  height: 100vh;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 22px 16px 16px;
  color: #c9cfe0;
  background: #151827;
  overflow-y: auto;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 4px 8px 12px;
}

.brand strong { display: block; color: #fff; font-size: 1.05rem; line-height: 1.2; }
.brand span:not(.brand-mark):not(.material-symbols-rounded) { display: block; font-size: 0.72rem; color: #8c94ab; }

.brand-mark {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  color: var(--azure);
  background: var(--violet);
  border-radius: 12px;
}

.nav { display: grid; gap: 18px; flex: 1; align-content: start; }
.nav-group { display: grid; gap: 4px; }

.nav-heading {
  padding: 0 12px 4px;
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #6f7791;
}

.nav-link {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 0 12px;
  font-size: 0.92rem;
  font-weight: 500;
  color: #c9cfe0;
  border-radius: var(--radius-sm);
  transition: background var(--t-base) var(--ease), color var(--t-base) var(--ease), transform var(--t-fast);
}

.nav-link:hover { color: #fff; background: rgba(255, 255, 255, 0.07); }
.nav-link:active { transform: scale(0.98); }

.nav-link.active {
  color: #fff;
  background: var(--azure);
  box-shadow: 0 6px 16px rgba(27, 78, 245, 0.35);
}

.signout {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 0 12px;
  color: #c9cfe0;
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: var(--radius-sm);
  font-weight: 500;
  transition: all var(--t-base) var(--ease);
}

.signout:hover { color: #fff; background: rgba(255, 255, 255, 0.08); border-color: rgba(255, 255, 255, 0.25); }

/* ---------- Workspace ---------- */
.workspace { min-width: 0; display: flex; flex-direction: column; }

.topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 14px;
  height: var(--topbar-h);
  padding: 0 var(--page-pad);
  background: rgba(255, 255, 255, 0.86);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border);
}

.topbar-title { display: grid; gap: 0; line-height: 1.2; min-width: 0; }
.topbar-title strong { font-size: 1.1rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.topbar-user { display: flex; align-items: center; gap: 12px; margin-left: auto; min-width: 0; }
.user-text { display: grid; line-height: 1.25; min-width: 0; }
.user-text strong { font-size: 0.86rem; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.user-text small { color: var(--text-2); font-size: 0.72rem; }

.avatar {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--azure);
  background: var(--violet);
  border-radius: 50%;
}

.menu-btn {
  display: none;
  place-items: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  transition: all var(--t-base) var(--ease);
}
.menu-btn:hover { color: var(--azure); border-color: var(--azure); }

.content {
  flex: 1;
  width: 100%;
  max-width: 1400px;
  margin: 0 auto;
  padding: var(--page-pad);
  min-width: 0;
}

.signout-error { margin: 16px var(--page-pad) 0; }

/* ---------- Mobile drawer ---------- */
.drawer {
  position: fixed;
  inset: 0;
  z-index: 1100;
  background: rgba(21, 24, 39, 0.5);
  backdrop-filter: blur(3px);
}

.drawer-panel {
  position: relative;
  width: min(300px, 86vw);
  box-shadow: var(--shadow-lg);
}

.drawer-close {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  margin-left: auto;
  color: #c9cfe0;
  background: rgba(255, 255, 255, 0.08);
  border: 0;
  border-radius: 50%;
}

@media (max-width: 1023px) {
  .admin-shell { grid-template-columns: minmax(0, 1fr); }
  .admin-shell > .sidebar { display: none; }
  .menu-btn { display: grid; }
}

@media (max-width: 560px) {
  .topbar { height: 64px; }
  .user-text { display: none; }
}
</style>
