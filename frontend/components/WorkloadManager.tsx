'use client'

import { useEffect, useState } from 'react'
import { workloadsAPI } from '@/lib/api'
import { Plus, Edit2, Trash2, PieChart, Activity, Save } from 'lucide-react'
import toast from 'react-hot-toast'

interface Props {
    userId: number
    userName?: string
    canEdit: boolean
}

export default function WorkloadManager({ userId, userName, canEdit }: Props) {
    const [workloads, setWorkloads] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [showModal, setShowModal] = useState(false)
    const [editingId, setEditingId] = useState<number | null>(null)

    // Form state
    const [form, setForm] = useState({
        user_id: userId,
        task_name: '',
        task_type: '',
        frequency: 1,
        duration: 1.0,
        difficulty: 1,
        notes: ''
    })

    useEffect(() => {
        if (userId) loadData()
    }, [userId])

    const loadData = async () => {
        setLoading(true)
        try {
            const res = await workloadsAPI.list({ user_id: userId })
            setWorkloads(res.data)
        } catch (error) {
            console.error('Veri yükleme hatası:', error)
            setWorkloads([])
        } finally {
            setLoading(false)
        }
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        try {
            const data = { ...form, user_id: userId }
            if (editingId) {
                await workloadsAPI.update(editingId, data)
                toast.success('İş yükü güncellendi')
            } else {
                await workloadsAPI.create(data)
                toast.success('İş yükü eklendi')
            }
            setShowModal(false)
            setEditingId(null)
            loadData()
        } catch (error) {
            toast.error('İşlem başarısız')
        }
    }

    const handleDelete = async (id: number) => {
        if (!confirm('Bu iş yükünü silmek istediğinize emin misiniz?')) return
        try {
            await workloadsAPI.delete(id)
            toast.success('İş yükü silindi')
            loadData()
        } catch (error) {
            toast.error('Silme işlemi başarısız')
        }
    }

    const openEdit = (w: any) => {
        setForm({
            user_id: userId,
            task_name: w.task_name,
            task_type: w.task_type || '',
            frequency: w.frequency || 1,
            duration: w.duration || 0,
            difficulty: w.difficulty || 1,
            notes: w.notes || ''
        })
        setEditingId(w.id)
        setShowModal(true)
    }

    // Calculations
    const totalEffort = workloads.reduce((sum, w) => sum + (parseFloat(w.calculated_effort) || 0), 0)
    const totalWeeklyHours = workloads.reduce((sum, w) => sum + (parseFloat(w.weekly_hours) || 0), 0)

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <Activity className="w-5 h-5 text-cyan-400" />
                        {userName ? `${userName} - İş Yükü Yönetimi` : 'İş Yükü Yönetimi'}
                    </h2>
                    <p className="text-slate-400 text-sm">Akademik ve idari görev yükü detayları</p>
                </div>
                {canEdit && (
                    <button onClick={() => {
                        setForm({ user_id: userId, task_name: '', task_type: '', frequency: 1, duration: 1.0, difficulty: 1, notes: '' });
                        setEditingId(null);
                        setShowModal(true)
                    }}
                        className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-teal-500 text-white font-semibold rounded-xl hover:from-cyan-600 hover:to-teal-600 shadow-lg shadow-cyan-500/20 flex items-center gap-2 transition-all">
                        <Plus className="w-4 h-4" /> Yeni Görev Ekle
                    </button>
                )}
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-[#0d1e36] border border-white/10 rounded-2xl p-4">
                    <p className="text-slate-400 text-sm mb-1">Haftalık İş Yükü</p>
                    <div className="text-2xl font-bold text-emerald-400">{totalWeeklyHours.toFixed(1)} <span className="text-sm font-normal text-slate-500">Saat</span></div>
                </div>
                <div className="bg-[#0d1e36] border border-white/10 rounded-2xl p-4">
                    <p className="text-slate-400 text-sm mb-1">Dönemlik Toplam Efor</p>
                    <div className="text-2xl font-bold text-blue-400">{totalEffort.toFixed(1)} <span className="text-sm font-normal text-slate-500">Puan</span></div>
                </div>
                <div className="bg-[#0d1e36] border border-white/10 rounded-2xl p-4">
                    <p className="text-slate-400 text-sm mb-1">Görev Sayısı</p>
                    <div className="text-2xl font-bold text-purple-400">{workloads.length} <span className="text-sm font-normal text-slate-500">Adet</span></div>
                </div>
            </div>

            {/* Detailed Table */}
            <div className="bg-[#0d1e36] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
                {loading ? (
                    <div className="p-8 text-center text-slate-400 animate-pulse">Veriler yükleniyor...</div>
                ) : workloads.length === 0 ? (
                    <div className="p-12 text-center flex flex-col items-center justify-center">
                        <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4 ring-1 ring-white/10">
                            <Activity className="w-8 h-8 text-slate-500" />
                        </div>
                        <h3 className="text-lg font-semibold text-white mb-2">Henüz Görev Girilmemiş</h3>
                        {canEdit && <p className="text-slate-400 text-sm">Yeni bir görev ekleyerek başlayın.</p>}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-white/5 border-b border-white/5">
                                <tr className="text-slate-400 text-sm">
                                    <th className="py-3 px-4 font-semibold">Görev</th>
                                    <th className="py-3 px-4 font-semibold">Tür</th>
                                    <th className="py-3 px-4 font-semibold">Sıklık</th>
                                    <th className="py-3 px-4 font-semibold">Süre (Saat)</th>
                                    <th className="py-3 px-4 font-semibold">Zorluk</th>
                                    <th className="py-3 px-4 font-semibold">Toplam Efor</th>
                                    {canEdit && <th className="py-3 px-4 font-semibold text-right">İşlem</th>}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {workloads.map(w => {
                                    const effort = parseFloat(w.calculated_effort) || 0
                                    return (
                                        <tr key={w.id} className="hover:bg-white/5 transition-colors group">
                                            <td className="py-3 px-4 font-medium text-white">{w.task_name}</td>
                                            <td className="py-3 px-4 text-slate-300 text-sm">{w.task_type || '-'}</td>
                                            <td className="py-3 px-4 text-slate-300 text-sm">{w.frequency}</td>
                                            <td className="py-3 px-4 text-slate-300 text-sm">{w.duration}</td>
                                            <td className="py-3 px-4">
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${w.difficulty >= 4 ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
                                                    w.difficulty >= 2 ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                                                        'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                                    }`}>
                                                    Lvl {w.difficulty}
                                                </span>
                                            </td>
                                            <td className="py-3 px-4 font-bold text-blue-400">{effort.toFixed(1)}</td>
                                            {canEdit && (
                                                <td className="py-3 px-4 text-right">
                                                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <button onClick={() => openEdit(w)} className="p-1.5 hover:bg-white/10 rounded text-cyan-400 transition-colors">
                                                            <Edit2 className="w-4 h-4" />
                                                        </button>
                                                        <button onClick={() => handleDelete(w.id)} className="p-1.5 hover:bg-white/10 rounded text-red-400 transition-colors">
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-[#0d1e36] border border-white/10 w-full max-w-lg p-6 rounded-2xl shadow-2xl animate-in fade-in zoom-in duration-200">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-xl font-bold text-white">{editingId ? 'Görevi Düzenle' : 'Yeni Görev Ekle'}</h2>
                            <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">✕</button>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-5">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="col-span-2">
                                    <label className="block text-sm font-medium text-slate-400 mb-1.5">Görev Adı</label>
                                    <input value={form.task_name} onChange={e => setForm({ ...form, task_name: e.target.value })}
                                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 focus:border-cyan-500/50 focus:ring-2 focus:ring-cyan-500/20 outline-none"
                                        placeholder="Örn: Tez Danışmanlığı" required />
                                </div>
                                <div className="col-span-2">
                                    <label className="block text-sm font-medium text-slate-400 mb-1.5">Görev Türü</label>
                                    <input value={form.task_type} onChange={e => setForm({ ...form, task_type: e.target.value })}
                                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 focus:border-cyan-500/50 focus:ring-2 focus:ring-cyan-500/20 outline-none"
                                        placeholder="Örn: Akademik, İdari..." />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-1.5">Haftalık Sıklık</label>
                                    <input type="number" min="1" value={form.frequency} onChange={e => setForm({ ...form, frequency: parseInt(e.target.value) })}
                                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 focus:border-cyan-500/50 focus:ring-2 focus:ring-cyan-500/20 outline-none" required />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-1.5">Görev Süresi (Saat)</label>
                                    <input type="number" step="0.1" min="0" value={form.duration} onChange={e => setForm({ ...form, duration: parseFloat(e.target.value) })}
                                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 focus:border-cyan-500/50 focus:ring-2 focus:ring-cyan-500/20 outline-none" required />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-1.5">Zorluk Derecesi (1-5)</label>
                                    <div className="flex gap-2">
                                        {[1, 2, 3, 4, 5].map(lvl => (
                                            <button
                                                key={lvl}
                                                type="button"
                                                onClick={() => setForm({ ...form, difficulty: lvl })}
                                                className={`flex-1 py-2 rounded-lg font-bold transition-all ${form.difficulty === lvl
                                                    ? 'bg-cyan-500 text-white shadow-lg shadow-cyan-500/30'
                                                    : 'bg-white/5 text-slate-400 hover:bg-white/10 border border-white/5'
                                                    }`}
                                            >
                                                {lvl}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="col-span-2 bg-blue-500/10 p-4 rounded-xl border border-blue-500/20 flex justify-between items-center">
                                    <span className="text-blue-200 text-sm">Tahmini Efor:</span>
                                    <span className="text-2xl font-bold text-blue-400">
                                        {(form.frequency * form.duration * form.difficulty).toFixed(2)}
                                    </span>
                                </div>

                                <div className="col-span-2">
                                    <label className="block text-sm font-medium text-slate-400 mb-1.5">Notlar</label>
                                    <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}
                                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 focus:border-cyan-500/50 focus:ring-2 focus:ring-cyan-500/20 outline-none"
                                        rows={2} placeholder="Varsa ek notlar..." />
                                </div>
                            </div>

                            <div className="flex gap-3 pt-4 border-t border-white/10">
                                <button type="button" onClick={() => setShowModal(false)} className="flex-1 px-4 py-3 border border-white/10 text-slate-400 rounded-xl hover:bg-white/5 transition-colors">İptal</button>
                                <button type="submit" className="flex-1 px-4 py-3 bg-gradient-to-r from-cyan-500 to-teal-500 text-white font-semibold rounded-xl hover:from-cyan-600 hover:to-teal-600 shadow-lg shadow-cyan-500/20 transition-all flex items-center justify-center gap-2">
                                    <Save className="w-4 h-4" /> Kaydet
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}
