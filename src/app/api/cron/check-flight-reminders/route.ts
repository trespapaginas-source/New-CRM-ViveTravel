import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { sendEmail } from "@/lib/resend";

export async function GET(request: Request) {
  try {
    // 1. Verify cron secret
    const { searchParams } = new URL(request.url);
    const secret = searchParams.get("secret");
    if (process.env.CRON_SECRET && secret !== process.env.CRON_SECRET) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const supabase = await createClient();

    const now = new Date();
    const fortyEightHoursLater = new Date(now.getTime() + 48 * 60 * 60 * 1000);

    // Fetch flights departing in the next 48 hours
    const { data: upcomingFlights, error: fetchErr } = await supabase
      .from("booking_flights")
      .select("*, bookings(*, profiles!bookings_advisor_id_fkey(email, full_name))")
      .gte("departure_time", now.toISOString())
      .lte("departure_time", fortyEightHoursLater.toISOString());

    if (fetchErr) throw fetchErr;

    if (!upcomingFlights || upcomingFlights.length === 0) {
      return NextResponse.json({ message: "No se encontraron vuelos próximos para notificar en este ciclo." });
    }

    let emailsSent = 0;

    for (const flight of upcomingFlights) {
      const booking = flight.bookings;
      if (!booking) continue;

      const advisorEmail = booking.profiles?.email;
      const advisorName = booking.profiles?.full_name;

      if (advisorEmail) {
        // Calculate hours remaining
        const departure = new Date(flight.departure_time);
        const hoursRemaining = Math.round((departure.getTime() - now.getTime()) / (1000 * 60 * 60));

        await sendEmail({
          to: advisorEmail,
          subject: `[VIVE TRAVEL] RECORDATORIO: Vuelo Próximo de ${booking.client_name} - ${hoursRemaining}h`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #0b0f19; color: #f8fafc;">
              <h2 style="color: #f59e0b; border-b: 1px solid #334155; padding-bottom: 10px;">Recordatorio de Logística de Vuelo</h2>
              <p>Hola <strong>${advisorName}</strong>,</p>
              <p>Te recordamos que el vuelo del cliente <strong>${booking.client_name}</strong> está programado para salir en aproximadamente <strong>${hoursRemaining} horas</strong>.</p>
              
              <div style="background-color: #0f172a; padding: 15px; border-radius: 8px; margin: 20px 0; border: 1px solid #1e293b;">
                <p style="margin: 5px 0;"><strong>Pasajero Principal:</strong> ${booking.client_name}</p>
                <p style="margin: 5px 0;"><strong>Aerolínea:</strong> ${flight.airline}</p>
                <p style="margin: 5px 0;"><strong>Vuelo:</strong> ${flight.flight_number}</p>
                <p style="margin: 5px 0;"><strong>Ruta:</strong> ${flight.departure_airport} ➔ ${flight.arrival_airport}</p>
                <p style="margin: 5px 0;"><strong>Salida (Local):</strong> ${new Date(flight.departure_time).toLocaleString("es-CO")}</p>
              </div>

              <div style="background-color: #1e1b4b; border: 1px solid #312e81; padding: 12px; border-radius: 8px; margin-bottom: 20px;">
                <p style="margin: 0; font-weight: bold; color: #a5b4fc; font-size: 13px;">Acciones Obligatorias:</p>
                <ul style="margin: 5px 0 0 18px; padding: 0; font-size: 12px; color: #cbd5e1;">
                  <li>Verificar que el Check-in esté realizado y boarding passes enviados al cliente.</li>
                  <li>Asegurar que los vouchers de hospedaje y seguro médico estén en el file del cliente.</li>
                </ul>
              </div>

              <hr style="border: 0; border-top: 1px solid #334155; margin: 20px 0;" />
              <p style="font-size: 10px; color: #64748b; text-align: center;">Vive Travel CRM/ERP - Control del Calendario de Vuelos</p>
            </div>
          `
        });
        emailsSent++;
      }
    }

    return NextResponse.json({ message: `Cierre de ciclo completado. Remitentes de vuelo alertados: ${emailsSent}` });
  } catch (err: any) {
    console.error("Cron Flight Reminders Error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
