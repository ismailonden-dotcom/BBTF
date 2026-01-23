'use client'

import { useEffect, useState } from 'react'
import { usersAPI } from '@/lib/api'
import { useAuthStore, getUserLevel } from '@/lib/store'
import WorkloadManager from '@/components/WorkloadManager'
import { ChevronRight, UserCog, Save, X, Shield, Users, CalendarCheck, CheckCircle, XCircle, Clock } from 'lucide-react'
import toast from 'react-hot-toast'

// Demo izin talepleri
const DEMO_LEAVE_REQUESTS = [
    { id: 1, userId: 1, userName: 'Arş. Gör. Mert Sülük', startDate: '2026-02-10', endDate: '2026-02-14', reason: 'Yurt dışı konferans katılımı', type: 'conference', status: 'pending', createdAt: '2026-01-20' },
    { id: 2, userId: 2, userName: 'Arş. Gör. Emre Durusoy', startDate: '2026-03-01', endDate: '2026-03-03', reason: 'Akademik araştırma gezisi', type: 'academic', status: 'pending', createdAt: '2026-01-21' },
    { id: 3, userId: 3, userName: 'Arş. Gör. Bora Çalışkan', startDate: '2026-02-20', endDate: '2026-02-21', reason: 'Seminer katılımı', type: 'conference', status: 'approved', createdAt: '2026-01-18' },
]

const LEAVE_TYPES: Record<string, string> = {
    annual: 'Yıllık İzin',
    academic: 'Akademik İzin',
    conference: 'Konferans/Seminer',
    sick: 'Sağlık İzni',
    other: 'Diğer',
}

export default function DepartmentManagementPage() {
    const { user } = useAuthStore()
    const [users, setUsers] = useState<any[]>([])
    const [selectedUser, setSelectedUser] = useState<any>(null)
    const [loading, setLoading] = useState(true)
    const [showRoleModal, setShowRoleModal] = useState(false)
    const [editingUser, setEditingUser] = useState<any>(null)
    const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null)
    const [activeTab, setActiveTab] = useState<'personnel' | 'leave'>('personnel')
    const [leaveRequests, setLeaveRequests] = useState(DEMO_LEAVE_REQUESTS)

    const userLevel = getUserLevel(user)
    const canAssignRole = userLevel <= 4

    useEffect(() => {
        loadUsers()
    }, [user])

    const loadUsers = async () => {
        if (user?.department_id) {
            setLoading(true)
            try {
                const res = await usersAPI.list({ department_id: user.department_id, page_size: 100 })
                setUsers(res.data.users)
            } catch (err) {
                console.error(err)
            } finally {
                setLoading(false)
            }
        }
    }

    const openRoleModal = (u: any, e: React.MouseEvent) => {
        e.stopPropagation()
        setEditingUser(u)
        setSelectedRoleId(u.role_id)
        setShowRoleModal(true)
    }

    const handleSaveRole = async () => {
        if (!editingUser) return

        if (userLevel === 3 && selectedRoleId !== 4 && selectedRoleId !== 6) {
            toast.error('Sadece Bölüm Başkan Yardımcısı atayabilirsiniz')
            return
        }

        try {
            await usersAPI.update(editingUser.id, { role_id: selectedRoleId })
            toast.success('Görev güncellendi')
            setShowRoleModal(false)
            setEditingUser(null)
            loadUsers()
        } catch (error: any) {
            toast.error(error.response?.data?.detail || 'Güncelleme başarısız')
        }
    }

    const handleLeaveAction = (id: number, action: 'approve' | 'reject') => {
        setLeaveRequests(leaveRequests.map(r =>
            r.id === id ? { ...r, status: action === 'approve' ? 'approved' : 'rejected' } : r
        ))
        toast.success(action === 'approve' ? 'İzin onaylandı' : 'İzin reddedildi')
    }

    const calculateDays = (start: string, end: string) => {
        const s = new Date(start)
        const e = new Date(end)
        return Math.ceil((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1
    }

    const isDeptHead = (u: any) => u.role_id === 3 || (u.secondary_role_ids || []).includes(3)
    const isDeptDeputy = (u: any) => u.role_id === 4 || (u.secondary_role_ids || []).includes(4)

    const currentHead = users.find(isDeptHead)
    const currentDeputy = users.find(isDeptDeputy)

    const pendingCount = leaveRequests.filter(r => r.status === 'pending').length

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-slate-400 text-sm mb-4">
                <span
                    className={`cursor-pointer hover:text-white transition-colors ${!selectedUser ? 'text-white font-bold' : ''}`}
                    onClick={() => setSelectedUser(null)}
                >
                    Bölüm Yönetimi
                </span>
                {selectedUser && (
                    <>
                        <ChevronRight className="w-4 h-4" />
                        <span className="text-cyan-400 font-bold">{selectedUser.full_name}</span>
                    </>
                )}
            </div>

            {!selectedUser ? (
                <>
                    {/* Header */}
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-2">
                        <div>
                            <h1 className="text-2xl font-bold text-white">Bölüm Yönetimi</h1>
                            <p className="text-slate-400">{user?.department_name} • {users.length} Personel</p>
                        </div>
                    </div>

                    {/* Tab Navigation */}
                    <div className="flex gap-2 border-b border-white/10 pb-0">
                        <button
                            onClick={() => setActiveTab('personnel')}
                            className={`px-4 py-3 font-medium text-sm rounded-t-lg flex items-center gap-2 transition-all ${activeTab === 'personnel'
                                ? 'bg-[#0d1e36] text-cyan-400 border-t border-x border-white/10'
                                : 'text-slate-400 hover:text-white'
                                }`}
                        >
                            <Users className="w-4 h-4" />
                            Personel
                        </button>
                        <button
                            onClick={() => setActiveTab('leave')}
                            className={`px-4 py-3 font-medium text-sm rounded-t-lg flex items-center gap-2 transition-all relative ${activeTab === 'leave'
                                ? 'bg-[#0d1e36] text-blue-400 border-t border-x border-white/10'
                                : 'text-slate-400 hover:text-white'
                                }`}
                        >
                            <CalendarCheck className="w-4 h-4" />
                            İzin Onayları
                            {pendingCount > 0 && (
                                <span className="absolute -top-1 -right-1 w-5 h-5 bg-amber-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                                    {pendingCount}
                                </span>
                            )}
                        </button>
                    </div>

                    {/* Tab Content */}
                    {activeTab === 'personnel' ? (
                        <>
                            {/* Bölüm Yönetim Kadrosu */}
                            {canAssignRole && (
                                <div className="bg-gradient-to-br from-[#0f2847] to-[#0d1e36] border border-white/10 rounded-2xl p-5 shadow-xl">
                                    <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
                                        <Shield className="w-4 h-4 text-cyan-400" />
                                        Bölüm Yönetim Kadrosu
                                    </h3>
                                    <div className="flex flex-wrap gap-4">
                                        <div className="bg-blue-500/20 text-blue-400 border border-blue-500/30 px-5 py-3 rounded-xl flex-1 md:flex-none min-w-[200px]">
                                            <span className="text-xs opacity-70 block mb-1">Bölüm Başkanı</span>
                                            <p className="font-semibold text-lg">{currentHead?.full_name || 'Atanmadı'}</p>
                                        </div>
                                        <div className={`${currentDeputy ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30' : 'bg-slate-500/20 text-slate-400 border-slate-500/30'} border px-5 py-3 rounded-xl flex-1 md:flex-none min-w-[200px]`}>
                                            <span className="text-xs opacity-70 block mb-1">Bölüm Başkan Yardımcısı</span>
                                            <p className="font-semibold text-lg">{currentDeputy?.full_name || 'Atanmadı'}</p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {loading ? (
                                <div className="text-center text-slate-500 py-12">Yükleniyor...</div>
                            ) : (
                                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {users.map(u => {
                                        const headRole = isDeptHead(u)
                                        const deputyRole = isDeptDeputy(u)

                                        return (
                                            <div
                                                key={u.id}
                                                className="bg-[#0d1e36] border border-white/10 rounded-2xl p-5 hover:border-cyan-500/30 transition-all hover:translate-y-[-2px] hover:shadow-xl hover:shadow-cyan-500/5 cursor-pointer group"
                                            >
                                                <div className="flex items-center gap-4" onClick={() => setSelectedUser(u)}>
                                                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center text-white font-bold text-lg shadow-lg">
                                                        {u.full_name.charAt(0)}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <h3 className="font-semibold text-white group-hover:text-cyan-400 transition-colors truncate">{u.full_name}</h3>
                                                        <p className="text-xs text-slate-400 mt-0.5 truncate">{u.title || 'Öğretim Üyesi'}</p>

                                                        <div className="flex flex-wrap gap-1 mt-2">
                                                            {headRole && (
                                                                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-500/20 text-blue-400 border border-blue-500/30">
                                                                    BAŞKAN
                                                                </span>
                                                            )}
                                                            {deputyRole && (
                                                                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                                                                    BAŞKAN YRD.
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="mt-4 flex items-center justify-between border-t border-white/5 pt-3">
                                                    <span
                                                        onClick={() => setSelectedUser(u)}
                                                        className="text-xs text-slate-500 hover:text-cyan-400 cursor-pointer flex items-center gap-1 transition-colors"
                                                    >
                                                        İş Yükünü Yönet
                                                        <ChevronRight className="w-3 h-3" />
                                                    </span>

                                                    {canAssignRole && !headRole && (
                                                        <button
                                                            onClick={(e) => openRoleModal(u, e)}
                                                            className="text-xs px-2.5 py-1.5 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-lg hover:bg-amber-500/20 transition-colors flex items-center gap-1.5"
                                                        >
                                                            <UserCog className="w-3 h-3" />
                                                            Rol Ata
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </>
                    ) : (
                        /* İzin Onayları Tab */
                        <div className="bg-[#0d1e36] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
                            <div className="px-6 py-4 border-b border-white/5 bg-gradient-to-r from-blue-500/10 to-indigo-500/5">
                                <h2 className="font-semibold text-white flex items-center gap-2">
                                    <CalendarCheck className="w-5 h-5 text-blue-400" />
                                    Araştırma Görevlisi İzin Talepleri
                                </h2>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="text-slate-400 bg-[#0a1628] text-xs">
                                            <th className="p-3 text-left font-medium">Personel</th>
                                            <th className="p-3 text-left font-medium">Tarih Aralığı</th>
                                            <th className="p-3 text-center font-medium">Gün</th>
                                            <th className="p-3 text-left font-medium">Tür</th>
                                            <th className="p-3 text-left font-medium">Gerekçe</th>
                                            <th className="p-3 text-center font-medium">Durum</th>
                                            <th className="p-3 text-center font-medium">İşlem</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5">
                                        {leaveRequests.length === 0 ? (
                                            <tr>
                                                <td colSpan={7} className="p-8 text-center text-slate-500">
                                                    Bekleyen izin talebi bulunmuyor
                                                </td>
                                            </tr>
                                        ) : (
                                            leaveRequests.map(req => (
                                                <tr key={req.id} className="hover:bg-white/5 transition-colors">
                                                    <td className="p-3">
                                                        <span className="text-white font-medium">{req.userName}</span>
                                                    </td>
                                                    <td className="p-3">
                                                        <span className="text-slate-300">
                                                            {new Date(req.startDate).toLocaleDateString('tr-TR')} - {new Date(req.endDate).toLocaleDateString('tr-TR')}
                                                        </span>
                                                    </td>
                                                    <td className="p-3 text-center">
                                                        <span className="text-cyan-400 font-bold">
                                                            {calculateDays(req.startDate, req.endDate)}
                                                        </span>
                                                    </td>
                                                    <td className="p-3">
                                                        <span className="text-slate-400">{LEAVE_TYPES[req.type] || req.type}</span>
                                                    </td>
                                                    <td className="p-3">
                                                        <span className="text-slate-400 text-sm">{req.reason}</span>
                                                    </td>
                                                    <td className="p-3 text-center">
                                                        {req.status === 'pending' && (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-400">
                                                                <Clock className="w-3 h-3" />
                                                                Bekliyor
                                                            </span>
                                                        )}
                                                        {req.status === 'approved' && (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400">
                                                                <CheckCircle className="w-3 h-3" />
                                                                Onaylandı
                                                            </span>
                                                        )}
                                                        {req.status === 'rejected' && (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-red-500/10 text-red-400">
                                                                <XCircle className="w-3 h-3" />
                                                                Reddedildi
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="p-3">
                                                        {req.status === 'pending' && (
                                                            <div className="flex items-center justify-center gap-2">
                                                                <button
                                                                    onClick={() => handleLeaveAction(req.id, 'approve')}
                                                                    className="p-2 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 rounded-lg transition-colors"
                                                                    title="Onayla"
                                                                >
                                                                    <CheckCircle className="w-4 h-4" />
                                                                </button>
                                                                <button
                                                                    onClick={() => handleLeaveAction(req.id, 'reject')}
                                                                    className="p-2 bg-red-500/10 text-red-400 hover:bg-red-500/20 rounded-lg transition-colors"
                                                                    title="Reddet"
                                                                >
                                                                    <XCircle className="w-4 h-4" />
                                                                </button>
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </>
            ) : (
                <WorkloadManager
                    userId={selectedUser.id}
                    userName={selectedUser.full_name}
                    canEdit={true}
                />
            )}

            {/* Role Assignment Modal */}
            {showRoleModal && editingUser && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-[#0d1e36] border border-white/10 rounded-2xl shadow-2xl w-full max-w-sm p-6 animate-in fade-in zoom-in duration-200">
                        <div className="flex justify-between items-start mb-6">
                            <div>
                                <h2 className="text-lg font-bold text-white">Görev Ata</h2>
                                <p className="text-slate-400 text-sm mt-1">{editingUser.full_name}</p>
                            </div>
                            <button onClick={() => setShowRoleModal(false)} className="text-slate-400 hover:text-white">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-3">
                            <button
                                onClick={() => setSelectedRoleId(4)}
                                className={`w-full p-4 rounded-xl border transition-all text-left group ${selectedRoleId === 4
                                    ? 'border-cyan-500 bg-cyan-500/10'
                                    : 'border-white/10 bg-white/5 hover:border-white/20'
                                    }`}
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`w-3 h-3 rounded-full ${selectedRoleId === 4 ? 'bg-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.5)]' : 'bg-slate-600'}`}></div>
                                    <div>
                                        <span className={`font-medium block ${selectedRoleId === 4 ? 'text-cyan-400' : 'text-slate-300 group-hover:text-white'}`}>Bölüm Başkan Yardımcısı</span>
                                        <p className="text-xs text-slate-500 mt-1">Bölüm yönetiminde yardımcı görev</p>
                                    </div>
                                </div>
                            </button>

                            <button
                                onClick={() => setSelectedRoleId(6)}
                                className={`w-full p-4 rounded-xl border transition-all text-left group ${selectedRoleId === 6
                                    ? 'border-teal-500 bg-teal-500/10'
                                    : 'border-white/10 bg-white/5 hover:border-white/20'
                                    }`}
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`w-3 h-3 rounded-full ${selectedRoleId === 6 ? 'bg-teal-500 shadow-[0_0_10px_rgba(20,184,166,0.5)]' : 'bg-slate-600'}`}></div>
                                    <div>
                                        <span className={`font-medium block ${selectedRoleId === 6 ? 'text-teal-400' : 'text-slate-300 group-hover:text-white'}`}>Personel</span>
                                        <p className="text-xs text-slate-500 mt-1">Standart öğretim üyesi</p>
                                    </div>
                                </div>
                            </button>

                            {currentDeputy && currentDeputy.id !== editingUser.id && selectedRoleId === 4 && (
                                <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 text-sm text-amber-400">
                                    ⚠️ Mevcut yardımcı ({currentDeputy.full_name}) görevi bırakacak.
                                </div>
                            )}

                            <div className="pt-4 flex gap-3">
                                <button
                                    onClick={() => setShowRoleModal(false)}
                                    className="flex-1 px-4 py-3 border border-white/10 text-slate-400 font-medium rounded-xl hover:bg-white/5 transition-colors"
                                >
                                    İptal
                                </button>
                                <button
                                    onClick={handleSaveRole}
                                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-teal-500 to-cyan-500 text-white font-semibold rounded-xl hover:from-teal-600 hover:to-cyan-600 shadow-lg shadow-teal-500/20 transition-all"
                                >
                                    <Save className="w-4 h-4" /> Kaydet
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
