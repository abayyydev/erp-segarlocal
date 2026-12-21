'use client';

import { FormEvent, useEffect, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { formatRupiah } from '@/lib/format';

interface SalesReport {
  timezone: string;
  start_date: string;
  end_date: string;
  summary: {
    total_transactions: number;
    total_revenue: number;
    total_discount: number;
    total_shipping: number;
  };
  top_products: Array<{
    product_name: string;
    total_quantity: number;
    total_sales: number;
  }>;
}

export default function AdminReportsPage() {
  const [report, setReport] = useState<SalesReport | null>(null);
  const [period, setPeriod] = useState('monthly');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function fetchReport(p: string, s: string, e: string) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ period: p });
      if (s && e) {
        params.set('start_date', s);
        params.set('end_date', e);
      }
      const res = await apiRequest<SalesReport>(
        `/admin/reports/sales?${params.toString()}`,
        { headers: getAuthHeaders() }
      );
      setReport(res.data || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat laporan');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    apiRequest<SalesReport>('/admin/reports/sales?period=monthly', {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (!cancelled) setReport(res.data || null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Gagal memuat laporan');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function handleFilter(e: FormEvent) {
    e.preventDefault();
    fetchReport(period, startDate, endDate);
  }

  return (
    <AdminShell title="Laporan Penjualan" requiredPermission="reports.view">
      <section className="rounded-2xl border border-[#263329] bg-[#161E18] p-5">
        <form
          onSubmit={handleFilter}
          className="flex flex-wrap items-end gap-3"
        >
          <div>
            <label className="block text-xs font-medium text-[#94A398]">
              Periode Preset
            </label>
            <select
              value={period}
              onChange={(e) => {
                setPeriod(e.target.value);
                setStartDate('');
                setEndDate('');
              }}
              className="mt-1 rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
            >
              <option value="daily">Hari Ini</option>
              <option value="monthly">Bulan Ini</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#94A398]">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1 rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#94A398]">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1 rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#22C55E] px-5 py-2 text-sm font-semibold text-[#08120B]"
          >
            Terapkan Filter
          </button>
        </form>
      </section>

      {error && (
        <div className="mt-4 rounded-xl border-l-4 border-[#FF453A] bg-[#3A1C1C] px-4 py-3 text-sm text-[#FF453A]">
          {error}
        </div>
      )}

      {loading ? (
        <p className="mt-6 text-sm text-[#94A398]">Menghitung laporan...</p>
      ) : (
        report && (
          <div className="mt-6 space-y-6">
            <p className="text-xs text-[#94A398]">
              Periode: <strong className="text-white">{report.start_date}</strong>{' '}
              s.d. <strong className="text-white">{report.end_date}</strong> (
              {report.timezone}) • Hanya menghitung transaksi{' '}
              <code className="text-[#32D74B]">paid</code> dan non-
              <code className="text-[#FF453A]">cancelled</code>
            </p>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#263329] bg-[#161E18] p-5">
                <p className="text-xs uppercase text-[#94A398]">
                  Total Transaksi
                </p>
                <p className="mt-2 font-mono text-2xl font-bold text-white">
                  {report.summary.total_transactions}
                </p>
              </div>
              <div className="rounded-2xl border border-[#263329] bg-[#161E18] p-5">
                <p className="text-xs uppercase text-[#94A398]">
                  Total Pendapatan
                </p>
                <p className="mt-2 font-mono text-2xl font-bold text-[#22C55E]">
                  {formatRupiah(report.summary.total_revenue)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#263329] bg-[#161E18] p-5">
                <p className="text-xs uppercase text-[#94A398]">Total Diskon</p>
                <p className="mt-2 font-mono text-2xl font-bold text-white">
                  {formatRupiah(report.summary.total_discount)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#263329] bg-[#161E18] p-5">
                <p className="text-xs uppercase text-[#94A398]">Total Ongkir</p>
                <p className="mt-2 font-mono text-2xl font-bold text-white">
                  {formatRupiah(report.summary.total_shipping)}
                </p>
              </div>
            </div>

            <section className="rounded-2xl border border-[#263329] bg-[#161E18] p-5">
              <h2 className="text-sm font-semibold text-white">
                Ringkasan Produk Terjual
              </h2>
              {report.top_products.length === 0 ? (
                <p className="mt-3 text-sm text-[#94A398]">
                  Belum ada produk terjual pada periode ini.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#263329] text-xs text-[#94A398]">
                      <tr>
                        <th className="py-2.5 pr-4">Produk</th>
                        <th className="py-2.5 pr-4">Jumlah Terjual</th>
                        <th className="py-2.5">Total Penjualan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.top_products.map((p, i) => (
                        <tr
                          key={i}
                          className="border-b border-[#263329] hover:bg-[#202B22]"
                        >
                          <td className="py-2.5 pr-4 font-medium text-white">
                            {p.product_name}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-white">
                            {p.total_quantity}
                          </td>
                          <td className="py-2.5 font-mono font-semibold text-[#22C55E]">
                            {formatRupiah(p.total_sales)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )
      )}
    </AdminShell>
  );
}
