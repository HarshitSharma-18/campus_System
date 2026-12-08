import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import Navbar from '../components/Navbar'
import { Building2, Briefcase, Users, Bell, Plus, Edit2, TrendingUp, Calendar, CheckCircle, XCircle, Clock, Search, FileSpreadsheet, X } from 'lucide-react'
import * as XLSX from 'xlsx'

const STATUS_CONFIG = {
  applied: { label: 'Applied', color: 'bg-blue-100 text-blue-700' },
  shortlisted: { label: 'Shortlisted', color: 'bg-yellow-100 text-yellow-700' },
  in_interview: { label: 'In Interview', color: 'bg-purple-100 text-purple-700' },
  offered: { label: 'Offered', color: 'bg-green-100 text-green-700' },
  rejected: { label: 'Rejected', color: 'bg-red-100 text-red-700' },
}

export default function AdminDashboard({ profile }) {
  const [tab, setTab] = useState('companies')
  const [companies, setCompanies] = useState([])
  const [drives, setDrives] = useState([])
  const [applications, setApplications] = useState([])
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCompanyForm, setShowCompanyForm] = useState(false)
  const [showDriveForm, setShowDriveForm] = useState(false)
  const [companyForm, setCompanyForm] = useState({ name: '', website: '', tier: 'Tier 2', description: '' })
  const [driveForm, setDriveForm] = useState({ company_id: '', job_title: '', job_description: '', ctc_lpa: '', min_cgpa: 0, max_backlogs: 0, allowed_departments: ['CSE','ECE','MECH','CIVIL','EEE'], deadline: '', venue: '', status: 'upcoming' })
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [appSearchInput, setAppSearchInput] = useState('')
  const [appSearchQuery, setAppSearchQuery] = useState('')
  const [studentSearchInput, setStudentSearchInput] = useState('')
  const [studentSearchQuery, setStudentSearchQuery] = useState('')
  const [showExportModal, setShowExportModal] = useState(false)
  const [exportScope, setExportScope] = useState('all')
  const [exportCompany, setExportCompany] = useState('ALL')
  const [exportDept, setExportDept] = useState('ALL')

  useEffect(() => { loadAll() }, [])

  async function loadAll() {
    setLoading(true)
    const [c, d, a, s] = await Promise.all([
      supabase.from('companies').select('*').order('name'),
      supabase.from('drives').select('*, companies(name)').order('created_at', { ascending: false }),
      supabase.from('applications').select('*, profiles(full_name, email, department), drives(job_title, companies(name))').order('applied_at', { ascending: false }),
      supabase.from('profiles').select('*, student_details!student_details_student_id_fkey(*)').eq('role', 'student').order('full_name'),
    ])
    setCompanies(c.data || [])
    setDrives(d.data || [])
    setApplications(a.data || [])
    setStudents(s.data || [])
    setLoading(false)
  }

  async function saveCompany(e) {
    e.preventDefault(); setSaving(true); setMsg('')
    const { error } = await supabase.from('companies').insert(companyForm)
    if (error) setMsg('Error: ' + error.message)
    else { setMsg('Company added!'); setShowCompanyForm(false); setCompanyForm({ name:'', website:'', tier:'Tier 2', description:'' }); loadAll() }
    setSaving(false)
  }

  async function saveDrive(e) {
    e.preventDefault(); setSaving(true); setMsg('')
    const payload = { ...driveForm, ctc_lpa: driveForm.ctc_lpa ? parseFloat(driveForm.ctc_lpa) : null, min_cgpa: parseFloat(driveForm.min_cgpa), max_backlogs: parseInt(driveForm.max_backlogs), posted_by: profile.id }
    const { error } = await supabase.from('drives').insert(payload)
    if (error) setMsg('Error: ' + error.message)
    else { setMsg('Drive created!'); setShowDriveForm(false); loadAll() }
    setSaving(false)
  }

  async function updateAppStatus(appId, status) {
    await supabase.from('applications').update({ status }).eq('id', appId)
    loadAll()
  }

  function getExportApplications() {
    if (exportScope === 'all') return applications
    return applications.filter(app => {
      const companyMatch = exportCompany === 'ALL' || app.drives?.companies?.name === exportCompany
      const deptMatch = exportDept === 'ALL' || app.profiles?.department === exportDept
      return companyMatch && deptMatch
    })
  }

  function handleExportExcel() {
    const list = getExportApplications()
    const studentMap = new Map(students.map(s => [s.id, s]))

    const rows = list.map(app => {
      const st = studentMap.get(app.student_id)
      const sd = st?.student_details
      return {
        'Student Name': app.profiles?.full_name || app.profiles?.email || '',
        'Email': app.profiles?.email || '',
        'Department / Branch': app.profiles?.department || '',
        'Roll Number': sd?.roll_number || '',
        'Batch Year': sd?.batch_year ?? '',
        'CGPA': sd?.cgpa ?? '',
        '10th %': sd?.tenth_percentage ?? '',
        '12th %': sd?.twelfth_percentage ?? '',
        'Active Backlogs': sd?.active_backlogs ?? '',
        'Company': app.drives?.companies?.name || '',
        'Job Title': app.drives?.job_title || '',
        'Status': STATUS_CONFIG[app.status]?.label || app.status,
        'Applied Date': new Date(app.applied_at).toLocaleDateString('en-IN'),
      }
    })

    const ws = XLSX.utils.json_to_sheet(rows)
    ws['!cols'] = [
      { wch: 22 }, { wch: 26 }, { wch: 18 }, { wch: 16 }, { wch: 12 },
      { wch: 8 }, { wch: 10 }, { wch: 10 }, { wch: 15 },
      { wch: 18 }, { wch: 26 }, { wch: 14 }, { wch: 14 }
    ]
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Applications')

    const parts = ['applications']
    if (exportScope === 'filtered') {
      if (exportCompany !== 'ALL') parts.push(exportCompany.replace(/[^a-z0-9]/gi, '_'))
      if (exportDept !== 'ALL') parts.push(exportDept)
      if (exportCompany === 'ALL' && exportDept === 'ALL') parts.push('all')
    } else {
      parts.push('all')
    }
    XLSX.writeFile(wb, `${parts.join('_')}.xlsx`)
    setShowExportModal(false)
  }

  const TABS = [
    { key: 'companies', label: 'Companies', icon: Building2, count: companies.length },
    { key: 'drives', label: 'Drives', icon: Briefcase, count: drives.length },
    { key: 'applications', label: 'Applications', icon: FileIcon, count: applications.length },
    { key: 'students', label: 'Students', icon: Users, count: students.length },
  ]

  const depts = ['CSE','ECE','MECH','CIVIL','EEE','IT','CHEM']

  function FileIcon(p) { return <svg {...p} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg> }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar profile={profile} />
      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: 'Companies', value: companies.length, color: 'text-blue-600', bg: 'bg-blue-50' },
            { label: 'Active Drives', value: drives.filter(d => d.status !== 'completed').length, color: 'text-indigo-600', bg: 'bg-indigo-50' },
            { label: 'Applications', value: applications.length, color: 'text-purple-600', bg: 'bg-purple-50' },
            { label: 'Offers Made', value: applications.filter(a => a.status === 'offered').length, color: 'text-green-600', bg: 'bg-green-50' },
          ].map(s => (
            <div key={s.label} className={`${s.bg} rounded-xl p-4`}>
              <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
              <div className="text-sm text-gray-600 mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>

        {msg && <div className="mb-4 p-3 bg-green-50 text-green-700 rounded-lg text-sm">{msg}</div>}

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

        {loading ? <div className="text-center py-12 text-gray-400">Loading...</div> : (<>

          {/* Companies */}
          {tab === 'companies' && (
            <div>
              <div className="flex justify-between items-center mb-4">
                <h2 className="font-semibold text-gray-900">All Companies</h2>
                <button onClick={() => setShowCompanyForm(!showCompanyForm)} className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700">
                  <Plus size={16} /> Add Company
                </button>
              </div>
              {showCompanyForm && (
                <form onSubmit={saveCompany} className="bg-white border border-gray-200 rounded-xl p-5 mb-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Company Name *</label>
                    <input required className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500" value={companyForm.name} onChange={e => setCompanyForm({...companyForm, name: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Website</label>
                    <input className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500" value={companyForm.website} onChange={e => setCompanyForm({...companyForm, website: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Tier</label>
                    <select className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500" value={companyForm.tier} onChange={e => setCompanyForm({...companyForm, tier: e.target.value})}>
                      {['Tier 1','Tier 2','Tier 3'].map(t => <option key={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                    <input className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500" value={companyForm.description} onChange={e => setCompanyForm({...companyForm, description: e.target.value})} />
                  </div>
                  <div className="sm:col-span-2 flex gap-2">
                    <button type="submit" disabled={saving} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50">{saving ? 'Saving...' : 'Add Company'}</button>
                    <button type="button" onClick={() => setShowCompanyForm(false)} className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-200">Cancel</button>
                  </div>
                </form>
              )}
              <div className="grid gap-3">
                {companies.map(c => (
                  <div key={c.id} className="bg-white border border-gray-200 rounded-xl p-4 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-900">{c.name}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${c.tier === 'Tier 1' ? 'bg-yellow-100 text-yellow-700' : c.tier === 'Tier 2' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}>{c.tier}</span>
                      </div>
                      {c.description && <p className="text-sm text-gray-500 mt-1">{c.description}</p>}
                      {c.website && <a href={c.website} target="_blank" rel="noopener noreferrer" className="text-xs text-indigo-600 hover:underline">{c.website}</a>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Drives */}
          {tab === 'drives' && (
            <div>
              <div className="flex justify-between items-center mb-4">
                <h2 className="font-semibold text-gray-900">All Drives</h2>
                <button onClick={() => setShowDriveForm(!showDriveForm)} className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700">
                  <Plus size={16} /> Create Drive
                </button>
              </div>
              {showDriveForm && (
                <form onSubmit={saveDrive} className="bg-white border border-gray-200 rounded-xl p-5 mb-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Company *</label>
                    <select required className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500" value={driveForm.company_id} onChange={e => setDriveForm({...driveForm, company_id: e.target.value})}>
                      <option value="">Select Company</option>
                      {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Job Title *</label>
                    <input required className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500" value={driveForm.job_title} onChange={e => setDriveForm({...driveForm, job_title: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">CTC (LPA)</label>
                    <input type="number" step="0.01" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500" value={driveForm.ctc_lpa} onChange={e => setDriveForm({...driveForm, ctc_lpa: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Min CGPA</label>
                    <input type="number" step="0.01" min="0" max="10" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500" value={driveForm.min_cgpa} onChange={e => setDriveForm({...driveForm, min_cgpa: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Max Active Backlogs</label>
                    <input type="number" min="0" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500" value={driveForm.max_backlogs} onChange={e => setDriveForm({...driveForm, max_backlogs: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Application Deadline *</label>
                    <input required type="datetime-local" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500" value={driveForm.deadline} onChange={e => setDriveForm({...driveForm, deadline: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Venue</label>
                    <input className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500" value={driveForm.venue} onChange={e => setDriveForm({...driveForm, venue: e.target.value})} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                    <select className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500" value={driveForm.status} onChange={e => setDriveForm({...driveForm, status: e.target.value})}>
                      {['upcoming','ongoing','completed','cancelled'].map(s => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Allowed Departments</label>
                    <div className="flex flex-wrap gap-2">
                      {depts.map(d => (
                        <label key={d} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border cursor-pointer text-sm ${driveForm.allowed_departments.includes(d) ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-gray-200 text-gray-600'}`}>
                          <input type="checkbox" className="hidden" checked={driveForm.allowed_departments.includes(d)} onChange={e => setDriveForm({...driveForm, allowed_departments: e.target.checked ? [...driveForm.allowed_departments, d] : driveForm.allowed_departments.filter(x => x !== d)})} />
                          {d}
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="sm:col-span-2 flex gap-2">
                    <button type="submit" disabled={saving} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50">{saving ? 'Creating...' : 'Create Drive'}</button>
                    <button type="button" onClick={() => setShowDriveForm(false)} className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-200">Cancel</button>
                  </div>
                </form>
              )}
              <div className="grid gap-3">
                {drives.map(drive => (
                  <div key={drive.id} className="bg-white border border-gray-200 rounded-xl p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-gray-900">{drive.job_title}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${drive.status === 'upcoming' ? 'bg-blue-100 text-blue-700' : drive.status === 'ongoing' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>{drive.status}</span>
                        </div>
                        <div className="flex items-center gap-4 mt-1 text-sm text-gray-500">
                          <span>{drive.companies?.name}</span>
                          {drive.ctc_lpa && <span>₹{drive.ctc_lpa} LPA</span>}
                          <span>Deadline: {new Date(drive.deadline).toLocaleDateString('en-IN')}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Applications */}
          {tab === 'applications' && (() => {
            const q = appSearchQuery.trim().toLowerCase()
            const filteredApps = q
              ? applications.filter(app =>
                  (app.profiles?.full_name || '').toLowerCase().includes(q) ||
                  (app.profiles?.email || '').toLowerCase().includes(q) ||
                  (app.profiles?.department || '').toLowerCase().includes(q) ||
                  (app.drives?.job_title || '').toLowerCase().includes(q) ||
                  (app.drives?.companies?.name || '').toLowerCase().includes(q)
                )
              : applications
            return (
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h2 className="font-semibold text-gray-900">All Applications ({filteredApps.length})</h2>
                  <form onSubmit={e => { e.preventDefault(); setAppSearchQuery(appSearchInput) }} className="flex items-center gap-2">
                    <div className="relative">
                      <Search size={15} className="absolute left-3 top-2.5 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search student, dept, company..."
                        className="border border-gray-300 rounded-lg pl-9 pr-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500 bg-white w-64"
                        value={appSearchInput}
                        onChange={e => { setAppSearchInput(e.target.value); setAppSearchQuery(e.target.value) }}
                      />
                    </div>
                    <button type="submit" className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors">
                      <Search size={14} /> Search
                    </button>
                    {appSearchQuery && (
                      <button type="button" onClick={() => { setAppSearchInput(''); setAppSearchQuery('') }}
                        className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors">
                        Clear
                      </button>
                    )}
                    <button type="button" onClick={() => setShowExportModal(true)}
                      className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors">
                      <FileSpreadsheet size={15} /> Export Excel
                    </button>
                  </form>
                </div>
                <div className="grid gap-3">
                  {filteredApps.length === 0 && (
                    <div className="text-center py-12 text-gray-400 bg-white rounded-xl border border-gray-200">
                      No matching applications found
                    </div>
                  )}
                  {filteredApps.map(app => {
                    const sc = STATUS_CONFIG[app.status] || STATUS_CONFIG.applied
                    return (
                      <div key={app.id} className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-gray-900">{app.profiles?.full_name || app.profiles?.email}</p>
                          <p className="text-sm text-gray-500">{app.drives?.job_title} — {app.drives?.companies?.name}</p>
                          <p className="text-xs text-gray-400">{app.profiles?.department} · Applied {new Date(app.applied_at).toLocaleDateString('en-IN')}</p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${sc.color}`}>{sc.label}</span>
                          <select className="border border-gray-300 rounded-lg px-2 py-1 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                            value={app.status} onChange={e => updateAppStatus(app.id, e.target.value)}>
                            {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                          </select>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })()}

          {/* Students */}
          {tab === 'students' && (() => {
            const q = studentSearchQuery.trim().toLowerCase()
            const filteredStudents = q
              ? students.filter(s =>
                  (s.full_name || '').toLowerCase().includes(q) ||
                  (s.email || '').toLowerCase().includes(q) ||
                  (s.department || '').toLowerCase().includes(q) ||
                  (s.student_details?.roll_number || '').toLowerCase().includes(q)
                )
              : students
            return (
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h2 className="font-semibold text-gray-900">All Students ({filteredStudents.length})</h2>
                  <form onSubmit={e => { e.preventDefault(); setStudentSearchQuery(studentSearchInput) }} className="flex items-center gap-2">
                    <div className="relative">
                      <Search size={15} className="absolute left-3 top-2.5 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search name, roll no, dept..."
                        className="border border-gray-300 rounded-lg pl-9 pr-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500 bg-white w-64"
                        value={studentSearchInput}
                        onChange={e => { setStudentSearchInput(e.target.value); setStudentSearchQuery(e.target.value) }}
                      />
                    </div>
                    <button type="submit" className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors">
                      <Search size={14} /> Search
                    </button>
                    {studentSearchQuery && (
                      <button type="button" onClick={() => { setStudentSearchInput(''); setStudentSearchQuery('') }}
                        className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors">
                        Clear
                      </button>
                    )}
                  </form>
                </div>
                <div className="grid gap-3">
                  {filteredStudents.length === 0 && (
                    <div className="text-center py-12 text-gray-400 bg-white rounded-xl border border-gray-200">
                      No matching students found
                    </div>
                  )}
                  {filteredStudents.map(s => (
                    <div key={s.id} className="bg-white border border-gray-200 rounded-xl p-4 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-gray-900">{s.full_name || s.email}</p>
                        <p className="text-sm text-gray-500">{s.department} · {s.email}</p>
                        {s.student_details && (
                          <p className="text-xs text-gray-400 mt-1">CGPA: {s.student_details.cgpa} · Backlogs: {s.student_details.active_backlogs} · Roll: {s.student_details.roll_number}</p>
                        )}
                      </div>
                      <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${s.student_details?.is_verified ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                        {s.student_details?.is_verified ? '✓ Verified' : 'Pending'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )
          })()}
        </>)}
      </div>

      {showExportModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <FileSpreadsheet size={20} className="text-green-600" /> Export Applications to Excel
              </h3>
              <button type="button" onClick={() => setShowExportModal(false)} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Which applications do you want to export?</label>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setExportScope('all')}
                    className={`py-2 px-3 rounded-lg text-sm font-medium border transition-all ${exportScope === 'all' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                    All Applications
                  </button>
                  <button type="button" onClick={() => setExportScope('filtered')}
                    className={`py-2 px-3 rounded-lg text-sm font-medium border transition-all ${exportScope === 'filtered' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                    By Company / Branch
                  </button>
                </div>
              </div>

              {exportScope === 'filtered' && (
                <div className="space-y-3 bg-gray-50 p-4 rounded-xl border border-gray-200">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Company</label>
                    <select className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white outline-none focus:ring-2 focus:ring-indigo-500"
                      value={exportCompany} onChange={e => setExportCompany(e.target.value)}>
                      <option value="ALL">All Companies</option>
                      {companies.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Department / Branch</label>
                    <select className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white outline-none focus:ring-2 focus:ring-indigo-500"
                      value={exportDept} onChange={e => setExportDept(e.target.value)}>
                      <option value="ALL">All Departments / Branches</option>
                      {depts.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                </div>
              )}

              <div className="text-xs text-gray-500 bg-blue-50 text-blue-700 px-3 py-2 rounded-lg">
                Matching applications to export: <strong>{getExportApplications().length}</strong>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowExportModal(false)}
                  className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium">
                  Cancel
                </button>
                <button type="button" onClick={handleExportExcel} disabled={getExportApplications().length === 0}
                  className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-50">
                  <FileSpreadsheet size={16} /> Download Excel (.xlsx)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

