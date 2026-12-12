
import { ref } from 'vue'
import { supabase } from './supabase'

export const currentUser = ref(null)
export const currentProfile = ref(null)
export const authLoading = ref(true)

let profileRequest = null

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

  if (error) {
    console.error('Profile loading failed:', error.message)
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
      return
    }

    await loadProfile(user.id)

  } catch (error) {
    console.error('Authentication loading failed:', error.message)
    currentUser.value = null
    currentProfile.value = null
  } finally {
    authLoading.value = false
  }
}

supabase.auth.onAuthStateChange((_event, session) => {
  const user = session?.user ?? null

  currentUser.value = user
  currentProfile.value = null

  if (!user) {
    authLoading.value = false
    return
  }

  // Load the profile outside the Supabase auth callback.
  profileRequest = new Promise((resolve) => {
    setTimeout(async () => {
      try {
        await loadProfile(user.id)
      } finally {
        authLoading.value = false
        resolve()
      }
    }, 0)
  })
})