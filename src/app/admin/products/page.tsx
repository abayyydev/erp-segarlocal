'use client';

import { FormEvent, useEffect, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import AdminModal from '@/components/AdminModal';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { formatRupiah } from '@/lib/format';
import { confirmAction, showErrorAlert, showSuccessToast } from '@/lib/swal';

interface Category {
  id: number;
  name: string;
}

interface Product {
  id: number;
  category_id: number;
  category_name: string;
  name: string;
  unit: string | null;
  price: number;
  stock: number;
  is_active: boolean;
  is_featured: boolean;
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState<number>(0);
  const [unit, setUnit] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('0');
  const [description, setDescription] = useState('');

  async function reloadProducts() {
    const res = await apiRequest<Product[]>('/admin/products?limit=50', {
      headers: getAuthHeaders(),
    });
    setProducts(res.data || []);
  }

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [prodRes, catRes] = await Promise.all([
          apiRequest<Product[]>('/admin/products?limit=50', {
            headers: getAuthHeaders(),
          }),
          apiRequest<Category[]>('/categories'),
        ]);
        if (cancelled) return;
        setProducts(prodRes.data || []);
        const cats = catRes.data || [];
        setCategories(cats);
        if (cats[0]) setCategoryId(cats[0].id);
      } catch (err) {
        if (!cancelled) {
          showErrorAlert(
            'Gagal Memuat Produk',
            err instanceof Error ? err.message : undefined
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/admin/products', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          category_id: categoryId,
          name: name.trim(),
          unit: unit.trim() || undefined,
          price: Number(price),
          stock: Number(stock),
          description: description.trim() || undefined,
          is_active: true,
        }),
      });
      setName('');
      setUnit('');
      setPrice('');
      setStock('0');
      setDescription('');
      setModalOpen(false);
      await reloadProducts();
      showSuccessToast('Produk berhasil ditambahkan');
    } catch (err) {
      showErrorAlert(
        'Gagal Menambah Produk',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(product: Product) {
    const ok = await confirmAction({
      title: 'Nonaktifkan Produk?',
      text: `Produk "${product.name}" tidak akan tampil di katalog pelanggan.`,
      confirmText: 'Ya, Nonaktifkan',
    });
    if (!ok) return;

    try {
      await apiRequest(`/admin/products/${product.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      await reloadProducts();
      showSuccessToast('Produk berhasil dinonaktifkan');
    } catch (err) {
      showErrorAlert(
        'Gagal Menonaktifkan Produk',
        err instanceof Error ? err.message : undefined
      );
    }
  }

  return (
    <AdminShell title="Manajemen Produk" requiredPermission="products.manage">
      <div className="mb-5 flex items-center justify-between">
        <p className="text-sm text-[#94A398]">
          Kelola daftar produk, harga, dan ketersediaan toko.
        </p>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="rounded-lg bg-[#22C55E] px-4 py-2 text-xs font-semibold text-[#08120B] hover:bg-[#32D74B]"
        >
          + Tambah Produk
        </button>
      </div>

      <AdminModal
        open={modalOpen}
        title="Tambah Produk Baru"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#94A398]">Nama Produk</label>
              <input
                type="text"
                required
                placeholder="Bayam Segar"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94A398]">Kategori</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#94A398]">Satuan</label>
              <input
                type="text"
                placeholder="500g / ikat"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94A398]">Harga (Rp)</label>
              <input
                type="number"
                required
                min={0}
                placeholder="15000"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94A398]">Stok Awal</label>
              <input
                type="number"
                required
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 font-mono text-sm text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-[#94A398]">Deskripsi</label>
            <textarea
              rows={2}
              placeholder="Deskripsi singkat produk"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-[#263329] px-4 py-2 text-xs font-medium text-[#94A398] hover:text-white"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#22C55E] px-5 py-2 text-xs font-semibold text-[#08120B] disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Produk'}
            </button>
          </div>
        </form>
      </AdminModal>

      <section className="rounded-2xl border border-[#263329] bg-[#161E18] p-5">
        {loading ? (
          <p className="text-sm text-[#94A398]">Memuat produk...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#263329] text-xs text-[#94A398]">
                <tr>
                  <th className="py-2.5 pr-4">Produk</th>
                  <th className="py-2.5 pr-4">Kategori</th>
                  <th className="py-2.5 pr-4">Harga</th>
                  <th className="py-2.5 pr-4">Stok</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr
                    key={p.id}
                    className="border-b border-[#263329] hover:bg-[#202B22]"
                  >
                    <td className="py-2.5 pr-4 font-medium text-white">
                      {p.name}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-[#94A398]">
                      {p.category_name}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[#22C55E]">
                      {formatRupiah(p.price)}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-white">
                      {p.stock}
                    </td>
                    <td className="py-2.5 pr-4 text-xs">
                      <span
                        className={
                          p.is_active ? 'text-[#32D74B]' : 'text-[#94A398]'
                        }
                      >
                        {p.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-2.5">
                      {p.is_active && (
                        <button
                          type="button"
                          onClick={() => handleDeactivate(p)}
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
