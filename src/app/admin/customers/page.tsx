'use client';

import { useEffect, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { formatRupiah } from '@/lib/format';

interface CustomerRow {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  membership_name: string | null;
  total_orders: number;
  total_spent: number;
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiRequest<CustomerRow[]>('/admin/customers?limit=50', {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (!cancelled) setCustomers(res.data || []);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Gagal memuat pelanggan'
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

  return (
    <AdminShell title="Daftar Pelanggan" requiredPermission="customers.view">
      {error && (
        <div className="mb-4 rounded-xl border-l-4 border-[#FF453A] bg-[#3A1C1C] px-4 py-3 text-sm text-[#FF453A]">
          {error}
        </div>
      )}

      <section className="rounded-2xl border border-[#263329] bg-[#161E18] p-5">
        {loading ? (
          <p className="text-sm text-[#94A398]">Memuat data pelanggan...</p>
        ) : customers.length === 0 ? (
          <p className="text-sm text-[#94A398]">Belum ada pelanggan terdaftar.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#263329] text-xs text-[#94A398]">
                <tr>
                  <th className="py-2.5 pr-4">Nama</th>
                  <th className="py-2.5 pr-4">Email</th>
                  <th className="py-2.5 pr-4">Telepon</th>
                  <th className="py-2.5 pr-4">Membership</th>
                  <th className="py-2.5 pr-4">Total Order</th>
                  <th className="py-2.5">Total Belanja (Paid)</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr
                    key={c.id}
                    className="border-b border-[#263329] hover:bg-[#202B22]"
                  >
                    <td className="py-2.5 pr-4 font-medium text-white">
                      {c.name}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-[#94A398]">
                      {c.email}
                    </td>
                    <td className="py-2.5 pr-4 text-[#94A398]">
                      {c.phone || '-'}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-[#32D74B]">
                      {c.membership_name || 'Standard'}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-white">
                      {c.total_orders}
                    </td>
                    <td className="py-2.5 font-mono font-semibold text-[#22C55E]">
                      {formatRupiah(c.total_spent)}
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
