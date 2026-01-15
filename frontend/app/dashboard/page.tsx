'use client'

import { useEffect, useState } from 'react'
import { useAuthStore, getRoleLevel } from '@/lib/store'
import { tasksAPI, workloadsAPI, meetingsAPI } from '@/lib/api'
import {
    Briefcase, ClipboardList, Calendar, AlertTriangle, CheckCircle, Clock, TrendingUp
} from 'lucide-react'
import Link from 'next/link'

interface Stats {
    total_tasks: number
    pending_tasks: number
    completed_tasks: number
    overdue_tasks: number
    completion_rate: number
}

export default function DashboardPage() {
    const { user } = useAuthStore()
    const [stats, setStats] = useState<Stats | null>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        loadStats()
    }, [])

    const loadStats = async () => {
        try {
            const response = await tasksAPI.getStats()
            setStats(response.data)
        } catch (error) {
            console.error('Failed to load stats:', error)
        } finally {
            setLoading(false)
        }
    }

    const userLevel = getRoleLevel(user?.role_name)
    const greeting = getGreeting()

    function getGreeting() {
        const hour = new Date().getHours()
        if (hour < 12) return 'Günaydın'
        if (hour < 18) return 'İyi günler'
        return 'İyi akşamlar'
    }

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white">{greeting}, {user?.full_name?.split(' ')[0]}!</h1>
                    <p className="text-slate-400">
                        {user?.role_name} {user?.department_name && `• ${user.department_name}`}
                    </p>
                </div>
                <div className="flex gap-2">
                    {userLevel <= 3 && (
                        <Link href="/dashboard/workload" className="btn-primary text-sm">
                            İş Yükü Raporu
                        </Link>
                    )}
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard icon={ClipboardList} label="Toplam Görev" value={stats?.total_tasks || 0}
                    color="blue" loading={loading} />
                <StatCard icon={Clock} label="Bekleyen" value={stats?.pending_tasks || 0}
                    color="yellow" loading={loading} />
                <StatCard icon={CheckCircle} label="Tamamlanan" value={stats?.completed_tasks || 0}
                    color="green" loading={loading} />
                <StatCard icon={AlertTriangle} label="Geciken" value={stats?.overdue_tasks || 0}
                    color="red" loading={loading} />
            </div>

            {/* Progress Card */}
            {stats && (
                <div className="glass-card p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-semibold text-white flex items-center gap-2">
                            <TrendingUp className="w-5 h-5 text-primary-400" />
                            Görev Tamamlama Oranı
                        </h3>
                        <span className="text-2xl font-bold stat-number">{stats.completion_rate}%</span>
                    </div>
                    <div className="w-full h-3 bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-primary-500 to-accent-500 rounded-full transition-all duration-500"
                            style={{ width: `${stats.completion_rate}%` }} />
                    </div>
                </div>
            )}

            {/* Quick Actions */}
            <div className="grid md:grid-cols-3 gap-4">
                <QuickActionCard href="/dashboard/tasks" icon={ClipboardList}
                    title="Görevlerim" description="Atanmış görevleri görüntüle" color="blue" />
                <QuickActionCard href="/dashboard/meetings" icon={Calendar}
                    title="Toplantılar" description="Yaklaşan toplantıları gör" color="purple" />
                <QuickActionCard href="/dashboard/search" icon={Briefcase}
                    title="Kurumsal Hafıza" description="Geçmiş kararlarda ara" color="green" />
            </div>

            {/* Role-based Info */}
            {userLevel <= 2 && (
                <div className="glass-card p-6 border-l-4 border-primary-500">
                    <h3 className="font-semibold text-white mb-2">Dekanlık Görünümü</h3>
                    <p className="text-slate-400 text-sm">
                        Tüm fakülte verilerine erişim sağlayabilirsiniz. İş yükü modülünde detaylı bölüm raporlarını görüntüleyebilirsiniz.
                    </p>
                </div>
            )}

            {userLevel === 3 && (
                <div className="glass-card p-6 border-l-4 border-accent-500">
                    <h3 className="font-semibold text-white mb-2">Bölüm Başkanı Görünümü</h3>
                    <p className="text-slate-400 text-sm">
                        Bölümünüzdeki personelin iş yüklerini yönetebilir ve görev atayabilirsiniz.
                    </p>
                </div>
            )}
        </div>
    )
}

function StatCard({ icon: Icon, label, value, color, loading }: {
    icon: any, label: string, value: number, color: string, loading: boolean
}) {
    const colors = {
        blue: 'from-blue-500/20 to-blue-600/10 text-blue-400',
        yellow: 'from-yellow-500/20 to-yellow-600/10 text-yellow-400',
        green: 'from-green-500/20 to-green-600/10 text-green-400',
        red: 'from-red-500/20 to-red-600/10 text-red-400',
    }

    return (
        <div className="glass-card p-5">
            <div className={`inline-flex p-3 rounded-xl bg-gradient-to-br ${colors[color as keyof typeof colors]} mb-3`}>
                <Icon className="w-5 h-5" />
            </div>
            <p className="text-slate-400 text-sm">{label}</p>
            {loading ? (
                <div className="h-8 w-16 bg-slate-700 rounded animate-pulse mt-1" />
            ) : (
                <p className="text-2xl font-bold stat-number">{value}</p>
            )}
        </div>
    )
}

function QuickActionCard({ href, icon: Icon, title, description, color }: {
    href: string, icon: any, title: string, description: string, color: string
}) {
    const colors = {
        blue: 'group-hover:from-blue-500/20 group-hover:to-blue-600/10',
        purple: 'group-hover:from-purple-500/20 group-hover:to-purple-600/10',
        green: 'group-hover:from-green-500/20 group-hover:to-green-600/10',
    }

    return (
        <Link href={href} className={`glass-card p-5 group bg-gradient-to-br ${colors[color as keyof typeof colors]}`}>
            <Icon className="w-8 h-8 text-slate-400 group-hover:text-white transition-colors mb-3" />
            <h3 className="font-semibold text-white mb-1">{title}</h3>
            <p className="text-sm text-slate-400">{description}</p>
        </Link>
    )
}
