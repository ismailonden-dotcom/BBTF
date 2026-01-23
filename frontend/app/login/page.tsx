'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore, getRoleLevel } from '@/lib/store'
import { GraduationCap, Mail, Lock, AlertCircle } from 'lucide-react'
import Link from 'next/link'

export default function LoginPage() {
    const router = useRouter()
    const { login, isLoading, error, clearError } = useAuthStore()
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        const success = await login(email, password)
        if (success) {
            // Get user from store state directly as hook state might not update immediately in event handler scope
            const user = useAuthStore.getState().user
            const level = user?.role_name ? getRoleLevel(user.role_name) : 99

            if (level <= 2) {
                router.push('/dashboard/faculty')
            } else if (level <= 4) {
                router.push('/dashboard/department')
            } else if (level === 5) {
                router.push('/dashboard/assistants')
            } else {
                router.push('/dashboard')
            }
        }
    }

    return (
        <main className="min-h-screen flex items-center justify-center px-4">
            <div className="w-full max-w-md">
                <div className="text-center mb-8">
                    <Link href="/" className="inline-flex items-center justify-center w-16 h-16 rounded-2xl animated-gradient mb-4">
                        <GraduationCap className="w-8 h-8 text-white" />
                    </Link>
                    <h1 className="text-2xl font-bold text-white">Giriş Yap</h1>
                    <p className="text-slate-400 mt-2">BBTF Akademik Yönetim Sistemi</p>
                </div>

                <div className="glass-card p-8">
                    {error && (
                        <div className="flex items-center gap-2 p-3 mb-6 bg-red-500/20 border border-red-500/30 rounded-lg text-red-400">
                            <AlertCircle className="w-5 h-5 flex-shrink-0" />
                            <span className="text-sm">{error}</span>
                            <button onClick={clearError} className="ml-auto text-red-400 hover:text-red-300">×</button>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-2">E-posta</label>
                            <div className="relative">
                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                                <input
                                    type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                                    className="input-field pl-11" placeholder="ornek@istanbul.edu.tr" required
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-2">Şifre</label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                                <input
                                    type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                                    className="input-field pl-11" placeholder="••••••••" required
                                />
                            </div>
                        </div>

                        <button type="submit" disabled={isLoading}
                            className="w-full btn-primary py-3 disabled:opacity-50 disabled:cursor-not-allowed">
                            {isLoading ? 'Giriş yapılıyor...' : 'Giriş Yap'}
                        </button>
                    </form>
                </div>

                <p className="text-center text-slate-500 text-sm mt-6">
                    <Link href="/" className="text-primary-400 hover:text-primary-300">← Ana Sayfaya Dön</Link>
                </p>
            </div>
        </main>
    )
}
