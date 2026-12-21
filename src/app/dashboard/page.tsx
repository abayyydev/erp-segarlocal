'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState } from 'react';
import AdminShell, { ShellBadges } from '@/components/AdminShell';
import type { SalesPoint } from '@/components/dashboard/SalesOverviewChart';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { formatRupiah } from '@/lib/format';
import { showErrorAlert, showSuccessToast } from '@/lib/swal';

const SalesOverviewChart = dynamic(
  () => import('@/components/dashboard/SalesOverviewChart'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 w-full animate-pulse flex-col justify-between rounded-2xl bg-[#F7FAF7] p-4 sm:h-72">
        <div className="h-3 w-40 rounded bg-[#E3ECE4]" />
        <div className="grid h-44 grid-cols-7 items-end gap-3">
          {[45, 70, 35, 85, 60, 50, 75].map((h, i) => (
            <div
              key={i}
              style={{ height: `${h}%` }}
              className="rounded-t-lg bg-[#DCEBD9]"
            />
          ))}
        </div>
      </div>
    ),
  }
);

interface DashboardData {
  total_transactions: number;
  total_items_sold: number;
  total_sales: number;
  badges: ShellBadges;
  period: 'daily' | 'weekly' | 'monthly';
  period_label: string;
  sales_overview: SalesPoint[];
  top_products: Array<{
    product_id: number | null;
    product_name: string;
    total_qty: number;
    total_sales: number;
  }>;
  top_customers: Array<{
    customer_id: number;
    customer_name: string;
    total_orders: number;
    total_spent: number;
  }>;
  top_categories: Array<{
    category_id: number;
    category_name: string;
    total_qty: number;
    total_sales: number;
  }>;
}

export default function DashboardPage() {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');
  const [data, setData] = useState<DashboardData | null>(null);
  const [loadedPeriod, setLoadedPeriod] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loading = loadedPeriod !== period;

  const fetchDashboardData = useCallback(
    async (selectedPeriod: 'daily' | 'weekly' | 'monthly', notify = false) => {
      try {
        if (notify) setRefreshing(true);

        const res = await apiRequest<DashboardData>(
          `/admin/dashboard?period=${selectedPeriod}`,
          { headers: getAuthHeaders() }
        );
        setData(res.data || null);
        setLoadedPeriod(selectedPeriod);
        if (notify) {
          await showSuccessToast('Data dashboard diperbarui');
        }
      } catch (err) {
        setLoadedPeriod(selectedPeriod);
        await showErrorAlert(
          'Gagal Memuat Dashboard',
          err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat data.'
        );
      } finally {
        if (notify) setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    apiRequest<DashboardData>(`/admin/dashboard?period=${period}`, {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (!cancelled) {
          setData(res.data || null);
          setLoadedPeriod(period);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadedPeriod(period);
          showErrorAlert(
            'Gagal Memuat Dashboard',
            err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat data.'
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [period]);

  return (
    <AdminShell
      title="Dashboard"
      requiredPermission="dashboard.view"
      badges={data?.badges}
    >
      <div className="space-y-5">
        {/* Page Header Row (Desktop + Mobile Refresh) */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-xl font-bold text-[#18261B] md:text-2xl">
              Dashboard
            </h1>
            <p className="text-xs text-[#5A6D5E] sm:text-sm">
              Ringkasan operasional dan performa penjualan SegarLokal.id
            </p>
          </div>

          <button
            type="button"
            disabled={refreshing || loading}
            onClick={() => fetchDashboardData(period, true)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#E3ECE4] bg-white px-3.5 py-2 text-xs font-semibold text-[#2E7D32] shadow-xs transition-colors hover:bg-[#EDF7EE] active:scale-[0.98] disabled:opacity-60 sm:text-sm"
          >
            <svg
              className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
              <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
              <path d="M16 16h5v5" />
            </svg>
            <span className="hidden sm:inline">Muat Ulang</span>
          </button>
        </div>

        {/* Row 1: 3 KPI Summary Cards */}
        <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-3 md:gap-5">
          {/* Card 1: Total Transaksi */}
          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-5 text-center shadow-xs transition-shadow hover:shadow-sm">
            <p className="text-xs font-semibold text-[#5A6D5E] sm:text-sm">
              Total Transaksi
            </p>
            {loading ? (
              <div className="mx-auto mt-3 h-8 w-20 animate-pulse rounded-lg bg-[#EDF7EE]" />
            ) : (
              <p className="mt-2 font-heading text-2xl font-bold text-[#2E7D32] sm:text-3xl">
                {(data?.total_transactions ?? 0).toLocaleString('id-ID')}
              </p>
            )}
          </div>

          {/* Card 2: Total Paket Terjual */}
          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-5 text-center shadow-xs transition-shadow hover:shadow-sm">
            <p className="text-xs font-semibold text-[#5A6D5E] sm:text-sm">
              Total Paket Terjual
            </p>
            {loading ? (
              <div className="mx-auto mt-3 h-8 w-20 animate-pulse rounded-lg bg-[#EDF7EE]" />
            ) : (
              <p className="mt-2 font-heading text-2xl font-bold text-[#2E7D32] sm:text-3xl">
                {(data?.total_items_sold ?? 0).toLocaleString('id-ID')}
              </p>
            )}
          </div>

          {/* Card 3: Total Penjualan */}
          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-5 text-center shadow-xs transition-shadow hover:shadow-sm">
            <p className="text-xs font-semibold text-[#5A6D5E] sm:text-sm">
              Total Penjualan
            </p>
            {loading ? (
              <div className="mx-auto mt-3 h-8 w-32 animate-pulse rounded-lg bg-[#EDF7EE]" />
            ) : (
              <p className="mt-2 font-heading text-2xl font-bold text-[#2E7D32] sm:text-3xl">
                {formatRupiah(data?.total_sales ?? 0)}
              </p>
            )}
          </div>
        </section>

        {/* Row 2: Sales Overview Chart Card (Lazy Loaded) */}
        <section className="rounded-2xl border border-[#E3ECE4] bg-white p-4 shadow-xs sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-heading text-base font-bold text-[#18261B] sm:text-lg">
              Sales Overview
            </h2>

            <div className="flex items-center gap-2">
              <select
                aria-label="Tipe Grafik"
                value={chartType}
                onChange={(e) => setChartType(e.target.value as 'bar' | 'line')}
                className="min-h-[40px] flex-1 rounded-xl border border-[#E3ECE4] bg-white px-3 py-1.5 text-xs font-semibold text-[#18261B] focus:border-[#2E7D32] focus:outline-none sm:flex-none sm:text-sm"
              >
                <option value="bar">Bar</option>
                <option value="line">Line</option>
              </select>

              <select
                aria-label="Periode Grafik"
                value={period}
                onChange={(e) =>
                  setPeriod(e.target.value as 'daily' | 'weekly' | 'monthly')
                }
                className="min-h-[40px] flex-1 rounded-xl border border-[#E3ECE4] bg-white px-3 py-1.5 text-xs font-semibold text-[#18261B] focus:border-[#2E7D32] focus:outline-none sm:flex-none sm:text-sm"
              >
                <option value="daily">Harian</option>
                <option value="weekly">Mingguan</option>
                <option value="monthly">Bulanan</option>
              </select>
            </div>
          </div>

          <div className="mt-4">
            {loading ? (
              <div className="h-64 w-full animate-pulse rounded-2xl bg-[#F7FAF7] sm:h-72" />
            ) : (
              <SalesOverviewChart
                data={data?.sales_overview || []}
                chartType={chartType}
                periodLabel={data?.period_label || '-'}
              />
            )}
          </div>
        </section>

        {/* Row 3: 3 Bottom Ranking Columns (matching screenshot) */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Top Paket Terlaris */}
          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-5 shadow-xs">
            <h3 className="font-heading text-base font-bold text-[#18261B]">
              Top Paket Terlaris
            </h3>
            {loading ? (
              <div className="mt-4 space-y-2.5">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-10 animate-pulse rounded-xl bg-[#F7FAF7]" />
                ))}
              </div>
            ) : !data || data.top_products.length === 0 ? (
              <p className="mt-3 text-sm text-[#5A6D5E]">Tidak ada data produk.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[#EDF2EE]">
                {data.top_products.map((item, idx) => (
                  <li
                    key={`${item.product_id ?? item.product_name}-${idx}`}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EDF7EE] text-xs font-bold text-[#2E7D32]">
                        {idx + 1}
                      </span>
                      <span className="truncate text-sm font-semibold text-[#18261B]">
                        {item.product_name}
                      </span>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs font-bold text-[#2E7D32]">
                        {item.total_qty} terjual
                      </p>
                      <p className="text-[11px] text-[#5A6D5E]">
                        {formatRupiah(item.total_sales)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Top Customer */}
          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-5 shadow-xs">
            <h3 className="font-heading text-base font-bold text-[#18261B]">
              Top Customer
            </h3>
            {loading ? (
              <div className="mt-4 space-y-2.5">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-10 animate-pulse rounded-xl bg-[#F7FAF7]" />
                ))}
              </div>
            ) : !data || data.top_customers.length === 0 ? (
              <p className="mt-3 text-sm text-[#5A6D5E]">Tidak ada data customer.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[#EDF2EE]">
                {data.top_customers.map((cust, idx) => (
                  <li
                    key={cust.customer_id}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EDF7EE] text-xs font-bold text-[#2E7D32]">
                        {idx + 1}
                      </span>
                      <span className="truncate text-sm font-semibold text-[#18261B]">
                        {cust.customer_name}
                      </span>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs font-bold text-[#2E7D32]">
                        {formatRupiah(cust.total_spent)}
                      </p>
                      <p className="text-[11px] text-[#5A6D5E]">
                        {cust.total_orders} transaksi
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Top Kategori */}
          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-5 shadow-xs">
            <h3 className="font-heading text-base font-bold text-[#18261B]">
              Top Kategori
            </h3>
            {loading ? (
              <div className="mt-4 space-y-2.5">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-10 animate-pulse rounded-xl bg-[#F7FAF7]" />
                ))}
              </div>
            ) : !data || data.top_categories.length === 0 ? (
              <p className="mt-3 text-sm text-[#5A6D5E]">Tidak ada data kategori.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[#EDF2EE]">
                {data.top_categories.map((cat, idx) => (
                  <li
                    key={cat.category_id}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EDF7EE] text-xs font-bold text-[#2E7D32]">
                        {idx + 1}
                      </span>
                      <span className="truncate text-sm font-semibold text-[#18261B]">
                        {cat.category_name}
                      </span>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs font-bold text-[#2E7D32]">
                        {formatRupiah(cat.total_sales)}
                      </p>
                      <p className="text-[11px] text-[#5A6D5E]">
                        {cat.total_qty} terjual
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
