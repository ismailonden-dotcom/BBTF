'use client'

import { useEffect, useState } from 'react'
import { calendarAPI, meetingsAPI, tasksAPI } from '@/lib/api'
import { Calendar as CalendarIcon, Download, Plus } from 'lucide-react'
import toast from 'react-hot-toast'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, addMonths, subMonths } from 'date-fns'
import { tr } from 'date-fns/locale'

export default function CalendarPage() {
    const [events, setEvents] = useState<any[]>([])
    const [meetings, setMeetings] = useState<any[]>([])
    const [currentDate, setCurrentDate] = useState(new Date())
    const [loading, setLoading] = useState(true)

    useEffect(() => { loadData() }, [currentDate])

    const loadData = async () => {
        try {
            const start = startOfMonth(currentDate)
            const end = endOfMonth(currentDate)
            const [eventsRes, meetingsRes] = await Promise.all([
                calendarAPI.list({ start_date: start.toISOString(), end_date: end.toISOString() }),
                meetingsAPI.list({ from_date: start.toISOString(), to_date: end.toISOString() })
            ])
            setEvents(eventsRes.data || [])
            setMeetings(meetingsRes.data || [])
        } catch (error) { console.error(error) }
        finally { setLoading(false) }
    }

    const handleExport = async () => {
        try {
            const start = startOfMonth(currentDate)
            const end = endOfMonth(currentDate)
            const response = await calendarAPI.exportIcal({ start_date: format(start, 'yyyy-MM-dd'), end_date: format(end, 'yyyy-MM-dd') })
            const blob = new Blob([response.data], { type: 'text/calendar' })
            const url = window.URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = 'bbtf_calendar.ics'
            a.click()
            toast.success('Takvim indirildi')
        } catch (error) { toast.error('Export başarısız') }
    }

    const days = eachDayOfInterval({ start: startOfMonth(currentDate), end: endOfMonth(currentDate) })
    const firstDayOfWeek = startOfMonth(currentDate).getDay()
    const paddingDays = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1

    const getEventsForDay = (day: Date) => {
        const dayEvents = events.filter(e => isSameDay(new Date(e.start_time), day))
        const dayMeetings = meetings.filter(m => isSameDay(new Date(m.meeting_date), day))
        return [...dayEvents, ...dayMeetings.map(m => ({ ...m, ismeeting: true }))]
    }

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div><h1 className="text-2xl font-bold text-white flex items-center gap-2"><CalendarIcon className="w-6 h-6 text-primary-400" />Takvim</h1><p className="text-slate-400">Toplantı ve etkinliklerinizi görüntüleyin</p></div>
                <button onClick={handleExport} className="btn-secondary flex items-center gap-2"><Download className="w-4 h-4" />iCal Export</button>
            </div>

            <div className="glass-card p-6">
                {/* Month Navigation */}
                <div className="flex items-center justify-between mb-6">
                    <button onClick={() => setCurrentDate(subMonths(currentDate, 1))} className="btn-secondary">←</button>
                    <h2 className="text-xl font-bold text-white">{format(currentDate, 'MMMM yyyy', { locale: tr })}</h2>
                    <button onClick={() => setCurrentDate(addMonths(currentDate, 1))} className="btn-secondary">→</button>
                </div>

                {/* Calendar Grid */}
                <div className="grid grid-cols-7 gap-1">
                    {['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map(day => (
                        <div key={day} className="text-center text-sm font-medium text-slate-400 py-2">{day}</div>
                    ))}
                    {Array.from({ length: paddingDays }).map((_, i) => <div key={`pad-${i}`} />)}
                    {days.map(day => {
                        const dayEvents = getEventsForDay(day)
                        const isToday = isSameDay(day, new Date())
                        return (
                            <div key={day.toISOString()} className={`min-h-[80px] p-2 rounded-lg border ${isToday ? 'border-primary-500 bg-primary-500/10' : 'border-slate-700 bg-slate-800/30'}`}>
                                <span className={`text-sm font-medium ${isToday ? 'text-primary-400' : 'text-slate-300'}`}>{format(day, 'd')}</span>
                                <div className="mt-1 space-y-1">
                                    {dayEvents.slice(0, 2).map((e, i) => (
                                        <div key={i} className={`text-xs px-1.5 py-0.5 rounded truncate ${e.ismeeting ? 'bg-purple-500/20 text-purple-400' : 'bg-blue-500/20 text-blue-400'}`}>
                                            {e.title}
                                        </div>
                                    ))}
                                    {dayEvents.length > 2 && <div className="text-xs text-slate-500">+{dayEvents.length - 2} daha</div>}
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>

            {/* Upcoming Events */}
            <div className="glass-card p-6">
                <h3 className="font-semibold text-white mb-4">Bu Ayki Etkinlikler</h3>
                <div className="space-y-2">
                    {meetings.length === 0 && events.length === 0 ? (
                        <p className="text-slate-400 text-sm">Bu ay için planlanmış etkinlik yok</p>
                    ) : (
                        [...meetings, ...events].sort((a, b) => new Date(a.meeting_date || a.start_time).getTime() - new Date(b.meeting_date || b.start_time).getTime()).slice(0, 5).map((e, i) => (
                            <div key={i} className="flex items-center gap-3 p-3 bg-slate-800/50 rounded-lg">
                                <div className={`w-3 h-3 rounded-full ${e.meeting_date ? 'bg-purple-500' : 'bg-blue-500'}`} />
                                <div className="flex-1">
                                    <p className="text-white text-sm font-medium">{e.title}</p>
                                    <p className="text-slate-500 text-xs">{format(new Date(e.meeting_date || e.start_time), 'd MMMM yyyy HH:mm', { locale: tr })}</p>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    )
}
