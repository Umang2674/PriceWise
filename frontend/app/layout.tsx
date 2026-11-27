import * as React from "react";
import type { Metadata } from "next";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "PriceWise | AI-Powered Multi-Platform Price Comparison",
  description:
    "Compare prices across e-commerce platforms, track historical price trends, and discover verified smart deals.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className="h-full antialiased">
      <head>
        {/* Blocking script: applies saved theme before React hydrates → no flash of wrong theme */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('pricewise_theme');if(t==='dark'||(t===null&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark');}}catch(e){}})();`,
          }}
        />
      </head>
      <body suppressHydrationWarning className="flex min-h-full flex-col font-sans bg-slate-50 text-slate-900 dark:bg-[#070B14] dark:text-slate-100">
        <ThemeProvider>
          <AuthProvider>
            <React.Suspense
              fallback={
                <div className="h-16 border-b border-slate-200/80 bg-white/90 dark:border-slate-800 dark:bg-slate-950/90" />
              }
            >
              <Navbar />
            </React.Suspense>
            <main className="flex-1">{children}</main>
            <Footer />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
