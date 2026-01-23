import axios from 'axios'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'production' ? 'https://bbtf-backend.vercel.app/api' : 'http://localhost:8000/api')

export const api = axios.create({
    baseURL: API_BASE,
    headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
    if (typeof window !== 'undefined') {
        const token = localStorage.getItem('token')
        if (token) config.headers.Authorization = `Bearer ${token}`
    }
    return config
})

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            if (typeof window !== 'undefined') {
                localStorage.removeItem('token')
                window.location.href = '/login'
            }
        }
        return Promise.reject(error)
    }
)

// Auth
export const authAPI = {
    login: (email: string, password: string) =>
        api.post('/auth/login/json', { email, password }),
    register: (data: any) => api.post('/auth/register', data),
    changePassword: (data: any) => api.post('/auth/change-password', data),
}

// Users
export const usersAPI = {
    getMe: () => api.get('/users/me'),
    list: (params?: any) => api.get('/users', { params }),
    get: (id: number) => api.get(`/users/${id}`),
    create: (data: any) => api.post('/users', data),
    update: (id: number, data: any) => api.put(`/users/${id}`, data),
    delete: (id: number) => api.delete(`/users/${id}`),
    listRoles: () => api.get('/users/roles/list'),
    listDepartments: () => api.get('/users/departments/list'),
}

// Workloads
export const workloadsAPI = {
    list: (params?: any) => api.get('/workloads', { params }),
    create: (data: any) => api.post('/workloads', data),
    update: (id: number, data: any) => api.put(`/workloads/${id}`, data),
    delete: (id: number) => api.delete(`/workloads/${id}`),
    getUserSummary: (userId: number, params?: any) => api.get(`/workloads/summary/${userId}`, { params }),
    getDepartmentReport: (deptId: number, params?: any) => api.get(`/workloads/department/${deptId}/report`, { params }),
    getFacultyReport: (params?: any) => api.get('/workloads/faculty/report', { params }),
    getWeightFactors: () => api.get('/workloads/weight-factors'),
    createWeightFactor: (data: any) => api.post('/workloads/weight-factors', data),
}

// Meetings
export const meetingsAPI = {
    list: (params?: any) => api.get('/meetings', { params }),
    create: (data: any) => api.post('/meetings', data),
    get: (id: number) => api.get(`/meetings/${id}`),
    update: (id: number, data: any) => api.put(`/meetings/${id}`, data),
    uploadMinutes: (id: number, file: File) => {
        const formData = new FormData()
        formData.append('file', file)
        return api.post(`/meetings/${id}/upload-minutes`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        })
    },
    getDecisions: (meetingId: number) => api.get(`/meetings/${meetingId}/decisions`),
    createDecision: (meetingId: number, data: any) => api.post(`/meetings/${meetingId}/decisions`, data),
    semanticSearch: (data: any) => api.post('/meetings/search', data),
    createMinutes: (meetingId: number, items: any[]) => api.post(`/meetings/${meetingId}/minutes`, { items }),
}

// Tasks
export const tasksAPI = {
    list: (params?: any) => api.get('/tasks', { params }),
    getMyTasks: (params?: any) => api.get('/tasks/my-tasks', { params }),
    getDelegated: () => api.get('/tasks/delegated'),
    getStats: (params?: any) => api.get('/tasks/stats', { params }),
    get: (id: number) => api.get(`/tasks/${id}`),
    getHierarchy: (id: number) => api.get(`/tasks/${id}/hierarchy`),
    create: (data: any) => api.post('/tasks', data),
    update: (id: number, data: any) => api.put(`/tasks/${id}`, data),
    delegate: (id: number, data: any) => api.post(`/tasks/${id}/delegate`, data),
    delete: (id: number) => api.delete(`/tasks/${id}`),
}

// Documents
export const documentsAPI = {
    list: (params?: any) => api.get('/documents', { params }),
    create: (data: any) => api.post('/documents', data),
    generate: (data: any) => api.post('/documents/generate', data),
    get: (id: number) => api.get(`/documents/${id}`),
    update: (id: number, data: any) => api.put(`/documents/${id}`, data),
    approve: (id: number) => api.post(`/documents/${id}/approve`),
}

// Calendar
export const calendarAPI = {
    list: (params?: any) => api.get('/calendar', { params }),
    create: (data: any) => api.post('/calendar', data),
    delete: (id: number) => api.delete(`/calendar/${id}`),
    exportIcal: (params: any) => api.get('/calendar/export', { params, responseType: 'blob' }),
}

// Announcements
export const announcementsAPI = {
    list: () => api.get('/announcements'),
    create: (data: any) => api.post('/announcements', data),
    delete: (id: number) => api.delete(`/announcements/${id}`),
}

// Assistant Tasks
export const assistantTasksAPI = {
    list: (departmentId?: number, termId?: number) => api.get('/assistant-tasks', { params: { department_id: departmentId, term_id: termId } }),
    bulkSave: (tasks: any[], departmentId: number, termId?: number) => api.post('/assistant-tasks/bulk-save', { tasks, department_id: departmentId, term_id: termId }),
    delete: (id: number) => api.delete(`/assistant-tasks/${id}`),
}

// Academic Terms
export const academicTermsAPI = {
    list: () => api.get('/terms'),
    getActive: () => api.get('/terms/active'),
    activate: (id: number) => api.post(`/terms/activate/${id}`),
    createNext: (data: any) => api.post('/terms/next-term', data),
}
