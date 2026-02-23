import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import axios from 'axios'

export interface User {
  id: string
  username: string
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

export const useAuthStore = defineStore('authStore', () => {
  const token = ref<string | null>(localStorage.getItem('authToken'))
  const user = ref<User | null>(null)
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const isAuthenticated = computed(() => !!token.value)

  // Restore user from token on app start
  const restoreUser = async () => {
    if (token.value) {
      // In a real app, you might want to verify the token with the backend
      // For now, we'll just parse it if it's a JWT
      try {
        const payload = JSON.parse(atob(token.value.split('.')[1]))
        user.value = { id: payload.userId, username: 'User' }
      } catch (err) {
        // Token is invalid, clear it
        logout()
      }
    }
  }

  const login = async (username: string, password: string) => {
    isLoading.value = true
    error.value = null

    try {
      const response = await axios.post(`${API_URL}/api/auth/login`, {
        username,
        password
      })

      const { token: newToken, user: newUser } = response.data

      token.value = newToken
      user.value = newUser

      // Save token to localStorage
      localStorage.setItem('authToken', newToken)

      // Set default auth header for axios
      axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`

      return { success: true }
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || 'Login failed'
      error.value = errorMessage
      return { success: false, error: errorMessage }
    } finally {
      isLoading.value = false
    }
  }

  const register = async (username: string, password: string) => {
    isLoading.value = true
    error.value = null

    try {
      const response = await axios.post(`${API_URL}/api/auth/register`, {
        username,
        password
      })

      const { token: newToken, user: newUser } = response.data

      token.value = newToken
      user.value = newUser

      // Save token to localStorage
      localStorage.setItem('authToken', newToken)

      // Set default auth header for axios
      axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`

      return { success: true }
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || 'Registration failed'
      error.value = errorMessage
      return { success: false, error: errorMessage }
    } finally {
      isLoading.value = false
    }
  }

  const logout = () => {
    token.value = null
    user.value = null
    localStorage.removeItem('authToken')
    delete axios.defaults.headers.common['Authorization']
  }

  const clearError = () => {
    error.value = null
  }

  return {
    token,
    user,
    isLoading,
    error,
    isAuthenticated,
    login,
    register,
    logout,
    restoreUser,
    clearError
  }
})
