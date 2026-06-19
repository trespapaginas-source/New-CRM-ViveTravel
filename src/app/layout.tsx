import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
});

export const metadata: Metadata = {
  title: "Vive Travel CRM/ERP",
  description: "Sistema interno de gestión de reservas, finanzas y operaciones de Vive Travel",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${plusJakarta.variable} h-full antialiased`}>
      <body className="h-full bg-[#0B0F19] text-[#F8FAFC] antialiased">
        {children}
      </body>
    </html>
  );
}
