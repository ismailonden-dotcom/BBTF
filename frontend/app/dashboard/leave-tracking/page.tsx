'use client'

import { useState, useEffect } from 'react'
import { useAuthStore } from '@/lib/store'
import { CalendarDays, Plus, Trash2, Send, Clock, CheckCircle, XCircle, Upload, BookOpen, FileText, GraduationCap } from 'lucide-react'
import toast from 'react-hot-toast'

interface LeaveRequest {
    id: number
    startDate: string
    endDate: string
    reason: string
    type: 'annual' | 'academic' | 'conference' | 'sick' | 'other'
    status: 'pending' | 'approved' | 'rejected'
    createdAt: string
}

interface SemesterLeave {
    id: number
    semester: string
    courses: { code: string; name: string; credits: number }[]
    reason: string
    formFile: string | null
    status: 'pending' | 'approved' | 'rejected'
    createdAt: string
}

const LEAVE_TYPES = [
    { value: 'annual', label: 'Yıllık İzin' },
    { value: 'academic', label: 'Akademik İzin' },
    { value: 'conference', label: 'Konferans/Seminer' },
    { value: 'sick', label: 'Sağlık İzni' },
    { value: 'other', label: 'Diğer' },
]

const STATUS_CONFIG = {
    pending: { label: 'Onay Bekliyor', icon: Clock, color: 'text-amber-400', bg: 'bg-amber-500/10' },
    approved: { label: 'Onaylandı', icon: CheckCircle, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    rejected: { label: 'Reddedildi', icon: XCircle, color: 'text-red-400', bg: 'bg-red-500/10' },
}



export default function LeaveTrackingPage() {
    const { user } = useAuthStore()
    const [activeTab, setActiveTab] = useState<'daily' | 'semester'>('daily')

    // Günlük İzinler State
    const [requests, setRequests] = useState<LeaveRequest[]>([
        { id: 1, startDate: '2026-02-10', endDate: '2026-02-14', reason: 'Yurt dışı konferans katılımı', type: 'conference', status: 'approved', createdAt: '2026-01-15' },
        { id: 2, startDate: '2026-03-01', endDate: '2026-03-03', reason: 'Akademik araştırma gezisi', type: 'academic', status: 'pending', createdAt: '2026-01-20' },
    ])
    const [showForm, setShowForm] = useState(false)
    const [newRequest, setNewRequest] = useState({
        startDate: '',
        endDate: '',
        reason: '',
        type: 'academic'
    })

    // Dönemlik İzin State
    const [semesterLeaves, setSemesterLeaves] = useState<SemesterLeave[]>([
        {
            id: 1,
            semester: '2025-2026 Bahar',
            courses: [
                { code: 'BLM201', name: 'Veri Yapıları', credits: 4 },
                { code: 'BLM301', name: 'Algoritma Analizi', credits: 3 },
            ],
            reason: 'Yurt dışı doktora araştırması',
            formFile: 'izin_talep_formu.pdf',
            status: 'pending',
            createdAt: '2026-01-18'
        }
    ])
    const [showSemesterForm, setShowSemesterForm] = useState(false)
    const [newSemesterLeave, setNewSemesterLeave] = useState({
        semester: '2025-2026 Bahar',
        courses: [{ id: 1, code: '', name: '', credits: '' }] as { id: number; code: string; name: string; credits: string }[],
        reason: '',
        formFile: null as File | null
    })

    // Günlük İzin Fonksiyonları
    const handleSubmit = () => {
        if (!newRequest.startDate || !newRequest.endDate || !newRequest.reason) {
            toast.error('Lütfen tüm alanları doldurunuz')
            return
        }

        const request: LeaveRequest = {
            id: Date.now(),
            ...newRequest,
            type: newRequest.type as LeaveRequest['type'],
            status: 'pending',
            createdAt: new Date().toISOString().split('T')[0]
        }

        setRequests([request, ...requests])
        setNewRequest({ startDate: '', endDate: '', reason: '', type: 'academic' })
        setShowForm(false)
        toast.success('İzin talebi gönderildi')
    }

    const handleDelete = (id: number) => {
        const req = requests.find(r => r.id === id)
        if (req?.status !== 'pending') {
            toast.error('Sadece bekleyen talepler silinebilir')
            return
        }
        setRequests(requests.filter(r => r.id !== id))
        toast.success('Talep silindi')
    }

    // Dönemlik İzin Fonksiyonları
    const handleSemesterSubmit = () => {
        const validCourses = newSemesterLeave.courses.filter(c => c.code && c.name)
        if (!newSemesterLeave.reason || validCourses.length === 0) {
            toast.error('Lütfen en az bir ders girin ve gerekçe yazın')
            return
        }

        const leave: SemesterLeave = {
            id: Date.now(),
            semester: newSemesterLeave.semester,
            courses: validCourses.map(c => ({ code: c.code, name: c.name, credits: parseInt(c.credits) || 0 })),
            reason: newSemesterLeave.reason,
            formFile: newSemesterLeave.formFile?.name || null,
            status: 'pending',
            createdAt: new Date().toISOString().split('T')[0]
        }

        setSemesterLeaves([leave, ...semesterLeaves])
        setNewSemesterLeave({ semester: '2025-2026 Bahar', courses: [{ id: 1, code: '', name: '', credits: '' }], reason: '', formFile: null })
        setShowSemesterForm(false)
        toast.success('Dönemlik izin talebi gönderildi')
    }

    const addCourseRow = () => {
        setNewSemesterLeave(prev => ({
            ...prev,
            courses: [...prev.courses, { id: Date.now(), code: '', name: '', credits: '' }]
        }))
    }

    const removeCourseRow = (id: number) => {
        if (newSemesterLeave.courses.length > 1) {
            setNewSemesterLeave(prev => ({
                ...prev,
                courses: prev.courses.filter(c => c.id !== id)
            }))
        }
    }

    const updateCourseRow = (id: number, field: string, value: string) => {
        setNewSemesterLeave(prev => ({
            ...prev,
            courses: prev.courses.map(c => c.id === id ? { ...c, [field]: value } : c)
        }))
    }

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (file) {
            setNewSemesterLeave(prev => ({ ...prev, formFile: file }))
        }
    }

    const calculateDays = (start: string, end: string) => {
        const s = new Date(start)
        const e = new Date(end)
        const diff = Math.ceil((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1
        return diff > 0 ? diff : 0
    }

    const totalPendingDays = requests
        .filter(r => r.status === 'pending')
        .reduce((sum, r) => sum + calculateDays(r.startDate, r.endDate), 0)

    const totalApprovedDays = requests
        .filter(r => r.status === 'approved')
        .reduce((sum, r) => sum + calculateDays(r.startDate, r.endDate), 0)

    return (
        <div className="space-y-6 animate-fade-in pb-20">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white flex items-center gap-3">
                        <CalendarDays className="w-7 h-7 text-blue-400" />
                        Akademik İzin Takip
                    </h1>
                    <p className="text-slate-400 mt-1">İzin taleplerinizi oluşturun ve takip edin</p>
                </div>
            </div>

            {/* Tab Navigation */}
            <div className="flex gap-2 border-b border-white/10 pb-0">
                <button
                    onClick={() => setActiveTab('daily')}
                    className={`px-4 py-3 font-medium text-sm rounded-t-lg flex items-center gap-2 transition-all ${activeTab === 'daily'
                        ? 'bg-[#0d1e36] text-blue-400 border-t border-x border-white/10'
                        : 'text-slate-400 hover:text-white'
                        }`}
                >
                    <CalendarDays className="w-4 h-4" />
                    Günlük İzinler
                </button>
                <button
                    onClick={() => setActiveTab('semester')}
                    className={`px-4 py-3 font-medium text-sm rounded-t-lg flex items-center gap-2 transition-all ${activeTab === 'semester'
                        ? 'bg-[#0d1e36] text-purple-400 border-t border-x border-white/10'
                        : 'text-slate-400 hover:text-white'
                        }`}
                >
                    <GraduationCap className="w-4 h-4" />
                    Dönemlik Akademik İzin
                </button>
            </div>

            {activeTab === 'daily' ? (
                <>
                    {/* Özet Kartları */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-[#0d1e36] border border-white/10 rounded-xl p-5">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-amber-500/20 rounded-lg flex items-center justify-center">
                                    <Clock className="w-5 h-5 text-amber-400" />
                                </div>
                                <div>
                                    <p className="text-slate-400 text-sm">Onay Bekleyen</p>
                                    <p className="text-2xl font-bold text-amber-400">{totalPendingDays} gün</p>
                                </div>
                            </div>
                        </div>
                        <div className="bg-[#0d1e36] border border-white/10 rounded-xl p-5">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-emerald-500/20 rounded-lg flex items-center justify-center">
                                    <CheckCircle className="w-5 h-5 text-emerald-400" />
                                </div>
                                <div>
                                    <p className="text-slate-400 text-sm">Onaylanan İzinler</p>
                                    <p className="text-2xl font-bold text-emerald-400">{totalApprovedDays} gün</p>
                                </div>
                            </div>
                        </div>
                        <div className="bg-[#0d1e36] border border-white/10 rounded-xl p-5">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center">
                                        <CalendarDays className="w-5 h-5 text-blue-400" />
                                    </div>
                                    <div>
                                        <p className="text-slate-400 text-sm">Toplam Talep</p>
                                        <p className="text-2xl font-bold text-blue-400">{requests.length}</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setShowForm(!showForm)}
                                    className="p-2 bg-blue-500/20 text-blue-400 rounded-lg hover:bg-blue-500/30 transition-colors"
                                >
                                    <Plus className="w-5 h-5" />
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Yeni Talep Formu */}
                    {showForm && (
                        <div className="bg-[#0f2847] border border-blue-500/20 rounded-2xl p-6 shadow-xl">
                            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                                <Plus className="w-5 h-5 text-blue-400" />
                                Yeni İzin Talebi
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                <div>
                                    <label className="block text-slate-400 text-sm mb-2">Başlangıç</label>
                                    <input
                                        type="date"
                                        value={newRequest.startDate}
                                        onChange={e => setNewRequest({ ...newRequest, startDate: e.target.value })}
                                        className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-4 py-2.5 text-white outline-none focus:border-blue-500/50"
                                    />
                                </div>
                                <div>
                                    <label className="block text-slate-400 text-sm mb-2">Bitiş</label>
                                    <input
                                        type="date"
                                        value={newRequest.endDate}
                                        onChange={e => setNewRequest({ ...newRequest, endDate: e.target.value })}
                                        className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-4 py-2.5 text-white outline-none focus:border-blue-500/50"
                                    />
                                </div>
                                <div>
                                    <label className="block text-slate-400 text-sm mb-2">Tür</label>
                                    <select
                                        value={newRequest.type}
                                        onChange={e => setNewRequest({ ...newRequest, type: e.target.value })}
                                        className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-4 py-2.5 text-white outline-none focus:border-blue-500/50"
                                    >
                                        {LEAVE_TYPES.map(t => (
                                            <option key={t.value} value={t.value}>{t.label}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="flex items-end">
                                    <button
                                        onClick={handleSubmit}
                                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-500 to-indigo-500 text-white font-semibold rounded-lg hover:from-blue-600 hover:to-indigo-600"
                                    >
                                        <Send className="w-4 h-4" />
                                        Gönder
                                    </button>
                                </div>
                            </div>
                            <div className="mt-4">
                                <label className="block text-slate-400 text-sm mb-2">Gerekçe</label>
                                <textarea
                                    value={newRequest.reason}
                                    onChange={e => setNewRequest({ ...newRequest, reason: e.target.value })}
                                    placeholder="İzin talebinizin gerekçesini yazınız..."
                                    rows={2}
                                    className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-4 py-2.5 text-white outline-none focus:border-blue-500/50 placeholder-slate-600 resize-none"
                                />
                            </div>
                        </div>
                    )}

                    {/* Talepler Listesi */}
                    <div className="bg-[#0d1e36] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
                        <div className="px-6 py-4 border-b border-white/5 bg-gradient-to-r from-blue-500/10 to-indigo-500/5">
                            <h2 className="font-semibold text-white">İzin Taleplerim</h2>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="text-slate-400 bg-[#0a1628] text-xs">
                                        <th className="p-3 text-left font-medium">Tarih</th>
                                        <th className="p-3 text-center font-medium">Gün</th>
                                        <th className="p-3 text-left font-medium">Tür</th>
                                        <th className="p-3 text-left font-medium">Açıklama</th>
                                        <th className="p-3 text-center font-medium">Durum</th>
                                        <th className="p-3 w-12"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {requests.map(req => {
                                        const statusConf = STATUS_CONFIG[req.status]
                                        const StatusIcon = statusConf.icon
                                        return (
                                            <tr key={req.id} className="hover:bg-white/5">
                                                <td className="p-3 text-white">
                                                    {new Date(req.startDate).toLocaleDateString('tr-TR')} - {new Date(req.endDate).toLocaleDateString('tr-TR')}
                                                </td>
                                                <td className="p-3 text-center text-cyan-400 font-bold">{calculateDays(req.startDate, req.endDate)}</td>
                                                <td className="p-3 text-slate-400">{LEAVE_TYPES.find(t => t.value === req.type)?.label}</td>
                                                <td className="p-3 text-slate-400 text-sm">{req.reason}</td>
                                                <td className="p-3">
                                                    <div className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${statusConf.bg} ${statusConf.color}`}>
                                                        <StatusIcon className="w-3 h-3" />
                                                        {statusConf.label}
                                                    </div>
                                                </td>
                                                <td className="p-3">
                                                    {req.status === 'pending' && (
                                                        <button onClick={() => handleDelete(req.id)} className="p-2 text-slate-500 hover:text-red-400 rounded-lg">
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            ) : (
                /* Dönemlik Akademik İzin Tab */
                <>
                    <div className="flex justify-end">
                        <button
                            onClick={() => setShowSemesterForm(!showSemesterForm)}
                            className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-purple-500 to-indigo-500 text-white font-semibold rounded-xl hover:from-purple-600 hover:to-indigo-600 transition-all shadow-lg shadow-purple-500/20"
                        >
                            <Plus className="w-4 h-4" />
                            Dönemlik İzin Talebi
                        </button>
                    </div>

                    {/* Dönemlik İzin Formu */}
                    {showSemesterForm && (
                        <div className="bg-[#0f2847] border border-purple-500/20 rounded-2xl p-6 shadow-xl space-y-5">
                            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                                <GraduationCap className="w-5 h-5 text-purple-400" />
                                Dönemlik Akademik İzin Talebi
                            </h3>

                            {/* Dönem Seçimi */}
                            <div>
                                <label className="block text-slate-400 text-sm mb-2">Dönem</label>
                                <select
                                    value={newSemesterLeave.semester}
                                    onChange={e => setNewSemesterLeave({ ...newSemesterLeave, semester: e.target.value })}
                                    className="w-full md:w-1/3 bg-[#1a2b4a] border border-white/10 rounded-lg px-4 py-2.5 text-white outline-none focus:border-purple-500/50"
                                >
                                    <option>2025-2026 Bahar</option>
                                    <option>2025-2026 Güz</option>
                                    <option>2026-2027 Bahar</option>
                                </select>
                            </div>

                            {/* Ders Listesi - Dinamik Giriş */}
                            <div>
                                <label className="block text-slate-400 text-sm mb-3">Alınan Dersler (İzin süresince)</label>
                                <div className="space-y-3">
                                    {newSemesterLeave.courses.map((course, index) => (
                                        <div key={course.id} className="flex items-center gap-3">
                                            <span className="text-slate-500 text-sm w-6">{index + 1}.</span>
                                            <input
                                                type="text"
                                                value={course.code}
                                                onChange={e => updateCourseRow(course.id, 'code', e.target.value)}
                                                placeholder="Ders Kodu (örn: BLM101)"
                                                className="w-36 bg-[#1a2b4a] border border-white/10 rounded-lg px-3 py-2 text-white text-sm outline-none focus:border-purple-500/50 placeholder-slate-600"
                                            />
                                            <input
                                                type="text"
                                                value={course.name}
                                                onChange={e => updateCourseRow(course.id, 'name', e.target.value)}
                                                placeholder="Ders Adı"
                                                className="flex-1 bg-[#1a2b4a] border border-white/10 rounded-lg px-3 py-2 text-white text-sm outline-none focus:border-purple-500/50 placeholder-slate-600"
                                            />
                                            <input
                                                type="number"
                                                value={course.credits}
                                                onChange={e => updateCourseRow(course.id, 'credits', e.target.value)}
                                                placeholder="Kredi"
                                                className="w-20 bg-[#1a2b4a] border border-white/10 rounded-lg px-3 py-2 text-white text-sm text-center outline-none focus:border-purple-500/50 placeholder-slate-600"
                                            />
                                            <button
                                                onClick={() => removeCourseRow(course.id)}
                                                className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                                                disabled={newSemesterLeave.courses.length === 1}
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                                <button
                                    onClick={addCourseRow}
                                    className="mt-3 flex items-center gap-2 text-purple-400 hover:text-purple-300 font-medium text-sm transition-colors"
                                >
                                    <Plus className="w-4 h-4" />
                                    Ders Ekle
                                </button>
                            </div>

                            {/* Gerekçe */}
                            <div>
                                <label className="block text-slate-400 text-sm mb-2">İzin Gerekçesi</label>
                                <textarea
                                    value={newSemesterLeave.reason}
                                    onChange={e => setNewSemesterLeave({ ...newSemesterLeave, reason: e.target.value })}
                                    placeholder="Dönemlik izin talebinizin detaylı gerekçesini yazınız..."
                                    rows={3}
                                    className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-4 py-2.5 text-white outline-none focus:border-purple-500/50 placeholder-slate-600 resize-none"
                                />
                            </div>

                            {/* Form Yükleme */}
                            <div>
                                <label className="block text-slate-400 text-sm mb-2">İzin Talep Formu (PDF)</label>
                                <div className="flex items-center gap-4">
                                    <label className="flex-1 flex items-center justify-center gap-3 p-4 border-2 border-dashed border-white/20 rounded-xl cursor-pointer hover:border-purple-500/50 hover:bg-purple-500/5 transition-all">
                                        <Upload className="w-5 h-5 text-slate-400" />
                                        <span className="text-slate-400 text-sm">
                                            {newSemesterLeave.formFile ? newSemesterLeave.formFile.name : 'Dosya seçin veya sürükleyin'}
                                        </span>
                                        <input
                                            type="file"
                                            accept=".pdf,.doc,.docx"
                                            onChange={handleFileChange}
                                            className="hidden"
                                        />
                                    </label>
                                    {newSemesterLeave.formFile && (
                                        <button
                                            onClick={() => setNewSemesterLeave({ ...newSemesterLeave, formFile: null })}
                                            className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Gönder */}
                            <div className="flex justify-end gap-3 pt-2">
                                <button
                                    onClick={() => setShowSemesterForm(false)}
                                    className="px-4 py-2.5 border border-white/10 text-slate-400 rounded-lg hover:bg-white/5"
                                >
                                    İptal
                                </button>
                                <button
                                    onClick={handleSemesterSubmit}
                                    className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-purple-500 to-indigo-500 text-white font-semibold rounded-lg"
                                >
                                    <Send className="w-4 h-4" />
                                    Talebi Gönder
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Dönemlik Talep Listesi */}
                    <div className="bg-[#0d1e36] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
                        <div className="px-6 py-4 border-b border-white/5 bg-gradient-to-r from-purple-500/10 to-indigo-500/5">
                            <h2 className="font-semibold text-white flex items-center gap-2">
                                <GraduationCap className="w-5 h-5 text-purple-400" />
                                Dönemlik İzin Taleplerim
                            </h2>
                        </div>
                        <div className="divide-y divide-white/5">
                            {semesterLeaves.length === 0 ? (
                                <div className="p-8 text-center text-slate-500">
                                    Henüz dönemlik izin talebiniz bulunmuyor
                                </div>
                            ) : (
                                semesterLeaves.map(leave => {
                                    const statusConf = STATUS_CONFIG[leave.status]
                                    const StatusIcon = statusConf.icon
                                    return (
                                        <div key={leave.id} className="p-5 hover:bg-white/5 transition-colors">
                                            <div className="flex items-start justify-between gap-4">
                                                <div className="flex-1">
                                                    <div className="flex items-center gap-3 mb-2">
                                                        <span className="text-white font-semibold">{leave.semester}</span>
                                                        <div className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${statusConf.bg} ${statusConf.color}`}>
                                                            <StatusIcon className="w-3 h-3" />
                                                            {statusConf.label}
                                                        </div>
                                                    </div>
                                                    <p className="text-slate-400 text-sm mb-3">{leave.reason}</p>
                                                    <div className="flex flex-wrap gap-2">
                                                        {leave.courses.map(c => (
                                                            <span key={c.code} className="px-2.5 py-1 bg-purple-500/10 text-purple-400 rounded-lg text-xs flex items-center gap-1.5">
                                                                <BookOpen className="w-3 h-3" />
                                                                {c.code} - {c.name}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </div>
                                                {leave.formFile && (
                                                    <div className="flex items-center gap-2 text-slate-400 text-sm">
                                                        <FileText className="w-4 h-4" />
                                                        {leave.formFile}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )
                                })
                            )}
                        </div>
                    </div>
                </>
            )}
        </div>
    )
}
