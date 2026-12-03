"use client";

import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, Star, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface AdminAnalyticsData {
  activitySeries: Array<{ date: string; entries: number; users: number }>;
  statusBreakdown: Array<{ status: string; count: number; fill: string }>;
  mediaTypeBreakdown: { anime: number; manga: number };
  topTracked: Array<{
    anilistId: number;
    title: string;
    count: number;
    avgRating: number | null;
  }>;
}

/**
 * Escapes a single CSV field and neutralizes spreadsheet formula injection (=, +, -, @).
 */
export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[\s]*[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

interface AdminAnalyticsChartsProps {
  analytics: AdminAnalyticsData;
  onExportMessages: () => void;
  onExportUsers: () => void;
  exportingUsers?: boolean;
}

export function AdminAnalyticsCharts({
  analytics,
  onExportMessages,
  onExportUsers,
  exportingUsers = false,
}: AdminAnalyticsChartsProps) {
  const totalTyped =
    analytics.mediaTypeBreakdown.anime + analytics.mediaTypeBreakdown.manga;
  const animePct =
    totalTyped > 0
      ? Math.round((analytics.mediaTypeBreakdown.anime / totalTyped) * 100)
      : 0;
  const mangaPct = totalTyped > 0 ? 100 - animePct : 0;

  return (
    <div className="space-y-5">
      {/* Charts row */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* 14-day Activity AreaChart */}
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="h-4 w-4 text-[#00e054]" />
                Activité des 14 derniers jours
              </CardTitle>
              <CardDescription>
                Ajouts/mises à jour dans les listes et nouvelles inscriptions par jour.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onExportMessages}
              >
                <Download className="h-3.5 w-3.5" />
                CSV Messages
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={exportingUsers}
                onClick={onExportUsers}
              >
                <Download className="h-3.5 w-3.5" />
                CSV Utilisateurs
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart
                  data={analytics.activitySeries}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="aniboxEntriesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00e054" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#00e054" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="aniboxUsersFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#40bcf4" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#40bcf4" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2c3440" />
                  <XAxis
                    dataKey="date"
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#14181c",
                      borderColor: "#334155",
                      borderRadius: "10px",
                      fontSize: "12px",
                      color: "#f1f5f9",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="entries"
                    name="Entrées loguées"
                    stroke="#00e054"
                    strokeWidth={2}
                    fill="url(#aniboxEntriesFill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="users"
                    name="Inscriptions"
                    stroke="#40bcf4"
                    strokeWidth={2}
                    fill="url(#aniboxUsersFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Status Distribution BarChart */}
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Répartition par statut</CardTitle>
            <CardDescription>
              Animés {animePct}% ({analytics.mediaTypeBreakdown.anime}) · Mangas{" "}
              {mangaPct}% ({analytics.mediaTypeBreakdown.manga})
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={analytics.statusBreakdown}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#2c3440"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="status"
                    stroke="#cbd5e1"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    width={76}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(148, 163, 184, 0.08)" }}
                    contentStyle={{
                      backgroundColor: "#14181c",
                      borderColor: "#334155",
                      borderRadius: "10px",
                      fontSize: "12px",
                      color: "#f1f5f9",
                    }}
                  />
                  <Bar dataKey="count" name="Œuvres" radius={[0, 6, 6, 0]}>
                    {analytics.statusBreakdown.map((entry) => (
                      <Cell key={entry.status} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top Tracked Works */}
      {analytics.topTracked.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top œuvres suivies</CardTitle>
            <CardDescription>
              Les titres les plus présents dans les listes des membres.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-slate-800/80">
              {analytics.topTracked.map((item, idx) => (
                <div
                  key={item.anilistId}
                  className="flex items-center justify-between gap-4 py-2.5 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-5 font-mono text-xs font-bold text-slate-400">
                      #{idx + 1}
                    </span>
                    <Link
                      href={`/media/${item.anilistId}`}
                      className="truncate font-medium text-slate-100 transition hover:text-[#00e054]"
                    >
                      {item.title}
                    </Link>
                  </div>
                  <div className="flex shrink-0 items-center gap-4 text-xs">
                    {item.avgRating !== null && (
                      <span className="inline-flex items-center gap-1 font-mono text-amber-300">
                        <Star className="h-3.5 w-3.5 fill-current" />
                        {item.avgRating}
                      </span>
                    )}
                    <span className="font-mono text-slate-300">
                      {item.count} suivi{item.count > 1 ? "s" : ""}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
