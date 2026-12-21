'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import type {
  CategoryOption,
  ProductItem,
} from '@/components/persediaan/ProductFormModal';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { formatRupiah } from '@/lib/format';
import { confirmAction, showErrorAlert, showSuccessToast } from '@/lib/swal';

const ProductFormModal = dynamic(
  () => import('@/components/persediaan/ProductFormModal'),
  { ssr: false }
);

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export default function PersediaanProdukPage() {
  const [items, setItems] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 15,
    total: 0,
    total_pages: 1,
  });

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductItem | null>(null);

  const queryKey = `${search}|${categoryFilter}|${activeFilter}|${page}|${reloadKey}`;
  const loading = loadedKey !== queryKey;

  useEffect(() => {
    let cancelled = false;
    apiRequest<CategoryOption[]>('/admin/categories', {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (!cancelled) setCategories(res.data || []);
      })
      .catch(() => {
        // Handled when loading products or opening modal
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', '15');
    if (search.trim()) params.set('q', search.trim());
    if (categoryFilter) params.set('category_id', categoryFilter);
    if (activeFilter) params.set('is_active', activeFilter);

    apiRequest<ProductItem[]>(`/admin/products?${params.toString()}`, {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (cancelled) return;
        setItems(res.data || []);
        if (res.meta) setMeta(res.meta as unknown as PaginationMeta);
        setLoadedKey(queryKey);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadedKey(queryKey);
        showErrorAlert(
          'Gagal Memuat Produk',
          err instanceof Error ? err.message : 'Terjadi kesalahan.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [search, categoryFilter, activeFilter, page, reloadKey, queryKey]);

  async function handleDeactivate(prod: ProductItem) {
    const ok = await confirmAction({
      title: `Nonaktifkan "${prod.name}"?`,
      text: 'Produk nonaktif tidak akan muncul pada pilihan pembuatan faktur baru.',
      confirmText: 'Ya, Nonaktifkan',
      destructive: true,
    });
    if (!ok) return;

    try {
      await apiRequest(`/admin/products/${prod.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      await showSuccessToast('Produk dinonaktifkan');
      setReloadKey((k) => k + 1);
    } catch (err) {
      await showErrorAlert(
        'Gagal Menonaktifkan Produk',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  return (
    <AdminShell title="Produk" requiredPermission="products.manage">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-xl font-bold text-[#18261B] md:text-2xl">
              Persediaan — Produk
            </h1>
            <p className="text-xs text-[#5A6D5E] sm:text-sm">
              Kelola katalog produk, harga jual, satuan, dan status ketersediaan
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#2E7D32] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#246628] active:scale-[0.98]"
          >
            + Tambah Produk
          </button>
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
            placeholder="Cari nama produk atau SKU..."
            className="min-h-[42px] rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] placeholder:text-[#9AA99D] focus:border-[#2E7D32] focus:outline-none"
          />
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="min-h-[42px] rounded-xl border border-[#E3ECE4] bg-white px-3 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
          >
            <option value="">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={activeFilter}
            onChange={(e) => {
              setActiveFilter(e.target.value);
              setPage(1);
            }}
            className="min-h-[42px] rounded-xl border border-[#E3ECE4] bg-white px-3 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
          >
            <option value="">Semua Status</option>
            <option value="1">Aktif</option>
            <option value="0">Nonaktif</option>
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
              Belum ada produk
            </p>
            <p className="mt-1 text-sm text-[#5A6D5E]">
              Klik &quot;+ Tambah Produk&quot; untuk menambahkan master produk baru.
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
                      <th className="px-4 py-3.5">Produk &amp; SKU</th>
                      <th className="px-4 py-3.5">Kategori</th>
                      <th className="px-4 py-3.5">Harga</th>
                      <th className="px-4 py-3.5 text-center">Stok</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2EE]">
                    {items.map((p) => (
                      <tr key={p.id} className="hover:bg-[#F7FAF7]">
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-[#18261B]">{p.name}</p>
                          <p className="font-mono text-[11px] text-[#5A6D5E]">
                            {p.sku || 'Tanpa SKU'} {p.unit ? `• ${p.unit}` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="rounded-lg bg-[#EDF7EE] px-2.5 py-1 text-xs font-semibold text-[#2E7D32]">
                            {p.category_name}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-mono font-bold text-[#18261B]">
                          {formatRupiah(p.price)}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`inline-flex min-w-[36px] items-center justify-center rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
                              p.stock <= (p.min_stock || 0)
                                ? 'bg-red-50 text-[#DC2626]'
                                : 'bg-[#EDF7EE] text-[#2E7D32]'
                            }`}
                          >
                            {p.stock}
                          </span>
                          <p className="mt-0.5 text-[10px] text-[#5A6D5E]">
                            Min: {p.min_stock ?? 0}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                              p.is_active
                                ? 'border-[#2E7D32] bg-[#2E7D32] text-white'
                                : 'border-[#DCE5DD] bg-[#F3F6F4] text-[#5A6D5E]'
                            }`}
                          >
                            {p.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(p);
                                setModalOpen(true);
                              }}
                              className="rounded-xl border border-[#2E7D32]/30 bg-[#EDF7EE] px-3 py-1.5 text-xs font-bold text-[#2E7D32] hover:bg-[#DCEFD9]"
                            >
                              Edit
                            </button>
                            {p.is_active && (
                              <button
                                type="button"
                                onClick={() => handleDeactivate(p)}
                                className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-[#DC2626] hover:bg-red-100"
                              >
                                Nonaktifkan
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Native Mobile Card List */}
            <div className="space-y-3 md:hidden">
              {items.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl border border-[#E3ECE4] bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="rounded-md bg-[#EDF7EE] px-2 py-0.5 text-[10px] font-bold text-[#2E7D32]">
                        {p.category_name}
                      </span>
                      <p className="mt-1 truncate text-sm font-bold text-[#18261B]">
                        {p.name}
                      </p>
                      <p className="font-mono text-[11px] text-[#5A6D5E]">
                        {p.sku || 'Tanpa SKU'} {p.unit ? `• ${p.unit}` : ''}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-heading text-sm font-bold text-[#2E7D32]">
                        {formatRupiah(p.price)}
                      </p>
                      <p
                        className={`mt-0.5 text-xs font-bold ${
                          p.stock <= (p.min_stock || 0) ? 'text-[#DC2626]' : 'text-[#5A6D5E]'
                        }`}
                      >
                        Stok: {p.stock} (Min: {p.min_stock ?? 0})
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[#EDF2EE] pt-3">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                        p.is_active
                          ? 'border-[#2E7D32] bg-[#2E7D32] text-white'
                          : 'border-[#DCE5DD] bg-[#F3F6F4] text-[#5A6D5E]'
                      }`}
                    >
                      {p.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(p);
                          setModalOpen(true);
                        }}
                        className="min-h-[38px] rounded-xl border border-[#2E7D32]/30 bg-[#EDF7EE] px-3 text-xs font-bold text-[#2E7D32]"
                      >
                        Edit
                      </button>
                      {p.is_active && (
                        <button
                          type="button"
                          onClick={() => handleDeactivate(p)}
                          className="min-h-[38px] rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-bold text-[#DC2626]"
                        >
                          Nonaktifkan
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {meta.total_pages > 1 && (
              <div className="flex items-center justify-between rounded-2xl border border-[#E3ECE4] bg-white px-4 py-3 text-xs">
                <span className="text-[#5A6D5E]">
                  Halaman <strong>{meta.page}</strong> dari {meta.total_pages} ({meta.total} produk)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="min-h-[36px] rounded-xl border border-[#E3ECE4] px-3 font-semibold text-[#18261B] disabled:opacity-40"
                  >
                    Sebelumnya
                  </button>
                  <button
                    type="button"
                    disabled={page >= meta.total_pages}
                    onClick={() => setPage((p) => p + 1)}
                    className="min-h-[36px] rounded-xl bg-[#2E7D32] px-3 font-semibold text-white disabled:opacity-40"
                  >
                    Berikutnya
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Lazy-Loaded Form Modal */}
      {modalOpen && (
        <ProductFormModal
          key={editing ? `edit-${editing.id}` : 'create-new'}
          open={modalOpen}
          editing={editing}
          categories={categories}
          onClose={() => setModalOpen(false)}
          onSaved={() => setReloadKey((k) => k + 1)}
        />
      )}
    </AdminShell>
  );
}
