import Link from "next/link";
import { Sparkles } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="space-y-3 md:col-span-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#0B1530] via-[#2563EB] to-[#0D9488] text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <span className="text-base font-bold text-slate-900 dark:text-white">
                PriceWise
              </span>
            </div>
            <p className="max-w-md text-sm text-slate-500 dark:text-slate-400">
              AI-powered multi-platform price comparison, semantic product matching, and
              historical deal intelligence. Every price displays its verification timestamp
              and data source transparently.
            </p>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
              Platform
            </h4>
            <ul className="space-y-2 text-sm text-slate-500 dark:text-slate-400">
              <li>
                <Link href="/search" className="hover:text-[#2563EB]">
                  Product Search
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-[#2563EB]">
                  User Dashboard
                </Link>
              </li>
              <li>
                <Link href="/wishlist" className="hover:text-[#2563EB]">
                  Wishlist
                </Link>
              </li>
              <li>
                <Link href="/alerts" className="hover:text-[#2563EB]">
                  Price Alerts
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-slate-100">
              Categories
            </h4>
            <ul className="space-y-2 text-sm text-slate-500 dark:text-slate-400">
              <li>
                <Link href="/search?category=Smartphones" className="hover:text-[#2563EB]">
                  Smartphones
                </Link>
              </li>
              <li>
                <Link href="/search?category=Laptops" className="hover:text-[#2563EB]">
                  Laptops
                </Link>
              </li>
              <li>
                <Link href="/search?category=Electronics" className="hover:text-[#2563EB]">
                  Electronics
                </Link>
              </li>
              <li>
                <Link href="/search?category=Home+Appliances" className="hover:text-[#2563EB]">
                  Home Appliances
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 sm:flex-row sm:items-center">
          <p>PriceWise — Final-Year BTech Capstone Shopping Intelligence Platform.</p>
          <p>Source-verified pricing with explicit simulated-data labeling during testing.</p>
        </div>
      </div>
    </footer>
  );
}
