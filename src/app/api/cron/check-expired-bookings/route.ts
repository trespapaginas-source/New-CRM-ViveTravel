import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { sendEmail } from "@/lib/resend";

export async function GET(request: Request) {
  try {
    // 1. Verify a simple cron secret to prevent unauthorized execution if deployed publicly
    const { searchParams } = new URL(request.url);
    const secret = searchParams.get("secret");
    if (process.env.CRON_SECRET && secret !== process.env.CRON_SECRET) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const supabase = await createClient();
    
    // 240 hours = 10 days ago
    const tenDaysAgo = new Date(Date.now() - 240 * 60 * 60 * 1000).toISOString();

    // Fetch bookings in 'cotizacion' created more than 10 days ago
    const { data: expiredBookings, error: fetchErr } = await supabase
      .from("bookings")
      .select("*, profiles!bookings_advisor_id_fkey(email, full_name)")
      .eq("status", "cotizacion")
      .lt("created_at", tenDaysAgo);

    if (fetchErr) throw fetchErr;

    if (!expiredBookings || expiredBookings.length === 0) {
      return NextResponse.json({ message: "No se encontraron reservas expiradas en este ciclo." });
    }

    let updatedCount = 0;

    for (const booking of expiredBookings) {
      // Update booking status
      const { error: updateErr } = await supabase
        .from("bookings")
        .update({ status: "expirado_pendiente_anulacion" })
        .eq("id", booking.id);

      if (updateErr) continue;

      // Log status history
      await supabase.from("booking_status_history").insert({
        booking_id: booking.id,
        old_status: "cotizacion",
        new_status: "expirado_pendiente_anulacion",
        changed_by: booking.advisor_id,
        notes: "Expiración automática por inactividad de pagos (240 horas)."
      });

      // Send email to advisor
      const advisorEmail = booking.profiles?.email;
      if (advisorEmail) {
        await sendEmail({
          to: advisorEmail,
          subject: `[VIVE TRAVEL] Reserva Expirada - ${booking.client_name}`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; rounded-lg: 12px; background-color: #0b0f19; color: #f8fafc;">
              <h2 style="color: #6366f1; border-b: 1px solid #334155; padding-bottom: 10px;">Notificación de Vencimiento de Reserva</h2>
              <p>Hola <strong>${booking.profiles.full_name}</strong>,</p>
              <p>Te informamos que la reserva de <strong>${booking.client_name}</strong> ha superado el plazo límite de 240 horas (10 días) sin registrar abonos de pago conciliados.</p>
              
              <div style="background-color: #0f172a; padding: 15px; border-radius: 8px; margin: 20px 0; border: 1px solid #1e293b;">
                <p style="margin: 5px 0;"><strong>Cliente:</strong> ${booking.client_name}</p>
                <p style="margin: 5px 0;"><strong>Valor total:</strong> $${(Number(booking.price_to_client_cents) / 100).toLocaleString("es-CO")} COP</p>
                <p style="margin: 5px 0;"><strong>Estado anterior:</strong> Cotización</p>
                <p style="margin: 5px 0;"><strong>Nuevo estado:</strong> Expirado - Pendiente de Anulación</p>
              </div>

              <p style="font-size: 12px; color: #94a3b8;">Por favor contacta al cliente para renegociar el plan o procede con la anulación definitiva en el sistema.</p>
              <hr style="border: 0; border-top: 1px solid #334155; margin: 20px 0;" />
              <p style="font-size: 10px; color: #64748b; text-align: center;">Vive Travel CRM/ERP - Módulo Automático de Notificaciones</p>
            </div>
          `
        });
      }

      updatedCount++;
    }

    return NextResponse.json({ message: `Cierre de ciclo completado. Reservas expiradas: ${updatedCount}` });
  } catch (err: any) {
    console.error("Cron Expired Bookings Error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
