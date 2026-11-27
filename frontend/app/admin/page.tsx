"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/services/api";
import { PRODUCT_CATEGORIES, ProductCategory } from "@/types";

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
  isActive: boolean;
}

interface Analytics {
  users: number;
  activeProducts: number;
  listings: number;
  failedJobs: number;
  pendingReviews: number;
  simulatedShare: number;
}

interface AdminRetailer {
  _id: string;
  code: string;
  name: string;
  sourceType: string;
  isEnabled: boolean;
  healthStatus: "healthy" | "degraded" | "unavailable";
}

interface MatchReview {
  _id: string;
  confidenceScore: number;
  reviewStatus: string;
  listingId?: { title?: string; currentPrice?: number; isSimulated?: boolean };
  candidateVariantId?: { skuName?: string };
}

interface AdminSnapshot {
  analytics: Analytics;
  users: AdminUser[];
  retailers: AdminRetailer[];
  reviews: MatchReview[];
  jobs: Array<{ _id: string; status: string; errorMessage?: string; itemsUpdated?: number }>;
  providers: Array<{ retailerCode: string; displayName: string; healthy: boolean; isSimulated: boolean }>;
}

async function fetchAdminSnapshot(): Promise<AdminSnapshot> {
  const [analyticsRes, usersRes, retailersRes, reviewsRes, jobsRes, healthRes] = await Promise.all([
    apiRequest<Analytics>("/admin/analytics"),
    apiRequest<{ users: AdminUser[] }>("/admin/users"),
    apiRequest<{ retailers: AdminRetailer[] }>("/admin/retailers"),
    apiRequest<{ reviews: MatchReview[] }>("/admin/match-reviews?status=pending"),
    apiRequest<{ jobs: Array<{ _id: string; status: string; errorMessage?: string; itemsUpdated?: number }> }>(
      "/admin/collection-jobs"
    ),
    apiRequest<{ providers: Array<{ retailerCode: string; displayName: string; healthy: boolean; isSimulated: boolean }> }>(
      "/admin/providers/health"
    ),
  ]);
  return {
    analytics: analyticsRes.data,
    users: usersRes.data.users,
    retailers: retailersRes.data.retailers,
    reviews: reviewsRes.data.reviews,
    jobs: jobsRes.data.jobs,
    providers: healthRes.data.providers,
  };
}

export default function AdminPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [analytics, setAnalytics] = React.useState<Analytics | null>(null);
  const [users, setUsers] = React.useState<AdminUser[]>([]);
  const [retailers, setRetailers] = React.useState<AdminRetailer[]>([]);
  const [reviews, setReviews] = React.useState<MatchReview[]>([]);
  const [jobs, setJobs] = React.useState<Array<{ _id: string; status: string; errorMessage?: string; itemsUpdated?: number }>>([]);
  const [providers, setProviders] = React.useState<Array<{ retailerCode: string; displayName: string; healthy: boolean; isSimulated: boolean }>>([]);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newBrand, setNewBrand] = React.useState("");
  const [newCategory, setNewCategory] = React.useState<ProductCategory>("Fashion");
  const [newImage, setNewImage] = React.useState("");
  const [newSku, setNewSku] = React.useState("Standard");
  const [offerRetailer, setOfferRetailer] = React.useState("Nike Official");
  const [offerPrice, setOfferPrice] = React.useState("");
  const [offerUrl, setOfferUrl] = React.useState("");

  const applySnapshot = React.useCallback((snapshot: AdminSnapshot) => {
    setAnalytics(snapshot.analytics);
    setUsers(snapshot.users);
    setRetailers(snapshot.retailers);
    setReviews(snapshot.reviews);
    setJobs(snapshot.jobs);
    setProviders(snapshot.providers);
  }, []);

  const load = React.useCallback(async () => {
    const snapshot = await fetchAdminSnapshot();
    applySnapshot(snapshot);
  }, [applySnapshot]);

  React.useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.role !== "admin") return;
    let active = true;
    fetchAdminSnapshot()
      .then((snapshot) => {
        if (active) applySnapshot(snapshot);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Admin data failed to load");
      });
    return () => {
      active = false;
    };
  }, [user, isLoading, router, applySnapshot]);

  if (!isLoading && user && user.role !== "admin") {
    return (
      <p className="mx-auto max-w-3xl px-4 py-16 text-sm text-rose-600">
        Administrator access is required.
      </p>
    );
  }

  const review = async (id: string, action: "approve" | "reject") => {
    await apiRequest(`/admin/match-reviews/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ action }),
    });
    setMessage(`Match ${action}d.`);
    await load();
  };

  if (error) {
    return <p className="mx-auto max-w-3xl px-4 py-16 text-sm text-rose-600">{error}</p>;
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Administration</h1>
          <p className="text-sm text-slate-500">Users, collection health, and uncertain product matches.</p>
        </div>
        <Button
          variant="secondary"
          onClick={async () => {
            const result = await apiRequest<{ stats: { listingsUpserted: number } }>("/admin/collection-jobs/trigger", {
              method: "POST",
            });
            setMessage(`Collection finished. Listings updated: ${result.data.stats.listingsUpserted}.`);
            await load();
          }}
        >
          Run price collection
        </Button>
      </div>
      {message && <p className="text-sm text-emerald-700 dark:text-emerald-300">{message}</p>}
      {analytics && (
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ["Users", analytics.users],
            ["Products", analytics.activeProducts],
            ["Listings", analytics.listings],
            ["Failed jobs", analytics.failedJobs],
            ["Pending matches", analytics.pendingReviews],
            ["Simulated %", analytics.simulatedShare],
          ].map(([label, value]) => (
            <Card key={String(label)} className="p-4">
              <p className="text-xs uppercase text-slate-500">{label}</p>
              <p className="text-2xl font-bold">{value}</p>
            </Card>
          ))}
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Data sources</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {providers.map((provider) => (
              <div key={provider.retailerCode} className="flex items-center justify-between text-sm">
                <span>{provider.displayName}</span>
                <span className="flex gap-2">
                  {provider.isSimulated && <Badge variant="warning">Simulated</Badge>}
                  <Badge variant={provider.healthy ? "success" : "danger"}>
                    {provider.healthy ? "Healthy" : "Unavailable"}
                  </Badge>
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Recent collection jobs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {jobs.length === 0 && <p className="text-slate-500">No jobs recorded.</p>}
            {jobs.slice(0, 8).map((job) => (
              <p key={job._id}>
                {job.status}
                {typeof job.itemsUpdated === "number" ? ` · ${job.itemsUpdated} updates` : ""}
                {job.errorMessage ? ` · ${job.errorMessage}` : ""}
              </p>
            ))}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Add Custom Product & Retailer Offer</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setCreating(true);
              setError(null);
              try {
                const res = await apiRequest<{ product: { name: string; slug: string } }>(
                  "/admin/products",
                  {
                    method: "POST",
                    body: JSON.stringify({
                      name: newName,
                      brand: newBrand,
                      category: newCategory,
                      primaryImage: newImage || undefined,
                      skuName: newSku || "Standard",
                      offers: [
                        {
                          retailerName: offerRetailer,
                          url: offerUrl,
                          currentPrice: Number(offerPrice),
                          isSimulated: false,
                        },
                      ],
                    }),
                  }
                );
                setMessage(`Added "${res.data.product.name}" to catalog.`);
                setNewName("");
                setNewBrand("");
                setNewImage("");
                setOfferPrice("");
                setOfferUrl("");
                await load();
              } catch (err: unknown) {
                setError(err instanceof Error ? err.message : "Failed to add product");
              } finally {
                setCreating(false);
              }
            }}
          >
            <Input
              required
              placeholder="Product name (e.g. Nike Vomero 17)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <Input
              required
              placeholder="Brand (e.g. Nike)"
              value={newBrand}
              onChange={(e) => setNewBrand(e.target.value)}
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as ProductCategory)}
              className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              {PRODUCT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <Input
              placeholder="Variant / Size (e.g. UK 9)"
              value={newSku}
              onChange={(e) => setNewSku(e.target.value)}
            />
            <Input
              type="url"
              placeholder="Image URL (https://...)"
              value={newImage}
              onChange={(e) => setNewImage(e.target.value)}
            />
            <Input
              required
              placeholder="Platform name (e.g. Flipkart)"
              value={offerRetailer}
              onChange={(e) => setOfferRetailer(e.target.value)}
            />
            <Input
              required
              type="number"
              min={1}
              placeholder="Price in INR"
              value={offerPrice}
              onChange={(e) => setOfferPrice(e.target.value)}
            />
            <Input
              required
              type="url"
              placeholder="Store listing URL (https://...)"
              value={offerUrl}
              onChange={(e) => setOfferUrl(e.target.value)}
            />
            <div className="sm:col-span-2 lg:col-span-4">
              <Button type="submit" variant="primary" size="sm" disabled={creating}>
                {creating ? "Saving..." : "Add Product to Catalog"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Retailers</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {retailers.length === 0 && <p className="text-sm text-slate-500">No retailers configured.</p>}
          {retailers.map((retailer) => (
            <div key={retailer._id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>
                {retailer.name} ({retailer.code}) · {retailer.sourceType}
              </span>
              <span className="flex items-center gap-2">
                <Badge
                  variant={
                    retailer.healthStatus === "healthy"
                      ? "success"
                      : retailer.healthStatus === "degraded"
                        ? "warning"
                        : "danger"
                  }
                >
                  {retailer.healthStatus}
                </Badge>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await apiRequest(`/admin/retailers/${retailer._id}/toggle`, {
                      method: "PATCH",
                    });
                    await load();
                  }}
                >
                  {retailer.isEnabled ? "Disable" : "Enable"}
                </Button>
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Users</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {users.map((account) => (
            <div key={account.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>
                {account.name} · {account.email}
              </span>
              <span className="flex items-center gap-2">
                <Badge variant={account.isActive ? "success" : "danger"}>{account.role}</Badge>
                {account.id !== user?.id && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await apiRequest(`/admin/users/${account.id}`, {
                        method: "PATCH",
                        body: JSON.stringify({ isActive: !account.isActive }),
                      });
                      await load();
                    }}
                  >
                    {account.isActive ? "Deactivate" : "Activate"}
                  </Button>
                )}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Uncertain product matches</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {reviews.length === 0 && <p className="text-sm text-slate-500">No matches are waiting for review.</p>}
          {reviews.map((item) => (
            <div key={item._id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <p className="font-medium">{item.listingId?.title ?? "Listing"}</p>
              <p className="text-xs text-slate-500">
                Suggested variant: {item.candidateVariantId?.skuName ?? "Unknown"} · confidence {item.confidenceScore}%
                {item.listingId?.isSimulated ? " · simulated source" : ""}
              </p>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="accent" onClick={() => review(item._id, "approve")}>
                  Approve
                </Button>
                <Button size="sm" variant="danger" onClick={() => review(item._id, "reject")}>
                  Reject
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
