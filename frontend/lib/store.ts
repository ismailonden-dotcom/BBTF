import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { authAPI, usersAPI, academicTermsAPI } from './api'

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
    secondary_role_ids?: number[]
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
                } catch (error: any) {
                    console.error('Kullanıcı bilgileri alınamadı:', error)
                    // Sadece yetki hatasında (401) oturumu kapat
                    if (error.response?.status === 401) {
                        set({ user: null, token: null })
                    }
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


interface Term {
    id: number
    name: string
    year: string
    term_type: string
    is_active: boolean
}

interface TermState {
    activeTerm: Term | null
    terms: Term[]
    isLoading: boolean
    fetchTerms: () => Promise<void>
    setActiveTerm: (term: Term) => void
    refreshActiveTerm: () => Promise<void>
}

export const useTermStore = create<TermState>((set, get) => ({
    activeTerm: null,
    terms: [],
    isLoading: false,
    fetchTerms: async () => {
        set({ isLoading: true })
        try {
            const [listRes, activeRes] = await Promise.all([
                academicTermsAPI.list(),
                academicTermsAPI.getActive()
            ])
            set({
                terms: listRes.data,
                activeTerm: activeRes.data || listRes.data[0] || null
            })
        } catch (error) {
            console.error('Dönem bilgileri alınamadı:', error)
        } finally {
            set({ isLoading: false })
        }
    },
    setActiveTerm: (term) => set({ activeTerm: term }),
    refreshActiveTerm: async () => {
        try {
            const res = await academicTermsAPI.getActive()
            if (res.data) set({ activeTerm: res.data })
        } catch (error) {
            console.error(error)
        }
    }
}))

// Role helpers
export const getRoleLevel = (roleName?: string): number => {
    const levels: Record<string, number> = {
        'Dekan': 1,
        'Dekan Yardımcısı': 2,
        'Bölüm Başkanı': 3,
        'Bölüm Başkan Yardımcısı': 4,
        'Baş Asistan': 5,
        'Personel': 6,
        'Fakülte Sekreteri': 7
    }
    return levels[roleName || ''] || 99
}

export const getUserLevel = (user: User | null): number => {
    if (!user) return 99

    // Base level from primary role_id (more reliable)
    // role_id: 1=Dekan, 2=Dekan Yrd, 3=Bölüm Başk, 4=Bölüm Bşk Yrd, 5=Baş Asistan, 6=Personel, 7=Fakülte Sek
    let minLevel = user.role_id && user.role_id >= 1 && user.role_id <= 7 ? user.role_id : getRoleLevel(user.role_name)

    // Check secondary roles if available
    if (user.secondary_role_ids && user.secondary_role_ids.length > 0) {
        for (const rid of user.secondary_role_ids) {
            const lvl = (rid >= 1 && rid <= 7) ? rid : 99
            if (lvl < minLevel) minLevel = lvl
        }
    }

    return minLevel
}

export const canViewDepartment = (user: User | null, departmentId: number): boolean => {
    if (!user) return false
    const level = getUserLevel(user)
    if (level <= 2) return true
    return user.department_id === departmentId
}

export const canEditWorkload = (user: User | null, targetDepartmentId: number): boolean => {
    if (!user) return false
    const level = getUserLevel(user)
    if (level <= 2) return false // Dekan is read-only
    if (level === 3 || level === 4) return user.department_id === targetDepartmentId
    return false
}
