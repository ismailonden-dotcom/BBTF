'use client'

import { useState, useEffect } from 'react'
import { academicTermsAPI } from '@/lib/api'
import { useTermStore } from '@/lib/store'
import { Calendar, Plus, Check, Play, Clock, AlertTriangle, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'

export default function TermsManagementPage() {
    const { fetchTerms, terms, activeTerm } = useTermStore()
    const [loading, setLoading] = useState(false)
    const [activatingId, setActivatingId] = useState<number | null>(null)

    // Yeni dönem formu
    const [newYear, setNewYear] = useState('2025/2026')
    const [newType, setNewType] = useState('Fall')
    const [creating, setCreating] = useState(false)

    useEffect(() => {
        fetchTerms()
    }, [fetchTerms])

    const handleActivate = async (id: number) => {
        setActivatingId(id)
        try {
            await academicTermsAPI.activate(id)
            await fetchTerms() // Listeyi ve aktif dönemi güncelle
            toast.success('Dönem aktif hale getirildi')
        } catch (error) {
            toast.error('Dönem aktifleştirilemedi')
        } finally {
            setActivatingId(null)
        }
    }

    const handleCreate = async () => {
        setCreating(true)
        try {
            await academicTermsAPI.createNext({
                year: newYear,
                term_type: newType
            })
            await fetchTerms()
            toast.success('Yeni dönem oluşturuldu ve başlatıldı')
        } catch (error) {
            toast.error('Yeni dönem oluşturulamadı')
        } finally {
            setCreating(false)
        }
    }

    return (
        <div className="space-y-8 animate-fade-in pb-20">
            <div>
                <h1 className="text-2xl font-bold text-white flex items-center gap-3">
                    <Calendar className="w-7 h-7 text-emerald-400" />
                    Akademik Dönem Yönetimi
                </h1>
                <p className="text-slate-400 mt-1">Akademik takvimi ve aktif çalışma dönemlerini yönetin</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Sol: Dönem Listesi */}
                <div className="lg:col-span-2 space-y-4">
                    <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                        <Clock className="w-5 h-5 text-cyan-400" />
                        Dönem Geçmişi
                    </h2>

                    <div className="bg-[#0d1e36] border border-white/10 rounded-2xl overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left">
                                <thead className="text-xs text-slate-400 uppercase bg-[#0a1628]">
                                    <tr>
                                        <th className="px-6 py-4 font-medium">Dönem Adı</th>
                                        <th className="px-6 py-4 font-medium">Yıl</th>
                                        <th className="px-6 py-4 font-medium">Tip</th>
                                        <th className="px-6 py-4 font-medium">Durum</th>
                                        <th className="px-6 py-4 font-medium text-right">İşlem</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {terms.map((term) => (
                                        <tr key={term.id} className={`hover:bg-white/5 transition-colors ${term.is_active ? 'bg-emerald-500/5' : ''}`}>
                                            <td className="px-6 py-4 font-medium text-white">
                                                {term.name}
                                            </td>
                                            <td className="px-6 py-4 text-slate-400">
                                                {term.year}
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`px-2 py-1 rounded text-xs font-medium ${term.term_type === 'Fall' ? 'bg-orange-500/10 text-orange-400' :
                                                        term.term_type === 'Spring' ? 'bg-green-500/10 text-green-400' :
                                                            'bg-yellow-500/10 text-yellow-400'
                                                    }`}>
                                                    {term.term_type === 'Fall' ? 'Güz' : term.term_type === 'Spring' ? 'Bahar' : 'Yaz'}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                {term.is_active ? (
                                                    <span className="flex items-center gap-1.5 text-emerald-400 text-xs font-bold bg-emerald-500/10 px-2 py-1 rounded-full w-fit">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                                                        AKTİF
                                                    </span>
                                                ) : (
                                                    <span className="text-slate-500 text-xs">Pasif</span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                {!term.is_active && (
                                                    <button
                                                        onClick={() => handleActivate(term.id)}
                                                        disabled={activatingId === term.id}
                                                        className="text-cyan-400 hover:text-cyan-300 text-xs font-semibold px-3 py-1.5 border border-cyan-500/30 rounded-lg hover:bg-cyan-500/10 transition-all disabled:opacity-50"
                                                    >
                                                        {activatingId === term.id ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Aktif Yap'}
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                {/* Sağ: Yeni Dönem Ekle */}
                <div className="space-y-4">
                    <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                        <Plus className="w-5 h-5 text-purple-400" />
                        Yeni Dönem Başlat
                    </h2>

                    <div className="bg-[#0d1e36] border border-white/10 rounded-2xl p-6 relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>

                        <div className="space-y-4 relative z-10">
                            <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-xl text-blue-200 text-sm flex gap-3">
                                <AlertTriangle className="w-5 h-5 shrink-0 text-blue-400" />
                                <p>Yeni dönem başlatıldığında, aktif dönem otomatik olarak değişecek ve diğer tüm dönemler pasif hale gelecektir.</p>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1.5">Akademik Yıl</label>
                                <input
                                    value={newYear}
                                    onChange={(e) => setNewYear(e.target.value)}
                                    className="w-full bg-[#1a2b4a] border border-white/10 rounded-xl px-4 py-2.5 text-white outline-none focus:border-purple-500/50 transition-colors"
                                    placeholder="2025/2026"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1.5">Dönem</label>
                                <select
                                    value={newType}
                                    onChange={(e) => setNewType(e.target.value)}
                                    className="w-full bg-[#1a2b4a] border border-white/10 rounded-xl px-4 py-2.5 text-white outline-none focus:border-purple-500/50 transition-colors"
                                >
                                    <option value="Fall">Güz</option>
                                    <option value="Spring">Bahar</option>
                                    <option value="Summer">Yaz</option>
                                </select>
                            </div>

                            <button
                                onClick={handleCreate}
                                disabled={creating}
                                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-semibold rounded-xl hover:from-purple-600 hover:to-indigo-700 transition-all shadow-lg shadow-purple-500/20 disabled:opacity-50 mt-4"
                            >
                                {creating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" />}
                                Yeni Dönemi Başlat
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
