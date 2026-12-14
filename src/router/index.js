
import { createRouter, createWebHistory } from 'vue-router'

import CustomerLayout from '../components/CustomerLayout.vue'
import AdminLayout from '../components/AdminLayout.vue'

const Home = () => import('../pages/customer/Home.vue')
const Login = () => import('../pages/customer/Login.vue')
const Register = () => import('../pages/customer/Register.vue')
const CustomerTicket = () => import('../pages/customer/CustomerTicket.vue')
const BookingHistory = () => import('../pages/customer/BookingHistory.vue')
const Movies = () => import('../pages/customer/Movies.vue')
const Profile = () => import('../pages/customer/Profile.vue')
const Settings = () => import('../pages/customer/Settings.vue')
const CustomerVIP = () => import('../pages/customer/CustomerVIP.vue')
const AdminDashboard = () => import('../pages/admin/AdminDashboard.vue')
const AdminScanner = () => import('../pages/admin/AdminScanner.vue')
const AdminPayments = () => import('../pages/admin/AdminPayments.vue')
const AdminMovies = () => import('../pages/admin/AdminMovies.vue')
const SeatSelection = () => import('../pages/customer/SeatSelection.vue')
const AdminBookings = () => import('../pages/admin/AdminBookings.vue')
const AdminHalls = () => import('../pages/admin/AdminHalls.vue')
const AdminSeats = () => import('../pages/admin/AdminSeats.vue')
const AdminRefunds = () => import('../pages/admin/AdminRefunds.vue')

import {
  currentUser,
  currentProfile,
  loadAuthSession
} from '../services/auth'

const routes = [
  {
    path: '/',
    component: CustomerLayout,
    meta: {
      requiresAuth: true,
      role: 'customer'
    },
    children: [
      { path: '', name: 'Home', component: Home },
      { path: 'movies', name: 'Movies', component: Movies },
      { path: 'profile', name: 'Profile', component: Profile },
      { path: 'settings', name: 'Settings', component: Settings },
      { path: 'my-bookings', name: 'BookingHistory', component: BookingHistory },
      { path: 'ticket', name: 'CustomerTicket', component: CustomerTicket },
      { path: 'showtimes/:showtimeId/seats', name: 'SeatSelection', component: SeatSelection },
      { path: 'vip', name: 'CustomerVIP', component: CustomerVIP }
    ]
  },
  {
    path: '/login',
    name: 'Login',
    component: Login
  },
  {
    path: '/register',
    name: 'Register',
    component: Register
  },
  {
    path: '/admin',
    component: AdminLayout,
    meta: { requiresAuth: true, role: 'admin' },
    children: [
      { path: '', name: 'AdminDashboard', component: AdminDashboard },
      { path: 'movies', name: 'AdminMovies', component: AdminMovies },
      { path: 'halls', name: 'AdminHalls', component: AdminHalls },
      { path: 'seats', name: 'AdminSeats', component: AdminSeats },
      { path: 'showtimes', name: 'AdminShowtimes', component: () => import('../pages/admin/AdminShowtimes.vue') },
      { path: 'bookings', name: 'AdminBookings', component: AdminBookings },
      { path: 'payments', name: 'AdminPayments', component: AdminPayments },
      { path: 'refunds', name: 'AdminRefunds', component: AdminRefunds },
      { path: 'scanner', name: 'AdminScanner', component: AdminScanner },
      {
        path: 'vip-customers',
        name: 'AdminVIPCustomers',
        component: () => import('../pages/admin/AdminVIPCustomers.vue')
      }
    ]
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/login'
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// Load the initial session only once.
let authInitialized = false
let authInitialization = null

async function initializeAuth() {
  if (authInitialized) return

  if (!authInitialization) {
    authInitialization = loadAuthSession()
  }

  await authInitialization
  authInitialized = true
}

router.beforeEach(async (to) => {
  await initializeAuth()

  const user = currentUser.value
  const profile = currentProfile.value

  // Not logged in
  if (!user) {
    return to.meta.requiresAuth
      ? {
        name: 'Login',
        query: { redirect: to.fullPath }
      }
      : true
  }

  // Protected page but profile is unavailable
  if (to.meta.requiresAuth && !profile) {
    return { name: 'Login' }
  }

  // Logged-in user visiting login page
  if (to.name === 'Login' || to.name === 'Register') {
    if (profile?.role === 'admin') {
      return { name: 'AdminDashboard' }
    }

    if (profile?.role === 'customer') {
      return { name: 'Home' }
    }

    return true
  }

  // Role protection
  if (to.meta.role && profile?.role !== to.meta.role) {
    if (profile?.role === 'admin') {
      return { name: 'AdminDashboard' }
    }

    if (profile?.role === 'customer') {
      return { name: 'Home' }
    }

    return { name: 'Login' }
    
  }

  return true
})

export default router
