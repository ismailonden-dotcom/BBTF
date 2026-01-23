'use client'

import { useEffect, useState } from 'react'
import { useAuthStore, getUserLevel } from '@/lib/store'
import { tasksAPI, meetingsAPI, announcementsAPI, workloadsAPI } from '@/lib/api'
import {
    FileText, Clock, CheckCircle, AlertTriangle,
    Users, Calendar, Briefcase, ArrowRight, Bell,
    TrendingUp, ClipboardList, Building2
} from 'lucide-react'
import Link from 'next/link'

export default function DashboardPage() {
    const { user } = useAuthStore()
    const [stats, setStats] = useState({ total: 0, pending: 0, completed: 0, overdue: 0 })
    const [announcements, setAnnouncements] = useState<any[]>([])
    const [loading, setLoading] = useState(true)

    const userLevel = getUserLevel(user)

    useEffect(() => {
        loadData()
    }, [user])

    const loadData = async () => {
        setLoading(true)
        try {
            // Load announcements
            const annRes = await announcementsAPI.list()
            setAnnouncements(annRes.data.slice(0, 3))

            // Load real task stats from API
            try {
                const tasksRes = await tasksAPI.list({ page_size: 100 })
                const allTasks = tasksRes.data.tasks || []

                const now = new Date()
                const pending = allTasks.filter((t: any) => t.status === 'pending' || t.status === 'in_progress').length
                const completed = allTasks.filter((t: any) => t.status === 'completed').length
                const overdue = allTasks.filter((t: any) => {
                    if (!t.due_date) return false
                    return new Date(t.due_date) < now && t.status !== 'completed'
                }).length

                setStats({
                    total: allTasks.length,
                    pending,
                    completed,
                    overdue
                })
            } catch (err) {
                // Fallback to zeros if API fails
                setStats({ total: 0, pending: 0, completed: 0, overdue: 0 })
            }
        } catch (error) {
            console.error(error)
        } finally {
            setLoading(false)
        }
    }

    const getGreeting = () => {
        const hour = new Date().getHours()
        if (hour >= 6 && hour < 12) return 'Günaydın'
        if (hour >= 12 && hour < 18) return 'Tünaydın'
        return 'İyi Akşamlar'
    }

    // İlk ismi al (unvanı atla)
    const getFirstName = () => {
        if (!user?.full_name) return 'Kullanıcı'
        const fullName = user.full_name
        // Unvanları atla: Arş. Gör., Prof. Dr., Doç. Dr., Dr., vb.
        const titlePatterns = /^(Arş\.\s*Gör\.|Prof\.\s*Dr\.|Doç\.\s*Dr\.|Dr\.|Öğr\.\s*Gör\.)\s*/i
        const nameWithoutTitle = fullName.replace(titlePatterns, '').trim()
        // İlk kelimeyi al (isim)
        return nameWithoutTitle.split(' ')[0] || 'Kullanıcı'
    }
    const firstName = getFirstName()

    return (
        <div className="space-y-8 animate-fade-in">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-white">
                        {getGreeting()}, {firstName}!
                    </h1>
                    <p className="text-slate-400 mt-1">
                        {user?.role_name} • {user?.department_name || 'Bilgisayar Bilimleri'}
                    </p>
                </div>
                <Link
                    href="/dashboard/workload"
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-orange-500 to-red-500 text-white font-semibold rounded-xl hover:from-orange-600 hover:to-red-600 shadow-lg shadow-orange-500/25 transition-all"
                >
                    <TrendingUp className="w-4 h-4" />
                    İş Yükü Raporu
                </Link>
            </div>

            {/* Announcements - Üstte */}
            {announcements.length > 0 && (
                <div className="bg-gradient-to-r from-amber-500/10 to-orange-500/5 border border-amber-500/20 rounded-2xl p-4">
                    <div className="flex items-center gap-3 mb-3">
                        <Bell className="w-5 h-5 text-amber-400" />
                        <h3 className="text-white font-semibold">Duyurular</h3>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        {announcements.map((ann: any) => (
                            <div
                                key={ann.id}
                                className={`flex-1 min-w-[250px] p-3 rounded-xl border ${ann.priority === 'urgent'
                                    ? 'bg-red-500/10 border-red-500/30'
                                    : ann.priority === 'important'
                                        ? 'bg-amber-500/10 border-amber-500/30'
                                        : 'bg-white/5 border-white/10'
                                    }`}
                            >
                                <h4 className="text-white font-medium text-sm">{ann.title}</h4>
                                <p className="text-slate-500 text-xs mt-1 line-clamp-2">{ann.content}</p>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Stats Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-gradient-to-br from-[#0f2847] to-[#0d1e36] border border-cyan-500/20 rounded-2xl p-5 hover:border-cyan-500/40 transition-all group">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 bg-cyan-500/20 rounded-xl flex items-center justify-center">
                            <FileText className="w-5 h-5 text-cyan-400" />
                        </div>
                        <span className="text-slate-400 text-sm">Toplam Görev</span>
                    </div>
                    <p className="text-4xl font-bold text-white">{loading ? '...' : stats.total}</p>
                </div>

                <div className="bg-gradient-to-br from-[#0f2847] to-[#0d1e36] border border-amber-500/20 rounded-2xl p-5 hover:border-amber-500/40 transition-all group">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 bg-amber-500/20 rounded-xl flex items-center justify-center">
                            <Clock className="w-5 h-5 text-amber-400" />
                        </div>
                        <span className="text-slate-400 text-sm">Bekleyen</span>
                    </div>
                    <p className="text-4xl font-bold text-white">{loading ? '...' : stats.pending}</p>
                </div>

                <div className="bg-gradient-to-br from-[#0f2847] to-[#0d1e36] border border-emerald-500/20 rounded-2xl p-5 hover:border-emerald-500/40 transition-all group">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 bg-emerald-500/20 rounded-xl flex items-center justify-center">
                            <CheckCircle className="w-5 h-5 text-emerald-400" />
                        </div>
                        <span className="text-slate-400 text-sm">Tamamlanan</span>
                    </div>
                    <p className="text-4xl font-bold text-white">{loading ? '...' : stats.completed}</p>
                </div>

                <div className="bg-gradient-to-br from-[#0f2847] to-[#0d1e36] border border-red-500/20 rounded-2xl p-5 hover:border-red-500/40 transition-all group">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 bg-red-500/20 rounded-xl flex items-center justify-center">
                            <AlertTriangle className="w-5 h-5 text-red-400" />
                        </div>
                        <span className="text-slate-400 text-sm">Geciken</span>
                    </div>
                    <p className="text-4xl font-bold text-white">{loading ? '...' : stats.overdue}</p>
                </div>
            </div>

            {/* Main Grid */}
            <div className="grid lg:grid-cols-3 gap-6">
                {/* Quick Actions */}
                <div className="lg:col-span-2 space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                        {/* Görevlerim Card */}
                        <Link href="/dashboard/tasks" className="bg-gradient-to-br from-[#0f2847] to-[#0d1e36] border border-white/10 rounded-2xl p-6 hover:border-cyan-500/30 transition-all group">
                            <div className="flex items-start gap-4">
                                <div className="w-12 h-12 bg-cyan-500/20 rounded-xl flex items-center justify-center">
                                    <ClipboardList className="w-6 h-6 text-cyan-400" />
                                </div>
                                <div>
                                    <h3 className="text-white font-semibold text-lg group-hover:text-cyan-400 transition-colors">Görevlerim</h3>
                                    <p className="text-slate-500 text-sm mt-1">Atanan görevleri görüntüle ve yönet</p>
                                </div>
                            </div>
                        </Link>

                        {/* Toplantılar Card */}
                        <Link href="/dashboard/meetings" className="bg-gradient-to-br from-[#0f2847] to-[#0d1e36] border border-white/10 rounded-2xl p-6 hover:border-teal-500/30 transition-all group">
                            <div className="flex items-start gap-4">
                                <div className="w-12 h-12 bg-teal-500/20 rounded-xl flex items-center justify-center">
                                    <Users className="w-6 h-6 text-teal-400" />
                                </div>
                                <div>
                                    <h3 className="text-white font-semibold text-lg group-hover:text-teal-400 transition-colors">Toplantılar</h3>
                                    <p className="text-slate-500 text-sm mt-1">Yaklaşan toplantıları görüntüle</p>
                                </div>
                            </div>
                        </Link>

                        {/* Takvim Card */}
                        <Link href="/dashboard/calendar" className="bg-gradient-to-br from-[#0f2847] to-[#0d1e36] border border-white/10 rounded-2xl p-6 hover:border-purple-500/30 transition-all group">
                            <div className="flex items-start gap-4">
                                <div className="w-12 h-12 bg-purple-500/20 rounded-xl flex items-center justify-center">
                                    <Calendar className="w-6 h-6 text-purple-400" />
                                </div>
                                <div>
                                    <h3 className="text-white font-semibold text-lg group-hover:text-purple-400 transition-colors">Takvim</h3>
                                    <p className="text-slate-500 text-sm mt-1">Akademik takvim ve etkinlikler</p>
                                </div>
                            </div>
                        </Link>

                        {/* Kurumsal Hafıza Card */}
                        <Link href="/dashboard/documents" className="bg-gradient-to-br from-[#0f2847] to-[#0d1e36] border border-white/10 rounded-2xl p-6 hover:border-emerald-500/30 transition-all group">
                            <div className="flex items-start gap-4">
                                <div className="w-12 h-12 bg-emerald-500/20 rounded-xl flex items-center justify-center">
                                    <Building2 className="w-6 h-6 text-emerald-400" />
                                </div>
                                <div>
                                    <h3 className="text-white font-semibold text-lg group-hover:text-emerald-400 transition-colors">Kurumsal Hafıza</h3>
                                    <p className="text-slate-500 text-sm mt-1">Belgeler ve kaynaklar</p>
                                </div>
                            </div>
                        </Link>
                    </div>
                </div>

                {/* Dekanlık Görünümü veya Ek Bilgi */}
                {userLevel <= 2 ? (
                    <div className="bg-gradient-to-br from-[#0f2847] to-[#0d1e36] border border-white/10 rounded-2xl p-6">
                        <h3 className="text-white font-bold text-lg mb-4">Dekanlık Görünümü</h3>
                        <p className="text-slate-400 text-sm leading-relaxed mb-4">
                            Fakülte genelindeki tüm bölümleri, personeli ve iş yükünü bu panelden takip edebilirsiniz.
                        </p>
                        <Link
                            href="/dashboard/faculty"
                            className="text-cyan-400 hover:text-cyan-300 text-sm flex items-center gap-1"
                        >
                            Fakülte Yönetimine Git <ArrowRight className="w-4 h-4" />
                        </Link>
                    </div>
                ) : (
                    <div className="bg-gradient-to-br from-[#0f2847] to-[#0d1e36] border border-white/10 rounded-2xl p-6">
                        <h3 className="text-white font-bold text-lg mb-4 flex items-center gap-2">
                            <Briefcase className="w-5 h-5 text-orange-400" />
                            Hızlı Erişim
                        </h3>
                        <div className="space-y-3">
                            <Link
                                href="/dashboard/workload"
                                className="block p-3 bg-white/5 rounded-xl hover:bg-white/10 transition-colors"
                            >
                                <span className="text-white text-sm">Kişisel İş Yükü</span>
                            </Link>
                            <Link
                                href="/dashboard/leave-tracking"
                                className="block p-3 bg-white/5 rounded-xl hover:bg-white/10 transition-colors"
                            >
                                <span className="text-white text-sm">Akademik İzin Takip</span>
                            </Link>
                        </div>
                    </div>
                )}
            </div>

            {/* Profil Link - Bottom */}
            <Link
                href="/dashboard/profile"
                className="inline-flex items-center gap-2 text-slate-500 hover:text-cyan-400 transition-colors text-sm"
            >
                <span>Profil</span>
                <ArrowRight className="w-4 h-4" />
            </Link>
        </div>
    )
}
