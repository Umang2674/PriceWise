"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ProductImage } from "@/components/products/ProductImage";
import { useAuth } from "@/hooks/useAuth";
import { formatCurrency } from "@/lib/utils";
import { commerceService, WishlistItem } from "@/services/commerce.service";

export default function WishlistPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [items, setItems] = React.useState<WishlistItem[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    commerceService.wishlist().then(setItems).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : "Could not load wishlist");
    });
  }, []);

  React.useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    load();
  }, [user, isLoading, router, load]);

  const remove = async (id: string) => {
    await commerceService.removeWishlist(id);
    load();
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Wishlist</h1>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      {items.length === 0 && !error && (
        <Card className="p-8 text-sm text-slate-500">No saved products yet.</Card>
      )}
      <div className="space-y-3">
        {items.map((item) => (
          <Card key={item.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <ProductImage
                src={item.product?.primaryImage}
                alt={item.product?.name ?? "Product"}
                brand={item.product?.brand}
                compact
                className="h-16 w-16 shrink-0 p-1.5"
              />
              <div>
                <p className="text-xs text-[#2563EB]">{item.product?.brand}</p>
                <Link href={item.product ? `/products/${item.product.slug}` : "/search"} className="font-semibold">
                  {item.product?.name ?? "Product"} · {item.skuName}
                </Link>
                <p className="text-sm text-slate-500">
                  Now {formatCurrency(item.currentPrice)}
                  {item.addedPrice ? ` · added at ${formatCurrency(item.addedPrice)}` : ""}
                  {item.isSimulated ? " · demonstration price" : ""}
                </p>
              </div>
            </div>
            <Button variant="danger" size="sm" onClick={() => remove(item.id)}>
              Remove
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}
