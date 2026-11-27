"use client";

import * as React from "react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { apiRequest } from "@/services/api";
import { parseReviewCsv } from "@/lib/reviewCsv";

interface AspectSummary {
  aspect: string;
  mentions: number;
  positive: number;
  neutral: number;
  negative: number;
}

interface ReviewProductSummary {
  productId: string;
  name: string;
  variantName?: string;
  currentPrice: number | null;
  priceIsSimulated: boolean;
  reviewCount: number;
  sampleReviewCount: number;
  averageRating: number | null;
  ratingSource: string | null;
  ratingSources?: Array<{ rating: number; count: number; source: string }>;
  sentiment: { positive: number; neutral: number; negative: number };
  reviewAnalysis?: {
    analyzedCount: number;
    syntheticReviewLikeCount: number;
    sarcasmLikelyCount: number;
    ratingSentimentMismatchCount: number;
  };
  reviewScore: number | null;
  priceScore: number | null;
  overallScore: number | null;
  aspects: AspectSummary[];
}

interface ReviewComparison {
  products: ReviewProductSummary[];
  bestProductId: string | null;
  sentimentModel: string;
  modelTrained: boolean;
  explanation: string;
}

interface Props {
  productId: string;
  variantId?: string;
  canImport: boolean;
}

function formatPrice(price: number | null): string {
  return price === null
    ? "No current price"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
      }).format(price);
}

export function ReviewComparisonPanel({ productId, variantId, canImport }: Props) {
  const [comparison, setComparison] = React.useState<ReviewComparison | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const fileInput = React.useRef<HTMLInputElement>(null);

  const loadComparison = React.useCallback(async () => {
    if (!variantId) {
      return null;
    }
    const query = new URLSearchParams({ variantId });
    const response = await apiRequest<ReviewComparison>(
      `/products/${encodeURIComponent(productId)}/review-comparison?${query.toString()}`
    );
    return response.data;
  }, [productId, variantId]);

  React.useEffect(() => {
    let active = true;
    loadComparison()
      .then((result) => {
        if (active) {
          setComparison(result);
          setError(null);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Review comparison failed to load.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadComparison]);

  const importCsv = async (file?: File) => {
    if (!file || !variantId) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (file.size > 450_000) {
        throw new Error("Choose a CSV smaller than 450 KB.");
      }
      const reviews = parseReviewCsv(await file.text());
      const response = await apiRequest<{ imported: number; duplicates: number }>(
        "/admin/reviews/import",
        {
          method: "POST",
          body: JSON.stringify({ variantId, reviews }),
        }
      );
      setMessage(
        `Imported ${response.data.imported} reviews; skipped ${response.data.duplicates} duplicates.`
      );
      setComparison(await loadComparison());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Review import failed.");
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ratings and price comparison</CardTitle>
        <CardDescription>
          Uses live rating aggregates and a small review sample when available. Experimental text
          classifiers flag writing patterns, not whether a review is actually true or false. Review
          text is analyzed internally and never displayed.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {canImport && (
          <div className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <p className="text-sm font-semibold">Add a small review sample (admin)</p>
            <p className="text-xs text-slate-500">
              CSV columns: reviewText, rating; optional: source, reviewDate. Up to 200 rows per
              import. Only submit review data you are permitted to use.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={fileInput}
                type="file"
                accept=".csv,text/csv"
                disabled={busy || !variantId}
                aria-label="Choose a review CSV file"
                onChange={(event) => void importCsv(event.currentTarget.files?.[0])}
                className="max-w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-blue-700"
              />
              {busy && <span className="text-sm text-slate-500">Importing sample…</span>}
            </div>
          </div>
        )}

        {message && <p className="text-sm text-emerald-700 dark:text-emerald-300">{message}</p>}
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
        {loading && <p className="text-sm text-slate-500">Analyzing available review samples…</p>}
        {!loading && comparison && (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {comparison.modelTrained ? (
                <Badge variant="teal">Sentiment model trained from review text samples</Badge>
              ) : comparison.products.some((item) => item.sampleReviewCount > 0) ? (
                <Badge variant="warning">Sentiment uses available review text samples</Badge>
              ) : (
                <Badge variant="warning">Provider ratings only; no review text available</Badge>
              )}
              <span className="text-slate-500">
                {comparison.products
                  .reduce((total, item) => total + item.reviewCount, 0)
                  .toLocaleString()}{" "}
                ratings represented
              </span>
            </div>
            {comparison.products.every((item) => item.reviewCount === 0) && (
              <p className="text-sm text-slate-500">
                No provider ratings or imported review samples are available for these products
                yet. Use the live refresh above, or import a permitted CSV sample as an admin.
              </p>
            )}
            <div className="grid gap-3 md:grid-cols-2">
              {comparison.products.map((item, index) => (
                <div
                  key={item.productId}
                  className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-semibold text-slate-900 dark:text-white">{item.name}</h3>
                    {comparison.bestProductId === item.productId && (
                      <Badge variant="success">Best combined score</Badge>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    {formatPrice(item.currentPrice)}
                    {item.priceIsSimulated && (
                      <span className="ml-2 text-amber-700 dark:text-amber-300">
                        (simulated price)
                      </span>
                    )}
                  </p>
                  {item.variantName && (
                    <p className="mt-1 text-xs text-slate-500">{item.variantName}</p>
                  )}
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    {item.averageRating === null
                      ? "No review ratings available"
                      : item.ratingSource
                        ? `${item.averageRating}/5 from ${item.reviewCount.toLocaleString()} ratings · ${item.ratingSource}`
                        : `${item.averageRating}/5 average from ${item.sampleReviewCount} review text samples`}
                    {item.overallScore !== null && ` · Score ${item.overallScore}/100`}
                  </p>
                  {item.sampleReviewCount > 0 ? (
                    <p className="mt-1 text-xs text-slate-500">
                      Sentiment from {item.sampleReviewCount} review text samples:{" "}
                      {item.sentiment.positive} positive · {item.sentiment.neutral} neutral ·{" "}
                      {item.sentiment.negative} negative
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-slate-500">
                      Individual review text was not returned by the connected price APIs.
                    </p>
                  )}
                  {!!item.reviewAnalysis?.analyzedCount && (
                    <p className="mt-2 text-xs text-slate-500">
                      Experimental text-model signals across {item.reviewAnalysis.analyzedCount}{" "}
                      samples: {item.reviewAnalysis.syntheticReviewLikeCount} computer-generated
                      style, {item.reviewAnalysis.sarcasmLikelyCount} possibly sarcastic, and{" "}
                      {item.reviewAnalysis.ratingSentimentMismatchCount} rating/text mismatches.
                      These are not proof of deception.
                    </p>
                  )}
                  {(item.ratingSources?.length ?? 0) > 1 && (
                    <ul className="mt-2 space-y-1 text-xs text-slate-500">
                      {item.ratingSources?.slice(1).map((source) => (
                        <li key={source.source}>
                          {source.source}: {source.rating}/5 from{" "}
                          {source.count.toLocaleString()} ratings
                        </li>
                      ))}
                    </ul>
                  )}
                  {item.aspects.length > 0 && (
                    <ul className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {item.aspects.slice(0, 3).map((aspect) => (
                        <li key={aspect.aspect}>
                          <span className="font-medium capitalize">{aspect.aspect}:</span>{" "}
                          {aspect.positive} positive / {aspect.negative} negative mentions (
                          {aspect.mentions} total)
                        </li>
                      ))}
                    </ul>
                  )}
                  {index === 0 && item.reviewCount > 0 && (
                    <p className="mt-3 text-xs text-slate-500">
                      Ranked using the available sample, not all reviews on the store.
                    </p>
                  )}
                </div>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-slate-500">{comparison.explanation}</p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
