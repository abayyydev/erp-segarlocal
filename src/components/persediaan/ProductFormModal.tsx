'use client';

import { FormEvent, useState } from 'react';
import GreenSheetModal from '@/components/GreenSheetModal';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { showErrorAlert, showSuccessToast } from '@/lib/swal';

export interface CategoryOption {
  id: number;
  name: string;
  is_active: boolean;
}

export interface ProductItem {
  id: number;
  category_id: number;
  category_name: string;
  name: string;
  slug: string;
  sku: string | null;
  unit: string | null;
  description: string | null;
  price: number;
  stock: number;
  min_stock: number;
  is_active: boolean;
  is_featured: boolean;
}

interface ProductFormModalProps {
  open: boolean;
  editing: ProductItem | null;
  categories: CategoryOption[];
  onClose: () => void;
  onSaved: () => void;
}

export default function ProductFormModal({
  open,
  editing,
  categories,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const [categoryId, setCategoryId] = useState(
    editing ? String(editing.category_id) : ''
  );
  const [name, setName] = useState(editing?.name || '');
  const [sku, setSku] = useState(editing?.sku || '');
  const [unit, setUnit] = useState(editing?.unit || '');
  const [price, setPrice] = useState(editing ? String(editing.price) : '');
  const [minStock, setMinStock] = useState(
    editing ? String(editing.min_stock ?? 0) : '0'
  );
  const [description, setDescription] = useState(editing?.description || '');
  const [isActive, setIsActive] = useState(editing ? editing.is_active : true);
  const [isFeatured, setIsFeatured] = useState(
    editing ? editing.is_featured : false
  );
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!categoryId) {
      await showErrorAlert('Kategori Wajib Dipilih', 'Pilih kategori produk terlebih dahulu.');
      return;
    }
    if (name.trim().length < 2) {
      await showErrorAlert('Nama Tidak Valid', 'Nama produk minimal 2 karakter.');
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        category_id: Number(categoryId),
        name: name.trim(),
        sku: sku.trim() || undefined,
        unit: unit.trim() || undefined,
        description: description.trim() || undefined,
        price: Number(price) || 0,
        min_stock: Math.max(0, Number(minStock) || 0),
        is_active: isActive,
        is_featured: isFeatured,
      };

      if (editing) {
        await apiRequest(`/admin/products/${editing.id}`, {
          method: 'PUT',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        });
        await showSuccessToast('Produk berhasil diperbarui');
      } else {
        await apiRequest('/admin/products', {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        });
        await showSuccessToast('Produk baru berhasil ditambahkan');
      }
      onSaved();
      onClose();
    } catch (err) {
      await showErrorAlert(
        'Gagal Menyimpan Produk',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <GreenSheetModal
      open={open}
      onClose={onClose}
      title={editing ? `Edit Produk — ${editing.name}` : 'Tambah Produk Baru'}
      subtitle="Kelola informasi master produk SegarLokal.id"
      maxWidthClass="md:max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
              Nama Produk *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Mis. Bayam Organik Segar"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
              Kategori *
            </label>
            <select
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
            >
              <option value="">-- Pilih Kategori --</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {!c.is_active ? '(Nonaktif)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
              SKU (Opsional)
            </label>
            <input
              type="text"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="Mis. SL-SYR-001"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 font-mono text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
              Harga Jual (Rp) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="15000"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 font-mono text-sm font-bold text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
              Satuan
            </label>
            <input
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="kg / ikat / 500g / pack"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
              Minimal Stok (Batas Peringatan)
            </label>
            <input
              type="number"
              min={0}
              value={minStock}
              onChange={(e) => setMinStock(e.target.value)}
              placeholder="Mis. 5"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 font-mono text-sm font-bold text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-[#5A6D5E]">
              {editing
                ? `Stok saat ini: ${editing.stock}. Tambah/kurangi stok dilakukan lewat Manajemen Stok (Inbound / Outbound / Opname).`
                : 'Stok awal produk otomatis 0. Penambahan stok dilakukan lewat Manajemen Stok → Inbound.'}
            </p>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
              Deskripsi
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Deskripsi singkat produk..."
              className="mt-1.5 w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 py-2.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-5 rounded-xl border border-[#E3ECE4] bg-[#F7FAF7] px-4 py-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#18261B]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[#2E7D32]"
            />
            Produk Aktif
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#18261B]">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="h-4 w-4 accent-[#2E7D32]"
            />
            Produk Unggulan
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[46px] w-full rounded-xl bg-[#2E7D32] px-4 py-3 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#246628] disabled:opacity-60"
        >
          {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Produk'}
        </button>
      </form>
    </GreenSheetModal>
  );
}
