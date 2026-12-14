<script setup>
import { computed } from 'vue'
import { currentProfile, currentUser } from '../../services/auth'

const name = computed(() => currentProfile.value?.full_name || 'Cinema Guest')

const initials = computed(() => {
  const parts = name.value.trim().split(/\s+/).slice(0, 2)
  return parts.map(part => part[0]?.toUpperCase() || '').join('') || 'G'
})

const memberSince = computed(() => {
  const created = currentUser.value?.created_at
  if (!created) return 'Not available'

  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(new Date(created))
})

const details = computed(() => [
  { icon: 'badge', label: 'Full name', value: currentProfile.value?.full_name || 'Not provided' },
  { icon: 'mail', label: 'Email address', value: currentUser.value?.email || 'Not available' },
  { icon: 'call', label: 'Phone number', value: currentProfile.value?.phone || 'Not provided' },
  { icon: 'calendar_month', label: 'Member since', value: memberSince.value }
])
</script>

<template>
  <main class="profile-page">
    <header class="page-header">
      <div>
        <span class="eyebrow">Account</span>
        <h1>My Profile</h1>
        <p class="subtitle">Your account details as they appear on your bookings.</p>
      </div>
    </header>

    <section class="identity card reveal">
      <span class="avatar" aria-hidden="true">{{ initials }}</span>
      <div class="identity-text">
        <h2>{{ name }}</h2>
        <p>{{ currentUser?.email }}</p>
      </div>
      <span class="badge brand">{{ currentProfile?.role || 'customer' }}</span>
    </section>

    <section class="card details reveal" style="--i: 1">
      <h3>Personal information</h3>

      <dl>
        <div v-for="item in details" :key="item.label" class="row">
          <dt>
            <span class="material-symbols-rounded">{{ item.icon }}</span>
            {{ item.label }}
          </dt>
          <dd>{{ item.value }}</dd>
        </div>
      </dl>
    </section>

    <section class="shortcuts reveal" style="--i: 2">
      <RouterLink to="/my-bookings" class="shortcut card card-hover">
        <span class="material-symbols-rounded">confirmation_number</span>
        <div>
          <strong>My Bookings</strong>
          <p>View reservations and digital tickets</p>
        </div>
        <span class="material-symbols-rounded arrow">arrow_forward</span>
      </RouterLink>

      <RouterLink to="/movies" class="shortcut card card-hover">
        <span class="material-symbols-rounded">movie</span>
        <div>
          <strong>Browse Movies</strong>
          <p>See what is showing now</p>
        </div>
        <span class="material-symbols-rounded arrow">arrow_forward</span>
      </RouterLink>
    </section>
  </main>
</template>

<style scoped>
.profile-page {
  display: grid;
  gap: 20px;
  max-width: 760px;
  margin: 0 auto;
}

.profile-page .page-header {
  margin-bottom: 4px;
}

.identity {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 24px;
  flex-wrap: wrap;
}

.avatar {
  display: grid;
  place-items: center;
  width: 72px;
  height: 72px;
  flex-shrink: 0;
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--azure);
  background: var(--violet);
  border-radius: 50%;
}

.identity-text {
  flex: 1;
  min-width: 0;
}

.identity-text h2 {
  overflow-wrap: anywhere;
}

.identity-text p {
  color: var(--text-2);
  overflow-wrap: anywhere;
}

.details {
  padding: 24px;
}

.details h3 {
  margin-bottom: 8px;
}

dl {
  margin: 0;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 0;
  border-bottom: 1px solid var(--border);
}

.row:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}

dt {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.88rem;
  color: var(--text-2);
}

dt .material-symbols-rounded {
  color: var(--azure);
}

dd {
  margin: 0;
  font-weight: 500;
  text-align: right;
  overflow-wrap: anywhere;
}

.shortcuts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.shortcut {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px;
}

.shortcut>.material-symbols-rounded:first-child {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  color: var(--azure);
  background: var(--azure-soft);
  border-radius: 14px;
}

.shortcut div {
  flex: 1;
  min-width: 0;
}

.shortcut p {
  font-size: 0.82rem;
  color: var(--text-2);
}

.arrow {
  color: var(--text-3);
  transition: transform var(--t-base) var(--ease), color var(--t-base);
}

.shortcut:hover .arrow {
  color: var(--azure);
  transform: translateX(4px);
}

@media (max-width: 600px) {
  .shortcuts {
    grid-template-columns: 1fr;
  }

  .identity,
  .details {
    padding: 18px 16px;
  }

  .row {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }

  dd {
    text-align: left;
  }
}
</style>
