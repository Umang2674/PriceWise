import { ExternalLink, ShieldAlert, Truck } from "lucide-react";
import * as React from "react";
import { ProductImage } from "@/components/products/ProductImage";
import { Badge } from "@/components/ui/Badge";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { RetailerOffer } from "@/types";

interface ComparisonTableProps {
  offers: RetailerOffer[];
  lowestPrice: number | null;
}

const availabilityBadgeMap: Record<
  RetailerOffer["availability"],
  { label: string; variant: "success" | "warning" | "danger" | "default" }
> = {
  in_stock: { label: "In Stock", variant: "success" },
  limited: { label: "Limited Stock", variant: "warning" },
  unknown: { label: "Stock Unconfirmed", variant: "default" },
  out_of_stock: { label: "Out of Stock", variant: "danger" },
  unavailable: { label: "Source Unavailable", variant: "default" },
};

export function ComparisonTable({ offers, lowestPrice }: ComparisonTableProps) {
  const [showDemoOffers, setShowDemoOffers] = React.useState(false);
  if (offers.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
        No retailer listings have been collected for this variant yet.
      </div>
    );
  }

  const liveOffers = offers.filter((offer) => !offer.isSimulated);
  const visibleOffers =
    liveOffers.length > 0 && !showDemoOffers ? liveOffers : offers;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      {liveOffers.length > 0 && offers.length > liveOffers.length && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3 text-xs dark:border-slate-800">
          <span className="text-slate-500">
            Showing {liveOffers.length} live API offers; demo offers are hidden.
          </span>
          <button
            type="button"
            className="font-semibold text-blue-700 hover:underline dark:text-blue-300"
            onClick={() => setShowDemoOffers((show) => !show)}
          >
            {showDemoOffers ? "Hide demo offers" : "Show demo offers"}
          </button>
        </div>
      )}
      {liveOffers.length === 0 && offers.every((offer) => offer.isSimulated) && (
        <p className="border-b border-slate-200 px-5 py-3 text-xs text-amber-700 dark:border-slate-800 dark:text-amber-300">
          These are demo prices only. Refresh live offers before making a purchase decision.
        </p>
      )}
      <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
          <tr>
            <th className="px-5 py-3.5">Platform & Source</th>
            <th className="px-5 py-3.5">Listing Title & Seller</th>
            <th className="px-5 py-3.5">Current Price</th>
            <th className="px-5 py-3.5">Delivery & Stock</th>
            <th className="px-5 py-3.5">Verification</th>
            <th className="px-5 py-3.5 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {visibleOffers.map((offer) => {
            const isLowest =
              lowestPrice !== null &&
              offer.currentPrice === lowestPrice &&
              offer.availability !== "unavailable" &&
              offer.availability !== "out_of_stock";
            const avail = availabilityBadgeMap[offer.availability];

            return (
              <tr
                key={offer.listingId}
                className={
                  isLowest ? "bg-teal-50/40 dark:bg-teal-950/20" : undefined
                }
              >
                <td className="px-5 py-4 align-top">
                  <div className="flex flex-col gap-1">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {offer.retailerName}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      <Badge variant="outline" className="text-[10px]">
                        {offer.sourceType.replace("_", " ")}
                      </Badge>
                      {offer.isSimulated && (
                        <Badge variant="warning" className="text-[10px]">
                          Simulated
                        </Badge>
                      )}
                    </div>
                  </div>
                </td>

                <td className="px-5 py-4 align-top max-w-xs">
                  <div className="flex items-start gap-3">
                    {offer.imageUrl && (
                      <ProductImage
                        src={offer.imageUrl}
                        alt={offer.title}
                        compact
                        className="h-12 w-12 shrink-0 p-1"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 dark:text-slate-200 line-clamp-2">
                        {offer.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Seller: {offer.sellerName || "Not disclosed"}
                        {offer.sellerRating !== null
                          ? ` · Seller rating ${offer.sellerRating}/5`
                          : ""}
                      </p>
                      {offer.productRating !== null && (
                        <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                          Product rating {offer.productRating.toFixed(1)}/5
                          {offer.productRatingCount !== null
                            ? ` · ${offer.productRatingCount.toLocaleString()} ratings`
                            : ""}
                          {offer.ratingSource ? ` · ${offer.ratingSource}` : ""}
                        </p>
                      )}
                      <p className="mt-0.5 text-xs text-[#0D9488]">
                        AI Match Confidence: {offer.matchConfidence}%
                      </p>
                    </div>
                  </div>
                </td>

                <td className="px-5 py-4 align-top">
                  {offer.availability === "unavailable" || offer.currentPrice === null ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Price Unavailable
                    </span>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-base font-bold text-[#0B1530] dark:text-blue-400">
                          {formatCurrency(offer.currentPrice, offer.currency)}
                        </span>
                        {isLowest && <Badge variant="teal">Lowest</Badge>}
                      </div>
                      {offer.originalPrice && offer.originalPrice > offer.currentPrice && (
                        <p className="text-xs text-slate-400">
                          <span className="line-through">
                            {formatCurrency(offer.originalPrice, offer.currency)}
                          </span>{" "}
                          {offer.discountPercent ? (
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              ({offer.discountPercent}% off)
                            </span>
                          ) : null}
                        </p>
                      )}
                    </div>
                  )}
                </td>

                <td className="px-5 py-4 align-top">
                  <div className="flex flex-col gap-1.5">
                    <Badge variant={avail.variant}>{avail.label}</Badge>
                    {offer.deliveryInfo && (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                        <Truck className="h-3.5 w-3.5" />
                        {offer.deliveryInfo.freeDelivery
                          ? "Free delivery"
                          : `Delivery ${formatCurrency(offer.deliveryInfo.cost ?? 0)}`}
                        {offer.deliveryInfo.estimatedDays
                          ? ` • ${offer.deliveryInfo.estimatedDays}`
                          : ""}
                      </span>
                    )}
                  </div>
                </td>

                <td className="px-5 py-4 align-top text-xs text-slate-500 dark:text-slate-400">
                  <p>Last verified:</p>
                  <p className="font-medium text-slate-700 dark:text-slate-300">
                    {formatDateTime(offer.lastVerifiedAt)}
                  </p>
                </td>

                <td className="px-5 py-4 align-top text-right">
                  {offer.availability === "unavailable" ? (
                    <span className="text-xs text-slate-400">Unavailable</span>
                  ) : (
                    <a
                      href={offer.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      Visit Store
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
    </div>
  );
}
