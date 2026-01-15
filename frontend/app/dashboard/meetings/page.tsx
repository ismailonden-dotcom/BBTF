'use client'

import { useEffect, useState } from 'react'
import { meetingsAPI } from '@/lib/api'
import { Plus, Upload, Calendar, FileText, Users } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { tr } from 'date-fns/locale'

export default function MeetingsPage() {
    const [meetings, setMeetings] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [showModal, setShowModal] = useState(false)
    const [uploadingId, setUploadingId] = useState<number | null>(null)
    const [form, setForm] = useState({ title: '', meeting_type: '', meeting_date: '', location: '', agenda: '' })

    useEffect(() => { loadData() }, [])

    const loadData = async () => {
        try {
            const res = await meetingsAPI.list()
            setMeetings(res.data)
        } catch (error) {
            toast.error('Toplantılar yüklenemedi')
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

    const statusColors: Record<string, string> = { scheduled: 'badge-info', in_progress: 'badge-warning', completed: 'badge-success', cancelled: 'badge-danger' }
    const statusLabels: Record<string, string> = { scheduled: 'Planlandı', in_progress: 'Devam Ediyor', completed: 'Tamamlandı', cancelled: 'İptal' }

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div><h1 className="text-2xl font-bold text-white">Toplantılar</h1><p className="text-slate-400">Toplantıları yönetin ve tutanakları yükleyin</p></div>
                <button onClick={() => { setForm({ title: '', meeting_type: '', meeting_date: '', location: '', agenda: '' }); setShowModal(true) }} className="btn-primary flex items-center gap-2"><Plus className="w-4 h-4" /> Yeni Toplantı</button>
            </div>

            <div className="space-y-4">
                {loading ? (
                    <div className="glass-card p-8 text-center text-slate-400">Yükleniyor...</div>
                ) : meetings.length === 0 ? (
                    <div className="glass-card p-8 text-center text-slate-400">Henüz toplantı yok</div>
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
                                <div className="flex gap-2">
                                    <label className="btn-secondary text-sm cursor-pointer">
                                        <Upload className="w-4 h-4 mr-1 inline" />
                                        {uploadingId === m.id ? 'Yükleniyor...' : 'Tutanak Yükle'}
                                        <input type="file" accept=".pdf,.docx,.doc" className="hidden" onChange={e => e.target.files?.[0] && handleUpload(m.id, e.target.files[0])} disabled={uploadingId === m.id} />
                                    </label>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>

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
                            <div className="flex gap-3 pt-2"><button type="button" onClick={() => setShowModal(false)} className="btn-secondary flex-1">İptal</button><button type="submit" className="btn-primary flex-1">Oluştur</button></div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}
