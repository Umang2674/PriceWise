import { apiRequest } from "./api";
import {
  PriceHistoryData,
  PriceSummaryData,
  RecommendationData,
} from "@/types";

export interface WishlistItem {
  id: string;
  notes?: string;
  addedPrice: number | null;
  createdAt: string;
  variantId?: string;
  skuName?: string;
  currentPrice: number | null;
  isSimulated: boolean;
  product: {
    id: string;
    name: string;
    slug: string;
    brand: string;
    category: string;
    primaryImage?: string;
  } | null;
}

export interface PriceAlertItem {
  id: string;
  variantId: string;
  targetPrice: number;
  notifyEmail: boolean;
  status: "active" | "triggered" | "paused" | "expired";
  lastTriggeredPrice: number | null;
  lastTriggeredAt: string | null;
  createdAt: string;
  variantName?: string;
  product: { id: string; name: string; slug: string; brand: string } | null;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  variantId?: string;
}

export const commerceService = {
  async priceHistory(productId: string, range: string, variantId?: string) {
    const params = new URLSearchParams({ range });
    if (variantId) params.set("variantId", variantId);
    const res = await apiRequest<PriceHistoryData>(
      `/products/${encodeURIComponent(productId)}/price-history?${params}`
    );
    return res.data;
  },

  async priceSummary(productId: string, variantId?: string) {
    const params = variantId ? `?variantId=${encodeURIComponent(variantId)}` : "";
    const res = await apiRequest<PriceSummaryData>(
      `/products/${encodeURIComponent(productId)}/price-summary${params}`
    );
    return res.data;
  },

  async recommendations(productId: string, variantId?: string) {
    const params = variantId ? `?variantId=${encodeURIComponent(variantId)}` : "";
    const res = await apiRequest<RecommendationData>(
      `/products/${encodeURIComponent(productId)}/recommendations${params}`
    );
    return res.data;
  },

  async wishlist() {
    const res = await apiRequest<{ items: WishlistItem[] }>("/wishlist");
    return res.data.items;
  },

  async addWishlist(variantId: string) {
    const res = await apiRequest<{ item: WishlistItem }>("/wishlist", {
      method: "POST",
      body: JSON.stringify({ variantId }),
    });
    return res.data.item;
  },

  async removeWishlist(id: string) {
    await apiRequest(`/wishlist/${id}`, { method: "DELETE" });
  },

  async alerts() {
    const res = await apiRequest<{ alerts: PriceAlertItem[] }>("/alerts");
    return res.data.alerts;
  },

  async saveAlert(input: { variantId: string; targetPrice: number; notifyEmail?: boolean }) {
    const res = await apiRequest<{ alert: { id: string; targetPrice: number; status: string } }>(
      "/alerts",
      { method: "POST", body: JSON.stringify(input) }
    );
    return res.data.alert;
  },

  async updateAlert(id: string, input: { status?: "active" | "paused"; targetPrice?: number }) {
    const res = await apiRequest(`/alerts/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    return res.data;
  },

  async deleteAlert(id: string) {
    await apiRequest(`/alerts/${id}`, { method: "DELETE" });
  },

  async notifications() {
    const res = await apiRequest<{ notifications: NotificationItem[] }>("/notifications");
    return res.data.notifications;
  },

  async markNotificationRead(id: string) {
    await apiRequest(`/notifications/${id}/read`, { method: "PATCH" });
  },

  async dashboard() {
    const res = await apiRequest<{
      trackedProducts: number;
      wishlistCount: number;
      activeAlerts: number;
      unreadNotifications: number;
      recentSearches: Array<{ query: string; resultCount: number; createdAt: string }>;
      priceDrops: Array<{
        productName?: string;
        slug?: string;
        previousPrice: number;
        currentPrice: number;
        changePercent: number;
        simulated: boolean;
      }>;
      featuredDeals: Array<{
        title: string;
        currentPrice: number | null;
        discountPercent: number | null;
        retailerName: string;
        productId?: string;
        isSimulated: boolean;
      }>;
    }>("/dashboard/overview");
    return res.data;
  },
};
