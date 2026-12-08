import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import Navbar from '../components/Navbar'
import { Briefcase, FileText, Bell, User, ChevronRight, Calendar, Building2, TrendingUp, CheckCircle, Clock, XCircle, Award } from 'lucide-react'

const STATUS_CONFIG = {
  applied: { label: 'Applied', color: 'bg-blue-100 text-blue-700', icon: Clock },
  shortlisted: { label: 'Shortlisted', color: 'bg-yellow-100 text-yellow-700', icon: TrendingUp },
  in_interview: { label: 'In Interview', color: 'bg-purple-100 text-purple-700', icon: Briefcase },
  offered: { label: 'Offered 🎉', color: 'bg-green-100 text-green-700', icon: Award },
  rejected: { label: 'Rejected', color: 'bg-red-100 text-red-700', icon: XCircle },
}

const DEPARTMENTS = ['CSE', 'ECE', 'MECH', 'CIVIL', 'EEE', 'IT', 'CHEM']

export default function StudentDashboard({ profile, onProfileUpdated }) {
  const [tab, setTab] = useState('drives')
  const [drives, setDrives] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [applications, setApplications] = useState([])
  const [notices, setNotices] = useState([])
  const [studentDetails, setStudentDetails] = useState(null)
  const [loading, setLoading] = useState(true)
  const [applying, setApplying] = useState(null)
  const [applyMsg, setApplyMsg] = useState({})
  const [detailForm, setDetailForm] = useState({ roll_number:'', department: profile?.department || '', batch_year:'', cgpa:'', tenth_percentage:'', twelfth_percentage:'', active_backlogs:0, cleared_backlogs:0 })
  const [savingDetails, setSavingDetails] = useState(false)
  const [isEditingDetails, setIsEditingDetails] = useState(false)
  const [detailMsg, setDetailMsg] = useState(null)

  useEffect(() => {
    if (profile?.id) loadAll()
    else setLoading(false)
  }, [profile?.id])

  async function loadAll() {
    if (!profile?.id) { setLoading(false); return }
    setLoading(true)
    try {
      const [d, a, n, s] = await Promise.all([
        supabase.from('drives').select('*, companies(name, tier, logo_url)').in('status', ['upcoming', 'ongoing']).order('deadline'),
        supabase.from('applications').select('*, drives(job_title, status, companies(name))').eq('student_id', profile.id).order('applied_at', { ascending: false }),
        supabase.from('notices').select('*').or('target_role.eq.all,target_role.eq.student').order('created_at', { ascending: false }).limit(10),
        supabase.from('student_details').select('*').eq('student_id', profile.id).maybeSingle(),
      ])
      setDrives(d.data || [])
      setApplications(a.data || [])
      setNotices(n.data || [])
      setStudentDetails(s.data || null)
      if (s.data) setDetailForm({ ...s.data, department: profile?.department || '' })
      else setDetailForm(prev => ({ ...prev, department: profile?.department || '' }))
    } finally {
      setLoading(false)
    }
  }

  const appliedDriveIds = new Set(applications.map(a => a.drive_id))

  async function applyToDrive(drive) {
    setApplying(drive.id)
    setApplyMsg({})
    const { error } = await supabase.from('applications').insert({ drive_id: drive.id, student_id: profile.id })
    if (error) setApplyMsg({ [drive.id]: { type: 'error', text: error.message.replace('Application blocked: ', '') } })
    else { setApplyMsg({ [drive.id]: { type: 'success', text: 'Applied successfully! 🎉' } }); loadAll() }
    setApplying(null)
  }

  async function saveStudentDetails(e) {
    e.preventDefault()
    setSavingDetails(true)
    setDetailMsg(null)
    const payload = {
      student_id: profile.id,
      roll_number: detailForm.roll_number?.trim(),
      batch_year: parseInt(detailForm.batch_year, 10),
      cgpa: parseFloat(detailForm.cgpa),
      tenth_percentage: parseFloat(detailForm.tenth_percentage),
      twelfth_percentage: parseFloat(detailForm.twelfth_percentage),
      active_backlogs: parseInt(detailForm.active_backlogs ?? 0, 10),
      cleared_backlogs: parseInt(detailForm.cleared_backlogs ?? 0, 10),
    }
    let errorMsg = null
    if (studentDetails?.is_verified) {
      // Verified profiles require backend service-role update and reset verification for faculty review
      try {
        const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5001'
        const res = await fetch(`${apiBase}/api/students/${profile.id}/details`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, department: detailForm.department }),
        })
        const json = await res.json()
        if (!res.ok || !json.success) errorMsg = json.error || 'Failed to update details'
      } catch (err) {
        errorMsg = err.message
      }
    } else {
      const { error } = studentDetails
        ? await supabase.from('student_details').update(payload).eq('student_id', profile.id)
        : await supabase.from('student_details').insert(payload)
      if (error) errorMsg = error.message
      else if (detailForm.department && detailForm.department !== profile?.department) {
        await supabase.from('profiles').update({ department: detailForm.department }).eq('id', profile.id)
      }
    }

    if (errorMsg) {
      setDetailMsg({ type: 'error', text: errorMsg })
    } else {
      onProfileUpdated?.()
      setIsEditingDetails(false)
      setDetailMsg({ type: 'success', text: 'Academic details saved and sent to faculty for verification!' })
      await loadAll()
    }
    setSavingDetails(false)
  }

  const TABS = [
    { key: 'drives', label: 'Open Drives', icon: Briefcase, count: drives.length },
    { key: 'applications', label: 'My Applications', icon: FileText, count: applications.length },
    { key: 'notices', label: 'Notices', icon: Bell, count: notices.length },
    { key: 'profile', label: 'My Profile', icon: User },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar profile={profile} />
      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: 'Open Drives', value: drives.length, color: 'text-indigo-600', bg: 'bg-indigo-50' },
            { label: 'Applied', value: applications.length, color: 'text-blue-600', bg: 'bg-blue-50' },
            { label: 'Shortlisted', value: applications.filter(a => a.status === 'shortlisted').length, color: 'text-yellow-600', bg: 'bg-yellow-50' },
            { label: 'Offers', value: applications.filter(a => a.status === 'offered').length, color: 'text-green-600', bg: 'bg-green-50' },
          ].map(s => (
            <div key={s.label} className={`${s.bg} rounded-xl p-4`}>
              <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
              <div className="text-sm text-gray-600 mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>

        {/* Profile verification banner */}
        {!studentDetails?.is_verified && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-6 flex items-center gap-3">
            <Clock className="text-yellow-600 shrink-0" size={20} />
            <div>
              <p className="font-medium text-yellow-800">Profile pending verification</p>
              <p className="text-sm text-yellow-700">Faculty needs to verify your academic details before you can apply to drives.</p>
            </div>
          </div>
        )}

        {studentDetails?.is_verified && (
          <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-6 flex items-center gap-3">
            <CheckCircle className="text-green-600 shrink-0" size={20} />
            <p className="font-medium text-green-800">Profile verified ✓ — You can apply to drives!</p>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 bg-white rounded-xl shadow-sm border border-gray-200 p-1 mb-6 overflow-x-auto">
          {TABS.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${tab === t.key ? 'bg-indigo-600 text-white shadow' : 'text-gray-600 hover:bg-gray-100'}`}>
              <t.icon size={16} />
              {t.label}
              {t.count !== undefined && <span className={`text-xs rounded-full px-1.5 py-0.5 ${tab === t.key ? 'bg-indigo-500' : 'bg-gray-200 text-gray-600'}`}>{t.count}</span>}
            </button>
          ))}
        </div>

        {loading ? <div className="text-center py-12 text-gray-400">Loading...</div> : (
          <>
            {/* Drives */}
            {tab === 'drives' && (
              <div className="grid gap-4">
                {drives.length === 0 && <div className="text-center py-16 text-gray-400 bg-white rounded-xl">No open drives at the moment</div>}
                {drives.map(drive => (
                  <div key={drive.id} className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-md transition-shadow">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <Building2 size={16} className="text-gray-400" />
                          <span className="text-sm text-gray-500 font-medium">{drive.companies?.name}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${drive.companies?.tier === 'Tier 1' ? 'bg-yellow-100 text-yellow-700' : drive.companies?.tier === 'Tier 2' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}>{drive.companies?.tier}</span>
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900">{drive.job_title}</h3>
                        <div className="flex flex-wrap gap-4 mt-3 text-sm text-gray-600">
                          {drive.ctc_lpa && <span className="flex items-center gap-1"><TrendingUp size={14} className="text-green-500" /> ₹{drive.ctc_lpa} LPA</span>}
                          <span className="flex items-center gap-1"><TrendingUp size={14} className="text-blue-500" /> Min CGPA: {drive.min_cgpa}</span>
                          <span className="flex items-center gap-1"><Calendar size={14} className="text-orange-500" /> Deadline: {new Date(drive.deadline).toLocaleDateString('en-IN')}</span>
                        </div>
                        <div className="flex flex-wrap gap-1 mt-3">
                          {drive.allowed_departments?.map(d => <span key={d} className="bg-gray-100 text-gray-700 text-xs px-2 py-0.5 rounded">{d}</span>)}
                        </div>
                        {applyMsg[drive.id] && (
                          <div className={`mt-3 text-sm p-2 rounded-lg ${applyMsg[drive.id].type === 'error' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-700'}`}>
                            {applyMsg[drive.id].text}
                          </div>
                        )}
                      </div>
                      <div>
                        {appliedDriveIds.has(drive.id) ? (
                          <span className="flex items-center gap-1.5 text-green-600 bg-green-50 px-4 py-2 rounded-lg text-sm font-medium">
                            <CheckCircle size={16} /> Applied
                          </span>
                        ) : (
                          <button onClick={() => applyToDrive(drive)} disabled={applying === drive.id}
                            className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50">
                            {applying === drive.id ? 'Applying...' : <><span>Apply Now</span><ChevronRight size={16} /></>}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Applications */}
            {tab === 'applications' && (
              <div className="grid gap-4">
                {applications.length === 0 && <div className="text-center py-16 text-gray-400 bg-white rounded-xl">No applications yet — browse open drives!</div>}
                {applications.map(app => {
                  const sc = STATUS_CONFIG[app.status] || STATUS_CONFIG.applied
                  return (
                    <div key={app.id} className="bg-white rounded-xl border border-gray-200 p-5 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-gray-900">{app.drives?.job_title}</p>
                        <p className="text-sm text-gray-500 mt-0.5">{app.drives?.companies?.name}</p>
                        <p className="text-xs text-gray-400 mt-1">Applied: {new Date(app.applied_at).toLocaleDateString('en-IN')}</p>
                      </div>
                      <span className={`flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-full ${sc.color}`}>
                        <sc.icon size={14} /> {sc.label}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Notices */}
            {tab === 'notices' && (
              <div className="grid gap-3">
                {notices.length === 0 && <div className="text-center py-16 text-gray-400 bg-white rounded-xl">No notices</div>}
                {notices.map(notice => (
                  <div key={notice.id} className={`bg-white rounded-xl border p-5 ${notice.is_pinned ? 'border-indigo-300 bg-indigo-50' : 'border-gray-200'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        {notice.is_pinned && <span className="text-xs font-semibold text-indigo-600 bg-indigo-100 px-2 py-0.5 rounded mb-2 inline-block">📌 Pinned</span>}
                        <h3 className="font-semibold text-gray-900">{notice.title}</h3>
                        <p className="text-sm text-gray-600 mt-1">{notice.content}</p>
                      </div>
                      <span className="text-xs text-gray-400 shrink-0">{new Date(notice.created_at).toLocaleDateString('en-IN')}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Profile */}
            {tab === 'profile' && (
              <div className="bg-white rounded-xl border border-gray-200 p-6 max-w-2xl">
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-lg font-semibold text-gray-900">Academic Details</h2>
                  {studentDetails && !isEditingDetails && (
                    <button type="button" onClick={() => { setIsEditingDetails(true); setDetailMsg(null) }}
                      className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors">
                      Edit Details
                    </button>
                  )}
                </div>
                {detailMsg && (
                  <div className={`mb-4 text-sm p-3 rounded-lg ${detailMsg.type === 'error' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-700'}`}>
                    {detailMsg.text}
                  </div>
                )}
                <form onSubmit={saveStudentDetails} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
                    <select
                      className={`w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 outline-none text-sm bg-white ${studentDetails && !isEditingDetails ? 'bg-gray-50 text-gray-600 cursor-not-allowed' : ''}`}
                      value={detailForm.department || ''}
                      onChange={e => setDetailForm({ ...detailForm, department: e.target.value })}
                      disabled={Boolean(studentDetails && !isEditingDetails)}
                      required>
                      <option value="">Select Department</option>
                      {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                  {[
                    { key: 'roll_number', label: 'Roll Number', type: 'text', placeholder: '21CSE001' },
                    { key: 'batch_year', label: 'Batch Year', type: 'number', placeholder: '2025' },
                    { key: 'cgpa', label: 'CGPA (0-10)', type: 'number', placeholder: '8.5', step: '0.01' },
                    { key: 'tenth_percentage', label: '10th % (0-100)', type: 'number', placeholder: '90.5', step: '0.01' },
                    { key: 'twelfth_percentage', label: '12th % (0-100)', type: 'number', placeholder: '88.0', step: '0.01' },
                    { key: 'active_backlogs', label: 'Active Backlogs', type: 'number', placeholder: '0' },
                    { key: 'cleared_backlogs', label: 'Cleared Backlogs', type: 'number', placeholder: '0' },
                  ].map(f => {
                    const isLocked = Boolean(studentDetails && !isEditingDetails)
                    return (
                      <div key={f.key}>
                        <label className="block text-sm font-medium text-gray-700 mb-1">{f.label}</label>
                        <input type={f.type} step={f.step} placeholder={f.placeholder}
                          className={`w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 outline-none text-sm ${isLocked ? 'bg-gray-50 text-gray-600 cursor-not-allowed' : ''}`}
                          value={detailForm[f.key] ?? ''} onChange={e => setDetailForm({ ...detailForm, [f.key]: e.target.value })}
                          disabled={isLocked} required />
                      </div>
                    )
                  })}
                  {(!studentDetails || isEditingDetails) && (
                    <div className="sm:col-span-2 flex items-center gap-3">
                      <button type="submit" disabled={savingDetails}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50">
                        {savingDetails ? 'Saving...' : studentDetails ? 'Save Changes' : 'Save Details'}
                      </button>
                      {isEditingDetails && (
                        <button type="button" onClick={() => { setIsEditingDetails(false); setDetailForm({ ...studentDetails, department: profile?.department || '' }); setDetailMsg(null) }}
                          className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium transition-colors">
                          Cancel
                        </button>
                      )}
                    </div>
                  )}
                  {studentDetails && !studentDetails.is_verified && !isEditingDetails && (
                    <div className="sm:col-span-2 text-sm text-yellow-700 flex items-center gap-2 bg-yellow-50 p-3 rounded-lg">
                      <Clock size={16} /> Details submitted and locked for faculty verification. Click "Edit Details" if you need to make changes.
                    </div>
                  )}
                  {studentDetails?.is_verified && !isEditingDetails && (
                    <div className="sm:col-span-2 text-sm text-green-600 flex items-center gap-2 bg-green-50 p-3 rounded-lg">
                      <CheckCircle size={16} /> Your profile is verified and locked — click "Edit Details" if you need to update and re-verify.
                    </div>
                  )}
                </form>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

