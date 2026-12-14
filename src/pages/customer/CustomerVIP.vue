
<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { supabase } from '../../services/supabase'

const ABA_QR_URL =
  'https://aleeuckeosgmfgvuznmm.supabase.co/storage/v1/object/public/payment-qr/aba-khqr.png'

const VIP_PRICE = 9.99
const MAX_FILE_SIZE = 5 * 1024 * 1024
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const membership = ref({
  status: 'loading',
  startedAt: null,
  expiresAt: null
})

const showPaymentModal = ref(false)
const isSubmitting = ref(false)
const paymentMessage = ref('')
const paymentMessageType = ref('error')
const transactionReference = ref('')
const proofFile = ref(null)
const proofInput = ref(null)
const submissionUncertain = ref(false)
const purchaseCompleted = ref(false)

const purchaseUnavailable = computed(() => {
  return (
    isSubmitting.value ||
    purchaseCompleted.value ||
    ['loading', 'error', 'active', 'scheduled'].includes(
      membership.value.status
    )
  )
})

let membershipLoadVersion = 0
let membershipExpiryTimer = null

const benefits = [
  {
    icon: 'local_offer',
    title: 'Exclusive VIP Ticket Offers',
    description: 'Discover special ticket offers prepared exclusively for CineMax VIP members.'
  },
  {
    icon: 'campaign',
    title: 'Member-only Promotions',
    description: 'Look forward to special promotions and deals available to VIP members.'
  },
  {
    icon: 'event_available',
    title: 'Priority Booking',
    description: 'Enjoy planned priority booking privileges for a more convenient cinema experience.'
  },
  {
    icon: 'redeem',
    title: 'Exclusive VIP Rewards',
    description: 'Look forward to special rewards designed to recognize our loyal VIP members.'
  },
  {
    icon: 'movie_filter',
    title: 'Premium Cinema Experiences',
    description: 'Discover upcoming premium cinema experiences and special movie events.'
  }
]

const comparisonFeatures = [
  { name: 'Browse movies', normal: true, vip: true },
  { name: 'Book movie tickets', normal: true, vip: true },
  { name: 'View booking history', normal: true, vip: true },
  { name: 'Exclusive VIP ticket offers', normal: false, vip: true },
  { name: 'Member-only promotions', normal: false, vip: true },
  { name: 'Priority booking privileges', normal: false, vip: true },
  { name: 'Exclusive VIP rewards', normal: false, vip: true },
  { name: 'Premium cinema experiences', normal: false, vip: true }
]

function formatMembershipDate(date) {
  if (!date) return 'Not available'

  const parsedDate = new Date(date)

  if (!Number.isFinite(parsedDate.getTime())) {
    return 'Not available'
  }

  return parsedDate.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })
}

function scheduleMembershipExpiry() {
  clearTimeout(membershipExpiryTimer)
  membershipExpiryTimer = null

  const { status, startedAt, expiresAt } = membership.value

  if (!['active', 'scheduled'].includes(status)) {
    return
  }

  const nextBoundary = status === 'scheduled'
    ? startedAt
    : expiresAt

  if (!nextBoundary) return

  const boundaryTime = new Date(nextBoundary).getTime()

  if (!Number.isFinite(boundaryTime)) {
    console.error('Invalid VIP membership date:', nextBoundary)
    return
  }

  const remainingTime = boundaryTime - Date.now()

  if (remainingTime <= 0) {
    if (status === 'active') {
      purchaseCompleted.value = false
    }

    loadMembership()
    return
  }

  membershipExpiryTimer = setTimeout(() => {
    membershipExpiryTimer = null

    if (
      membership.value.status === 'active' &&
      new Date(membership.value.expiresAt).getTime() <= Date.now()
    ) {
      purchaseCompleted.value = false
    }

    loadMembership()
  }, Math.min(remainingTime, 2147483647))
}

async function loadMembership() {
  const requestVersion = ++membershipLoadVersion

  clearTimeout(membershipExpiryTimer)
  membershipExpiryTimer = null

  membership.value = {
    status: 'loading',
    startedAt: null,
    expiresAt: null
  }

  try {
    const {
      data: { user },
      error: authError
    } = await supabase.auth.getUser()

    if (requestVersion !== membershipLoadVersion) return

    if (authError) throw authError

    if (!user) {
      membership.value = {
        status: 'normal',
        startedAt: null,
        expiresAt: null
      }

      return
    }

    const { data, error } = await supabase
      .from('vip_memberships')
      .select('id, starts_at, expires_at, status')
      .eq('user_id', user.id)
      .order('starts_at', { ascending: false })

    if (requestVersion !== membershipLoadVersion) return

    if (error) throw error

    const records = data || []
    const now = Date.now()

    const currentMembership = records
      .filter(item => {
        if (item.status === 'cancelled') return false

        const startsAt = new Date(item.starts_at).getTime()
        const expiresAt = new Date(item.expires_at).getTime()

        return (
          Number.isFinite(startsAt) &&
          Number.isFinite(expiresAt) &&
          startsAt <= now &&
          expiresAt > now
        )
      })
      .sort((a, b) => {
        return (
          new Date(b.starts_at).getTime() -
          new Date(a.starts_at).getTime()
        )
      })[0]

    if (currentMembership) {
      membership.value = {
        status: 'active',
        startedAt: currentMembership.starts_at,
        expiresAt: currentMembership.expires_at
      }

      return
    }

    const nextScheduled = records
      .filter(item => {
        if (item.status !== 'scheduled') return false

        const startsAt = new Date(item.starts_at).getTime()
        const expiresAt = new Date(item.expires_at).getTime()

        return (
          Number.isFinite(startsAt) &&
          Number.isFinite(expiresAt) &&
          startsAt > now &&
          expiresAt > now
        )
      })
      .sort((a, b) => {
        return (
          new Date(a.starts_at).getTime() -
          new Date(b.starts_at).getTime()
        )
      })[0]

    if (nextScheduled) {
      membership.value = {
        status: 'scheduled',
        startedAt: nextScheduled.starts_at,
        expiresAt: nextScheduled.expires_at
      }

      return
    }

    const latestMembership = records.find(
      item => item.status !== 'cancelled'
    )

    if (latestMembership) {
      membership.value = {
        status: 'expired',
        startedAt: latestMembership.starts_at,
        expiresAt: latestMembership.expires_at
      }

      return
    }

    if (records.length > 0) {
      const latestCancelled = records[0]

      membership.value = {
        status: 'cancelled',
        startedAt: latestCancelled.starts_at,
        expiresAt: latestCancelled.expires_at
      }

      return
    }

    membership.value = {
      status: 'normal',
      startedAt: null,
      expiresAt: null
    }
  } catch (error) {
    if (requestVersion !== membershipLoadVersion) return

    console.error('Unable to load VIP membership:', error)
    membership.value = {
      status: 'error',
      startedAt: null,
      expiresAt: null
    }
  } finally {
    if (requestVersion === membershipLoadVersion) {
      scheduleMembershipExpiry()
    }
  }
}

function openPurchase() {
  if (purchaseUnavailable.value) return

  paymentMessage.value = ''
  paymentMessageType.value = 'error'

  transactionReference.value = ''
  proofFile.value = null

  submissionUncertain.value = false

  if (proofInput.value) {
    proofInput.value.value = ''
  }

  showPaymentModal.value = true
}

function closePurchase() {
  if (isSubmitting.value) return
  showPaymentModal.value = false
}

function handleFileChange(event) {
  const file = event.target.files?.[0]

  if (!file) {
    proofFile.value = null
    return
  }

  if (!ALLOWED_TYPES.includes(file.type)) {
    paymentMessageType.value = 'error'
    paymentMessage.value = 'Please upload a JPG, PNG, or WebP image.'
    proofFile.value = null
    event.target.value = ''
    return
  }

  if (file.size > MAX_FILE_SIZE) {
    paymentMessageType.value = 'error'
    paymentMessage.value = 'Your screenshot must be 5 MB or smaller.'
    proofFile.value = null
    event.target.value = ''
    return
  }

  paymentMessage.value = ''
  proofFile.value = file
}

function getFileExtension(file) {
  const extensions = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp'
  }

  return extensions[file.type]
}

async function submitVIPPayment() {
  if (purchaseUnavailable.value || submissionUncertain.value) return

  paymentMessage.value = ''
  paymentMessageType.value = 'error'

  const reference = transactionReference.value.trim()
  const file = proofFile.value

  if (reference.length < 3 || reference.length > 150) {
    paymentMessageType.value = 'error'
    paymentMessage.value = 'Transaction reference must be between 3 and 150 characters.'
    return
  }

  if (!file) {
    paymentMessageType.value = 'error'
    paymentMessage.value = 'Please upload your ABA payment screenshot.'
    return
  }

  if (!ALLOWED_TYPES.includes(file.type)) {
    paymentMessageType.value = 'error'
    paymentMessage.value = 'Unsupported screenshot format.'
    return
  }

  if (file.size > MAX_FILE_SIZE) {
    paymentMessageType.value = 'error'
    paymentMessage.value = 'Your screenshot must be 5 MB or smaller.'
    return
  }

  const extension = getFileExtension(file)

  if (!extension) {
    paymentMessageType.value = 'error'
    paymentMessage.value = 'Unable to identify your screenshot format.'
    return
  }

  isSubmitting.value = true

  let rpcStarted = false

  try {
    const {
      data: { user },
      error: authError
    } = await supabase.auth.getUser()

    if (authError) throw authError
    if (!user) throw new Error('Please sign in before purchasing a VIP Pass.')

    // Upload proof into the customer's own VIP folder.
    const fileName = `${crypto.randomUUID()}.${extension}`
    const filePath = `${user.id}/vip/${fileName}`

    const { error: uploadError } = await supabase.storage
      .from('payment-proofs')
      .upload(filePath, file, {
        contentType: file.type,
        upsert: false
      })

    if (uploadError) throw uploadError

    // Submit the VIP purchase through the secure database function.
    rpcStarted = true

    const { error: rpcError } = await supabase.rpc(
      'submit_vip_payment',
      {
        p_transaction_reference: reference,
        p_proof_image_path: filePath
      }
    )

    if (rpcError) {
      // Check whether the database committed the purchase despite an
      // interrupted response.
      const { data: existingPayment, error: checkError } = await supabase
        .from('vip_membership_payments')
        .select('id, proof_image_path')
        .eq('user_id', user.id)
        .eq('transaction_reference', reference)
        .maybeSingle()

      if (checkError || !existingPayment) {
        submissionUncertain.value = true
        throw new Error(
          'We could not confirm your VIP submission. Please check your membership before trying again. Do not submit another payment with the same reference.'
        )
      }

      if (existingPayment.proof_image_path !== filePath) {
        throw new Error(
          'This transaction reference has already been used. Please check your ABA receipt and enter the correct reference.'
        )
      }
    }

    purchaseCompleted.value = true
    await loadMembership()

    paymentMessageType.value = 'success'
    paymentMessage.value =
      'Your VIP purchase has been submitted successfully. Your membership information has been refreshed or is being checked.'

    transactionReference.value = ''
    proofFile.value = null

    if (proofInput.value) {
      proofInput.value.value = ''
    }

    // Close after a short delay so the customer can read the confirmation.
    setTimeout(() => {
      showPaymentModal.value = false
      paymentMessage.value = ''
    }, 2500)
  } catch (error) {
    console.error('VIP payment submission failed:', error)

    paymentMessageType.value = 'error'
    paymentMessage.value =
      error.message || 'Unable to submit your VIP payment. Please try again.'

    if (rpcStarted && submissionUncertain.value) {
      console.warn('VIP submission needs customer status verification.')
    }
  } finally {
    isSubmitting.value = false
  }
}

function refreshMembership() {
  return loadMembership()
}

onMounted(loadMembership)
onUnmounted(() => {
  clearTimeout(membershipExpiryTimer)
  membershipLoadVersion++
})
</script>

<template>
  <div class="vip-page">

    <!-- PAGE HEADER -->
    <header class="page-header">
      <div>
        <span class="eyebrow">Membership</span>
        <h1>CineMax VIP</h1>
        <p class="subtitle">
          Discover a more rewarding way to experience the magic of cinema.
        </p>
      </div>

      <button
        type="button"
        class="refresh-button"
        :disabled="membership.status === 'loading'"
        @click="refreshMembership"
      >
        <span class="material-symbols-rounded">refresh</span>
        Refresh
      </button>
    </header>

    <!-- MEMBERSHIP STATUS -->
    <section class="membership-status-section">
      <div class="membership-status-card">

        <!-- LOADING -->
        <template v-if="membership.status === 'loading'">
          <div class="membership-status-main">
            <div class="membership-status-icon normal-icon">
              <span class="material-symbols-rounded">hourglass_empty</span>
            </div>
            <div class="membership-status-info">
              <span class="eyebrow">YOUR MEMBERSHIP</span>
              <h2>Loading membership...</h2>
              <p>Please wait while we retrieve your membership details.</p>
            </div>
          </div>
        </template>

        <!-- ERROR -->
        <template v-else-if="membership.status === 'error'">
          <div class="membership-status-main">
            <div class="membership-status-icon expired-icon">
              <span class="material-symbols-rounded">error</span>
            </div>
            <div class="membership-status-info">
              <span class="eyebrow">YOUR MEMBERSHIP</span>
              <h2>Unable to load membership</h2>
              <p>We couldn't retrieve your membership information.</p>
            </div>
          </div>

          <div class="membership-status-footer">
            <span>Check your connection and try again.</span>
            <button class="btn-primary membership-action" @click="loadMembership">
              Try Again
              <span class="material-symbols-rounded">refresh</span>
            </button>
          </div>
        </template>

        <!-- NORMAL ACCOUNT -->
        <template v-else-if="membership.status === 'normal'">
          <div class="membership-status-main">
            <div class="membership-status-icon normal-icon">
              <span class="material-symbols-rounded">person</span>
            </div>

            <div class="membership-status-info">
              <span class="eyebrow">YOUR CURRENT MEMBERSHIP</span>
              <h2>Normal Account</h2>
              <p>You're currently enjoying the standard CineMax experience.</p>
            </div>

            <span class="membership-badge normal-badge">Normal Member</span>
          </div>

          <div class="membership-status-footer">
            <span>Discover more privileges with CineMax VIP.</span>
            <button
              class="btn-primary membership-action"
              :disabled="purchaseUnavailable"
              @click="openPurchase"
            >
              Upgrade to VIP
              <span class="material-symbols-rounded">arrow_forward</span>
            </button>
          </div>
        </template>

        <!-- ACTIVE VIP -->
        <template v-else-if="membership.status === 'active'">
          <div class="membership-status-main">
            <div class="membership-status-icon vip-status-icon">
              <span class="material-symbols-rounded">workspace_premium</span>
            </div>

            <div class="membership-status-info">
              <span class="eyebrow">YOUR CURRENT MEMBERSHIP</span>
              <h2>CineMax VIP Member</h2>
              <p>Thank you for being part of the CineMax VIP experience.</p>
            </div>

            <span class="membership-badge active-badge">
              <span class="status-dot"></span>
              Active VIP
            </span>
          </div>

          <div class="membership-details">
            <div>
              <span>Membership started</span>
              <strong>{{ formatMembershipDate(membership.startedAt) }}</strong>
            </div>
            <div>
              <span>Membership expires</span>
              <strong>{{ formatMembershipDate(membership.expiresAt) }}</strong>
            </div>
          </div>

          <div class="membership-status-footer">
            <span>Your VIP Pass does not automatically renew.</span>
            <button
              class="btn-secondary membership-action"
              :disabled="purchaseUnavailable"
              @click="openPurchase"
            >
              Renew VIP Pass
              <span class="material-symbols-rounded">refresh</span>
            </button>
          </div>
        </template>

        <!-- SCHEDULED -->
        <template v-else-if="membership.status === 'scheduled'">
          <div class="membership-status-main">
            <div class="membership-status-icon vip-status-icon">
              <span class="material-symbols-rounded">event_upcoming</span>
            </div>
            <div class="membership-status-info">
              <span class="eyebrow">YOUR MEMBERSHIP</span>
              <h2>VIP Membership Scheduled</h2>
              <p>Your next VIP membership period is scheduled.</p>
            </div>
            <span class="membership-badge active-badge">Scheduled</span>
          </div>

          <div class="membership-details">
            <div>
              <span>Membership starts</span>
              <strong>{{ formatMembershipDate(membership.startedAt) }}</strong>
            </div>
            <div>
              <span>Membership expires</span>
              <strong>{{ formatMembershipDate(membership.expiresAt) }}</strong>
            </div>
          </div>

          <div class="membership-status-footer">
            <span>Your next membership period is already recorded.</span>
          </div>
        </template>

        <!-- EXPIRED -->
        <template v-else-if="membership.status === 'expired'">
          <div class="membership-status-main">
            <div class="membership-status-icon expired-icon">
              <span class="material-symbols-rounded">event_busy</span>
            </div>
            <div class="membership-status-info">
              <span class="eyebrow">MEMBERSHIP STATUS</span>
              <h2>VIP Membership Expired</h2>
              <p>Your VIP membership period has ended.</p>
            </div>
            <span class="membership-badge expired-badge">Expired</span>
          </div>

          <div class="membership-details">
            <div>
              <span>Previous membership expiry</span>
              <strong>{{ formatMembershipDate(membership.expiresAt) }}</strong>
            </div>
          </div>

          <div class="membership-status-footer">
            <span>Want to enjoy VIP privileges again?</span>
            <button
              class="btn-primary membership-action"
              :disabled="purchaseUnavailable"
              @click="openPurchase"
            >
              Renew VIP Pass
              <span class="material-symbols-rounded">refresh</span>
            </button>
          </div>
        </template>

        <!-- CANCELLED -->
        <template v-else-if="membership.status === 'cancelled'">
          <div class="membership-status-main">
            <div class="membership-status-icon expired-icon">
              <span class="material-symbols-rounded">event_busy</span>
            </div>
            <div class="membership-status-info">
              <span class="eyebrow">MEMBERSHIP STATUS</span>
              <h2>VIP Membership Cancelled</h2>
              <p>Your membership has been cancelled.</p>
            </div>
            <span class="membership-badge expired-badge">Cancelled</span>
          </div>

          <div class="membership-details">
            <div>
              <span>Membership expiry</span>
              <strong>{{ formatMembershipDate(membership.expiresAt) }}</strong>
            </div>
          </div>

          <div class="membership-status-footer">
            <span>You can purchase a new VIP Pass at any time.</span>
            <button
              class="btn-primary membership-action"
              :disabled="purchaseUnavailable"
              @click="openPurchase"
            >
              Get VIP Pass
              <span class="material-symbols-rounded">arrow_forward</span>
            </button>
          </div>
        </template>

      </div>
    </section>

    <!-- HERO -->
    <section class="vip-hero">
      <div class="hero-content">
        <div class="vip-label">
          <span class="material-symbols-rounded">workspace_premium</span>
          THE CINEMAX VIP EXPERIENCE
        </div>

        <h2>
          MORE THAN A MOVIE.
          <span>AN EXPERIENCE.</span>
        </h2>

        <p>
          Step into a world where every movie moment feels special.
          Discover the upcoming CineMax VIP membership and experience
          CineMax differently.
        </p>

        <button
          class="btn-primary vip-button"
          :disabled="purchaseUnavailable"
          @click="openPurchase"
        >
          Become a VIP
          <span class="material-symbols-rounded">arrow_forward</span>
        </button>

        <span class="hero-note">
          VIP membership · $9.99 USD per month
        </span>
      </div>

      <div class="hero-decoration">
        <span class="material-symbols-rounded">workspace_premium</span>
      </div>
    </section>

    <!-- INTRO -->
    <section class="vip-intro">
      <div>
        <span class="eyebrow">Welcome to something special</span>
        <h2>Your love for movies <span>deserves more.</span></h2>
        <p>
          CineMax VIP is designed for people who love the magic of cinema.
          We're preparing additional privileges to make your movie
          experience even more rewarding.
        </p>
      </div>
    </section>

    <!-- PRICING -->
    <section class="pricing-section">
      <div class="pricing-heading">
        <span class="eyebrow">UPGRADE YOUR EXPERIENCE</span>
        <h2>One pass. <span>More movie moments.</span></h2>
        <p>Unlock the CineMax VIP experience with a monthly membership.</p>
      </div>

      <article class="vip-pricing-card">
        <div class="pricing-card-top">
          <div>
            <span class="pricing-badge">
              <span class="material-symbols-rounded">workspace_premium</span>
              CINEMAX PREMIUM
            </span>
            <h3>CineMax VIP Pass</h3>
            <p>For movie lovers who want more.</p>
          </div>

          <div class="pricing-icon">
            <span class="material-symbols-rounded">stars</span>
          </div>
        </div>

        <div class="pricing-amount">
          <span class="currency">$</span>
          <strong>9.99</strong>
          <span class="period">/ month</span>
        </div>

        <div class="pricing-divider"></div>

        <h4>Everything in a Normal Account, plus:</h4>

        <ul class="pricing-features">
          <li><span class="material-symbols-rounded">check_circle</span>Exclusive VIP ticket offers</li>
          <li><span class="material-symbols-rounded">check_circle</span>Special member-only promotions</li>
          <li><span class="material-symbols-rounded">check_circle</span>Priority booking privileges</li>
          <li><span class="material-symbols-rounded">check_circle</span>Exclusive VIP rewards</li>
          <li><span class="material-symbols-rounded">check_circle</span>Premium cinema experiences</li>
        </ul>

        <button
          class="btn-primary pricing-button"
          :disabled="purchaseUnavailable"
          @click="openPurchase"
        >
          Upgrade to VIP
          <span class="material-symbols-rounded">arrow_forward</span>
        </button>

        <p class="pricing-note">Monthly membership · $9.99 USD</p>
        <span class="planned-label">MEMBERSHIP BENEFITS ARE BEING PREPARED</span>
      </article>
    </section>

    <!-- COMPARISON -->
    <section class="comparison-section">
      <div class="comparison-heading">
        <span class="eyebrow">Choose your experience</span>
        <h2>Normal Account <span>vs</span> VIP Account</h2>
        <p>
          Enjoy the essential CineMax experience with a Normal Account,
          or look forward to additional privileges with a VIP Pass.
        </p>
      </div>

      <div class="comparison-card">
        <div class="comparison-table-wrapper">
          <table class="comparison-table">
            <thead>
              <tr>
                <th class="feature-column">Features</th>
                <th>Normal Account</th>
                <th class="vip-column">
                  <span class="material-symbols-rounded">workspace_premium</span>
                  VIP Account
                </th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="feature in comparisonFeatures" :key="feature.name">
                <td class="feature-name">{{ feature.name }}</td>
                <td>
                  <span v-if="feature.normal" class="material-symbols-rounded comparison-check">check_circle</span>
                  <span v-else class="comparison-dash">—</span>
                </td>
                <td>
                  <span v-if="feature.vip" class="material-symbols-rounded comparison-check">check_circle</span>
                  <span v-else class="comparison-dash">—</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="comparison-footer">
          <div>
            <strong>Ready for more?</strong>
            <p>Upgrade with the CineMax VIP Pass for $9.99/month.</p>
          </div>

          <button
            class="btn-primary comparison-button"
            :disabled="purchaseUnavailable"
            @click="openPurchase"
          >
            Explore VIP
            <span class="material-symbols-rounded">arrow_forward</span>
          </button>
        </div>
      </div>

      <p class="comparison-note">
        VIP privileges shown above are planned benefits and are not yet active.
      </p>
    </section>

    <!-- BENEFITS -->
    <section class="benefits-section">
      <div class="section-heading">
        <div>
          <span class="eyebrow">The VIP experience</span>
          <h2>Something to look forward to.</h2>
        </div>
        <p>A preview of the benefits we're planning for future VIP members.</p>
      </div>

      <div class="benefits-grid">
        <article
          v-for="(benefit, index) in benefits"
          :key="benefit.title"
          class="benefit-card"
        >
          <div class="benefit-top">
            <span class="benefit-number">0{{ index + 1 }}</span>
            <span class="material-symbols-rounded benefit-icon">{{ benefit.icon }}</span>
          </div>
          <h3>{{ benefit.title }}</h3>
          <p>{{ benefit.description }}</p>
          <span class="planned-label">PLANNED BENEFIT</span>
        </article>
      </div>
    </section>

    <!-- ABA PAYMENT MODAL -->
    <Transition name="fade">
      <div
        v-if="showPaymentModal"
        class="payment-overlay"
        @click.self="closePurchase"
      >
        <div class="payment-modal">
          <button
            type="button"
            class="modal-close"
            aria-label="Close payment window"
            :disabled="isSubmitting"
            @click="closePurchase"
          >
            <span class="material-symbols-rounded">close</span>
          </button>

          <div class="payment-modal-heading">
            <div class="payment-modal-icon">
              <span class="material-symbols-rounded">workspace_premium</span>
            </div>
            <span class="eyebrow">CINEMAX MEMBERSHIP</span>
            <h2>Get your VIP Pass</h2>
            <p>Complete your ABA payment and submit the transaction details.</p>
          </div>

          <div class="payment-price">
            <div>
              <span>CineMax VIP Pass</span>
              <small>One-month membership</small>
            </div>
            <strong>$9.99 USD</strong>
          </div>

          <div class="payment-steps">
            <div class="payment-step-heading">
              <span class="step-number">1</span>
              <div>
                <strong>Scan to pay with ABA</strong>
                <p>Scan the official CineMax ABA merchant QR.</p>
              </div>
            </div>

            <div class="aba-qr-wrapper">
              <img :src="ABA_QR_URL" alt="CineMax ABA payment QR code">
            </div>

            <p class="qr-caption">ABA Bank · $9.99 USD</p>
          </div>

          <div class="payment-form">
            <div class="payment-step-heading">
              <span class="step-number">2</span>
              <div>
                <strong>Submit your payment details</strong>
                <p>Enter the transaction reference from your ABA receipt.</p>
              </div>
            </div>

            <label for="vip-reference">ABA transaction reference</label>
            <input
              id="vip-reference"
              v-model="transactionReference"
              type="text"
              maxlength="150"
              placeholder="Enter your transaction reference"
              :disabled="isSubmitting || submissionUncertain"
            >

            <label for="vip-proof">Payment screenshot</label>
            <input
              id="vip-proof"
              ref="proofInput"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              :disabled="isSubmitting || submissionUncertain"
              @change="handleFileChange"
            >

            <p v-if="proofFile" class="selected-file">
              <span class="material-symbols-rounded">image</span>
              {{ proofFile.name }}
            </p>

            <p class="upload-note">
              JPG, PNG, or WebP · Maximum file size 5 MB.
            </p>
          </div>

          <div
            v-if="paymentMessage"
            class="payment-message"
            :class="paymentMessageType"
            role="status"
          >
            <span class="material-symbols-rounded">
              {{ paymentMessageType === 'success' ? 'check_circle' : 'info' }}
            </span>
            {{ paymentMessage }}
          </div>

          <div class="payment-disclaimer">
            <span class="material-symbols-rounded">info</span>
            <p>
              Your VIP membership activates after successful submission of
              your payment evidence. This submission does not independently
              verify that ABA received the transfer. Keep your transaction
              receipt for reference.
            </p>
          </div>

          <button
            type="button"
            class="btn-primary submit-payment-button"
            :disabled="purchaseUnavailable || submissionUncertain"
            @click="submitVIPPayment"
          >
            <span v-if="isSubmitting" class="material-symbols-rounded spin">progress_activity</span>
            <span v-else class="material-symbols-rounded">verified</span>
            {{ isSubmitting ? 'Submitting...' : submissionUncertain ? 'Check membership before retrying' : 'Submit VIP Payment' }}
          </button>

          <p class="manual-renewal-note">
            Manual renewal only. Your membership will not automatically renew.
          </p>
        </div>
      </div>
    </Transition>

  </div>
</template>

<style scoped>
.vip-page {
  display: grid;
  gap: 28px;
  color: var(--text);
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 15px;
}

.refresh-button,
.btn-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 42px;
  padding: 0 16px;
  color: var(--azure);
  background: var(--azure-soft);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  font-weight: 600;
  cursor: pointer;
}

.refresh-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* MEMBERSHIP STATUS */

.membership-status-card {
  padding: 25px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.membership-status-main {
  display: flex;
  align-items: center;
  gap: 18px;
}

.membership-status-icon {
  width: 58px;
  height: 58px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: var(--radius-lg);
}

.membership-status-icon .material-symbols-rounded {
  font-size: 30px;
}

.normal-icon,
.expired-icon {
  color: var(--text-2);
  background: var(--surface-2);
}

.vip-status-icon {
  color: var(--azure);
  background: var(--azure-soft);
}

.membership-status-info {
  flex: 1;
  min-width: 0;
}

.membership-status-info h2 {
  margin: 6px 0;
  font-size: 20px;
}

.membership-status-info p {
  margin: 0;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.6;
}

.membership-badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
  padding: 8px 12px;
  border-radius: var(--radius-pill);
  font-size: 11px;
  font-weight: 700;
}

.normal-badge,
.expired-badge {
  color: var(--text-2);
  background: var(--surface-2);
}

.active-badge {
  color: #16834a;
  background: rgba(22, 163, 74, 0.1);
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #16a34a;
}

.membership-details {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 15px;
  margin-top: 23px;
  padding-top: 20px;
  border-top: 1px solid var(--border);
}

.membership-details div {
  display: grid;
  gap: 7px;
}

.membership-details span {
  color: var(--text-3);
  font-size: 12px;
}

.membership-details strong {
  font-size: 14px;
}

.membership-status-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 15px;
  margin-top: 22px;
  padding-top: 18px;
  border-top: 1px solid var(--border);
}

.membership-status-footer > span {
  color: var(--text-2);
  font-size: 12px;
  line-height: 1.6;
}

.membership-action {
  min-height: 42px;
  padding: 0 17px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-shrink: 0;
}

/* HERO */

.vip-hero {
  position: relative;
  display: flex;
  align-items: center;
  min-height: 390px;
  padding: 55px;
  overflow: hidden;
  background:
    radial-gradient(circle at 85% 50%, var(--azure-soft), transparent 35%),
    var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
}

.hero-content {
  position: relative;
  z-index: 2;
  max-width: 620px;
}

.vip-label {
  display: flex;
  align-items: center;
  gap: 9px;
  color: var(--azure);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 1.5px;
  margin-bottom: 22px;
}

.vip-hero h2 {
  font-size: clamp(34px, 4.5vw, 54px);
  font-weight: 850;
  line-height: 1.12;
  letter-spacing: -1.5px;
  margin: 0;
}

.vip-hero h2 span,
.vip-intro h2 span,
.pricing-heading h2 span,
.comparison-heading h2 span {
  color: var(--azure);
}

.vip-hero h2 span {
  display: block;
}

.hero-content > p {
  max-width: 490px;
  color: var(--text-2);
  line-height: 1.8;
  font-size: 14px;
  margin: 20px 0 25px;
}

.vip-button,
.pricing-button,
.comparison-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 46px;
  padding: 0 22px;
}

.hero-note {
  display: block;
  color: var(--text-3);
  font-size: 12px;
  margin-top: 13px;
}

.hero-decoration {
  position: absolute;
  right: 9%;
  top: 50%;
  transform: translateY(-50%);
  width: 230px;
  height: 230px;
  display: grid;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--surface);
  box-shadow: var(--shadow-md);
}

.hero-decoration::before {
  content: '';
  position: absolute;
  inset: 22px;
  border: 1px solid var(--azure-soft);
  border-radius: 50%;
}

.hero-decoration .material-symbols-rounded {
  font-size: 90px;
  color: var(--azure);
}

/* INTRO */

.vip-intro {
  padding: 35px 20px;
  text-align: center;
}

.vip-intro > div {
  max-width: 680px;
  margin: auto;
}

.vip-intro h2 {
  font-size: clamp(26px, 3vw, 36px);
  margin: 14px 0;
}

.vip-intro p {
  max-width: 620px;
  margin: auto;
  color: var(--text-2);
  font-size: 14px;
  line-height: 1.8;
}

/* PRICING */

.pricing-section {
  padding: 35px 20px 55px;
}

.pricing-heading,
.comparison-heading {
  text-align: center;
  max-width: 650px;
  margin: 0 auto 32px;
}

.pricing-heading h2,
.comparison-heading h2 {
  font-size: clamp(26px, 3vw, 36px);
  margin: 13px 0;
}

.pricing-heading p,
.comparison-heading p {
  color: var(--text-2);
  font-size: 14px;
  line-height: 1.7;
}

.vip-pricing-card {
  width: 100%;
  max-width: 520px;
  margin: auto;
  padding: 30px;
  background: var(--surface);
  border: 1px solid var(--azure);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
}

.pricing-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 15px;
}

.pricing-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 11px;
  color: var(--azure);
  background: var(--azure-soft);
  border-radius: var(--radius-pill);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 1px;
}

.pricing-badge .material-symbols-rounded {
  font-size: 16px;
}

.pricing-card-top h3 {
  margin: 17px 0 5px;
  font-size: 23px;
}

.pricing-card-top p {
  margin: 0;
  color: var(--text-2);
  font-size: 13px;
}

.pricing-icon {
  width: 65px;
  height: 65px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  color: var(--azure);
  background: var(--azure-soft);
  border-radius: var(--radius-lg);
}

.pricing-icon .material-symbols-rounded {
  font-size: 36px;
}

.pricing-amount {
  display: flex;
  align-items: baseline;
  gap: 4px;
  margin: 30px 0 24px;
}

.pricing-amount .currency {
  font-size: 24px;
  font-weight: 700;
}

.pricing-amount strong {
  font-size: 48px;
  font-weight: 800;
  letter-spacing: -2px;
}

.pricing-amount .period {
  color: var(--text-2);
  font-size: 14px;
}

.pricing-divider {
  height: 1px;
  background: var(--border);
  margin-bottom: 24px;
}

.vip-pricing-card h4 {
  font-size: 14px;
  margin: 0 0 18px;
}

.pricing-features {
  display: grid;
  gap: 15px;
  list-style: none;
  padding: 0;
  margin: 0 0 28px;
}

.pricing-features li {
  display: flex;
  align-items: center;
  gap: 11px;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.5;
}

.pricing-features .material-symbols-rounded {
  color: var(--azure);
  font-size: 20px;
  flex-shrink: 0;
}

.pricing-button {
  width: 100%;
}

.pricing-note {
  text-align: center;
  margin: 13px 0;
  color: var(--text-2);
  font-size: 12px;
}

.vip-pricing-card .planned-label {
  display: block;
  text-align: center;
}

/* COMPARISON */

.comparison-section {
  padding: 30px 0;
}

.comparison-heading {
  margin-bottom: 30px;
}

.comparison-card {
  overflow: hidden;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.comparison-table-wrapper {
  width: 100%;
  overflow-x: auto;
}

.comparison-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  text-align: center;
}

.comparison-table th,
.comparison-table td {
  padding: 17px 20px;
  border-bottom: 1px solid var(--border);
}

.comparison-table th {
  color: var(--text);
  font-size: 13px;
  font-weight: 700;
  background: var(--surface-2);
}

.comparison-table th.vip-column {
  color: var(--azure);
  background: var(--azure-soft);
}

.vip-column .material-symbols-rounded {
  font-size: 17px;
  vertical-align: middle;
  margin-right: 5px;
}

.comparison-table .feature-column {
  text-align: left;
  width: 34%;
  min-width: 220px;
}

.comparison-table .feature-name {
  text-align: left;
  color: var(--text-2);
  font-size: 13px;
}

.comparison-check {
  color: var(--azure);
  font-size: 21px;
  vertical-align: middle;
}

.comparison-dash {
  color: var(--text-3);
}

.comparison-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  padding: 23px 25px;
}

.comparison-footer strong {
  font-size: 15px;
}

.comparison-footer p {
  margin: 6px 0 0;
  color: var(--text-2);
  font-size: 12px;
}

.comparison-note {
  margin: 12px 0 0;
  text-align: center;
  color: var(--text-3);
  font-size: 11px;
}

/* BENEFITS */

.benefits-section {
  padding: 30px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
}

.section-heading {
  display: flex;
  justify-content: space-between;
  align-items: end;
  gap: 20px;
  margin-bottom: 25px;
}

.section-heading h2 {
  margin: 10px 0 0;
  font-size: 24px;
}

.section-heading > p {
  max-width: 300px;
  margin: 0;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.7;
}

.benefits-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.benefit-card {
  display: flex;
  flex-direction: column;
  min-height: 235px;
  padding: 22px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  transition: transform var(--t-base) var(--ease),
              border-color var(--t-base) var(--ease);
}

.benefit-card:hover {
  transform: translateY(-3px);
  border-color: var(--azure);
}

.benefit-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 28px;
}

.benefit-number {
  color: var(--text-3);
  font-size: 12px;
}

.benefit-icon {
  color: var(--azure);
  font-size: 29px;
}

.benefit-card h3 {
  margin: 0 0 10px;
  font-size: 16px;
}

.benefit-card p {
  flex: 1;
  margin: 0 0 18px;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.7;
}

.planned-label {
  align-self: flex-start;
  color: var(--azure);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 1px;
}

/* PAYMENT MODAL */

.payment-overlay {
  position: fixed;
  z-index: 1000;
  inset: 0;
  padding: 20px;
  display: grid;
  place-items: center;
  overflow-y: auto;
  background: rgba(21, 24, 39, 0.62);
  backdrop-filter: blur(5px);
}

.payment-modal {
  position: relative;
  width: 100%;
  max-width: 520px;
  max-height: calc(100vh - 40px);
  overflow-y: auto;
  padding: 30px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
}

.modal-close {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  color: var(--text-2);
  background: var(--surface-2);
  border: 0;
  border-radius: var(--radius-md);
  cursor: pointer;
}

.modal-close:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.payment-modal-heading {
  text-align: center;
  margin-bottom: 22px;
}

.payment-modal-icon {
  width: 58px;
  height: 58px;
  display: grid;
  place-items: center;
  margin: 0 auto 13px;
  color: var(--azure);
  background: var(--azure-soft);
  border-radius: var(--radius-lg);
}

.payment-modal-icon .material-symbols-rounded {
  font-size: 32px;
}

.payment-modal-heading h2 {
  margin: 9px 0;
  font-size: 24px;
}

.payment-modal-heading p {
  margin: 0;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.6;
}

.payment-price {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
}

.payment-price div {
  display: grid;
  gap: 5px;
}

.payment-price span {
  font-size: 14px;
  font-weight: 700;
}

.payment-price small {
  color: var(--text-2);
  font-size: 11px;
}

.payment-price strong {
  color: var(--azure);
  font-size: 19px;
  white-space: nowrap;
}

.payment-steps,
.payment-form {
  margin-top: 23px;
}

.payment-step-heading {
  display: flex;
  align-items: center;
  gap: 11px;
  margin-bottom: 15px;
}

.step-number {
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  color: white;
  background: var(--azure);
  border-radius: 50%;
  font-size: 13px;
  font-weight: 700;
}

.payment-step-heading strong {
  display: block;
  font-size: 13px;
}

.payment-step-heading p {
  margin: 4px 0 0;
  color: var(--text-2);
  font-size: 11px;
  line-height: 1.5;
}

.aba-qr-wrapper {
  width: 220px;
  max-width: 100%;
  margin: 0 auto;
  padding: 12px;
  background: white;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
}

.aba-qr-wrapper img {
  display: block;
  width: 100%;
  height: auto;
  object-fit: contain;
}

.qr-caption {
  margin: 9px 0 0;
  text-align: center;
  color: var(--text-2);
  font-size: 12px;
}

.payment-form {
  display: grid;
  gap: 10px;
}

.payment-form label {
  margin-top: 7px;
  font-size: 12px;
  font-weight: 700;
}

.payment-form input {
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  color: var(--text);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  font: inherit;
  font-size: 13px;
}

.payment-form input[type="file"] {
  padding: 9px 12px;
}

.payment-form input[type="file"]::file-selector-button {
  border: 0;
  border-radius: 6px;
  margin-right: 12px;
  padding: 8px 14px;
  background: #1b4ef5;
  color: #fff;
  font-family: inherit;
  font-weight: 700;
  cursor: pointer;
}

.payment-form input[type="file"]::file-selector-button:hover {
  background: var(--azure-hover);
}

.payment-form input[type="file"]::file-selector-button:active {
  background: var(--azure-press);
}

.payment-form input:focus {
  outline: 2px solid var(--azure);
  outline-offset: 1px;
}

.payment-form input:disabled {
  opacity: 0.6;
}

.upload-note {
  margin: 0;
  color: var(--text-3);
  font-size: 11px;
}

.selected-file {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0;
  color: var(--azure);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.payment-message {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  margin-top: 17px;
  padding: 12px;
  border-radius: var(--radius-md);
  font-size: 12px;
  line-height: 1.6;
}

.payment-message .material-symbols-rounded {
  flex-shrink: 0;
  font-size: 19px;
}

.payment-message.error {
  color: #b42318;
  background: rgba(220, 38, 38, 0.08);
}

.payment-message.success {
  color: #16834a;
  background: rgba(22, 163, 74, 0.1);
}

.payment-disclaimer {
  display: flex;
  gap: 9px;
  margin-top: 18px;
  padding: 12px;
  color: var(--text-2);
  background: var(--surface-2);
  border-radius: var(--radius-md);
}

.payment-disclaimer .material-symbols-rounded {
  flex-shrink: 0;
  color: var(--azure);
  font-size: 19px;
}

.payment-disclaimer p {
  margin: 0;
  font-size: 11px;
  line-height: 1.65;
}

.submit-payment-button {
  width: 100%;
  min-height: 48px;
  margin-top: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
}

.submit-payment-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.manual-renewal-note {
  margin: 12px 0 0;
  text-align: center;
  color: var(--text-3);
  font-size: 11px;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* RESPONSIVE */

@media (max-width: 1000px) {
  .hero-decoration {
    right: -50px;
    opacity: 0.45;
  }

  .benefits-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 650px) {
  .vip-hero {
    min-height: 390px;
    padding: 35px 25px;
  }

  .vip-hero h2 {
    font-size: 36px;
  }

  .hero-decoration {
    width: 150px;
    height: 150px;
    right: -65px;
    top: 78%;
    opacity: 0.18;
  }

  .hero-decoration .material-symbols-rounded {
    font-size: 60px;
  }

  .vip-intro {
    padding: 25px 10px;
  }

  .benefits-grid {
    grid-template-columns: 1fr;
  }

  .section-heading {
    display: block;
  }

  .section-heading > p {
    margin-top: 12px;
  }

  .vip-button {
    width: 100%;
  }

  .membership-status-main {
    flex-wrap: wrap;
  }

  .membership-status-info {
    flex-basis: calc(100% - 80px);
  }

  .membership-badge {
    margin-left: 76px;
  }

  .membership-status-footer {
    align-items: stretch;
    flex-direction: column;
  }

  .membership-action {
    width: 100%;
  }

  .membership-details {
    grid-template-columns: 1fr;
  }

  .comparison-footer {
    align-items: stretch;
    flex-direction: column;
  }

  .comparison-button {
    width: 100%;
  }

  .comparison-table th,
  .comparison-table td {
    padding: 14px 12px;
    font-size: 12px;
  }

  .comparison-table .feature-column {
    min-width: 170px;
  }

  .payment-modal {
    padding: 25px 19px;
  }

  .payment-price strong {
    font-size: 16px;
  }
}

@media (max-width: 520px) {
  .pricing-section {
    padding: 20px 0 35px;
  }

  .vip-pricing-card {
    padding: 23px 20px;
  }

  .pricing-amount strong {
    font-size: 42px;
  }

  .page-header {
    align-items: flex-start;
  }
}
</style>
