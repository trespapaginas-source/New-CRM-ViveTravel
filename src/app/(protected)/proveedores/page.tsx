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

export default function ProveedoresPage() {
  const supabase = createClient();

  const [activeTab, setActiveTab] = useState<"directorio" | "creditos">("directorio");
  const [credits, setCredits] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [providerName, setProviderName] = useState("");
  const [amount, setAmount] = useState<number>(0);
  const [originalBookingId, setOriginalBookingId] = useState("");

  const mockupProviders = [
    { name: "Avianca", type: "Aerolínea", contact: "corporativo@avianca.com", phone: "+57 (601) 307-8111", region: "Nacional/Internacional" },
    { name: "LATAM Airlines", type: "Aerolínea", contact: "agencias.co@latam.com", phone: "+57 (601) 745-2020", region: "Nacional/Internacional" },
    { name: "Decameron Hotels", type: "Hospedaje", contact: "reservas.bogota@decameron.com", phone: "+57 (601) 628-0000", region: "Nacional/Caribe" },
    { name: "Wingo", type: "Aerolínea", contact: "soporteagencias@wingo.com", phone: "+57 (601) 307-7500", region: "Nacional/Centroamérica" },
    { name: "On Vacation", type: "Hospedaje", contact: "convenios@onvacation.com", phone: "+57 318 735-0000", region: "Nacional (Amazonas/San Andrés)" }
  ];

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        // Fetch credits
        const { data: creditsData } = await supabase.from("provider_credits").select("*, bookings(client_name)").order("created_at", { ascending: false });
        if (creditsData) setCredits(creditsData);

        // Fetch bookings for dropdown
        const { data: bookingsData } = await supabase.from("bookings").select("id, client_name, start_date").neq("status", "cotizacion");
        if (bookingsData) setBookings(bookingsData);
      } catch (err: any) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const handleRegisterCredit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!providerName || amount <= 0) return;

    try {
      setIsSubmitting(true);
      const amountCents = Math.round(amount * 100);

      const { error: cErr } = await supabase.from("provider_credits").insert({
        provider_name: providerName,
        amount_cents: amountCents,
        remaining_amount_cents: amountCents,
        original_booking_id: originalBookingId || null,
        status: "disponible"
      });

      if (cErr) throw cErr;

      alert("Nota de crédito de proveedor registrada con éxito.");
      setProviderName("");
      setAmount(0);
      setOriginalBookingId("");
      setIsModalOpen(false);
      
      // Refresh
      const { data: creditsData } = await supabase.from("provider_credits").select("*, bookings(client_name)").order("created_at", { ascending: false });
      if (creditsData) setCredits(creditsData);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUseCreditFully = async (creditId: string) => {
    if (!confirm("¿Deseas marcar esta nota de crédito como agotada?")) return;
    try {
      const { error: uErr } = await supabase
        .from("provider_credits")
        .update({ remaining_amount_cents: 0, status: "agotado" })
        .eq("id", creditId);
      if (uErr) throw uErr;

      alert("Nota de crédito agotada.");
      
      // Refresh
      const { data: creditsData } = await supabase.from("provider_credits").select("*, bookings(client_name)").order("created_at", { ascending: false });
      if (creditsData) setCredits(creditsData);
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in text-xs md:text-sm">
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 p-6 bg-slate-900/30 border border-white/5 rounded-3xl backdrop-blur-xl shadow-xl">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-slate-100 uppercase tracking-wide">Proveedores y Notas de Crédito</h1>
          <p className="text-slate-400 text-xs mt-1">Directorio de contactos turísticos y control de saldos a favor disponibles por cancelaciones.</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-2xl transition-all duration-200 cursor-pointer shadow-lg shadow-indigo-600/10 active:scale-95 flex items-center gap-2"
        >
          <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Registrar Nota de Crédito
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-white/5 gap-2">
        <button
          onClick={() => setActiveTab("directorio")}
          className={`pb-4 px-4 font-bold text-xs uppercase tracking-widest border-b-2 transition-all duration-200 cursor-pointer ${
            activeTab === "directorio" ? "border-indigo-500 text-slate-100" : "border-transparent text-slate-500 hover:text-slate-300"
          }`}
        >
          Directorio de Proveedores
        </button>
        <button
          onClick={() => setActiveTab("creditos")}
          className={`pb-4 px-4 font-bold text-xs uppercase tracking-widest border-b-2 transition-all duration-200 cursor-pointer ${
            activeTab === "creditos" ? "border-indigo-500 text-slate-100" : "border-transparent text-slate-500 hover:text-slate-300"
          }`}
        >
          Notas de Crédito a Favor ({credits.filter((c) => c.status === "disponible").length})
        </button>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-400 text-xs">Cargando directorio de proveedores...</p>
        </div>
      ) : (
        <div className="p-6 bg-slate-950/20 border border-white/5 rounded-3xl shadow-2xl">
          
          {/* TAB 1: DIRECTORY */}
          {activeTab === "directorio" && (
            <div className="space-y-6">
              <h3 className="text-sm font-bold text-slate-200 tracking-wide uppercase">Contactos Estratégicos (Operativos)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {mockupProviders.map((p, idx) => (
                  <div key={idx} className="p-5 bg-slate-900/30 border border-white/5 rounded-2xl flex flex-col justify-between hover:border-white/10 transition-all duration-200 relative overflow-hidden">
                    <div>
                      <div className="flex justify-between items-center mb-3">
                        <span className="text-[9px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded font-extrabold uppercase">
                          {p.type}
                        </span>
                        <span className="text-[10px] text-slate-500 font-bold">{p.region}</span>
                      </div>
                      <h4 className="text-sm font-black text-slate-100">{p.name}</h4>
                      
                      <div className="mt-4 space-y-2 text-xs">
                        <div className="flex items-center gap-2 text-slate-300">
                          <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                          </svg>
                          <span>{p.contact}</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-300">
                          <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.94.725l.548 2.2a1 1 0 01-.321.988l-1.305.98a10.582 10.582 0 004.872 4.872l.98-1.305a1 1 0 01.988-.321l2.2.548a1 1 0 01.725.94V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                          </svg>
                          <span>{p.phone}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: CREDIT NOTES */}
          {activeTab === "creditos" && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-200 tracking-wide uppercase">Notas de Crédito Disponibles (Saldos a favor)</h3>
              {credits.length === 0 ? (
                <div className="py-12 border border-dashed border-white/5 rounded-2xl text-center">
                  <p className="text-slate-500 text-xs">No hay notas de crédito registradas.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/5 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                        <th className="py-3 px-4">Proveedor</th>
                        <th className="py-3 px-4">Reserva Origen</th>
                        <th className="py-3 px-4">Fecha Creación</th>
                        <th className="py-3 px-4">Monto Original</th>
                        <th className="py-3 px-4">Saldo Restante</th>
                        <th className="py-3 px-4 text-center">Estado</th>
                        <th className="py-3 px-4 text-right">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-slate-300 text-xs font-semibold">
                      {credits.map((c) => (
                        <tr key={c.id} className="hover:bg-white/5">
                          <td className="py-3.5 px-4 font-bold text-slate-100">{c.provider_name}</td>
                          <td className="py-3.5 px-4">{c.bookings?.client_name || "N/A"}</td>
                          <td className="py-3.5 px-4">{new Date(c.created_at).toLocaleDateString()}</td>
                          <td className="py-3.5 px-4">{formatCOP(Number(c.amount_cents))}</td>
                          <td className="py-3.5 px-4 text-indigo-400 font-bold">{formatCOP(Number(c.remaining_amount_cents))}</td>
                          <td className="py-3.5 px-4 text-center">
                            <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase ${
                              c.status === "disponible" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-slate-800 text-slate-400 border border-slate-700/50"
                            }`}>
                              {c.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {c.status === "disponible" && (
                              <button
                                onClick={() => handleUseCreditFully(c.id)}
                                className="px-3.5 py-1.5 bg-red-950/40 hover:bg-red-950/60 border border-red-500/20 text-red-400 rounded-xl transition-all duration-200 cursor-pointer"
                              >
                                Agotar Nota
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

        </div>
      )}

      {/* --- REGISTER CREDIT NOTE MODAL --- */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-950 border border-white/10 rounded-2xl p-6 text-slate-100 space-y-4">
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider">Registrar Nota de Crédito de Proveedor</h3>
            <form onSubmit={handleRegisterCredit} className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-slate-500 font-bold uppercase font-sans">Proveedor *</label>
                <input
                  type="text"
                  value={providerName}
                  onChange={(e) => setProviderName(e.target.value)}
                  placeholder="Ej. Avianca"
                  className="bg-slate-900 border border-white/5 rounded px-2.5 py-1.5 text-xs text-slate-200"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-slate-500 font-bold uppercase font-sans">Monto del Saldo a Favor (COP) *</label>
                <input
                  type="number"
                  value={amount || ""}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="bg-slate-900 border border-white/5 rounded px-2.5 py-1.5 text-xs text-slate-200"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-slate-500 font-bold uppercase">Reserva Origen (Opcional)</label>
                <select
                  value={originalBookingId}
                  onChange={(e) => setOriginalBookingId(e.target.value)}
                  className="bg-slate-900 border border-white/5 rounded px-2 py-1.5 text-xs text-slate-200"
                >
                  <option value="">-- Selecciona reserva --</option>
                  {bookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.client_name} (Fecha: {b.start_date})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-2 bg-slate-900 border border-white/5 rounded-lg text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg text-xs cursor-pointer"
                >
                  {isSubmitting ? "Registrando..." : "Registrar Nota"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
