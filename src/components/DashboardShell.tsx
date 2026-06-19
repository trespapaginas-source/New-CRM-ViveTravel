"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: "admin_maestro" | "socio_operativo" | "socio_mayoritario" | "asesor";
  vault_balance_cents: number;
}

interface DashboardShellProps {
  children: React.ReactNode;
  profile: UserProfile;
}

export default function DashboardShell({ children, profile }: DashboardShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  // AI Chat states
  const [messages, setMessages] = useState<Array<{ sender: "user" | "assistant"; text: string }>>([
    { sender: "assistant", text: `¡Hola ${profile.full_name.split(" ")[0]}! Soy tu asistente de IA de Vive Travel. ¿En qué te puedo colaborar hoy?` }
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const [isAiTyping, setIsAiTyping] = useState(false);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.href = "/";
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "admin_maestro":
        return <span className="px-2.5 py-0.5 text-[10px] font-bold bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-full">Maestro</span>;
      case "socio_operativo":
        return <span className="px-2.5 py-0.5 text-[10px] font-bold bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-full">Socio Op (Jean)</span>;
      case "socio_mayoritario":
        return <span className="px-2.5 py-0.5 text-[10px] font-bold bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-full">Socio May (Luis)</span>;
      case "asesor":
      default:
        return <span className="px-2.5 py-0.5 text-[10px] font-bold bg-purple-500/10 border border-purple-500/20 text-purple-400 rounded-full">Asesora</span>;
    }
  };

  // Define navigation items based on role
  const navigationItems = [
    {
      name: "Dashboard",
      href: "/dashboard",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2v-4zM14 16a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2v-4z" />
        </svg>
      ),
      visible: true
    },
    {
      name: "Comercial & Reservas",
      href: "/comercial",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
      ),
      visible: true
    },
    {
      name: "Proveedores",
      href: "/proveedores",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>
      ),
      visible: profile.role !== "asesor"
    },
    {
      name: "Caja & OpEx",
      href: "/caja",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      visible: profile.role !== "asesor"
    },
    {
      name: "Cierre de Mes",
      href: "/cierre-mes",
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
      visible: profile.role === "admin_maestro" || profile.role === "socio_operativo"
    }
  ];

  // Send message to IA Chat
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;

    const userText = inputMessage;
    setInputMessage("");
    setMessages((prev) => [...prev, { sender: "user", text: userText }]);
    setIsAiTyping(true);

    try {
      // call our backend AI endpoint
      const response = await fetch("/api/ai-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userText })
      });

      const data = await response.json();
      setMessages((prev) => [...prev, { sender: "assistant", text: data.reply || "Error al obtener respuesta del asistente." }]);
    } catch (err) {
      console.error(err);
      setMessages((prev) => [...prev, { sender: "assistant", text: "Hubo un error de conexión con la Inteligencia Artificial." }]);
    } finally {
      setIsAiTyping(false);
    }
  };

  return (
    <div className="flex h-screen bg-[#0B0F19] text-slate-100 overflow-hidden font-sans">
      
      {/* Sidebar for Desktop */}
      <aside className="hidden md:flex md:flex-col md:w-64 bg-slate-950/40 backdrop-blur-xl border-r border-white/5 relative z-20 shrink-0">
        {/* Brand logo */}
        <div className="h-16 flex items-center gap-3 px-6 border-b border-white/5">
          <div className="w-8 h-8 bg-indigo-500/10 border border-indigo-500/30 rounded-lg flex items-center justify-center">
            <svg className="w-4.5 h-4.5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 002 2h1.5a2.5 2.5 0 012.48 2.035M12 2a10 10 0 100 20 10 10 0 000-20z" />
            </svg>
          </div>
          <div>
            <h2 className="text-sm font-black tracking-wider text-slate-50">VIVE TRAVEL</h2>
            <p className="text-[10px] text-slate-500 font-semibold tracking-wider uppercase">CRM/ERP</p>
          </div>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
          {navigationItems.map(
            (item) =>
              item.visible && (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
                    pathname.startsWith(item.href)
                      ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/10"
                      : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
                  }`}
                >
                  {item.icon}
                  {item.name}
                </Link>
              )
          )}

          {/* Dedicated trigger for AI Chat Drawer */}
          <button
            onClick={() => setChatDrawerOpen(true)}
            className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-semibold text-slate-400 hover:text-slate-200 hover:bg-white/5 transition-all duration-200 cursor-pointer text-left`}
          >
            <svg className="w-5 h-5 text-indigo-400 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            <span>Asistente IA</span>
            <span className="ml-auto px-1.5 py-0.5 text-[9px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 rounded font-bold uppercase">PRO</span>
          </button>
        </nav>

        {/* Profile and sign out */}
        <div className="p-4 border-t border-white/5 bg-slate-950/20">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-slate-800 rounded-xl border border-white/10 flex items-center justify-center font-bold text-slate-200 shadow-inner">
              {profile.full_name.charAt(0)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-200 truncate">{profile.full_name}</p>
              <div className="mt-0.5">{getRoleBadge(profile.role)}</div>
            </div>
          </div>

          <button
            onClick={handleSignOut}
            disabled={isSigningOut}
            className="w-full py-2.5 px-4 bg-slate-900/60 hover:bg-red-950/20 hover:text-red-400 border border-white/5 hover:border-red-900/30 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer"
          >
            {isSigningOut ? (
              <div className="w-4 h-4 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Cerrar Sesión
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Workspace layout */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden relative z-10">
        
        {/* Top Header bar */}
        <header className="h-16 flex items-center justify-between px-6 bg-slate-950/20 border-b border-white/5 backdrop-blur-md">
          {/* Mobile Sidebar toggle */}
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 -ml-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-white/5 md:hidden cursor-pointer"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          {/* Section Breadcrumbs (Mocked path naming) */}
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-400">
            <span>Vive Travel</span>
            <span className="text-slate-600">/</span>
            <span className="text-slate-200 capitalize">
              {pathname === "/dashboard" ? "Inicio" : pathname.replace("/", "")}
            </span>
          </div>

          {/* Quick Actions Header Area */}
          <div className="flex items-center gap-3">
            {/* Quick Trigger for IA Chat */}
            <button
              onClick={() => setChatDrawerOpen(true)}
              className="p-2.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-xl hover:bg-indigo-500/20 transition-all duration-200 flex items-center gap-2 text-xs font-bold cursor-pointer"
            >
              <svg className="w-4 h-4 animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              <span className="hidden sm:inline">Consultar IA</span>
            </button>
          </div>
        </header>

        {/* Dynamic page content */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8 bg-[#0B0F19]">
          {children}
        </main>
      </div>

      {/* Mobile Drawer Navigation Menu */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          {/* Backdrop */}
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300"
          />

          {/* Menu Card */}
          <aside className="relative flex flex-col w-72 max-w-[80vw] bg-slate-950 border-r border-white/10 h-full p-6 text-slate-200 shadow-2xl">
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-4 p-2 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            <div className="flex items-center gap-3 mb-8">
              <div className="w-8 h-8 bg-indigo-500/20 rounded-lg flex items-center justify-center">
                <svg className="w-4 h-4 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 002 2h1.5a2.5 2.5 0 012.48 2.035M12 2a10 10 0 100 20 10 10 0 000-20z" />
                </svg>
              </div>
              <h2 className="font-bold text-slate-200">VIVE TRAVEL</h2>
            </div>

            <nav className="flex-1 space-y-2">
              {navigationItems.map(
                (item) =>
                  item.visible && (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
                        pathname.startsWith(item.href)
                          ? "bg-indigo-600 text-white"
                          : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
                      }`}
                    >
                      {item.icon}
                      {item.name}
                    </Link>
                  )
              )}
              
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setChatDrawerOpen(true);
                }}
                className="w-full flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-semibold text-slate-400 hover:text-slate-200 hover:bg-white/5 transition-all duration-200 text-left cursor-pointer"
              >
                <svg className="w-5 h-5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                <span>Asistente IA (Chat)</span>
              </button>
            </nav>

            <div className="pt-4 border-t border-white/5">
              <p className="text-sm font-bold text-slate-200 mb-1">{profile.full_name}</p>
              <div className="mb-4">{getRoleBadge(profile.role)}</div>
              <button
                onClick={handleSignOut}
                className="w-full py-2.5 bg-slate-900 text-xs font-bold text-red-400 border border-white/5 rounded-xl flex items-center justify-center gap-2 cursor-pointer"
              >
                Cerrar Sesión
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Global Sliding AI Chat Drawer */}
      <div
        className={`fixed inset-y-0 right-0 z-50 w-full max-w-md bg-slate-950/95 backdrop-blur-2xl border-l border-white/10 shadow-2xl flex flex-col transform transition-transform duration-300 ease-out ${
          chatDrawerOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Drawer Header */}
        <div className="p-5 border-b border-white/5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-indigo-500/10 border border-indigo-500/30 rounded-lg flex items-center justify-center">
              <svg className="w-4.5 h-4.5 text-indigo-400 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-100">Copiloto IA Vive Travel</h3>
              <p className="text-[10px] text-emerald-400 font-semibold flex items-center gap-1 mt-0.5">
                <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-ping" />
                En línea (Gemini 1.5 Flash)
              </p>
            </div>
          </div>
          
          <button
            onClick={() => setChatDrawerOpen(false)}
            className="p-1.5 hover:bg-white/5 border border-white/5 hover:border-white/10 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Drawer Messages list */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex flex-col max-w-[85%] ${msg.sender === "user" ? "ml-auto items-end" : "mr-auto items-start"}`}
            >
              <div
                className={`p-3.5 rounded-2xl text-xs leading-relaxed ${
                  msg.sender === "user"
                    ? "bg-indigo-600 text-white rounded-tr-none shadow-lg shadow-indigo-600/10"
                    : "bg-slate-900/60 border border-white/5 text-slate-200 rounded-tl-none"
                }`}
              >
                {msg.text}
              </div>
              <span className="text-[9px] text-slate-500 mt-1 px-1">
                {msg.sender === "user" ? "Tú" : "Asistente"}
              </span>
            </div>
          ))}
          {isAiTyping && (
            <div className="flex flex-col items-start max-w-[85%] mr-auto">
              <div className="p-3.5 bg-slate-900/60 border border-white/5 text-slate-400 rounded-2xl rounded-tl-none flex items-center gap-1.5 text-xs">
                <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                <span className="ml-1 text-[10px] text-slate-500 font-semibold italic">Consultando base de datos...</span>
              </div>
            </div>
          )}
        </div>

        {/* Drawer Form */}
        <form onSubmit={handleSendMessage} className="p-4 border-t border-white/5 bg-slate-950/40">
          <div className="flex gap-2">
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder="Escribe tu consulta (leads, vuelos, caja...)"
              className="flex-1 bg-slate-900/80 border border-white/5 focus:border-indigo-500 rounded-xl px-4 py-3 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all duration-200"
            />
            <button
              type="submit"
              className="p-3 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-white transition-all duration-200 flex items-center justify-center shrink-0 cursor-pointer shadow-lg shadow-indigo-600/10 active:scale-95"
            >
              <svg className="w-4.5 h-4.5 transform rotate-90" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </div>
          <p className="text-[9px] text-slate-500 text-center mt-3">
            El asistente restringe sus respuestas según tu rol.
          </p>
        </form>
      </div>

    </div>
  );
}
