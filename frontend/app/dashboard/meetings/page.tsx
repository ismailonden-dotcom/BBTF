'use client'

import { useEffect, useState } from 'react'
import { meetingsAPI, usersAPI } from '@/lib/api'
import { Plus, Upload, Calendar, FileText, ClipboardList, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { tr } from 'date-fns/locale'

interface MinuteItem {
    decision_text: string
    assigned_user_id: number | null
    due_date: string
}

interface User {
    id: number
    full_name: string
}

export default function MeetingsPage() {
    const [meetings, setMeetings] = useState<any[]>([])
    const [users, setUsers] = useState<User[]>([])
    const [loading, setLoading] = useState(true)
    const [showModal, setShowModal] = useState(false)
    const [showMinutesModal, setShowMinutesModal] = useState(false)
    const [selectedMeetingId, setSelectedMeetingId] = useState<number | null>(null)
    const [uploadingId, setUploadingId] = useState<number | null>(null)
    const [savingMinutes, setSavingMinutes] = useState(false)
    const [form, setForm] = useState<{ title: string, meeting_type: string, meeting_date: string, location: string, agenda: string, attendees: number[] }>({
        title: '', meeting_type: '', meeting_date: '', location: '', agenda: '', attendees: []
    })
    const [minuteItems, setMinuteItems] = useState<MinuteItem[]>([
        { decision_text: '', assigned_user_id: null, due_date: '' }
    ])

    useEffect(() => { loadData() }, [])

    const loadData = async () => {
        try {
            const [meetingsRes, usersRes] = await Promise.all([
                meetingsAPI.list(),
                usersAPI.list()
            ])
            setMeetings(meetingsRes.data)
            setUsers(usersRes.data?.users || usersRes.data || [])
        } catch (error) {
            console.error('Veri yükleme hatası:', error)
            setMeetings([])
        } finally { setLoading(false) }
    }

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault()
        try {
            await meetingsAPI.create({ ...form, meeting_date: new Date(form.meeting_date).toISOString() })
            toast.success('Toplantı oluşturuldu')
            setShowModal(false)
            loadData()
        } catch (error) { toast.error('Toplantı oluşturulamadı') }
    }

    const handleUpload = async (meetingId: number, file: File) => {
        setUploadingId(meetingId)
        try {
            const res = await meetingsAPI.uploadMinutes(meetingId, file)
            toast.success(`Tutanak yüklendi. ${res.data.chunk_count} parça işlendi, ${res.data.extracted_decisions?.length || 0} karar çıkarıldı.`)
            loadData()
        } catch (error) { toast.error('Yükleme başarısız') }
        finally { setUploadingId(null) }
    }

    const openMinutesModal = (meetingId: number) => {
        setSelectedMeetingId(meetingId)
        setMinuteItems([{ decision_text: '', assigned_user_id: null, due_date: '' }])
        setShowMinutesModal(true)
    }

    const addMinuteItem = () => {
        setMinuteItems([...minuteItems, { decision_text: '', assigned_user_id: null, due_date: '' }])
    }

    const removeMinuteItem = (index: number) => {
        if (minuteItems.length > 1) {
            setMinuteItems(minuteItems.filter((_, i) => i !== index))
        }
    }

    const updateMinuteItem = (index: number, field: keyof MinuteItem, value: any) => {
        const updated = [...minuteItems]
        updated[index] = { ...updated[index], [field]: value }
        setMinuteItems(updated)
    }

    const handleSaveMinutes = async () => {
        if (!selectedMeetingId) return

        const validItems = minuteItems.filter(item => item.decision_text.trim() !== '')
        if (validItems.length === 0) {
            toast.error('En az bir karar girmelisiniz')
            return
        }

        setSavingMinutes(true)
        try {
            const formattedItems = validItems.map(item => ({
                decision_text: item.decision_text,
                assigned_user_id: item.assigned_user_id || null,
                due_date: item.due_date || null
            }))
            await meetingsAPI.createMinutes(selectedMeetingId, formattedItems)
            toast.success('Tutanak kaydedildi ve görevler atandı')
            setShowMinutesModal(false)
            loadData()
        } catch (error) {
            toast.error('Tutanak kaydedilemedi')
        } finally {
            setSavingMinutes(false)
        }
    }

    const statusColors: Record<string, string> = { scheduled: 'badge-info', in_progress: 'badge-warning', completed: 'badge-success', cancelled: 'badge-danger' }
    const statusLabels: Record<string, string> = { scheduled: 'Planlandı', in_progress: 'Devam Ediyor', completed: 'Tamamlandı', cancelled: 'İptal' }

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div><h1 className="text-2xl font-bold text-white">Toplantılar</h1><p className="text-slate-400">Toplantıları yönetin ve tutanakları yükleyin</p></div>
                <button onClick={() => { setForm({ title: '', meeting_type: '', meeting_date: '', location: '', agenda: '', attendees: [] }); setShowModal(true) }} className="btn-primary flex items-center gap-2"><Plus className="w-4 h-4" /> Yeni Toplantı</button>
            </div>

            <div className="space-y-4">
                {loading ? (
                    <div className="glass-card p-8 text-center text-slate-400">Yükleniyor...</div>
                ) : meetings.length === 0 ? (
                    <div className="glass-card p-12 text-center flex flex-col items-center justify-center border-dashed border-2 border-slate-700/50">
                        <div className="w-16 h-16 rounded-full bg-slate-800/50 flex items-center justify-center mb-4 ring-1 ring-slate-700">
                            <Calendar className="w-8 h-8 text-slate-500" />
                        </div>
                        <h3 className="text-lg font-semibold text-white mb-2">Henüz Toplantı Yok</h3>
                        <p className="text-slate-400 max-w-sm mx-auto mb-6">Planlanmış bir toplantı bulunmuyor. Yeni bir toplantı oluşturarak başlayın.</p>
                        <button onClick={() => setShowModal(true)} className="btn-primary">
                            Hemen Oluştur
                        </button>
                    </div>
                ) : (
                    meetings.map(m => (
                        <div key={m.id} className="glass-card p-5">
                            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-2">
                                        <Calendar className="w-5 h-5 text-primary-400" />
                                        <h3 className="font-semibold text-white">{m.title}</h3>
                                        <span className={`badge ${statusColors[m.status]}`}>{statusLabels[m.status] || m.status}</span>
                                        {m.meeting_type && <span className="badge badge-purple">{m.meeting_type}</span>}
                                    </div>
                                    <div className="text-sm text-slate-400 space-y-1">
                                        <p><strong>Tarih:</strong> {format(new Date(m.meeting_date), 'd MMMM yyyy HH:mm', { locale: tr })}</p>
                                        {m.location && <p><strong>Yer:</strong> {m.location}</p>}
                                        {m.decision_count > 0 && <p className="text-green-400"><FileText className="w-4 h-4 inline mr-1" />{m.decision_count} karar alındı</p>}
                                    </div>
                                </div>
                                <div className="flex gap-2 flex-wrap">
                                    <button onClick={() => openMinutesModal(m.id)} className="btn-primary text-sm flex items-center gap-1">
                                        <ClipboardList className="w-4 h-4" /> Tutanak Oluştur
                                    </button>
                                    <label className="btn-secondary text-sm cursor-pointer flex items-center gap-1">
                                        <Upload className="w-4 h-4" />
                                        {uploadingId === m.id ? 'Yükleniyor...' : 'Tutanak Yükle'}
                                        <input type="file" accept=".pdf,.docx,.doc" className="hidden" onChange={e => e.target.files?.[0] && handleUpload(m.id, e.target.files[0])} disabled={uploadingId === m.id} />
                                    </label>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Yeni Toplantı Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="glass-card w-full max-w-lg p-6">
                        <h2 className="text-xl font-bold text-white mb-4">Yeni Toplantı</h2>
                        <form onSubmit={handleCreate} className="space-y-4">
                            <div><label className="block text-sm text-slate-300 mb-1">Başlık</label><input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="input-field" required /></div>
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="block text-sm text-slate-300 mb-1">Tür</label><input value={form.meeting_type} onChange={e => setForm({ ...form, meeting_type: e.target.value })} className="input-field" placeholder="Yönetim Kurulu, Komisyon..." /></div>
                                <div><label className="block text-sm text-slate-300 mb-1">Tarih</label><input type="datetime-local" value={form.meeting_date} onChange={e => setForm({ ...form, meeting_date: e.target.value })} className="input-field" required /></div>
                            </div>
                            <div><label className="block text-sm text-slate-300 mb-1">Yer</label><input value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} className="input-field" /></div>
                            <div><label className="block text-sm text-slate-300 mb-1">Gündem</label><textarea value={form.agenda} onChange={e => setForm({ ...form, agenda: e.target.value })} className="input-field" rows={3} /></div>
                            <div>
                                <label className="block text-sm text-slate-300 mb-1">Katılımcılar</label>
                                <select
                                    multiple
                                    className="input-field h-32"
                                    value={form.attendees?.map(String) || []}
                                    onChange={e => {
                                        const values = Array.from(e.target.selectedOptions, option => parseInt(option.value))
                                        setForm({ ...form, attendees: values })
                                    }}
                                >
                                    {users.map(u => (
                                        <option key={u.id} value={u.id}>{u.full_name}</option>
                                    ))}
                                </select>
                                <p className="text-xs text-slate-500 mt-1">Birden fazla seçim için Ctrl (Windows) veya Cmd (Mac) tuşunu basılı tutun</p>
                            </div>
                            <div className="flex gap-3 pt-2"><button type="button" onClick={() => setShowModal(false)} className="btn-secondary flex-1">İptal</button><button type="submit" className="btn-primary flex-1">Oluştur</button></div>
                        </form>
                    </div>
                </div>
            )}

            {/* Tutanak Oluştur Modal */}
            {showMinutesModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
                    <div className="glass-card w-full max-w-3xl p-6 my-8">
                        <h2 className="text-xl font-bold text-white mb-4">Tutanak Oluştur</h2>
                        <p className="text-slate-400 text-sm mb-6">Alınan kararları girin, sorumlu kişi ve bitiş tarihi belirleyin. Görevler otomatik olarak atanacaktır.</p>

                        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
                            {minuteItems.map((item, index) => (
                                <div key={index} className="bg-slate-800/50 rounded-lg p-4 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-sm font-medium text-primary-400">Karar {index + 1}</span>
                                        {minuteItems.length > 1 && (
                                            <button type="button" onClick={() => removeMinuteItem(index)} className="text-red-400 hover:text-red-300">
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                    <div>
                                        <label className="block text-sm text-slate-300 mb-1">Karar Metni</label>
                                        <textarea
                                            value={item.decision_text}
                                            onChange={e => updateMinuteItem(index, 'decision_text', e.target.value)}
                                            className="input-field"
                                            rows={2}
                                            placeholder="Alınan kararı yazın..."
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm text-slate-300 mb-1">Sorumlu Kişi</label>
                                            <select
                                                value={item.assigned_user_id || ''}
                                                onChange={e => updateMinuteItem(index, 'assigned_user_id', e.target.value ? parseInt(e.target.value) : null)}
                                                className="input-field"
                                            >
                                                <option value="">Seçiniz (opsiyonel)</option>
                                                {users.map(user => (
                                                    <option key={user.id} value={user.id}>{user.full_name}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-sm text-slate-300 mb-1">Bitiş Tarihi</label>
                                            <input
                                                type="date"
                                                value={item.due_date}
                                                onChange={e => updateMinuteItem(index, 'due_date', e.target.value)}
                                                className="input-field"
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <button type="button" onClick={addMinuteItem} className="mt-4 w-full py-2 border-2 border-dashed border-slate-600 rounded-lg text-slate-400 hover:border-primary-500 hover:text-primary-400 transition-colors">
                            + Yeni Karar Ekle
                        </button>

                        <div className="flex gap-3 pt-6 mt-4 border-t border-slate-700">
                            <button type="button" onClick={() => setShowMinutesModal(false)} className="btn-secondary flex-1">İptal</button>
                            <button type="button" onClick={handleSaveMinutes} disabled={savingMinutes} className="btn-primary flex-1">
                                {savingMinutes ? 'Kaydediliyor...' : 'Kaydet ve Görevleri Ata'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
