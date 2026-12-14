<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { currentUser } from '../../services/auth'
import { supabase } from '../../services/supabase'

const router = useRouter()

const signingOut = ref(false)
const errorMessage = ref('')

async function handleSignOut() {
  signingOut.value = true
  errorMessage.value = ''

  const { error } = await supabase.auth.signOut()

  signingOut.value = false

  if (error) {
    console.error('Sign out failed:', error.message)
    errorMessage.value = error.message
    return
  }

  await router.push('/login')
}
</script>

<template>
  <main class="settings-page">
    <header class="page-header">
      <div>
        <span class="eyebrow">Account</span>
        <h1>Settings</h1>
        <p class="subtitle">Manage your account, payments and session.</p>
      </div>
    </header>

    <section class="card block reveal">
      <div class="block-head">
        <span class="material-symbols-rounded">manage_accounts</span>
        <div>
          <h3>Account</h3>
          <p>The email you use to sign in.</p>
        </div>
      </div>

      <div class="field">
        <label for="settings-email">Email address</label>
        <input id="settings-email" type="email" :value="currentUser?.email || ''" readonly />
      </div>

      <RouterLink to="/profile" class="btn-glass btn-sm link">
        <span class="material-symbols-rounded icon-sm">person</span>
        View profile
      </RouterLink>
    </section>

    <section class="card block reveal" style="--i: 1">
      <div class="block-head">
        <span class="material-symbols-rounded">account_balance</span>
        <div>
          <h3>Payment method</h3>
          <p>How bookings are paid.</p>
        </div>
      </div>

      <div class="alert info">
        <span class="material-symbols-rounded">qr_code_2</span>
        <div>
          Payments are made with the ABA Bank QR code. After paying, upload your payment proof
          and the cinema team will verify it before your ticket is confirmed.
        </div>
      </div>
    </section>

    <section class="card block reveal" style="--i: 2">
      <div class="block-head">
        <span class="material-symbols-rounded">logout</span>
        <div>
          <h3>Session</h3>
          <p>Sign out of this device.</p>
        </div>
      </div>

      <p v-if="errorMessage" class="alert error" role="alert">
        <span class="material-symbols-rounded">error</span>
        {{ errorMessage }}
      </p>

      <button type="button" class="btn-danger" :disabled="signingOut" @click="handleSignOut">
        <span class="material-symbols-rounded icon-sm">logout</span>
        {{ signingOut ? 'Signing out...' : 'Sign Out' }}
      </button>
    </section>
  </main>
</template>

<style scoped>
.settings-page {
  display: grid;
  gap: 20px;
  max-width: 760px;
  margin: 0 auto;
}

.settings-page .page-header {
  margin-bottom: 4px;
}

.block {
  display: grid;
  gap: 18px;
  padding: 24px;
  justify-items: start;
}

.block .field,
.block .alert {
  width: 100%;
}

.block-head {
  display: flex;
  align-items: center;
  gap: 14px;
}

.block-head>.material-symbols-rounded {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  color: var(--azure);
  background: var(--azure-soft);
  border-radius: 14px;
}

.block-head p {
  font-size: 0.85rem;
  color: var(--text-2);
}

input[readonly] {
  background: var(--surface-2);
  color: var(--text-2);
}

@media (max-width: 600px) {
  .block {
    padding: 18px 16px;
  }

  .block>.btn-danger {
    width: 100%;
  }
}
</style>
