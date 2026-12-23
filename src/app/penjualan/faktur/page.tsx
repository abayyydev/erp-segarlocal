'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import TablePagination from '@/components/TablePagination';
import type { AddPaymentTarget } from '@/components/penjualan/AddPaymentModal';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { formatRupiah } from '@/lib/format';
import {
  formatDateTimeId,
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
} from '@/lib/statusBadge';
import { showErrorAlert } from '@/lib/swal';

const FakturDetailModal = dynamic(
  () => import('@/components/penjualan/FakturDetailModal'),
  { ssr: false }
);
const AddPaymentModal = dynamic(
  () => import('@/components/penjualan/AddPaymentModal'),
  { ssr: false }
);

interface OrderRow {
  id: number;
  order_number: string;
  invoice_date: string | null;
  order_type: string | null;
  customer_name: string;
  customer_phone: string | null;
  grand_total: number;
  paid_amount: number;
  remaining_amount: number;
  order_status: string;
  payment_status: string;
  term_of_payment: string | null;
  created_at: string;
}

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export default function FakturPage() {
  const [items, setItems] = useState<OrderRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    total_pages: 1,
  });
  const [search, setSearch] = useState('');
  const [orderStatus, setOrderStatus] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState('');

  const [detailId, setDetailId] = useState<number | null>(null);
  const [payTarget, setPayTarget] = useState<AddPaymentTarget | null>(null);

  const queryKey = `${search}|${orderStatus}|${paymentStatus}|${page}|${reloadKey}`;
  const loading = loadedKey !== queryKey;

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', '10');
    if (search.trim()) params.set('q', search.trim());
    if (orderStatus) params.set('order_status', orderStatus);
    if (paymentStatus) params.set('payment_status', paymentStatus);

    apiRequest<OrderRow[]>(`/admin/orders?${params.toString()}`, {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (cancelled) return;
        setItems(res.data || []);
        if (res.meta) {
          setMeta(res.meta as unknown as PaginationMeta);
        }
        setLoadedKey(queryKey);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadedKey(queryKey);
        showErrorAlert(
          'Gagal Memuat Faktur',
          err instanceof Error ? err.message : 'Terjadi kesalahan.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [search, orderStatus, paymentStatus, page, reloadKey, queryKey]);

  function canAddPayment(ord: OrderRow) {
    return (
      ord.order_status !== 'cancelled' &&
      ord.payment_status !== 'paid' &&
      ord.payment_status !== 'refunded' &&
      ord.remaining_amount > 0
    );
  }

  return (
    <AdminShell title="Faktur" requiredPermission="orders.manage">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-xl font-bold text-[#18261B] md:text-2xl">
              Penjualan — Faktur
            </h1>
            <p className="text-xs text-[#5A6D5E] sm:text-sm">
              Kelola faktur penjualan (sistem TOP) dan tambahkan pembayaran saat pelunasan
            </p>
          </div>
          <Link
            href="/penjualan/faktur/baru"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#2E7D32] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#246628] active:scale-[0.98]"
          >
            <span>+ Buat Faktur</span>
          </Link>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#E3ECE4] bg-white p-3.5 shadow-xs sm:grid-cols-3">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari no. faktur atau nama mitra..."
            className="min-h-[42px] rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] placeholder:text-[#9AA99D] focus:border-[#2E7D32] focus:outline-none"
          />
          <select
            value={orderStatus}
            onChange={(e) => {
              setOrderStatus(e.target.value);
              setPage(1);
            }}
            className="min-h-[42px] rounded-xl border border-[#E3ECE4] bg-white px-3 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
          >
            <option value="">Semua Status Faktur</option>
            <option value="pending">Menunggu</option>
            <option value="confirmed">Terkonfirmasi</option>
            <option value="processing">Dikemas</option>
            <option value="shipped">Dikirim</option>
            <option value="completed">Selesai</option>
            <option value="cancelled">Dibatalkan</option>
          </select>
          <select
            value={paymentStatus}
            onChange={(e) => {
              setPaymentStatus(e.target.value);
              setPage(1);
            }}
            className="min-h-[42px] rounded-xl border border-[#E3ECE4] bg-white px-3 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
          >
            <option value="">Semua Status Bayar</option>
            <option value="unpaid">Belum Bayar</option>
            <option value="pending_verification">Menunggu Verifikasi</option>
            <option value="paid">Lunas</option>
            <option value="rejected">Ditolak</option>
            <option value="refunded">Refund</option>
          </select>
        </div>

        {/* Content */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-20 animate-pulse rounded-2xl border border-[#E3ECE4] bg-white"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-10 text-center">
            <p className="font-heading text-base font-bold text-[#18261B]">
              Belum ada faktur penjualan
            </p>
            <p className="mt-1 text-sm text-[#5A6D5E]">
              Klik tombol &quot;+ Buat Faktur&quot; untuk membuat faktur penjualan baru.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-hidden rounded-2xl border border-[#E3ECE4] bg-white shadow-xs md:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E3ECE4] bg-[#F7FAF7] text-xs font-bold uppercase text-[#5A6D5E]">
                    <tr>
                      <th className="px-4 py-3.5">No. Faktur &amp; Type</th>
                      <th className="px-4 py-3.5">Mitra</th>
                      <th className="px-4 py-3.5">Tagihan</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5">Pembayaran</th>
                      <th className="px-4 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2EE]">
                    {items.map((ord) => {
                      const oMeta = ORDER_STATUS_META[ord.order_status] || ORDER_STATUS_META.pending;
                      const pMeta = PAYMENT_STATUS_META[ord.payment_status] || PAYMENT_STATUS_META.unpaid;
                      const showPayBtn = canAddPayment(ord);
                      return (
                        <tr key={ord.id} className="hover:bg-[#F7FAF7]">
                          <td className="px-4 py-3.5">
                            <p className="font-mono text-xs font-bold text-[#2E7D32]">
                              {ord.order_number}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#5A6D5E]">
                              {ord.order_type && (
                                <span className="rounded bg-[#EDF7EE] px-1.5 py-0.5 font-semibold text-[#2E7D32]">
                                  {ord.order_type}
                                </span>
                              )}
                              <span>{ord.invoice_date || formatDateTimeId(ord.created_at)}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-semibold text-[#18261B]">{ord.customer_name}</p>
                            {ord.customer_phone && (
                              <p className="text-xs text-[#5A6D5E]">{ord.customer_phone}</p>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-bold text-[#18261B]">
                              {formatRupiah(ord.grand_total)}
                            </p>
                            {ord.remaining_amount > 0 && ord.order_status !== 'cancelled' && (
                              <p className="text-[11px] font-semibold text-[#DC2626]">
                                Sisa: {formatRupiah(ord.remaining_amount)}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${oMeta.className}`}
                            >
                              {oMeta.label}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${pMeta.className}`}
                            >
                              {ord.paid_amount > 0 && ord.remaining_amount > 0
                                ? 'Bayar Sebagian'
                                : pMeta.label}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex justify-end gap-1.5">
                              {showPayBtn && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPayTarget({
                                      id: ord.id,
                                      order_number: ord.order_number,
                                      customer_name: ord.customer_name,
                                      grand_total: ord.grand_total,
                                      paid_amount: ord.paid_amount,
                                      remaining_amount: ord.remaining_amount,
                                    })
                                  }
                                  className="rounded-xl bg-[#2E7D32] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#246628]"
                                >
                                  + Add Payment
                                </button>
                              )}
                              {!['completed', 'cancelled'].includes(ord.order_status) && (
                                <Link
                                  href={`/penjualan/faktur/${ord.id}/edit`}
                                  className="rounded-xl border border-[#E3ECE4] bg-white px-3 py-1.5 text-xs font-bold text-[#18261B] hover:bg-[#F7FAF7]"
                                >
                                  Edit
                                </Link>
                              )}
                              <button
                                type="button"
                                onClick={() => setDetailId(ord.id)}
                                className="rounded-xl border border-[#2E7D32]/30 bg-[#EDF7EE] px-3 py-1.5 text-xs font-bold text-[#2E7D32] hover:bg-[#DCEFD9]"
                              >
                                Detail
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Native Mobile Card List */}
            <div className="space-y-3 md:hidden">
              {items.map((ord) => {
                const oMeta = ORDER_STATUS_META[ord.order_status] || ORDER_STATUS_META.pending;
                const pMeta = PAYMENT_STATUS_META[ord.payment_status] || PAYMENT_STATUS_META.unpaid;
                const showPayBtn = canAddPayment(ord);
                return (
                  <div
                    key={ord.id}
                    className="rounded-2xl border border-[#E3ECE4] bg-white p-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="font-mono text-xs font-bold text-[#2E7D32]">
                            {ord.order_number}
                          </p>
                          {ord.order_type && (
                            <span className="rounded bg-[#EDF7EE] px-1.5 py-0.5 text-[10px] font-bold text-[#2E7D32]">
                              {ord.order_type}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-sm font-bold text-[#18261B]">
                          {ord.customer_name}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-heading text-sm font-bold text-[#2E7D32]">
                          {formatRupiah(ord.grand_total)}
                        </p>
                        {ord.remaining_amount > 0 && ord.order_status !== 'cancelled' && (
                          <p className="text-[11px] font-semibold text-[#DC2626]">
                            Sisa {formatRupiah(ord.remaining_amount)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${oMeta.className}`}
                      >
                        {oMeta.label}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${pMeta.className}`}
                      >
                        {ord.paid_amount > 0 && ord.remaining_amount > 0
                          ? 'Bayar Sebagian'
                          : pMeta.label}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#EDF2EE] pt-3">
                      <span className="text-[11px] text-[#5A6D5E]">
                        {ord.invoice_date || formatDateTimeId(ord.created_at)}
                      </span>
                      <div className="flex gap-1.5">
                        {showPayBtn && (
                          <button
                            type="button"
                            onClick={() =>
                              setPayTarget({
                                id: ord.id,
                                order_number: ord.order_number,
                                customer_name: ord.customer_name,
                                grand_total: ord.grand_total,
                                paid_amount: ord.paid_amount,
                                remaining_amount: ord.remaining_amount,
                              })
                            }
                            className="min-h-[38px] rounded-xl bg-[#2E7D32] px-3 text-xs font-bold text-white"
                          >
                            + Add Payment
                          </button>
                        )}
                        {!['completed', 'cancelled'].includes(ord.order_status) && (
                          <Link
                            href={`/penjualan/faktur/${ord.id}/edit`}
                            className="inline-flex min-h-[38px] items-center rounded-xl border border-[#E3ECE4] bg-white px-3 text-xs font-bold text-[#18261B]"
                          >
                            Edit
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => setDetailId(ord.id)}
                          className="min-h-[38px] rounded-xl border border-[#2E7D32]/30 bg-[#EDF7EE] px-3 text-xs font-bold text-[#2E7D32]"
                        >
                          Detail
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            <TablePagination
              page={meta.page}
              totalPages={meta.total_pages}
              total={meta.total}
              limit={meta.limit}
              onPageChange={setPage}
              itemLabel="faktur"
            />
          </>
        )}
      </div>

      {/* Lazy-Loaded Modals */}
      {detailId !== null && (
        <FakturDetailModal
          orderId={detailId}
          onClose={() => setDetailId(null)}
          onUpdated={() => setReloadKey((k) => k + 1)}
          onAddPayment={(target) => {
            setDetailId(null);
            setPayTarget(target);
          }}
        />
      )}
      {payTarget !== null && (
        <AddPaymentModal
          target={payTarget}
          onClose={() => setPayTarget(null)}
          onSaved={() => setReloadKey((k) => k + 1)}
        />
      )}
    </AdminShell>
  );
}
