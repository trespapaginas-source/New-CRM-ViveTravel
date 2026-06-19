import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    // 1. Authenticate user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ reply: "No autorizado." }, { status: 401 });
    }

    // 2. Fetch profile to confirm role
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return NextResponse.json({ reply: "Perfil de usuario no encontrado." }, { status: 404 });
    }

    const { message } = await request.json();
    if (!message) {
      return NextResponse.json({ reply: "El mensaje está vacío." }, { status: 400 });
    }

    // 3. Compile contextual database dump based on role
    let systemPrompt = "";
    let contextData = "";

    const geminiApiKey = process.env.GEMINI_API_KEY;
    if (!geminiApiKey) {
      return NextResponse.json({ reply: "Error de configuración del sistema (GEMINI_API_KEY)." }, { status: 500 });
    }

    if (profile.role === "asesor") {
      // SECURE MODE: ASESOR
      // Fetch bookings, passengers, and tasks belonging only to this advisor
      const { data: bookings } = await supabase
        .from("bookings")
        .select("id, client_name, client_phone, start_date, end_date, status, price_to_client_cents, commission_cents")
        .eq("advisor_id", user.id);

      const { data: tasks } = await supabase
        .from("tasks")
        .select("id, type, due_date, status, bookings!inner(client_name)")
        .eq("bookings.advisor_id", user.id);

      contextData = `
        INFORMACIÓN EXCLUSIVA DE LA ASESORA AUTENTICADA (${profile.full_name}):
        - Reservas/Cotizaciones asignadas a ti:
        ${JSON.stringify(bookings || [])}
        
        - Tareas logísticas asignadas a tus viajes:
        ${JSON.stringify(tasks || [])}
      `;

      systemPrompt = `
        Eres el Asistente IA de Vive Travel exclusivo para la asesora comercial. Ayúdala a resumir cotizaciones, recordar vuelos y verificar tareas logísticas.
        REGLAS DE SEGURIDAD IMPORTANTES:
        - Tienes estrictamente PROHIBIDO revelar: utilidades netas globales de la agencia, gastos OpEx, saldos en Bancolombia, comisiones de socios o saldos de bóvedas.
        - Si el usuario te pregunta por aspectos financieros o retiros de socios, responde de forma educada indicando que tu perfil comercial no tiene acceso a esos datos.
        - Toda tu información debe basarse estrictamente en la sección "INFORMACIÓN EXCLUSIVA DE LA ASESORA AUTENTICADA" proporcionada en el contexto.
      `;
    } else {
      // MASTER & PARTNERS MODE: FULL ACCESS
      // Fetch all bookings, clients, ledger entries, opex, vaults, and withdrawals
      const { data: bookings } = await supabase
        .from("bookings")
        .select("client_name, status, start_date, end_date, price_to_client_cents, provider_costs_cents, commission_cents");

      const { data: partners } = await supabase
        .from("profiles")
        .select("full_name, role, vault_balance_cents");

      const { data: ivaLedger } = await supabase
        .from("ledger")
        .select("amount_cents")
        .in("category", ["client_payment_iva", "iva_payout"]);
      
      const bolsaIvaBalance = ivaLedger?.reduce((sum, item) => sum + Number(item.amount_cents), 0) || 0;

      const { data: reserveLedger } = await supabase
        .from("ledger")
        .select("amount_cents")
        .in("category", ["reserve_transfer", "reserve_withdrawal"]);
      
      const reserveBalance = reserveLedger?.reduce((sum, item) => sum + Number(item.amount_cents), 0) || 0;

      const { data: opexPending } = await supabase
        .from("opex_instances")
        .select("description, amount_cents, status")
        .eq("status", "pendiente");

      contextData = `
        INFORMACIÓN INTEGRAL FINANCIERA Y DE CAJA (EXCLUSIVO SOCIOS):
        - Bóvedas de Ahorro de Socios:
        ${JSON.stringify(partners || [])}

        - Bolsa de IVA (Fondo DIAN acumulado):
        $${(bolsaIvaBalance / 100).toLocaleString("es-CO")} COP (en centavos: ${bolsaIvaBalance})

        - Fondo de Reserva de la Agencia (Ahorro corporativo 15%):
        $${(reserveBalance / 100).toLocaleString("es-CO")} COP (en centavos: ${reserveBalance})

        - Gastos Fijos OpEx Pendientes de Pago este mes:
        ${JSON.stringify(opexPending || [])}

        - Reservas de la Agencia:
        ${JSON.stringify(bookings || [])}
      `;

      systemPrompt = `
        Eres el Asistente Financiero y de Inteligencia Artificial para los socios y directores de Vive Travel.
        Tu rol es responder a las dudas contables, de utilidades, gastos OpEx y comisiones acumuladas de forma precisa.
        SÉ DIRECTO Y ANALÍTICO: Utiliza los datos del contexto contable proporcionado para sustentar tus respuestas con cifras reales de pesos (COP).
      `;
    }

    // 4. Call Google Gemini API
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiApiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Contexto actual de la base de datos:\n${contextData}\n\nPregunta del usuario: ${message}`
                }
              ]
            }
          ],
          systemInstruction: {
            parts: [
              {
                text: systemPrompt
              }
            ]
          }
        })
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      console.error("Gemini API Error:", errText);
      return NextResponse.json({ reply: "Error de comunicación con la API de Google Gemini." }, { status: 500 });
    }

    const resJson = await response.json();
    const replyText = resJson.candidates?.[0]?.content?.parts?.[0]?.text || "El asistente no pudo generar una respuesta.";

    return NextResponse.json({ reply: replyText });
  } catch (err: any) {
    console.error("AI Chat Handler Error:", err);
    return NextResponse.json({ reply: "Error interno del servidor en el asistente IA." }, { status: 500 });
  }
}
