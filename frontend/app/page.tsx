'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/lib/store'
import { Building2, GraduationCap, Shield, Sparkles } from 'lucide-react'
import Link from 'next/link'

export default function HomePage() {
    const router = useRouter()
    const { user } = useAuthStore()

    useEffect(() => {
        if (user) {
            router.push('/dashboard')
        }
    }, [user, router])

    return (
        <main className="min-h-screen flex flex-col">
            {/* Hero Section */}
            <div className="flex-1 flex flex-col items-center justify-center px-4 py-16">
                {/* Logo & Title */}
                <div className="text-center mb-12 animate-fade-in">
                    <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl animated-gradient mb-6">
                        <GraduationCap className="w-10 h-10 text-white" />
                    </div>
                    <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
                        BBTF Akademik Yönetim
                    </h1>
                    <p className="text-xl text-slate-400 max-w-2xl mx-auto">
                        İstanbul Üniversitesi Bilgisayar ve Bilişim Teknolojileri Fakültesi
                        <br />AI Tabanlı Akademik Yönetim, İş Yükü ve Karar Destek Sistemi
                    </p>
                </div>

                {/* Feature Cards */}
                <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto mb-12">
                    <div className="glass-card p-6 text-center animate-slide-up" style={{ animationDelay: '0.1s' }}>
                        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-blue-500/20 text-blue-400 mb-4">
                            <Building2 className="w-6 h-6" />
                        </div>
                        <h3 className="text-lg font-semibold text-white mb-2">İş Yükü Yönetimi</h3>
                        <p className="text-sm text-slate-400">Efor hesaplama ve adil dağılım analizi</p>
                    </div>

                    <div className="glass-card p-6 text-center animate-slide-up" style={{ animationDelay: '0.2s' }}>
                        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-purple-500/20 text-purple-400 mb-4">
                            <Sparkles className="w-6 h-6" />
                        </div>
                        <h3 className="text-lg font-semibold text-white mb-2">AI Kurumsal Hafıza</h3>
                        <p className="text-sm text-slate-400">Toplantı tutanaklarında semantik arama</p>
                    </div>

                    <div className="glass-card p-6 text-center animate-slide-up" style={{ animationDelay: '0.3s' }}>
                        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-green-500/20 text-green-400 mb-4">
                            <Shield className="w-6 h-6" />
                        </div>
                        <h3 className="text-lg font-semibold text-white mb-2">Rol Tabanlı Erişim</h3>
                        <p className="text-sm text-slate-400">Hiyerarşik yetkilendirme sistemi</p>
                    </div>
                </div>

                {/* CTA Button */}
                <Link href="/login" className="btn-primary text-lg px-8 py-3 animate-slide-up" style={{ animationDelay: '0.4s' }}>
                    Giriş Yap
                </Link>
            </div>

            {/* Footer */}
            <footer className="text-center py-6 text-slate-500 text-sm">
                © 2024 İstanbul Üniversitesi BBTF. Tüm hakları saklıdır.
            </footer>
        </main>
    )
}
