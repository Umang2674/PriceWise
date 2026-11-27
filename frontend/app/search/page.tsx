"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Filter, Globe, History, Info, RefreshCw, RotateCcw, SearchX } from "lucide-react";
import { ProductCard } from "@/components/products/ProductCard";
import { SearchAutocomplete } from "@/components/products/SearchAutocomplete";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/hooks/useAuth";
import {
  LiveSearchResponseData,
  ProvidersStatusData,
  productService,
} from "@/services/product.service";
import { PRODUCT_CATEGORIES, ProductCardItem } from "@/types";

function SearchCatalogContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const q = searchParams.get("q") || "";
  const category = searchParams.get("category") || "";
  const brand = searchParams.get("brand") || "";
  const minPrice = searchParams.get("minPrice") || "";
  const maxPrice = searchParams.get("maxPrice") || "";
  const sort =
    (searchParams.get("sort") as "relevance" | "price_asc" | "price_desc" | "newest") ||
    "relevance";
  const page = Number(searchParams.get("page") || "1");

  const [items, setItems] = React.useState<ProductCardItem[]>([]);
  const [brands, setBrands] = React.useState<string[]>([]);
  const [total, setTotal] = React.useState(0);
  const [totalPages, setTotalPages] = React.useState(1);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [recentSearches, setRecentSearches] = React.useState<
    Array<{ query: string; resultCount: number }>
  >([]);

  const [minDraft, setMinDraft] = React.useState(minPrice);
  const [maxDraft, setMaxDraft] = React.useState(maxPrice);
  const [providerStatus, setProviderStatus] = React.useState<ProvidersStatusData | null>(null);
  const [liveSearching, setLiveSearching] = React.useState(false);
  const [liveNotice, setLiveNotice] = React.useState<LiveSearchResponseData | null>(null);
  const [refreshTick, setRefreshTick] = React.useState(0);

  const updateParams = React.useCallback(
    (patch: Record<string, string | undefined>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, val] of Object.entries(patch)) {
        if (!val) {
          next.delete(key);
        } else {
          next.set(key, val);
        }
      }
      if (!("page" in patch)) {
        next.delete("page");
      }
      const qs = next.toString();
      router.push(qs ? `/search?${qs}` : "/search");
    },
    [router, searchParams]
  );

  React.useEffect(() => {
    let cancelled = false;
    productService
      .search({
        q: q || undefined,
        category: category || undefined,
        brand: brand || undefined,
        minPrice: minPrice || undefined,
        maxPrice: maxPrice || undefined,
        sort,
        page,
        limit: 9,
      })
      .then((res) => {
        if (cancelled) return;
        setItems(res.data);
        setBrands(res.facets.brands);
        setTotal(res.meta.total);
        setTotalPages(res.meta.totalPages);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load products");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [q, category, brand, minPrice, maxPrice, sort, page, refreshTick]);

  React.useEffect(() => {
    let cancelled = false;
    productService
      .providersStatus()
      .then((status) => {
        if (!cancelled) setProviderStatus(status);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLiveFetch = async () => {
    const queryText = q.trim();
    if (queryText.length < 2) return;
    setLiveSearching(true);
    setLiveNotice(null);
    try {
      const res = await productService.liveSearch(queryText, false);
      setLiveNotice(res);
      if (res.offersSaved > 0) {
        setLoading(true);
        setRefreshTick((t) => t + 1);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Live search failed");
    } finally {
      setLiveSearching(false);
    }
  };

  React.useEffect(() => {
    if (!user) return;
    let cancelled = false;
    productService
      .recentSearches()
      .then((searches) => {
        if (!cancelled) setRecentSearches(searches);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div className="space-y-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Discover & Compare Products
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Search matched products across retailers with transparent pricing and verified timestamps.
            </p>
          </div>
          {!loading && (
            <Badge variant="outline">
              {total} {total === 1 ? "product" : "products"} found
            </Badge>
          )}
        </div>

        <SearchAutocomplete
          key={q}
          initialQuery={q}
          onSearch={(nextQuery) => {
            setLiveNotice(null);
            setLoading(true);
            updateParams({ q: nextQuery || undefined });
          }}
        />

        {providerStatus && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              {providerStatus.hasLiveProviders ? (
                <>
                  <Globe className="h-4 w-4 text-[#0D9488]" />
                  <span>
                    <strong className="text-slate-900 dark:text-white">Live APIs active:</strong>{" "}
                    {providerStatus.liveProviders.map((p) => p.displayName).join(", ")}
                  </span>
                </>
              ) : (
                <>
                  <Info className="h-4 w-4 text-amber-500" />
                  <span>
                    <strong className="text-slate-900 dark:text-white">Demo Catalog Mode:</strong>{" "}
                    Showing seeded sample items. Add{" "}
                    <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800">
                      SERPAPI_API_KEY
                    </code>
                    ,{" "}
                    <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800">
                      RAPIDAPI_KEY
                    </code>
                    , or affiliate keys in{" "}
                    <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800">
                      .env
                    </code>{" "}
                    to fetch live prices for any product.
                  </span>
                </>
              )}
            </div>
            {q.trim().length >= 2 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={liveSearching}
                onClick={handleLiveFetch}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${liveSearching ? "animate-spin" : ""}`} />
                {liveSearching ? "Fetching Live..." : `Fetch Live Offers for "${q.trim()}"`}
              </Button>
            )}
          </div>
        )}

        {liveNotice && (
          <div
            className={`rounded-2xl border px-4 py-3 text-xs ${
              liveNotice.offersSaved > 0
                ? "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-200"
                : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
            }`}
          >
            {liveNotice.message}
          </div>
        )}

        {user && recentSearches.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 font-medium text-slate-500 dark:text-slate-400">
              <History className="h-3.5 w-3.5" />
              Recent:
            </span>
            {recentSearches.map((item) => (
              <button
                key={item.query}
                type="button"
                onClick={() => {
                  setLoading(true);
                  updateParams({ q: item.query });
                }}
                className="rounded-full border border-slate-200 bg-white px-3 py-1 text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
              >
                {item.query}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-4">
        {/* Filter Sidebar */}
        <aside className="space-y-6">
          <Card>
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Filter className="h-4 w-4 text-[#2563EB]" />
                  Filters
                </CardTitle>
                {(category || brand || minPrice || maxPrice || q) && (
                  <button
                    type="button"
                    onClick={() => {
                      setMinDraft("");
                      setMaxDraft("");
                      setLoading(true);
                      router.push("/search");
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => {
                    setLoading(true);
                    updateParams({ category: e.target.value || undefined });
                  }}
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">All Categories</option>
                  {PRODUCT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Brand
                </label>
                <select
                  value={brand}
                  onChange={(e) => {
                    setLoading(true);
                    updateParams({ brand: e.target.value || undefined });
                  }}
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">All Brands</option>
                  {brands.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Price Range (INR)
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    min={0}
                    placeholder="Min"
                    value={minDraft}
                    onChange={(e) => setMinDraft(e.target.value)}
                  />
                  <Input
                    type="number"
                    min={0}
                    placeholder="Max"
                    value={maxDraft}
                    onChange={(e) => setMaxDraft(e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    setLoading(true);
                    updateParams({
                      minPrice: minDraft || undefined,
                      maxPrice: maxDraft || undefined,
                    });
                  }}
                >
                  Apply Price Range
                </Button>
              </div>
            </CardContent>
          </Card>
        </aside>

        {/* Main Results Area */}
        <section className="space-y-5 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {q ? (
                <>
                  Showing results for <span className="font-semibold">&ldquo;{q}&rdquo;</span>
                </>
              ) : (
                "Showing all tracked catalog products"
              )}
            </p>
            <div className="flex items-center gap-2">
              <label
                htmlFor="sort-select"
                className="text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Sort by:
              </label>
              <select
                id="sort-select"
                value={sort}
                onChange={(e) => {
                  setLoading(true);
                  updateParams({ sort: e.target.value });
                }}
                className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="relevance">Relevance</option>
                <option value="price_asc">Lowest Price</option>
                <option value="price_desc">Highest Price</option>
                <option value="newest">Recently Verified</option>
              </select>
            </div>
          </div>

          {error ? (
            <Card className="p-8 text-center">
              <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
              <p className="mt-1 text-xs text-slate-500">
                Make sure the PriceWise backend API is running and seeded.
              </p>
            </Card>
          ) : loading ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-80 w-full rounded-2xl" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <Card className="flex flex-col items-center justify-center p-12 text-center">
              <SearchX className="h-10 w-10 text-slate-400" />
              <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                No matching products found in local catalog
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
                {providerStatus?.hasLiveProviders
                  ? "Click below to query your configured live platform APIs for this product, or broaden your filters."
                  : "Currently only the seeded demo catalog is stored locally. Configure a live API key (e.g. SERPAPI_API_KEY) in .env to fetch real-time prices for any item, or add products in Admin."}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {q.trim().length >= 2 && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={liveSearching}
                    onClick={handleLiveFetch}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    {liveSearching ? "Searching Platforms..." : `Search Live for "${q.trim()}"`}
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setLiveNotice(null);
                    setLoading(true);
                    router.push("/search");
                  }}
                >
                  Clear All Filters
                </Button>
              </div>
            </Card>
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 pt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => {
                      setLoading(true);
                      updateParams({ page: String(page - 1) });
                    }}
                  >
                    Previous
                  </Button>
                  <span className="px-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => {
                      setLoading(true);
                      updateParams({ page: String(page + 1) });
                    }}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10">
          <Skeleton className="h-14 w-full" />
        </div>
      }
    >
      <SearchCatalogContent />
    </React.Suspense>
  );
}
