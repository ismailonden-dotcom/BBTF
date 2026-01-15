import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { authAPI, usersAPI } from './api'

interface User {
    id: number
    email: string
    full_name: string
    title?: string
    role_id?: number
    role_name?: string
    department_id?: number
    department_name?: string
    dynamic_roles?: string[]
    is_active: boolean
}

interface AuthState {
    user: User | null
    token: string | null
    isLoading: boolean
    error: string | null
    login: (email: string, password: string) => Promise<boolean>
    logout: () => void
    fetchUser: () => Promise<void>
    clearError: () => void
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set, get) => ({
            user: null,
            token: null,
            isLoading: false,
            error: null,

            login: async (email: string, password: string) => {
                set({ isLoading: true, error: null })
                try {
                    const response = await authAPI.login(email, password)
                    const { access_token } = response.data
                    localStorage.setItem('token', access_token)
                    set({ token: access_token })
                    await get().fetchUser()
                    set({ isLoading: false })
                    return true
                } catch (error: any) {
                    set({
                        isLoading: false,
                        error: error.response?.data?.detail || 'Giriş başarısız'
                    })
                    return false
                }
            },

            logout: () => {
                localStorage.removeItem('token')
                set({ user: null, token: null })
            },

            fetchUser: async () => {
                try {
                    const response = await usersAPI.getMe()
                    set({ user: response.data })
                } catch (error) {
                    set({ user: null, token: null })
                }
            },

            clearError: () => set({ error: null }),
        }),
        {
            name: 'auth-storage',
            partialize: (state) => ({ token: state.token }),
        }
    )
)

// Role helpers
export const getRoleLevel = (roleName?: string): number => {
    const levels: Record<string, number> = {
        'Dekan': 1, 'Dekan Yardımcısı': 2, 'Bölüm Başkanı': 3,
        'Bölüm Başkan Yardımcısı': 4, 'Personel': 5
    }
    return levels[roleName || ''] || 99
}

export const canViewDepartment = (user: User | null, departmentId: number): boolean => {
    if (!user) return false
    const level = getRoleLevel(user.role_name)
    if (level <= 2) return true
    return user.department_id === departmentId
}

export const canEditWorkload = (user: User | null, targetDepartmentId: number): boolean => {
    if (!user) return false
    const level = getRoleLevel(user.role_name)
    if (level <= 2) return false // Dekan is read-only
    if (level === 3 || level === 4) return user.department_id === targetDepartmentId
    return false
}
