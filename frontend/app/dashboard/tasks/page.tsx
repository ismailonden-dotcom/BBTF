'use client'

import { useEffect, useState } from 'react'
import { tasksAPI, usersAPI } from '@/lib/api'
import { useAuthStore } from '@/lib/store'
import { Plus, ChevronRight, Clock, AlertTriangle, CheckCircle, Users } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { tr } from 'date-fns/locale'

const statusColors: Record<string, string> = {
    pending: 'badge-warning', in_progress: 'badge-info', completed: 'badge-success',
    cancelled: 'badge-danger', delegated: 'badge-purple'
}
const statusLabels: Record<string, string> = {
    pending: 'Bekliyor', in_progress: 'Devam Ediyor', completed: 'Tamamlandı',
    cancelled: 'İptal', delegated: 'Delege Edildi'
}

export default function TasksPage() {
    const { user } = useAuthStore()
    const [tasks, setTasks] = useState<any[]>([])
    const [delegatedTasks, setDelegatedTasks] = useState<any[]>([])
    const [users, setUsers] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [showModal, setShowModal] = useState(false)
    const [showDelegateModal, setShowDelegateModal] = useState<number | null>(null)
    const [activeTab, setActiveTab] = useState<'my' | 'delegated'>('my')
    const [form, setForm] = useState({ title: '', description: '', assigned_to: 0, priority: 'medium', due_date: '' })
    const [delegateForm, setDelegateForm] = useState({ delegate_to: 0, notes: '' })

    useEffect(() => { loadData() }, [])

    const loadData = async () => {
        try {
            const [tasksRes, delegatedRes, usersRes] = await Promise.all([
                tasksAPI.getMyTasks(), tasksAPI.getDelegated(), usersAPI.list()
            ])
            setTasks(tasksRes.data)
            setDelegatedTasks(delegatedRes.data)
            setUsers(usersRes.data.users || [])
        } catch (error) {
            console.error('Veri yükleme hatası:', error)
            setTasks([])
            setDelegatedTasks([])
        } finally {
            setLoading(false)
        }
    }

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault()
        try {
            await tasksAPI.create({ ...form, assigned_to: form.assigned_to || user?.id })
            toast.success('Görev oluşturuldu')
            setShowModal(false)
            loadData()
        } catch (error) {
            toast.error('Görev oluşturulamadı')
        }
    }

    const handleDelegate = async (taskId: number) => {
        try {
            await tasksAPI.delegate(taskId, delegateForm)
            toast.success('Görev delege edildi')
            setShowDelegateModal(null)
            loadData()
        } catch (error) {
            toast.error('Delegasyon başarısız')
        }
    }

    const handleStatusUpdate = async (taskId: number, status: string) => {
        try {
            await tasksAPI.update(taskId, { status })
            toast.success('Durum güncellendi')
            loadData()
        } catch (error) {
            toast.error('Güncelleme başarısız')
        }
    }

    const currentTasks = activeTab === 'my' ? tasks : delegatedTasks

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white">Görev Yönetimi</h1>
                    <p className="text-slate-400">Görevlerinizi takip edin ve yönetin</p>
                </div>
                <button onClick={() => { setForm({ title: '', description: '', assigned_to: 0, priority: 'medium', due_date: '' }); setShowModal(true) }}
                    className="btn-primary flex items-center gap-2">
                    <Plus className="w-4 h-4" /> Yeni Görev
                </button>
            </div>

            {/* Tabs */}
            <div className="flex gap-2">
                <button onClick={() => setActiveTab('my')}
                    className={`px-4 py-2 rounded-lg font-medium transition-colors ${activeTab === 'my' ? 'bg-primary-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>
                    Görevlerim ({tasks.length})
                </button>
                <button onClick={() => setActiveTab('delegated')}
                    className={`px-4 py-2 rounded-lg font-medium transition-colors ${activeTab === 'delegated' ? 'bg-primary-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>
                    <Users className="w-4 h-4 inline mr-1" />Delege Ettiklerim ({delegatedTasks.length})
                </button>
            </div>

            {/* Task List */}
            <div className="space-y-3">
                {loading ? (
                    <div className="glass-card p-8 text-center text-slate-400">Yükleniyor...</div>
                ) : currentTasks.length === 0 ? (
                    <div className="glass-card p-12 text-center flex flex-col items-center justify-center border-dashed border-2 border-slate-700/50">
                        <div className="w-16 h-16 rounded-full bg-slate-800/50 flex items-center justify-center mb-4 ring-1 ring-slate-700">
                            <CheckCircle className="w-8 h-8 text-slate-500" />
                        </div>
                        <h3 className="text-lg font-semibold text-white mb-2">Henüz Görev Yok</h3>
                        <p className="text-slate-400 max-w-sm mx-auto mb-6">Burada listelenecek bir görev bulunmuyor. Yeni bir görev oluşturabilirsiniz.</p>
                        <button onClick={() => { setForm({ title: '', description: '', assigned_to: 0, priority: 'medium', due_date: '' }); setShowModal(true) }} className="btn-primary">
                            Yeni Görev Ekle
                        </button>
                    </div>
                ) : (
                    currentTasks.map(task => (
                        <div key={task.id} className="glass-card p-4">
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <h3 className="font-semibold text-white">{task.title}</h3>
                                        <span className={`badge ${statusColors[task.status] || 'badge-info'}`}>{statusLabels[task.status] || task.status}</span>
                                        {task.parent_task_id && <span className="badge badge-purple">Alt Görev</span>}
                                    </div>
                                    {task.description && <p className="text-sm text-slate-400 mb-2 line-clamp-2">{task.description}</p>}
                                    <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                                        {task.due_date && (
                                            <span className="flex items-center gap-1">
                                                <Clock className="w-3 h-3" />
                                                {format(new Date(task.due_date), 'd MMM yyyy', { locale: tr })}
                                            </span>
                                        )}
                                        {task.assignee_name && <span>Atanan: {task.assignee_name}</span>}
                                        {task.subtasks?.length > 0 && <span className="text-primary-400">{task.subtasks.length} alt görev</span>}
                                    </div>
                                    {/* Subtasks */}
                                    {task.subtasks?.length > 0 && (
                                        <div className="mt-3 pl-4 border-l-2 border-slate-600 space-y-2">
                                            {task.subtasks.map((st: any) => (
                                                <div key={st.id} className="flex items-center gap-2 text-sm">
                                                    <ChevronRight className="w-4 h-4 text-slate-500" />
                                                    <span className="text-slate-300">{st.title}</span>
                                                    <span className={`badge text-xs ${statusColors[st.status]}`}>{statusLabels[st.status]}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <div className="flex flex-col gap-2">
                                    {task.status !== 'completed' && task.status !== 'cancelled' && (
                                        <>
                                            <button onClick={() => handleStatusUpdate(task.id, 'completed')} className="btn-secondary text-xs py-1">
                                                <CheckCircle className="w-3 h-3 mr-1 inline" />Tamamla
                                            </button>
                                            {activeTab === 'my' && (
                                                <button onClick={() => { setDelegateForm({ delegate_to: 0, notes: '' }); setShowDelegateModal(task.id) }}
                                                    className="btn-secondary text-xs py-1">
                                                    <Users className="w-3 h-3 mr-1 inline" />Delege Et
                                                </button>
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Create Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="glass-card w-full max-w-md p-6">
                        <h2 className="text-xl font-bold text-white mb-4">Yeni Görev</h2>
                        <form onSubmit={handleCreate} className="space-y-4">
                            <div><label className="block text-sm text-slate-300 mb-1">Başlık</label>
                                <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="input-field" required /></div>
                            <div><label className="block text-sm text-slate-300 mb-1">Açıklama</label>
                                <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="input-field" rows={3} /></div>
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="block text-sm text-slate-300 mb-1">Öncelik</label>
                                    <select value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })} className="input-field">
                                        <option value="low">Düşük</option><option value="medium">Orta</option>
                                        <option value="high">Yüksek</option><option value="urgent">Acil</option>
                                    </select></div>
                                <div><label className="block text-sm text-slate-300 mb-1">Teslim Tarihi</label>
                                    <input type="date" value={form.due_date} onChange={e => setForm({ ...form, due_date: e.target.value })} className="input-field" /></div>
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary flex-1">İptal</button>
                                <button type="submit" className="btn-primary flex-1">Oluştur</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Delegate Modal */}
            {showDelegateModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="glass-card w-full max-w-md p-6">
                        <h2 className="text-xl font-bold text-white mb-4">Görevi Delege Et</h2>
                        <div className="space-y-4">
                            <div><label className="block text-sm text-slate-300 mb-1">Kime</label>
                                <select value={delegateForm.delegate_to} onChange={e => setDelegateForm({ ...delegateForm, delegate_to: parseInt(e.target.value) })} className="input-field">
                                    <option value={0}>Seçiniz</option>
                                    {users.filter(u => u.id !== user?.id).map(u => <option key={u.id} value={u.id}>{u.full_name} ({u.title || 'Personel'})</option>)}
                                </select></div>
                            <div><label className="block text-sm text-slate-300 mb-1">Not</label>
                                <textarea value={delegateForm.notes} onChange={e => setDelegateForm({ ...delegateForm, notes: e.target.value })} className="input-field" rows={2} /></div>
                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => setShowDelegateModal(null)} className="btn-secondary flex-1">İptal</button>
                                <button onClick={() => handleDelegate(showDelegateModal)} disabled={!delegateForm.delegate_to} className="btn-primary flex-1 disabled:opacity-50">Delege Et</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
