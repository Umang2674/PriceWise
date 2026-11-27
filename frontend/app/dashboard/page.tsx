"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/hooks/useAuth";
import { formatCurrency } from "@/lib/utils";
import { commerceService } from "@/services/commerce.service";

export default function DashboardPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [data, setData] = React.useState<Awaited<ReturnType<typeof commerceService.dashboard>> | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    commerceService.dashboard().then(setData).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : "Dashboard unavailable");
    });
  }, [user, isLoading, router]);

  if (isLoading || (user && !data && !error)) {
    return (
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-10">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!data) {
    return <p className="mx-auto max-w-3xl px-4 py-16 text-sm text-rose-600">{error}</p>;
  }

  const stats = [
    { label: "Tracked products", value: data.trackedProducts },
    { label: "Wishlist", value: data.wishlistCount },
    { label: "Active alerts", value: data.activeAlerts },
    { label: "Unread notices", value: data.unreadNotifications },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Your dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">Tracking, alerts, and deals tied to your account.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="p-5">
            <p className="text-xs uppercase tracking-wide text-slate-500">{stat.label}</p>
            <p className="mt-2 text-3xl font-bold text-[#0B1530] dark:text-blue-300">{stat.value}</p>
          </Card>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent searches</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.recentSearches.length === 0 && (
              <p className="text-sm text-slate-500">Search from Explore Deals to build history.</p>
            )}
            {data.recentSearches.map((search) => (
              <Link
                key={`${search.query}-${search.createdAt}`}
                href={`/search?q=${encodeURIComponent(search.query)}`}
                className="flex items-center justify-between rounded-xl px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span className="font-medium">{search.query}</span>
                <span className="text-xs text-slate-500">{search.resultCount} results</span>
              </Link>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Recorded price drops</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.priceDrops.length === 0 && (
              <p className="text-sm text-slate-500">
                Drops appear only after two real stored observations. Nothing is invented here.
              </p>
            )}
            {data.priceDrops.map((drop) => (
              <div key={`${drop.slug}-${drop.currentPrice}`} className="text-sm">
                <p className="font-semibold">{drop.productName}</p>
                <p className="text-slate-500">
                  {formatCurrency(drop.previousPrice)} → {formatCurrency(drop.currentPrice)} ({drop.changePercent}%)
                  {drop.simulated ? " · simulated" : ""}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Featured discounts</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {data.featuredDeals.length === 0 && (
            <p className="text-sm text-slate-500">No discounted listings are stored yet.</p>
          )}
          {data.featuredDeals.map((deal) => (
            <div key={deal.title} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <p className="text-sm font-semibold">{deal.title}</p>
              <p className="mt-1 text-[#0D9488]">
                {formatCurrency(deal.currentPrice)} · {deal.discountPercent ?? 0}% off
              </p>
              <p className="text-xs text-slate-500">
                {deal.retailerName}
                {deal.isSimulated ? " · demonstration data" : ""}
              </p>
              {deal.productId && (
                <Link href={`/products/${deal.productId}`}>
                  <Button variant="ghost" size="sm" className="mt-2 px-0">
                    View comparison
                  </Button>
                </Link>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
