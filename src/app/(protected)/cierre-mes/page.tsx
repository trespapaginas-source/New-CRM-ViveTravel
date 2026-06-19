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

export default function CierreMesPage() {
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);

  // Financial aggregates for calculations
  const [incomeSum, setIncomeSum] = useState(0);
  const [providerSum, setProviderSum] = useState(0);
  const [opexSum, setOpexSum] = useState(0);
  const [emergencySum, setEmergencySum] = useState(0);
  const [commissionSum, setCommissionSum] = useState(0);
  
  const [historyClosures, setHistoryClosures] = useState<any[]>([]);
  const [partners, setPartners] = useState<any[]>([]);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        setCurrentUser(user);

        // Fetch ledger entries for the current month to calculate suggested closure values
        const today = new Date();
        const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1).toISOString();
        const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59).toISOString();

        const { data: currentMonthLedger } = await supabase
          .from("ledger")
          .select("*")
          .gte("created_at", startOfMonth)
          .lte("created_at", endOfMonth);

        if (currentMonthLedger) {
          let income = 0;
          let provider = 0;
          let opex = 0;
          let emergency = 0;
          let comms = 0;

          currentMonthLedger.forEach((l) => {
            const amount = Number(l.amount_cents);
            if (l.category === "client_payment" && l.is_approved) {
              income += amount;
            } else if (l.category === "provider_payment") {
              provider += Math.abs(amount); // Outflow
            } else if (l.category === "opex") {
              opex += Math.abs(amount);
            } else if (l.category === "emergency_loss") {
              emergency += Math.abs(amount);
            } else if (l.category === "commission_payout") {
              // Wait, are these commissions to advisors? Yes.
              comms += Math.abs(amount);
            }
          });

          setIncomeSum(income);
          setProviderSum(provider);
          setOpexSum(opex);
          setEmergencySum(emergency);
          setCommissionSum(comms);
        }

        // Fetch partners vault info
        const { data: profilesData } = await supabase
          .from("profiles")
          .select("*")
          .in("role", ["admin_maestro", "socio_operativo", "socio_mayoritario"])
          .order("role");
        if (profilesData) setPartners(profilesData);

        // Fetch historical closure logs
        const { data: closureLogs } = await supabase
          .from("activity_log")
          .select("*")
          .eq("action", "month_closure")
          .order("created_at", { ascending: false });
        if (closureLogs) setHistoryClosures(closureLogs);

      } catch (err: any) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  // Suggested calculations
  const totalOutflows = providerSum + opexSum + emergencySum + commissionSum;
  const suggestedNetUtility = Math.max(0, incomeSum - totalOutflows);
  
  // 15% agency reserve
  const reserveAmount = Math.round(suggestedNetUtility * 0.15);
  // 85% distributable
  const distributableAmount = suggestedNetUtility - reserveAmount;
  
  // Luis: 50%
  const luisAmount = Math.round(distributableAmount * 0.50);
  // Jean: 32%
  const jeanAmount = Math.round(distributableAmount * 0.32);
  // Tech: remaining cents (distributable - Luis - Jean)
  const techAmount = Math.max(0, distributableAmount - luisAmount - jeanAmount);

  const handleExecuteClosure = async () => {
    if (suggestedNetUtility <= 0) {
      alert("No hay utilidad neta positiva para dispersar en este periodo.");
      return;
    }

    if (!confirm("¿Estás seguro de que deseas cerrar el mes y realizar la dispersión de dividendos en las bóvedas de los socios? Esta acción es inmutable y registrará los asientos contables definitivos.")) return;

    try {
      setIsSubmitting(true);

      // 1. Log agency reserve transfer in general ledger (positive value to signify reserve bag growth)
      if (reserveAmount > 0) {
        const { error: rErr } = await supabase.from("ledger").insert({
          amount_cents: reserveAmount,
          category: "reserve_transfer",
          created_by: currentUser.id,
          description: `Traslado del 15% de la utilidad mensual al Fondo de Reserva de la Agencia.`,
          is_approved: true
        });
        if (rErr) throw rErr;
      }

      // 2. Distribute dividend to profiles & log general ledger outflows
      const distributionData = [
        { role: "socio_mayoritario", amount: luisAmount, label: "Luis (50%)" },
        { role: "socio_operativo", amount: jeanAmount, label: "Jean (32%)" },
        { role: "admin_maestro", amount: techAmount, label: "Tecnología (18%)" }
      ];

      for (const dist of distributionData) {
        if (dist.amount <= 0) continue;

        // Find partner profile ID
        const partner = partners.find((p) => {
          if (dist.role === "admin_maestro") return p.role === "admin_maestro";
          if (dist.role === "socio_operativo") return p.role === "socio_operativo";
          return p.role === "socio_mayoritario";
        });

        if (partner) {
          const newVaultBalance = Number(partner.vault_balance_cents) + dist.amount;
          
          // Credit profile vault balance
          const { error: pErr } = await supabase
            .from("profiles")
            .update({ vault_balance_cents: newVaultBalance })
            .eq("id", partner.id);
          if (pErr) throw pErr;

          // Log outflow from general cash to partner vault in general ledger (outflow represents negative)
          const { error: lErr } = await supabase.from("ledger").insert({
            amount_cents: -dist.amount,
            category: "partner_withdrawal",
            created_by: currentUser.id,
            description: `Acreditación dividendo mensual ${dist.label} a su bóveda de ahorro.`,
            is_approved: true
          });
          if (lErr) throw lErr;
        }
      }

      // 3. Log global closure action in activity_log
      const today = new Date();
      const periodLabel = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;

      const { error: logErr } = await supabase.from("activity_log").insert({
        profile_id: currentUser.id,
        action: "month_closure",
        details: {
          period: periodLabel,
          utility_cents: suggestedNetUtility,
          reserve_cents: reserveAmount,
          luis_cents: luisAmount,
          jean_cents: jeanAmount,
          tech_cents: techAmount
        }
      });
      if (logErr) throw logErr;

      alert(`¡Cierre de mes completado con éxito! Se han dispersado los dividendos y se guardaron los registros de auditoría.`);
      
      // Refresh closure history list
      const { data: closureLogs } = await supabase
        .from("activity_log")
        .select("*")
        .eq("action", "month_closure")
        .order("created_at", { ascending: false });
      if (closureLogs) setHistoryClosures(closureLogs);

      // Refresh partner balances
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("*")
        .in("role", ["admin_maestro", "socio_operativo", "socio_mayoritario"])
        .order("role");
      if (profilesData) setPartners(profilesData);

    } catch (err: any) {
      alert(err.message || "Error al ejecutar el cierre de mes.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in text-xs md:text-sm">
      {/* Header Panel */}
      <div className="p-6 bg-slate-900/30 border border-white/5 rounded-3xl backdrop-blur-xl shadow-xl">
        <h1 className="text-xl md:text-2xl font-black text-slate-100 uppercase tracking-wide">Cierre de Mes y Dispersión</h1>
        <p className="text-slate-400 text-xs mt-1">Consola administrativa para Jean y Maestro. Calcula y liquida dividendos con el 15% de reserva corporativa.</p>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-400 text-xs">Cargando consola de cierre de mes...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Suggested Closure Widget */}
          <div className="lg:col-span-2 p-6 bg-slate-950/20 border border-white/5 rounded-3xl shadow-2xl space-y-6">
            <h3 className="text-sm font-bold text-slate-200 tracking-wide uppercase">Cálculo Sugerido del Periodo</h3>
            
            <div className="p-5 bg-slate-900/40 border border-white/5 rounded-2xl space-y-4">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400 font-bold">Ingresos Totales (Abonos Conciliados):</span>
                <span className="text-emerald-400 font-black text-sm">{formatCOP(incomeSum)}</span>
              </div>

              <div className="border-t border-white/5 pt-3 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">(-) Pagos a Proveedores del Mes:</span>
                  <span className="text-slate-300 font-bold">{formatCOP(providerSum)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">(-) Gastos OpEx del Mes:</span>
                  <span className="text-slate-300 font-bold">{formatCOP(opexSum)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">(-) Comisiones Pagadas Asesoras:</span>
                  <span className="text-slate-300 font-bold">{formatCOP(commissionSum)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">(-) Pérdidas de Emergencia:</span>
                  <span className="text-slate-300 font-bold">{formatCOP(emergencySum)}</span>
                </div>
              </div>

              <div className="border-t-2 border-white/5 pt-4 flex justify-between font-black text-sm">
                <span className="text-slate-200 uppercase tracking-wide">Utilidad Neta Sugerida:</span>
                <span className="text-indigo-400">{formatCOP(suggestedNetUtility)}</span>
              </div>
            </div>

            {/* Distribution Preview Card */}
            <div className="p-5 bg-slate-900/30 border border-white/5 rounded-2xl space-y-4">
              <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Esquema de Dispersión Contable</h4>
              
              <div className="p-4 bg-slate-950/60 border border-white/5 rounded-xl space-y-2 text-xs">
                <div className="flex justify-between font-bold text-indigo-300">
                  <span>Deducción Fondo Reserva (15%):</span>
                  <span>{formatCOP(reserveAmount)}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-400">
                  <span>Monto Distribuible Restante (85%):</span>
                  <span>{formatCOP(distributableAmount)}</span>
                </div>
                <div className="border-t border-white/5 pt-2.5 space-y-1.5">
                  <div className="flex justify-between font-medium">
                    <span className="text-slate-500">Luis - Socio Mayoritario (50%):</span>
                    <span className="text-slate-200 font-bold">{formatCOP(luisAmount)}</span>
                  </div>
                  <div className="flex justify-between font-medium">
                    <span className="text-slate-500">Jean - Socio Operativo (32%):</span>
                    <span className="text-slate-200 font-bold">{formatCOP(jeanAmount)}</span>
                  </div>
                  <div className="flex justify-between font-medium">
                    <span className="text-slate-500">Tecnología - Socio de Código (18%):</span>
                    <span className="text-slate-200 font-bold">{formatCOP(techAmount)}</span>
                  </div>
                </div>
              </div>

              <button
                onClick={handleExecuteClosure}
                disabled={isSubmitting || suggestedNetUtility <= 0}
                className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-600 disabled:cursor-not-allowed text-white font-bold rounded-2xl transition-all duration-200 shadow-xl shadow-indigo-600/10 cursor-pointer"
              >
                {isSubmitting ? "Ejecutando Dispersión..." : "Confirmar Cierre de Mes y Dispersar"}
              </button>
            </div>
          </div>

          {/* Historical closures list & Partner card */}
          <div className="space-y-6">
            
            {/* Vault Balance details */}
            <div className="p-6 bg-slate-950/20 border border-white/5 rounded-3xl shadow-xl space-y-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Saldos de Socios en Bóveda</h3>
              <div className="space-y-3">
                {partners.map((partner) => (
                  <div key={partner.id} className="p-3 bg-slate-900/20 border border-white/5 rounded-xl flex justify-between items-center text-xs">
                    <div>
                      <p className="font-bold text-slate-300">{partner.full_name}</p>
                      <p className="text-[9px] text-slate-500 font-bold mt-0.5 capitalize">{partner.role.replace("_", " ")}</p>
                    </div>
                    <span className="font-black text-slate-100">{formatCOP(Number(partner.vault_balance_cents))}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Closure logs */}
            <div className="p-6 bg-slate-950/20 border border-white/5 rounded-3xl shadow-xl flex-1 flex flex-col">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Historial de Cierres de Mes</h3>
              {historyClosures.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-8 border border-dashed border-white/5 rounded-2xl">
                  <p className="text-slate-500 text-xs">No hay cierres históricos.</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                  {historyClosures.map((log) => (
                    <div key={log.id} className="p-3.5 bg-slate-900/30 border border-white/5 rounded-xl text-[11px] space-y-1">
                      <div className="flex justify-between font-bold text-slate-300">
                        <span>Periodo: {log.details?.period || "N/A"}</span>
                        <span>{new Date(log.created_at).toLocaleDateString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Utilidad Total:</span>
                        <span className="text-slate-200 font-bold">{formatCOP(Number(log.details?.utility_cents))}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Reserva (15%):</span>
                        <span className="text-indigo-400 font-bold">{formatCOP(Number(log.details?.reserve_cents))}</span>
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
