"use client";

import React, { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";

// Currency formatter
function formatCOP(cents: number): string {
  const pesos = cents / 100;
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(pesos);
}

export default function CajaPage() {
  const supabase = createClient();

  // Tab State: "ledger" | "conciliacion" | "opex" | "bovedas"
  const [activeTab, setActiveTab] = useState<"ledger" | "conciliacion" | "opex" | "bovedas">("ledger");

  // Auth/Role States
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userRole, setUserRole] = useState<string>("asesor");

  // Core Data Lists
  const [ledger, setLedger] = useState<any[]>([]);
  const [pendingPayments, setPendingPayments] = useState<any[]>([]);
  const [opexTemplates, setOpexTemplates] = useState<any[]>([]);
  const [opexInstances, setOpexInstances] = useState<any[]>([]);
  const [partners, setPartners] = useState<any[]>([]);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);

  // Page States
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Forms / Modals
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [expenseAmount, setExpenseAmount] = useState<number>(0);
  const [expenseCategory, setExpenseCategory] = useState<string>("opex");
  const [expenseDesc, setExpenseDesc] = useState("");

  const [isPayOpexModalOpen, setIsPayOpexModalOpen] = useState<any | null>(null);
  const [opexReceiptName, setOpexReceiptName] = useState("");

  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [withdrawPartnerId, setWithdrawPartnerId] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState<number>(0);

  const [isConfirmWithdrawModalOpen, setIsConfirmWithdrawModalOpen] = useState<any | null>(null);
  const [withdrawReceiptName, setWithdrawReceiptName] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        setCurrentUser(user);

        // Get role
        const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
        if (profile) {
          setUserRole(profile.role);
        }

        await fetchAllData();
      } catch (err: any) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const fetchAllData = async () => {
    // 1. Ledger
    const { data: ledgerData } = await supabase
      .from("ledger")
      .select("*, bookings(client_name)")
      .order("created_at", { ascending: false });
    if (ledgerData) setLedger(ledgerData);

    // 2. Pending Payments for Conciliation
    const { data: pendingData } = await supabase
      .from("ledger")
      .select("*, bookings(*)")
      .eq("category", "client_payment")
      .eq("is_approved", false)
      .order("created_at", { ascending: true });
    if (pendingData) setPendingPayments(pendingData);

    // 3. OpEx Templates
    const { data: templates } = await supabase.from("opex_templates").select("*").order("description");
    if (templates) setOpexTemplates(templates);

    // 4. OpEx Instances
    const { data: instances } = await supabase.from("opex_instances").select("*").order("due_date", { ascending: false });
    if (instances) setOpexInstances(instances);

    // 5. Partners Vaults
    const { data: profilesData } = await supabase
      .from("profiles")
      .select("*")
      .in("role", ["admin_maestro", "socio_operativo", "socio_mayoritario"])
      .order("role");
    if (profilesData) setPartners(profilesData);

    // 6. Withdrawals
    const { data: withdrawData } = await supabase
      .from("vault_withdrawals")
      .select("*, profiles(full_name)")
      .order("created_at", { ascending: false });
    if (withdrawData) setWithdrawals(withdrawData);
  };

  // Register Extraordinary Expense / Outflow
  const handleRegisterExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (expenseAmount <= 0 || !expenseDesc) return;

    try {
      setIsSubmitting(true);
      const { error: expErr } = await supabase.from("ledger").insert({
        amount_cents: -Math.round(expenseAmount * 100), // Outflow is negative
        category: expenseCategory,
        created_by: currentUser.id,
        description: expenseDesc,
        is_approved: true
      });

      if (expErr) throw expErr;

      alert("Gasto extraordinario registrado con éxito en el libro mayor.");
      setExpenseAmount(0);
      setExpenseDesc("");
      setIsExpenseModalOpen(false);
      fetchAllData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Jean Approves/Conciliates client abono
  const handleApprovePayment = async (ledgerEntry: any) => {
    try {
      setIsSubmitting(true);
      
      const paymentAmount = Number(ledgerEntry.amount_cents);
      const booking = ledgerEntry.bookings;

      if (!booking) {
        throw new Error("No hay reserva asociada a este abono.");
      }

      const clientPrice = Number(booking.price_to_client_cents);
      const providerCosts = Number(booking.provider_costs_cents);

      // 1. Calculate proportional IVA
      const grossMargin = clientPrice - providerCosts;
      const totalIva = grossMargin > 0 ? Math.round((grossMargin / 1.19) * 0.19) : 0;
      
      // Calculate fraction this abono represents of total price
      const fraction = clientPrice > 0 ? (paymentAmount / clientPrice) : 0;
      const proportionalIva = Math.round(totalIva * fraction);

      // 2. Log proportional IVA transfer inside ledger
      if (proportionalIva > 0) {
        const { error: ivaErr } = await supabase.from("ledger").insert({
          booking_id: booking.id,
          amount_cents: proportionalIva,
          category: "client_payment_iva",
          created_by: currentUser.id,
          description: `Traslado IVA proporcional (19% sobre margen) por abono conciliado de ${booking.client_name}`,
          is_approved: true
        });
        if (ivaErr) throw ivaErr;
      }

      // 3. Mark payment as approved/conciliated
      const { error: appErr } = await supabase
        .from("ledger")
        .update({ is_approved: true })
        .eq("id", ledgerEntry.id);
      if (appErr) throw appErr;

      // 4. Update booking status to "confirmada" if it was "cotizacion"
      const currentStatus = booking.status;
      const nextStatus = currentStatus === "cotizacion" ? "confirmada" : currentStatus;

      const { error: bookErr } = await supabase
        .from("bookings")
        .update({
          status: nextStatus,
          commission_status_hito1: "liberado" // Release Hito 1 (40% commission)
        })
        .eq("id", booking.id);
      
      if (bookErr) throw bookErr;

      // 5. Seed default logistics tasks if booking was converted to confirmada
      if (currentStatus === "cotizacion") {
        const startD = new Date(booking.start_date);
        const endD = new Date(booking.end_date);
        
        const taskVoucherDue = new Date(startD.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
        const taskCheckinDue = new Date(startD.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
        const taskFeedbackDue = new Date(endD.getTime() + 1 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

        const { error: taskErr } = await supabase.from("tasks").insert([
          { booking_id: booking.id, type: "upload_voucher", due_date: taskVoucherDue, status: "pendiente" },
          { booking_id: booking.id, type: "confirm_checkin", due_date: taskCheckinDue, status: "pendiente" },
          { booking_id: booking.id, type: "customer_feedback", due_date: taskFeedbackDue, status: "pendiente" }
        ]);
        if (taskErr) throw taskErr;
      }

      // 6. Log activity
      await supabase.from("activity_log").insert({
        profile_id: currentUser.id,
        action: "approve_payment",
        details: { ledger_id: ledgerEntry.id, booking_id: booking.id, amount_cents: paymentAmount }
      });

      alert("¡Abono conciliado con éxito! Proporción de IVA trasladada a la bolsa y comisión Hito 1 liberada.");
      fetchAllData();
    } catch (err: any) {
      alert(err.message || "Error al conciliar abono.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Generate monthly OpEx from templates
  const handleGenerateOpex = async () => {
    try {
      setIsSubmitting(true);
      
      const today = new Date();
      // Year and month string: YYYY-MM
      const currentYear = today.getFullYear();
      const currentMonth = String(today.getMonth() + 1).padStart(2, "0");

      // Verify if opex is already generated for this month
      const { data: existing } = await supabase
        .from("opex_instances")
        .select("id")
        .gte("due_date", `${currentYear}-${currentMonth}-01`)
        .lte("due_date", `${currentYear}-${currentMonth}-31`);

      if (existing && existing.length > 0) {
        alert("El OpEx para este mes ya fue generado anteriormente.");
        return;
      }

      // Insert templates as instances
      const instancesToInsert = opexTemplates.map((t) => {
        const due = `${currentYear}-${currentMonth}-${String(t.due_day).padStart(2, "0")}`;
        return {
          template_id: t.id,
          description: t.description,
          amount_cents: t.amount_cents,
          due_date: due,
          status: "pendiente"
        };
      });

      if (instancesToInsert.length === 0) {
        alert("No hay plantillas de OpEx configuradas para generar.");
        return;
      }

      const { error: insErr } = await supabase.from("opex_instances").insert(instancesToInsert);
      if (insErr) throw insErr;

      alert(`OpEx del mes generado correctamente: ${instancesToInsert.length} gastos pendientes.`);
      fetchAllData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Pay OpEx instance
  const handlePayOpex = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opexReceiptName || !isPayOpexModalOpen) return;

    try {
      setIsSubmitting(true);
      const opex = isPayOpexModalOpen;

      // 1. Update opex instance to paid
      const { error: opErr } = await supabase
        .from("opex_instances")
        .update({
          status: "pagado",
          paid_at: new Date().toISOString(),
          receipt_url: `https://obdittzadombucikohyd.supabase.co/storage/v1/object/public/documents/opex/${opex.id}/${opexReceiptName}`
        })
        .eq("id", opex.id);

      if (opErr) throw opErr;

      // 2. Log in Ledger as opex outflow
      const { error: ledgErr } = await supabase.from("ledger").insert({
        amount_cents: -Number(opex.amount_cents),
        category: "opex",
        created_by: currentUser.id,
        description: `Pago de Gasto Fijo: ${opex.description} (Archivo Soporte: ${opexReceiptName})`,
        is_approved: true
      });

      if (ledgErr) throw ledgErr;

      alert("OpEx marcado como pagado y descontado del Libro Mayor.");
      setOpexReceiptName("");
      setIsPayOpexModalOpen(null);
      fetchAllData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Partner Vault withdrawal request
  const handleRequestWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!withdrawPartnerId || withdrawAmount <= 0) return;

    // Check balance
    const partnerProfile = partners.find((p) => p.id === withdrawPartnerId);
    if (!partnerProfile || Number(partnerProfile.vault_balance_cents) < Math.round(withdrawAmount * 100)) {
      alert("El socio seleccionado no cuenta con suficiente saldo de ahorro en su bóveda.");
      return;
    }

    try {
      setIsSubmitting(true);
      
      const res = await fetch("/api/withdrawals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile_id: withdrawPartnerId,
          amount_cents: Math.round(withdrawAmount * 100)
        })
      });
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || "Error al registrar la solicitud de retiro.");
      }

      alert("Solicitud de retiro registrada en caja. Pendiente de transferencia de Jean.");
      setWithdrawPartnerId("");
      setWithdrawAmount(0);
      setIsWithdrawModalOpen(false);
      fetchAllData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Confirm withdrawal payment (Jean uploads transfer support)
  const handleConfirmWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!withdrawReceiptName || !isConfirmWithdrawModalOpen) return;

    try {
      setIsSubmitting(true);
      const withdraw = isConfirmWithdrawModalOpen;

      // 1. Fetch current partner profile
      const { data: partner } = await supabase
        .from("profiles")
        .select("vault_balance_cents, full_name")
        .eq("id", withdraw.profile_id)
        .single();

      if (!partner) throw new Error("No se encontró el perfil del socio.");

      const newBalance = Number(partner.vault_balance_cents) - Number(withdraw.amount_cents);

      if (newBalance < 0) {
        throw new Error("El saldo del socio quedaría en negativo.");
      }

      // 2. Deduct vault balance from profile
      const { error: profErr } = await supabase
        .from("profiles")
        .update({ vault_balance_cents: newBalance })
        .eq("id", withdraw.profile_id);

      if (profErr) throw profErr;

      // 3. Mark withdrawal request as paid
      const { error: wErr } = await supabase
        .from("vault_withdrawals")
        .update({
          status: "transferido",
          receipt_url: `https://obdittzadombucikohyd.supabase.co/storage/v1/object/public/documents/withdrawals/${withdraw.id}/${withdrawReceiptName}`
        })
        .eq("id", withdraw.id);

      if (wErr) throw wErr;

      // 4. Log in Ledger as partner_withdrawal outflow
      const { error: ledgErr } = await supabase.from("ledger").insert({
        amount_cents: -Number(withdraw.amount_cents),
        category: "partner_withdrawal",
        created_by: currentUser.id,
        description: `Liquidación Retiro de Bóveda: ${partner.full_name} (Archivo Soporte: ${withdrawReceiptName})`,
        is_approved: true
      });

      if (ledgErr) throw ledgErr;

      alert("Retiro liquidado con éxito. Balance actualizado en la bóveda del socio.");
      setWithdrawReceiptName("");
      setIsConfirmWithdrawModalOpen(null);
      fetchAllData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in text-xs md:text-sm">
      
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 p-6 bg-slate-900/30 border border-white/5 rounded-3xl backdrop-blur-xl shadow-xl">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-slate-100 uppercase tracking-wide">Caja y Flujos Contables</h1>
          <p className="text-slate-400 text-xs mt-1">Libro mayor inmutable, conciliación de Bancolombia, OpEx mensual y Bóvedas de socios.</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setIsExpenseModalOpen(true)}
            className="px-4 py-2.5 bg-red-950/40 border border-red-500/20 text-red-400 font-bold rounded-xl hover:bg-red-950/60 transition-all duration-200 cursor-pointer text-xs"
          >
            Registrar Gasto Extraordinario
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-white/5 gap-2">
        <button
          onClick={() => setActiveTab("ledger")}
          className={`pb-4 px-4 font-bold text-xs uppercase tracking-widest border-b-2 transition-all duration-200 cursor-pointer ${
            activeTab === "ledger" ? "border-indigo-500 text-slate-100" : "border-transparent text-slate-500 hover:text-slate-300"
          }`}
        >
          Libro Mayor ({ledger.length})
        </button>
        <button
          onClick={() => setActiveTab("conciliacion")}
          className={`pb-4 px-4 font-bold text-xs uppercase tracking-widest border-b-2 transition-all duration-200 cursor-pointer ${
            activeTab === "conciliacion" ? "border-indigo-500 text-slate-100" : "border-transparent text-slate-500 hover:text-slate-300"
          }`}
        >
          Conciliaciones Pendientes ({pendingPayments.length})
        </button>
        <button
          onClick={() => setActiveTab("opex")}
          className={`pb-4 px-4 font-bold text-xs uppercase tracking-widest border-b-2 transition-all duration-200 cursor-pointer ${
            activeTab === "opex" ? "border-indigo-500 text-slate-100" : "border-transparent text-slate-500 hover:text-slate-300"
          }`}
        >
          Gastos OpEx ({opexInstances.filter((o) => o.status === "pendiente").length} Pendientes)
        </button>
        <button
          onClick={() => setActiveTab("bovedas")}
          className={`pb-4 px-4 font-bold text-xs uppercase tracking-widest border-b-2 transition-all duration-200 cursor-pointer ${
            activeTab === "bovedas" ? "border-indigo-500 text-slate-100" : "border-transparent text-slate-500 hover:text-slate-300"
          }`}
        >
          Bóvedas de Socios ({withdrawals.filter((w) => w.status === "pendiente").length} Retiros)
        </button>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-400 text-xs">Cargando flujos contables...</p>
        </div>
      ) : (
        <div className="p-6 bg-slate-950/20 border border-white/5 rounded-3xl shadow-2xl">
          
          {/* TAB 1: LEDGER */}
          {activeTab === "ledger" && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-200 tracking-wide uppercase">Registro Inmutable de Movimientos</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/5 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                      <th className="py-3 px-4">Fecha</th>
                      <th className="py-3 px-4">Detalle</th>
                      <th className="py-3 px-4">Categoría</th>
                      <th className="py-3 px-4 text-center">Estado Conciliación</th>
                      <th className="py-3 px-4 text-right">Monto (COP)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-slate-300 text-xs font-semibold">
                    {ledger.map((l) => (
                      <tr key={l.id} className="hover:bg-white/5">
                        <td className="py-3.5 px-4">{new Date(l.created_at).toLocaleDateString()}</td>
                        <td className="py-3.5 px-4">
                          <div className="flex flex-col">
                            <span className="text-slate-200">{l.description}</span>
                            {l.bookings && <span className="text-[10px] text-slate-500 font-bold">Reserva: {l.bookings.client_name}</span>}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-[10px] text-slate-400 uppercase">{l.category.replace("_", " ")}</td>
                        <td className="py-3.5 px-4 text-center">
                          <span className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                            l.is_approved ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20"
                          }`}>
                            {l.is_approved ? "Conciliado" : "Pendiente"}
                          </span>
                        </td>
                        <td className={`py-3.5 px-4 text-right font-black ${Number(l.amount_cents) >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                          {Number(l.amount_cents) >= 0 ? "+" : ""}{formatCOP(Number(l.amount_cents))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: CONCILIACION */}
          {activeTab === "conciliacion" && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-200 tracking-wide uppercase">Bandeja de Aprobación de Abonos de Clientes</h3>
              {pendingPayments.length === 0 ? (
                <div className="py-12 border border-dashed border-white/5 rounded-2xl text-center">
                  <p className="text-slate-500 text-xs">No hay abonos pendientes de conciliar con Bancolombia.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pendingPayments.map((p) => (
                    <div key={p.id} className="p-5 bg-slate-900/30 border border-white/5 rounded-2xl flex flex-col justify-between hover:border-white/10 transition-all duration-200 relative">
                      <div>
                        <div className="flex justify-between items-start">
                          <span className="text-[10px] bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 px-2 py-0.5 rounded font-extrabold uppercase">
                            Pendiente de Conciliar
                          </span>
                          <span className="text-[10px] text-slate-500 font-bold">{new Date(p.created_at).toLocaleDateString()}</span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-200 mt-3">{p.description}</h4>
                        <p className="text-[11px] text-slate-400 mt-1">Asociado a cliente: <span className="text-slate-200 font-bold">{p.bookings?.client_name}</span></p>
                        
                        <div className="mt-3 p-3 bg-slate-950/60 border border-white/5 rounded-xl text-[10px] space-y-1">
                          <div className="flex justify-between">
                            <span className="text-slate-500">Monto abono:</span>
                            <span className="text-slate-100 font-bold">{formatCOP(Number(p.amount_cents))}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">IVA Proporcional a trasladar:</span>
                            <span className="text-indigo-400 font-bold">
                              {(() => {
                                const gross = Number(p.bookings?.price_to_client_cents) - Number(p.bookings?.provider_costs_cents);
                                const totalIva = gross > 0 ? Math.round((gross / 1.19) * 0.19) : 0;
                                const fraction = Number(p.bookings?.price_to_client_cents) > 0 ? (Number(p.amount_cents) / Number(p.bookings?.price_to_client_cents)) : 0;
                                return formatCOP(Math.round(totalIva * fraction));
                              })()}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 pt-4 border-t border-white/5 flex gap-2 justify-end">
                        <button
                          onClick={() => handleApprovePayment(p)}
                          disabled={isSubmitting}
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs transition-all duration-200 cursor-pointer disabled:opacity-50"
                        >
                          Aprobar Abono en Bancolombia
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: OPEX */}
          {activeTab === "opex" && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-bold text-slate-200 tracking-wide uppercase">Gastos Fijos Operacionales</h3>
                <button
                  onClick={handleGenerateOpex}
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs cursor-pointer shadow transition-all duration-200"
                >
                  Generar OpEx Pendiente del Mes
                </button>
              </div>

              {/* Instances list */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest">OpEx del Periodo Actual</h4>
                {opexInstances.length === 0 ? (
                  <p className="text-slate-500 text-xs italic py-4">Haz click en "Generar OpEx Pendiente" para iniciar el mes.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {opexInstances.map((o) => (
                      <div key={o.id} className="p-4 bg-slate-900/30 border border-white/5 rounded-2xl flex items-center justify-between hover:border-white/10 transition-all duration-200">
                        <div>
                          <p className="text-xs font-bold text-slate-200">{o.description}</p>
                          <p className="text-[10px] text-slate-500 font-bold mt-0.5">Vencimiento: {o.due_date}</p>
                        </div>
                        <div className="text-right flex items-center gap-3">
                          <div>
                            <p className="text-xs font-bold text-slate-100">{formatCOP(Number(o.amount_cents))}</p>
                            <span className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                              o.status === "pagado" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-red-500/10 text-red-400 border border-red-500/20"
                            }`}>
                              {o.status}
                            </span>
                          </div>
                          {o.status === "pendiente" && (
                            <button
                              onClick={() => setIsPayOpexModalOpen(o)}
                              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg text-xs cursor-pointer"
                            >
                              Pagar
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Templates */}
              <div className="border-t border-white/5 pt-6 space-y-3">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Plantillas Recurrentes Configuradas</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {opexTemplates.map((t) => (
                    <div key={t.id} className="p-4 bg-slate-950/40 border border-white/5 rounded-xl text-xs">
                      <p className="font-bold text-slate-200">{t.description}</p>
                      <div className="mt-2 flex justify-between font-semibold">
                        <span className="text-slate-500">Monto:</span>
                        <span className="text-slate-300 font-bold">{formatCOP(Number(t.amount_cents))}</span>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <span className="text-slate-500">Día de cobro:</span>
                        <span className="text-slate-300 font-bold">Día {t.due_day}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}

          {/* TAB 4: BOVEDAS */}
          {activeTab === "bovedas" && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-bold text-slate-200 tracking-wide uppercase">Bóveda Histórica y Retiros de Dividendos</h3>
                <button
                  onClick={() => setIsWithdrawModalOpen(true)}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs cursor-pointer shadow"
                >
                  Solicitar Retiro
                </button>
              </div>

              {/* Vault Balances */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                {partners.map((partner) => {
                  let customPerc = "18% (Tech)";
                  if (partner.role === "socio_operativo") customPerc = "32% (Jean)";
                  else if (partner.role === "socio_mayoritario") customPerc = "50% (Luis)";

                  return (
                    <div key={partner.id} className="p-5 bg-slate-900/30 border border-white/5 rounded-2xl shadow-lg relative overflow-hidden">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Saldo Ahorro</span>
                      <h4 className="text-base font-extrabold text-slate-200 mt-2">{partner.full_name}</h4>
                      <p className="text-[10px] text-slate-400 font-semibold mt-1">Participación: {customPerc}</p>
                      <p className="text-xl font-black text-indigo-400 mt-3">{formatCOP(Number(partner.vault_balance_cents))}</p>
                    </div>
                  );
                })}
              </div>

              {/* Withdrawals List */}
              <div className="border-t border-white/5 pt-6 space-y-3">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Historial de Solicitudes de Retiro</h4>
                {withdrawals.length === 0 ? (
                  <p className="text-slate-500 text-xs italic py-4">No hay registros de retiros solicitados.</p>
                ) : (
                  <div className="space-y-3">
                    {withdrawals.map((w) => (
                      <div key={w.id} className="p-4 bg-slate-900/30 border border-white/5 rounded-2xl flex items-center justify-between hover:border-white/10 transition-all duration-200">
                        <div>
                          <p className="text-xs font-bold text-slate-200">Retiro solicitado por: {w.profiles?.full_name}</p>
                          <p className="text-[10px] text-slate-500 font-bold mt-0.5">Fecha: {new Date(w.created_at).toLocaleDateString()}</p>
                        </div>
                        <div className="text-right flex items-center gap-3">
                          <div>
                            <p className="text-xs font-bold text-slate-100">{formatCOP(Number(w.amount_cents))}</p>
                            <span className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                              w.status === "transferido" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20"
                            }`}>
                              {w.status}
                            </span>
                          </div>
                          {w.status === "pendiente" && (userRole === "admin_maestro" || userRole === "socio_operativo") && (
                            <button
                              onClick={() => setIsConfirmWithdrawModalOpen(w)}
                              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg text-xs cursor-pointer"
                            >
                              Liquidar Retiro
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      )}

      {/* --- EXTRAORDINARY EXPENSE MODAL --- */}
      {isExpenseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-950 border border-white/10 rounded-2xl p-6 text-slate-100 space-y-4">
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider">Registrar Gasto Extraordinario / Salida</h3>
            <form onSubmit={handleRegisterExpense} className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-slate-500 font-bold uppercase">Monto Gasto (COP)</label>
                <input
                  type="number"
                  value={expenseAmount || ""}
                  onChange={(e) => setExpenseAmount(Number(e.target.value))}
                  className="bg-slate-900 border border-white/5 rounded px-2.5 py-1.5 text-xs text-slate-200"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-slate-500 font-bold uppercase">Categoría</label>
                <select
                  value={expenseCategory}
                  onChange={(e) => setExpenseCategory(e.target.value)}
                  className="bg-slate-900 border border-white/5 rounded px-2 py-1.5 text-xs text-slate-200"
                >
                  <option value="opex">Gasto Fijo OpEx</option>
                  <option value="emergency_loss">Pérdida de Emergencia (Afecta socios)</option>
                  <option value="commission_payout">Pago Comisión Asesora</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-slate-500 font-bold uppercase">Descripción Detallada</label>
                <input
                  type="text"
                  value={expenseDesc}
                  onChange={(e) => setExpenseDesc(e.target.value)}
                  className="bg-slate-900 border border-white/5 rounded px-2.5 py-1.5 text-xs text-slate-200"
                  required
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setIsExpenseModalOpen(false)}
                  className="px-3.5 py-2 bg-slate-900 border border-white/5 rounded-lg text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg text-xs cursor-pointer"
                >
                  Registrar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- PAY OPEX MODAL --- */}
      {isPayOpexModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-950 border border-white/10 rounded-2xl p-6 text-slate-100 space-y-4">
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider">Registrar Pago de OpEx Fijo</h3>
            <p className="text-xs text-slate-400">Gasto: <span className="text-slate-200 font-bold">{isPayOpexModalOpen.description}</span> - Monto: {formatCOP(Number(isPayOpexModalOpen.amount_cents))}</p>
            
            <form onSubmit={handlePayOpex} className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-slate-500 font-bold uppercase">Archivo Comprobante (Obligatorio) *</label>
                <input
                  type="text"
                  value={opexReceiptName}
                  onChange={(e) => setOpexReceiptName(e.target.value)}
                  placeholder="Ej. transferencia_arriendo_junio.pdf"
                  className="bg-slate-900 border border-white/5 rounded px-2.5 py-1.5 text-xs text-slate-200"
                  required
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setIsPayOpexModalOpen(null)}
                  className="px-3.5 py-2 bg-slate-900 border border-white/5 rounded-lg text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg text-xs cursor-pointer"
                >
                  Confirmar Pago
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- REQUEST WITHDRAWAL MODAL --- */}
      {isWithdrawModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-950 border border-white/10 rounded-2xl p-6 text-slate-100 space-y-4">
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider">Solicitar Retiro de Bóveda Histórica</h3>
            <form onSubmit={handleRequestWithdrawal} className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-slate-500 font-bold uppercase">Socio Solicitante</label>
                <select
                  value={withdrawPartnerId}
                  onChange={(e) => setWithdrawPartnerId(e.target.value)}
                  className="bg-slate-900 border border-white/5 rounded px-2 py-1.5 text-xs text-slate-200"
                  required
                >
                  <option value="">-- Selecciona socio --</option>
                  {partners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name} (Saldo: {formatCOP(Number(p.vault_balance_cents))})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-slate-500 font-bold uppercase">Monto Retiro (COP)</label>
                <input
                  type="number"
                  value={withdrawAmount || ""}
                  onChange={(e) => setWithdrawAmount(Number(e.target.value))}
                  className="bg-slate-900 border border-white/5 rounded px-2.5 py-1.5 text-xs text-slate-200"
                  required
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setIsWithdrawModalOpen(false)}
                  className="px-3.5 py-2 bg-slate-900 border border-white/5 rounded-lg text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg text-xs cursor-pointer"
                >
                  Solicitar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- CONFIRM WITHDRAWAL LIQUIDATION MODAL --- */}
      {isConfirmWithdrawModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-950 border border-white/10 rounded-2xl p-6 text-slate-100 space-y-4">
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider">Liquidar Retiro de Socio (Transferencia)</h3>
            <p className="text-xs text-slate-400">Monto a liquidar: <span className="text-slate-200 font-bold">{formatCOP(Number(isConfirmWithdrawModalOpen.amount_cents))}</span></p>
            
            <form onSubmit={handleConfirmWithdrawal} className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-slate-500 font-bold uppercase">Archivo Comprobante Bancario *</label>
                <input
                  type="text"
                  value={withdrawReceiptName}
                  onChange={(e) => setWithdrawReceiptName(e.target.value)}
                  placeholder="Ej. transferencia_retiro_luis.pdf"
                  className="bg-slate-900 border border-white/5 rounded px-2.5 py-1.5 text-xs text-slate-200"
                  required
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setIsConfirmWithdrawModalOpen(null)}
                  className="px-3.5 py-2 bg-slate-900 border border-white/5 rounded-lg text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg text-xs cursor-pointer"
                >
                  Confirmar Transferencia
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
