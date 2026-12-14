import { ref } from 'vue'
import { supabase } from './supabase'

export const currentUser = ref(null)
export const currentProfile = ref(null)
export const authLoading = ref(true)

// Prevent a delayed profile request from a previous session overwriting the
// profile belonging to a newer sign-in or a signed-out state.
let authEventVersion = 0

async function loadProfile(userId) {
  if (!userId) {
    currentProfile.value = null
    return null
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, role')
    .eq('id', userId)
    .maybeSingle()

  // Only publish the result if this user is still the active session.
  if (currentUser.value?.id !== userId) return null

  if (error) {
    console.error('Profile loading failed.')
    currentProfile.value = null
    return null
  }

  currentProfile.value = data
  return data
}

export async function loadAuthSession() {
  authLoading.value = true

  try {
    const { data, error } = await supabase.auth.getSession()
    if (error) throw error

    const user = data.session?.user ?? null
    currentUser.value = user

    if (!user) {
      currentProfile.value = null
      return null
    }

    return await loadProfile(user.id)
  } catch (error) {
    console.error('Authentication session could not be loaded.')
    currentUser.value = null
    currentProfile.value = null
    return null
  } finally {
    authLoading.value = false
  }
}

supabase.auth.onAuthStateChange((_event, session) => {
  const version = ++authEventVersion
  const user = session?.user ?? null

  currentUser.value = user
  currentProfile.value = null

  if (!user) {
    authLoading.value = false
    return
  }

  // Defer the profile query until after the Supabase auth callback completes.
  setTimeout(async () => {
    if (version !== authEventVersion) return

    try {
      await loadProfile(user.id)
    } finally {
      if (version === authEventVersion) authLoading.value = false
    }
  }, 0)
})
