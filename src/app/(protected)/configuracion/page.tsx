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

export default function ConfiguracionPage() {
  const supabase = createClient();

  const [activeTab, setActiveTab] = useState<"ajustes" | "logs" | "asesoras">("ajustes");
  const [logs, setLogs] = useState<any[]>([]);
  const [advisors, setAdvisors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Global settings state (synced with LocalStorage)
  const [trmMarginPct, setTrmMarginPct] = useState(3);
  const [financeLimitCOP, setFinanceLimitCOP] = useState(10000000);
  const [reservePct, setReservePct] = useState(15);

  useEffect(() => {
    // Load settings from LocalStorage if they exist
    const savedTrm = localStorage.getItem("setting_trm_margin_pct");
    const savedFinance = localStorage.getItem("setting_finance_limit_cop");
    const savedReserve = localStorage.getItem("setting_reserve_pct");

    if (savedTrm) setTrmMarginPct(Number(savedTrm));
    if (savedFinance) setFinanceLimitCOP(Number(savedFinance));
    if (savedReserve) setReservePct(Number(savedReserve));

    async function loadData() {
      try {
        setLoading(true);

        // Fetch activity logs
        const { data: logsData } = await supabase
          .from("activity_log")
          .select("*, profiles(full_name)")
          .order("created_at", { ascending: false })
          .limit(50);
        if (logsData) setLogs(logsData);

        // Fetch advisors list
        const { data: profilesData } = await supabase
          .from("profiles")
          .select("*")
          .eq("role", "asesor")
          .order("full_name");
        if (profilesData) setAdvisors(profilesData);

      } catch (err: any) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      localStorage.setItem("setting_trm_margin_pct", String(trmMarginPct));
      localStorage.setItem("setting_finance_limit_cop", String(financeLimitCOP));
      localStorage.setItem("setting_reserve_pct", String(reservePct));

      alert("¡Variables de configuración global actualizadas con éxito!");
    } catch (err: any) {
      alert("Error al guardar en almacenamiento local.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in text-xs md:text-sm">
      {/* Header Panel */}
      <div className="p-6 bg-slate-900/30 border border-white/5 rounded-3xl backdrop-blur-xl shadow-xl">
        <h1 className="text-xl md:text-2xl font-black text-slate-100 uppercase tracking-wide">Ajustes Generales e Historial</h1>
        <p className="text-slate-400 text-xs mt-1">Configura las reglas matemáticas del CRM, visualiza los logs de auditoría inmutables y administra asesoras.</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-white/5 gap-2">
        <button
          onClick={() => setActiveTab("ajustes")}
          className={`pb-4 px-4 font-bold text-xs uppercase tracking-widest border-b-2 transition-all duration-200 cursor-pointer ${
            activeTab === "ajustes" ? "border-indigo-500 text-slate-100" : "border-transparent text-slate-500 hover:text-slate-300"
          }`}
        >
          Parámetros Globales
        </button>
        <button
          onClick={() => setActiveTab("logs")}
          className={`pb-4 px-4 font-bold text-xs uppercase tracking-widest border-b-2 transition-all duration-200 cursor-pointer ${
            activeTab === "logs" ? "border-indigo-500 text-slate-100" : "border-transparent text-slate-500 hover:text-slate-300"
          }`}
        >
          Registro de Auditoría ({logs.length})
        </button>
        <button
          onClick={() => setActiveTab("asesoras")}
          className={`pb-4 px-4 font-bold text-xs uppercase tracking-widest border-b-2 transition-all duration-200 cursor-pointer ${
            activeTab === "asesoras" ? "border-indigo-500 text-slate-100" : "border-transparent text-slate-500 hover:text-slate-300"
          }`}
        >
          Directorio de Asesoras ({advisors.length})
        </button>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-400 text-xs">Cargando consola de ajustes...</p>
        </div>
      ) : (
        <div className="p-6 bg-slate-950/20 border border-white/5 rounded-3xl shadow-2xl">
          
          {/* TAB 1: PARAMETROS GLOBALES */}
          {activeTab === "ajustes" && (
            <div className="max-w-xl space-y-6">
              <h3 className="text-sm font-bold text-slate-200 tracking-wide uppercase">Modificar Variables de Negocio</h3>
              
              <form onSubmit={handleSaveSettings} className="space-y-5">
                <div className="p-5 bg-slate-900/30 border border-white/5 rounded-2xl space-y-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] text-slate-500 font-bold uppercase">Margen de Colchón TRM (%)</label>
                    <input
                      type="number"
                      value={trmMarginPct}
                      onChange={(e) => setTrmMarginPct(Number(e.target.value))}
                      className="bg-slate-950 border border-white/5 rounded px-3 py-2 text-xs text-slate-200"
                      min="0"
                      max="20"
                      required
                    />
                    <p className="text-[10px] text-slate-500">Porcentaje de seguridad sumado a la TRM oficial en cotizaciones internacionales.</p>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] text-slate-500 font-bold uppercase">Cupo Límite de Financiamiento Global (COP)</label>
                    <input
                      type="number"
                      value={financeLimitCOP}
                      onChange={(e) => setFinanceLimitCOP(Number(e.target.value))}
                      className="bg-slate-950 border border-white/5 rounded px-3 py-2 text-xs text-slate-200"
                      required
                    />
                    <p className="text-[10px] text-slate-500">Monto total máximo tolerado para adelantos operativos generales. Valor de fábrica: {formatCOP(1000000000)} COP.</p>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] text-slate-500 font-bold uppercase">Retención Fondo Reserva de Agencia (%)</label>
                    <input
                      type="number"
                      value={reservePct}
                      onChange={(e) => setReservePct(Number(e.target.value))}
                      className="bg-slate-950 border border-white/5 rounded px-3 py-2 text-xs text-slate-200"
                      min="0"
                      max="50"
                      required
                    />
                    <p className="text-[10px] text-slate-500">Fracción de la utilidad neta mensual que se reserva antes de la dispersión de dividendos.</p>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs cursor-pointer shadow transition-all duration-200"
                >
                  Guardar Cambios Administrativos
                </button>
              </form>
            </div>
          )}

          {/* TAB 2: AUDIT LOGS */}
          {activeTab === "logs" && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-200 tracking-wide uppercase">Historial de Operaciones y Auditoría</h3>
              {logs.length === 0 ? (
                <p className="text-slate-500 text-xs italic py-4">No se han registrado operaciones de auditoría.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/5 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                        <th className="py-3 px-4">Fecha</th>
                        <th className="py-3 px-4">Usuario</th>
                        <th className="py-3 px-4">Acción Realizada</th>
                        <th className="py-3 px-4 text-right">Detalles</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-slate-300 text-xs font-semibold">
                      {logs.map((l) => (
                        <tr key={l.id} className="hover:bg-white/5">
                          <td className="py-3.5 px-4">{new Date(l.created_at).toLocaleString()}</td>
                          <td className="py-3.5 px-4 font-bold text-slate-100">{l.profiles?.full_name || "Sistema"}</td>
                          <td className="py-3.5 px-4"><span className="px-2 py-0.5 bg-slate-800 text-[10px] text-indigo-400 rounded font-mono font-bold uppercase">{l.action}</span></td>
                          <td className="py-3.5 px-4 text-right font-mono text-[10px] text-slate-500">{JSON.stringify(l.details)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: ADVISORS */}
          {activeTab === "asesoras" && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-200 tracking-wide uppercase">Cuentas Comerciales Activas</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {advisors.map((adv) => (
                  <div key={adv.id} className="p-4 bg-slate-900/30 border border-white/5 rounded-2xl flex items-center justify-between hover:border-white/10">
                    <div>
                      <p className="text-xs font-bold text-slate-200">{adv.full_name}</p>
                      <p className="text-[10px] text-slate-500 font-bold mt-0.5">{adv.email}</p>
                    </div>
                    <span className="px-2.5 py-0.5 bg-purple-500/10 border border-purple-500/20 text-purple-400 rounded-full text-[10px] font-bold uppercase">
                      Activa
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      )}

    </div>
  );
}
