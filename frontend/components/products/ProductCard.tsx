import Link from "next/link";
import { ArrowUpRight, Layers } from "lucide-react";
import { ProductImage } from "@/components/products/ProductImage";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatCurrency } from "@/lib/utils";
import { ProductCardItem } from "@/types";

export function ProductCard({ product }: { product: ProductCardItem }) {
  return (
    <Card className="flex h-full flex-col justify-between transition-all hover:border-[#2563EB]/50 hover:shadow-md">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="blue">{product.category}</Badge>
          {product.hasLiveData ? (
            <Badge variant="teal" className="text-[11px]">
              Live Price
            </Badge>
          ) : product.isSimulatedData ? (
            <Badge variant="warning" className="text-[11px]">
              Simulated Demo
            </Badge>
          ) : (
            <Badge variant="outline" className="text-[11px]">
              No Price Data
            </Badge>
          )}
        </div>

        <ProductImage
          src={product.primaryImage}
          alt={product.name}
          brand={product.brand}
          modelNumber={product.modelNumber}
          className="h-44 w-full p-2"
        />

        <div>
          <CardTitle className="line-clamp-2 text-base">{product.name}</CardTitle>
          {product.defaultSkuName && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {product.defaultSkuName}
            </p>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-2 pb-3">
        <div className="flex items-baseline justify-between">
          <span className="text-xs text-slate-500 dark:text-slate-400">Lowest price</span>
          <span className="text-xl font-bold text-[#0B1530] dark:text-blue-400">
            {formatCurrency(product.lowestPrice)}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Layers className="h-3.5 w-3.5" />
            {product.offerCount} platform {product.offerCount === 1 ? "listing" : "listings"}
          </span>
          {product.highestPrice !== null &&
            product.lowestPrice !== null &&
            product.highestPrice > product.lowestPrice && (
              <span className="text-[#0D9488] font-medium">
                Save up to {formatCurrency(product.highestPrice - product.lowestPrice)}
              </span>
            )}
        </div>
        {product.productRating !== null && product.productRatingCount !== null && (
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {product.productRating.toFixed(1)}/5 from{" "}
            {product.productRatingCount.toLocaleString()} ratings
            {product.ratingSource ? ` · ${product.ratingSource}` : ""}
          </p>
        )}
      </CardContent>

      <CardFooter className="border-t border-slate-100 pt-4 dark:border-slate-800">
        <Link
          href={`/products/${product.slug}`}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B1530] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#16254D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8]"
        >
          Compare Offers
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </CardFooter>
    </Card>
  );
}
