'use client';

import { FormEvent, useEffect, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import AdminModal from '@/components/AdminModal';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { showErrorAlert, showSuccessToast } from '@/lib/swal';

interface InventoryProduct {
  id: number;
  name: string;
  unit: string | null;
  stock: number;
  category_name: string;
}

interface Movement {
  id: number;
  product_name: string;
  movement_type: string;
  quantity: number;
  stock_before: number;
  stock_after: number;
  notes: string | null;
  actor_name: string | null;
  created_at: string;
}

export default function AdminInventoryPage() {
  const [items, setItems] = useState<InventoryProduct[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [productId, setProductId] = useState<number>(0);
  const [movementType, setMovementType] = useState<'in' | 'out' | 'adjustment'>(
    'in'
  );
  const [quantity, setQuantity] = useState('1');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  async function reload() {
    const [invRes, movRes] = await Promise.all([
      apiRequest<InventoryProduct[]>('/admin/inventory?limit=50', {
        headers: getAuthHeaders(),
      }),
      apiRequest<Movement[]>('/admin/inventory/movements?limit=30', {
        headers: getAuthHeaders(),
      }),
    ]);
    setItems(invRes.data || []);
    setMovements(movRes.data || []);
  }

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [invRes, movRes] = await Promise.all([
          apiRequest<InventoryProduct[]>('/admin/inventory?limit=50', {
            headers: getAuthHeaders(),
          }),
          apiRequest<Movement[]>('/admin/inventory/movements?limit=30', {
            headers: getAuthHeaders(),
          }),
        ]);
        if (cancelled) return;
        const list = invRes.data || [];
        setItems(list);
        if (list[0]) setProductId(list[0].id);
        setMovements(movRes.data || []);
      } catch (err) {
        if (!cancelled) {
          showErrorAlert(
            'Gagal memuat stok',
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

  async function handleAdjust(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/admin/inventory/adjustments', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          product_id: productId,
          movement_type: movementType,
          quantity: Number(quantity),
          notes: notes.trim(),
        }),
      });
      setNotes('');
      setModalOpen(false);
      await reload();
      await showSuccessToast('Penyesuaian stok berhasil dicatat');
    } catch (err) {
      await showErrorAlert(
        'Gagal menyesuaikan stok',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell title="Manajemen Stok" requiredPermission="inventory.manage">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-[#94A398]">
          Pantau stok terkini dan catat seluruh mutasi persediaan.
        </p>
        <button
          type="button"
          disabled={items.length === 0}
          onClick={() => setModalOpen(true)}
          className="rounded-lg bg-[#22C55E] px-4 py-2 text-xs font-semibold text-[#08120B] disabled:opacity-50"
        >
          + Penyesuaian Stok
        </button>
      </div>

      <AdminModal
        open={modalOpen}
        title="Penyesuaian Stok Manual"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleAdjust} className="space-y-3">
          <div>
            <label className="block text-xs text-[#94A398]">Produk</label>
            <select
              value={productId}
              onChange={(e) => setProductId(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
            >
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} (Stok: {item.stock})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#94A398]">Tipe Mutasi</label>
              <select
                value={movementType}
                onChange={(e) =>
                  setMovementType(e.target.value as 'in' | 'out' | 'adjustment')
                }
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
              >
                <option value="in">Tambah Stok (In)</option>
                <option value="out">Kurangi Stok (Out)</option>
                <option value="adjustment">Set Stok Langsung</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#94A398]">Jumlah</label>
              <input
                type="number"
                required
                min={0}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 font-mono text-sm text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-[#94A398]">
              Catatan Alasan (Wajib)
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Restock pagi dari supplier"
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
              {saving ? 'Menyimpan...' : 'Simpan Mutasi'}
            </button>
          </div>
        </form>
      </AdminModal>

      <section className="rounded-2xl border border-[#263329] bg-[#161E18] p-5">
        <h2 className="text-sm font-semibold text-white">
          Riwayat Pergerakan Stok
        </h2>
        {loading ? (
          <p className="mt-4 text-sm text-[#94A398]">Memuat mutasi...</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#263329] text-xs text-[#94A398]">
                <tr>
                  <th className="py-2.5 pr-4">Produk</th>
                  <th className="py-2.5 pr-4">Tipe</th>
                  <th className="py-2.5 pr-4">Qty</th>
                  <th className="py-2.5 pr-4">Sebelum → Sesudah</th>
                  <th className="py-2.5 pr-4">Catatan</th>
                  <th className="py-2.5">Aktor</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((m) => (
                  <tr
                    key={m.id}
                    className="border-b border-[#263329] hover:bg-[#202B22]"
                  >
                    <td className="py-2.5 pr-4 font-medium text-white">
                      {m.product_name}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-[#22C55E]">
                      {m.movement_type}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-white">
                      {m.quantity}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-white">
                      {m.stock_before} → {m.stock_after}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-[#94A398]">
                      {m.notes || '-'}
                    </td>
                    <td className="py-2.5 text-xs text-[#94A398]">
                      {m.actor_name || 'Sistem'}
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
