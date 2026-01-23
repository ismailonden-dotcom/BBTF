'use client'

import { useState, useEffect, useMemo } from 'react'
import { usersAPI } from '@/lib/api'
import { useAuthStore } from '@/lib/store'
import { Plus, Trash2, Save, BarChart3, Users, Calculator, FileSpreadsheet } from 'lucide-react'
import toast from 'react-hot-toast'

interface TaskRow {
    id: number
    taskName: string
    assignedPersonId: string
    monthlyFrequency: number
    singleTaskLoad: number
    difficulty: number // 1-5
}

export default function TaskDistributionPage() {
    const { user } = useAuthStore()
    const [users, setUsers] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [tasks, setTasks] = useState<TaskRow[]>([
        { id: 1, taskName: '', assignedPersonId: '', monthlyFrequency: 0, singleTaskLoad: 0, difficulty: 3 }
    ])

    useEffect(() => {
        loadUsers()
    }, [user])

    const loadUsers = async () => {
        setLoading(true)
        try {
            const params = (user?.role_id ?? 99) > 2 ? { department_id: user?.department_id, page_size: 100 } : { page_size: 100 }
            const res = await usersAPI.list(params)
            setUsers(res.data.users)
        } catch (error) {
            console.error(error)
        } finally {
            setLoading(false)
        }
    }

    // Hesaplamalar
    const calculations = useMemo(() => {
        const validTasks = tasks.filter(t => t.taskName && t.assignedPersonId)

        // Her görev için hesapla
        const taskCalcs = validTasks.map(t => {
            const monthlyLoad = t.monthlyFrequency * t.singleTaskLoad
            const weightedLoad = monthlyLoad * t.difficulty
            return { ...t, monthlyLoad, weightedLoad }
        })

        // Toplam ağırlıklı yük
        const totalWeightedLoad = taskCalcs.reduce((sum, t) => sum + t.weightedLoad, 0)

        // Oran ekle
        const tasksWithRatio = taskCalcs.map(t => ({
            ...t,
            ratio: totalWeightedLoad > 0 ? t.weightedLoad / totalWeightedLoad : 0
        }))

        // Kişi bazlı özet
        const personSummary: Record<string, { name: string, taskCount: number, totalLoad: number }> = {}
        tasksWithRatio.forEach(t => {
            if (!personSummary[t.assignedPersonId]) {
                const person = users.find(u => u.id.toString() === t.assignedPersonId)
                personSummary[t.assignedPersonId] = {
                    name: person?.full_name || 'Bilinmiyor',
                    taskCount: 0,
                    totalLoad: 0
                }
            }
            personSummary[t.assignedPersonId].taskCount++
            personSummary[t.assignedPersonId].totalLoad += t.weightedLoad
        })

        // Kişi oranları
        const personArray = Object.entries(personSummary).map(([id, data]) => ({
            id,
            ...data,
            ratio: totalWeightedLoad > 0 ? data.totalLoad / totalWeightedLoad : 0
        }))

        return { tasksWithRatio, totalWeightedLoad, personArray }
    }, [tasks, users])

    const addRow = () => {
        setTasks([...tasks, {
            id: Date.now(),
            taskName: '',
            assignedPersonId: '',
            monthlyFrequency: 1,
            singleTaskLoad: 1,
            difficulty: 3
        }])
    }

    const removeRow = (id: number) => {
        if (tasks.length > 1) {
            setTasks(tasks.filter(t => t.id !== id))
        }
    }

    const updateRow = (id: number, field: keyof TaskRow, value: any) => {
        setTasks(tasks.map(t =>
            t.id === id ? { ...t, [field]: value } : t
        ))
    }

    const handleSave = async () => {
        // TODO: Backend'e kaydet
        toast.success('Görev dağılımı kaydedildi')
    }

    return (
        <div className="space-y-8 animate-fade-in pb-20">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white flex items-center gap-3">
                        <FileSpreadsheet className="w-7 h-7 text-amber-400" />
                        Görev Dağılımı (Düzenli)
                    </h1>
                    <p className="text-slate-400 mt-1">Koordinatörlük ve düzenli görevlerin atanması</p>
                </div>
                <button
                    onClick={handleSave}
                    className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-semibold rounded-xl hover:from-emerald-600 hover:to-teal-600 transition-all shadow-lg shadow-emerald-500/20"
                >
                    <Save className="w-4 h-4" />
                    Kaydet
                </button>
            </div>

            {/* Üst Tablo: Koordinatörlük Atama */}
            <div className="bg-[#0d1e36] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
                <div className="px-6 py-4 border-b border-white/5 bg-gradient-to-r from-amber-500/10 to-orange-500/5">
                    <h2 className="font-semibold text-white flex items-center gap-2">
                        <Calculator className="w-5 h-5 text-amber-400" />
                        Koordinatörlük Atama Tablosu
                    </h2>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-slate-400 bg-[#0a1628] text-xs">
                                <th className="p-3 text-left font-medium w-12">ID</th>
                                <th className="p-3 text-left font-medium min-w-[250px]">Görev Adı</th>
                                <th className="p-3 text-left font-medium min-w-[180px]">Görevli Personel</th>
                                <th className="p-3 text-center font-medium w-24">Aylık Sıklık</th>
                                <th className="p-3 text-center font-medium w-28">Bir Defadaki İş Yükü</th>
                                <th className="p-3 text-center font-medium w-24">Aylık İş Yükü</th>
                                <th className="p-3 text-center font-medium w-28">Zorluk (1-5)</th>
                                <th className="p-3 text-center font-medium w-32">Ağırlıklı İş Yükü</th>
                                <th className="p-3 text-center font-medium w-28">Toplama Oranı</th>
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
                                                placeholder="Örn: Erasmus Koordinatörlüğü"
                                                className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-3 py-2 text-white text-sm outline-none focus:border-amber-500/50 transition-colors placeholder-slate-600"
                                            />
                                        </td>
                                        <td className="p-2">
                                            <select
                                                value={row.assignedPersonId}
                                                onChange={e => updateRow(row.id, 'assignedPersonId', e.target.value)}
                                                className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-3 py-2 text-white text-sm outline-none focus:border-amber-500/50 transition-colors"
                                            >
                                                <option value="">Seçiniz</option>
                                                {users.map(u => (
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
                                                className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-3 py-2 text-white text-sm text-center outline-none focus:border-amber-500/50"
                                            />
                                        </td>
                                        <td className="p-2">
                                            <input
                                                type="number"
                                                min="0"
                                                value={row.singleTaskLoad}
                                                onChange={e => updateRow(row.id, 'singleTaskLoad', parseFloat(e.target.value) || 0)}
                                                className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-3 py-2 text-white text-sm text-center outline-none focus:border-amber-500/50"
                                            />
                                        </td>
                                        <td className="p-3 text-center">
                                            <span className="text-cyan-400 font-medium">
                                                {(row.monthlyFrequency * row.singleTaskLoad).toFixed(2)}
                                            </span>
                                        </td>
                                        <td className="p-2">
                                            <select
                                                value={row.difficulty}
                                                onChange={e => updateRow(row.id, 'difficulty', parseInt(e.target.value))}
                                                className="w-full bg-[#1a2b4a] border border-white/10 rounded-lg px-3 py-2 text-white text-sm text-center outline-none focus:border-amber-500/50"
                                            >
                                                {[1, 2, 3, 4, 5].map(d => (
                                                    <option key={d} value={d}>{d}</option>
                                                ))}
                                            </select>
                                        </td>
                                        <td className="p-3 text-center">
                                            <span className="text-amber-400 font-bold">
                                                {calc?.weightedLoad?.toFixed(0) || 0}
                                            </span>
                                        </td>
                                        <td className="p-3 text-center">
                                            <span className="text-purple-400 font-medium">
                                                {calc?.ratio ? (calc.ratio * 100).toFixed(2) + '%' : '0%'}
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
                            <tr className="bg-amber-500/10 border-t border-amber-500/20">
                                <td colSpan={7} className="p-3 text-right text-amber-400 font-semibold">
                                    Toplu İş Yükü:
                                </td>
                                <td className="p-3 text-center">
                                    <span className="text-xl font-bold text-amber-400">
                                        {calculations.totalWeightedLoad.toFixed(0)}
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
                        className="flex items-center gap-2 text-amber-400 hover:text-amber-300 font-medium text-sm transition-colors"
                    >
                        <Plus className="w-4 h-4" />
                        Yeni Satır Ekle
                    </button>
                </div>
            </div>

            {/* Alt Tablo: Kişi Bazlı Özet */}
            <div className="bg-[#0f2847] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
                <div className="px-6 py-4 border-b border-white/5 bg-gradient-to-r from-purple-500/10 to-indigo-500/5">
                    <h2 className="font-semibold text-white flex items-center gap-2">
                        <Users className="w-5 h-5 text-purple-400" />
                        Personel İş Yükü Özeti
                    </h2>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-slate-400 bg-[#0a1628] text-xs">
                                <th className="p-3 text-left font-medium w-12">No</th>
                                <th className="p-3 text-left font-medium min-w-[200px]">Personel İş Yükü</th>
                                <th className="p-3 text-center font-medium w-32">Toplam İş Adedi</th>
                                <th className="p-3 text-center font-medium w-32">Toplam İş</th>
                                <th className="p-3 text-center font-medium w-40">Toplam İşlerin Atanma Oranı</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {calculations.personArray.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="p-8 text-center text-slate-500">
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
                                        <td className="p-3 text-center">
                                            <span className="text-cyan-400 font-medium">{person.taskCount}</span>
                                        </td>
                                        <td className="p-3 text-center">
                                            <span className="text-amber-400 font-bold">{person.totalLoad.toFixed(0)}</span>
                                        </td>
                                        <td className="p-3 text-center">
                                            <div className="flex items-center justify-center gap-2">
                                                <div className="w-20 h-2 bg-slate-700 rounded-full overflow-hidden">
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
        </div>
    )
}
