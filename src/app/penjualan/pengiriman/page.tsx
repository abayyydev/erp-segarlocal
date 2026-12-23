'use client';

import { FormEvent, useEffect, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import GreenSheetModal from '@/components/GreenSheetModal';
import TablePagination from '@/components/TablePagination';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { formatRupiah } from '@/lib/format';
import { formatDateTimeId, ORDER_STATUS_META } from '@/lib/statusBadge';
import { showErrorAlert, showSuccessToast } from '@/lib/swal';

interface ShipmentRow {
  id: number;
  order_number: string;
  customer_name: string;
  customer_phone: string | null;
  grand_total: number;
  total_items: number;
  order_status: string;
  courier_name: string | null;
  tracking_number: string | null;
  shipping_notes: string | null;
  shipped_at: string | null;
  address_snapshot: {
    address_line?: string;
    city?: string;
  } | null;
  created_at: string;
}

const NEXT_SHIPPING_STATUS: Record<string, string[]> = {
  confirmed: ['processing'],
  processing: ['shipped'],
  shipped: ['completed'],
  completed: [],
};

export default function PengirimanPage() {
  const [items, setItems] = useState<ShipmentRow[]>([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, total_pages: 1 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState('');

  // Edit Shipment Modal
  const [editing, setEditing] = useState<ShipmentRow | null>(null);
  const [nextStatus, setNextStatus] = useState('');
  const [courierName, setCourierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [shippingNotes, setShippingNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const queryKey = `${search}|${statusFilter}|${page}|${reloadKey}`;
  const loading = loadedKey !== queryKey;

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', '10');
    if (search.trim()) params.set('q', search.trim());
    if (statusFilter) params.set('status', statusFilter);

    apiRequest<ShipmentRow[]>(`/admin/shipments?${params.toString()}`, {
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
          'Gagal Memuat Pengiriman',
          err instanceof Error ? err.message : 'Terjadi kesalahan.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [search, statusFilter, page, reloadKey, queryKey]);

  function openShipmentModal(row: ShipmentRow) {
    const allowed = NEXT_SHIPPING_STATUS[row.order_status] || [];
    setEditing(row);
    setNextStatus(allowed[0] || row.order_status);
    setCourierName(row.courier_name || '');
    setTrackingNumber(row.tracking_number || '');
    setShippingNotes(row.shipping_notes || '');
  }

  async function handleSaveShipment(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await apiRequest(`/admin/shipments/${editing.id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          status: nextStatus !== editing.order_status ? nextStatus : undefined,
          courier_name: courierName.trim() || undefined,
          tracking_number: trackingNumber.trim() || undefined,
          shipping_notes: shippingNotes.trim() || undefined,
        }),
      });
      await showSuccessToast('Data pengiriman berhasil diperbarui');
      setEditing(null);
      setReloadKey((k) => k + 1);
    } catch (err) {
      await showErrorAlert(
        'Gagal Memperbarui Pengiriman',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell title="Pengiriman" requiredPermission="orders.manage">
      <div className="space-y-4">
        {/* Header */}
        <div>
          <h1 className="font-heading text-xl font-bold text-[#18261B] md:text-2xl">
            Penjualan — Pengiriman
          </h1>
          <p className="text-xs text-[#5A6D5E] sm:text-sm">
            Pantau pesanan lunas yang siap dikemas, sedang dikirim, dan selesai
          </p>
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
            placeholder="Cari no. faktur, pelanggan, atau resi..."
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
            <option value="">Semua Status Pengiriman</option>
            <option value="confirmed">Siap Dikemas (Terkonfirmasi)</option>
            <option value="processing">Sedang Dikemas</option>
            <option value="shipped">Dalam Pengiriman</option>
            <option value="completed">Selesai Diterima</option>
          </select>
        </div>

        {/* Content */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-24 animate-pulse rounded-2xl border border-[#E3ECE4] bg-white"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-10 text-center">
            <p className="font-heading text-base font-bold text-[#18261B]">
              Belum ada antrean pengiriman
            </p>
            <p className="mt-1 text-sm text-[#5A6D5E]">
              Faktur yang sudah lunas akan otomatis masuk ke antrean pengiriman di sini.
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
                      <th className="px-4 py-3.5">Pelanggan & Tujuan</th>
                      <th className="px-4 py-3.5">Item</th>
                      <th className="px-4 py-3.5">Kurir / Resi</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2EE]">
                    {items.map((row) => {
                      const oMeta = ORDER_STATUS_META[row.order_status] || ORDER_STATUS_META.confirmed;
                      return (
                        <tr key={row.id} className="hover:bg-[#F7FAF7]">
                          <td className="px-4 py-3.5">
                            <p className="font-mono text-xs font-bold text-[#2E7D32]">
                              {row.order_number}
                            </p>
                            <p className="text-[11px] text-[#5A6D5E]">
                              {formatDateTimeId(row.created_at)}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-semibold text-[#18261B]">{row.customer_name}</p>
                            <p className="max-w-xs truncate text-xs text-[#5A6D5E]">
                              {row.address_snapshot?.address_line || '-'}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            <p className="font-bold text-[#18261B]">{row.total_items} item</p>
                            <p className="text-[#5A6D5E]">{formatRupiah(row.grand_total)}</p>
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            {row.courier_name || row.tracking_number ? (
                              <>
                                <p className="font-semibold text-[#18261B]">
                                  {row.courier_name || 'Kurir Internal'}
                                </p>
                                <p className="font-mono text-[#2E7D32]">
                                  {row.tracking_number || '-'}
                                </p>
                              </>
                            ) : (
                              <span className="text-[#9AA99D]">Belum diisi</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${oMeta.className}`}
                            >
                              {oMeta.label}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => openShipmentModal(row)}
                              className="rounded-xl bg-[#2E7D32] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#246628]"
                            >
                              Atur Kirim
                            </button>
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
              {items.map((row) => {
                const oMeta = ORDER_STATUS_META[row.order_status] || ORDER_STATUS_META.confirmed;
                return (
                  <div
                    key={row.id}
                    className="rounded-2xl border border-[#E3ECE4] bg-white p-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-bold text-[#2E7D32]">
                          {row.order_number}
                        </p>
                        <p className="mt-0.5 text-sm font-bold text-[#18261B]">
                          {row.customer_name}
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${oMeta.className}`}
                      >
                        {oMeta.label}
                      </span>
                    </div>

                    <p className="mt-2 line-clamp-2 text-xs text-[#5A6D5E]">
                      {row.address_snapshot?.address_line || 'Alamat belum tersedia'}
                    </p>

                    {(row.courier_name || row.tracking_number) && (
                      <div className="mt-2 rounded-xl bg-[#EDF7EE] px-3 py-1.5 text-xs text-[#2E7D32]">
                        <strong>{row.courier_name || 'Kurir'}</strong> • Resi:{' '}
                        <span className="font-mono">{row.tracking_number || '-'}</span>
                      </div>
                    )}

                    <div className="mt-3 flex items-center justify-between border-t border-[#EDF2EE] pt-3">
                      <span className="text-xs font-semibold text-[#5A6D5E]">
                        {row.total_items} item • {formatRupiah(row.grand_total)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openShipmentModal(row)}
                        className="min-h-[38px] rounded-xl bg-[#2E7D32] px-3.5 text-xs font-bold text-white"
                      >
                        Atur Kirim
                      </button>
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
              itemLabel="pengiriman"
            />
          </>
        )}
      </div>

      {/* Update Shipment Sheet Modal */}
      <GreenSheetModal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing ? `Pengiriman ${editing.order_number}` : 'Atur Pengiriman'}
        subtitle={editing ? editing.customer_name : undefined}
      >
        {editing && (
          <form onSubmit={handleSaveShipment} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                Status Pengiriman
              </label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
              >
                <option value={editing.order_status}>
                  Tetap ({ORDER_STATUS_META[editing.order_status]?.label || editing.order_status})
                </option>
                {(NEXT_SHIPPING_STATUS[editing.order_status] || []).map((st) => (
                  <option key={st} value={st}>
                    Ubah ke {ORDER_STATUS_META[st]?.label || st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                Nama Kurir / Ekspedisi
              </label>
              <input
                type="text"
                value={courierName}
                onChange={(e) => setCourierName(e.target.value)}
                placeholder="Mis. Kurir SegarLokal, GoSend, JNE"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                Nomor Resi / Kode Antar
              </label>
              <input
                type="text"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                placeholder="Opsional"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 font-mono text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                Catatan Pengiriman
              </label>
              <textarea
                rows={2}
                value={shippingNotes}
                onChange={(e) => setShippingNotes(e.target.value)}
                placeholder="Mis. titip di pos satpam / kirim pagi"
                className="mt-1.5 w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 py-2.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] w-full rounded-xl bg-[#2E7D32] px-4 py-3 text-sm font-bold text-white hover:bg-[#246628] disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Data Pengiriman'}
            </button>
          </form>
        )}
      </GreenSheetModal>
    </AdminShell>
  );
}
