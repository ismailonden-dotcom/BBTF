import type { Metadata } from 'next'
import './globals.css'
import { Toaster } from 'react-hot-toast'

export const metadata: Metadata = {
    title: 'BBTF Akademik Yönetim Sistemi',
    description: 'İstanbul Üniversitesi Bilgisayar ve Bilişim Teknolojileri Fakültesi AI Tabanlı Akademik Yönetim Sistemi',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="tr">
            <body>
                <Toaster
                    position="top-right"
                    toastOptions={{
                        style: { background: '#1e293b', color: '#f8fafc', border: '1px solid #334155' },
                        success: { iconTheme: { primary: '#22c55e', secondary: '#f8fafc' } },
                        error: { iconTheme: { primary: '#ef4444', secondary: '#f8fafc' } },
                    }}
                />
                {children}
            </body>
        </html>
    )
}
