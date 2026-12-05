import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

type ChatbotSettings = {
  enabled?: boolean;
  language?: string;
  role?: string;
  custom_role?: string;
  default_reply?: string;
  knowledge_base?: string;
};

type RequestBody = {
  message?: string;
  settings?: ChatbotSettings;
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function fallbackReply(settings: ChatbotSettings) {
  return settings.default_reply?.trim() || "Gracias por escribirnos. Un asesor te responderá lo antes posible.";
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });

  let userId: string | null = null;
  try {
    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return jsonResponse({ error: "No autorizado" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!supabaseUrl || !supabaseAnonKey) return jsonResponse({ error: "Servicio no configurado" }, 500);

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authorization } },
    });
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) return jsonResponse({ error: "No autorizado" }, 401);
    userId = userData.user.id;

    const body = (await request.json()) as RequestBody;
    const message = body.message?.trim() ?? "";
    if (!message || message.length > 4000) return jsonResponse({ error: "El mensaje no es válido" }, 400);

    const { data: storedSettings, error: settingsError } = await supabase
      .from("ai_chatbot_settings")
      .select("enabled, language, role, custom_role, default_reply, knowledge_base")
      .eq("user_id", userData.user.id)
      .maybeSingle();
    if (settingsError) return jsonResponse({ error: "No se pudo cargar la configuración" }, 500);

    const settings = { ...(storedSettings ?? {}), ...(body.settings ?? {}) } as ChatbotSettings;

    // Priority: server-side env var, then the user's own saved key (never exposed to the client).
    let apiKey = Deno.env.get("DEEPSEEK_API_KEY") ?? "";
    if (!apiKey) {
      const { data: secrets } = await supabase
        .from("user_secrets")
        .select("deepseek_api_key")
        .eq("user_id", userData.user.id)
        .maybeSingle();
      apiKey = secrets?.deepseek_api_key ?? "";
    }

    let reply = "";
    let mode: "ai" | "fallback" = "fallback";

    if (apiKey) {
      const roleLabel = settings.role === "sales"
        ? "representante de ventas"
        : settings.role === "technical"
          ? "soporte técnico"
          : settings.role === "custom" && settings.custom_role
            ? settings.custom_role
            : "atención al cliente";
      const language = settings.language === "automatico" ? "el idioma del cliente" : settings.language || "español";
      const systemPrompt = [
        `Eres un asistente de ${roleLabel}. Responde en ${language}.`,
        "Sé claro, amable y breve. No inventes precios, políticas o datos que no estén en la información del negocio.",
        "Si no tienes suficiente información, usa la respuesta predeterminada o indica que un asesor continuará la atención.",
        settings.knowledge_base ? `Información del negocio:\n${settings.knowledge_base}` : "",
        `Respuesta predeterminada:\n${fallbackReply(settings)}`,
      ].filter(Boolean).join("\n\n");

      const aiResponse = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: "deepseek-chat",
          temperature: 0.3,
          max_tokens: 500,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: message },
          ],
        }),
      });
      if (aiResponse.ok) {
        const payload = (await aiResponse.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const aiReply = payload.choices?.[0]?.message?.content?.trim();
        if (aiReply) {
          reply = aiReply;
          mode = "ai";
        }
      }
    }

    if (!reply) reply = fallbackReply(settings);

    if (userId) {
      await supabase.from("chatbot_events").insert({ user_id: userId, mode });
    }

    return jsonResponse({ reply, mode });
  } catch (error) {
    console.error("ai-chatbot error", error);
    return jsonResponse({ error: "No se pudo procesar la respuesta" }, 500);
  }
});
