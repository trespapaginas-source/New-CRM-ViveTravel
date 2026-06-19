import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";

// Helper to format cents into COP
function formatCOP(cents: number): string {
  const pesos = cents / 100;
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(pesos);
}

export default async function DashboardPage() {
  const supabase = await createClient();

  // Get user session
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    redirect("/");
  }

  // Get user profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile) {
    redirect("/");
  }

  const role = profile.role;

  // Let's declare variable placeholders for metrics
  let advisorStats = {
    cotizacionesCount: 0,
    confirmadasCount: 0,
    totalCommissions: 0,
    pendingTasksCount: 0,
    recentBookings: [] as any[],
    pendingTasks: [] as any[]
  };

  let agencyStats = {
    totalBookings: 0,
    totalClients: 0,
    bolsaIvaBalance: 0,
    fondoReservaBalance: 0,
    financingConsumed: 0,
    financingLimit: 1000000000, // $10,000,000 COP in cents
    partnersVaults: [] as any[],
    pendingPayments: [] as any[]
  };

  if (role === "asesor") {
    // 1. Cotizaciones
    const { count: cotizacionesCount } = await supabase
      .from("bookings")
      .select("*", { count: "exact", head: true })
      .eq("advisor_id", user.id)
      .eq("status", "cotizacion");

    // 2. Confirmadas
    const { count: confirmadasCount } = await supabase
      .from("bookings")
      .select("*", { count: "exact", head: true })
      .eq("advisor_id", user.id)
      .eq("status", "confirmada");

    // 3. Comisiones
    const { data: comBookings } = await supabase
      .from("bookings")
      .select("commission_cents, commission_status_hito1, commission_status_hito2")
      .eq("advisor_id", user.id)
      .neq("status", "cancelada");

    let totalCommissions = 0;
    if (comBookings) {
      comBookings.forEach((b) => {
        // Hito 1 is 40%, Hito 2 is 60%
        if (b.commission_status_hito1 === "liberado" || b.commission_status_hito1 === "pagado") {
          totalCommissions += Math.round(Number(b.commission_cents) * 0.40);
        }
        if (b.commission_status_hito2 === "liberado" || b.commission_status_hito2 === "pagado") {
          totalCommissions += Math.round(Number(b.commission_cents) * 0.60);
        }
      });
    }

    // 4. Pending Tasks
    const { data: tasksData } = await supabase
      .from("tasks")
      .select("id, type, due_date, status, bookings!inner(*)")
      .eq("bookings.advisor_id", user.id)
      .eq("status", "pendiente");

    const pendingTasksCount = tasksData?.length || 0;

    // Recent bookings
    const { data: recentBookings } = await supabase
      .from("bookings")
      .select("*")
      .eq("advisor_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5);

    advisorStats = {
      cotizacionesCount: cotizacionesCount || 0,
      confirmadasCount: confirmadasCount || 0,
      totalCommissions,
      pendingTasksCount,
      recentBookings: recentBookings || [],
      pendingTasks: tasksData ? tasksData.slice(0, 5) : []
    };

  } else {
    // Socios & Admin
    // 1. Total bookings
    const { count: totalBookings } = await supabase
      .from("bookings")
      .select("*", { count: "exact", head: true })
      .neq("status", "cancelada");

    // 2. Total clients
    const { count: totalClients } = await supabase
      .from("clients")
      .select("*", { count: "exact", head: true });

    // 3. Bolsa de IVA
    const { data: ivaLedger } = await supabase
      .from("ledger")
      .select("amount_cents")
      .in("category", ["client_payment_iva", "iva_payout"]);
    
    const bolsaIvaBalance = ivaLedger?.reduce((sum, item) => sum + Number(item.amount_cents), 0) || 0;

    // 4. Fondo de Reserva
    const { data: reserveLedger } = await supabase
      .from("ledger")
      .select("amount_cents")
      .in("category", ["reserve_transfer", "reserve_withdrawal"]);
    
    const fondoReservaBalance = reserveLedger?.reduce((sum, item) => sum + Number(item.amount_cents), 0) || 0;

    // 5. Partners Vaults
    const { data: partners } = await supabase
      .from("profiles")
      .select("full_name, role, vault_balance_cents")
      .in("role", ["admin_maestro", "socio_operativo", "socio_mayoritario"])
      .order("role");

    // 6. Global Financing
    // For each active booking, financing = provider_paid - payments_received (if > 0)
    const { data: activeBookings } = await supabase
      .from("bookings")
      .select("id, price_to_client_cents, provider_costs_cents")
      .in("status", ["confirmada", "en_viaje", "expirado_pendiente_anulacion"]);

    let financingConsumed = 0;
    if (activeBookings && activeBookings.length > 0) {
      const activeIds = activeBookings.map((b) => b.id);
      
      const { data: ledgerEntries } = await supabase
        .from("ledger")
        .select("booking_id, amount_cents, category, is_approved")
        .in("booking_id", activeIds);

      if (ledgerEntries) {
        activeBookings.forEach((b) => {
          const bookingLedger = ledgerEntries.filter((l) => l.booking_id === b.id);
          
          // Payments received from client (approved)
          const paymentsReceived = bookingLedger
            .filter((l) => l.category === "client_payment" && l.is_approved)
            .reduce((sum, l) => sum + Number(l.amount_cents), 0);

          // Payments made to provider (stored as negative values, convert to positive)
          const providerPaid = bookingLedger
            .filter((l) => l.category === "provider_payment")
            .reduce((sum, l) => sum + Math.abs(Number(l.amount_cents)), 0);

          const netFinancing = providerPaid - paymentsReceived;
          if (netFinancing > 0) {
            financingConsumed += netFinancing;
          }
        });
      }
    }

    // 7. Pending payment reconciliation
    const { data: pendingPayments } = await supabase
      .from("ledger")
      .select("id, booking_id, amount_cents, category, description, created_at, bookings(client_name)")
      .eq("category", "client_payment")
      .eq("is_approved", false)
      .order("created_at", { ascending: true });

    agencyStats = {
      totalBookings: totalBookings || 0,
      totalClients: totalClients || 0,
      bolsaIvaBalance,
      fondoReservaBalance,
      financingConsumed,
      financingLimit: 1000000000, // $10,000,000 COP in cents
      partnersVaults: partners || [],
      pendingPayments: pendingPayments || []
    };
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Title Header Card */}
      <div className="p-6 md:p-8 bg-slate-900/30 border border-white/5 rounded-3xl backdrop-blur-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative overflow-hidden shadow-2xl">
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/5 rounded-full blur-[80px] pointer-events-none" />
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 via-indigo-100 to-indigo-300 bg-clip-text text-transparent">
            ¡Hola, {profile.full_name.split(" ")[0]}!
          </h1>
          <p className="text-slate-400 text-xs mt-1.5 font-semibold tracking-wide">
            Bienvenido al portal operativo de Vive Travel. Rol de sesión:{" "}
            <span className="text-indigo-400 capitalize">{role.replace("_", " ")}</span>
          </p>
        </div>
        <Link
          href="/comercial"
          className="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-2xl transition-all duration-200 shadow-lg shadow-indigo-600/20 active:scale-[0.98] text-xs cursor-pointer"
        >
          Ir a Cotizador / Reservas
        </Link>
      </div>

      {role === "asesor" ? (
        // --- ADVISOR DASHBOARD VIEW ---
        <div className="space-y-8">
          {/* Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Metric 1 */}
            <div className="p-6 bg-slate-950/40 backdrop-blur-xl border border-white/5 rounded-2xl flex flex-col justify-between shadow-xl relative overflow-hidden">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Cotizaciones Activas</span>
              <span className="text-3xl font-black text-slate-100 mt-2">{advisorStats.cotizacionesCount}</span>
              <span className="text-[10px] text-slate-400 mt-2 flex items-center gap-1.5 font-semibold">
                <span className="w-1.5 h-1.5 bg-yellow-500 rounded-full animate-ping" />
                Seguimiento de Leads
              </span>
            </div>

            {/* Metric 2 */}
            <div className="p-6 bg-slate-950/40 backdrop-blur-xl border border-white/5 rounded-2xl flex flex-col justify-between shadow-xl relative overflow-hidden">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Reservas Confirmadas</span>
              <span className="text-3xl font-black text-emerald-400 mt-2">{advisorStats.confirmadasCount}</span>
              <span className="text-[10px] text-slate-400 mt-2 flex items-center gap-1.5 font-semibold">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping" />
                Viajes en preparación
              </span>
            </div>

            {/* Metric 3 */}
            <div className="p-6 bg-slate-950/40 backdrop-blur-xl border border-white/5 rounded-2xl flex flex-col justify-between shadow-xl relative overflow-hidden">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Comisiones del Mes</span>
              <span className="text-xl font-black text-slate-100 mt-2">{formatCOP(advisorStats.totalCommissions)}</span>
              <span className="text-[10px] text-indigo-400 mt-2 font-bold">
                Liberadas Hito 1 + Hito 2
              </span>
            </div>

            {/* Metric 4 */}
            <div className="p-6 bg-slate-950/40 backdrop-blur-xl border border-white/5 rounded-2xl flex flex-col justify-between shadow-xl relative overflow-hidden">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Tareas Logísticas</span>
              <span className="text-3xl font-black text-indigo-400 mt-2">{advisorStats.pendingTasksCount}</span>
              <span className="text-[10px] text-slate-400 mt-2 flex items-center gap-1.5 font-semibold">
                <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-ping" />
                Check-ins & vouchers
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Recent Bookings */}
            <div className="p-6 bg-slate-950/20 border border-white/5 rounded-3xl shadow-xl flex flex-col">
              <h2 className="text-sm font-bold text-slate-200 mb-4 tracking-wide uppercase">Tus Cotizaciones y Viajes Recientes</h2>
              {advisorStats.recentBookings.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-10 border border-dashed border-white/5 rounded-2xl">
                  <p className="text-slate-500 text-xs">No tienes registros recientes.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-white/5 text-slate-400 font-bold">
                        <th className="py-2.5">Cliente</th>
                        <th className="py-2.5">Fechas</th>
                        <th className="py-2.5">Estado</th>
                        <th className="py-2.5 text-right">Precio</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-slate-300">
                      {advisorStats.recentBookings.map((b) => (
                        <tr key={b.id} className="hover:bg-white/5">
                          <td className="py-3 font-semibold">{b.client_name}</td>
                          <td className="py-3">{b.start_date}</td>
                          <td className="py-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              b.status === "confirmada" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" :
                              b.status === "cotizacion" ? "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20" :
                              "bg-slate-800 text-slate-400 border border-slate-700/50"
                            }`}>
                              {b.status}
                            </span>
                          </td>
                          <td className="py-3 text-right font-bold text-slate-100">{formatCOP(Number(b.price_to_client_cents))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Logistics Tasks */}
            <div className="p-6 bg-slate-950/20 border border-white/5 rounded-3xl shadow-xl flex flex-col">
              <h2 className="text-sm font-bold text-slate-200 mb-4 tracking-wide uppercase">Tareas de Logística del Día</h2>
              {advisorStats.pendingTasks.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-10 border border-dashed border-white/5 rounded-2xl">
                  <p className="text-slate-500 text-xs">¡Excelente! No tienes tareas pendientes para hoy.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {advisorStats.pendingTasks.map((t) => (
                    <div key={t.id} className="p-4 bg-slate-950/40 border border-white/5 rounded-2xl flex items-center justify-between hover:border-indigo-500/20 transition-all duration-200">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shrink-0">
                          <svg className="w-4 h-4 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                          </svg>
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-200 capitalize">
                            {t.type === "upload_voucher" ? "Subir Voucher de Reserva" :
                             t.type === "confirm_checkin" ? "Confirmar Check-in de Vuelo" :
                             "Llamar por retroalimentación"}
                          </p>
                          <p className="text-[10px] text-slate-400 mt-0.5">Cliente: {t.bookings.client_name} - Plazo: {t.due_date}</p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 text-[9px] font-bold uppercase">Pendiente</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        // --- PARTNERS & ADMIN DASHBOARD VIEW ---
        <div className="space-y-8">
          {/* Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Metric 1: Financing Monitor */}
            <div className="p-6 bg-slate-950/40 backdrop-blur-xl border border-white/5 rounded-2xl shadow-xl flex flex-col justify-between relative overflow-hidden">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Financiamiento Consumido</span>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-2xl font-black text-slate-100">{formatCOP(agencyStats.financingConsumed)}</span>
                <span className="text-[9px] text-slate-500">Límite: $10M</span>
              </div>
              {/* Progress bar */}
              <div className="mt-3.5">
                <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      (agencyStats.financingConsumed / agencyStats.financingLimit) > 0.8
                        ? "bg-red-500 shadow-lg shadow-red-500/50"
                        : (agencyStats.financingConsumed / agencyStats.financingLimit) > 0.5
                        ? "bg-yellow-500 shadow-lg shadow-yellow-500/50"
                        : "bg-indigo-500 shadow-lg shadow-indigo-500/50"
                    }`}
                    style={{ width: `${Math.min(100, (agencyStats.financingConsumed / agencyStats.financingLimit) * 100)}%` }}
                  />
                </div>
                <div className="flex justify-between items-center mt-1.5">
                  <span className="text-[9px] text-slate-400 font-semibold">
                    {Math.round((agencyStats.financingConsumed / agencyStats.financingLimit) * 100)}% del cupo total
                  </span>
                  <span className="text-[9px] text-slate-500">COP</span>
                </div>
              </div>
            </div>

            {/* Metric 2: Bolsa de IVA */}
            <div className="p-6 bg-slate-950/40 backdrop-blur-xl border border-white/5 rounded-2xl shadow-xl flex flex-col justify-between relative overflow-hidden">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Bolsa de IVA</span>
                <svg className="w-3.5 h-3.5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <span className="text-2xl font-black text-indigo-400 mt-2">{formatCOP(agencyStats.bolsaIvaBalance)}</span>
              <span className="text-[10px] text-slate-400 mt-2 font-semibold flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full" />
                Fondos restringidos tributarios
              </span>
            </div>

            {/* Metric 3: Fondo de Reserva */}
            <div className="p-6 bg-slate-950/40 backdrop-blur-xl border border-white/5 rounded-2xl shadow-xl flex flex-col justify-between relative overflow-hidden">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Reserva de Agencia</span>
                <svg className="w-3.5 h-3.5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <span className="text-2xl font-black text-indigo-400 mt-2">{formatCOP(agencyStats.fondoReservaBalance)}</span>
              <span className="text-[10px] text-slate-400 mt-2 font-semibold flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full" />
                15% de utilidad acumulada
              </span>
            </div>

            {/* Metric 4: General */}
            <div className="p-6 bg-slate-950/40 backdrop-blur-xl border border-white/5 rounded-2xl shadow-xl flex flex-col justify-between relative overflow-hidden">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Resumen Comercial</span>
              <div className="mt-2 space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400 font-semibold">Reservas Totales:</span>
                  <span className="text-slate-100 font-bold">{agencyStats.totalBookings}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400 font-semibold">Clientes Activos:</span>
                  <span className="text-slate-100 font-bold">{agencyStats.totalClients}</span>
                </div>
              </div>
              <span className="text-[10px] text-slate-400 mt-2 font-semibold flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                Actualizado en tiempo real
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Vault Balances */}
            <div className="p-6 bg-slate-950/20 border border-white/5 rounded-3xl shadow-xl flex flex-col">
              <h2 className="text-sm font-bold text-slate-200 mb-4 tracking-wide uppercase">Bóveda Histórica de Socios (Balances)</h2>
              <div className="space-y-4">
                {agencyStats.partnersVaults.length === 0 ? (
                  <p className="text-slate-500 text-xs py-4">No hay perfiles de socios creados.</p>
                ) : (
                  agencyStats.partnersVaults.map((partner, idx) => {
                    const percentage = partner.role === "admin_maestro" || partner.role === "socio_operativo" ? "32% (Jean) / 18% (Tech)" : "50% (Luis)";
                    let customPerc = "18%";
                    if (partner.role === "admin_maestro" && partner.email === "andres.trespalacios@yahoo.com") customPerc = "18% (Tecnología)";
                    else if (partner.role === "socio_operativo") customPerc = "32% (Jean)";
                    else if (partner.role === "socio_mayoritario") customPerc = "50% (Luis)";

                    return (
                      <div key={idx} className="p-4 bg-slate-950/40 border border-white/5 rounded-2xl flex items-center justify-between hover:border-white/10 transition-all duration-200">
                        <div>
                          <p className="text-xs font-bold text-slate-200">{partner.full_name}</p>
                          <p className="text-[10px] text-slate-500 font-bold mt-0.5">Participación: {customPerc}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-black text-slate-100">{formatCOP(Number(partner.vault_balance_cents))}</p>
                          <span className="text-[9px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded font-bold uppercase">Ahorro</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Pending Payment Reconciliation */}
            <div className="p-6 bg-slate-950/20 border border-white/5 rounded-3xl shadow-xl flex flex-col">
              <h2 className="text-sm font-bold text-slate-200 mb-4 tracking-wide uppercase">Abonos Pendientes de Conciliar (Bancolombia)</h2>
              {agencyStats.pendingPayments.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-10 border border-dashed border-white/5 rounded-2xl">
                  <p className="text-slate-500 text-xs">No hay abonos pendientes de conciliar.</p>
                </div>
              ) : (
                <div className="space-y-3 flex-1 overflow-y-auto max-h-[300px] pr-1">
                  {agencyStats.pendingPayments.map((p) => (
                    <div key={p.id} className="p-4 bg-slate-950/40 border border-white/5 rounded-2xl flex items-center justify-between hover:border-white/10 transition-all duration-200">
                      <div>
                        <p className="text-xs font-bold text-slate-200">{p.description}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">Cliente: {p.bookings?.client_name || "Desconocido"} - Registrado: {new Date(p.created_at).toLocaleDateString()}</p>
                      </div>
                      <div className="text-right flex items-center gap-3">
                        <div>
                          <p className="text-xs font-bold text-slate-100">{formatCOP(Number(p.amount_cents))}</p>
                          <span className="text-[9px] bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 px-1.5 py-0.5 rounded font-bold uppercase">Espera</span>
                        </div>
                        <Link
                          href="/caja"
                          className="p-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-white transition-all duration-200 cursor-pointer"
                          title="Ir a conciliar en Caja"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                          </svg>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
