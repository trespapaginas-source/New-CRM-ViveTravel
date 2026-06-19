import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { sendEmail } from "@/lib/resend";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    // 1. Authenticate user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const { profile_id, amount_cents } = await request.json();
    if (!profile_id || !amount_cents) {
      return NextResponse.json({ error: "Faltan parámetros requeridos" }, { status: 400 });
    }

    // 2. Insert withdrawal request
    const { data: withdrawal, error: insertErr } = await supabase
      .from("vault_withdrawals")
      .insert({
        profile_id,
        amount_cents,
        status: "pendiente"
      })
      .select("*, profiles(*)")
      .single();

    if (insertErr) throw insertErr;

    // 3. Find Jean's email (socio_operativo) or fallback to master admin
    const { data: operators } = await supabase
      .from("profiles")
      .select("email")
      .eq("role", "socio_operativo");

    let recipientEmails = operators?.map((o) => o.email) || [];
    if (recipientEmails.length === 0) {
      recipientEmails = [process.env.MASTER_ADMIN_EMAIL || "andres.trespalacios@yahoo.com"];
    }

    // 4. Send email notification via Resend
    const amountCOP = (Number(amount_cents) / 100).toLocaleString("es-CO");
    const requesterName = withdrawal.profiles?.full_name || "Socio";

    for (const email of recipientEmails) {
      await sendEmail({
        to: email,
        subject: `[VIVE TRAVEL] Alerta: Solicitud de Retiro de Bóveda - ${requesterName}`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #0b0f19; color: #f8fafc;">
            <h2 style="color: #6366f1; border-b: 1px solid #334155; padding-bottom: 10px;">Solicitud de Retiro Pendiente</h2>
            <p>Hola <strong>Jean</strong> (o Administrador),</p>
            <p>Te informamos que el socio <strong>${requesterName}</strong> ha solicitado un retiro de su saldo de Bóveda Histórica en el CRM.</p>
            
            <div style="background-color: #0f172a; padding: 15px; border-radius: 8px; margin: 20px 0; border: 1px solid #1e293b;">
              <p style="margin: 5px 0;"><strong>Socio Solicitante:</strong> ${requesterName}</p>
              <p style="margin: 5px 0;"><strong>Monto Solicitado:</strong> $${amountCOP} COP</p>
              <p style="margin: 5px 0;"><strong>Estado:</strong> Pendiente de Liquidación</p>
            </div>

            <p style="font-size: 12px; color: #94a3b8;">Por favor realiza la transferencia bancaria correspondiente, ingresa al módulo de Caja ➔ Bóvedas, sube el comprobante de transferencia y confirma la liquidación para descontar su saldo.</p>
            <hr style="border: 0; border-top: 1px solid #334155; margin: 20px 0;" />
            <p style="font-size: 10px; color: #64748b; text-align: center;">Vive Travel CRM/ERP - Módulo de Caja y Bóvedas</p>
          </div>
        `
      });
    }

    return NextResponse.json({ success: true, withdrawal });
  } catch (err: any) {
    console.error("Create Withdrawal Error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
