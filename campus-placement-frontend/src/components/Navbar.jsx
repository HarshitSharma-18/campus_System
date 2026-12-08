import { GraduationCap, LogOut, User } from 'lucide-react'
import { supabase } from '../lib/supabase'

export default function Navbar({ profile }) {
  const roleColors = {
    student: 'bg-blue-100 text-blue-700',
    faculty: 'bg-green-100 text-green-700',
    tnp_admin: 'bg-purple-100 text-purple-700',
  }
  const roleLabels = { student: 'Student', faculty: 'Faculty', tnp_admin: 'TNP Admin' }

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-50 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 rounded-xl p-2">
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-bold text-gray-900 text-lg">Campus Placement</span>
              <span className="hidden sm:inline text-gray-400 text-sm ml-2">Management System</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-1.5">
              <User size={15} className="text-gray-500" />
              <span className="text-sm font-medium text-gray-700">{profile?.full_name || profile?.email}</span>
            </div>
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${roleColors[profile?.role]}`}>
              {roleLabels[profile?.role]}
            </span>
            <button onClick={() => supabase.auth.signOut()}
              className="flex items-center gap-1.5 text-sm text-gray-600 hover:text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors">
              <LogOut size={16} />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </div>
    </nav>
  )
}

