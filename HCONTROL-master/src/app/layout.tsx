import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { Analytics } from "@vercel/analytics/react"
import { PWARegister } from "@/components/PWARegister";
import "./globals.css";
import SentryClientInit from "@/components/SentryClientInit";
import { QueryProvider } from "@/components/QueryProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://hcontrol.org.pe'

export const metadata: Metadata = {
  title: { default: "HControl", template: "%s | HControl" },
  description: "Sistema de gestión hotelera multi-tenant. Administra reservas, check-in, facturación electrónica y más.",
  manifest: "/manifest.webmanifest",
  metadataBase: new URL(baseUrl),
  openGraph: {
    title: "HControl",
    description: "Sistema de gestión hotelera multi-tenant. Administra reservas, check-in, facturación electrónica y más.",
    url: baseUrl,
    siteName: "HControl",
    locale: "es_PE",
    type: "website",
    images: [{ url: "/hcontrol.png", width: 512, height: 512 }],
  },
  twitter: {
    card: "summary",
    title: "HControl",
    description: "Sistema de gestión hotelera multi-tenant",
    images: ["/hcontrol.png"],
  },
  icons: {
    icon: { url: "/hcontrol.png", type: "image/png" },
    apple: { url: "/icons/icon-192.svg", sizes: "192x192" },
  },
  appleWebApp: {
    capable: true,
    title: "HControl",
    statusBarStyle: "black-translucent",
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:px-4 focus:py-2 focus:bg-primary focus:text-white focus:rounded-lg focus:text-sm focus:font-bold">
          Saltar al contenido principal
        </a>
        <QueryProvider>
          <Analytics />
          <PWARegister />
          <SentryClientInit />
          <div id="main-content" className="flex-1 flex flex-col">
            {children}
          </div>
          <Toaster richColors />
        </QueryProvider>
      </body>
    </html>
  );
}
