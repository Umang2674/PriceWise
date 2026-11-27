"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellPlus, Heart } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useAuth } from "@/hooks/useAuth";
import { ApiClientError } from "@/services/api";
import { commerceService } from "@/services/commerce.service";

export function TrackProductActions({ variantId }: { variantId?: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const [targetPrice, setTargetPrice] = React.useState("");
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const requireUser = () => {
    if (!user) {
      router.push("/login");
      return false;
    }
    if (!variantId) {
      setError("This product has no variant to track yet.");
      return false;
    }
    return true;
  };

  const addWishlist = async () => {
    setMessage(null);
    setError(null);
    if (!requireUser() || !variantId) return;
    setBusy(true);
    try {
      await commerceService.addWishlist(variantId);
      setMessage("Saved to your wishlist.");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not update wishlist");
    } finally {
      setBusy(false);
    }
  };

  const saveAlert = async () => {
    setMessage(null);
    setError(null);
    if (!requireUser() || !variantId) return;
    const price = Number(targetPrice);
    if (!Number.isFinite(price) || price <= 0) {
      setError("Enter a target price greater than 0.");
      return;
    }
    setBusy(true);
    try {
      await commerceService.saveAlert({
        variantId,
        targetPrice: price,
        notifyEmail: Boolean(user?.preferences.emailAlerts),
      });
      setMessage("Price alert is active. You will be notified in the app when it hits.");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save alert");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={addWishlist} disabled={busy}>
          <Heart className="h-4 w-4" />
          Add to wishlist
        </Button>
        <Link href="/alerts" className="text-sm font-medium text-[#2563EB] self-center">
          View alerts
        </Link>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="w-full sm:max-w-[180px]">
          <Input
            label="Target price (INR)"
            type="number"
            min={1}
            value={targetPrice}
            onChange={(event) => setTargetPrice(event.target.value)}
            placeholder="90000"
          />
        </div>
        <Button type="button" variant="accent" onClick={saveAlert} disabled={busy}>
          <BellPlus className="h-4 w-4" />
          Set price alert
        </Button>
      </div>
      {message && <p className="text-sm text-emerald-700 dark:text-emerald-300">{message}</p>}
      {error && <p className="text-sm text-rose-600">{error}</p>}
    </div>
  );
}
