<script setup>
import { ref, onUnmounted } from 'vue'
import { supabase } from '../services/supabase'

const emit = defineEmits(['uploaded'])

const selectedFile = ref(null)
const previewUrl = ref('')
const uploading = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

const MAX_FILE_SIZE = 5 * 1024 * 1024

const allowedTypes = [
  'image/jpeg',
  'image/png',
  'image/webp'
]

function selectFile(event) {
  const file = event.target.files?.[0]

  errorMessage.value = ''
  successMessage.value = ''

  if (!file) return

  if (!allowedTypes.includes(file.type)) {
    errorMessage.value = 'Please select a JPG, PNG, or WebP image.'
    event.target.value = ''
    return
  }

  if (file.size > MAX_FILE_SIZE) {
    errorMessage.value = 'Image size must not exceed 5 MB.'
    event.target.value = ''
    return
  }

  selectedFile.value = file

  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
  }

  previewUrl.value = URL.createObjectURL(file)
}

async function uploadPoster() {
  if (!selectedFile.value) {
    errorMessage.value = 'Please select a poster first.'
    return
  }

  uploading.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const file = selectedFile.value
    const fileExtension = file.name.split('.').pop().toLowerCase()

    const filePath =
      `posters/${crypto.randomUUID()}.${fileExtension}`

    const { error: uploadError } = await supabase.storage
      .from('movie-posters')
      .upload(filePath, file, {
        contentType: file.type,
        upsert: false
      })

    if (uploadError) throw uploadError

    const { data } = supabase.storage
      .from('movie-posters')
      .getPublicUrl(filePath)

    const publicUrl = data.publicUrl

    successMessage.value = 'Poster uploaded successfully!'

    emit('uploaded', {
      url: publicUrl,
      path: filePath
    })

    selectedFile.value = null

    if (previewUrl.value) {
      URL.revokeObjectURL(previewUrl.value)
      previewUrl.value = ''
    }
  } catch (error) {
    console.error('Poster upload failed:', error)
    errorMessage.value = error.message || 'Upload failed.'
  } finally {
    uploading.value = false
  }
}

onUnmounted(() => {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
  }
})
</script>

<template>
  <section class="poster-upload">
    <h3>Movie Poster</h3>
    <p class="description">
      Upload a JPG, PNG, or WebP image. Maximum size: 5 MB.
    </p>

    <label class="upload-area">
      <input type="file" accept="image/jpeg,image/png,image/webp" @change="selectFile" hidden />

      <img v-if="previewUrl" :src="previewUrl" alt="Poster preview" class="poster-preview" />

      <div v-else class="upload-placeholder">
        <span class="material-symbols-rounded">
          cloud_upload
        </span>
        <strong>Choose movie poster</strong>
        <span>Click to browse images</span>
      </div>
    </label>

    <p v-if="errorMessage" class="message error">
      {{ errorMessage }}
    </p>

    <p v-if="successMessage" class="message success">
      {{ successMessage }}
    </p>

    <button type="button" class="btn-primary upload-button" :disabled="!selectedFile || uploading" @click="uploadPoster">
      <span class="material-symbols-rounded">
        upload
      </span>
      {{ uploading ? 'Uploading...' : 'Upload Poster' }}
    </button>
  </section>
</template>

<style scoped>
.poster-upload { display: grid; gap: 12px; padding: 20px; background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius-lg); }
.description { font-size: 0.84rem; color: var(--text-2); }

.upload-area {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 220px;
  padding: 16px;
  background: var(--surface);
  border: 2px dashed var(--border-strong);
  border-radius: var(--radius-md);
  cursor: pointer;
  overflow: hidden;
  transition: border-color var(--t-base), background var(--t-base);
}
.upload-area:hover, .upload-area:focus-within { border-color: var(--azure); background: var(--azure-soft); }

.upload-placeholder { display: grid; justify-items: center; gap: 8px; text-align: center; color: var(--text-2); font-size: 0.88rem; }
.upload-placeholder .material-symbols-rounded { font-size: 42px; color: var(--azure); }
.upload-placeholder strong { color: var(--text); }

.poster-preview { width: 100%; max-height: 340px; object-fit: contain; border-radius: var(--radius-sm); }
.upload-button { width: 100%; }
</style>
