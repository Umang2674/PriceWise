"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Info, Layers, RefreshCw } from "lucide-react";
import { ComparisonTable } from "@/components/products/ComparisonTable";
import { PriceHistoryChart } from "@/components/products/PriceHistoryChart";
import { ProductImage } from "@/components/products/ProductImage";
import { ReviewComparisonPanel } from "@/components/products/ReviewComparisonPanel";
import { RecommendationPanel } from "@/components/products/RecommendationPanel";
import { TrackProductActions } from "@/components/products/TrackProductActions";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatCurrency } from "@/lib/utils";
import { productService, type LiveSearchResponseData } from "@/services/product.service";
import { useAuth } from "@/hooks/useAuth";
import { ProductDetailsData } from "@/types";

function ProductDetailContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const variantIdParam = searchParams.get("variantId") || undefined;

  const [data, setData] = React.useState<ProductDetailsData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [liveRefreshing, setLiveRefreshing] = React.useState(false);
  const [liveRefreshMessage, setLiveRefreshMessage] = React.useState<string | null>(null);
  const [liveRefreshError, setLiveRefreshError] = React.useState<string | null>(null);
  const [liveProviderResults, setLiveProviderResults] = React.useState<
    LiveSearchResponseData["providersQueried"]
  >([]);
  const [liveRefreshVersion, setLiveRefreshVersion] = React.useState(0);

  React.useEffect(() => {
    if (!params?.id) return;
    let cancelled = false;

    productService
      .getById(params.id, variantIdParam)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load product details");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [params?.id, variantIdParam]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <Card className="p-8">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Product could not be loaded
          </h1>
          <p className="mt-2 text-sm text-slate-500">{error || "Product not found."}</p>
          <Link href="/search" className="mt-5 inline-block">
            <Button variant="secondary">Back to Search</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const { product, variants, comparison, similarProducts } = data;
  const activeVariantId = comparison.variant?.id || variants[0]?.id;
  const refreshLiveOffers = async () => {
    setLiveRefreshing(true);
    setLiveRefreshError(null);
    setLiveRefreshMessage(null);
    try {
      const selectedVariant = variants.find((variant) => variant.id === activeVariantId);
      const query = [
        product.brand,
        product.name,
        product.modelNumber,
        selectedVariant?.skuName,
      ]
        .filter(Boolean)
        .join(" ")
        .slice(0, 200);
      const result = await productService.liveSearch(query, false, true);
      setLiveProviderResults(result.providersQueried);

      if (result.offersSaved > 0) {
        const refreshedData = await productService.getById(product.slug, activeVariantId);
        const matchingLiveOffers = refreshedData.comparison.offers.filter(
          (offer) => !offer.isSimulated
        ).length;
        setData(refreshedData);
        setLiveRefreshVersion((version) => version + 1);
        setLiveRefreshMessage(
          matchingLiveOffers > 0
            ? `Updated this product with ${matchingLiveOffers} live offers.`
            : `Providers saved ${result.offersSaved} live listings, but none matched this exact product variant.`
        );
      } else {
        setLiveRefreshMessage(result.message);
      }
    } catch (cause) {
      setLiveRefreshError(
        cause instanceof Error ? cause.message : "Unable to refresh live offers."
      );
    } finally {
      setLiveRefreshing(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/search"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#2563EB] dark:text-slate-300"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Search
        </Link>
        {comparison.hasSimulatedData && (
          <Badge variant="warning">
            <Info className="h-3.5 w-3.5" />
            Contains clearly labeled simulated demonstration listings
          </Badge>
        )}
      </div>

      {/* Product Overview Header */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="flex flex-col items-center justify-center p-6 lg:col-span-1">
          <ProductImage
            src={product.primaryImage || comparison.offers.find((o) => o.imageUrl)?.imageUrl}
            alt={product.name}
            brand={product.brand}
            modelNumber={product.modelNumber}
            className="h-60 w-full p-3"
          />
          <div className="mt-3 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
              {product.brand}
            </p>
            {product.modelNumber && (
              <p className="mt-0.5 font-mono text-xs text-slate-400">
                Model: {product.modelNumber}
              </p>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="blue">{product.category}</Badge>
              <Badge variant="teal">
                <Layers className="h-3.5 w-3.5" />
                {comparison.availableCount} active{" "}
                {comparison.availableCount === 1 ? "offer" : "offers"}
              </Badge>
            </div>
            <CardTitle className="pt-2 text-2xl sm:text-3xl">{product.name}</CardTitle>
            {product.description && (
              <CardDescription className="pt-1 leading-relaxed">
                {product.description}
              </CardDescription>
            )}
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Variant Selector */}
            {variants.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Select Variant
                </span>
                <div className="flex flex-wrap gap-2">
                  {variants.map((v) => {
                    const selected = v.id === activeVariantId;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setLoading(true);
                          router.push(`/products/${product.slug}?variantId=${v.id}`);
                        }}
                        className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                          selected
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-300"
                            : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                        }`}
                      >
                        {v.skuName}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Price Summary & Quick Actions */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Lowest Verified Price
                </p>
                <p className="text-3xl font-bold text-[#0B1530] dark:text-blue-400">
                  {formatCurrency(comparison.lowestPrice)}
                </p>
                {comparison.highestPrice &&
                  comparison.lowestPrice &&
                  comparison.highestPrice > comparison.lowestPrice && (
                    <p className="text-xs font-medium text-[#0D9488]">
                      Spread across platforms:{" "}
                      {formatCurrency(comparison.lowestPrice)} –{" "}
                      {formatCurrency(comparison.highestPrice)}
                    </p>
                  )}
              </div>

              <TrackProductActions variantId={activeVariantId} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Multi-Platform Price Comparison Table */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Multi-Platform Price Comparison
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Live prices and ratings are preferred; stock status is shown separately.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => void refreshLiveOffers()}
            disabled={liveRefreshing}
            isLoading={liveRefreshing}
          >
            {!liveRefreshing && <RefreshCw className="h-4 w-4" />}
            {liveRefreshing ? "Checking live providers…" : "Refresh live prices & ratings"}
          </Button>
        </div>
        <p className="text-xs text-slate-500">
          This manual refresh queries all configured live APIs and may use their credits.
        </p>
        {liveRefreshMessage && (
          <p role="status" className="text-sm text-slate-600 dark:text-slate-300">
            {liveRefreshMessage}
          </p>
        )}
        {liveRefreshError && (
          <p role="alert" className="text-sm text-rose-600">{liveRefreshError}</p>
        )}
        {liveProviderResults.length > 0 && (
          <ul className="flex flex-wrap gap-2 text-xs">
            {liveProviderResults.map((provider) => (
              <li
                key={provider.retailerCode}
                className={`rounded-full px-3 py-1 ${
                  provider.success
                    ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                    : "bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                }`}
              >
                {provider.displayName}:{" "}
                {provider.success
                  ? `${provider.count} offers · ${provider.reviewSampleCount} review samples`
                  : provider.error || "request failed"}
                {provider.reviewFetchError && ` · review lookup: ${provider.reviewFetchError}`}
              </li>
            ))}
          </ul>
        )}
        <ComparisonTable offers={comparison.offers} lowestPrice={comparison.lowestPrice} />
      </section>

      {/* Specifications & Analytics/AI Preview Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Technical Specifications</CardTitle>
            </CardHeader>
            <CardContent>
              {Object.keys(product.specifications).length === 0 ? (
                <p className="text-sm text-slate-500">No specifications recorded yet.</p>
              ) : (
                <dl className="divide-y divide-slate-100 dark:divide-slate-800">
                  {Object.entries(product.specifications).map(([key, val]) => (
                    <div key={key} className="grid grid-cols-3 gap-4 py-3 text-sm">
                      <dt className="font-medium text-slate-500 dark:text-slate-400">{key}</dt>
                      <dd className="col-span-2 font-medium text-slate-900 dark:text-slate-100">{val}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </CardContent>
          </Card>
          <PriceHistoryChart productId={product.id} variantId={activeVariantId} />
        </div>
        <RecommendationPanel productId={product.id} variantId={activeVariantId} />
      </div>

      {activeVariantId && (
        <ReviewComparisonPanel
          key={liveRefreshVersion}
          productId={product.id}
          variantId={activeVariantId}
          canImport={user?.role === "admin"}
        />
      )}

      {/* Similar Products */}
      {similarProducts.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Similar Products in {product.category}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {similarProducts.map((sp) => (
              <Link key={sp.id} href={`/products/${sp.slug}`}>
                <Card className="p-4 hover:border-[#2563EB]/50 hover:shadow-md">
                  <ProductImage
                    src={sp.primaryImage}
                    alt={sp.name}
                    brand={sp.brand}
                    className="mb-3 h-28 w-full p-2"
                  />
                  <p className="text-xs font-medium text-[#2563EB]">{sp.brand}</p>
                  <p className="mt-1 font-semibold text-slate-900 dark:text-white line-clamp-2">
                    {sp.name}
                  </p>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function ProductDetailPage() {
  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10">
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <ProductDetailContent />
    </React.Suspense>
  );
}
