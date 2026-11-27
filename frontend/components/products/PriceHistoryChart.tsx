"use client";

import * as React from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatCurrency } from "@/lib/utils";
import { commerceService } from "@/services/commerce.service";
import { PriceSummaryData } from "@/types";

const RANGES = [
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
  { id: "90d", label: "3 months" },
  { id: "180d", label: "6 months" },
  { id: "365d", label: "1 year" },
] as const;

const COLORS = ["#2563EB", "#0D9488", "#0B1530", "#F59E0B", "#E11D48"];

export function PriceHistoryChart({
  productId,
  variantId,
}: {
  productId: string;
  variantId?: string;
}) {
  const [range, setRange] = React.useState<(typeof RANGES)[number]["id"]>("30d");
  const [summary, setSummary] = React.useState<PriceSummaryData | null>(null);
  const [rows, setRows] = React.useState<Array<Record<string, string | number>>>([]);
  const [retailers, setRetailers] = React.useState<string[]>([]);
  const [simulated, setSimulated] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    Promise.all([
      commerceService.priceHistory(productId, range, variantId),
      commerceService.priceSummary(productId, variantId),
    ])
      .then(([history, priceSummary]) => {
        if (cancelled) return;
        const names = Array.from(new Set(history.points.map((point) => point.retailerName)));
        const grouped = new Map<string, Record<string, string | number>>();
        for (const point of history.points) {
          const date = new Date(point.recordedAt).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
          });
          const row = grouped.get(date) ?? { date };
          row[point.retailerName] = point.price;
          grouped.set(date, row);
        }
        setRetailers(names);
        setRows(Array.from(grouped.values()));
        setSummary(priceSummary);
        setSimulated(history.isSimulated || priceSummary.hasSimulatedObservations);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Unable to load price history");
      });
    return () => {
      cancelled = true;
    };
  }, [productId, variantId, range]);

  return (
    <Card>
      <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle>Price history</CardTitle>
          <CardDescription>
            Only stored observations are plotted. Missing history stays empty.
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-1">
          {RANGES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setRange(item.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                range === item.id
                  ? "bg-[#2563EB] text-white"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {simulated && <Badge variant="warning">Includes simulated demonstration observations</Badge>}
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Current" value={formatCurrency(summary?.currentPrice)} />
          <Stat label="Lowest recorded" value={formatCurrency(summary?.lowestPrice)} />
          <Stat label="Highest recorded" value={formatCurrency(summary?.highestPrice)} />
          <Stat
            label="Change"
            value={
              summary?.changePercent === null || summary?.changePercent === undefined
                ? "—"
                : `${summary.changePercent > 0 ? "+" : ""}${summary.changePercent}%`
            }
          />
        </div>
        {rows.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-6 text-sm text-slate-500 dark:border-slate-700">
            {summary?.note || "No price observations have been recorded for this range."}
          </p>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} width={72} />
                <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                <Legend />
                {retailers.map((name, index) => (
                  <Line
                    key={name}
                    type="monotone"
                    dataKey={name}
                    stroke={COLORS[index % COLORS.length]}
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
      <p className="text-[11px] uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{value}</p>
    </div>
  );
}
