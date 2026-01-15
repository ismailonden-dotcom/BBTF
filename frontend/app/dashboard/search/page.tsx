'use client'

import { useState } from 'react'
import { meetingsAPI } from '@/lib/api'
import { Search, Sparkles, Calendar, FileText, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { tr } from 'date-fns/locale'

export default function SearchPage() {
    const [query, setQuery] = useState('')
    const [results, setResults] = useState<any[]>([])
    const [summary, setSummary] = useState('')
    const [loading, setLoading] = useState(false)
    const [searched, setSearched] = useState(false)

    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!query.trim()) return
        setLoading(true)
        setSearched(true)
        try {
            const res = await meetingsAPI.semanticSearch({ query, top_k: 5 })
            setResults(res.data.results || [])
            setSummary(res.data.ai_summary || '')
        } catch (error) {
            toast.error('Arama başarısız')
            setResults([])
            setSummary('')
        } finally { setLoading(false) }
    }

    const exampleQueries = [
        'Staj komisyonunda alınan kararlar',
        'Erasmus değişim programı görüşmeleri',
        'Ders programı değişiklikleri',
        'Öğrenci kontenjanları hakkında'
    ]

    return (
        <div className="space-y-6 animate-fade-in">
            <div>
                <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-6 h-6 text-accent-400" />Kurumsal Hafıza
                </h1>
                <p className="text-slate-400">Toplantı tutanaklarında AI destekli semantik arama</p>
            </div>

            {/* Search Form */}
            <form onSubmit={handleSearch} className="glass-card p-6">
                <div className="flex gap-3">
                    <div className="relative flex-1">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Örn: Geçen sene staj komisyonunda alınan kararlar nelerdi?"
                            className="input-field pl-12 pr-4" />
                    </div>
                    <button type="submit" disabled={loading || !query.trim()} className="btn-primary px-6 disabled:opacity-50">
                        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Ara'}
                    </button>
                </div>

                {/* Example Queries */}
                <div className="mt-4 flex flex-wrap gap-2">
                    <span className="text-sm text-slate-500">Örnek sorular:</span>
                    {exampleQueries.map((eq, i) => (
                        <button key={i} type="button" onClick={() => setQuery(eq)}
                            className="text-xs px-3 py-1.5 bg-slate-700/50 hover:bg-slate-600/50 text-slate-300 rounded-full transition-colors">
                            {eq}
                        </button>
                    ))}
                </div>
            </form>

            {/* AI Summary */}
            {summary && (
                <div className="glass-card p-6 border-l-4 border-accent-500">
                    <div className="flex items-center gap-2 mb-3">
                        <Sparkles className="w-5 h-5 text-accent-400" />
                        <h3 className="font-semibold text-white">AI Özeti</h3>
                    </div>
                    <p className="text-slate-300">{summary}</p>
                </div>
            )}

            {/* Results */}
            {searched && (
                <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-white">
                        {loading ? 'Aranıyor...' : `${results.length} sonuç bulundu`}
                    </h3>

                    {results.length === 0 && !loading ? (
                        <div className="glass-card p-8 text-center text-slate-400">
                            <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
                            <p>Aramanızla eşleşen sonuç bulunamadı.</p>
                            <p className="text-sm mt-2">Farklı anahtar kelimeler deneyin veya daha genel bir sorgu yazın.</p>
                        </div>
                    ) : (
                        results.map((r, i) => (
                            <div key={i} className="glass-card p-5">
                                <div className="flex items-start justify-between gap-4 mb-3">
                                    <div>
                                        <h4 className="font-semibold text-white flex items-center gap-2">
                                            <Calendar className="w-4 h-4 text-primary-400" />
                                            {r.meeting_title}
                                        </h4>
                                        <p className="text-sm text-slate-500">
                                            {r.meeting_date && format(new Date(r.meeting_date), 'd MMMM yyyy', { locale: tr })}
                                        </p>
                                    </div>
                                    <div className="badge badge-success">{(r.similarity_score * 100).toFixed(0)}% eşleşme</div>
                                </div>
                                <p className="text-slate-300 text-sm leading-relaxed">{r.content_chunk}</p>
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* Empty State */}
            {!searched && (
                <div className="glass-card p-12 text-center">
                    <Sparkles className="w-16 h-16 mx-auto mb-4 text-accent-400 opacity-50" />
                    <h3 className="text-xl font-semibold text-white mb-2">AI Destekli Kurumsal Hafıza</h3>
                    <p className="text-slate-400 max-w-md mx-auto">
                        Doğal dil kullanarak geçmiş toplantı tutanaklarında ve kararlarda arama yapın.
                        AI, sorgunuzun anlamını anlayarak en ilgili sonuçları getirir.
                    </p>
                </div>
            )}
        </div>
    )
}
