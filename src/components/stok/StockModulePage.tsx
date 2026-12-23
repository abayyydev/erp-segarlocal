'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import GreenSheetModal from '@/components/GreenSheetModal';
import TablePagination from '@/components/TablePagination';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { formatDateTimeId } from '@/lib/statusBadge';
import { confirmAction, showErrorAlert, showSuccessToast } from '@/lib/swal';

export type StockMode = 'inbound' | 'outbound' | 'opname';

interface InventoryProduct {
  id: number;
  name: string;
  sku: string | null;
  unit: string | null;
  stock: number;
  min_stock: number;
  category_name: string;
}

interface MovementRow {
  id: number;
  product_id: number;
  product_name: string;
  product_sku: string | null;
  product_unit: string | null;
  movement_type: string;
  quantity: number;
  stock_before: number;
  stock_after: number;
  reference_code: string | null;
  notes: string | null;
  actor_name: string | null;
  created_at: string;
}

const MODE_CONFIG: Record<
  StockMode,
  {
    title: string;
    heading: string;
    subtitle: string;
    buttonLabel: string;
    modalTitle: string;
    endpoint: string;
    refPlaceholder: string;
    notesPlaceholder: string;
  }
> = {
  inbound: {
    title: 'Inbound',
    heading: 'Manajemen Stok — Inbound',
    subtitle: 'Catat barang masuk dari supplier / restock gudang SegarLokal.id',
    buttonLabel: '+ Catat Inbound',
    modalTitle: 'Catat Stok Masuk (Inbound)',
    endpoint: '/admin/inventory/inbound',
    refPlaceholder: 'Mis. PO-2026-001 / SJ-102',
    notesPlaceholder: 'Mis. Restock pagi dari Kebun Lembang',
  },
  outbound: {
    title: 'Outbound',
    heading: 'Manajemen Stok — Outbound',
    subtitle: 'Catat barang keluar (rusak, busuk, sampel, pemakaian internal, retur)',
    buttonLabel: '+ Catat Outbound',
    modalTitle: 'Catat Stok Keluar (Outbound)',
    endpoint: '/admin/inventory/outbound',
    refPlaceholder: 'Mis. OUT-2026-001',
    notesPlaceholder: 'Keterangan tambahan (opsional)',
  },
  opname: {
    title: 'Opname',
    heading: 'Manajemen Stok — Stock Opname',
    subtitle: 'Cocokkan stok fisik gudang dengan stok sistem dan simpan penyesuaian',
    buttonLabel: '+ Catat Opname',
    modalTitle: 'Input Stock Opname',
    endpoint: '/admin/inventory/opname',
    refPlaceholder: 'Mis. OPN-2026-12-21',
    notesPlaceholder: 'Mis. Hasil cek fisik rak pendingin sore',
  },
};

const OUTBOUND_REASONS = [
  'Rusak / Busuk',
  'Sampel / Promosi',
  'Pemakaian Internal',
  'Retur ke Supplier',
  'Hilang / Susut',
  'Lainnya',
];

export default function StockModulePage({ mode }: { mode: StockMode }) {
  const cfg = MODE_CONFIG[mode];

  const [products, setProducts] = useState<InventoryProduct[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, total_pages: 1 });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState('');

  // Form Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [physicalStock, setPhysicalStock] = useState('0');
  const [reason, setReason] = useState(OUTBOUND_REASONS[0]);
  const [referenceCode, setReferenceCode] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const queryKey = `${mode}|${search}|${page}|${reloadKey}`;
  const loading = loadedKey !== queryKey;

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    params.set('type', mode);
    params.set('page', String(page));
    params.set('limit', '10');
    if (search.trim()) params.set('q', search.trim());

    Promise.all([
      apiRequest<InventoryProduct[]>('/admin/inventory?limit=100', {
        headers: getAuthHeaders(),
      }),
      apiRequest<MovementRow[]>(`/admin/inventory/movements?${params.toString()}`, {
        headers: getAuthHeaders(),
      }),
    ])
      .then(([invRes, movRes]) => {
        if (cancelled) return;
        setProducts(invRes.data || []);
        setMovements(movRes.data || []);
        if (movRes.meta) {
          setMeta(
            movRes.meta as unknown as {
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
          `Gagal Memuat Data ${cfg.title}`,
          err instanceof Error ? err.message : 'Terjadi kesalahan.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [mode, search, page, reloadKey, queryKey, cfg.title]);

  const selectedProduct = useMemo(
    () => products.find((p) => String(p.id) === productId) || null,
    [products, productId]
  );

  const opnameDiff = selectedProduct
    ? (Number(physicalStock) || 0) - selectedProduct.stock
    : 0;

  function openModal() {
    setProductId('');
    setQuantity('1');
    setPhysicalStock('0');
    setReason(OUTBOUND_REASONS[0]);
    setReferenceCode('');
    setNotes('');
    setModalOpen(true);
  }

  function handleSelectProduct(nextId: string) {
    setProductId(nextId);
    const found = products.find((p) => String(p.id) === nextId);
    if (found && mode === 'opname') {
      setPhysicalStock(String(found.stock));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!productId || !selectedProduct) {
      await showErrorAlert('Produk Belum Dipilih', 'Pilih produk terlebih dahulu.');
      return;
    }

    if (mode === 'opname') {
      const ok = await confirmAction({
        title: 'Simpan Hasil Stock Opname?',
        text: `Stok "${selectedProduct.name}" akan disesuaikan dari ${selectedProduct.stock} menjadi ${physicalStock} (selisih ${opnameDiff >= 0 ? '+' : ''}${opnameDiff}).`,
        confirmText: 'Ya, Sesuaikan Stok',
      });
      if (!ok) return;
    }

    setSaving(true);
    try {
      const body =
        mode === 'inbound'
          ? {
              product_id: Number(productId),
              quantity: Number(quantity),
              reference_code: referenceCode.trim() || undefined,
              notes: notes.trim(),
            }
          : mode === 'outbound'
          ? {
              product_id: Number(productId),
              quantity: Number(quantity),
              reason,
              reference_code: referenceCode.trim() || undefined,
              notes: notes.trim() || undefined,
            }
          : {
              product_id: Number(productId),
              physical_stock: Number(physicalStock),
              reference_code: referenceCode.trim() || undefined,
              notes: notes.trim(),
            };

      await apiRequest(cfg.endpoint, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body),
      });

      await showSuccessToast(`${cfg.title} berhasil disimpan`);
      setModalOpen(false);
      setReloadKey((k) => k + 1);
    } catch (err) {
      await showErrorAlert(
        `Gagal Menyimpan ${cfg.title}`,
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setSaving(false);
    }
  }

  const lowStockCount = products.filter((p) => p.stock <= (p.min_stock || 0)).length;

  return (
    <AdminShell title={cfg.title} requiredPermission="inventory.manage">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-xl font-bold text-[#18261B] md:text-2xl">
              {cfg.heading}
            </h1>
            <p className="text-xs text-[#5A6D5E] sm:text-sm">{cfg.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={openModal}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#2E7D32] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#246628] active:scale-[0.98]"
          >
            {cfg.buttonLabel}
          </button>
        </div>

        {/* Mini Summary Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-3.5 shadow-xs">
            <p className="text-[11px] font-semibold text-[#5A6D5E]">Total Produk</p>
            <p className="mt-1 font-heading text-lg font-bold text-[#2E7D32]">
              {products.length}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-3.5 shadow-xs">
            <p className="text-[11px] font-semibold text-[#5A6D5E]">Stok Menipis</p>
            <p
              className={`mt-1 font-heading text-lg font-bold ${
                lowStockCount > 0 ? 'text-[#DC2626]' : 'text-[#2E7D32]'
              }`}
            >
              {lowStockCount}
            </p>
          </div>
          <div className="col-span-2 rounded-2xl border border-[#E3ECE4] bg-white p-3.5 shadow-xs sm:col-span-1">
            <p className="text-[11px] font-semibold text-[#5A6D5E]">
              Riwayat {cfg.title}
            </p>
            <p className="mt-1 font-heading text-lg font-bold text-[#18261B]">
              {meta.total} mutasi
            </p>
          </div>
        </div>

        {/* Search */}
        <div className="rounded-2xl border border-[#E3ECE4] bg-white p-3.5 shadow-xs">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari produk, SKU, no. referensi, atau catatan..."
            className="min-h-[42px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] placeholder:text-[#9AA99D] focus:border-[#2E7D32] focus:outline-none sm:max-w-md"
          />
        </div>

        {/* Movements List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-20 animate-pulse rounded-2xl border border-[#E3ECE4] bg-white"
              />
            ))}
          </div>
        ) : movements.length === 0 ? (
          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-10 text-center">
            <p className="font-heading text-base font-bold text-[#18261B]">
              Belum ada riwayat {cfg.title}
            </p>
            <p className="mt-1 text-sm text-[#5A6D5E]">
              Klik &quot;{cfg.buttonLabel}&quot; untuk mencatat mutasi stok baru.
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
                      <th className="px-4 py-3.5">Waktu &amp; Ref</th>
                      <th className="px-4 py-3.5">Produk</th>
                      <th className="px-4 py-3.5 text-center">Mutasi</th>
                      <th className="px-4 py-3.5 text-center">Stok</th>
                      <th className="px-4 py-3.5">Catatan</th>
                      <th className="px-4 py-3.5">Petugas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2EE]">
                    {movements.map((m) => {
                      const delta = m.stock_after - m.stock_before;
                      return (
                        <tr key={m.id} className="hover:bg-[#F7FAF7]">
                          <td className="px-4 py-3.5 text-xs">
                            <p className="text-[#5A6D5E]">
                              {formatDateTimeId(m.created_at)}
                            </p>
                            {m.reference_code && (
                              <p className="mt-0.5 font-mono font-bold text-[#2E7D32]">
                                {m.reference_code}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-semibold text-[#18261B]">
                              {m.product_name}
                            </p>
                            {m.product_sku && (
                              <p className="font-mono text-[11px] text-[#5A6D5E]">
                                {m.product_sku}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
                                delta >= 0
                                  ? 'bg-[#EDF7EE] text-[#2E7D32]'
                                  : 'bg-red-50 text-[#DC2626]'
                              }`}
                            >
                              {delta >= 0 ? `+${delta}` : delta}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-center font-mono text-xs">
                            <span className="text-[#5A6D5E]">{m.stock_before}</span>
                            <span className="mx-1.5 text-[#9AA99D]">→</span>
                            <strong className="text-[#18261B]">{m.stock_after}</strong>
                          </td>
                          <td className="max-w-xs px-4 py-3.5 text-xs text-[#18261B]">
                            {m.notes || '-'}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-[#5A6D5E]">
                            {m.actor_name || 'Sistem'}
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
              {movements.map((m) => {
                const delta = m.stock_after - m.stock_before;
                return (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-[#E3ECE4] bg-white p-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#18261B]">
                          {m.product_name}
                        </p>
                        <p className="text-[11px] text-[#5A6D5E]">
                          {formatDateTimeId(m.created_at)}
                          {m.reference_code ? ` • ${m.reference_code}` : ''}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
                          delta >= 0
                            ? 'bg-[#EDF7EE] text-[#2E7D32]'
                            : 'bg-red-50 text-[#DC2626]'
                        }`}
                      >
                        {delta >= 0 ? `+${delta}` : delta}
                      </span>
                    </div>

                    {m.notes && (
                      <p className="mt-2 text-xs text-[#18261B]">{m.notes}</p>
                    )}

                    <div className="mt-2.5 flex items-center justify-between border-t border-[#EDF2EE] pt-2.5 text-xs text-[#5A6D5E]">
                      <span>
                        Stok: {m.stock_before} →{' '}
                        <strong className="text-[#18261B]">{m.stock_after}</strong>
                      </span>
                      <span>{m.actor_name || 'Sistem'}</span>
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
              itemLabel="mutasi"
            />
          </>
        )}
      </div>

      {/* Form Sheet Modal */}
      <GreenSheetModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={cfg.modalTitle}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Select Product */}
          <div>
            <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
              Pilih Produk *
            </label>
            <select
              required
              value={productId}
              onChange={(e) => handleSelectProduct(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
            >
              <option value="">-- Pilih Produk --</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Stok Sistem: {p.stock} {p.unit || ''})
                </option>
              ))}
            </select>
          </div>

          {selectedProduct && (
            <div className="flex items-center justify-between rounded-xl bg-[#EDF7EE] px-4 py-2.5 text-xs text-[#2E7D32]">
              <span>
                Stok Sistem Saat Ini: <strong className="font-mono">{selectedProduct.stock}</strong>
              </span>
              <span>
                Min. Stok: <strong className="font-mono">{selectedProduct.min_stock}</strong>
              </span>
            </div>
          )}

          {/* Mode-specific inputs */}
          {mode === 'opname' ? (
            <div>
              <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                Stok Fisik Aktual *
              </label>
              <input
                type="number"
                min={0}
                required
                value={physicalStock}
                onChange={(e) => setPhysicalStock(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 font-mono text-sm font-bold text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
              />
              {selectedProduct && (
                <p
                  className={`mt-1.5 text-xs font-bold ${
                    opnameDiff === 0
                      ? 'text-[#5A6D5E]'
                      : opnameDiff > 0
                      ? 'text-[#2E7D32]'
                      : 'text-[#DC2626]'
                  }`}
                >
                  Selisih: {opnameDiff >= 0 ? `+${opnameDiff}` : opnameDiff} unit
                </p>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                {mode === 'inbound' ? 'Jumlah Masuk *' : 'Jumlah Keluar *'}
              </label>
              <input
                type="number"
                min={1}
                max={mode === 'outbound' && selectedProduct ? selectedProduct.stock : undefined}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 font-mono text-sm font-bold text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
              />
            </div>
          )}

          {mode === 'outbound' && (
            <div>
              <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                Alasan Keluar *
              </label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
              >
                {OUTBOUND_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
              No. Referensi / Dokumen (Opsional)
            </label>
            <input
              type="text"
              value={referenceCode}
              onChange={(e) => setReferenceCode(e.target.value)}
              placeholder={cfg.refPlaceholder}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 font-mono text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
              Catatan {mode === 'outbound' ? '(Opsional)' : '*'}
            </label>
            <textarea
              rows={2}
              required={mode !== 'outbound'}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={cfg.notesPlaceholder}
              className="mt-1.5 w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 py-2.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[46px] w-full rounded-xl bg-[#2E7D32] px-4 py-3 text-sm font-bold text-white hover:bg-[#246628] disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : `Simpan ${cfg.title}`}
          </button>
        </form>
      </GreenSheetModal>
    </AdminShell>
  );
}
