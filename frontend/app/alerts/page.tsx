"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { useAuth } from "@/hooks/useAuth";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { commerceService, NotificationItem, PriceAlertItem } from "@/services/commerce.service";

export default function AlertsPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [alerts, setAlerts] = React.useState<PriceAlertItem[]>([]);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    Promise.all([commerceService.alerts(), commerceService.notifications()])
      .then(([alertRows, noticeRows]) => {
        setAlerts(alertRows);
        setNotifications(noticeRows);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load alerts"));
  }, []);

  React.useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    load();
  }, [user, isLoading, router, load]);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Price alerts</h1>
        <p className="mt-1 text-sm text-slate-500">
          The background checker notifies you once per price. A new price can notify again.
        </p>
      </div>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <section className="space-y-3">
        {alerts.length === 0 && <Card className="p-6 text-sm text-slate-500">No alerts yet.</Card>}
        {alerts.map((alert) => (
          <Card key={alert.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Link href={alert.product ? `/products/${alert.product.slug}` : "/search"} className="font-semibold">
                  {alert.product?.name ?? "Tracked product"}
                </Link>
                <Badge variant={alert.status === "triggered" ? "success" : "blue"}>{alert.status}</Badge>
              </div>
              <p className="text-sm text-slate-500">
                Target {formatCurrency(alert.targetPrice)}
                {alert.lastTriggeredPrice ? ` · last hit ${formatCurrency(alert.lastTriggeredPrice)}` : ""}
              </p>
            </div>
            <div className="flex gap-2">
              {alert.status !== "active" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await commerceService.updateAlert(alert.id, { status: "active" });
                    load();
                  }}
                >
                  Reactivate
                </Button>
              )}
              {alert.status === "active" && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await commerceService.updateAlert(alert.id, { status: "paused" });
                    load();
                  }}
                >
                  Pause
                </Button>
              )}
              <Button
                size="sm"
                variant="danger"
                onClick={async () => {
                  await commerceService.deleteAlert(alert.id);
                  load();
                }}
              >
                Delete
              </Button>
            </div>
          </Card>
        ))}
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">Alert history</h2>
        {notifications.length === 0 && <p className="text-sm text-slate-500">No notifications yet.</p>}
        {notifications.map((notice) => (
          <Card key={notice.id}>
            <CardHeader>
              <CardTitle className="text-base">{notice.title}</CardTitle>
              <p className="text-sm text-slate-500">{notice.message}</p>
              <p className="text-xs text-slate-400">{formatDateTime(notice.createdAt)}</p>
              {!notice.isRead && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="w-fit px-0"
                  onClick={async () => {
                    await commerceService.markNotificationRead(notice.id);
                    load();
                  }}
                >
                  Mark read
                </Button>
              )}
            </CardHeader>
          </Card>
        ))}
      </section>
    </div>
  );
}
