"use client";

import * as React from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { formatCurrency } from "@/lib/utils";
import { commerceService } from "@/services/commerce.service";
import { RecommendationChoice, RecommendationData } from "@/types";

export function RecommendationPanel({
  productId,
  variantId,
}: {
  productId: string;
  variantId?: string;
}) {
  const [data, setData] = React.useState<RecommendationData | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    commerceService
      .recommendations(productId, variantId)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Recommendations unavailable");
      });
    return () => {
      cancelled = true;
    };
  }, [productId, variantId]);

  const cards: Array<{ title: string; choice: RecommendationChoice | null }> = [
    { title: "Best current price", choice: data?.bestCurrentPrice ?? null },
    { title: "Best overall value", choice: data?.bestOverallValue ?? null },
    { title: "Best spec-to-price", choice: data?.bestSpecificationValue ?? null },
    { title: "Best historical deal", choice: data?.bestHistoricalDeal ?? null },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Why this recommendation</CardTitle>
        <CardDescription>
          A weighted rule model. The cheapest listing is not automatically the best deal.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && <p className="text-sm text-rose-600">{error}</p>}
        {!data && !error && <p className="text-sm text-slate-500">Scoring current offers…</p>}
        {cards.map((card) => (
          <div key={card.title} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{card.title}</p>
              {card.choice?.isSimulated && <Badge variant="warning">Demo</Badge>}
            </div>
            {card.choice ? (
              <>
                <p className="mt-1 text-lg font-bold text-[#0B1530] dark:text-blue-300">
                  {formatCurrency(card.choice.currentPrice)}
                </p>
                <p className="text-xs text-slate-500">{card.choice.retailerName}</p>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {card.choice.reasons.slice(0, 3).join(" ")}
                </p>
              </>
            ) : (
              <p className="mt-1 text-xs text-slate-500">Not enough verified information.</p>
            )}
          </div>
        ))}
        {data?.explanations.map((line) => (
          <p key={line} className="text-xs text-slate-500 dark:text-slate-400">
            {line}
          </p>
        ))}
        {data?.alternatives && data.alternatives.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Alternatives</p>
            {data.alternatives.map((item) => (
              <Link
                key={item.id}
                href={`/products/${item.slug}`}
                className="block text-sm font-medium text-[#2563EB] hover:underline"
              >
                {item.brand} {item.name}
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
