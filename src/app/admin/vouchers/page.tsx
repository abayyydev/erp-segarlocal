'use client';

import { FormEvent, useEffect, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import AdminModal from '@/components/AdminModal';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { formatRupiah } from '@/lib/format';
import { showErrorAlert, showSuccessToast } from '@/lib/swal';

interface Voucher {
  id: number;
  code: string;
  description: string | null;
  discount_type: 'fixed' | 'percentage';
  discount_value: number;
  minimum_purchase: number;
  maximum_discount: number | null;
  usage_limit: number | null;
  usage_count: number;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
}

export default function AdminVouchersPage() {
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'fixed' | 'percentage'>(
    'percentage'
  );
  const [discountValue, setDiscountValue] = useState('10');
  const [minPurchase, setMinPurchase] = useState('0');
  const [maxDiscount, setMaxDiscount] = useState('');
  const [usageLimit, setUsageLimit] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');

  async function reload() {
    const res = await apiRequest<Voucher[]>('/admin/vouchers', {
      headers: getAuthHeaders(),
    });
    setVouchers(res.data || []);
  }

  useEffect(() => {
    let cancelled = false;
    apiRequest<Voucher[]>('/admin/vouchers', { headers: getAuthHeaders() })
      .then((res) => {
        if (!cancelled) {
          setVouchers(res.data || []);
          setStartsAt(new Date().toISOString().slice(0, 16));
          setEndsAt(
            new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 16)
          );
        }
      })
      .catch((err) => {
        if (!cancelled) {
          showErrorAlert(
            'Gagal memuat voucher',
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
      await apiRequest('/admin/vouchers', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          discount_type: discountType,
          discount_value: Number(discountValue),
          minimum_purchase: Number(minPurchase || 0),
          maximum_discount: maxDiscount ? Number(maxDiscount) : null,
          usage_limit: usageLimit ? Number(usageLimit) : null,
          starts_at: new Date(startsAt).toISOString(),
          ends_at: new Date(endsAt).toISOString(),
          is_active: true,
        }),
      });
      setCode('');
      setModalOpen(false);
      await reload();
      await showSuccessToast('Voucher berhasil dibuat');
    } catch (err) {
      await showErrorAlert(
        'Gagal membuat voucher',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(v: Voucher) {
    try {
      await apiRequest(`/admin/vouchers/${v.id}/status`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ is_active: !v.is_active }),
      });
      await reload();
      await showSuccessToast(`Status voucher ${v.code} diperbarui`);
    } catch (err) {
      await showErrorAlert(
        'Gagal mengubah status voucher',
        err instanceof Error ? err.message : undefined
      );
    }
  }

  return (
    <AdminShell title="Manajemen Voucher" requiredPermission="vouchers.manage">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-[#94A398]">
          Kelola kode promosi, periode aktif, dan kuota penggunaan voucher.
        </p>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="rounded-lg bg-[#22C55E] px-4 py-2 text-xs font-semibold text-[#08120B] hover:opacity-90"
        >
          + Buat Voucher
        </button>
      </div>

      <AdminModal
        open={modalOpen}
        title="Buat Voucher Baru"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#94A398]">Kode</label>
              <input
                type="text"
                required
                placeholder="HEMAT10"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 font-mono text-sm uppercase text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94A398]">
                Tipe Diskon
              </label>
              <select
                value={discountType}
                onChange={(e) =>
                  setDiscountType(e.target.value as 'fixed' | 'percentage')
                }
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
              >
                <option value="percentage">Persentase (%)</option>
                <option value="fixed">Nominal Tetap (Rp)</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#94A398]">
                Nilai Diskon
              </label>
              <input
                type="number"
                required
                min={1}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94A398]">
                Min. Belanja (Rp)
              </label>
              <input
                type="number"
                min={0}
                value={minPurchase}
                onChange={(e) => setMinPurchase(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 font-mono text-sm text-white"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#94A398]">
                Maks. Diskon (Opsional)
              </label>
              <input
                type="number"
                min={0}
                value={maxDiscount}
                onChange={(e) => setMaxDiscount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94A398]">
                Kuota (Opsional)
              </label>
              <input
                type="number"
                min={1}
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 font-mono text-sm text-white"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#94A398]">Mulai</label>
              <input
                type="datetime-local"
                required
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94A398]">Berakhir</label>
              <input
                type="datetime-local"
                required
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
              />
            </div>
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
              {saving ? 'Menyimpan...' : 'Buat Voucher'}
            </button>
          </div>
        </form>
      </AdminModal>

      <section className="rounded-2xl border border-[#263329] bg-[#161E18] p-5">
        <h2 className="text-sm font-semibold text-white">Daftar Voucher</h2>
        {loading ? (
          <p className="mt-4 text-sm text-[#94A398]">Memuat voucher...</p>
        ) : vouchers.length === 0 ? (
          <p className="mt-4 text-sm text-[#94A398]">Belum ada voucher.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#263329] text-xs text-[#94A398]">
                <tr>
                  <th className="py-2.5 pr-4">Kode</th>
                  <th className="py-2.5 pr-4">Diskon</th>
                  <th className="py-2.5 pr-4">Min. Belanja</th>
                  <th className="py-2.5 pr-4">Pemakaian</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {vouchers.map((v) => (
                  <tr
                    key={v.id}
                    className="border-b border-[#263329] hover:bg-[#202B22]"
                  >
                    <td className="py-2.5 pr-4 font-mono font-bold text-[#22C55E]">
                      {v.code}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-white">
                      {v.discount_type === 'percentage'
                        ? `${v.discount_value}%`
                        : formatRupiah(v.discount_value)}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[#94A398]">
                      {formatRupiah(v.minimum_purchase)}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-white">
                      {v.usage_count} / {v.usage_limit ?? '∞'}
                    </td>
                    <td className="py-2.5 pr-4 text-xs">
                      <span
                        className={
                          v.is_active ? 'text-[#32D74B]' : 'text-[#94A398]'
                        }
                      >
                        {v.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-2.5">
                      <button
                        type="button"
                        onClick={() => handleToggle(v)}
                        className="text-xs font-medium text-[#22C55E] hover:underline"
                      >
                        {v.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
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
