'use client';

import { useEffect, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { formatRupiah } from '@/lib/format';

interface AdminMembershipsData {
  levels: Array<{
    id: number;
    name: string;
    minimum_spend: number;
    discount_percentage: number;
    is_active: boolean;
  }>;
  members: Array<{
    id: number;
    name: string;
    email: string;
    level_name: string | null;
    total_completed_spend: number;
  }>;
  histories: Array<{
    id: number;
    customer_name: string;
    from_level: string | null;
    to_level: string | null;
    reason: string;
    calculation_basis: string | null;
  }>;
}

export default function AdminMembershipsPage() {
  const [data, setData] = useState<AdminMembershipsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiRequest<AdminMembershipsData>('/admin/memberships', {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (!cancelled) setData(res.data || null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Gagal memuat membership'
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
    <AdminShell
      title="Manajemen Membership"
      requiredPermission="memberships.manage"
    >
      {loading && (
        <p className="text-sm text-[#94A398]">Memuat data membership...</p>
      )}
      {error && (
        <div className="rounded-xl border-l-4 border-[#FF453A] bg-[#3A1C1C] px-4 py-3 text-sm text-[#FF453A]">
          {error}
        </div>
      )}

      {!loading && data && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-[#263329] bg-[#161E18] p-5">
            <h2 className="text-sm font-semibold text-white">
              Level Membership
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {data.levels.map((lvl) => (
                <div
                  key={lvl.id}
                  className="rounded-xl border border-[#263329] bg-[#0E1410] p-4"
                >
                  <p className="font-bold text-white">{lvl.name}</p>
                  <p className="mt-1 font-mono text-xs text-[#94A398]">
                    Min. Belanja: {formatRupiah(lvl.minimum_spend)}
                  </p>
                  <p className="mt-2 font-mono text-lg font-bold text-[#22C55E]">
                    Diskon {lvl.discount_percentage}%
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[#263329] bg-[#161E18] p-5">
            <h2 className="text-sm font-semibold text-white">
              Pelanggan & Level Saat Ini
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#263329] text-xs text-[#94A398]">
                  <tr>
                    <th className="py-2.5 pr-4">Nama</th>
                    <th className="py-2.5 pr-4">Email</th>
                    <th className="py-2.5 pr-4">Level</th>
                    <th className="py-2.5">Total Belanja Selesai</th>
                  </tr>
                </thead>
                <tbody>
                  {data.members.map((m) => (
                    <tr
                      key={m.id}
                      className="border-b border-[#263329] hover:bg-[#202B22]"
                    >
                      <td className="py-2.5 pr-4 font-medium text-white">
                        {m.name}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-[#94A398]">
                        {m.email}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-[#32D74B]">
                        {m.level_name || 'Silver'}
                      </td>
                      <td className="py-2.5 font-mono font-semibold text-[#22C55E]">
                        {formatRupiah(m.total_completed_spend)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-[#263329] bg-[#161E18] p-5">
            <h2 className="text-sm font-semibold text-white">
              Riwayat Perubahan Level
            </h2>
            {data.histories.length === 0 ? (
              <p className="mt-3 text-sm text-[#94A398]">
                Belum ada perubahan level tercatat.
              </p>
            ) : (
              <div className="mt-4 space-y-2 text-xs">
                {data.histories.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-lg border border-[#263329] bg-[#0E1410] p-3 text-[#94A398]"
                  >
                    <strong className="text-white">{h.customer_name}</strong>:{' '}
                    {h.from_level || 'Awal'} →{' '}
                    <strong className="text-[#22C55E]">{h.to_level}</strong> (
                    {h.reason} • {h.calculation_basis})
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </AdminShell>
  );
}
