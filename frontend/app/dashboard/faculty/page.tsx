'use client'

import { useEffect, useState } from 'react'
import { usersAPI } from '@/lib/api'
import { useAuthStore, getUserLevel } from '@/lib/store'
import { Search, Save, X, Shield, UserCog, Building2, Plus, Trash2, Check, ChevronDown } from 'lucide-react'
import toast from 'react-hot-toast'

// İdari Roller
const ADMINISTRATIVE_ROLES = [
    { id: 1, name: 'Dekan', color: 'bg-purple-500/20 text-purple-400 border-purple-500/30', short: 'DKN' },
    { id: 2, name: 'Dekan Yardımcısı', color: 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30', short: 'DKN YRD' },
    { id: 3, name: 'Bölüm Başkanı', color: 'bg-blue-500/20 text-blue-400 border-blue-500/30', short: 'BLM BSK' },
    { id: 4, name: 'Bölüm Başkan Yardımcısı', color: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30', short: 'BLM YRD' },
    { id: 7, name: 'Fakülte Sekreteri', color: 'bg-teal-500/20 text-teal-400 border-teal-500/30', short: 'FAK SEK' },
    { id: 5, name: 'Baş Asistan', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30', short: 'BŞ AST' },
    { id: 6, name: 'Personel', color: 'bg-slate-500/20 text-slate-400 border-slate-500/30', short: 'PRS' },
]

// Bölüm Kısaltmaları
const DEPT_CODES: Record<number, string> = {
    1: 'CC',
    2: 'AIDE',
    4: 'CE',
}

export default function FacultyManagementPage() {
    const { user } = useAuthStore()
    const [users, setUsers] = useState<any[]>([])
    const [departments, setDepartments] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [searchTerm, setSearchTerm] = useState('')

    // Inline editing states
    const [editingCell, setEditingCell] = useState<{ userId: number, field: 'role' | 'department' } | null>(null)
    const [tempSelectedRoleIds, setTempSelectedRoleIds] = useState<number[]>([]) // Inline rol düzenleme için geçici state

    // Full edit modal
    const [editingUser, setEditingUser] = useState<any>(null)
    const [selectedRoleIds, setSelectedRoleIds] = useState<number[]>([]) // Modal için
    const [selectedDeptId, setSelectedDeptId] = useState<number | null>(null)

    // Add user modal
    const [showAddModal, setShowAddModal] = useState(false)
    const [newUser, setNewUser] = useState({ full_name: '', email: '', title: '', department_id: null as number | null, role_id: 6 })

    // Delete confirmation
    const [deletingUser, setDeletingUser] = useState<any>(null)

    useEffect(() => {
        loadData()
    }, [user])

    const loadData = async () => {
        setLoading(true)
        try {
            const [usersRes, deptsRes] = await Promise.all([
                usersAPI.list({ page_size: 100 }),
                usersAPI.listDepartments()
            ])
            setUsers(usersRes.data.users)
            setDepartments(deptsRes.data)
        } catch (error) {
            console.error(error)
        } finally {
            setLoading(false)
        }
    }

    // Inline update for department
    const handleInlineDeptUpdate = async (userId: number, value: number) => {
        try {
            await usersAPI.update(userId, { department_id: value })
            toast.success('Bölüm güncellendi')
            setEditingCell(null)
            loadData()
        } catch (error: any) {
            toast.error(error.response?.data?.detail || 'Hata oluştu')
        }
    }

    // Inline update for Roles (Multi-select)
    const startInlineRoleEdit = (u: any) => {
        const roles = [u.role_id]
        if (u.secondary_role_ids && Array.isArray(u.secondary_role_ids)) {
            roles.push(...u.secondary_role_ids)
        }
        setTempSelectedRoleIds(Array.from(new Set(roles)).filter(id => id > 0))
        setEditingCell({ userId: u.id, field: 'role' })
    }

    const toggleTempRole = (roleId: number) => {
        setTempSelectedRoleIds(prev => {
            if (prev.includes(roleId)) {
                return prev.filter(id => id !== roleId)
            } else {
                return [...prev, roleId]
            }
        })
    }

    const saveInlineRoles = async (userId: number) => {
        const sorted = [...tempSelectedRoleIds].sort((a, b) => a - b)
        const primary = sorted[0] || 6 // Default Personel
        const secondary = sorted.slice(1)

        try {
            await usersAPI.update(userId, {
                role_id: primary,
                secondary_role_ids: secondary
            })
            toast.success('Roller güncellendi')
            setEditingCell(null)
            loadData()
        } catch (error: any) {
            toast.error('Güncelleme hatası')
        }
    }


    // Full edit
    const startFullEdit = (u: any) => {
        setEditingUser(u)
        const roles = [u.role_id]
        if (u.secondary_role_ids && Array.isArray(u.secondary_role_ids)) {
            roles.push(...u.secondary_role_ids)
        }
        setSelectedRoleIds(Array.from(new Set(roles)).filter(id => id > 0))
        setSelectedDeptId(u.department_id)
    }

    const toggleRole = (roleId: number) => {
        setSelectedRoleIds(prev => {
            if (prev.includes(roleId)) {
                return prev.filter(id => id !== roleId)
            } else {
                return [...prev, roleId]
            }
        })
    }

    const handleFullSave = async () => {
        if (!editingUser) return

        const sortedRoles = [...selectedRoleIds].sort((a, b) => a - b)
        const primaryRoleId = sortedRoles[0] || 6
        const secondaryRoles = sortedRoles.slice(1)

        try {
            await usersAPI.update(editingUser.id, {
                role_id: primaryRoleId,
                secondary_role_ids: secondaryRoles,
                department_id: selectedDeptId
            })
            toast.success('Kullanıcı güncellendi')
            setEditingUser(null)
            loadData()
        } catch (error: any) {
            toast.error(error.response?.data?.detail || 'Güncelleme başarısız')
        }
    }

    // Add new user
    const handleAddUser = async () => {
        if (!newUser.full_name || !newUser.email) {
            toast.error('Ad ve e-posta zorunlu')
            return
        }
        try {
            await usersAPI.create({
                ...newUser,
                password: '123456', // Default password
                is_active: true
            })
            toast.success('Personel eklendi')
            setShowAddModal(false)
            setNewUser({ full_name: '', email: '', title: '', department_id: null, role_id: 6 })
            loadData()
        } catch (error: any) {
            toast.error(error.response?.data?.detail || 'Ekleme başarısız')
        }
    }

    // Delete user
    const handleDeleteUser = async () => {
        if (!deletingUser) return
        try {
            await usersAPI.delete(deletingUser.id)
            toast.success('Personel silindi')
            setDeletingUser(null)
            loadData()
        } catch (error: any) {
            toast.error(error.response?.data?.detail || 'Silme başarısız')
        }
    }

    const getRoleInfo = (u: any) => {
        // Tüm rolleri topla
        const allRoleIds = [u.role_id, ...(u.secondary_role_ids || [])]
        // Id'ye göre sırala
        allRoleIds.sort((a: number, b: number) => a - b)

        const mainRoleId = allRoleIds[0] || 6
        const mainRole = ADMINISTRATIVE_ROLES.find(r => r.id === mainRoleId) || ADMINISTRATIVE_ROLES[6]

        return {
            main: mainRole,
            count: allRoleIds.length
        }
    }

    const getDeptCode = (deptId: number | null) => {
        if (!deptId) return null
        return DEPT_CODES[deptId] || departments.find(d => d.id === deptId)?.code || '?'
    }

    const filteredUsers = users.filter(u =>
        u.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (u.department_name || '').toLowerCase().includes(searchTerm.toLowerCase())
    )

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white">Fakülte Yönetimi</h1>
                    <p className="text-slate-400">İdari görev atama ve personel yönetimi</p>
                </div>
                <div className="flex gap-3">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            placeholder="Ara..."
                            className="pl-10 pr-4 py-2.5 w-full md:w-48 bg-[#0d1e36] border border-white/10 rounded-xl text-white placeholder-slate-500 focus:border-cyan-500/50 focus:ring-2 focus:ring-cyan-500/20 outline-none"
                        />
                    </div>
                    <button
                        onClick={() => setShowAddModal(true)}
                        className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl hover:from-emerald-600 hover:to-teal-600 transition-all shadow-lg shadow-emerald-500/20 font-medium"
                    >
                        <Plus className="w-4 h-4" />
                        Personel Ekle
                    </button>
                </div>
            </div>

            {/* Özet Kartları */}
            <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-gradient-to-br from-[#0f2847] to-[#0d1e36] border border-white/10 rounded-2xl p-5 shadow-xl">
                    <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
                        <Shield className="w-4 h-4 text-purple-400" />
                        İdari Görev Dağılımı
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        {ADMINISTRATIVE_ROLES.slice(0, 6).map(role => {
                            const count = users.filter(u => u.role_id === role.id).length
                            return (
                                <div key={role.id} className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${role.color}`}>
                                    {role.short}: {count}
                                </div>
                            )
                        })}
                    </div>
                </div>
                <div className="bg-gradient-to-br from-[#0f2847] to-[#0d1e36] border border-white/10 rounded-2xl p-5 shadow-xl">
                    <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-blue-400" />
                        Bölüm Dağılımı
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        {Object.entries(DEPT_CODES).map(([id, code]) => {
                            const count = users.filter(u => u.department_id === parseInt(id)).length
                            return (
                                <div key={id} className="bg-blue-500/20 text-blue-400 border border-blue-500/30 px-2.5 py-1 rounded-lg text-xs font-medium">
                                    {code}: {count}
                                </div>
                            )
                        })}
                        <div className="bg-slate-500/20 text-slate-400 border border-slate-500/30 px-2.5 py-1 rounded-lg text-xs font-medium">
                            Yok: {users.filter(u => !u.department_id).length}
                        </div>
                    </div>
                </div>
            </div>

            {/* Tablo */}
            <div className="bg-[#0d1e36] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
                <div className="overflow-x-auto min-h-[400px]">
                    <table className="w-full">
                        <thead className="bg-white/5">
                            <tr className="text-left text-sm text-slate-400">
                                <th className="px-6 py-4 font-semibold">Personel</th>
                                <th className="px-6 py-4 font-semibold">Bölüm</th>
                                <th className="px-6 py-4 font-semibold">İdari Görevler</th>
                                <th className="px-6 py-4 font-semibold">Unvan</th>
                                <th className="px-6 py-4 font-semibold text-right">İşlem</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {filteredUsers.map(u => {
                                const roleInfo = getRoleInfo(u)
                                const deptCode = getDeptCode(u.department_id)
                                const isEditingDept = editingCell?.userId === u.id && editingCell?.field === 'department'
                                const isEditingRole = editingCell?.userId === u.id && editingCell?.field === 'role'

                                return (
                                    <tr key={u.id} className="hover:bg-white/5 transition-colors group">
                                        <td className="px-6 py-4">
                                            <div className="font-medium text-white">{u.full_name}</div>
                                            <div className="text-xs text-slate-500">{u.email}</div>
                                        </td>

                                        {/* Bölüm - Tıklanabilir */}
                                        <td className="px-6 py-4 relative">
                                            {isEditingDept ? (
                                                <div className="absolute z-20 top-2 left-4 bg-[#1a2b4a] rounded-xl shadow-2xl border border-white/10 p-2 min-w-[120px]">
                                                    {Object.entries(DEPT_CODES).map(([id, code]) => (
                                                        <button
                                                            key={id}
                                                            onClick={() => handleInlineDeptUpdate(u.id, parseInt(id))}
                                                            className={`w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-white/10 ${u.department_id === parseInt(id) ? 'bg-blue-500/20 text-blue-400' : 'text-slate-300'}`}
                                                        >
                                                            {code}
                                                        </button>
                                                    ))}
                                                    <button
                                                        onClick={() => setEditingCell(null)}
                                                        className="w-full text-left px-3 py-2 text-slate-500 text-xs mt-1 hover:text-slate-400"
                                                    >
                                                        İptal
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => setEditingCell({ userId: u.id, field: 'department' })}
                                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${deptCode ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20 hover:bg-blue-500/20' : 'bg-slate-500/10 text-slate-400 border border-slate-500/20 hover:bg-slate-500/20'
                                                        }`}
                                                >
                                                    {deptCode || 'Seç'}
                                                    <ChevronDown className="w-3 h-3 opacity-50" />
                                                </button>
                                            )}
                                        </td>

                                        {/* İdari Görev - Çoklu Seçim Pop-up */}
                                        <td className="px-6 py-4 relative">
                                            {isEditingRole ? (
                                                <div className="absolute z-20 top-2 left-0 bg-[#1a2b4a] rounded-xl shadow-2xl border border-white/10 p-3 min-w-[240px]">
                                                    <div className="text-xs font-semibold text-slate-400 mb-2 px-1">Rolleri Seçin:</div>
                                                    <div className="max-h-[240px] overflow-y-auto space-y-1 mb-3 scrollbar-thin">
                                                        {ADMINISTRATIVE_ROLES.map(role => {
                                                            const isSel = tempSelectedRoleIds.includes(role.id)
                                                            return (
                                                                <button
                                                                    key={role.id}
                                                                    onClick={() => toggleTempRole(role.id)}
                                                                    className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center gap-2 transition-all ${isSel ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 font-medium' : 'text-slate-400 hover:bg-white/5 border border-transparent'
                                                                        }`}
                                                                >
                                                                    <div className={`w-2 h-2 rounded-full ${isSel ? 'bg-cyan-400' : 'bg-slate-600'}`}></div>
                                                                    {role.name}
                                                                </button>
                                                            )
                                                        })}
                                                    </div>
                                                    <div className="flex gap-2">
                                                        <button onClick={() => setEditingCell(null)} className="flex-1 py-1.5 text-xs text-slate-400 hover:text-white border border-white/10 rounded-lg transition-colors">İptal</button>
                                                        <button onClick={() => saveInlineRoles(u.id)} className="flex-1 py-1.5 text-xs bg-gradient-to-r from-cyan-500 to-teal-500 text-white rounded-lg hover:from-cyan-600 hover:to-teal-600 shadow-md shadow-cyan-500/20 font-medium transition-all">Kaydet</button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => startInlineRoleEdit(u)}
                                                    className={`group/btn flex items-center gap-2 py-1 px-2 rounded-lg transition-all hover:bg-white/5`}
                                                >
                                                    <span className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${roleInfo.main.color}`}>
                                                        {roleInfo.main.short}
                                                    </span>

                                                    {roleInfo.count > 1 && (
                                                        <span className="text-xs text-slate-500 font-medium bg-slate-800/50 px-1.5 py-0.5 rounded">
                                                            +{roleInfo.count - 1}
                                                        </span>
                                                    )}

                                                    <ChevronDown className="w-3 h-3 text-slate-600 group-hover/btn:text-slate-400 transition-colors" />
                                                </button>
                                            )}
                                        </td>

                                        <td className="px-6 py-4 text-slate-400 text-sm">{u.title || '-'}</td>

                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button
                                                    onClick={() => startFullEdit(u)}
                                                    className="p-2 text-cyan-400 hover:bg-cyan-500/10 rounded-lg transition-colors"
                                                    title="Tümünü Düzenle"
                                                >
                                                    <UserCog className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => setDeletingUser(u)}
                                                    className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                                                    title="Sil"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
                {!loading && filteredUsers.length === 0 && (
                    <div className="p-12 text-center text-slate-500">Sonuç bulunamadı.</div>
                )}
            </div>

            {/* Click outside to close dropdown */}
            {editingCell && (
                <div className="fixed inset-0 z-10" onClick={() => setEditingCell(null)} />
            )}

            {/* Full Edit Modal */}
            {editingUser && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-[#0d1e36] border border-white/10 rounded-2xl shadow-2xl w-full max-w-lg p-6 animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-start mb-6">
                            <div>
                                <h2 className="text-xl font-bold text-white">Personel Düzenle</h2>
                                <p className="text-slate-400 text-sm mt-1">{editingUser.full_name}</p>
                            </div>
                            <button onClick={() => setEditingUser(null)} className="text-slate-400 hover:text-white">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-6">
                            {/* Bölüm */}
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-3">Bölüm</label>
                                <div className="grid grid-cols-3 gap-3">
                                    {Object.entries(DEPT_CODES).map(([id, code]) => (
                                        <button
                                            key={id}
                                            onClick={() => setSelectedDeptId(parseInt(id))}
                                            className={`p-3 rounded-xl border transition-all text-center ${selectedDeptId === parseInt(id)
                                                ? 'border-blue-500 bg-blue-500/20 text-blue-400'
                                                : 'border-white/10 bg-white/5 text-slate-400 hover:border-white/20 hover:text-white'
                                                }`}
                                        >
                                            <div className="font-bold text-lg mb-1">{code}</div>
                                            <div className="text-[10px] opacity-60">
                                                {id === '1' ? 'Bilgisayar Bil.' : id === '2' ? 'YZ ve Veri Müh.' : 'Bilgisayar Müh.'}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Rol (Çoklu Seçim) */}
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-3">İdari Görevler (Çoklu Seçim)</label>
                                <div className="grid grid-cols-2 gap-3">
                                    {ADMINISTRATIVE_ROLES.map(role => {
                                        const isSelected = selectedRoleIds.includes(role.id)
                                        return (
                                            <button
                                                key={role.id}
                                                onClick={() => toggleRole(role.id)}
                                                className={`p-3 rounded-xl border transition-all text-left flex items-center gap-3 relative overflow-hidden ${isSelected
                                                    ? 'border-cyan-500 bg-cyan-500/20 text-cyan-400'
                                                    : 'border-white/10 bg-white/5 text-slate-400 hover:border-white/20 hover:text-white'
                                                    }`}
                                            >
                                                {isSelected && (
                                                    <div className="absolute top-0 right-0 p-1 bg-cyan-500">
                                                        <Check className="w-3 h-3 text-white" />
                                                    </div>
                                                )}
                                                <div className={`w-2 h-2 rounded-full ${role.color.split(' ')[0].replace('/20', '')}`}></div>
                                                <span className="text-sm font-medium">{role.name}</span>
                                            </button>
                                        )
                                    })}
                                </div>
                                <p className="text-xs text-slate-500 mt-2">
                                    * Seçilen en yetkili rol birincil rol olacaktır.
                                </p>
                            </div>

                            <div className="pt-4 flex gap-3">
                                <button onClick={() => setEditingUser(null)} className="flex-1 px-4 py-3 border border-white/10 text-slate-400 rounded-xl hover:bg-white/5 transition-colors">
                                    İptal
                                </button>
                                <button onClick={handleFullSave} className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-cyan-500 to-teal-500 text-white font-semibold rounded-xl hover:from-cyan-600 hover:to-teal-600 shadow-lg shadow-cyan-500/25 transition-all">
                                    <Save className="w-4 h-4" /> Kaydet
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Add User Modal */}
            {showAddModal && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-[#0d1e36] border border-white/10 rounded-2xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in duration-200">
                        {/* ... Add User Modal Content (Değişmedi) ... */}
                        <div className="flex justify-between items-start mb-6">
                            <h2 className="text-xl font-bold text-white">Yeni Personel Ekle</h2>
                            <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">Ad Soyad *</label>
                                <input
                                    value={newUser.full_name}
                                    onChange={e => setNewUser({ ...newUser, full_name: e.target.value })}
                                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 focus:border-cyan-500/50 focus:ring-2 focus:ring-cyan-500/20 outline-none"
                                    placeholder="Örn: Dr. Ahmet Yılmaz"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">E-posta *</label>
                                <input
                                    value={newUser.email}
                                    onChange={e => setNewUser({ ...newUser, email: e.target.value })}
                                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 focus:border-cyan-500/50 focus:ring-2 focus:ring-cyan-500/20 outline-none"
                                    placeholder="ornek@istanbul.edu.tr"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">Akademik Unvan</label>
                                <input
                                    value={newUser.title}
                                    onChange={e => setNewUser({ ...newUser, title: e.target.value })}
                                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-600 focus:border-cyan-500/50 focus:ring-2 focus:ring-cyan-500/20 outline-none"
                                    placeholder="Örn: Arş. Gör., Doç. Dr."
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-2">Bölüm</label>
                                <div className="grid grid-cols-3 gap-2">
                                    {Object.entries(DEPT_CODES).map(([id, code]) => (
                                        <button
                                            key={id}
                                            onClick={() => setNewUser({ ...newUser, department_id: parseInt(id) })}
                                            className={`p-2 rounded-lg border text-center text-sm font-bold transition-all ${newUser.department_id === parseInt(id)
                                                ? 'border-blue-500 bg-blue-500/20 text-blue-400'
                                                : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                                                }`}
                                        >
                                            {code}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="pt-4 flex gap-3">
                                <button onClick={() => setShowAddModal(false)} className="flex-1 px-4 py-3 border border-white/10 text-slate-400 rounded-xl hover:bg-white/5 transition-colors">
                                    İptal
                                </button>
                                <button onClick={handleAddUser} className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-semibold rounded-xl hover:from-emerald-600 hover:to-teal-600 shadow-lg shadow-emerald-500/20 transition-all">
                                    <Plus className="w-4 h-4" /> Ekle
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Confirmation (Değişmedi) */}
            {deletingUser && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-[#0d1e36] border border-white/10 rounded-2xl shadow-2xl w-full max-w-sm p-6 animate-in fade-in zoom-in duration-200">
                        <div className="text-center mb-6">
                            <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-500/20">
                                <Trash2 className="w-8 h-8 text-red-400" />
                            </div>
                            <h2 className="text-xl font-bold text-white">Personeli Sil</h2>
                            <p className="text-slate-400 mt-2">
                                <strong className="text-white">{deletingUser.full_name}</strong> adlı personeli silmek istediğinize emin misiniz?
                            </p>
                        </div>
                        <div className="flex gap-3">
                            <button onClick={() => setDeletingUser(null)} className="flex-1 px-4 py-3 border border-white/10 text-slate-400 rounded-xl hover:bg-white/5 transition-colors">
                                İptal
                            </button>
                            <button onClick={handleDeleteUser} className="flex-1 px-4 py-3 bg-red-500/90 text-white font-semibold rounded-xl hover:bg-red-500 shadow-lg shadow-red-500/20 transition-all">
                                Sil
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
