'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import TablePagination from '@/components/TablePagination';
import type { SalesPoint } from '@/components/dashboard/SalesOverviewChart';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { formatRupiah } from '@/lib/format';
import { formatDateTimeId } from '@/lib/statusBadge';
import { showErrorAlert, showSuccessToast } from '@/lib/swal';

const SalesOverviewChart = dynamic(
  () => import('@/components/dashboard/SalesOverviewChart'),
  {
    ssr: false,
    loading: () => (
      <div className="h-64 w-full animate-pulse rounded-2xl bg-[#F7FAF7]" />
    ),
  }
);

interface SalesReportData {
  timezone: string;
  start_date: string;
  end_date: string;
  summary: {
    total_transactions: number;
    total_items_sold: number;
    total_revenue: number;
    total_discount: number;
    total_shipping: number;
    unpaid_count: number;
    unpaid_receivables: number;
  };
  daily_series: SalesPoint[];
  top_products: Array<{
    product_name: string;
    total_quantity: number;
    total_sales: number;
  }>;
  top_customers: Array<{
    customer_id: number;
    customer_name: string;
    total_orders: number;
    total_spent: number;
  }>;
  transactions: Array<{
    id: number;
    order_number: string;
    order_type: string | null;
    customer_name: string;
    grand_total: number;
    created_at: string;
  }>;
}

export default function LaporanPage() {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'custom'>('monthly');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');
  const [report, setReport] = useState<SalesReportData | null>(null);
  const [loadedKey, setLoadedKey] = useState('');
  const [txPage, setTxPage] = useState(1);
  const txPageSize = 10;

  const queryKey =
    period === 'custom' ? `custom|${startDate}|${endDate}` : `${period}||`;
  const loading = loadedKey !== queryKey && (period !== 'custom' || Boolean(startDate && endDate));

  useEffect(() => {
    if (period === 'custom' && (!startDate || !endDate)) return;
    let cancelled = false;
    const params = new URLSearchParams();
    if (period === 'custom') {
      params.set('start_date', startDate);
      params.set('end_date', endDate);
    } else {
      params.set('period', period);
    }

    apiRequest<SalesReportData>(`/admin/reports/sales?${params.toString()}`, {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (cancelled) return;
        setReport(res.data || null);
        setLoadedKey(queryKey);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadedKey(queryKey);
        showErrorAlert(
          'Gagal Memuat Laporan',
          err instanceof Error ? err.message : 'Terjadi kesalahan.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [period, startDate, endDate, queryKey]);

  function handleExportCsv() {
    if (!report || report.transactions.length === 0) {
      showErrorAlert('Tidak Ada Data', 'Belum ada transaksi lunas pada periode ini untuk diekspor.');
      return;
    }
    const headers = ['No Faktur', 'Type Order', 'Mitra', 'Total (Rp)', 'Tanggal'];
    const rows = report.transactions.map((t) => [
      t.order_number,
      t.order_type || '-',
      `"${t.customer_name.replace(/"/g, '""')}"`,
      t.grand_total,
      formatDateTimeId(t.created_at),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-penjualan-${report.start_date}-sd-${report.end_date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showSuccessToast('Laporan CSV berhasil diunduh');
  }

  const allTx = report?.transactions || [];
  const txTotalPages = Math.max(1, Math.ceil(allTx.length / txPageSize));
  const safeTxPage = Math.min(txPage, txTotalPages);
  const paginatedTx = allTx.slice(
    (safeTxPage - 1) * txPageSize,
    safeTxPage * txPageSize
  );

  return (
    <AdminShell title="Laporan" requiredPermission="reports.view">
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-xl font-bold text-[#18261B] md:text-2xl">
              Laporan Penjualan
            </h1>
            <p className="text-xs text-[#5A6D5E] sm:text-sm">
              Hanya menghitung transaksi lunas (paid) non-batal • Zona waktu{' '}
              <strong>{report?.timezone || 'Asia/Jakarta'}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#2E7D32] px-4 py-2 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#246628]"
          >
            Ekspor CSV
          </button>
        </div>

        {/* Period Filter Bar */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E3ECE4] bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'daily', label: 'Hari Ini' },
                { id: 'weekly', label: '7 Hari' },
                { id: 'monthly', label: 'Bulan Ini' },
                { id: 'custom', label: 'Rentang Tanggal' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPeriod(tab.id)}
                className={`min-h-[40px] rounded-xl px-3.5 text-xs font-bold transition-colors ${
                  period === tab.id
                    ? 'bg-[#2E7D32] text-white'
                    : 'border border-[#E3ECE4] bg-white text-[#5A6D5E] hover:bg-[#EDF7EE] hover:text-[#2E7D32]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {period === 'custom' && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="min-h-[40px] rounded-xl border border-[#E3ECE4] px-3 text-xs text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
              />
              <span className="text-xs text-[#5A6D5E]">s/d</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="min-h-[40px] rounded-xl border border-[#E3ECE4] px-3 text-xs text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* KPI Cards */}
        <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold text-[#5A6D5E]">Pendapatan Lunas</p>
            {loading ? (
              <div className="mt-2 h-7 w-28 animate-pulse rounded bg-[#EDF7EE]" />
            ) : (
              <p className="mt-1.5 font-heading text-xl font-bold text-[#2E7D32] sm:text-2xl">
                {formatRupiah(report?.summary.total_revenue ?? 0)}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold text-[#5A6D5E]">Transaksi Lunas</p>
            {loading ? (
              <div className="mt-2 h-7 w-16 animate-pulse rounded bg-[#EDF7EE]" />
            ) : (
              <p className="mt-1.5 font-heading text-xl font-bold text-[#18261B] sm:text-2xl">
                {report?.summary.total_transactions ?? 0}
              </p>
            )}
            <p className="mt-0.5 text-[11px] text-[#5A6D5E]">
              {report?.summary.total_items_sold ?? 0} item terjual
            </p>
          </div>

          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold text-[#5A6D5E]">Piutang TOP</p>
            {loading ? (
              <div className="mt-2 h-7 w-24 animate-pulse rounded bg-[#EDF7EE]" />
            ) : (
              <p className="mt-1.5 font-heading text-xl font-bold text-[#DC2626] sm:text-2xl">
                {formatRupiah(report?.summary.unpaid_receivables ?? 0)}
              </p>
            )}
            <p className="mt-0.5 text-[11px] text-[#5A6D5E]">
              {report?.summary.unpaid_count ?? 0} faktur belum lunas
            </p>
          </div>

          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold text-[#5A6D5E]">Total Ongkir &amp; Diskon</p>
            {loading ? (
              <div className="mt-2 h-7 w-24 animate-pulse rounded bg-[#EDF7EE]" />
            ) : (
              <>
                <p className="mt-1.5 font-heading text-lg font-bold text-[#18261B]">
                  {formatRupiah(report?.summary.total_shipping ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#5A6D5E]">
                  Diskon: {formatRupiah(report?.summary.total_discount ?? 0)}
                </p>
              </>
            )}
          </div>
        </section>

        {/* Chart */}
        <section className="rounded-2xl border border-[#E3ECE4] bg-white p-4 shadow-xs sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-base font-bold text-[#18261B]">
              Tren Pendapatan
            </h2>
            <select
              value={chartType}
              onChange={(e) => setChartType(e.target.value as 'bar' | 'line')}
              className="min-h-[38px] rounded-xl border border-[#E3ECE4] bg-white px-3 text-xs font-semibold text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
            >
              <option value="bar">Bar</option>
              <option value="line">Line</option>
            </select>
          </div>

          <div className="mt-4">
            {loading ? (
              <div className="h-60 animate-pulse rounded-2xl bg-[#F7FAF7]" />
            ) : !report || report.daily_series.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#5A6D5E]">
                Belum ada transaksi lunas pada periode {report?.start_date || '-'} s/d{' '}
                {report?.end_date || '-'}.
              </p>
            ) : (
              <SalesOverviewChart
                data={report.daily_series}
                chartType={chartType}
                periodLabel={`${report.start_date} s/d ${report.end_date}`}
              />
            )}
          </div>
        </section>

        {/* Top Products & Top Mitra */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-5 shadow-xs">
            <h3 className="font-heading text-base font-bold text-[#18261B]">
              Produk Terlaris
            </h3>
            {!report || report.top_products.length === 0 ? (
              <p className="mt-3 text-sm text-[#5A6D5E]">Tidak ada data produk.</p>
            ) : (
              <ul className="mt-3 divide-y divide-[#EDF2EE]">
                {report.top_products.slice(0, 8).map((p, i) => (
                  <li
                    key={`${p.product_name}-${i}`}
                    className="flex items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <span className="truncate font-semibold text-[#18261B]">
                      {i + 1}. {p.product_name}
                    </span>
                    <span className="shrink-0 text-right">
                      <strong className="text-[#2E7D32]">{p.total_quantity}x</strong>{' '}
                      <span className="text-xs text-[#5A6D5E]">
                        ({formatRupiah(p.total_sales)})
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-5 shadow-xs">
            <h3 className="font-heading text-base font-bold text-[#18261B]">
              Mitra B2B Teratas
            </h3>
            {!report || report.top_customers.length === 0 ? (
              <p className="mt-3 text-sm text-[#5A6D5E]">Tidak ada data mitra.</p>
            ) : (
              <ul className="mt-3 divide-y divide-[#EDF2EE]">
                {report.top_customers.map((c, i) => (
                  <li
                    key={c.customer_id}
                    className="flex items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <span className="truncate font-semibold text-[#18261B]">
                      {i + 1}. {c.customer_name}
                    </span>
                    <span className="shrink-0 text-right">
                      <strong className="text-[#2E7D32]">
                        {formatRupiah(c.total_spent)}
                      </strong>{' '}
                      <span className="text-xs text-[#5A6D5E]">
                        ({c.total_orders} faktur)
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Paid Transactions Table / Mobile Cards */}
        <section className="rounded-2xl border border-[#E3ECE4] bg-white p-5 shadow-xs">
          <h3 className="font-heading text-base font-bold text-[#18261B]">
            Rincian Transaksi Lunas ({report?.transactions.length ?? 0})
          </h3>
          {!report || report.transactions.length === 0 ? (
            <p className="mt-3 text-sm text-[#5A6D5E]">
              Belum ada transaksi lunas pada periode ini.
            </p>
          ) : (
            <>
              <div className="mt-3 hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E3ECE4] text-xs font-bold uppercase text-[#5A6D5E]">
                    <tr>
                      <th className="py-2.5 pr-4">No. Faktur</th>
                      <th className="py-2.5 pr-4">Type</th>
                      <th className="py-2.5 pr-4">Mitra</th>
                      <th className="py-2.5 pr-4">Tanggal</th>
                      <th className="py-2.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2EE]">
                    {paginatedTx.map((t) => (
                      <tr key={t.id} className="hover:bg-[#F7FAF7]">
                        <td className="py-2.5 pr-4 font-mono text-xs font-bold text-[#2E7D32]">
                          {t.order_number}
                        </td>
                        <td className="py-2.5 pr-4 text-xs text-[#5A6D5E]">
                          {t.order_type || '-'}
                        </td>
                        <td className="py-2.5 pr-4 font-semibold text-[#18261B]">
                          {t.customer_name}
                        </td>
                        <td className="py-2.5 pr-4 text-xs text-[#5A6D5E]">
                          {formatDateTimeId(t.created_at)}
                        </td>
                        <td className="py-2.5 text-right font-mono font-bold text-[#2E7D32]">
                          {formatRupiah(t.grand_total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-3 space-y-2.5 md:hidden">
                {paginatedTx.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-[#E3ECE4] bg-[#F7FAF7] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#2E7D32]">
                        {t.order_number}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#18261B]">
                        {formatRupiah(t.grand_total)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-[#18261B]">
                      {t.customer_name}
                    </p>
                    <p className="text-[11px] text-[#5A6D5E]">
                      {t.order_type || '-'} • {formatDateTimeId(t.created_at)}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-4">
                <TablePagination
                  page={safeTxPage}
                  totalPages={txTotalPages}
                  total={allTx.length}
                  limit={txPageSize}
                  onPageChange={setTxPage}
                  itemLabel="transaksi"
                />
              </div>
            </>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
