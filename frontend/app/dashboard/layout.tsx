'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { useAuthStore, getRoleLevel } from '@/lib/store'
import {
    LayoutDashboard, Briefcase, Calendar, FileText, Users, ClipboardList,
    Search, LogOut, Menu, X, ChevronDown, GraduationCap, CalendarDays
} from 'lucide-react'
import clsx from 'clsx'

const navItems = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, minLevel: 5 },
    { href: '/dashboard/workload', label: 'İş Yükü', icon: Briefcase, minLevel: 5 },
    { href: '/dashboard/meetings', label: 'Toplantılar', icon: Calendar, minLevel: 5 },
    { href: '/dashboard/tasks', label: 'Görevler', icon: ClipboardList, minLevel: 5 },
    { href: '/dashboard/calendar', label: 'Takvim', icon: CalendarDays, minLevel: 5 },
    { href: '/dashboard/documents', label: 'Resmi Yazılar', icon: FileText, minLevel: 5 },
    { href: '/dashboard/search', label: 'Kurumsal Hafıza', icon: Search, minLevel: 5 },
    { href: '/dashboard/users', label: 'Kullanıcılar', icon: Users, minLevel: 3 },
]

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const router = useRouter()
    const pathname = usePathname()
    const { user, logout, fetchUser } = useAuthStore()
    const [sidebarOpen, setSidebarOpen] = useState(false)
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
        if (!localStorage.getItem('token')) {
            router.push('/login')
        } else if (!user) {
            fetchUser()
        }
    }, [])

    if (!mounted || !user) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="animate-spin w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full" />
            </div>
        )
    }

    const userLevel = getRoleLevel(user.role_name)

    const handleLogout = () => {
        logout()
        router.push('/login')
    }

    return (
        <div className="min-h-screen flex">
            {/* Mobile sidebar backdrop */}
            {sidebarOpen && (
                <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
            )}

            {/* Sidebar */}
            <aside className={clsx(
                'fixed inset-y-0 left-0 z-50 w-64 bg-slate-900/95 border-r border-slate-700/50 transform transition-transform lg:translate-x-0 lg:static',
                sidebarOpen ? 'translate-x-0' : '-translate-x-full'
            )}>
                <div className="flex flex-col h-full">
                    {/* Logo */}
                    <div className="flex items-center gap-3 px-4 py-5 border-b border-slate-700/50">
                        <div className="w-10 h-10 rounded-xl animated-gradient flex items-center justify-center">
                            <GraduationCap className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h1 className="font-bold text-white">BBTF</h1>
                            <p className="text-xs text-slate-400">Akademik Yönetim</p>
                        </div>
                        <button onClick={() => setSidebarOpen(false)} className="ml-auto lg:hidden text-slate-400">
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Nav */}
                    <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
                        {navItems.filter(item => userLevel <= item.minLevel).map(item => (
                            <Link key={item.href} href={item.href}
                                className={clsx('sidebar-link', pathname === item.href && 'active')}
                                onClick={() => setSidebarOpen(false)}>
                                <item.icon className="w-5 h-5" />
                                <span>{item.label}</span>
                            </Link>
                        ))}
                    </nav>

                    {/* User */}
                    <div className="p-4 border-t border-slate-700/50">
                        <div className="flex items-center gap-3 mb-3">
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center text-white font-semibold">
                                {user.full_name.charAt(0)}
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-white truncate">{user.full_name}</p>
                                <p className="text-xs text-slate-400 truncate">{user.role_name || 'Personel'}</p>
                            </div>
                        </div>
                        <button onClick={handleLogout} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
                            <LogOut className="w-4 h-4" />
                            <span>Çıkış Yap</span>
                        </button>
                    </div>
                </div>
            </aside>

            {/* Main content */}
            <div className="flex-1 flex flex-col min-w-0">
                {/* Mobile header */}
                <header className="lg:hidden flex items-center gap-4 px-4 py-3 bg-slate-900/80 border-b border-slate-700/50">
                    <button onClick={() => setSidebarOpen(true)} className="text-slate-400">
                        <Menu className="w-6 h-6" />
                    </button>
                    <h1 className="font-semibold text-white">BBTF</h1>
                </header>

                {/* Content */}
                <main className="flex-1 p-4 md:p-6 overflow-y-auto">
                    {children}
                </main>
            </div>
        </div>
    )
}
