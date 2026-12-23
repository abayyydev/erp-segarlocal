'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import AdminShell from '@/components/AdminShell';
import GreenSheetModal from '@/components/GreenSheetModal';
import TablePagination from '@/components/TablePagination';
import type { AddPaymentTarget } from '@/components/penjualan/AddPaymentModal';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { formatRupiah } from '@/lib/format';
import { formatDateTimeId, PAYMENT_STATUS_META } from '@/lib/statusBadge';
import { confirmAction, showErrorAlert, showSuccessToast } from '@/lib/swal';

const AddPaymentModal = dynamic(
  () => import('@/components/penjualan/AddPaymentModal'),
  { ssr: false }
);

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

interface PaymentRow {
  id: number;
  order_id: number;
  order_number: string;
  customer_name: string;
  method: string;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_account_holder: string | null;
  amount: number;
  status: string;
  proof_file_url: string | null;
  rejection_note: string | null;
  payment_notes: string | null;
  submitted_at: string | null;
  created_at: string;
}

interface UnpaidOrderOption {
  id: number;
  order_number: string;
  customer_name: string;
  grand_total: number;
  paid_amount: number;
  remaining_amount: number;
  payment_status: string;
  order_status: string;
}

export default function PenerimaanPage() {
  const [items, setItems] = useState<PaymentRow[]>([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, total_pages: 1 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState('');

  // Pick unpaid invoice first, then open AddPaymentModal (enforces DB bank + proof TF!)
  const [pickOrderOpen, setPickOrderOpen] = useState(false);
  const [unpaidOrders, setUnpaidOrders] = useState<UnpaidOrderOption[]>([]);
  const [payTarget, setPayTarget] = useState<AddPaymentTarget | null>(null);

  // Proof image preview modal
  const [proofPreview, setProofPreview] = useState<{
    orderNumber: string;
    objectUrl: string;
    isPdf: boolean;
  } | null>(null);

  const queryKey = `${search}|${statusFilter}|${page}|${reloadKey}`;
  const loading = loadedKey !== queryKey;

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', '10');
    if (search.trim()) params.set('q', search.trim());
    if (statusFilter) params.set('status', statusFilter);

    apiRequest<PaymentRow[]>(`/admin/payments?${params.toString()}`, {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (cancelled) return;
        setItems(res.data || []);
        if (res.meta) {
          setMeta(
            res.meta as unknown as {
              page: number;
              limit: number;
              total: number;
              total_pages: number;
            }
          );
        }
        setLoadedKey(queryKey);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadedKey(queryKey);
        showErrorAlert(
          'Gagal Memuat Penerimaan',
          err instanceof Error ? err.message : 'Terjadi kesalahan.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [search, statusFilter, page, reloadKey, queryKey]);

  async function openPickOrderModal() {
    setPickOrderOpen(true);
    try {
      const res = await apiRequest<UnpaidOrderOption[]>(
        '/admin/orders?limit=100',
        { headers: getAuthHeaders() }
      );
      const list = (res.data || []).filter(
        (o) =>
          o.order_status !== 'cancelled' &&
          o.payment_status !== 'paid' &&
          o.payment_status !== 'refunded' &&
          o.remaining_amount > 0
      );
      setUnpaidOrders(list);
    } catch (err) {
      await showErrorAlert(
        'Gagal Memuat Faktur',
        err instanceof Error ? err.message : 'Tidak dapat memuat daftar faktur.'
      );
    }
  }

  async function handleApprove(payment: PaymentRow) {
    const ok = await confirmAction({
      title: 'Setujui Pembayaran?',
      text: `Konfirmasi penerimaan ${formatRupiah(payment.amount)} untuk faktur ${payment.order_number}.`,
      confirmText: 'Ya, Setujui',
    });
    if (!ok) return;

    try {
      await apiRequest(`/admin/payments/${payment.id}/verify`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ decision: 'approve' }),
      });
      await showSuccessToast('Pembayaran disetujui (Lunas)');
      setReloadKey((k) => k + 1);
    } catch (err) {
      await showErrorAlert(
        'Gagal Menyetujui',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleReject(payment: PaymentRow) {
    const result = await Swal.fire({
      background: '#FFFFFF',
      color: '#18261B',
      title: 'Tolak Bukti Pembayaran',
      text: `Faktur ${payment.order_number} (${formatRupiah(payment.amount)})`,
      input: 'textarea',
      inputPlaceholder: 'Tuliskan alasan penolakan (min. 3 karakter)...',
      showCancelButton: true,
      confirmButtonColor: '#DC2626',
      cancelButtonColor: '#F3F6F4',
      confirmButtonText: 'Tolak Pembayaran',
      cancelButtonText: 'Batal',
      reverseButtons: true,
      customClass: {
        popup: 'segar-swal-popup',
        confirmButton: 'segar-swal-confirm',
        cancelButton: 'segar-swal-cancel',
      },
      inputValidator: (val) => {
        if (!val || val.trim().length < 3) {
          return 'Alasan penolakan wajib diisi minimal 3 karakter.';
        }
        return null;
      },
    });
    if (!result.isConfirmed) return;

    try {
      await apiRequest(`/admin/payments/${payment.id}/verify`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          decision: 'reject',
          rejection_note: String(result.value).trim(),
        }),
      });
      await showSuccessToast('Pembayaran ditolak');
      setReloadKey((k) => k + 1);
    } catch (err) {
      await showErrorAlert(
        'Gagal Menolak',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleOpenProof(payment: PaymentRow) {
    try {
      const res = await fetch(`${API_BASE_URL}/payments/${payment.id}/proof`, {
        headers: getAuthHeaders(),
      });
      if (!res.ok) {
        throw new Error('Bukti pembayaran tidak tersedia');
      }
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      setProofPreview({
        orderNumber: payment.order_number,
        objectUrl,
        isPdf: blob.type === 'application/pdf',
      });
    } catch (err) {
      await showErrorAlert(
        'Gagal Membuka Bukti',
        err instanceof Error ? err.message : 'Tidak dapat memuat file bukti.'
      );
    }
  }

  function closeProofPreview() {
    if (proofPreview) {
      URL.revokeObjectURL(proofPreview.objectUrl);
      setProofPreview(null);
    }
  }

  return (
    <AdminShell title="Penerimaan" requiredPermission="payments.verify">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-xl font-bold text-[#18261B] md:text-2xl">
              Penjualan — Penerimaan
            </h1>
            <p className="text-xs text-[#5A6D5E] sm:text-sm">
              Verifikasi bukti transfer &amp; catat pembayaran TOP dengan rekening bank terdaftar
            </p>
          </div>
          <button
            type="button"
            onClick={openPickOrderModal}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#2E7D32] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#246628] active:scale-[0.98]"
          >
            + Add Payment
          </button>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#E3ECE4] bg-white p-3.5 shadow-xs sm:grid-cols-2">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari no. faktur atau mitra..."
            className="min-h-[42px] rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] placeholder:text-[#9AA99D] focus:border-[#2E7D32] focus:outline-none"
          />
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="min-h-[42px] rounded-xl border border-[#E3ECE4] bg-white px-3 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
          >
            <option value="">Semua Status Pembayaran</option>
            <option value="pending_verification">Menunggu Verifikasi</option>
            <option value="paid">Lunas</option>
            <option value="rejected">Ditolak</option>
            <option value="refunded">Refund</option>
          </select>
        </div>

        {/* Content */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-20 animate-pulse rounded-2xl border border-[#E3ECE4] bg-white"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-10 text-center">
            <p className="font-heading text-base font-bold text-[#18261B]">
              Belum ada data penerimaan
            </p>
            <p className="mt-1 text-sm text-[#5A6D5E]">
              Klik &quot;+ Add Payment&quot; untuk mencatat pembayaran faktur beserta bukti transfer.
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
                      <th className="px-4 py-3.5">No. Faktur</th>
                      <th className="px-4 py-3.5">Mitra</th>
                      <th className="px-4 py-3.5">Bank Tujuan</th>
                      <th className="px-4 py-3.5">Nominal</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5">Waktu</th>
                      <th className="px-4 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2EE]">
                    {items.map((p) => {
                      const pMeta = PAYMENT_STATUS_META[p.status] || PAYMENT_STATUS_META.unpaid;
                      return (
                        <tr key={p.id} className="hover:bg-[#F7FAF7]">
                          <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#2E7D32]">
                            {p.order_number}
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-[#18261B]">
                            {p.customer_name}
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            {p.bank_name ? (
                              <>
                                <p className="font-bold text-[#18261B]">{p.bank_name}</p>
                                <p className="font-mono text-[#5A6D5E]">
                                  {p.bank_account_number}
                                </p>
                              </>
                            ) : (
                              <span className="text-[#5A6D5E]">Transfer Bank</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-bold text-[#18261B]">
                            {formatRupiah(p.amount)}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${pMeta.className}`}
                            >
                              {pMeta.label}
                            </span>
                            {p.rejection_note && (
                              <p className="mt-1 text-[11px] text-[#DC2626]">
                                {p.rejection_note}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-[#5A6D5E]">
                            {formatDateTimeId(p.submitted_at || p.created_at)}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex justify-end gap-1.5">
                              {p.proof_file_url && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenProof(p)}
                                  className="rounded-xl border border-[#E3ECE4] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#2E7D32] hover:bg-[#EDF7EE]"
                                >
                                  Bukti TF
                                </button>
                              )}
                              {p.status === 'pending_verification' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleApprove(p)}
                                    className="rounded-xl bg-[#2E7D32] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#246628]"
                                  >
                                    Setujui
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleReject(p)}
                                    className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-[#DC2626] hover:bg-red-100"
                                  >
                                    Tolak
                                  </button>
                                </>
                              )}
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
              {items.map((p) => {
                const pMeta = PAYMENT_STATUS_META[p.status] || PAYMENT_STATUS_META.unpaid;
                return (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-[#E3ECE4] bg-white p-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-bold text-[#2E7D32]">
                          {p.order_number}
                        </p>
                        <p className="mt-0.5 text-sm font-bold text-[#18261B]">
                          {p.customer_name}
                        </p>
                        <p className="text-xs text-[#5A6D5E]">
                          {p.bank_name
                            ? `${p.bank_name} (${p.bank_account_number})`
                            : 'Transfer Bank'}{' '}
                          • {formatDateTimeId(p.submitted_at || p.created_at)}
                        </p>
                      </div>
                      <p className="font-heading text-sm font-bold text-[#2E7D32]">
                        {formatRupiah(p.amount)}
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF2EE] pt-3">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${pMeta.className}`}
                      >
                        {pMeta.label}
                      </span>

                      <div className="flex flex-wrap gap-1.5">
                        {p.proof_file_url && (
                          <button
                            type="button"
                            onClick={() => handleOpenProof(p)}
                            className="min-h-[38px] rounded-xl border border-[#2E7D32]/30 bg-[#EDF7EE] px-3 text-xs font-bold text-[#2E7D32]"
                          >
                            Lihat Bukti TF
                          </button>
                        )}
                        {p.status === 'pending_verification' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleReject(p)}
                              className="min-h-[38px] rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-bold text-[#DC2626]"
                            >
                              Tolak
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApprove(p)}
                              className="min-h-[38px] rounded-xl bg-[#2E7D32] px-3.5 text-xs font-bold text-white"
                            >
                              Setujui
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <TablePagination
              page={meta.page}
              totalPages={meta.total_pages}
              total={meta.total}
              limit={meta.limit}
              onPageChange={setPage}
              itemLabel="penerimaan"
            />
          </>
        )}
      </div>

      {/* Step 1: Pick Unpaid Invoice */}
      <GreenSheetModal
        open={pickOrderOpen}
        onClose={() => setPickOrderOpen(false)}
        title="Pilih Faktur Belum Lunas"
        subtitle="Pilih faktur yang akan ditambahkan pembayaran + bukti transfer"
      >
        {unpaidOrders.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#5A6D5E]">
            Tidak ada faktur dengan sisa tagihan.
          </p>
        ) : (
          <div className="space-y-2.5">
            {unpaidOrders.map((ord) => (
              <button
                key={ord.id}
                type="button"
                onClick={() => {
                  setPickOrderOpen(false);
                  setPayTarget({
                    id: ord.id,
                    order_number: ord.order_number,
                    customer_name: ord.customer_name,
                    grand_total: ord.grand_total,
                    paid_amount: ord.paid_amount,
                    remaining_amount: ord.remaining_amount,
                  });
                }}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#E3ECE4] bg-white p-3.5 text-left transition-colors hover:border-[#2E7D32]/40 hover:bg-[#EDF7EE]/50"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs font-bold text-[#2E7D32]">
                    {ord.order_number}
                  </p>
                  <p className="truncate text-sm font-bold text-[#18261B]">
                    {ord.customer_name}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xs font-bold text-[#DC2626]">
                    Sisa {formatRupiah(ord.remaining_amount)}
                  </p>
                  <p className="text-[11px] text-[#5A6D5E]">
                    Total {formatRupiah(ord.grand_total)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </GreenSheetModal>

      {/* Step 2: Add Payment Modal (DB Bank + Mandatory Proof TF) */}
      {payTarget !== null && (
        <AddPaymentModal
          target={payTarget}
          onClose={() => setPayTarget(null)}
          onSaved={() => setReloadKey((k) => k + 1)}
        />
      )}

      {/* Proof Preview Modal */}
      <GreenSheetModal
        open={proofPreview !== null}
        onClose={closeProofPreview}
        title={
          proofPreview
            ? `Bukti Transfer — ${proofPreview.orderNumber}`
            : 'Bukti Transfer'
        }
      >
        {proofPreview && (
          <div className="flex flex-col items-center">
            {proofPreview.isPdf ? (
              <a
                href={proofPreview.objectUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl bg-[#2E7D32] px-4 py-2.5 text-sm font-bold text-white"
              >
                Buka Dokumen PDF Bukti Transfer
              </a>
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={proofPreview.objectUrl}
                alt={`Bukti transfer ${proofPreview.orderNumber}`}
                loading="lazy"
                className="max-h-[65vh] w-auto rounded-2xl border border-[#E3ECE4] object-contain"
              />
            )}
          </div>
        )}
      </GreenSheetModal>
    </AdminShell>
  );
}
