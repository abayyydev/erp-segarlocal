'use client';

import { FormEvent, useEffect, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import AdminModal from '@/components/AdminModal';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { confirmAction, showErrorAlert, showSuccessToast } from '@/lib/swal';

interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  is_active: boolean;
  product_count: number;
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  async function reload() {
    const res = await apiRequest<Category[]>('/admin/categories', {
      headers: getAuthHeaders(),
    });
    setCategories(res.data || []);
  }

  useEffect(() => {
    let cancelled = false;
    apiRequest<Category[]>('/admin/categories', { headers: getAuthHeaders() })
      .then((res) => {
        if (!cancelled) setCategories(res.data || []);
      })
      .catch((err) => {
        if (!cancelled) {
          showErrorAlert(
            'Gagal memuat kategori',
            err instanceof Error ? err.message : undefined
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/admin/categories', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          is_active: true,
        }),
      });
      setName('');
      setDescription('');
      setModalOpen(false);
      await reload();
      await showSuccessToast('Kategori berhasil ditambahkan');
    } catch (err) {
      await showErrorAlert(
        'Gagal menambah kategori',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(cat: Category) {
    const ok = await confirmAction({
      title: `Nonaktifkan "${cat.name}"?`,
      text: 'Kategori nonaktif tidak akan ditampilkan ke pelanggan.',
      confirmText: 'Ya, Nonaktifkan',
    });
    if (!ok) return;

    try {
      await apiRequest(`/admin/categories/${cat.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      await reload();
      await showSuccessToast('Kategori dinonaktifkan');
    } catch (err) {
      await showErrorAlert(
        'Gagal menonaktifkan kategori',
        err instanceof Error ? err.message : undefined
      );
    }
  }

  return (
    <AdminShell
      title="Manajemen Kategori"
      requiredPermission="categories.manage"
    >
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-[#94A398]">
          Kelola kategori produk pada toko.
        </p>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="rounded-lg bg-[#22C55E] px-4 py-2 text-xs font-semibold text-[#08120B] hover:opacity-90"
        >
          + Tambah Kategori
        </button>
      </div>

      <AdminModal
        open={modalOpen}
        title="Tambah Kategori Baru"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="block text-xs text-[#94A398]">
              Nama Kategori
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#94A398]">
              Deskripsi (Opsional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-[#263329] px-4 py-2 text-xs font-medium text-[#94A398]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#22C55E] px-5 py-2 text-xs font-semibold text-[#08120B] disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Kategori'}
            </button>
          </div>
        </form>
      </AdminModal>

      <section className="rounded-2xl border border-[#263329] bg-[#161E18] p-5">
        <h2 className="text-sm font-semibold text-white">Daftar Kategori</h2>
        {loading ? (
          <p className="mt-4 text-sm text-[#94A398]">Memuat kategori...</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#263329] text-xs text-[#94A398]">
                <tr>
                  <th className="py-2.5 pr-4">Nama</th>
                  <th className="py-2.5 pr-4">Slug</th>
                  <th className="py-2.5 pr-4">Jumlah Produk</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) => (
                  <tr
                    key={cat.id}
                    className="border-b border-[#263329] hover:bg-[#202B22]"
                  >
                    <td className="py-2.5 pr-4 font-medium text-white">
                      {cat.name}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-[#94A398]">
                      {cat.slug}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-white">
                      {cat.product_count}
                    </td>
                    <td className="py-2.5 pr-4 text-xs">
                      <span
                        className={
                          cat.is_active ? 'text-[#32D74B]' : 'text-[#94A398]'
                        }
                      >
                        {cat.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-2.5">
                      {cat.is_active && (
                        <button
                          type="button"
                          onClick={() => handleDeactivate(cat)}
                          className="text-xs font-medium text-[#FF453A] hover:underline"
                        >
                          Nonaktifkan
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AdminShell>
  );
}
