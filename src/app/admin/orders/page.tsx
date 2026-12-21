'use client';

import { useEffect, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { formatRupiah } from '@/lib/format';
import { confirmAction, showErrorAlert, showSuccessToast } from '@/lib/swal';

interface AdminOrderRow {
  id: number;
  order_number: string;
  customer_name: string;
  customer_email: string;
  grand_total: number;
  order_status: string;
  payment_status: string;
}

interface AdminOrderDetail extends AdminOrderRow {
  allowed_next_statuses: string[];
  items: Array<{
    id: number;
    product_name_snapshot: string;
    quantity: number;
    line_subtotal: number;
  }>;
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [selected, setSelected] = useState<AdminOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  async function reloadOrders() {
    const res = await apiRequest<AdminOrderRow[]>('/admin/orders?limit=30', {
      headers: getAuthHeaders(),
    });
    setOrders(res.data || []);
  }

  useEffect(() => {
    let cancelled = false;
    apiRequest<AdminOrderRow[]>('/admin/orders?limit=30', {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (!cancelled) setOrders(res.data || []);
      })
      .catch((err) => {
        if (!cancelled) {
          showErrorAlert(
            'Gagal memuat pesanan',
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

  async function handleSelectOrder(id: number) {
    try {
      const res = await apiRequest<AdminOrderDetail>(`/admin/orders/${id}`, {
        headers: getAuthHeaders(),
      });
      setSelected(res.data || null);
    } catch (err) {
      await showErrorAlert(
        'Gagal memuat detail pesanan',
        err instanceof Error ? err.message : undefined
      );
    }
  }

  async function handleTransition(orderId: number, status: string) {
    if (status === 'cancelled') {
      const ok = await confirmAction({
        title: 'Batalkan Pesanan?',
        text: 'Stok produk akan dikembalikan secara otomatis.',
        confirmText: 'Ya, Batalkan',
      });
      if (!ok) return;
    }

    setUpdating(true);
    try {
      await apiRequest(`/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status }),
      });
      await Promise.all([reloadOrders(), handleSelectOrder(orderId)]);
      await showSuccessToast(`Status pesanan diperbarui ke "${status}"`);
    } catch (err) {
      await showErrorAlert(
        'Gagal mengubah status pesanan',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setUpdating(false);
    }
  }

  return (
    <AdminShell title="Manajemen Pesanan" requiredPermission="orders.manage">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-[#263329] bg-[#161E18] p-5 lg:col-span-8">
          <h2 className="text-sm font-semibold text-white">Daftar Pesanan</h2>
          {loading ? (
            <p className="mt-4 text-sm text-[#94A398]">Memuat pesanan...</p>
          ) : orders.length === 0 ? (
            <p className="mt-4 text-sm text-[#94A398]">Belum ada pesanan.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#263329] text-xs text-[#94A398]">
                  <tr>
                    <th className="py-2.5 pr-4">Nomor</th>
                    <th className="py-2.5 pr-4">Pelanggan</th>
                    <th className="py-2.5 pr-4">Total</th>
                    <th className="py-2.5 pr-4">Order</th>
                    <th className="py-2.5 pr-4">Bayar</th>
                    <th className="py-2.5">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((ord) => (
                    <tr
                      key={ord.id}
                      className="border-b border-[#263329] hover:bg-[#202B22]"
                    >
                      <td className="py-2.5 pr-4 font-mono text-xs font-semibold text-[#22C55E]">
                        {ord.order_number}
                      </td>
                      <td className="py-2.5 pr-4 text-white">
                        {ord.customer_name}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-white">
                        {formatRupiah(ord.grand_total)}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-[#94A398]">
                        {ord.order_status}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-[#32D74B]">
                        {ord.payment_status}
                      </td>
                      <td className="py-2.5">
                        <button
                          type="button"
                          onClick={() => handleSelectOrder(ord.id)}
                          className="text-xs font-medium text-[#22C55E] hover:underline"
                        >
                          Detail
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="h-fit rounded-2xl border border-[#263329] bg-[#161E18] p-5 lg:col-span-4">
          <h2 className="text-sm font-semibold text-white">Detail & Status</h2>
          {!selected ? (
            <p className="mt-3 text-sm text-[#94A398]">
              Pilih salah satu pesanan untuk melihat detail dan memperbarui
              status.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              <div>
                <p className="font-mono font-bold text-[#22C55E]">
                  {selected.order_number}
                </p>
                <p className="text-xs text-[#94A398]">
                  {selected.customer_name} ({selected.customer_email})
                </p>
                <p className="mt-1 text-xs text-white">
                  Order: <strong>{selected.order_status}</strong> • Pembayaran:{' '}
                  <strong>{selected.payment_status}</strong>
                </p>
              </div>

              <div className="divide-y divide-[#263329] border-y border-[#263329] py-2 text-xs">
                {selected.items.map((i) => (
                  <div key={i.id} className="flex justify-between py-1.5">
                    <span className="text-white">
                      {i.product_name_snapshot} × {i.quantity}
                    </span>
                    <span className="font-mono text-[#22C55E]">
                      {formatRupiah(i.line_subtotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div>
                <p className="text-xs font-semibold text-white">
                  Ubah Status Order:
                </p>
                {selected.allowed_next_statuses.length === 0 ? (
                  <p className="mt-1 text-xs text-[#94A398]">
                    Status sudah final ({selected.order_status}).
                  </p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {selected.allowed_next_statuses.map((nextStatus) => (
                      <button
                        key={nextStatus}
                        type="button"
                        disabled={updating}
                        onClick={() => handleTransition(selected.id, nextStatus)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                          nextStatus === 'cancelled'
                            ? 'bg-[#FF453A] text-white'
                            : 'bg-[#22C55E] text-[#08120B]'
                        }`}
                      >
                        → {nextStatus}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>
    </AdminShell>
  );
}
