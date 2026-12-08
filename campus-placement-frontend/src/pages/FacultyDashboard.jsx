import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import Navbar from '../components/Navbar'
import { Users, Bell, CheckCircle, Clock, Plus } from 'lucide-react'

export default function FacultyDashboard({ profile }) {
  const [tab, setTab] = useState('students')
  const [students, setStudents] = useState([])
  const [notices, setNotices] = useState([])
  const [loading, setLoading] = useState(true)
  const [verifying, setVerifying] = useState(null)
  const [noticeForm, setNoticeForm] = useState({ title: '', content: '', target_role: 'all', is_pinned: false })
  const [showNoticeForm, setShowNoticeForm] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => { loadAll() }, [])

  async function loadAll() {
    setLoading(true)
    try {
      const [s, n] = await Promise.all([
        supabase.from('profiles').select('*, student_details!student_details_student_id_fkey(*)').eq('role', 'student').order('full_name'),
        supabase.from('notices').select('*').order('created_at', { ascending: false }),
      ])
      setStudents(s.data || [])
      setNotices(n.data || [])
    } finally {
      setLoading(false)
    }
  }

  async function verifyStudent(studentId) {
    setVerifying(studentId)
    await supabase.from('student_details').update({ is_verified: true, verified_by: profile.id, verified_at: new Date().toISOString() }).eq('student_id', studentId)
    loadAll()
    setVerifying(null)
  }

  async function postNotice(e) {
    e.preventDefault(); setSaving(true)
    await supabase.from('notices').insert({ ...noticeForm, posted_by: profile.id })
    setShowNoticeForm(false)
    setNoticeForm({ title: '', content: '', target_role: 'all', is_pinned: false })
    loadAll(); setSaving(false)
  }

  const unverified = students.filter(s => s.student_details && !s.student_details.is_verified)
  const verified = students.filter(s => s.student_details?.is_verified)
  const notSubmitted = students.filter(s => !s.student_details)

  function renderAcademicDetails(details) {
    if (!details) return null
    return (
      <div className="flex flex-wrap gap-3 mt-2 text-xs text-gray-600 bg-gray-50 rounded-lg p-2.5">
        <span>Roll: <strong>{details.roll_number}</strong></span>
        <span>Batch: <strong>{details.batch_year}</strong></span>
        <span>CGPA: <strong>{details.cgpa}</strong></span>
        <span>10th: <strong>{details.tenth_percentage}%</strong></span>
        <span>12th: <strong>{details.twelfth_percentage}%</strong></span>
        <span>Active Backlogs: <strong>{details.active_backlogs}</strong></span>
        <span>Cleared Backlogs: <strong>{details.cleared_backlogs}</strong></span>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar profile={profile} />
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid grid-cols-3 gap-4 mb-6">
          {[
            { label: 'Total Students', value: students.length, bg: 'bg-blue-50', color: 'text-blue-600' },
            { label: 'Pending Verification', value: unverified.length, bg: 'bg-yellow-50', color: 'text-yellow-600' },
            { label: 'Verified', value: verified.length, bg: 'bg-green-50', color: 'text-green-600' },
          ].map(s => (
            <div key={s.label} className={`${s.bg} rounded-xl p-4`}>
              <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
              <div className="text-sm text-gray-600">{s.label}</div>
            </div>
          ))}
        </div>

        <div className="flex gap-1 bg-white rounded-xl shadow-sm border border-gray-200 p-1 mb-6">
          {[
            { key: 'students', label: 'Students', icon: Users },
            { key: 'notices', label: 'Notices', icon: Bell },
          ].map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === t.key ? 'bg-indigo-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
              <t.icon size={16} /> {t.label}
            </button>
          ))}
        </div>

        {loading ? <div className="text-center py-12 text-gray-400">Loading...</div> : (<>

          {tab === 'students' && (
            <div>
              {unverified.length > 0 && (
                <div className="mb-6">
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2"><Clock size={16} className="text-yellow-500" /> Pending Verification ({unverified.length})</h3>
                  <div className="grid gap-3">
                    {unverified.map(s => (
                      <div key={s.id} className="bg-white border border-yellow-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-gray-900">{s.full_name || s.email}</p>
                          <p className="text-sm text-gray-500">{s.department || 'No Dept'} · {s.email}</p>
                          {renderAcademicDetails(s.student_details)}
                        </div>
                        <button onClick={() => verifyStudent(s.id)} disabled={verifying === s.id}
                          className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 shrink-0">
                          <CheckCircle size={16} /> {verifying === s.id ? 'Verifying...' : 'Verify Student'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {verified.length > 0 && (
                <div className="mb-6">
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2"><CheckCircle size={16} className="text-green-500" /> Verified Students ({verified.length})</h3>
                  <div className="grid gap-3">
                    {verified.map(s => (
                      <div key={s.id} className="bg-white border border-green-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-gray-900">{s.full_name || s.email}</p>
                          <p className="text-sm text-gray-500">{s.department || 'No Dept'} · {s.email}</p>
                          {renderAcademicDetails(s.student_details)}
                        </div>
                        <span className="text-xs font-medium text-green-700 bg-green-100 px-2.5 py-1 rounded-full shrink-0">✓ Verified</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {notSubmitted.length > 0 && (
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2"><Users size={16} className="text-gray-400" /> Details Not Submitted ({notSubmitted.length})</h3>
                  <div className="grid gap-2">
                    {notSubmitted.map(s => (
                      <div key={s.id} className="bg-white border border-gray-200 rounded-xl p-4 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-gray-900">{s.full_name || s.email}</p>
                          <p className="text-sm text-gray-500">{s.department || 'No Dept'} · {s.email}</p>
                        </div>
                        <span className="text-xs font-medium text-gray-600 bg-gray-100 px-2.5 py-1 rounded-full shrink-0">Awaiting Details</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'notices' && (
            <div>
              <div className="flex justify-between items-center mb-4">
                <h2 className="font-semibold text-gray-900">Notices</h2>
                <button onClick={() => setShowNoticeForm(!showNoticeForm)} className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700">
                  <Plus size={16} /> Post Notice
                </button>
              </div>
              {showNoticeForm && (
                <form onSubmit={postNotice} className="bg-white border border-gray-200 rounded-xl p-5 mb-4 grid gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                    <input required className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500" value={noticeForm.title} onChange={e => setNoticeForm({...noticeForm, title: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Content *</label>
                    <textarea required rows={3} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 resize-none" value={noticeForm.content} onChange={e => setNoticeForm({...noticeForm, content: e.target.value})} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Target Role</label>
                      <select className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500" value={noticeForm.target_role} onChange={e => setNoticeForm({...noticeForm, target_role: e.target.value})}>
                        {['all','student','faculty','tnp_admin'].map(r => <option key={r}>{r}</option>)}
                      </select>
                    </div>
                    <div className="flex items-center gap-2 mt-5">
                      <input type="checkbox" id="pinned" checked={noticeForm.is_pinned} onChange={e => setNoticeForm({...noticeForm, is_pinned: e.target.checked})} className="text-indigo-600" />
                      <label htmlFor="pinned" className="text-sm text-gray-700">Pin this notice</label>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" disabled={saving} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50">{saving ? 'Posting...' : 'Post Notice'}</button>
                    <button type="button" onClick={() => setShowNoticeForm(false)} className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-200">Cancel</button>
                  </div>
                </form>
              )}
              <div className="grid gap-3">
                {notices.map(notice => (
                  <div key={notice.id} className={`bg-white border rounded-xl p-4 ${notice.is_pinned ? 'border-indigo-300' : 'border-gray-200'}`}>
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        {notice.is_pinned && <span className="text-xs font-semibold text-indigo-600 bg-indigo-100 px-2 py-0.5 rounded mb-1 inline-block">📌 Pinned</span>}
                        <h3 className="font-semibold text-gray-900">{notice.title}</h3>
                        <p className="text-sm text-gray-600 mt-1">{notice.content}</p>
                      </div>
                      <span className="text-xs text-gray-400 shrink-0">{new Date(notice.created_at).toLocaleDateString('en-IN')}</span>
                    </div>
                    <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded mt-2 inline-block">→ {notice.target_role}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>)}
      </div>
    </div>
  )
}

