

<script setup>
  import {ref, onMounted} from 'vue'
  import {testSupabaseConnection} from './test-supabase'

  const status = ref('Testing connection...')

onMounted(async () => {
  const connected = await testSupabaseConnection()

  status.value = connected
  ? 'Supabase connected successfully!'
  : 'Connection failed. Check your configuration.'
})
</script>

<template>
  <main>
    <h1>Cinema Booking Platform</h1>
    <p>{{ status }}</p>
  </main>
</template>



