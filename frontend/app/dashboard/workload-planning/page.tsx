'use client'

import { useState, useEffect } from 'react'
import { usersAPI, workloadsAPI } from '@/lib/api'
import { useAuthStore } from '@/lib/store'
import { Plus, Trash2, Save, BarChart3, Calculator, Briefcase, FileText, GraduationCap } from 'lucide-react'
import toast from 'react-hot-toast'

const TASK_TYPES = [
    { value: 'course', label: 'Ders Yükü', icon: GraduationCap, color: 'text-orange-400' },
    { value: 'administrative', label: 'İdari Görev', icon: Briefcase, color: 'text-purple-400' },
    { value: 'research', label: 'Araştırma', icon: FileText, color: 'text-blue-400' },
    { value: 'student_club', label: 'Öğrenci Kulübü', icon: Users, color: 'text-green-400' },
]

import { Users } from 'lucide-react' // Import Users icon

export default function WorkloadPlanningPage() {
    const { user } = useAuthStore()
    const [users, setUsers] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [assignments, setAssignments] = useState<any[]>([
        { id: Date.now(), userId: '', type: 'administrative', title: '', hours: '', description: '' }
    ])

    useEffect(() => {
        if (user?.department_id || (user?.role_id ?? 99) <= 2) {
            loadUsers()
        }
    }, [user])

    const loadUsers = async () => {
        setLoading(true)
        try {
            // Eğer yönetici ise tüm fakülteyi, bölüm yöneticisi ise bölümünü getir
            const params = (user?.role_id ?? 99) > 2 ? { department_id: user?.department_id, page_size: 100 } : { page_size: 100 }
            const res = await usersAPI.list(params)
            setUsers(res.data.users)
        } catch (error) {
            console.error(error)
            toast.error('Personel listesi alınamadı')
        } finally {
            setLoading(false)
        }
    }

    const addRow = () => {
        setAssignments([...assignments, {
            id: Date.now(),
            userId: '',
            type: 'administrative',
            title: '',
            hours: '',
            description: ''
        }])
    }

    const removeRow = (id: number) => {
        if (assignments.length > 1) {
            setAssignments(assignments.filter(a => a.id !== id))
        }
    }

    const updateRow = (id: number, field: string, value: any) => {
        setAssignments(assignments.map(a =>
            a.id === id ? { ...a, [field]: value } : a
        ))
    }

    const handleSave = async () => {
        // Validation
        const validAssignments = assignments.filter(a => a.userId && a.title && a.hours)
        if (validAssignments.length === 0) {
            toast.error('Lütfen en az bir geçerli atama giriniz (Personel, Başlık ve Saat zorunlu)')
            return
        }

        const promises = validAssignments.map(a => {
            return workloadsAPI.create({
                user_id: parseInt(a.userId),
                type: a.type,
                title: a.title,
                hours: parseFloat(a.hours),
                description: a.description || ''
            })
        })

        try {
            await Promise.all(promises)
            toast.success(`${validAssignments.length} görev başarıyla atandı`)
            // Reset form but keep one empty row
            setAssignments([{ id: Date.now(), userId: '', type: 'administrative', title: '', hours: '', description: '' }])
        } catch (error: any) {
            toast.error('Bazı görevler atanırken hata oluştu')
            console.error(error)
        }
    }

    // Calculate Summary
    const summary = assignments.reduce((acc: any, curr) => {
        if (!curr.userId || !curr.hours) return acc

        const uId = curr.userId
        const hours = parseFloat(curr.hours) || 0

        if (!acc[uId]) {
            acc[uId] = { total: 0, types: {} }
        }

        acc[uId].total += hours
        acc[uId].types[curr.type] = (acc[uId].types[curr.type] || 0) + hours
        return acc
    }, {})

    return (
        <div className="space-y-8 animate-fade-in pb-20">
            <div>
                <h1 className="text-2xl font-bold text-white">Öğretim Üyesi İş Yükü Planlama</h1>
                <p className="text-slate-400">Personel görevlendirmeleri ve iş yükü dağıtımı</p>
            </div>

            {/* Giriş Tablosu */}
            <div className="bg-[#0d1e36] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
                <div className="px-6 py-4 border-b border-white/5 flex justify-between items-center bg-white/5">
                    <h2 className="font-semibold text-white flex items-center gap-2">
                        <Calculator className="w-5 h-5 text-cyan-400" />
                        Görev Atama Paneli
                    </h2>
                    <button
                        onClick={handleSave}
                        className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-semibold rounded-xl hover:from-emerald-600 hover:to-teal-600 transition-all shadow-lg shadow-emerald-500/20"
                    >
                        <Save className="w-4 h-4" />
                        Tümünü Kaydet
                    </button>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="text-slate-400 text-sm bg-[#0a1628]">
                                <th className="p-4 font-medium w-[25%]">Personel</th>
                                <th className="p-4 font-medium w-[15%]">Görev Tipi</th>
                                <th className="p-4 font-medium w-[30%]">Görev Başlığı</th>
                                <th className="p-4 font-medium w-[10%]">Saat/Hafta</th>
                                <th className="p-4 font-medium w-[15%]">Açıklama (Opsiyonel)</th>
                                <th className="p-4 w-[5%]"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {assignments.map((row, index) => (
                                <tr key={row.id} className="group hover:bg-white/5 transition-colors">
                                    <td className="p-3">
                                        <select
                                            value={row.userId}
                                            onChange={e => updateRow(row.id, 'userId', e.target.value)}
                                            className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-3 py-2 text-white outline-none focus:border-cyan-500 transition-colors"
                                        >
                                            <option value="">Personel Seçiniz</option>
                                            {users.map(u => (
                                                <option key={u.id} value={u.id}>{u.full_name}</option>
                                            ))}
                                        </select>
                                    </td>
                                    <td className="p-3">
                                        <select
                                            value={row.type}
                                            onChange={e => updateRow(row.id, 'type', e.target.value)}
                                            className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-3 py-2 text-white outline-none focus:border-cyan-500 transition-colors"
                                        >
                                            {TASK_TYPES.map(t => (
                                                <option key={t.value} value={t.value}>{t.label}</option>
                                            ))}
                                        </select>
                                    </td>
                                    <td className="p-3">
                                        <input
                                            value={row.title}
                                            onChange={e => updateRow(row.id, 'title', e.target.value)}
                                            placeholder="Örn: Veri Yapıları Dersi"
                                            className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-3 py-2 text-white outline-none focus:border-cyan-500 transition-colors placeholder-slate-600"
                                        />
                                    </td>
                                    <td className="p-3">
                                        <input
                                            type="number"
                                            value={row.hours}
                                            onChange={e => updateRow(row.id, 'hours', e.target.value)}
                                            placeholder="0"
                                            className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-3 py-2 text-white outline-none focus:border-cyan-500 transition-colors text-center"
                                        />
                                    </td>
                                    <td className="p-3">
                                        <input
                                            value={row.description}
                                            onChange={e => updateRow(row.id, 'description', e.target.value)}
                                            placeholder="..."
                                            className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-3 py-2 text-white outline-none focus:border-cyan-500 transition-colors placeholder-slate-600"
                                        />
                                    </td>
                                    <td className="p-3 text-center">
                                        <button
                                            onClick={() => removeRow(row.id)}
                                            className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                                            disabled={assignments.length === 1}
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div className="p-4 border-t border-white/5 bg-[#0a1628]">
                    <button
                        onClick={addRow}
                        className="flex items-center gap-2 text-cyan-400 hover:text-cyan-300 font-medium text-sm transition-colors"
                    >
                        <Plus className="w-4 h-4" />
                        Yeni Satır Ekle
                    </button>
                </div>
            </div>

            {/* Dağılım Özeti */}
            {Object.keys(summary).length > 0 && (
                <div className="bg-[#0f2847] border border-white/10 rounded-2xl p-6 shadow-xl space-y-4">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <BarChart3 className="w-5 h-5 text-purple-400" />
                        Planlanan İş Yükü Dağılımı (Önizleme)
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {Object.entries(summary).map(([userId, data]: [string, any]) => {
                            const userObj = users.find(u => u.id.toString() === userId)
                            if (!userObj) return null
                            return (
                                <div key={userId} className="bg-[#0a1628] border border-white/10 rounded-xl p-4">
                                    <div className="flex justify-between items-start mb-3">
                                        <div>
                                            <h4 className="font-semibold text-white">{userObj.full_name}</h4>
                                            <p className="text-xs text-slate-400">{userObj.title}</p>
                                        </div>
                                        <span className="text-lg font-bold text-cyan-400">{data.total}h</span>
                                    </div>
                                    <div className="space-y-1">
                                        {Object.entries(data.types).map(([type, hours]: [string, any]) => {
                                            const typeInfo = TASK_TYPES.find(t => t.value === type)
                                            return (
                                                <div key={type} className="flex justify-between text-xs">
                                                    <span className={`flex items-center gap-1.5 ${typeInfo?.color || 'text-slate-400'}`}>
                                                        {typeInfo && <typeInfo.icon className="w-3 h-3" />}
                                                        {typeInfo?.label || type}
                                                    </span>
                                                    <span className="text-slate-300">{hours}h</span>
                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>
            )}
        </div>
    )
}
