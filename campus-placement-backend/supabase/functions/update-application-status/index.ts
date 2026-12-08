// ================================================================
// Edge Function: update-application-status
// PATCH /functions/v1/update-application-status
//
// Body: { application_id: string, status: ApplicationStatus, notes?: string }
// Restricted to tnp_admin role.
//
// Returns: { data: Application }
// ================================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type ApplicationStatus =
  | "applied"
  | "shortlisted"
  | "in_interview"
  | "rejected"
  | "offered";

const VALID_STATUSES: ApplicationStatus[] = [
  "applied",
  "shortlisted",
  "in_interview",
  "rejected",
  "offered",
];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing Authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Use service-role client for admin-level write, but validate caller role first
    const callerClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    // ── Verify caller is tnp_admin ────────────────────────────
    const { data: profile, error: profileErr } = await callerClient
      .from("profiles")
      .select("role")
      .eq("id", (await callerClient.auth.getUser()).data.user?.id ?? "")
      .single();

    if (profileErr || !profile) {
      return new Response(
        JSON.stringify({ error: "Could not verify caller identity." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (profile.role !== "tnp_admin") {
      return new Response(
        JSON.stringify({ error: "Only tnp_admin can update application statuses." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ── Parse & validate body ─────────────────────────────────
    const { application_id, status, notes } = await req.json();

    if (!application_id || !status) {
      return new Response(
        JSON.stringify({ error: "application_id and status are required." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!VALID_STATUSES.includes(status as ApplicationStatus)) {
      return new Response(
        JSON.stringify({
          error: `Invalid status. Must be one of: ${VALID_STATUSES.join(", ")}`,
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ── Perform update (uses RLS-aware client — admin policy allows this)
    const updatePayload: Record<string, unknown> = { status };
    if (notes !== undefined) updatePayload.notes = notes;

    const { data, error } = await callerClient
      .from("applications")
      .update(updatePayload)
      .eq("id", application_id)
      .select()
      .single();

    if (error) throw error;

    return new Response(JSON.stringify({ data }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[update-application-status]", err);
    return new Response(
      JSON.stringify({ error: (err as Error).message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
