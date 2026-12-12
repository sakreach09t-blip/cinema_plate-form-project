
export async function testSupabaseConnection() {
  try {
    const { VITE_SUPABASE_URL } = import.meta.env

    const response = await fetch(
      `${VITE_SUPABASE_URL}/auth/v1/health`
    )

    if (!response.ok) {
      throw new Error(`Supabase returned HTTP ${response.status}`)
    }

    console.log('Supabase connection successful!')
    return true
  } catch (error) {
    console.error('Supabase connection failed:', error.message)
    return false
  }
}
