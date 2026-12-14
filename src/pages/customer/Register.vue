<template>
    <main class="login-page register-page">
        <aside class="brand-panel" aria-hidden="true">
            <div class="brand">
                <span class="brand-mark"><span class="material-symbols-rounded icon-fill">movie_filter</span></span>
                <strong>CineMax</strong>
            </div>
            <div class="brand-copy">
                <h2>Your next movie night starts here.</h2>
                <p>Create your customer account to reserve seats, track bookings and keep your digital tickets together.
                </p>
            </div>
            <ul class="brand-points">
                <li><span class="material-symbols-rounded">event_seat</span> Reserve your favorite seats</li>
                <li><span class="material-symbols-rounded">confirmation_number</span> Keep tickets in one place</li>
                <li><span class="material-symbols-rounded">verified_user</span> Secure account access</li>
            </ul>
        </aside>

        <section class="form-panel">
            <div class="login-card register-card reveal">
                <div class="mobile-brand">
                    <span class="brand-mark"><span class="material-symbols-rounded icon-fill">movie_filter</span></span>
                    <strong>CineMax</strong>
                </div>
                <h1>Create Account</h1>
                <p class="lead">Join CineMax and make your next movie night easier.</p>

                <form @submit.prevent="handleRegister">
                    <div class="field">
                        <label for="full-name">Full name</label>
                        <input id="full-name" v-model.trim="fullName" type="text" placeholder="Enter your full name"
                            autocomplete="name" maxlength="100" required />
                    </div>
                    <div class="field">
                        <label for="phone">Phone number <span class="optional">(optional)</span></label>
                        <input id="phone" v-model.trim="phone" type="tel" placeholder="Enter your phone number"
                            autocomplete="tel" maxlength="30" />
                    </div>
                    <div class="field">
                        <label for="email">Email address</label>
                        <input id="email" v-model.trim="email" type="email" placeholder="Enter your email"
                            autocomplete="email" maxlength="254" required />
                    </div>
                    <div class="field">
                        <label for="password">Password</label>
                        <div class="password-input">
                            <input id="password" v-model="password" :type="showPassword ? 'text' : 'password'"
                                placeholder="At least 8 characters" autocomplete="new-password" minlength="8"
                                maxlength="128" required />
                            <button type="button" class="password-toggle"
                                :aria-label="showPassword ? 'Hide password' : 'Show password'"
                                :aria-pressed="showPassword" @click="showPassword = !showPassword">
                                <span class="material-symbols-rounded" aria-hidden="true">{{ showPassword ?
                                    'visibility_off' : 'visibility' }}</span>
                            </button>
                        </div>
                    </div>
                    <div class="field">
                        <label for="confirm-password">Confirm password</label>
                        <input id="confirm-password" v-model="confirmPassword" type="password"
                            placeholder="Enter your password again" autocomplete="new-password" minlength="8"
                            maxlength="128" required />
                    </div>

                    <Transition name="fade">
                        <p v-if="errorMessage" class="alert error" role="alert"><span
                                class="material-symbols-rounded">error</span>{{ errorMessage }}</p>
                    </Transition>
                    <Transition name="fade">
                        <p v-if="successMessage" class="alert success" role="status"><span
                                class="material-symbols-rounded">check_circle</span>{{ successMessage }}</p>
                    </Transition>

                    <button type="submit" class="btn-primary submit" :disabled="loading">
                        <span v-if="loading" class="loader loader-sm light"></span>
                        {{ loading ? 'Creating account...' : 'Create Account' }}
                    </button>
                </form>

                <p class="auth-switch">Already have an account? <RouterLink to="/login">Sign in</RouterLink>
                </p>
                <p class="security-note"><span class="material-symbols-rounded" aria-hidden="true">lock</span>Your
                    password is securely managed by Supabase Auth.</p>
            </div>
        </section>
    </main>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '../../services/supabase'
import { loadAuthSession, currentProfile } from '../../services/auth'

const router = useRouter()
const fullName = ref('')
const phone = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const showPassword = ref(false)
const loading = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

function friendlyError(error) {
    const message = String(error?.message || '').toLowerCase()
    if (message.includes('already registered') || message.includes('already been registered')) return 'An account with this email already exists. Please sign in instead.'
    if (message.includes('password') && (message.includes('weak') || message.includes('short'))) return 'Please choose a stronger password that meets the password requirements.'
    if (message.includes('rate limit') || message.includes('too many requests')) return 'Too many attempts. Please wait a moment and try again.'
    if (message.includes('email')) return 'Please check your email address and try again.'
    return 'We could not create your account right now. Please try again.'
}

async function handleRegister() {
    errorMessage.value = ''
    successMessage.value = ''
    const cleanName = fullName.value.trim()
    const cleanEmail = email.value.trim().toLowerCase()
    const cleanPhone = phone.value.trim()

    if (cleanName.length < 2) return errorMessage.value = 'Please enter your full name.'
    if (password.value.length < 8) return errorMessage.value = 'Your password must contain at least 8 characters.'
    if (password.value !== confirmPassword.value) return errorMessage.value = 'Your passwords do not match.'

    loading.value = true
    try {
        const { data, error } = await supabase.auth.signUp({
            email: cleanEmail,
            password: password.value,
            options: {
                emailRedirectTo: `${window.location.origin}/login`,
                data: { full_name: cleanName, phone: cleanPhone || null }
            }
        })
        if (error) throw error

        // Auth creates the user; the existing handle_new_user() trigger creates public.profiles.
        if (data.session) {
            await loadAuthSession()
            if (currentProfile.value?.role !== 'customer') {
                await supabase.auth.signOut()
                throw new Error('CUSTOMER_PROFILE_UNVERIFIED')
            }
            await router.replace('/')
            return
        }

        successMessage.value = 'Account created. Please check your email and confirm your address before signing in.'
        password.value = ''
        confirmPassword.value = ''
    } catch (error) {
        errorMessage.value = error?.message === 'CUSTOMER_PROFILE_UNVERIFIED'
            ? 'Your customer profile could not be verified. Please contact support before signing in.'
            : friendlyError(error)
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

.brand-panel {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 32px;
    padding: clamp(32px, 5vw, 64px);
    color: #fff;
    background: radial-gradient(circle at 85% 12%, rgba(247, 220, 255, 0.35), transparent 42%), var(--azure);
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
    color: rgba(255, 255, 255, .82);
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
    font-size: .92rem;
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

.register-card {
    padding-block: 24px;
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
    margin-bottom: 12px;
    color: var(--text-2);
}

form {
    display: grid;
    gap: 13px;
}

.optional {
    color: var(--text-3);
    font-weight: 400;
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

.loader.light {
    border-color: rgba(255, 255, 255, .35);
    border-top-color: #fff;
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

.security-note {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 6px;
    margin-top: 6px;
    color: var(--text-3);
    font-size: .78rem;
}

.security-note .material-symbols-rounded {
    font-size: 16px;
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

@media (max-width: 480px) {
    .form-panel {
        padding-inline: 20px;
    }

    .register-card {
        padding-block: 12px;
    }
}
</style>
