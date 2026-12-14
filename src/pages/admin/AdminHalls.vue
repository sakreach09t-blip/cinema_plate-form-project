<template>
  <div class="admin-halls">
    <header class="page-header">
      <div>
        <span class="eyebrow">Cinema management</span>
        <h1>Hall Management</h1>
        <p class="subtitle">Manage your cinema halls and their availability.</p>
      </div>
      <button type="button" class="btn-glass" :disabled="loading" @click="loadHalls">
        <span class="material-symbols-rounded" :class="{ spinning: loading }">refresh</span>
        Refresh
      </button>
    </header>

    <Transition name="fade">
      <div v-if="errorMessage" class="alert error" role="alert">
        <span class="material-symbols-rounded">error</span>{{ errorMessage }}
      </div>
    </Transition>
    <Transition name="fade">
      <div v-if="successMessage" class="alert success" role="status">
        <span class="material-symbols-rounded">check_circle</span>{{ successMessage }}
      </div>
    </Transition>

    <div class="layout">
      <section class="panel hall-form">
        <div class="section-heading">
          <h2>{{ editingHallId ? 'Edit Hall' : 'Add New Hall' }}</h2>
          <p>{{ editingHallId ? 'Update the hall information.' : 'Create a new cinema hall.' }}</p>
        </div>

        <form @submit.prevent="saveHall">
          <div class="field">
            <label for="hallName">Hall Name</label>
            <input id="hallName" v-model="hallName" type="text" placeholder="Example: Hall 2" maxlength="100"
              required />
          </div>

          <div class="field">
            <label for="hallDescription">Description</label>
            <textarea id="hallDescription" v-model="hallDescription" placeholder="Describe this cinema hall..."
              rows="3"></textarea>
          </div>

          <div class="form-actions">
            <button type="submit" class="btn-primary" :disabled="saving">
              <span class="material-symbols-rounded">{{ editingHallId ? 'save' : 'add' }}</span>
              {{ saving ? 'Saving...' : editingHallId ? 'Save Changes' : 'Create Hall' }}
            </button>
            <button v-if="editingHallId" type="button" class="btn-glass" @click="resetForm">Cancel</button>
          </div>
        </form>
      </section>

      <section class="panel hall-list">
        <div class="section-heading">
          <h2>All Cinema Halls</h2>
          <p>{{ halls.length }} hall(s) registered</p>
        </div>

        <div v-if="loading && halls.length === 0" class="skeleton-stack" aria-busy="true">
          <div v-for="n in 3" :key="n" class="skeleton row-skeleton"></div>
        </div>

        <div v-else-if="halls.length === 0" class="empty-state">
          <span class="material-symbols-rounded">meeting_room</span>
          <p>No cinema halls found. Create your first hall.</p>
        </div>

        <div v-else class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Hall Name</th>
                <th>Description</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <TransitionGroup name="list" tag="tbody">
              <tr v-for="hall in halls" :key="hall.id">
                <td class="hall-name">{{ hall.name }}</td>
                <td class="muted">{{ hall.description || 'No description' }}</td>
                <td>
                  <span class="badge" :class="hall.is_active ? 'active' : 'inactive'">
                    {{ hall.is_active ? 'Active' : 'Inactive' }}
                  </span>
                </td>
                <td>
                  <div class="table-actions">
                    <button type="button" class="btn-glass btn-sm" @click="editHall(hall)">
                      <span class="material-symbols-rounded icon-sm">edit</span>
                      Edit
                    </button>
                    <button type="button" class="btn-sm" :class="hall.is_active ? 'btn-danger' : 'btn-primary'"
                      @click="toggleHallStatus(hall)">
                      <span class="material-symbols-rounded icon-sm">{{ hall.is_active ? 'block' : 'check_circle'
                        }}</span>
                      {{ hall.is_active ? 'Deactivate' : 'Activate' }}
                    </button>
                  </div>
                </td>
              </tr>
            </TransitionGroup>
          </table>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { supabase } from '../../services/supabase'

const halls = ref([])
const loading = ref(false)
const saving = ref(false)

const editingHallId = ref(null)
const hallName = ref('')
const hallDescription = ref('')

const errorMessage = ref('')
const successMessage = ref('')

async function loadHalls() {
  loading.value = true
  errorMessage.value = ''

  try {
    const { data, error } = await supabase
      .from('cinema_halls')
      .select('id, name, description, is_active, created_at')
      .order('created_at', { ascending: true })

    if (error) throw error

    halls.value = data || []
  } catch (error) {
    errorMessage.value = error.message || 'Failed to load cinema halls.'
  } finally {
    loading.value = false
  }
}

function resetForm() {
  editingHallId.value = null
  hallName.value = ''
  hallDescription.value = ''
}

function editHall(hall) {
  editingHallId.value = hall.id
  hallName.value = hall.name
  hallDescription.value = hall.description || ''
  errorMessage.value = ''
  successMessage.value = ''
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

async function saveHall() {
  errorMessage.value = ''
  successMessage.value = ''

  const name = hallName.value.trim()
  const description = hallDescription.value.trim()

  if (!name) {
    errorMessage.value = 'Please enter a hall name.'
    return
  }

  saving.value = true

  try {
    let result

    if (editingHallId.value) {
      result = await supabase
        .from('cinema_halls')
        .update({
          name,
          description: description || null
        })
        .eq('id', editingHallId.value)
        .select()
        .single()
    } else {
      result = await supabase
        .from('cinema_halls')
        .insert({
          name,
          description: description || null,
          is_active: true
        })
        .select()
        .single()
    }

    if (result.error) throw result.error

    successMessage.value = editingHallId.value
      ? 'Hall updated successfully.'
      : 'New hall created successfully.'

    resetForm()
    await loadHalls()
  } catch (error) {
    errorMessage.value = error.message || 'Unable to save hall.'
  } finally {
    saving.value = false
  }
}

async function toggleHallStatus(hall) {
  const nextStatus = !hall.is_active

  if (
    !nextStatus &&
    !window.confirm(
      `Deactivate ${hall.name}? This will prevent it from being used for new scheduling.`
    )
  ) {
    return
  }

  errorMessage.value = ''
  successMessage.value = ''

  try {
    const { error } = await supabase
      .from('cinema_halls')
      .update({ is_active: nextStatus })
      .eq('id', hall.id)

    if (error) throw error

    successMessage.value = nextStatus
      ? `${hall.name} is now active.`
      : `${hall.name} has been deactivated.`

    await loadHalls()
  } catch (error) {
    errorMessage.value = error.message || 'Unable to update hall status.'
  }
}

onMounted(loadHalls)
</script>

<style scoped>
.admin-halls {
  display: grid;
  gap: 16px;
}

.layout {
  display: grid;
  grid-template-columns: minmax(280px, 380px) minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}

.panel {
  display: grid;
  gap: 18px;
  padding: 24px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  min-width: 0;
}

.section-heading p {
  font-size: 0.86rem;
  color: var(--text-2);
}

form {
  display: grid;
  gap: 16px;
}

.form-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.hall-name {
  font-weight: 600;
}

.muted {
  color: var(--text-2);
}

.table-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.table-wrap table {
  min-width: 560px;
}

.skeleton-stack {
  display: grid;
  gap: 10px;
}

.row-skeleton {
  height: 56px;
}

.spinning {
  animation: spin 0.9s linear infinite;
}

@media (max-width: 1100px) {
  .layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .panel {
    padding: 18px 16px;
  }

  .form-actions>* {
    flex: 1 1 100%;
  }
}
</style>
