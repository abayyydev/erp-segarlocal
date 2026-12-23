'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import GreenSheetModal from '@/components/GreenSheetModal';
import type { AddPaymentTarget } from '@/components/penjualan/AddPaymentModal';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { formatRupiah } from '@/lib/format';
import {
  PrintableBankAccount,
  printSegarLokalInvoice,
} from '@/lib/printInvoice';
import {
  formatDateTimeId,
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
} from '@/lib/statusBadge';
import { confirmAction, showErrorAlert, showSuccessToast } from '@/lib/swal';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

interface InvoiceStoreProfile {
  store_name: string;
  store_address: string;
  store_contact_phone: string;
  store_contact_email: string;
  store_logo_url: string;
  invoice_signature_url: string;
  bank_accounts: PrintableBankAccount[];
}

interface OrderDetail {
  id: number;
  order_number: string;
  invoice_date: string | null;
  order_type: string | null;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string | null;
  address_snapshot: {
    recipient_name?: string;
    phone?: string;
    address_line?: string;
    regional?: string;
    city?: string;
    province?: string;
  } | null;
  subtotal: number;
  discount_total: number;
  shipping_cost: number;
  other_fee: number;
  grand_total: number;
  paid_amount: number;
  remaining_amount: number;
  order_status: string;
  payment_status: string;
  courier_name: string | null;
  tracking_number: string | null;
  customer_note: string | null;
  terms_conditions: string | null;
  term_of_payment: string | null;
  created_at: string;
  items: Array<{
    id: number;
    product_name_snapshot: string;
    unit_price_snapshot: number;
    item_discount: number;
    quantity: number;
    line_subtotal: number;
  }>;
  status_histories: Array<{
    id: number;
    to_status: string;
    note: string | null;
    changed_by_name: string | null;
    created_at: string;
  }>;
  allowed_next_statuses: string[];
}

interface FakturDetailModalProps {
  orderId: number | null;
  onClose: () => void;
  onUpdated: () => void;
  onAddPayment?: (target: AddPaymentTarget) => void;
}

export default function FakturDetailModal({
  orderId,
  onClose,
  onUpdated,
  onAddPayment,
}: FakturDetailModalProps) {
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [invoiceProfile, setInvoiceProfile] = useState<InvoiceStoreProfile | null>(null);
  const [loadedOrderId, setLoadedOrderId] = useState<number | null>(null);
  const [updating, setUpdating] = useState(false);

  const loading = orderId !== null && loadedOrderId !== orderId;

  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;
    Promise.all([
      apiRequest<OrderDetail>(`/admin/orders/${orderId}`, {
        headers: getAuthHeaders(),
      }),
      apiRequest<InvoiceStoreProfile>('/admin/settings/invoice-profile', {
        headers: getAuthHeaders(),
      }).catch(() => ({ data: undefined })),
    ])
      .then(([res, profileRes]) => {
        if (!cancelled) {
          setDetail(res.data || null);
          if (profileRes.data) setInvoiceProfile(profileRes.data);
          setLoadedOrderId(orderId);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadedOrderId(orderId);
          showErrorAlert(
            'Gagal Memuat Detail',
            err instanceof Error ? err.message : 'Tidak dapat memuat detail faktur.'
          );
          onClose();
        }
      });
    return () => {
      cancelled = true;
    };
  }, [orderId, onClose]);

  function handlePrintSavedInvoice() {
    if (!detail) return;
    const ok = printSegarLokalInvoice({
      invoiceNumber: detail.order_number,
      invoiceDate: detail.invoice_date || detail.created_at,
      poNumber: detail.order_type || '-',
      billToName: detail.customer_name,
      billToAddress: detail.address_snapshot?.address_line || '',
      billToRegional:
        detail.address_snapshot?.regional ||
        [detail.address_snapshot?.city, detail.address_snapshot?.province]
          .filter(Boolean)
          .join(', '),
      items: detail.items.map((it) => ({
        description: it.product_name_snapshot,
        qty: it.quantity,
        unit: 'KGM',
        price: it.unit_price_snapshot,
        amount: it.line_subtotal,
      })),
      subtotal: detail.subtotal,
      discount: detail.discount_total,
      shippingCost: detail.shipping_cost,
      otherFee: detail.other_fee,
      total: detail.grand_total,
      paidAmount: detail.paid_amount,
      balanceDue: detail.remaining_amount,
      termOfPayment: detail.term_of_payment || undefined,
      notes: detail.customer_note || undefined,
      storeName: invoiceProfile?.store_name || undefined,
      storeAddress: invoiceProfile?.store_address || undefined,
      storePhone: invoiceProfile?.store_contact_phone || undefined,
      storeEmail: invoiceProfile?.store_contact_email || undefined,
      logoUrl: invoiceProfile?.store_logo_url
        ? `${BACKEND_ORIGIN}${invoiceProfile.store_logo_url}`
        : undefined,
      signatureUrl: invoiceProfile?.invoice_signature_url
        ? `${BACKEND_ORIGIN}${invoiceProfile.invoice_signature_url}`
        : undefined,
      banks: invoiceProfile?.bank_accounts || [],
    });
    if (!ok) {
      showErrorAlert(
        'Popup Diblokir Browser',
        'Izinkan popup pada browser Anda untuk membuka pratinjau cetak invoice.'
      );
    }
  }

  async function handleStatusChange(nextStatus: string) {
    if (!detail) return;
    const nextMeta = ORDER_STATUS_META[nextStatus];
    const ok = await confirmAction({
      title: `Ubah status ke "${nextMeta?.label || nextStatus}"?`,
      text:
        nextStatus === 'cancelled'
          ? 'Faktur akan dibatalkan dan stok produk akan dikembalikan otomatis.'
          : `Status faktur ${detail.order_number} akan diperbarui.`,
      confirmText: 'Ya, Perbarui',
      destructive: nextStatus === 'cancelled',
    });
    if (!ok) return;

    setUpdating(true);
    try {
      await apiRequest(`/admin/orders/${detail.id}/status`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status: nextStatus }),
      });
      await showSuccessToast('Status faktur diperbarui');
      onUpdated();
      onClose();
    } catch (err) {
      await showErrorAlert(
        'Gagal Mengubah Status',
        err instanceof Error ? err.message : 'Perubahan status tidak diizinkan.'
      );
    } finally {
      setUpdating(false);
    }
  }

  const orderBadge = detail
    ? ORDER_STATUS_META[detail.order_status] || ORDER_STATUS_META.pending
    : null;
  const payBadge = detail
    ? PAYMENT_STATUS_META[detail.payment_status] || PAYMENT_STATUS_META.unpaid
    : null;

  return (
    <GreenSheetModal
      open={orderId !== null}
      onClose={onClose}
      title={detail ? `Faktur ${detail.order_number}` : 'Detail Faktur'}
      subtitle={detail ? formatDateTimeId(detail.created_at) : undefined}
      maxWidthClass="md:max-w-2xl"
    >
      {loading || !detail ? (
        <div className="space-y-3 py-6">
          <div className="h-16 animate-pulse rounded-xl bg-[#F7FAF7]" />
          <div className="h-32 animate-pulse rounded-xl bg-[#F7FAF7]" />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Status Row */}
          <div className="flex flex-wrap items-center gap-2">
            {orderBadge && (
              <span
                className={`rounded-full border px-3 py-1 text-xs font-bold ${orderBadge.className}`}
              >
                Status: {orderBadge.label}
              </span>
            )}
            {payBadge && (
              <span
                className={`rounded-full border px-3 py-1 text-xs font-bold ${payBadge.className}`}
              >
                Bayar: {payBadge.label}
              </span>
            )}
          </div>

          {/* Customer & Address */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#E3ECE4] bg-[#F7FAF7] p-3.5">
              <p className="text-[11px] font-bold uppercase text-[#5A6D5E]">
                Pelanggan
              </p>
              <p className="mt-1 text-sm font-bold text-[#18261B]">
                {detail.customer_name}
              </p>
              <p className="text-xs text-[#5A6D5E]">
                {detail.customer_phone || detail.customer_email || '-'}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E3ECE4] bg-[#F7FAF7] p-3.5">
              <p className="text-[11px] font-bold uppercase text-[#5A6D5E]">
                Alamat &amp; Regional
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#18261B]">
                {detail.address_snapshot?.address_line || '-'}
              </p>
              {detail.address_snapshot?.regional && (
                <p className="mt-0.5 text-[11px] text-[#5A6D5E]">
                  {detail.address_snapshot.regional}
                </p>
              )}
              {detail.tracking_number && (
                <p className="mt-1 text-xs font-semibold text-[#2E7D32]">
                  {detail.courier_name || 'Kurir'} • Resi: {detail.tracking_number}
                </p>
              )}
            </div>
          </div>

          {/* Line Items */}
          <div>
            <p className="text-xs font-bold uppercase text-[#5A6D5E]">
              Item Produk
            </p>
            <div className="mt-2 divide-y divide-[#EDF2EE] rounded-2xl border border-[#E3ECE4]">
              {detail.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#18261B]">
                      {item.product_name_snapshot}
                    </p>
                    <p className="text-xs text-[#5A6D5E]">
                      {item.quantity} × {formatRupiah(item.unit_price_snapshot)}
                    </p>
                  </div>
                  <p className="shrink-0 font-bold text-[#18261B]">
                    {formatRupiah(item.line_subtotal)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Totals */}
          <div className="space-y-1.5 rounded-2xl bg-[#EDF7EE] p-4 text-sm">
            <div className="flex justify-between text-[#5A6D5E]">
              <span>Subtotal</span>
              <span>{formatRupiah(detail.subtotal)}</span>
            </div>
            {detail.discount_total > 0 && (
              <div className="flex justify-between text-[#2E7D32]">
                <span>Diskon</span>
                <span>-{formatRupiah(detail.discount_total)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#5A6D5E]">
              <span>Ongkos Kirim</span>
              <span>{formatRupiah(detail.shipping_cost)}</span>
            </div>
            {detail.other_fee > 0 && (
              <div className="flex justify-between text-[#5A6D5E]">
                <span>Biaya Lain-lain</span>
                <span>{formatRupiah(detail.other_fee)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-[#CBE6CD] pt-2 font-heading text-base font-bold text-[#2E7D32]">
              <span>Total Tagihan</span>
              <span>{formatRupiah(detail.grand_total)}</span>
            </div>
            <div className="flex justify-between text-xs text-[#5A6D5E]">
              <span>Total Dibayar</span>
              <span className="font-semibold text-[#2E7D32]">
                {formatRupiah(detail.paid_amount)}
              </span>
            </div>
            <div className="flex justify-between text-xs font-bold text-[#DC2626]">
              <span>Sisa Tagihan</span>
              <span>{formatRupiah(detail.remaining_amount)}</span>
            </div>
            {detail.term_of_payment && (
              <p className="border-t border-[#CBE6CD] pt-2 text-xs text-[#2E7D32]">
                <strong>TOP:</strong> {detail.term_of_payment}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            {!['completed', 'cancelled'].includes(detail.order_status) && (
              <Link
                href={`/penjualan/faktur/${detail.id}/edit`}
                onClick={onClose}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-[#E3ECE4] bg-white px-4 py-2.5 text-sm font-bold text-[#18261B] hover:bg-[#F7FAF7]"
              >
                Edit Faktur
              </Link>
            )}
            <button
              type="button"
              onClick={handlePrintSavedInvoice}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#2E7D32] bg-[#EDF7EE] px-4 py-2.5 text-sm font-bold text-[#2E7D32] hover:bg-[#DCEFD9]"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="6 9 6 2 18 2 18 9" />
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <rect x="6" y="14" width="12" height="8" />
              </svg>
              Cetak Invoice
            </button>

            {onAddPayment &&
              detail.order_status !== 'cancelled' &&
              detail.remaining_amount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onAddPayment({
                      id: detail.id,
                      order_number: detail.order_number,
                      customer_name: detail.customer_name,
                      grand_total: detail.grand_total,
                      paid_amount: detail.paid_amount,
                      remaining_amount: detail.remaining_amount,
                    })
                  }
                  className="min-h-[44px] flex-1 rounded-xl bg-[#2E7D32] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#246628]"
                >
                  + Add Payment (TOP)
                </button>
              )}
          </div>

          {/* Status Actions */}
          {detail.allowed_next_statuses.length > 0 && (
            <div>
              <p className="text-xs font-bold uppercase text-[#5A6D5E]">
                Aksi Cepat Status Faktur
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {detail.allowed_next_statuses.map((st) => {
                  const isCancel = st === 'cancelled';
                  const label = ORDER_STATUS_META[st]?.label || st;
                  return (
                    <button
                      key={st}
                      type="button"
                      disabled={updating}
                      onClick={() => handleStatusChange(st)}
                      className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-bold transition-colors disabled:opacity-60 ${
                        isCancel
                          ? 'border border-red-200 bg-red-50 text-[#DC2626] hover:bg-red-100'
                          : 'bg-[#2E7D32] text-white hover:bg-[#246628]'
                      }`}
                    >
                      Tandai {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Status History */}
          {detail.status_histories.length > 0 && (
            <div>
              <p className="text-xs font-bold uppercase text-[#5A6D5E]">
                Riwayat Status
              </p>
              <ul className="mt-2 space-y-2">
                {detail.status_histories.map((h) => (
                  <li
                    key={h.id}
                    className="rounded-xl border border-[#E3ECE4] px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#2E7D32]">
                        {ORDER_STATUS_META[h.to_status]?.label || h.to_status}
                      </span>
                      <span className="text-[#5A6D5E]">
                        {formatDateTimeId(h.created_at)}
                      </span>
                    </div>
                    {h.note && <p className="mt-0.5 text-[#18261B]">{h.note}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </GreenSheetModal>
  );
}
