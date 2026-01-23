'use client'

import { useEffect, useState } from 'react'
import { useAuthStore, getRoleLevel, canEditWorkload } from '@/lib/store'
import { workloadsAPI, usersAPI } from '@/lib/api'
import { Plus, Edit2, Trash2, BarChart3 } from 'lucide-react'
import toast from 'react-hot-toast'

export default function WorkloadPage() {
    const { user } = useAuthStore()
    const [workloads, setWorkloads] = useState<any[]>([])
    const [weightFactors, setWeightFactors] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [showModal, setShowModal] = useState(false)
    const [editingId, setEditingId] = useState<number | null>(null)
    const [form, setForm] = useState({ user_id: 0, task_name: '', task_type: '', weight_factor_id: 0, weekly_hours: 0, notes: '' })

    const userLevel = getRoleLevel(user?.role_name)
    const canEdit = userLevel === 3 || userLevel === 4

    useEffect(() => {
        loadData()
    }, [])

    const loadData = async () => {
        try {
            const [wRes, wfRes] = await Promise.all([
                workloadsAPI.list({ department_id: user?.department_id }),
                workloadsAPI.getWeightFactors()
            ])
            setWorkloads(wRes.data)
            setWeightFactors(wfRes.data)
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
            if (editingId) {
                await workloadsAPI.update(editingId, form)
                toast.success('İş yükü güncellendi')
            } else {
                await workloadsAPI.create(form)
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
        setForm({ user_id: w.user_id, task_name: w.task_name, task_type: w.task_type || '', weight_factor_id: w.weight_factor_id || 0, weekly_hours: w.weekly_hours, notes: w.notes || '' })
        setEditingId(w.id)
        setShowModal(true)
    }

    const totalHours = workloads.reduce((sum, w) => sum + parseFloat(w.weekly_hours), 0)
    const totalEffort = workloads.reduce((sum, w) => sum + parseFloat(w.calculated_effort || 0), 0)

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white">İş Yükü Yönetimi</h1>
                    <p className="text-slate-400">Personel iş yüklerini takip edin</p>
                </div>
                {canEdit && (
                    <button onClick={() => { setForm({ user_id: user?.id || 0, task_name: '', task_type: '', weight_factor_id: 0, weekly_hours: 0, notes: '' }); setEditingId(null); setShowModal(true) }}
                        className="btn-primary flex items-center gap-2">
                        <Plus className="w-4 h-4" /> Yeni İş Yükü
                    </button>
                )}
            </div>

            {/* Summary */}
            <div className="grid md:grid-cols-3 gap-4">
                <div className="glass-card p-5">
                    <p className="text-slate-400 text-sm mb-1">Toplam Kayıt</p>
                    <p className="text-2xl font-bold stat-number">{workloads.length}</p>
                </div>
                <div className="glass-card p-5">
                    <p className="text-slate-400 text-sm mb-1">Toplam Saat/Hafta</p>
                    <p className="text-2xl font-bold stat-number">{totalHours.toFixed(1)}</p>
                </div>
                <div className="glass-card p-5">
                    <p className="text-slate-400 text-sm mb-1">Toplam Efor</p>
                    <p className="text-2xl font-bold stat-number">{totalEffort.toFixed(1)}</p>
                </div>
            </div>

            {/* Table */}
            <div className="glass-card overflow-hidden">
                {loading ? (
                    <div className="p-8 text-center text-slate-400">Yükleniyor...</div>
                ) : workloads.length === 0 ? (
                    <div className="p-12 text-center flex flex-col items-center justify-center">
                        <div className="w-16 h-16 rounded-full bg-slate-800/50 flex items-center justify-center mb-4 ring-1 ring-slate-700">
                            <BarChart3 className="w-8 h-8 text-slate-500" />
                        </div>
                        <h3 className="text-lg font-semibold text-white mb-2">İş Yükü Girişi Yapılmadı</h3>
                        <p className="text-slate-400 max-w-sm mx-auto mb-6">Bu dönem için henüz iş yükü kaydı girilmemiş.</p>
                        {canEdit && (
                            <button onClick={() => { setForm({ user_id: user?.id || 0, task_name: '', task_type: '', weight_factor_id: 0, weekly_hours: 0, notes: '' }); setEditingId(null); setShowModal(true) }} className="btn-primary">
                                İş Yükü Girişi Yap
                            </button>
                        )}
                    </div>
                ) : (
                    <table className="data-table">
                        <thead>
                            <tr><th>Görev</th><th>Tür</th><th>Saat</th><th>Katsayı</th><th>Efor</th>{canEdit && <th>İşlem</th>}</tr>
                        </thead>
                        <tbody>
                            {workloads.map(w => (
                                <tr key={w.id}>
                                    <td className="font-medium text-white">{w.task_name}</td>
                                    <td>{w.task_type || '-'}</td>
                                    <td>{w.weekly_hours}</td>
                                    <td>{w.weight_factor_value || 1}</td>
                                    <td><span className="badge badge-info">{w.calculated_effort?.toFixed(1) || '-'}</span></td>
                                    {canEdit && (
                                        <td>
                                            <div className="flex gap-2">
                                                <button onClick={() => openEdit(w)} className="p-1.5 hover:bg-slate-600 rounded"><Edit2 className="w-4 h-4 text-slate-400" /></button>
                                                <button onClick={() => handleDelete(w.id)} className="p-1.5 hover:bg-red-500/20 rounded"><Trash2 className="w-4 h-4 text-red-400" /></button>
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="glass-card w-full max-w-md p-6">
                        <h2 className="text-xl font-bold text-white mb-4">{editingId ? 'İş Yükü Düzenle' : 'Yeni İş Yükü'}</h2>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-sm text-slate-300 mb-1">Görev Adı</label>
                                <input value={form.task_name} onChange={e => setForm({ ...form, task_name: e.target.value })} className="input-field" required />
                            </div>
                            <div>
                                <label className="block text-sm text-slate-300 mb-1">Görev Türü</label>
                                <input value={form.task_type} onChange={e => setForm({ ...form, task_type: e.target.value })} className="input-field" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm text-slate-300 mb-1">Haftalık Saat</label>
                                    <input type="number" step="0.5" value={form.weekly_hours} onChange={e => setForm({ ...form, weekly_hours: parseFloat(e.target.value) })} className="input-field" required />
                                </div>
                                <div>
                                    <label className="block text-sm text-slate-300 mb-1">Ağırlık Katsayısı</label>
                                    <select value={form.weight_factor_id} onChange={e => setForm({ ...form, weight_factor_id: parseInt(e.target.value) })} className="input-field">
                                        <option value={0}>Seçiniz</option>
                                        {weightFactors.map(wf => <option key={wf.id} value={wf.id}>{wf.task_type} ({wf.weight})</option>)}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm text-slate-300 mb-1">Notlar</label>
                                <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} className="input-field" rows={2} />
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary flex-1">İptal</button>
                                <button type="submit" className="btn-primary flex-1">Kaydet</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}
