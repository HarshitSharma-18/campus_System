// ================================================================
// Edge Function: check-eligibility
// POST /functions/v1/check-eligibility
//
// Body: { student_id: string, drive_id: string }
// Returns: { eligible: boolean, reason: string }
//
// Calls the PostgreSQL check_student_eligibility() function
// and returns a structured JSON response.
// ================================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // ── Auth check ───────────────────────────────────────────
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing Authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ── Supabase client (uses caller's JWT for RLS) ──────────
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    // ── Parse body ────────────────────────────────────────────
    const { student_id, drive_id } = await req.json();

    if (!student_id || !drive_id) {
      return new Response(
        JSON.stringify({ error: "student_id and drive_id are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ── Call DB function ──────────────────────────────────────
    const { data, error } = await supabase.rpc("check_student_eligibility", {
      p_student_id: student_id,
      p_drive_id: drive_id,
    });

    if (error) throw error;

    // data comes back as { eligible: boolean, reason: string }
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[check-eligibility]", err);
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
