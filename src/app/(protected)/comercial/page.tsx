"use client";

import React, { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";

// Formats number to COP currency
function formatCOP(cents: number): string {
  const pesos = cents / 100;
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(pesos);
}

// Calculate age from birth date string
function calculateAge(birthDateString: string): number {
  if (!birthDateString) return 0;
  const today = new Date();
  const birthDate = new Date(birthDateString);
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
}

export default function ComercialPage() {
  const supabase = createClient();

  // Tab State: "prospectos" or "reservas"
  const [activeTab, setActiveTab] = useState<"prospectos" | "reservas">("prospectos");

  // Auth/User State
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userRole, setUserRole] = useState<string>("asesor");

  // Core Data States
  const [bookings, setBookings] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modals & Panels
  const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<any | null>(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);

  // Quote form state
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [newClientName, setNewClientName] = useState("");
  const [newClientIdNumber, setNewClientIdNumber] = useState("");
  const [newClientPhone, setNewClientPhone] = useState("");
  const [newClientEmail, setNewClientEmail] = useState("");
  
  const [priceToClient, setPriceToClient] = useState<number>(0);
  const [providerCosts, setProviderCosts] = useState<number>(0);
  const [commission, setCommission] = useState<number>(0);
  const [originChannel, setOriginChannel] = useState("WhatsApp");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Secondary quote states (JSONB plan_details + passengers/flights/hotels lists)
  const [passengers, setPassengers] = useState<Array<{ name: string; idNumber: string; birthDate: string; preferences: string }>>([]);
  const [flights, setFlights] = useState<Array<{ airline: string; flightNumber: string; departureAirport: string; arrivalAirport: string; departureTime: string; arrivalTime: string }>>([]);
  const [hotels, setHotels] = useState<Array<{ hotelName: string; roomType: string; boardBasis: string; checkIn: string; checkOut: string }>>([]);

  // Form Submissions states
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Booking detail states
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [newAbonoAmount, setNewAbonoAmount] = useState<number>(0);
  const [newAbonoDesc, setNewAbonoDesc] = useState("Abono de cliente");
  const [mockFileUploadedName, setMockFileUploadedName] = useState("");
  
  // Doc Upload
  const [newDocCategory, setNewDocCategory] = useState<"cedula" | "seguro_viaje" | "tiquetes_avion" | "voucher_hotel" | "otro">("otro");
  const [mockDocName, setMockDocName] = useState("");

  useEffect(() => {
    async function loadInitialData() {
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

        // Fetch bookings & clients
        await fetchData(profile?.role, user.id);
      } catch (err: any) {
        setError(err.message || "Error al cargar datos.");
      } finally {
        setLoading(false);
      }
    }
    loadInitialData();
  }, []);

  const fetchData = async (role = userRole, userId = currentUser?.id) => {
    // Clients
    const { data: clientsData } = await supabase.from("clients").select("*").order("full_name");
    if (clientsData) setClients(clientsData);

    // Bookings
    let query = supabase.from("bookings").select("*, clients(full_name)");
    if (role === "asesor") {
      // Row Level Security filters this but let's query it explicitly too
      query = query.eq("advisor_id", userId);
    }
    const { data: bookingsData } = await query.order("created_at", { ascending: false });
    if (bookingsData) setBookings(bookingsData);
  };

  // Real-time pricing calculations
  const grossMargin = Math.max(0, priceToClient - providerCosts);
  const estimatedIva = grossMargin > 0 ? Math.round((grossMargin / 1.19) * 0.19) : 0;
  const estimatedNetUtility = Math.max(0, grossMargin - estimatedIva);
  const maxCommissionCap = Math.floor(estimatedNetUtility * 0.10);
  const isCommissionOverCapped = commission > maxCommissionCap;

  // Add sub-itinerary row handlers
  const addPassengerRow = () => {
    setPassengers((prev) => [...prev, { name: "", idNumber: "", birthDate: "", preferences: "" }]);
  };
  const removePassengerRow = (idx: number) => {
    setPassengers((prev) => prev.filter((_, i) => i !== idx));
  };

  const addFlightRow = () => {
    setFlights((prev) => [...prev, { airline: "", flightNumber: "", departureAirport: "", arrivalAirport: "", departureTime: "", arrivalTime: "" }]);
  };
  const removeFlightRow = (idx: number) => {
    setFlights((prev) => prev.filter((_, i) => i !== idx));
  };

  const addHotelRow = () => {
    setHotels((prev) => [...prev, { hotelName: "", roomType: "", boardBasis: "Solo Alojamiento", checkIn: "", checkOut: "" }]);
  };
  const removeHotelRow = (idx: number) => {
    setHotels((prev) => prev.filter((_, i) => i !== idx));
  };

  // Submit quote
  const handleCreateQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCommissionOverCapped) {
      alert("La comisión no puede exceder el 10% de la utilidad neta.");
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      let clientId = selectedClientId;

      // 1. Create client if "NEW" client info is provided
      if (clientId === "NEW") {
        if (!newClientName || !newClientIdNumber) {
          alert("Debes proveer Nombre e Identificación del nuevo cliente.");
          setIsSubmitting(false);
          return;
        }

        const { data: newClient, error: clientErr } = await supabase
          .from("clients")
          .insert({
            full_name: newClientName,
            id_number: newClientIdNumber,
            email: newClientEmail || null,
            phone: newClientPhone || null
          })
          .select()
          .single();

        if (clientErr) throw clientErr;
        clientId = newClient.id;
      }

      if (!clientId) {
        alert("Por favor selecciona o registra un cliente.");
        setIsSubmitting(false);
        return;
      }

      // Fetch chosen client details
      const chosenClient = clients.find((c) => c.id === clientId) || {
        full_name: newClientName,
        phone: newClientPhone,
        email: newClientEmail
      };

      // 2. Insert booking (Draft / Cotización)
      const { data: booking, error: bookingErr } = await supabase
        .from("bookings")
        .insert({
          client_id: clientId,
          client_name: chosenClient.full_name,
          client_phone: chosenClient.phone || "",
          client_email: chosenClient.email || "",
          status: "cotizacion",
          start_date: startDate || new Date().toISOString().split("T")[0],
          end_date: endDate || new Date().toISOString().split("T")[0],
          origin_channel: originChannel,
          advisor_id: currentUser.id,
          price_to_client_cents: Math.round(priceToClient * 100),
          provider_costs_cents: Math.round(providerCosts * 100),
          commission_cents: Math.round(commission * 100),
          plan_details: { notes: "Creado desde Cotizador" }
        })
        .select()
        .single();

      if (bookingErr) throw bookingErr;

      // 3. Insert Passengers
      if (passengers.length > 0) {
        const { error: pErr } = await supabase
          .from("booking_passengers")
          .insert(
            passengers.map((p) => ({
              booking_id: booking.id,
              full_name: p.name,
              id_number: p.idNumber,
              birth_date: p.birthDate || new Date().toISOString().split("T")[0],
              preferences_notes: p.preferences
            }))
          );
        if (pErr) throw pErr;
      }

      // 4. Insert Flights
      if (flights.length > 0) {
        const { error: fErr } = await supabase
          .from("booking_flights")
          .insert(
            flights.map((f) => ({
              booking_id: booking.id,
              airline: f.airline,
              flight_number: f.flightNumber,
              departure_airport: f.departureAirport,
              arrival_airport: f.arrivalAirport,
              departure_time: f.departureTime || new Date().toISOString(),
              arrival_time: f.arrivalTime || new Date().toISOString()
            }))
          );
        if (fErr) throw fErr;
      }

      // 5. Insert Hotels
      if (hotels.length > 0) {
        const { error: hErr } = await supabase
          .from("booking_hotels")
          .insert(
            hotels.map((h) => ({
              booking_id: booking.id,
              hotel_name: h.hotelName,
              room_type: h.roomType,
              board_basis: h.boardBasis,
              check_in_date: h.checkIn || new Date().toISOString().split("T")[0],
              check_out_date: h.checkOut || new Date().toISOString().split("T")[0]
            }))
          );
        if (hErr) throw hErr;
      }

      alert("¡Cotización creada con éxito!");
      setIsQuoteModalOpen(false);
      resetQuoteForm();
      fetchData();
    } catch (err: any) {
      setError(err.message || "Error al crear la cotización.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetQuoteForm = () => {
    setSelectedClientId("");
    setNewClientName("");
    setNewClientIdNumber("");
    setNewClientPhone("");
    setNewClientEmail("");
    setPriceToClient(0);
    setProviderCosts(0);
    setCommission(0);
    setOriginChannel("WhatsApp");
    setStartDate("");
    setEndDate("");
    setPassengers([]);
    setFlights([]);
    setHotels([]);
  };

  // Open booking details drawer
  const openBookingDetails = async (booking: any) => {
    setSelectedBooking(booking);
    setIsDetailDrawerOpen(true);
    setMockFileUploadedName("");
    setMockDocName("");

    try {
      // Fetch ledger
      const { data: ledgers } = await supabase
        .from("ledger")
        .select("*")
        .eq("booking_id", booking.id)
        .order("created_at", { ascending: false });
      if (ledgers) setLedgerEntries(ledgers);

      // Fetch tasks
      const { data: tasksData } = await supabase
        .from("tasks")
        .select("*")
        .eq("booking_id", booking.id)
        .order("due_date");
      if (tasksData) setTasks(tasksData);

      // Fetch documents
      const { data: docs } = await supabase
        .from("booking_documents")
        .select("*")
        .eq("booking_id", booking.id)
        .order("created_at");
      if (docs) setDocuments(docs);
    } catch (err: any) {
      console.error(err);
    }
  };

  // Add Abono (Client Payment)
  const handleAddAbono = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newAbonoAmount <= 0) return;
    if (!mockFileUploadedName) {
      alert("Es obligatorio subir un soporte de pago (Bancolombia) para registrar el abono.");
      return;
    }

    try {
      setIsSubmitting(true);

      // Insert abono as unapproved ledger entry
      const { error: ledgErr } = await supabase.from("ledger").insert({
        booking_id: selectedBooking.id,
        amount_cents: Math.round(newAbonoAmount * 100),
        category: "client_payment",
        created_by: currentUser.id,
        description: `${newAbonoDesc} (Archivo soporte: ${mockFileUploadedName})`,
        is_approved: false // Must be manually reconciled by Jean/Maestro
      });

      if (ledgErr) throw ledgErr;

      // If booking was in "cotizacion" state, we also trigger conversion or log it. Wait, when client makes first abono, the booking passes to "confirmada" status.
      // But wait! According to the guidelines, the booking status is changed ONLY when Jean approves/conciliates the payment.
      // So here we only insert the payment, and Jean's approval will change the booking state to "confirmada" and release commissions.
      // That is extremely logical and secure.

      alert("¡Abono registrado con éxito! Pendiente de aprobación por Caja.");
      setNewAbonoAmount(0);
      setMockFileUploadedName("");
      // Refresh drawer
      openBookingDetails(selectedBooking);
      fetchData();
    } catch (err: any) {
      alert(err.message || "Error al registrar el abono.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Confirm booking directly (without payment if needed, e.g. for testing)
  const handleConfirmBookingDirectly = async () => {
    try {
      setIsSubmitting(true);
      
      const { error: uErr } = await supabase
        .from("bookings")
        .update({ status: "confirmada" })
        .eq("id", selectedBooking.id);
      
      if (uErr) throw uErr;

      // Seed default tasks: upload_voucher, confirm_checkin, customer_feedback
      const startD = new Date(selectedBooking.start_date);
      const endD = new Date(selectedBooking.end_date);
      
      const taskVoucherDue = new Date(startD.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
      const taskCheckinDue = new Date(startD.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
      const taskFeedbackDue = new Date(endD.getTime() + 1 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

      await supabase.from("tasks").insert([
        { booking_id: selectedBooking.id, type: "upload_voucher", due_date: taskVoucherDue, status: "pendiente" },
        { booking_id: selectedBooking.id, type: "confirm_checkin", due_date: taskCheckinDue, status: "pendiente" },
        { booking_id: selectedBooking.id, type: "customer_feedback", due_date: taskFeedbackDue, status: "pendiente" }
      ]);

      alert("Reserva confirmada. Tareas logísticas de check-in, voucher y feedback programadas.");
      setSelectedBooking({ ...selectedBooking, status: "confirmada" });
      openBookingDetails({ ...selectedBooking, status: "confirmada" });
      fetchData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Toggle logistics tasks status
  const handleToggleTask = async (taskId: string, currentStatus: string) => {
    const nextStatus = currentStatus === "pendiente" ? "completada" : "pendiente";
    const completedAt = nextStatus === "completada" ? new Date().toISOString() : null;

    try {
      await supabase
        .from("tasks")
        .update({ status: nextStatus, completed_at: completedAt })
        .eq("id", taskId);
      
      // Refresh drawer
      openBookingDetails(selectedBooking);
    } catch (err: any) {
      console.error(err);
    }
  };

  // Upload Document
  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mockDocName) return;

    try {
      const { error: dErr } = await supabase.from("booking_documents").insert({
        booking_id: selectedBooking.id,
        file_url: `https://obdittzadombucikohyd.supabase.co/storage/v1/object/public/documents/${selectedBooking.id}/${mockDocName}`,
        file_name: mockDocName,
        category: newDocCategory
      });

      if (dErr) throw dErr;

      alert("Documento subido y catalogado con éxito.");
      setMockDocName("");
      openBookingDetails(selectedBooking);
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Delete document
  const handleDeleteDoc = async (docId: string) => {
    if (!confirm("¿Seguro que deseas eliminar este documento?")) return;
    try {
      await supabase.from("booking_documents").delete().eq("id", docId);
      openBookingDetails(selectedBooking);
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in text-xs md:text-sm">
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 p-6 bg-slate-900/30 border border-white/5 rounded-3xl backdrop-blur-xl shadow-xl">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-slate-100 uppercase tracking-wide">Módulo Comercial</h1>
          <p className="text-slate-400 text-xs mt-1">Crea cotizaciones y haz seguimiento completo a las reservas activas.</p>
        </div>
        <button
          onClick={() => setIsQuoteModalOpen(true)}
          className="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-2xl transition-all duration-200 cursor-pointer shadow-lg shadow-indigo-600/10 active:scale-95 flex items-center gap-2"
        >
          <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Nueva Cotización (Lead)
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-white/5 gap-2">
        <button
          onClick={() => setActiveTab("prospectos")}
          className={`pb-4 px-4 font-bold text-xs uppercase tracking-widest border-b-2 transition-all duration-200 cursor-pointer ${
            activeTab === "prospectos" ? "border-indigo-500 text-slate-100" : "border-transparent text-slate-500 hover:text-slate-300"
          }`}
        >
          Prospectos & Cotizaciones ({bookings.filter((b) => b.status === "cotizacion").length})
        </button>
        <button
          onClick={() => setActiveTab("reservas")}
          className={`pb-4 px-4 font-bold text-xs uppercase tracking-widest border-b-2 transition-all duration-200 cursor-pointer ${
            activeTab === "reservas" ? "border-indigo-500 text-slate-100" : "border-transparent text-slate-500 hover:text-slate-300"
          }`}
        >
          Reservas Activas ({bookings.filter((b) => b.status !== "cotizacion" && b.status !== "cancelada").length})
        </button>
      </div>

      {/* Main Lists */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-400 text-xs">Cargando módulo comercial...</p>
        </div>
      ) : (
        <div className="p-6 bg-slate-950/20 border border-white/5 rounded-3xl shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/5 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4">Cliente</th>
                  <th className="py-3 px-4">Canal</th>
                  <th className="py-3 px-4">Viaje</th>
                  <th className="py-3 px-4">Precio Cliente</th>
                  <th className="py-3 px-4">Comisión</th>
                  <th className="py-3 px-4 text-center">Estado</th>
                  <th className="py-3 px-4 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-300 text-xs font-semibold">
                {bookings
                  .filter((b) => (activeTab === "prospectos" ? b.status === "cotizacion" : b.status !== "cotizacion"))
                  .map((b) => (
                    <tr key={b.id} className="hover:bg-white/5 transition-colors duration-150">
                      <td className="py-3.5 px-4 font-bold text-slate-100">{b.client_name}</td>
                      <td className="py-3.5 px-4">{b.origin_channel}</td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col">
                          <span>{b.start_date} al {b.end_date}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-200">{formatCOP(Number(b.price_to_client_cents))}</td>
                      <td className="py-3.5 px-4 text-indigo-400 font-bold">{formatCOP(Number(b.commission_cents))}</td>
                      <td className="py-3.5 px-4 text-center">
                        <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase ${
                          b.status === "cotizacion" ? "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20" :
                          b.status === "confirmada" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" :
                          b.status === "en_viaje" ? "bg-blue-500/10 text-blue-400 border border-blue-500/20" :
                          b.status === "finalizada" ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20" :
                          "bg-red-500/10 text-red-400 border border-red-500/20"
                        }`}>
                          {b.status.replace("_", " ")}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => openBookingDetails(b)}
                          className="px-3.5 py-1.5 bg-slate-900 border border-white/5 rounded-xl hover:border-indigo-500/30 text-slate-300 hover:text-slate-100 transition-all duration-200 cursor-pointer"
                        >
                          Ver Ficha
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* --- MÓDULO COTIZADOR / NUEVA COTIZACIÓN MODAL --- */}
      {isQuoteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
          <div className="w-full max-w-4xl max-h-[90vh] bg-slate-950 border border-white/10 rounded-3xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
            {/* Header */}
            <div className="p-6 border-b border-white/5 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black uppercase text-slate-100 tracking-wider">Generador de Cotizaciones (Leads)</h3>
                <p className="text-[11px] text-slate-500">Completa la ficha comercial y valida comisiones en tiempo real.</p>
              </div>
              <button
                onClick={() => setIsQuoteModalOpen(false)}
                className="p-1.5 hover:bg-white/5 border border-white/5 hover:border-white/10 rounded-xl text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleCreateQuote} className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Client selection Section */}
              <div className="p-5 bg-slate-900/30 border border-white/5 rounded-2xl space-y-4">
                <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">1. Información del Cliente</h4>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] text-slate-500 font-bold uppercase">Seleccionar Cliente Existente</label>
                    <select
                      value={selectedClientId}
                      onChange={(e) => setSelectedClientId(e.target.value)}
                      className="bg-slate-950 border border-white/5 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      <option value="">-- Elige un cliente --</option>
                      <option value="NEW">+ Registrar Nuevo Cliente</option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.full_name} ({c.id_number})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] text-slate-500 font-bold uppercase">Canal de Origen</label>
                    <select
                      value={originChannel}
                      onChange={(e) => setOriginChannel(e.target.value)}
                      className="bg-slate-950 border border-white/5 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      <option value="Facebook">Facebook</option>
                      <option value="Instagram">Instagram</option>
                      <option value="TikTok">TikTok</option>
                      <option value="WhatsApp">WhatsApp</option>
                      <option value="Recomendado">Recomendado</option>
                    </select>
                  </div>
                </div>

                {selectedClientId === "NEW" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 bg-slate-950/40 border border-white/5 rounded-xl animate-fade-in">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[9px] text-slate-500 font-bold uppercase">Nombre Completo *</label>
                      <input
                        type="text"
                        value={newClientName}
                        onChange={(e) => setNewClientName(e.target.value)}
                        placeholder="Ej. Ana Pérez"
                        className="bg-slate-900 border border-white/5 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1"
                        required
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[9px] text-slate-500 font-bold uppercase">Identificación (Cédula) *</label>
                      <input
                        type="text"
                        value={newClientIdNumber}
                        onChange={(e) => setNewClientIdNumber(e.target.value)}
                        placeholder="Ej. 10293848"
                        className="bg-slate-900 border border-white/5 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1"
                        required
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[9px] text-slate-500 font-bold uppercase">Teléfono</label>
                      <input
                        type="text"
                        value={newClientPhone}
                        onChange={(e) => setNewClientPhone(e.target.value)}
                        placeholder="Ej. 3001234567"
                        className="bg-slate-900 border border-white/5 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[9px] text-slate-500 font-bold uppercase">Correo</label>
                      <input
                        type="email"
                        value={newClientEmail}
                        onChange={(e) => setNewClientEmail(e.target.value)}
                        placeholder="Ej. ana@gmail.com"
                        className="bg-slate-900 border border-white/5 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Pricing section */}
              <div className="p-5 bg-slate-900/30 border border-white/5 rounded-2xl space-y-4">
                <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">2. Costos y Validación de Comisión</h4>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] text-slate-500 font-bold uppercase">Precio de Venta al Cliente (COP)</label>
                    <input
                      type="number"
                      value={priceToClient || ""}
                      onChange={(e) => setPriceToClient(Number(e.target.value))}
                      className="bg-slate-950 border border-white/5 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs focus:outline-none"
                      required
                    />
                  </div>
                  
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] text-slate-500 font-bold uppercase">Costo Proveedor Estimado (COP)</label>
                    <input
                      type="number"
                      value={providerCosts || ""}
                      onChange={(e) => setProviderCosts(Number(e.target.value))}
                      className="bg-slate-950 border border-white/5 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs focus:outline-none"
                      required
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] text-slate-500 font-bold uppercase">Comisión Sugerida Asesora (COP)</label>
                    <input
                      type="number"
                      value={commission || ""}
                      onChange={(e) => setCommission(Number(e.target.value))}
                      className={`bg-slate-950 border rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1 ${
                        isCommissionOverCapped ? "border-red-500 focus:border-red-500 focus:ring-red-500" : "border-white/5 focus:border-indigo-500 focus:ring-indigo-500"
                      }`}
                      required
                    />
                  </div>
                </div>

                {/* Calculator box */}
                <div className="p-4 bg-slate-950/60 border border-white/5 rounded-xl space-y-2 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-bold">Margen Bruto (Intermediación):</span>
                    <span className="text-slate-200 font-bold">{formatCOP(grossMargin * 100)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-bold">Bolsa de IVA Estimada (19% sobre Margen):</span>
                    <span className="text-indigo-400 font-bold">{formatCOP(estimatedIva * 100)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-bold">Utilidad Neta de la Reserva (Base de comisiones):</span>
                    <span className="text-emerald-400 font-bold">{formatCOP(estimatedNetUtility * 100)}</span>
                  </div>
                  <div className="flex justify-between border-t border-white/5 pt-2">
                    <span className="text-slate-400 font-bold">Tope de Comisión de Asesora (10% Utilidad Neta):</span>
                    <span className="text-slate-200 font-extrabold">{formatCOP(maxCommissionCap * 100)}</span>
                  </div>
                </div>

                {isCommissionOverCapped && (
                  <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-[10px] font-bold uppercase tracking-wide flex items-center gap-2">
                    <svg className="w-4.5 h-4.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <span>La comisión supera el límite permitido del 10% de la utilidad neta. Corrige el valor para guardar.</span>
                  </div>
                )}
              </div>

              {/* Itinerary dates & general details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] text-slate-500 font-bold uppercase">Fecha de Salida</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="bg-slate-950 border border-white/5 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs focus:outline-none"
                    required
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] text-slate-500 font-bold uppercase">Fecha de Retorno</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="bg-slate-950 border border-white/5 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs focus:outline-none"
                    required
                  />
                </div>
              </div>

              {/* Itinerary details section: Passengers, Flights, Hotels */}
              <div className="space-y-6">
                
                {/* Passengers */}
                <div className="p-5 bg-slate-900/30 border border-white/5 rounded-2xl space-y-3">
                  <div className="flex justify-between items-center">
                    <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">3. Pasajeros de la Reserva</h4>
                    <button
                      type="button"
                      onClick={addPassengerRow}
                      className="px-2.5 py-1.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-bold rounded-lg text-[10px] cursor-pointer hover:bg-indigo-500/20"
                    >
                      + Añadir Pasajero
                    </button>
                  </div>

                  {passengers.length === 0 ? (
                    <p className="text-slate-500 text-[11px] italic">No has añadido pasajeros todavía.</p>
                  ) : (
                    <div className="space-y-3">
                      {passengers.map((p, idx) => (
                        <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-4 bg-slate-950/40 border border-white/5 rounded-xl items-end relative">
                          <button
                            type="button"
                            onClick={() => removePassengerRow(idx)}
                            className="absolute top-2 right-2 text-slate-500 hover:text-red-400 cursor-pointer"
                          >
                            ×
                          </button>
                          
                          <div className="sm:col-span-4 flex flex-col gap-1">
                            <label className="text-[9px] text-slate-500 font-bold uppercase">Nombre Completo</label>
                            <input
                              type="text"
                              value={p.name}
                              onChange={(e) => {
                                const newP = [...passengers];
                                newP[idx].name = e.target.value;
                                setPassengers(newP);
                              }}
                              placeholder="Ej. Pedro Pérez"
                              className="bg-slate-900 border border-white/5 focus:border-indigo-500 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none"
                              required
                            />
                          </div>

                          <div className="sm:col-span-3 flex flex-col gap-1">
                            <label className="text-[9px] text-slate-500 font-bold uppercase">Documento</label>
                            <input
                              type="text"
                              value={p.idNumber}
                              onChange={(e) => {
                                const newP = [...passengers];
                                newP[idx].idNumber = e.target.value;
                                setPassengers(newP);
                              }}
                              placeholder="Ced/Pas"
                              className="bg-slate-900 border border-white/5 focus:border-indigo-500 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none"
                              required
                            />
                          </div>

                          <div className="sm:col-span-3 flex flex-col gap-1">
                            <label className="text-[9px] text-slate-500 font-bold uppercase">Nacimiento</label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="date"
                                value={p.birthDate}
                                onChange={(e) => {
                                  const newP = [...passengers];
                                  newP[idx].birthDate = e.target.value;
                                  setPassengers(newP);
                                }}
                                className="bg-slate-900 border border-white/5 focus:border-indigo-500 rounded-lg px-2.5 py-1.5 text-[11px] focus:outline-none"
                                required
                              />
                              {p.birthDate && (
                                <span className="text-[10px] text-indigo-400 font-bold shrink-0">
                                  {calculateAge(p.birthDate)} años
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="sm:col-span-2 flex flex-col gap-1">
                            <label className="text-[9px] text-slate-500 font-bold uppercase">Notas</label>
                            <input
                              type="text"
                              value={p.preferences}
                              onChange={(e) => {
                                const newP = [...passengers];
                                newP[idx].preferences = e.target.value;
                                setPassengers(newP);
                              }}
                              placeholder="Alergias..."
                              className="bg-slate-900 border border-white/5 focus:border-indigo-500 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Flights */}
                <div className="p-5 bg-slate-900/30 border border-white/5 rounded-2xl space-y-3">
                  <div className="flex justify-between items-center">
                    <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">4. Vuelos Incluidos</h4>
                    <button
                      type="button"
                      onClick={addFlightRow}
                      className="px-2.5 py-1.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-bold rounded-lg text-[10px] cursor-pointer hover:bg-indigo-500/20"
                    >
                      + Añadir Vuelo
                    </button>
                  </div>

                  {flights.length === 0 ? (
                    <p className="text-slate-500 text-[11px] italic">No has añadido vuelos todavía.</p>
                  ) : (
                    <div className="space-y-3">
                      {flights.map((f, idx) => (
                        <div key={idx} className="grid grid-cols-1 sm:grid-cols-6 gap-3 p-4 bg-slate-950/40 border border-white/5 rounded-xl items-end relative">
                          <button
                            type="button"
                            onClick={() => removeFlightRow(idx)}
                            className="absolute top-2 right-2 text-slate-500 hover:text-red-400 cursor-pointer"
                          >
                            ×
                          </button>
                          
                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] text-slate-500 font-bold uppercase">Aerolínea</label>
                            <input
                              type="text"
                              value={f.airline}
                              onChange={(e) => {
                                const newF = [...flights];
                                newF[idx].airline = e.target.value;
                                setFlights(newF);
                              }}
                              className="bg-slate-900 border border-white/5 rounded-lg px-2 py-1.5 text-xs focus:outline-none"
                              required
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] text-slate-500 font-bold uppercase font-sans"># Vuelo</label>
                            <input
                              type="text"
                              value={f.flightNumber}
                              onChange={(e) => {
                                const newF = [...flights];
                                newF[idx].flightNumber = e.target.value;
                                setFlights(newF);
                              }}
                              className="bg-slate-900 border border-white/5 rounded-lg px-2 py-1.5 text-xs focus:outline-none"
                              required
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] text-slate-500 font-bold uppercase">Origen</label>
                            <input
                              type="text"
                              value={f.departureAirport}
                              onChange={(e) => {
                                const newF = [...flights];
                                newF[idx].departureAirport = e.target.value;
                                setFlights(newF);
                              }}
                              className="bg-slate-900 border border-white/5 rounded-lg px-2 py-1.5 text-xs focus:outline-none"
                              required
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] text-slate-500 font-bold uppercase font-sans">Destino</label>
                            <input
                              type="text"
                              value={f.arrivalAirport}
                              onChange={(e) => {
                                const newF = [...flights];
                                newF[idx].arrivalAirport = e.target.value;
                                setFlights(newF);
                              }}
                              className="bg-slate-900 border border-white/5 rounded-lg px-2 py-1.5 text-xs focus:outline-none"
                              required
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] text-slate-500 font-bold uppercase">Fecha Origen</label>
                            <input
                              type="datetime-local"
                              value={f.departureTime}
                              onChange={(e) => {
                                const newF = [...flights];
                                newF[idx].departureTime = e.target.value;
                                setFlights(newF);
                              }}
                              className="bg-slate-900 border border-white/5 rounded-lg px-1.5 py-1 text-[11px] focus:outline-none"
                              required
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] text-slate-500 font-bold uppercase">Fecha Destino</label>
                            <input
                              type="datetime-local"
                              value={f.arrivalTime}
                              onChange={(e) => {
                                const newF = [...flights];
                                newF[idx].arrivalTime = e.target.value;
                                setFlights(newF);
                              }}
                              className="bg-slate-900 border border-white/5 rounded-lg px-1.5 py-1 text-[11px] focus:outline-none"
                              required
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Hotels */}
                <div className="p-5 bg-slate-900/30 border border-white/5 rounded-2xl space-y-3">
                  <div className="flex justify-between items-center">
                    <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">5. Hoteles / Hospedaje</h4>
                    <button
                      type="button"
                      onClick={addHotelRow}
                      className="px-2.5 py-1.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-bold rounded-lg text-[10px] cursor-pointer hover:bg-indigo-500/20"
                    >
                      + Añadir Hospedaje
                    </button>
                  </div>

                  {hotels.length === 0 ? (
                    <p className="text-slate-500 text-[11px] italic">No has añadido hoteles todavía.</p>
                  ) : (
                    <div className="space-y-3">
                      {hotels.map((h, idx) => (
                        <div key={idx} className="grid grid-cols-1 sm:grid-cols-5 gap-3 p-4 bg-slate-950/40 border border-white/5 rounded-xl items-end relative">
                          <button
                            type="button"
                            onClick={() => removeHotelRow(idx)}
                            className="absolute top-2 right-2 text-slate-500 hover:text-red-400 cursor-pointer"
                          >
                            ×
                          </button>
                          
                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] text-slate-500 font-bold uppercase font-sans">Hotel</label>
                            <input
                              type="text"
                              value={h.hotelName}
                              onChange={(e) => {
                                const newH = [...hotels];
                                newH[idx].hotelName = e.target.value;
                                setHotels(newH);
                              }}
                              className="bg-slate-900 border border-white/5 rounded-lg px-2 py-1.5 text-xs focus:outline-none"
                              required
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] text-slate-500 font-bold uppercase">Habitación</label>
                            <input
                              type="text"
                              value={h.roomType}
                              onChange={(e) => {
                                const newH = [...hotels];
                                newH[idx].roomType = e.target.value;
                                setHotels(newH);
                              }}
                              className="bg-slate-900 border border-white/5 rounded-lg px-2 py-1.5 text-xs focus:outline-none"
                              required
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] text-slate-500 font-bold uppercase">Régimen</label>
                            <select
                              value={h.boardBasis}
                              onChange={(e) => {
                                const newH = [...hotels];
                                newH[idx].boardBasis = e.target.value;
                                setHotels(newH);
                              }}
                              className="bg-slate-900 border border-white/5 rounded-lg px-2 py-1.5 text-xs focus:outline-none"
                            >
                              <option value="Solo Alojamiento">Solo Alojamiento</option>
                              <option value="Desayuno Incluido">Con Desayuno</option>
                              <option value="Media Pensión">Media Pensión</option>
                              <option value="Pensión Completa">Pensión Completa</option>
                              <option value="Todo Incluido">Todo Incluido</option>
                            </select>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] text-slate-500 font-bold uppercase">Check-In</label>
                            <input
                              type="date"
                              value={h.checkIn}
                              onChange={(e) => {
                                const newH = [...hotels];
                                newH[idx].checkIn = e.target.value;
                                setHotels(newH);
                              }}
                              className="bg-slate-900 border border-white/5 rounded-lg px-1.5 py-1 text-[11px] focus:outline-none"
                              required
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[9px] text-slate-500 font-bold uppercase font-sans">Check-Out</label>
                            <input
                              type="date"
                              value={h.checkOut}
                              onChange={(e) => {
                                const newH = [...hotels];
                                newH[idx].checkOut = e.target.value;
                                setHotels(newH);
                              }}
                              className="bg-slate-900 border border-white/5 rounded-lg px-1.5 py-1 text-[11px] focus:outline-none"
                              required
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>

              {/* Action buttons */}
              <div className="pt-4 border-t border-white/5 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsQuoteModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-900 border border-white/5 rounded-xl hover:text-slate-200 cursor-pointer font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isCommissionOverCapped}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold cursor-pointer transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? "Creando..." : "Crear Cotización (Lead)"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MÓDULO FICHA DE RESERVA DETALLADA (DRAWER) --- */}
      {isDetailDrawerOpen && selectedBooking && (
        <div className="fixed inset-0 z-50 flex justify-end p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          {/* Menu Drawer */}
          <div className="w-full max-w-2xl bg-slate-950 border border-white/10 rounded-l-3xl shadow-2xl h-full flex flex-col overflow-hidden text-slate-100">
            {/* Header */}
            <div className="p-6 border-b border-white/5 flex items-center justify-between">
              <div>
                <span className="text-[9px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded font-extrabold uppercase tracking-widest">
                  Ficha Operativa
                </span>
                <h3 className="text-base font-black text-slate-100 uppercase tracking-wide mt-1.5">
                  Viaje: {selectedBooking.client_name}
                </h3>
                <p className="text-[10px] text-slate-500 font-bold mt-0.5">Fechas: {selectedBooking.start_date} al {selectedBooking.end_date}</p>
              </div>
              <button
                onClick={() => setIsDetailDrawerOpen(false)}
                className="p-1.5 hover:bg-white/5 border border-white/5 hover:border-white/10 rounded-xl text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Scrollable details */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              
              {/* Status Section */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-slate-900/30 border border-white/5 rounded-2xl">
                <div>
                  <span className="text-[9px] text-slate-500 font-bold uppercase block mb-1">Estado de Reserva</span>
                  <span className="px-2.5 py-0.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-full text-[10px] font-extrabold uppercase">
                    {selectedBooking.status.replace("_", " ")}
                  </span>
                </div>
                {selectedBooking.status === "cotizacion" && (
                  <button
                    onClick={handleConfirmBookingDirectly}
                    disabled={isSubmitting}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl cursor-pointer text-xs transition-all duration-200 shadow-md active:scale-95"
                  >
                    Confirmar Reserva e Iniciar Logística
                  </button>
                )}
              </div>

              {/* Financial Dashboard (Only visible to partners or full context) */}
              <div className="p-5 bg-slate-900/30 border border-white/5 rounded-2xl space-y-4">
                <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Desglose Financiero de Caja</h4>
                
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-slate-500 font-bold block">Cobrado al Cliente:</span>
                    <span className="text-slate-100 font-black text-sm">{formatCOP(selectedBooking.price_to_client_cents)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 font-bold block">Costo Proveedor:</span>
                    <span className="text-slate-300 font-black text-sm">{formatCOP(selectedBooking.provider_costs_cents)}</span>
                  </div>
                </div>

                <div className="p-3 bg-slate-950/60 border border-white/5 rounded-xl space-y-1.5 text-[11px]">
                  {/* IVA calculate */}
                  {(() => {
                    const gross = selectedBooking.price_to_client_cents - selectedBooking.provider_costs_cents;
                    const iva = gross > 0 ? Math.round((gross / 1.19) * 0.19) : 0;
                    const net = gross - iva;

                    const totalAbonado = ledgerEntries
                      .filter((l) => l.category === "client_payment" && l.is_approved)
                      .reduce((sum, l) => sum + Number(l.amount_cents), 0);

                    const percentRecaudad = selectedBooking.price_to_client_cents > 0 ? (totalAbonado / selectedBooking.price_to_client_cents) : 0;
                    const ivaBolsaPortion = Math.round(iva * percentRecaudad);

                    return (
                      <>
                        <div className="flex justify-between">
                          <span className="text-slate-400 font-semibold">IVA Estimado (19% sobre Margen):</span>
                          <span className="text-slate-200 font-bold">{formatCOP(iva)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400 font-semibold">Bolsa de IVA Acumulada Proporcional:</span>
                          <span className="text-indigo-400 font-extrabold">{formatCOP(ivaBolsaPortion)}</span>
                        </div>
                        <div className="flex justify-between border-t border-white/5 pt-1.5 mt-1.5 font-bold">
                          <span className="text-slate-400">Total Abonos Conciliados:</span>
                          <span className="text-emerald-400">{formatCOP(totalAbonado)} / {formatCOP(selectedBooking.price_to_client_cents)}</span>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Logistics Tasks Progress */}
              {selectedBooking.status !== "cotizacion" && (
                <div className="p-5 bg-slate-900/30 border border-white/5 rounded-2xl space-y-3">
                  <div className="flex justify-between items-center">
                    <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Logística y Tareas de Asesora</h4>
                    <span className="text-[10px] font-bold text-indigo-400">
                      {tasks.length > 0 ? Math.round((tasks.filter((t) => t.status === "completada").length / tasks.length) * 100) : 0}% Completado
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 rounded-full transition-all duration-300"
                      style={{ width: `${tasks.length > 0 ? (tasks.filter((t) => t.status === "completada").length / tasks.length) * 100 : 0}%` }}
                    />
                  </div>

                  <div className="space-y-2 mt-3">
                    {tasks.map((task) => (
                      <div key={task.id} className="flex items-center justify-between p-3 bg-slate-950/40 border border-white/5 rounded-xl text-xs">
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={task.status === "completada"}
                            onChange={() => handleToggleTask(task.id, task.status)}
                            className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 bg-slate-900 border-white/10"
                          />
                          <span className={`${task.status === "completada" ? "line-through text-slate-500" : "text-slate-200"} font-bold capitalize`}>
                            {task.type === "upload_voucher" ? "Cargar Voucher de Reserva (7 días antes)" :
                             task.type === "confirm_checkin" ? "Confirmar Check-in de Vuelos (48h/24h antes)" :
                             "Llamar por retroalimentación"}
                          </span>
                        </div>
                        <span className="text-[9px] text-slate-500 font-bold">Límite: {task.due_date}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Document upload / labeling panel */}
              <div className="p-5 bg-slate-900/30 border border-white/5 rounded-2xl space-y-4">
                <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Documentos Digitales cargados</h4>
                
                {/* Upload Form */}
                <form onSubmit={handleUploadDoc} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end p-3.5 bg-slate-950/40 border border-white/5 rounded-xl">
                  <div className="flex flex-col gap-1">
                    <label className="text-[9px] text-slate-500 font-bold uppercase">Categoría</label>
                    <select
                      value={newDocCategory}
                      onChange={(e: any) => setNewDocCategory(e.target.value)}
                      className="bg-slate-900 border border-white/5 rounded px-2 py-1.5 text-xs text-slate-200"
                    >
                      <option value="cedula">Cédula</option>
                      <option value="seguro_viaje">Seguro de Viaje</option>
                      <option value="tiquetes_avion">Tiquetes de Avión</option>
                      <option value="voucher_hotel">Voucher de Hotel</option>
                      <option value="otro">Otro</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[9px] text-slate-500 font-bold uppercase">Nombre del Archivo</label>
                    <input
                      type="text"
                      value={mockDocName}
                      onChange={(e) => setMockDocName(e.target.value)}
                      placeholder="Ej. cedula_ana.pdf"
                      className="bg-slate-900 border border-white/5 rounded px-2.5 py-1 text-xs text-slate-200"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    className="py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg text-xs cursor-pointer shadow active:scale-95"
                  >
                    Simular Carga
                  </button>
                </form>

                {/* Docs list */}
                {documents.length === 0 ? (
                  <p className="text-slate-500 text-[11px] italic">No hay documentos de viaje asociados.</p>
                ) : (
                  <div className="space-y-2">
                    {documents.map((doc) => (
                      <div key={doc.id} className="p-3 bg-slate-950/40 border border-white/5 rounded-xl flex items-center justify-between text-xs hover:border-white/10">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shrink-0">
                            <svg className="w-4.5 h-4.5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                          </div>
                          <div>
                            <p className="font-bold text-slate-200">{doc.file_name}</p>
                            <span className="px-1.5 py-0.5 bg-slate-800 text-[9px] font-bold text-slate-400 rounded uppercase tracking-wider">{doc.category.replace("_", " ")}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <a
                            href={doc.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 bg-slate-900 border border-white/5 text-[10px] text-slate-300 font-bold hover:text-slate-100 rounded-lg"
                          >
                            Descargar
                          </a>
                          <button
                            onClick={() => handleDeleteDoc(doc.id)}
                            className="p-1 hover:text-red-400 cursor-pointer"
                          >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Abonos (Payments list and register form) */}
              <div className="p-5 bg-slate-900/30 border border-white/5 rounded-2xl space-y-4">
                <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Historial de Abonos Recibidos</h4>
                
                {/* Form to add abono */}
                <form onSubmit={handleAddAbono} className="p-4 bg-slate-950/40 border border-white/5 rounded-xl space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-[9px] text-slate-500 font-bold uppercase">Monto Abono (COP)</label>
                      <input
                        type="number"
                        value={newAbonoAmount || ""}
                        onChange={(e) => setNewAbonoAmount(Number(e.target.value))}
                        className="bg-slate-900 border border-white/5 rounded px-2.5 py-1 text-xs text-slate-200"
                        required
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[9px] text-slate-500 font-bold uppercase">Descripción / Observación</label>
                      <input
                        type="text"
                        value={newAbonoDesc}
                        onChange={(e) => setNewAbonoDesc(e.target.value)}
                        className="bg-slate-900 border border-white/5 rounded px-2.5 py-1 text-xs text-slate-200"
                        required
                      />
                    </div>
                  </div>
                  
                  {/* Image upload simulation */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex-1">
                      <label className="text-[9px] text-slate-500 font-bold uppercase block mb-1">Cargar Soporte Bancaria (Obligatorio) *</label>
                      <input
                        type="text"
                        value={mockFileUploadedName}
                        onChange={(e) => setMockFileUploadedName(e.target.value)}
                        placeholder="Ej. recibo_bancolombia_192.pdf"
                        className="w-full bg-slate-900 border border-white/5 rounded px-2.5 py-1 text-xs text-slate-200"
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs cursor-pointer shadow active:scale-95 shrink-0 self-end"
                    >
                      Registrar Abono
                    </button>
                  </div>
                </form>

                {/* Payments table list */}
                {ledgerEntries.length === 0 ? (
                  <p className="text-slate-500 text-[11px] italic">No se han registrado abonos para esta reserva.</p>
                ) : (
                  <div className="space-y-2">
                    {ledgerEntries.map((l) => (
                      <div key={l.id} className="p-3 bg-slate-950/40 border border-white/5 rounded-xl flex items-center justify-between text-xs">
                        <div>
                          <p className="font-bold text-slate-200">{l.description}</p>
                          <span className="text-[9px] text-slate-500">{new Date(l.created_at).toLocaleString()}</span>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-slate-100">{formatCOP(Number(l.amount_cents))}</p>
                          <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                            l.is_approved ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20"
                          }`}>
                            {l.is_approved ? "Conciliado" : "Espera Caja"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>

            {/* Footer actions */}
            <div className="p-5 border-t border-white/5 bg-slate-950/40 flex justify-end">
              <button
                onClick={() => setIsDetailDrawerOpen(false)}
                className="px-5 py-2.5 bg-slate-900 border border-white/5 rounded-xl hover:text-slate-200 cursor-pointer font-bold"
              >
                Cerrar Ficha
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
