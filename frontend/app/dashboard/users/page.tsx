'use client'

import { useEffect, useState } from 'react'
import { usersAPI } from '@/lib/api'
import { Users, Shield, Building2 } from 'lucide-react'

export default function UsersPage() {
    const [users, setUsers] = useState<any[]>([])
    const [roles, setRoles] = useState<any[]>([])
    const [departments, setDepartments] = useState<any[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => { loadData() }, [])

    const loadData = async () => {
        try {
            const [usersRes, rolesRes, deptsRes] = await Promise.all([
                usersAPI.list(), usersAPI.listRoles(), usersAPI.listDepartments()
            ])
            setUsers(usersRes.data.users || [])
            setRoles(rolesRes.data || [])
            setDepartments(deptsRes.data || [])
        } catch (error) { console.error(error) }
        finally { setLoading(false) }
    }

    const roleColors: Record<string, string> = {
        'Dekan': 'badge-danger', 'Dekan Yardımcısı': 'badge-warning', 'Bölüm Başkanı': 'badge-purple',
        'Bölüm Başkan Yardımcısı': 'badge-info', 'Personel': 'badge-success'
    }

    return (
        <div className="space-y-6 animate-fade-in">
            <div><h1 className="text-2xl font-bold text-white">Kullanıcı Yönetimi</h1><p className="text-slate-400">Personel listesi ve rol yönetimi</p></div>

            {/* Stats */}
            <div className="grid md:grid-cols-3 gap-4">
                <div className="glass-card p-5 flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-blue-500/20"><Users className="w-6 h-6 text-blue-400" /></div>
                    <div><p className="text-slate-400 text-sm">Toplam Kullanıcı</p><p className="text-2xl font-bold stat-number">{users.length}</p></div>
                </div>
                <div className="glass-card p-5 flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-purple-500/20"><Shield className="w-6 h-6 text-purple-400" /></div>
                    <div><p className="text-slate-400 text-sm">Rol Sayısı</p><p className="text-2xl font-bold stat-number">{roles.length}</p></div>
                </div>
                <div className="glass-card p-5 flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-green-500/20"><Building2 className="w-6 h-6 text-green-400" /></div>
                    <div><p className="text-slate-400 text-sm">Bölüm Sayısı</p><p className="text-2xl font-bold stat-number">{departments.length}</p></div>
                </div>
            </div>

            {/* Users Table */}
            <div className="glass-card overflow-hidden">
                {loading ? (
                    <div className="p-8 text-center text-slate-400">Yükleniyor...</div>
                ) : (
                    <table className="data-table">
                        <thead><tr><th>Ad Soyad</th><th>Unvan</th><th>E-posta</th><th>Rol</th><th>Bölüm</th><th>Durum</th></tr></thead>
                        <tbody>
                            {users.map(u => (
                                <tr key={u.id}>
                                    <td className="font-medium text-white">{u.full_name}</td>
                                    <td className="text-slate-400">{u.title || '-'}</td>
                                    <td className="text-slate-400">{u.email}</td>
                                    <td><span className={`badge ${roleColors[u.role_name] || 'badge-info'}`}>{u.role_name || 'Personel'}</span></td>
                                    <td className="text-slate-400">{u.department_name || '-'}</td>
                                    <td>{u.is_active ? <span className="badge badge-success">Aktif</span> : <span className="badge badge-danger">Pasif</span>}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Roles */}
            <div className="glass-card p-5">
                <h3 className="font-semibold text-white mb-4 flex items-center gap-2"><Shield className="w-5 h-5 text-purple-400" />Rol Hiyerarşisi</h3>
                <div className="space-y-2">
                    {roles.sort((a, b) => a.hierarchy_level - b.hierarchy_level).map(r => (
                        <div key={r.id} className="flex items-center gap-3 p-3 bg-slate-800/50 rounded-lg">
                            <span className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center text-white font-bold text-sm">{r.hierarchy_level}</span>
                            <span className="text-white font-medium">{r.name}</span>
                            <span className="text-slate-500 text-sm flex-1">{r.description || ''}</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}
