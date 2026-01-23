'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useAuthStore, getUserLevel, useTermStore } from '@/lib/store'
import { announcementsAPI } from '@/lib/api'
import {
    Home, Calendar, Users, FileText, Settings, LogOut,
    Building2, Briefcase, UserCog, ChevronRight, Bell, Plus, X,
    Megaphone, ClipboardList, FileSpreadsheet, CalendarDays
} from 'lucide-react'
import toast from 'react-hot-toast'

const navItems = [
    { name: 'Genel Bakış', href: '/dashboard', icon: Home, minLevel: 99 },
    { name: 'Takvim', href: '/dashboard/calendar', icon: Calendar, minLevel: 99 },
    { name: 'Görevler', href: '/dashboard/tasks', icon: ClipboardList, minLevel: 99 },
    { name: 'Toplantılar', href: '/dashboard/meetings', icon: Users, minLevel: 99 },
    { name: 'Akademik İzin Takip', href: '/dashboard/leave-tracking', icon: CalendarDays, minLevel: 99 },
    { name: 'Öğretim Üyesi İş Yükü', href: '/dashboard/workload-planning', icon: Briefcase, minLevel: 4 },
    { name: 'Kişisel İş Yükü', href: '/dashboard/workload', icon: UserCog, minLevel: 99 },
    { name: 'Kurumsal Hafıza', href: '/dashboard/documents', icon: FileText, minLevel: 99 },
]

const managementItems = [
    { name: 'Fakülte Yönetimi', href: '/dashboard/faculty', icon: Building2, minLevel: 2 },
    { name: 'Bölüm Yönetimi', href: '/dashboard/department', icon: UserCog, minLevel: 4 },
    { name: 'Görev Dağılımı', href: '/dashboard/task-distribution', icon: FileSpreadsheet, minLevel: 4 },
    { name: 'Asistan Yönetimi', href: '/dashboard/assistants', icon: Users, minLevel: 5 },
    { name: 'Kullanıcılar', href: '/dashboard/users', icon: Users, minLevel: 2 },
    { name: 'Dönem Yönetimi', href: '/dashboard/terms', icon: Calendar, minLevel: 2 },
]

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()
    const router = useRouter()
    const { user, logout, fetchUser } = useAuthStore()
    const [showAnnouncementModal, setShowAnnouncementModal] = useState(false)
    const [announcement, setAnnouncement] = useState({ title: '', content: '', scope: 'faculty', priority: 'normal' })

    const { fetchTerms, activeTerm, terms, setActiveTerm } = useTermStore()

    useEffect(() => {
        fetchUser()
        fetchTerms()
    }, [fetchUser, fetchTerms])

    const userLevel = getUserLevel(user)
    const canAnnounce = userLevel <= 4

    const handleLogout = () => {
        logout()
        router.push('/login')
    }

    const handleCreateAnnouncement = async () => {
        if (!announcement.title || !announcement.content) {
            toast.error('Başlık ve içerik zorunlu')
            return
        }

        // Bölüm başkanı ve altı için zorunlu scope 'department'
        const finalScope = userLevel > 2 ? 'department' : announcement.scope
        const deptId = finalScope === 'department' ? user?.department_id : null

        try {
            await announcementsAPI.create({
                ...announcement,
                scope: finalScope,
                department_id: deptId
            })
            toast.success('Duyuru oluşturuldu')
            setShowAnnouncementModal(false)
            setAnnouncement({ title: '', content: '', scope: 'faculty', priority: 'normal' })
        } catch (error: any) {
            toast.error(error.response?.data?.detail || 'Duyuru oluşturulamadı')
        }
    }

    const getGreeting = () => {
        const hour = new Date().getHours()
        if (hour < 12) return 'Günaydın'
        if (hour < 18) return 'İyi günler'
        return 'İyi akşamlar'
    }

    return (
        <div className="min-h-screen bg-[#0a1628] flex">
            {/* Sidebar */}
            <aside className="w-64 bg-gradient-to-b from-[#0d1e36] to-[#0a1628] border-r border-white/5 flex flex-col">
                {/* Logo */}
                <div className="p-6">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-cyan-400 to-teal-500 rounded-xl flex items-center justify-center shadow-lg shadow-cyan-500/20">
                            <span className="text-white font-bold text-lg">B</span>
                        </div>
                        <div>
                            <h1 className="text-white font-bold text-lg">BBTF</h1>
                            <p className="text-slate-500 text-xs">Yönetim Paneli</p>
                        </div>
                    </div>
                </div>


                {/* Active Term Selector */}
                <div className="px-6 pb-2">
                    <div className="bg-[#0a1628] border border-white/10 rounded-xl p-3">
                        <p className="text-slate-500 text-xs font-medium mb-1.5 uppercase tracking-wide">Aktif Dönem</p>
                        <select
                            value={activeTerm?.id || ''}
                            onChange={(e) => {
                                const term = terms.find(t => t.id === parseInt(e.target.value))
                                if (term) setActiveTerm(term)
                            }}
                            className="w-full bg-[#132338] text-white text-sm border-none rounded-lg p-2 outline-none cursor-pointer hover:bg-[#1a2b4a] transition-colors appearance-none font-medium"
                        >
                            {terms.map(term => (
                                <option key={term.id} value={term.id} className="bg-[#0d1e36]">
                                    {term.name} {term.is_active ? '(Aktif)' : ''}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Navigation */}
                <nav className="flex-1 px-3 py-4 space-y-1">
                    {navItems.filter(item => userLevel <= item.minLevel).map((item) => {
                        const isActive = pathname === item.href
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${isActive
                                    ? 'bg-gradient-to-r from-cyan-500/20 to-teal-500/10 text-cyan-400 border border-cyan-500/30'
                                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                                    }`}
                            >
                                <item.icon className={`w-5 h-5 ${isActive ? 'text-cyan-400' : 'text-slate-500 group-hover:text-cyan-400'}`} />
                                <span className="font-medium">{item.name}</span>
                                {isActive && <ChevronRight className="w-4 h-4 ml-auto" />}
                            </Link>
                        )
                    })}

                    {/* Management Section */}
                    {managementItems.filter(item => userLevel <= item.minLevel).length > 0 && (
                        <>
                            <div className="pt-4 pb-2 px-4">
                                <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Yönetim</span>
                            </div>
                            {managementItems.filter(item => userLevel <= item.minLevel).map((item) => {
                                const isActive = pathname === item.href
                                return (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${isActive
                                            ? 'bg-gradient-to-r from-amber-500/20 to-orange-500/10 text-amber-400 border border-amber-500/30'
                                            : 'text-slate-400 hover:text-white hover:bg-white/5'
                                            }`}
                                    >
                                        <item.icon className={`w-5 h-5 ${isActive ? 'text-amber-400' : 'text-slate-500 group-hover:text-amber-400'}`} />
                                        <span className="font-medium">{item.name}</span>
                                    </Link>
                                )
                            })}
                        </>
                    )}

                    {/* Announce Button */}
                    {canAnnounce && (
                        <button
                            onClick={() => setShowAnnouncementModal(true)}
                            className="w-full flex items-center gap-3 px-4 py-3 mt-4 rounded-xl bg-gradient-to-r from-orange-500/20 to-red-500/10 text-orange-400 border border-orange-500/30 hover:from-orange-500/30 hover:to-red-500/20 transition-all"
                        >
                            <Megaphone className="w-5 h-5" />
                            <span className="font-medium">Duyuru Yap</span>
                        </button>
                    )}
                </nav>

                {/* User Profile */}
                <div className="p-4 border-t border-white/5">
                    <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5">
                        <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-teal-600 rounded-full flex items-center justify-center text-white font-bold shadow-lg">
                            {user?.full_name?.charAt(0) || 'U'}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-white font-medium text-sm truncate">{user?.full_name || 'Kullanıcı'}</p>
                            <p className="text-slate-500 text-xs truncate">{user?.role_name || 'Yükleniyor...'}</p>
                        </div>
                        <button
                            onClick={handleLogout}
                            className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                            title="Çıkış"
                        >
                            <LogOut className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </aside >

            {/* Main Content */}
            < main className="flex-1 overflow-auto" >
                <div className="p-8">
                    {children}
                </div>
            </main >

            {/* Announcement Modal */}
            {
                showAnnouncementModal && (
                    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                        <div className="bg-[#0d1e36] border border-white/10 rounded-2xl shadow-2xl w-full max-w-md p-6">
                            <div className="flex justify-between items-center mb-6">
                                <h2 className="text-xl font-bold text-white">Yeni Duyuru</h2>
                                <button onClick={() => setShowAnnouncementModal(false)} className="text-slate-400 hover:text-white">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                            <div className="space-y-4">
                                <input
                                    value={announcement.title}
                                    onChange={e => setAnnouncement({ ...announcement, title: e.target.value })}
                                    placeholder="Başlık"
                                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:border-cyan-500/50 focus:ring-2 focus:ring-cyan-500/20 outline-none"
                                />
                                <textarea
                                    value={announcement.content}
                                    onChange={e => setAnnouncement({ ...announcement, content: e.target.value })}
                                    placeholder="İçerik"
                                    rows={4}
                                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:border-cyan-500/50 focus:ring-2 focus:ring-cyan-500/20 outline-none resize-none"
                                />
                                {userLevel <= 2 ? (
                                    <select
                                        value={announcement.scope}
                                        onChange={e => setAnnouncement({ ...announcement, scope: e.target.value })}
                                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:border-cyan-500/50 outline-none"
                                    >
                                        <option value="faculty" className="bg-[#0d1e36]">Fakülte Geneli</option>
                                        <option value="department" className="bg-[#0d1e36]">Sadece Bölümüm</option>
                                    </select>
                                ) : (
                                    <div className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-slate-400 cursor-not-allowed">
                                        Sadece Bölümüm ({user?.department_name || 'Bölüm'})
                                    </div>
                                )}
                                <div className="flex gap-3 pt-2">
                                    <button onClick={() => setShowAnnouncementModal(false)} className="flex-1 px-4 py-3 border border-white/10 text-slate-400 rounded-xl hover:bg-white/5">
                                        İptal
                                    </button>
                                    <button onClick={handleCreateAnnouncement} className="flex-1 px-4 py-3 bg-gradient-to-r from-cyan-500 to-teal-500 text-white font-semibold rounded-xl hover:from-cyan-600 hover:to-teal-600 shadow-lg shadow-cyan-500/25">
                                        Yayınla
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }
        </div >
    )
}
