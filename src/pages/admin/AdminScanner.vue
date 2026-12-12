
<template>
  <div class="scanner-page">
    <header class="page-header">
      <div>
        <span class="eyebrow">Cinema operations</span>
        <h1>Ticket Check-in</h1>
        <p class="subtitle">Scan a customer's QR ticket to verify entry.</p>
      </div>
    </header>

    <div class="scanner-grid">
      <section class="scanner-card">
        <div class="scanner-card-header">
          <div>
            <h2>QR Code Scanner</h2>
            <p>Position the ticket QR code inside the frame.</p>
          </div>
          <span class="scanner-status" :class="{ live: scanning }">
            <span class="status-dot"></span>
            {{ startingScanner ? 'Starting camera' : scanning ? 'Camera active' : 'Camera stopped' }}
          </span>
        </div>

        <div class="camera-area">
          <div id="ticket-qr-reader"></div>
          <div v-if="!scanning && !scannerError" class="camera-placeholder">
            <span class="material-symbols-rounded camera-icon">photo_camera</span>
            <h3>Camera is not active</h3>
            <p>Start the scanner to scan customer tickets.</p>
          </div>
        </div>

        <div v-if="scannerError" class="alert error" role="alert">
          <span class="material-symbols-rounded">error</span>{{ scannerError }}
        </div>

        <div class="scanner-actions">
          <button
            v-if="!scanning"
            type="button"
            class="btn-primary"
            :disabled="checking || startingScanner"
            @click="startScanner"
          >
            <span class="material-symbols-rounded">videocam</span>
            {{ startingScanner ? 'Starting Camera...' : 'Start Camera Scanner' }}
          </button>

          <button
            v-else
            type="button"
            class="btn-danger"
            :disabled="checking"
            @click="stopScanner"
          >
            <span class="material-symbols-rounded">videocam_off</span>
            Stop Camera
          </button>
        </div>

        <div class="manual-section">
          <div class="section-divider"><span>Or enter token manually</span></div>
          <div class="field">
            <label for="ticket-token">Ticket token</label>
            <div class="manual-input">
              <input
                id="ticket-token"
                v-model="manualToken"
                type="text"
                placeholder="Enter ticket UUID..."
                autocomplete="off"
                :disabled="checking"
                @keyup.enter="checkManualToken"
              />

              <button
                type="button"
                class="btn-primary"
                :disabled="checking || !manualToken.trim()"
                @click="checkManualToken"
              >
                <span class="material-symbols-rounded icon-sm">verified</span>
                {{ checking ? 'Checking...' : 'Verify Ticket' }}
              </button>
            </div>
          </div>
        </div>
      </section>

      <aside class="side">
        <Transition name="fade" mode="out-in">
          <section
            v-if="result"
            :key="result.message + result.status"
            class="result-card"
            :class="result.success ? 'success-result' : 'failed-result'"
            role="status"
          >
            <div class="result-icon">
              <span class="material-symbols-rounded">
                {{ result.success ? 'check' : 'close' }}
              </span>
            </div>

            <div class="result-content">
              <span class="result-label">
                {{ result.success ? 'Entry approved' : 'Entry rejected' }}
              </span>

              <h2>{{ result.message }}</h2>

              <template v-if="result.success">
                <p>
                  Booking reference:
                  <strong>{{ result.booking_reference || 'Not available' }}</strong>
                </p>

                <p v-if="result.checked_in_at">
                  Checked in:
                  <strong>{{ formatDate(result.checked_in_at) }}</strong>
                </p>
              </template>

              <template v-else>
                <p v-if="result.checked_in_at">
                  Previously checked in:
                  <strong>{{ formatDate(result.checked_in_at) }}</strong>
                </p>

                <p class="result-status">
                  Status: {{ result.status || 'unknown' }}
                </p>
              </template>
            </div>
          </section>

          <section v-else class="result-card idle">
            <div class="result-icon">
              <span class="material-symbols-rounded">qr_code_scanner</span>
            </div>

            <div class="result-content">
              <span class="result-label">Waiting for a ticket</span>
              <h2>Scan result will appear here</h2>
            </div>
          </section>
        </Transition>

        <div v-if="checking" class="alert info" role="status">
          <span class="loader loader-sm"></span>
          Verifying ticket with the database...
        </div>

        <div class="staff-note">
          <span class="material-symbols-rounded">shield</span>
          <div>
            <strong>Staff reminder</strong>
            <p>Each confirmed ticket can only be used once. Do not allow entry when a ticket is rejected.</p>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup>
import { ref, onBeforeUnmount } from 'vue'
import { Html5Qrcode } from 'html5-qrcode'
import { supabase } from '../../services/supabase'

const scanning = ref(false)
const startingScanner = ref(false)
const checking = ref(false)
const manualToken = ref('')
const scannerError = ref('')
const result = ref(null)

let html5QrCode = null
let scanInProgress = false

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function formatDate(value) {
  if (!value) return 'Not available'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Not available'
  }

  return new Intl.DateTimeFormat('en-KH', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date)
}

function extractTicketToken(value) {
  const token = String(value || '').trim()

  // Accept a raw UUID.
  if (UUID_REGEX.test(token)) {
    return token
  }

  // Accept a URL containing ?token=UUID.
  try {
    const url = new URL(token)
    const urlToken = url.searchParams.get('token')

    if (urlToken && UUID_REGEX.test(urlToken)) {
      return urlToken
    }
  } catch {
    // Invalid URL or QR content.
  }

  return null
}

function setResult(data) {
  result.value = {
    ...data,
    success: data.success === true || data.status === 'checked_in',
    status: data.status || 'unknown',
    message: data.message || 'The server returned no message.'
  }
}

async function verifyTicket(rawToken) {
  if (checking.value) return

  const token = extractTicketToken(rawToken)

  result.value = null
  scannerError.value = ''

  if (!token) {
    setResult({
      success: false,
      status: 'invalid',
      message: 'Invalid QR code or ticket token.'
    })
    return
  }

  checking.value = true

  try {
    const { data, error } = await supabase.rpc(
      'check_in_ticket',
      {
        p_ticket_token: token
      }
    )

    if (error) {
      throw error
    }

    if (
      !data ||
      typeof data !== 'object' ||
      Array.isArray(data)
    ) {
      throw new Error('The server returned an invalid response.')
    }

    setResult(data)

    if (data.success === true || data.status === 'checked_in') {
      manualToken.value = ''
    }

  } catch (error) {
    console.error('Ticket verification error:', error)

    setResult({
      success: false,
      status: 'error',
      message: error.message || 'Could not verify this ticket.'
    })

  } finally {
    checking.value = false
  }
}

async function checkManualToken() {
  if (checking.value || !manualToken.value.trim()) return

  // Stop camera scanning before manual verification.
  await stopScanner()

  await verifyTicket(manualToken.value)
}

async function handleQrDetected(decodedText) {
  // Prevent duplicate camera callbacks.
  if (scanInProgress || checking.value) return

  const token = extractTicketToken(decodedText)

  if (!token) return

  scanInProgress = true

  try {
    // Stop camera before sending the ticket to the database.
    await stopScanner()

    await verifyTicket(token)

  } finally {
    // Allow another scan after success or failure.
    scanInProgress = false
  }
}

async function startScanner() {
  if (startingScanner.value || scanning.value || checking.value) return

  scannerError.value = ''
  result.value = null

  startingScanner.value = true

  try {
    if (!html5QrCode) {
      html5QrCode = new Html5Qrcode('ticket-qr-reader')
    }

    await html5QrCode.start(
      { facingMode: 'environment' },
      {
        fps: 10,
        qrbox: {
          width: 250,
          height: 250
        },
        aspectRatio: 1
      },
      async (decodedText) => {
        await handleQrDetected(decodedText)
      },
      () => {
        // Ignore normal frame-by-frame QR detection errors.
      }
    )

    scanning.value = true

  } catch (error) {
    console.error('Camera scanner error:', error)

    scannerError.value =
      error.message ||
      'Could not start the camera. Check camera permissions and try again.'

    scanning.value = false

  } finally {
    startingScanner.value = false
  }
}

async function stopScanner() {
  if (!html5QrCode || !scanning.value) return

  try {
    await html5QrCode.stop()

  } catch (error) {
    console.error('Camera stop error:', error)

    scannerError.value =
      'Could not stop the camera properly. Please try again.'

  } finally {
    scanning.value = false
  }
}

onBeforeUnmount(async () => {
  if (html5QrCode && scanning.value) {
    try {
      await html5QrCode.stop()
    } catch (error) {
      console.error('Scanner cleanup error:', error)
    }
  }
})
</script>

<style scoped>
.scanner-grid { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(280px, 0.7fr); gap: 24px; align-items: start; }

.scanner-card { display: grid; gap: 20px; padding: 24px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); box-shadow: var(--shadow-sm); min-width: 0; }
.scanner-card-header { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 12px; }
.scanner-card-header p { font-size: 0.86rem; color: var(--text-2); }

.scanner-status { display: inline-flex; align-items: center; gap: 8px; padding: 6px 12px; font-size: 0.78rem; font-weight: 600; color: var(--text-2); background: var(--surface-2); border-radius: var(--radius-pill); }
.status-dot { width: 8px; height: 8px; background: var(--text-3); border-radius: 50%; }
.scanner-status.live { color: var(--success); background: var(--success-bg); }
.scanner-status.live .status-dot { background: var(--success); animation: pulse 1.4s ease-in-out infinite; }
@keyframes pulse { 50% { opacity: 0.35; } }

.camera-area { position: relative; min-height: 280px; overflow: hidden; background: var(--surface-2); border: 2px dashed var(--border-strong); border-radius: var(--radius-lg); }
#ticket-qr-reader { width: 100%; }
.camera-placeholder { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 6px; padding: 20px; text-align: center; color: var(--text-2); }
.camera-icon { display: grid; place-items: center; width: 64px; height: 64px; font-size: 30px; color: var(--azure); background: var(--azure-soft); border-radius: 50%; }
.camera-placeholder h3 { color: var(--text); }

.scanner-actions .btn-primary, .scanner-actions .btn-danger { width: 100%; min-height: 50px; }

.manual-section { display: grid; gap: 14px; }
.section-divider { display: flex; align-items: center; gap: 14px; font-size: 0.7rem; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text-3); }
.section-divider::before, .section-divider::after { content: ''; flex: 1; height: 1px; background: var(--border); }
.manual-input { display: flex; gap: 10px; }
.manual-input input { flex: 1; min-width: 0; }

.side { display: grid; gap: 16px; }

.result-card { display: flex; gap: 16px; padding: 22px; border-radius: var(--radius-lg); border: 1px solid transparent; }
.result-card.idle { background: var(--surface); border-color: var(--border); box-shadow: var(--shadow-sm); }
.result-card.idle .result-icon { color: var(--azure); background: var(--azure-soft); }
.success-result { background: var(--success-bg); border-color: #bfe6d3; }
.failed-result { background: var(--danger-bg); border-color: #f6c6cd; }

.result-icon { display: grid; place-items: center; width: 48px; height: 48px; flex-shrink: 0; color: #fff; border-radius: 50%; }
.success-result .result-icon { background: var(--success); }
.failed-result .result-icon { background: var(--danger); }

.result-content { display: grid; gap: 4px; min-width: 0; }
.result-label { font-size: 0.7rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; }
.success-result .result-label { color: var(--success); }
.failed-result .result-label { color: var(--danger); }
.idle .result-label { color: var(--text-2); }
.result-content h2 { font-size: 1.1rem; overflow-wrap: anywhere; }
.result-content p { font-size: 0.88rem; color: var(--text-2); overflow-wrap: anywhere; }
.result-content strong { color: var(--text); }
.result-status { text-transform: capitalize; }

.staff-note { display: flex; gap: 12px; padding: 16px 18px; background: var(--violet); border-radius: var(--radius-md); }
.staff-note > .material-symbols-rounded { color: var(--violet-ink); }
.staff-note p { margin-top: 2px; font-size: 0.84rem; color: #5b2a6b; }

@media (max-width: 1000px) { .scanner-grid { grid-template-columns: 1fr; } }
@media (max-width: 560px) {
  .scanner-card { padding: 18px 16px; }
  .manual-input { flex-direction: column; }
}
</style>
