'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import GreenSheetModal from '@/components/GreenSheetModal';
import TablePagination from '@/components/TablePagination';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { confirmAction, showErrorAlert, showSuccessToast } from '@/lib/swal';

interface CategoryRow {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
  product_count: number;
}

export default function PersediaanKategoriPage() {
  const [items, setItems] = useState<CategoryRow[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState(-1);
  const pageSize = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loading = loadedKey !== reloadKey;

  useEffect(() => {
    let cancelled = false;
    apiRequest<CategoryRow[]>('/admin/categories', {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (cancelled) return;
        setItems(res.data || []);
        setLoadedKey(reloadKey);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadedKey(reloadKey);
        showErrorAlert(
          'Gagal Memuat Kategori',
          err instanceof Error ? err.message : 'Terjadi kesalahan.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const filtered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    if (!kw) return items;
    return items.filter(
      (c) =>
        c.name.toLowerCase().includes(kw) ||
        c.slug.toLowerCase().includes(kw) ||
        (c.description || '').toLowerCase().includes(kw)
    );
  }, [items, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  function openCreate() {
    setEditing(null);
    setName('');
    setDescription('');
    setSortOrder('0');
    setIsActive(true);
    setModalOpen(true);
  }

  function openEdit(cat: CategoryRow) {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description || '');
    setSortOrder(String(cat.sort_order ?? 0));
    setIsActive(cat.is_active);
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      await showErrorAlert('Nama Kategori Tidak Valid', 'Minimal 2 karakter.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || undefined,
        sort_order: Number(sortOrder) || 0,
        is_active: isActive,
      };
      if (editing) {
        await apiRequest(`/admin/categories/${editing.id}`, {
          method: 'PUT',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        });
        await showSuccessToast('Kategori diperbarui');
      } else {
        await apiRequest('/admin/categories', {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        });
        await showSuccessToast('Kategori baru ditambahkan');
      }
      setModalOpen(false);
      setReloadKey((k) => k + 1);
    } catch (err) {
      await showErrorAlert(
        'Gagal Menyimpan Kategori',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(cat: CategoryRow) {
    const ok = await confirmAction({
      title: `Nonaktifkan kategori "${cat.name}"?`,
      text: 'Kategori yang dinonaktifkan tetap menjaga histori produk & transaksi.',
      confirmText: 'Ya, Nonaktifkan',
      destructive: true,
    });
    if (!ok) return;

    try {
      await apiRequest(`/admin/categories/${cat.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      await showSuccessToast('Kategori dinonaktifkan');
      setReloadKey((k) => k + 1);
    } catch (err) {
      await showErrorAlert(
        'Gagal Menonaktifkan Kategori',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  return (
    <AdminShell title="Kategori" requiredPermission="categories.manage">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-xl font-bold text-[#18261B] md:text-2xl">
              Persediaan — Kategori
            </h1>
            <p className="text-xs text-[#5A6D5E] sm:text-sm">
              Kelompokkan produk sayur, buah, dan bahan pangan SegarLokal.id
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#2E7D32] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#246628] active:scale-[0.98]"
          >
            + Tambah Kategori
          </button>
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
            placeholder="Cari nama kategori..."
            className="min-h-[42px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] placeholder:text-[#9AA99D] focus:border-[#2E7D32] focus:outline-none sm:max-w-md"
          />
        </div>

        {/* Content */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-16 animate-pulse rounded-2xl border border-[#E3ECE4] bg-white"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-10 text-center">
            <p className="font-heading text-base font-bold text-[#18261B]">
              Belum ada kategori
            </p>
            <p className="mt-1 text-sm text-[#5A6D5E]">
              Klik &quot;+ Tambah Kategori&quot; untuk menambahkan kategori produk.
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
                      <th className="px-4 py-3.5">Nama Kategori</th>
                      <th className="px-4 py-3.5">Slug</th>
                      <th className="px-4 py-3.5 text-center">Jumlah Produk</th>
                      <th className="px-4 py-3.5 text-center">Urutan</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2EE]">
                    {paginated.map((c) => (
                      <tr key={c.id} className="hover:bg-[#F7FAF7]">
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-[#18261B]">{c.name}</p>
                          {c.description && (
                            <p className="max-w-xs truncate text-xs text-[#5A6D5E]">
                              {c.description}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-[#5A6D5E]">
                          {c.slug}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span className="inline-flex min-w-[32px] items-center justify-center rounded-full bg-[#EDF7EE] px-2.5 py-0.5 text-xs font-bold text-[#2E7D32]">
                            {c.product_count}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center font-mono text-xs text-[#5A6D5E]">
                          {c.sort_order}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                              c.is_active
                                ? 'border-[#2E7D32] bg-[#2E7D32] text-white'
                                : 'border-[#DCE5DD] bg-[#F3F6F4] text-[#5A6D5E]'
                            }`}
                          >
                            {c.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEdit(c)}
                              className="rounded-xl border border-[#2E7D32]/30 bg-[#EDF7EE] px-3 py-1.5 text-xs font-bold text-[#2E7D32] hover:bg-[#DCEFD9]"
                            >
                              Edit
                            </button>
                            {c.is_active && (
                              <button
                                type="button"
                                onClick={() => handleDeactivate(c)}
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
              {paginated.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-[#E3ECE4] bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#18261B]">
                        {c.name}
                      </p>
                      <p className="font-mono text-[11px] text-[#5A6D5E]">
                        /{c.slug} • Urutan #{c.sort_order}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#EDF7EE] px-2.5 py-0.5 text-xs font-bold text-[#2E7D32]">
                      {c.product_count} produk
                    </span>
                  </div>

                  {c.description && (
                    <p className="mt-2 line-clamp-2 text-xs text-[#5A6D5E]">
                      {c.description}
                    </p>
                  )}

                  <div className="mt-3 flex items-center justify-between border-t border-[#EDF2EE] pt-3">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                        c.is_active
                          ? 'border-[#2E7D32] bg-[#2E7D32] text-white'
                          : 'border-[#DCE5DD] bg-[#F3F6F4] text-[#5A6D5E]'
                      }`}
                    >
                      {c.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="min-h-[38px] rounded-xl border border-[#2E7D32]/30 bg-[#EDF7EE] px-3 text-xs font-bold text-[#2E7D32]"
                      >
                        Edit
                      </button>
                      {c.is_active && (
                        <button
                          type="button"
                          onClick={() => handleDeactivate(c)}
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
            <TablePagination
              page={safePage}
              totalPages={totalPages}
              total={filtered.length}
              limit={pageSize}
              onPageChange={setPage}
              itemLabel="kategori"
            />
          </>
        )}
      </div>

      {/* Category Modal / Mobile Bottom Sheet */}
      <GreenSheetModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Kategori — ${editing.name}` : 'Tambah Kategori Baru'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
              Nama Kategori *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Mis. Sayuran Daun"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
              Urutan Tampil
            </label>
            <input
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
              Deskripsi (Opsional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 py-2.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#E3ECE4] bg-[#F7FAF7] px-4 py-3 text-sm font-semibold text-[#18261B]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[#2E7D32]"
            />
            Kategori Aktif
          </label>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[46px] w-full rounded-xl bg-[#2E7D32] px-4 py-3 text-sm font-bold text-white hover:bg-[#246628] disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Kategori'}
          </button>
        </form>
      </GreenSheetModal>
    </AdminShell>
  );
}
