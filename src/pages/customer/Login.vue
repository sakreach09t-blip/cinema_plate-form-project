<template>
  <main class="login-page">
    <aside class="brand-panel" aria-hidden="true">
      <div class="brand">
        <span class="brand-mark">
          <span class="material-symbols-rounded icon-fill">movie_filter</span>
        </span>
        <strong>CineMax</strong>
      </div>

      <div class="brand-copy">
        <h2>Your seat is waiting.</h2>
        <p>Pick a movie, choose your seats and pay with ABA Bank QR. Your digital ticket is ready in minutes.</p>
      </div>

      <ul class="brand-points">
        <li><span class="material-symbols-rounded">movie</span> Browse what is showing now</li>
        <li><span class="material-symbols-rounded">event_seat</span> Choose your exact seats</li>
        <li><span class="material-symbols-rounded">qr_code_2</span> Enter with a digital QR ticket</li>
      </ul>
    </aside>

    <section class="form-panel">
      <div class="login-card reveal">
        <div class="mobile-brand">
          <span class="brand-mark">
            <span class="material-symbols-rounded icon-fill">movie_filter</span>
          </span>
          <strong>CineMax</strong>
        </div>

        <h1>Welcome Back</h1>
        <p class="lead">Sign in to your Cinema account.</p>

        <form @submit.prevent="handleLogin">
          <div class="field">
            <label for="email">Email Address</label>
            <input id="email" v-model="email" type="email" placeholder="Enter your email" autocomplete="email"
              required />
          </div>

          <div class="field">
            <label for="password">Password</label>
            <div class="password-input">
              <input id="password" v-model="password" :type="showPassword ? 'text' : 'password'"
                placeholder="Enter your password" autocomplete="current-password" required />
              <button type="button" class="password-toggle"
                :aria-label="showPassword ? 'Hide password' : 'Show password'" :aria-pressed="showPassword"
                @click="showPassword = !showPassword">
                <span class="material-symbols-rounded" aria-hidden="true">
                  {{ showPassword ? 'visibility_off' : 'visibility' }}
                </span>
              </button>
            </div>
          </div>

          <Transition name="fade">
            <p v-if="errorMessage" class="alert error" role="alert">
              <span class="material-symbols-rounded">error</span>
              {{ errorMessage }}
            </p>
          </Transition>

          <button type="submit" class="btn-primary submit" :disabled="loading">
            <span v-if="loading" class="loader loader-sm light"></span>
            {{ loading ? 'Signing in...' : 'Sign In' }}
          </button>
        </form>

        <p class="auth-switch">Don't have an account? <RouterLink to="/register">Create account</RouterLink>
        </p>
      </div>
    </section>
  </main>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { supabase } from '../../services/supabase'
import { loadAuthSession, currentProfile } from '../../services/auth'

const router = useRouter()
const route = useRoute()

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const loading = ref(false)
const errorMessage = ref('')

async function handleLogin() {
  errorMessage.value = ''
  loading.value = true

  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.value.trim(),
      password: password.value
    })

    if (error) throw error

    await loadAuthSession()

    const role = currentProfile.value?.role

    if (role === 'admin') {
      const redirectPath = route.query.redirect

      if (
        typeof redirectPath === 'string' &&
        redirectPath.startsWith('/') &&
        !redirectPath.startsWith('//') &&
        redirectPath !== '/login'
      ) {
        await router.replace(redirectPath)
      } else {
        await router.replace('/admin')
      }

    } else if (role === 'customer') {
      const redirectPath = route.query.redirect

      if (
        typeof redirectPath === 'string' &&
        redirectPath.startsWith('/') &&
        !redirectPath.startsWith('//') &&
        redirectPath !== '/login'
      ) {
        await router.replace(redirectPath)
      } else {
        await router.replace('/')
      }

    } else {
      throw new Error(
        'Your account profile or role could not be verified.'
      )
    }

  } catch (error) {
    errorMessage.value = error.message
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  background: var(--bg);
}

/* Brand panel */
.brand-panel {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 32px;
  padding: clamp(32px, 5vw, 64px);
  color: #fff;
  background:
    radial-gradient(circle at 85% 12%, rgba(247, 220, 255, 0.35), transparent 42%),
    var(--azure);
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand strong {
  font-size: 1.3rem;
  letter-spacing: -0.02em;
}

.brand-mark {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  color: var(--azure);
  background: var(--violet);
  border-radius: 13px;
}

.brand-copy {
  display: grid;
  gap: 14px;
  max-width: 460px;
}

.brand-copy h2 {
  font-size: clamp(2rem, 1.2rem + 2.4vw, 3rem);
  line-height: 1.1;
  letter-spacing: -0.03em;
}

.brand-copy p {
  color: rgba(255, 255, 255, 0.82);
}

.brand-points {
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.brand-points li {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 0.92rem;
}

.brand-points .material-symbols-rounded {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  font-size: 20px;
  color: var(--azure);
  background: var(--violet);
  border-radius: 50%;
}

/* Form panel */
.form-panel {
  display: grid;
  place-items: center;
  padding: 32px var(--page-pad);
}

.login-card {
  display: grid;
  gap: 8px;
  width: min(430px, 100%);
}

.mobile-brand {
  display: none;
  align-items: center;
  gap: 10px;
  margin-bottom: 20px;
}

.mobile-brand .brand-mark {
  color: #fff;
  background: var(--azure);
}

.mobile-brand strong {
  font-size: 1.15rem;
}

.lead {
  margin-bottom: 20px;
  color: var(--text-2);
}

form {
  display: grid;
  gap: 18px;
}

.password-input {
  position: relative;
}

.password-input input {
  padding-right: 52px;
}

.password-toggle {
  position: absolute;
  top: 50%;
  right: 6px;
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  color: var(--text-2);
  background: transparent;
  border: 0;
  border-radius: 50%;
  transform: translateY(-50%);
  transition: color var(--t-base), background var(--t-base);
}

.password-toggle:hover {
  color: var(--azure);
  background: var(--azure-soft);
}

.submit {
  width: 100%;
  min-height: 50px;
  margin-top: 4px;
}

.auth-switch {
  margin-top: 12px;
  text-align: center;
  color: var(--text-2);
  font-size: .9rem;
}

.auth-switch a {
  color: var(--azure);
  font-weight: 700;
  text-decoration: none;
}

.auth-switch a:hover {
  text-decoration: underline;
}

.loader.light {
  border-color: rgba(255, 255, 255, 0.35);
  border-top-color: #fff;
}

@media (max-width: 900px) {
  .login-page {
    grid-template-columns: 1fr;
  }

  .brand-panel {
    display: none;
  }

  .mobile-brand {
    display: flex;
  }
}
</style>
