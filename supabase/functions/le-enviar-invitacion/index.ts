import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("APP_BASE_URL") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const esc = (s: string) => s.replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!
);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("MAIL_FROM");
  const appBase = Deno.env.get("APP_BASE_URL")?.replace(/\/+$/, "");

  if (!supabaseUrl || !anonKey || !resendKey || !from || !appBase) {
    return json({ error: "email_service_not_configured" }, 503);
  }

  try {
    const supabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) return json({ error: "unauthorized" }, 401);

    const body = await req.json().catch(() => ({}));
    const invitationId = String(body?.invitation_id ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(invitationId)) {
      return json({ error: "invalid_invitation_id" }, 400);
    }

    // La RPC comprueba que la cuenta que llama sea propietaria o administradora
    // del perfil y que la invitación siga pendiente. No se confía en el cliente.
    const { data, error } = await supabase.rpc("le_invitacion_detalle_envio", {
      p_invitacion: invitationId,
    });
    if (error || !data?.email) return json({ error: "invitation_not_allowed" }, 403);

    const roleLabel = data.role === "administrador" ? "administrador/a" : "colaborador/a";
    const registrationUrl = `${appBase}/cuenta.html?volver=mis-perfiles.html`;
    const profileName = String(data.profile_name ?? "un perfil de LaEsencia CNS");
    const html = `
      <div style="font-family:Arial,sans-serif;line-height:1.55;color:#171717">
        <h2>Invitación a ${esc(profileName)}</h2>
        <p>Te han invitado como ${esc(roleLabel)} en un perfil de LaEsencia CNS.</p>
        <p>Para aceptar, entra o crea una cuenta con este mismo correo electrónico:</p>
        <p><a href="${registrationUrl}" style="display:inline-block;padding:12px 18px;background:#111;color:#fff;text-decoration:none;border-radius:6px">Entrar en LaEsencia CNS</a></p>
        <p>Cuando confirmes el correo y entres, el perfil aparecerá en «Mis perfiles».</p>
        <p style="font-size:12px;color:#666">Si no esperabas esta invitación, puedes ignorar este mensaje.</p>
      </div>`;

    const mail = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [data.email],
        subject: `Invitación a ${profileName} · LaEsencia CNS`,
        html,
      }),
    });

    if (!mail.ok) {
      const detail = await mail.text();
      console.error("Resend rejected invitation email", mail.status, detail);
      return json({ error: "email_delivery_failed" }, 502);
    }

    return json({ ok: true, email: data.email });
  } catch (error) {
    console.error("Invitation delivery error", error);
    return json({ error: "internal_error" }, 500);
  }
});
