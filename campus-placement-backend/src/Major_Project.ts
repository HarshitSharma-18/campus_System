// ================================================================
// database.types.ts
// Campus Placement Management System — Supabase TypeScript Types
//
// AUTO-GENERATION COMMAND (preferred over editing this file):
//   npx supabase gen types typescript \
//     --project-id YOUR_PROJECT_REF \
//     --schema public \
//     > src/database.types.ts
//
// This hand-written version serves as the reference until the
// Supabase CLI auto-generates it from the live schema.
// ================================================================

export type Json =
    | string
    | number
    | boolean
    | null
    | { [key: string]: Json | undefined }
    | Json[];

// ─── ENUM types ─────────────────────────────────────────────────
export type UserRole = "student" | "faculty" | "tnp_admin";
export type DriveStatus = "upcoming" | "ongoing" | "completed" | "cancelled";
export type ApplicationStatus =
    | "applied"
    | "shortlisted"
    | "in_interview"
    | "rejected"
    | "offered";

// ─── Row types (what you get back from SELECT) ───────────────────
export interface Profile {
    id: string;                  // uuid
    full_name: string;
    email: string;
    role: UserRole;
    department: string | null;
    phone: string | null;
    avatar_url: string | null;
    created_at: string;          // ISO 8601 timestamptz
    updated_at: string;
}

export interface StudentDetail {
    student_id: string;          // uuid, FK → profiles.id
    roll_number: string;
    batch_year: number;
    cgpa: number;
    tenth_percentage: number;
    twelfth_percentage: number;
    active_backlogs: number;
    cleared_backlogs: number;
    resume_url: string | null;
    is_verified: boolean;
    verified_by: string | null;  // uuid FK → profiles.id
    verified_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface Company {
    id: string;
    name: string;
    website: string | null;
    tier: string;
    logo_url: string | null;
    description: string | null;
    created_at: string;
    updated_at: string;
}

export interface Drive {
    id: string;
    company_id: string;
    job_title: string;
    job_description: string | null;
    ctc_lpa: number | null;
    stipend: string | null;
    min_cgpa: number;
    max_backlogs: number;
    allowed_departments: string[];
    drive_date: string | null;
    deadline: string;
    venue: string | null;
    status: DriveStatus;
    posted_by: string | null;
    created_at: string;
    updated_at: string;
}

export interface Application {
    id: string;
    drive_id: string;
    student_id: string;
    status: ApplicationStatus;
    applied_at: string;
    updated_at: string;
    notes: string | null;
}

export interface DriveRound {
    id: string;
    drive_id: string;
    round_number: number;
    round_name: string;
    scheduled_at: string | null;
    venue: string | null;
    description: string | null;
    created_at: string;
    updated_at: string;
}

export interface Notice {
    id: string;
    title: string;
    content: string;
    attachment_url: string | null;
    posted_by: string;
    target_role: string;
    is_pinned: boolean;
    created_at: string;
    updated_at: string;
}

// ─── Insert types (required fields for inserts) ──────────────────
export type ProfileInsert = Omit<Profile, "created_at" | "updated_at"> & {
    created_at?: string;
    updated_at?: string;
};

export type StudentDetailInsert = Omit<
    StudentDetail,
    "is_verified" | "verified_by" | "verified_at" | "created_at" | "updated_at"
> & {
    is_verified?: boolean;
    verified_by?: string | null;
    verified_at?: string | null;
    created_at?: string;
    updated_at?: string;
};

export type CompanyInsert = Omit<Company, "id" | "created_at" | "updated_at"> & {
    id?: string;
};

export type DriveInsert = Omit<Drive, "id" | "created_at" | "updated_at"> & {
    id?: string;
};

export type ApplicationInsert = Omit<
    Application,
    "id" | "status" | "applied_at" | "updated_at"
> & {
    id?: string;
    status?: ApplicationStatus;
    applied_at?: string;
};

export type DriveRoundInsert = Omit<
    DriveRound,
    "id" | "created_at" | "updated_at"
> & {
    id?: string;
};

export type NoticeInsert = Omit<Notice, "id" | "created_at" | "updated_at"> & {
    id?: string;
};

// ─── Update types (all fields optional) ─────────────────────────
export type ProfileUpdate = Partial<Omit<Profile, "id" | "created_at">>;
export type StudentDetailUpdate = Partial<Omit<StudentDetail, "student_id" | "created_at">>;
export type CompanyUpdate = Partial<Omit<Company, "id" | "created_at">>;
export type DriveUpdate = Partial<Omit<Drive, "id" | "created_at">>;
export type ApplicationUpdate = Partial<Omit<Application, "id" | "applied_at">>;
export type DriveRoundUpdate = Partial<Omit<DriveRound, "id" | "created_at">>;
export type NoticeUpdate = Partial<Omit<Notice, "id" | "created_at">>;

// ─── RPC return types ────────────────────────────────────────────
export interface EligibilityResult {
    eligible: boolean;
    reason: string;
}

export interface DriveStats {
    status: ApplicationStatus;
    count: number;
}

export interface StudentApplicationSummary {
    application_id: string;
    drive_id: string;
    job_title: string;
    company_name: string;
    ctc_lpa: number | null;
    drive_status: DriveStatus;
    app_status: ApplicationStatus;
    applied_at: string;
}

// ─── Full Supabase Database interface (for typed client) ─────────
export interface Database {
    public: {
        Tables: {
            profiles: {
                Row: Profile;
                Insert: ProfileInsert;
                Update: ProfileUpdate;
            };
            student_details: {
                Row: StudentDetail;
                Insert: StudentDetailInsert;
                Update: StudentDetailUpdate;
            };
            companies: {
                Row: Company;
                Insert: CompanyInsert;
                Update: CompanyUpdate;
            };
            drives: {
                Row: Drive;
                Insert: DriveInsert;
                Update: DriveUpdate;
            };
            applications: {
                Row: Application;
                Insert: ApplicationInsert;
                Update: ApplicationUpdate;
            };
            drive_rounds: {
                Row: DriveRound;
                Insert: DriveRoundInsert;
                Update: DriveRoundUpdate;
            };
            notices: {
                Row: Notice;
                Insert: NoticeInsert;
                Update: NoticeUpdate;
            };
        };
        Views: Record<string, never>;
        Functions: {
            check_student_eligibility: {
                Args: { p_student_id: string; p_drive_id: string };
                Returns: EligibilityResult;
            };
            get_drive_stats: {
                Args: { p_drive_id: string };
                Returns: DriveStats[];
            };
            get_student_applications_summary: {
                Args: { p_student_id: string };
                Returns: StudentApplicationSummary[];
            };
            get_my_role: {
                Args: Record<string, never>;
                Returns: UserRole;
            };
            is_admin_or_faculty: {
                Args: Record<string, never>;
                Returns: boolean;
            };
        };
        Enums: {
            user_role: UserRole;
            drive_status: DriveStatus;
            application_status: ApplicationStatus;
        };
    };
}
