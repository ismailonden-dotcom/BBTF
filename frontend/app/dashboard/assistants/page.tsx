'use client'

import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { usersAPI, assistantTasksAPI } from '@/lib/api'
import { useAuthStore, useTermStore } from '@/lib/store'
import { Plus, Trash2, Save, Users, Calculator, GraduationCap, BookOpen, FlaskConical, FileCheck, Check, Loader2, Calendar } from 'lucide-react'
import toast from 'react-hot-toast'

interface TaskRow {
    id: number
    taskName: string
    assignedPersonId: string
    monthlyFrequency: number
    singleTaskLoad: number
    difficulty: number
}

const ASSISTANT_TASK_TYPES = [
    { value: 'lab', label: 'Laboratuvar', icon: FlaskConical },
    { value: 'course', label: 'Ders Asistanlığı', icon: BookOpen },
    { value: 'research', label: 'Araştırma Projesi', icon: FileCheck },
    { value: 'admin', label: 'İdari Görev', icon: GraduationCap },
]

export default function AssistantsManagementPage() {
    const { user } = useAuthStore()
    const { activeTerm } = useTermStore()
    const [assistants, setAssistants] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [lastSaved, setLastSaved] = useState<Date | null>(null)
    const [tasks, setTasks] = useState<TaskRow[]>([
        { id: 1, taskName: '', assignedPersonId: '', monthlyFrequency: 1, singleTaskLoad: 1, difficulty: 3 }
    ])

    // Debounce için timer ref
    const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null)

    useEffect(() => {
        loadAssistants()
    }, [user])

    useEffect(() => {
        if (activeTerm) {
            loadTasks()
        }
    }, [user, activeTerm])

    const loadAssistants = async () => {
        // setLoading(true) // Sadece asistanları yüklerken loading göstermeye gerek yok
        try {
            const res = await usersAPI.list({ page_size: 100 })
            const filtered = res.data.users.filter((u: any) => {
                const title = (u.title || '').toLowerCase()
                return title.includes('araştırma') || title.includes('arş.') || title.includes('asistan')
            })
            setAssistants(filtered)
        } catch (error) {
            console.error(error)
        }
    }

    const loadTasks = async () => {
        if (!activeTerm) return
        setLoading(true)
        try {
            const departmentId = user?.department_id || 1
            const res = await assistantTasksAPI.list(departmentId, activeTerm.id)
            if (res.data && res.data.length > 0) {
                const loadedTasks = res.data.map((t: any) => ({
                    id: t.id,
                    taskName: t.task_name,
                    assignedPersonId: t.assigned_person_id?.toString() || '',
                    monthlyFrequency: t.monthly_frequency,
                    singleTaskLoad: t.single_task_load,
                    difficulty: t.difficulty
                }))
                setTasks(loadedTasks)
            } else {
                // Görev yoksa boş liste
                setTasks([{ id: Date.now(), taskName: '', assignedPersonId: '', monthlyFrequency: 1, singleTaskLoad: 1, difficulty: 3 }])
            }
        } catch (error) {
            console.error('Görevler yüklenemedi:', error)
        } finally {
            setLoading(false)
        }
    }

    // Otomatik kaydetme fonksiyonu
    const autoSave = useCallback(async (tasksToSave: TaskRow[]) => {
        const validTasks = tasksToSave.filter(t => t.taskName && t.assignedPersonId)
        if (validTasks.length === 0) return
        if (!activeTerm) return

        setSaving(true)
        try {
            const departmentId = user?.department_id || 1
            const taskData = validTasks.map(t => ({
                task_name: t.taskName,
                assigned_person_id: parseInt(t.assignedPersonId),
                monthly_frequency: t.monthlyFrequency,
                single_task_load: t.singleTaskLoad,
                difficulty: t.difficulty
            }))

            await assistantTasksAPI.bulkSave(taskData, departmentId, activeTerm.id)
            setLastSaved(new Date())
        } catch (error) {
            console.error('Otomatik kaydetme hatası:', error)
        } finally {
            setSaving(false)
        }
    }, [user, activeTerm])

    // Debounced otomatik kaydetme
    const debouncedSave = useCallback((tasksToSave: TaskRow[]) => {
        if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current)
        }
        saveTimeoutRef.current = setTimeout(() => {
            autoSave(tasksToSave)
        }, 1500) // 1.5 saniye bekle
    }, [autoSave])

    // Hesaplamalar
    const calculations = useMemo(() => {
        const validTasks = tasks.filter(t => t.taskName && t.assignedPersonId)

        const taskCalcs = validTasks.map(t => {
            const monthlyLoad = t.monthlyFrequency * t.singleTaskLoad
            const weightedLoad = monthlyLoad * t.difficulty
            return { ...t, monthlyLoad, weightedLoad }
        })

        const totalWeightedLoad = taskCalcs.reduce((sum, t) => sum + t.weightedLoad, 0)

        const tasksWithRatio = taskCalcs.map(t => ({
            ...t,
            ratio: totalWeightedLoad > 0 ? t.weightedLoad / totalWeightedLoad : 0
        }))

        const personSummary: Record<string, { name: string, title: string, taskCount: number, totalLoad: number }> = {}
        tasksWithRatio.forEach(t => {
            if (!personSummary[t.assignedPersonId]) {
                const person = assistants.find(u => u.id.toString() === t.assignedPersonId)
                personSummary[t.assignedPersonId] = {
                    name: person?.full_name || 'Bilinmiyor',
                    title: person?.title || 'Asistan',
                    taskCount: 0,
                    totalLoad: 0
                }
            }
            personSummary[t.assignedPersonId].taskCount++
            personSummary[t.assignedPersonId].totalLoad += t.weightedLoad
        })

        const personArray = Object.entries(personSummary).map(([id, data]) => ({
            id,
            ...data,
            ratio: totalWeightedLoad > 0 ? data.totalLoad / totalWeightedLoad : 0
        }))

        return { tasksWithRatio, totalWeightedLoad, personArray }
    }, [tasks, assistants])

    const addRow = () => {
        const newTasks = [...tasks, {
            id: Date.now(),
            taskName: '',
            assignedPersonId: '',
            monthlyFrequency: 1,
            singleTaskLoad: 1,
            difficulty: 3
        }]
        setTasks(newTasks)
    }

    const removeRow = (id: number) => {
        if (tasks.length > 1) {
            const newTasks = tasks.filter(t => t.id !== id)
            setTasks(newTasks)
            debouncedSave(newTasks)
        }
    }

    const updateRow = (id: number, field: keyof TaskRow, value: any) => {
        const newTasks = tasks.map(t =>
            t.id === id ? { ...t, [field]: value } : t
        )
        setTasks(newTasks)
        debouncedSave(newTasks)
    }

    const handleSave = async () => {
        if (!activeTerm) {
            toast.error('Aktif dönem seçili değil')
            return
        }
        setSaving(true)
        try {
            const departmentId = user?.department_id || 1
            const validTasks = tasks.filter(t => t.taskName && t.assignedPersonId)
            const taskData = validTasks.map(t => ({
                task_name: t.taskName,
                assigned_person_id: parseInt(t.assignedPersonId),
                monthly_frequency: t.monthlyFrequency,
                single_task_load: t.singleTaskLoad,
                difficulty: t.difficulty
            }))

            await assistantTasksAPI.bulkSave(taskData, departmentId, activeTerm.id)
            setLastSaved(new Date())
            toast.success('Asistan görev dağılımı kaydedildi')
        } catch (error) {
            toast.error('Kaydetme hatası')
            console.error(error)
        } finally {
            setSaving(false)
        }
    }

    if (!activeTerm) {
        return <div className="p-10 text-center text-slate-400">Aktif dönem yükleniyor veya seçilmedi...</div>
    }

    return (
        <div className="space-y-8 animate-fade-in pb-20">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white flex items-center gap-3">
                        <GraduationCap className="w-7 h-7 text-emerald-400" />
                        Asistan Yönetimi
                    </h1>
                    <div className="flex items-center gap-2 mt-1">
                        <p className="text-slate-400">Araştırma görevlileri görev atama ve iş yükü dağılımı</p>
                        <span className="text-xs bg-slate-800 text-slate-400 px-2 py-0.5 rounded border border-white/5 flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {activeTerm.name}
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    {/* Otomatik kaydetme göstergesi */}
                    {saving ? (
                        <span className="text-amber-400 text-sm flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Kaydediliyor...
                        </span>
                    ) : lastSaved ? (
                        <span className="text-emerald-400 text-sm flex items-center gap-2">
                            <Check className="w-4 h-4" />
                            Otomatik kaydedildi
                        </span>
                    ) : null}
                    <span className="text-slate-400 text-sm bg-slate-800/50 px-3 py-1.5 rounded-lg">
                        {assistants.length} Asistan
                    </span>
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-semibold rounded-xl hover:from-emerald-600 hover:to-teal-600 transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50"
                    >
                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        Kaydet
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="p-20 text-center text-slate-400">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" />
                    Veriler yükleniyor...
                </div>
            ) : (
                <>
                    {/* Üst Tablo: Asistan Görev Atama */}
                    <div className="bg-[#0d1e36] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
                        <div className="px-6 py-4 border-b border-white/5 bg-gradient-to-r from-emerald-500/10 to-teal-500/5">
                            <h2 className="font-semibold text-white flex items-center gap-2">
                                <Calculator className="w-5 h-5 text-emerald-400" />
                                Asistan Görev Atama Tablosu
                            </h2>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="text-slate-400 bg-[#0a1628] text-xs">
                                        <th className="p-3 text-left font-medium w-12">ID</th>
                                        <th className="p-3 text-left font-medium min-w-[250px]">Görev Adı</th>
                                        <th className="p-3 text-left font-medium min-w-[180px]">Asistan</th>
                                        <th className="p-3 text-center font-medium w-24">Aylık Sıklık</th>
                                        <th className="p-3 text-center font-medium w-28">Bir Defadaki Yük (saat)</th>
                                        <th className="p-3 text-center font-medium w-24">Aylık Yük (saat)</th>
                                        <th className="p-3 text-center font-medium w-28">Zorluk (1-5)</th>
                                        <th className="p-3 text-center font-medium w-32">Ağırlıklı Yük</th>
                                        <th className="p-3 text-center font-medium w-28">Oran</th>
                                        <th className="p-3 w-12"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {tasks.map((row, index) => {
                                        const calc = calculations.tasksWithRatio.find(t => t.id === row.id)
                                        return (
                                            <tr key={row.id} className="hover:bg-white/5 transition-colors">
                                                <td className="p-3 text-slate-500 font-mono">{index + 1}</td>
                                                <td className="p-2">
                                                    <input
                                                        value={row.taskName}
                                                        onChange={e => updateRow(row.id, 'taskName', e.target.value)}
                                                        placeholder="Örn: Veri Yapıları Lab Asistanlığı"
                                                        className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-3 py-2 text-white text-sm outline-none focus:border-emerald-500/50 transition-colors placeholder-slate-600"
                                                    />
                                                </td>
                                                <td className="p-2">
                                                    <select
                                                        value={row.assignedPersonId}
                                                        onChange={e => updateRow(row.id, 'assignedPersonId', e.target.value)}
                                                        className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-3 py-2 text-white text-sm outline-none focus:border-emerald-500/50 transition-colors"
                                                    >
                                                        <option value="">Seçiniz</option>
                                                        {assistants.map(u => (
                                                            <option key={u.id} value={u.id}>{u.full_name}</option>
                                                        ))}
                                                    </select>
                                                </td>
                                                <td className="p-2">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        value={row.monthlyFrequency}
                                                        onChange={e => updateRow(row.id, 'monthlyFrequency', parseFloat(e.target.value) || 0)}
                                                        className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-3 py-2 text-white text-sm text-center outline-none focus:border-emerald-500/50"
                                                    />
                                                </td>
                                                <td className="p-2">
                                                    <div className="flex items-center gap-1">
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            step="0.5"
                                                            value={row.singleTaskLoad}
                                                            onChange={e => updateRow(row.id, 'singleTaskLoad', parseFloat(e.target.value) || 0)}
                                                            className="w-16 bg-[#1a2b4a] border border-white/10 rounded-lg px-2 py-2 text-white text-sm text-center outline-none focus:border-emerald-500/50"
                                                        />
                                                        <span className="text-slate-500 text-xs">saat</span>
                                                    </div>
                                                </td>
                                                <td className="p-3 text-center">
                                                    <span className="text-cyan-400 font-medium">
                                                        {(row.monthlyFrequency * row.singleTaskLoad).toFixed(1)} <span className="text-slate-500 text-xs">saat</span>
                                                    </span>
                                                </td>
                                                <td className="p-2">
                                                    <select
                                                        value={row.difficulty}
                                                        onChange={e => updateRow(row.id, 'difficulty', parseInt(e.target.value))}
                                                        className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-3 py-2 text-white text-sm text-center outline-none focus:border-emerald-500/50"
                                                    >
                                                        {[1, 2, 3, 4, 5].map(d => (
                                                            <option key={d} value={d}>{d}</option>
                                                        ))}
                                                    </select>
                                                </td>
                                                <td className="p-3 text-center">
                                                    <span className="text-emerald-400 font-bold">
                                                        {calc?.weightedLoad?.toFixed(0) || 0}
                                                    </span>
                                                </td>
                                                <td className="p-3 text-center">
                                                    <span className="text-purple-400 font-medium">
                                                        {calc?.ratio ? (calc.ratio * 100).toFixed(1) + '%' : '0%'}
                                                    </span>
                                                </td>
                                                <td className="p-2">
                                                    <button
                                                        onClick={() => removeRow(row.id)}
                                                        className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                                                        disabled={tasks.length === 1}
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-emerald-500/10 border-t border-emerald-500/20">
                                        <td colSpan={7} className="p-3 text-right text-emerald-400 font-semibold">
                                            Toplam İş Yükü:
                                        </td>
                                        <td className="p-3 text-center">
                                            <span className="text-xl font-bold text-emerald-400">
                                                {calculations.totalWeightedLoad.toFixed(0)} <span className="text-sm font-normal">saat</span>
                                            </span>
                                        </td>
                                        <td colSpan={2}></td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        <div className="p-4 border-t border-white/5 bg-[#0a1628]">
                            <button
                                onClick={addRow}
                                className="flex items-center gap-2 text-emerald-400 hover:text-emerald-300 font-medium text-sm transition-colors"
                            >
                                <Plus className="w-4 h-4" />
                                Yeni Görev Ekle
                            </button>
                        </div>
                    </div>

                    {/* Alt Tablo: Asistan Bazlı Özet */}
                    <div className="bg-[#0f2847] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
                        <div className="px-6 py-4 border-b border-white/5 bg-gradient-to-r from-purple-500/10 to-indigo-500/5">
                            <h2 className="font-semibold text-white flex items-center gap-2">
                                <Users className="w-5 h-5 text-purple-400" />
                                Asistan İş Yükü Özeti
                            </h2>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="text-slate-400 bg-[#0a1628] text-xs">
                                        <th className="p-3 text-left font-medium w-12">No</th>
                                        <th className="p-3 text-left font-medium min-w-[200px]">Asistan</th>
                                        <th className="p-3 text-left font-medium w-40">Unvan</th>
                                        <th className="p-3 text-center font-medium w-32">Görev Adedi</th>
                                        <th className="p-3 text-center font-medium w-32">Toplam Yük (saat)</th>
                                        <th className="p-3 text-center font-medium w-48">Atanma Oranı</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {calculations.personArray.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="p-8 text-center text-slate-500">
                                                Görev atandığında özet burada görünecek
                                            </td>
                                        </tr>
                                    ) : (
                                        calculations.personArray.map((person, index) => (
                                            <tr key={person.id} className="hover:bg-white/5 transition-colors">
                                                <td className="p-3 text-slate-500 font-mono">{index + 1}</td>
                                                <td className="p-3">
                                                    <span className="text-white font-medium">{person.name}</span>
                                                </td>
                                                <td className="p-3">
                                                    <span className="text-slate-400 text-xs">{person.title}</span>
                                                </td>
                                                <td className="p-3 text-center">
                                                    <span className="text-cyan-400 font-medium">{person.taskCount}</span>
                                                </td>
                                                <td className="p-3 text-center">
                                                    <span className="text-emerald-400 font-bold">{person.totalLoad.toFixed(0)} <span className="text-sm font-normal text-slate-500">saat</span></span>
                                                </td>
                                                <td className="p-3">
                                                    <div className="flex items-center justify-center gap-2">
                                                        <div className="w-24 h-2.5 bg-slate-700 rounded-full overflow-hidden">
                                                            <div
                                                                className="h-full bg-gradient-to-r from-purple-500 to-indigo-500 rounded-full transition-all"
                                                                style={{ width: `${person.ratio * 100}%` }}
                                                            />
                                                        </div>
                                                        <span className="text-purple-400 font-medium w-12">
                                                            {(person.ratio * 100).toFixed(0)}%
                                                        </span>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    )
}
