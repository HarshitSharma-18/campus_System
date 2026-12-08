import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import AuthPage from './pages/AuthPage'
import StudentDashboard from './pages/StudentDashboard'
import AdminDashboard from './pages/AdminDashboard'
import FacultyDashboard from './pages/FacultyDashboard'

export default function App() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session) fetchProfile(session.user)
      else setLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      if (session) fetchProfile(session.user)
      else { setProfile(null); setLoading(false) }
    })
    return () => subscription.unsubscribe()
  }, [])

  async function fetchProfile(user) {
    setLoading(true)
    try {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
      if (data) {
        setProfile(data)
      } else {
        // Fallback: sync profile via backend if auth user exists without a profiles row
        const meta = user.user_metadata || {}
        const fallback = {
          id: user.id,
          email: user.email,
          full_name: meta.full_name || user.email?.split('@')[0] || 'User',
          role: meta.role || 'student',
          department: meta.department || null,
        }
        try {
          const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5001'
          const res = await fetch(`${apiBase}/api/profiles/sync`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: user.id }),
          })
          const json = await res.json()
          setProfile(json?.data || fallback)
        } catch {
          setProfile(fallback)
        }
      }
    } catch {
      setProfile(null)
    } finally {
      setLoading(false)
    }
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="text-center">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-indigo-600 mx-auto mb-4"></div>
        <p className="text-indigo-600 font-medium">Loading Campus Placement System...</p>
      </div>
    </div>
  )

  if (!session) return <AuthPage />

  if (profile?.role === 'tnp_admin') return <AdminDashboard profile={profile} />
  if (profile?.role === 'faculty') return <FacultyDashboard profile={profile} />
  return <StudentDashboard profile={profile} onProfileUpdated={() => session?.user && fetchProfile(session.user)} />
}
