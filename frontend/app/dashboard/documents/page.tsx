'use client'

import { useEffect, useState } from 'react'
import { documentsAPI, meetingsAPI } from '@/lib/api'
import { Plus, FileText, CheckCircle, Clock, Sparkles } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { tr } from 'date-fns/locale'

export default function DocumentsPage() {
    const [documents, setDocuments] = useState<any[]>([])
    const [decisions, setDecisions] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [generating, setGenerating] = useState(false)
    const [showModal, setShowModal] = useState(false)
    const [genForm, setGenForm] = useState({ decision_id: 0, template_type: 'ust_yazi', additional_context: '' })

    useEffect(() => { loadData() }, [])

    const loadData = async () => {
        try {
            const [docRes, meetingsRes] = await Promise.all([documentsAPI.list(), meetingsAPI.list()])
            setDocuments(docRes.data)
            // Get all decisions
            const allDecisions: any[] = []
            for (const m of meetingsRes.data.slice(0, 10)) {
                try {
                    const decRes = await meetingsAPI.getDecisions(m.id)
                    allDecisions.push(...decRes.data.map((d: any) => ({ ...d, meeting_title: m.title })))
                } catch { }
            }
            setDecisions(allDecisions)
        } catch (error) { toast.error('Veriler yüklenemedi') }
        finally { setLoading(false) }
    }

    const handleGenerate = async () => {
        if (!genForm.decision_id) { toast.error('Lütfen bir karar seçin'); return }
        setGenerating(true)
        try {
            await documentsAPI.generate(genForm)
            toast.success('Resmi yazı oluşturuldu')
            setShowModal(false)
            loadData()
        } catch (error) { toast.error('Oluşturma başarısız') }
        finally { setGenerating(false) }
    }

    const handleApprove = async (id: number) => {
        try {
            await documentsAPI.approve(id)
            toast.success('Belge onaylandı')
            loadData()
        } catch (error) { toast.error('Onaylama başarısız') }
    }

    const statusColors: Record<string, string> = { draft: 'badge-warning', pending_approval: 'badge-info', approved: 'badge-success', rejected: 'badge-danger', published: 'badge-purple' }
    const statusLabels: Record<string, string> = { draft: 'Taslak', pending_approval: 'Onay Bekliyor', approved: 'Onaylandı', rejected: 'Reddedildi', published: 'Yayınlandı' }

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div><h1 className="text-2xl font-bold text-white">Resmi Yazılar</h1><p className="text-slate-400">AI destekli EBYS formatında belge oluşturun</p></div>
                <button onClick={() => { setGenForm({ decision_id: 0, template_type: 'ust_yazi', additional_context: '' }); setShowModal(true) }} className="btn-primary flex items-center gap-2">
                    <Sparkles className="w-4 h-4" /> AI ile Oluştur
                </button>
            </div>

            <div className="space-y-4">
                {loading ? (
                    <div className="glass-card p-8 text-center text-slate-400">Yükleniyor...</div>
                ) : documents.length === 0 ? (
                    <div className="glass-card p-8 text-center text-slate-400">Henüz resmi yazı yok</div>
                ) : (
                    documents.map(d => (
                        <div key={d.id} className="glass-card p-5">
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-2">
                                        <FileText className="w-5 h-5 text-primary-400" />
                                        <h3 className="font-semibold text-white">{d.subject}</h3>
                                        <span className={`badge ${statusColors[d.status]}`}>{statusLabels[d.status] || d.status}</span>
                                    </div>
                                    <div className="text-sm text-slate-400 space-y-1">
                                        {d.document_number && <p><strong>Sayı:</strong> {d.document_number}</p>}
                                        {d.document_date && <p><strong>Tarih:</strong> {format(new Date(d.document_date), 'd MMMM yyyy', { locale: tr })}</p>}
                                        {d.template_type && <p><strong>Şablon:</strong> {d.template_type}</p>}
                                    </div>
                                    {d.content && <p className="text-slate-300 text-sm mt-3 line-clamp-3 whitespace-pre-line">{d.content.substring(0, 300)}...</p>}
                                </div>
                                {d.status === 'draft' && (
                                    <button onClick={() => handleApprove(d.id)} className="btn-primary text-sm"><CheckCircle className="w-4 h-4 mr-1 inline" />Onayla</button>
                                )}
                            </div>
                        </div>
                    ))
                )}
            </div>

            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="glass-card w-full max-w-lg p-6">
                        <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2"><Sparkles className="w-5 h-5 text-accent-400" />AI ile Resmi Yazı Oluştur</h2>
                        <div className="space-y-4">
                            <div><label className="block text-sm text-slate-300 mb-1">Karar Seçin</label>
                                <select value={genForm.decision_id} onChange={e => setGenForm({ ...genForm, decision_id: parseInt(e.target.value) })} className="input-field">
                                    <option value={0}>Bir karar seçin...</option>
                                    {decisions.map(d => <option key={d.id} value={d.id}>[{d.meeting_title}] {d.decision_text?.substring(0, 60)}...</option>)}
                                </select>
                            </div>
                            <div><label className="block text-sm text-slate-300 mb-1">Şablon Türü</label>
                                <select value={genForm.template_type} onChange={e => setGenForm({ ...genForm, template_type: e.target.value })} className="input-field">
                                    <option value="ust_yazi">Üst Yazı</option>
                                    <option value="karar">Yönetim Kurulu Kararı</option>
                                    <option value="duyuru">Duyuru</option>
                                </select>
                            </div>
                            <div><label className="block text-sm text-slate-300 mb-1">Ek Bilgi (Opsiyonel)</label>
                                <textarea value={genForm.additional_context} onChange={e => setGenForm({ ...genForm, additional_context: e.target.value })} className="input-field" rows={2} placeholder="AI'a yardımcı olacak ek bilgiler..." />
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary flex-1">İptal</button>
                                <button onClick={handleGenerate} disabled={generating || !genForm.decision_id} className="btn-primary flex-1 disabled:opacity-50">
                                    {generating ? 'Oluşturuluyor...' : 'Oluştur'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
