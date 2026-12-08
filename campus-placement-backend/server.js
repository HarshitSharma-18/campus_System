import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import morgan from 'morgan';
import WebSocket from 'ws';
import { createClient } from '@supabase/supabase-js';

globalThis.WebSocket = WebSocket;
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Initialize Supabase Client
const supabaseUrl = process.env.SUPABASE_URL || 'https://qmturbsrhoifplupnbzx.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

export const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Middleware
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// ─────────────────────────────────────────────────────────────
// 1. Health & Root Documentation Endpoint
// ─────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    message: '🎓 Campus Placement Management API is running!',
    status: 'online',
    version: '1.0.0',
    database: 'Supabase PostgreSQL (Live)',
    endpoints: {
      health: 'GET /api/health',
      companies: {
        list: 'GET /api/companies',
        create: 'POST /api/companies',
        getOne: 'GET /api/companies/:id'
      },
      drives: {
        list: 'GET /api/drives',
        create: 'POST /api/drives',
        getOne: 'GET /api/drives/:id'
      },
      applications: {
        list: 'GET /api/applications',
        create: 'POST /api/applications',
        updateStatus: 'PATCH /api/applications/:id/status'
      },
      students: {
        list: 'GET /api/students',
        getOne: 'GET /api/students/:id',
        updateDetails: 'POST /api/students/:id/details',
        verify: 'PATCH /api/students/:id/verify'
      },
      notices: {
        list: 'GET /api/notices',
        create: 'POST /api/notices'
      },
      eligibility: {
        check: 'POST /api/eligibility/check'
      }
    }
  });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Sync missing profile row for an existing Supabase Auth user
app.post('/api/profiles/sync', async (req, res) => {
  try {
    const { id } = req.body;
    if (!id) return res.status(400).json({ success: false, error: 'id is required' });

    const { data: authData, error: authErr } = await supabase.auth.admin.getUserById(id);
    if (authErr || !authData?.user) {
      return res.status(404).json({ success: false, error: 'Auth user not found' });
    }

    const user = authData.user;
    const meta = user.user_metadata || {};
    const profileRow = {
      id: user.id,
      email: user.email,
      full_name: meta.full_name || user.email?.split('@')[0] || 'User',
      role: meta.role || 'student',
      department: meta.department || null,
    };

    const { data, error } = await supabase
      .from('profiles')
      .upsert(profileRow, { onConflict: 'id' })
      .select()
      .single();

    if (error) throw error;
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────
// 2. Companies Endpoints
// ─────────────────────────────────────────────────────────────
app.get('/api/companies', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('companies')
      .select('*')
      .order('name');
    if (error) throw error;
    res.json({ success: true, count: data.length, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/companies/:id', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('companies')
      .select('*, drives(*)')
      .eq('id', req.params.id)
      .single();
    if (error) return res.status(404).json({ success: false, error: 'Company not found' });
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/companies', async (req, res) => {
  try {
    const { name, website, tier, description, logo_url } = req.body;
    if (!name) return res.status(400).json({ success: false, error: 'Company name is required' });

    const { data, error } = await supabase
      .from('companies')
      .insert([{ name, website, tier: tier || 'Tier 3', description, logo_url }])
      .select()
      .single();
    if (error) throw error;
    res.status(201).json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────
// 3. Drives Endpoints
// ─────────────────────────────────────────────────────────────
app.get('/api/drives', async (req, res) => {
  try {
    const { status, dept } = req.query;
    let query = supabase
      .from('drives')
      .select('*, companies(name, tier, logo_url, website)')
      .order('deadline', { ascending: true });

    if (status) query = query.eq('status', status);
    if (dept) query = query.contains('allowed_departments', [dept]);

    const { data, error } = await query;
    if (error) throw error;
    res.json({ success: true, count: data.length, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/drives/:id', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('drives')
      .select('*, companies(*), drive_rounds(*)')
      .eq('id', req.params.id)
      .single();
    if (error) return res.status(404).json({ success: false, error: 'Drive not found' });
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/drives', async (req, res) => {
  try {
    const {
      company_id, job_title, job_description, ctc_lpa,
      min_cgpa, max_backlogs, allowed_departments,
      drive_date, deadline, venue, status, posted_by
    } = req.body;

    if (!company_id || !job_title || !deadline) {
      return res.status(400).json({ success: false, error: 'company_id, job_title, and deadline are required' });
    }

    const { data, error } = await supabase
      .from('drives')
      .insert([{
        company_id,
        job_title,
        job_description,
        ctc_lpa: ctc_lpa ? parseFloat(ctc_lpa) : null,
        min_cgpa: min_cgpa ? parseFloat(min_cgpa) : 0.0,
        max_backlogs: max_backlogs ? parseInt(max_backlogs) : 0,
        allowed_departments: allowed_departments || ['CSE', 'ECE', 'MECH', 'CIVIL', 'EEE'],
        drive_date,
        deadline,
        venue,
        status: status || 'upcoming',
        posted_by
      }])
      .select('*, companies(name)')
      .single();

    if (error) throw error;
    res.status(201).json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────
// 4. Applications Endpoints
// ─────────────────────────────────────────────────────────────
app.get('/api/applications', async (req, res) => {
  try {
    const { student_id, drive_id, status } = req.query;
    let query = supabase
      .from('applications')
      .select('*, profiles(full_name, email, department), drives(job_title, ctc_lpa, status, companies(name))')
      .order('applied_at', { ascending: false });

    if (student_id) query = query.eq('student_id', student_id);
    if (drive_id) query = query.eq('drive_id', drive_id);
    if (status) query = query.eq('status', status);

    const { data, error } = await query;
    if (error) throw error;
    res.json({ success: true, count: data.length, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/applications', async (req, res) => {
  try {
    const { drive_id, student_id } = req.body;
    if (!drive_id || !student_id) {
      return res.status(400).json({ success: false, error: 'drive_id and student_id are required' });
    }

    const { data, error } = await supabase
      .from('applications')
      .insert([{ drive_id, student_id, status: 'applied' }])
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ success: true, data });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

app.patch('/api/applications/:id/status', async (req, res) => {
  try {
    const { status, notes } = req.body;
    if (!status) return res.status(400).json({ success: false, error: 'status is required' });

    const updatePayload = { status, updated_at: new Date().toISOString() };
    if (notes !== undefined) updatePayload.notes = notes;

    const { data, error } = await supabase
      .from('applications')
      .update(updatePayload)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────
// 5. Students Endpoints
// ─────────────────────────────────────────────────────────────
app.get('/api/students', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*, student_details!student_details_student_id_fkey(*)')
      .eq('role', 'student')
      .order('full_name');

    if (error) throw error;
    res.json({ success: true, count: data.length, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/students/:id', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*, student_details!student_details_student_id_fkey(*), applications(*, drives(*, companies(name)))')
      .eq('id', req.params.id)
      .single();

    if (error) return res.status(404).json({ success: false, error: 'Student not found' });
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/students/:id/details', async (req, res) => {
  try {
    const studentId = req.params.id;
    const {
      roll_number, batch_year, cgpa,
      tenth_percentage, twelfth_percentage,
      active_backlogs, cleared_backlogs, department
    } = req.body;

    if (department) {
      const { error: deptErr } = await supabase
        .from('profiles')
        .update({ department })
        .eq('id', studentId);
      if (deptErr) throw deptErr;
    }

    const detailsPayload = {
      student_id: studentId,
      roll_number: roll_number?.trim(),
      batch_year: parseInt(batch_year, 10),
      cgpa: parseFloat(cgpa),
      tenth_percentage: parseFloat(tenth_percentage),
      twelfth_percentage: parseFloat(twelfth_percentage),
      active_backlogs: parseInt(active_backlogs ?? 0, 10),
      cleared_backlogs: parseInt(cleared_backlogs ?? 0, 10),
      is_verified: false,
      verified_by: null,
      verified_at: null,
      updated_at: new Date().toISOString()
    };

    const { data, error } = await supabase
      .from('student_details')
      .upsert(detailsPayload, { onConflict: 'student_id' })
      .select()
      .single();

    if (error) throw error;
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.patch('/api/students/:id/verify', async (req, res) => {
  try {
    const { verified_by } = req.body;
    const { data, error } = await supabase
      .from('student_details')
      .update({
        is_verified: true,
        verified_by: verified_by || null,
        verified_at: new Date().toISOString()
      })
      .eq('student_id', req.params.id)
      .select()
      .single();

    if (error) throw error;
    res.json({ success: true, message: 'Student verified successfully', data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────
// 6. Notices Endpoints
// ─────────────────────────────────────────────────────────────
app.get('/api/notices', async (req, res) => {
  try {
    const { role } = req.query;
    let query = supabase
      .from('notices')
      .select('*, profiles(full_name, role)')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });

    if (role) {
      query = query.or(`target_role.eq.all,target_role.eq.${role}`);
    }

    const { data, error } = await query;
    if (error) throw error;
    res.json({ success: true, count: data.length, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/notices', async (req, res) => {
  try {
    const { title, content, posted_by, target_role, is_pinned, attachment_url } = req.body;
    if (!title || !content || !posted_by) {
      return res.status(400).json({ success: false, error: 'title, content, and posted_by are required' });
    }

    const { data, error } = await supabase
      .from('notices')
      .insert([{
        title, content, posted_by,
        target_role: target_role || 'all',
        is_pinned: is_pinned || false,
        attachment_url
      }])
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────
// 7. Eligibility Check Endpoint (Calls Supabase DB function)
// ─────────────────────────────────────────────────────────────
app.post('/api/eligibility/check', async (req, res) => {
  try {
    const { student_id, drive_id } = req.body;
    if (!student_id || !drive_id) {
      return res.status(400).json({ success: false, error: 'student_id and drive_id are required' });
    }

    const { data, error } = await supabase.rpc('check_student_eligibility', {
      p_student_id: student_id,
      p_drive_id: drive_id
    });

    if (error) throw error;
    res.json({ success: true, result: data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Start Server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Campus Placement Backend API is running on http://localhost:${PORT}`);
  console.log(`📡 Health Check: http://localhost:${PORT}/api/health`);
  console.log(`🏢 Companies API: http://localhost:${PORT}/api/companies`);
  console.log(`💼 Drives API: http://localhost:${PORT}/api/drives`);
});
