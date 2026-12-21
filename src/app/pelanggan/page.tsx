'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import AdminShell from '@/components/AdminShell';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { formatRupiah } from '@/lib/format';
import { confirmAction, showErrorAlert, showSuccessToast } from '@/lib/swal';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

interface CustomerRow {
  id: number;
  customer_code: string | null;
  name: string;
  alias_name: string | null;
  email: string | null;
  phone: string | null;
  npwp: string | null;
  logo_url: string | null;
  is_active: boolean;
  total_orders: number;
  total_spent: number;
  default_address: {
    address_line: string | null;
    regional: string | null;
  } | null;
}

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export default function PelangganPage() {
  const [items, setItems] = useState<CustomerRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 15,
    total: 0,
    total_pages: 1,
  });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState('');

  const queryKey = `${search}|${page}|${reloadKey}`;
  const loading = loadedKey !== queryKey;

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', '15');
    if (search.trim()) params.set('q', search.trim());

    apiRequest<CustomerRow[]>(`/admin/customers?${params.toString()}`, {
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
          'Gagal Memuat Pelanggan',
          err instanceof Error ? err.message : 'Terjadi kesalahan.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [search, page, reloadKey, queryKey]);

  async function handleToggleStatus(cust: CustomerRow) {
    const nextActive = !cust.is_active;
    const ok = await confirmAction({
      title: nextActive
        ? `Aktifkan mitra "${cust.name}"?`
        : `Nonaktifkan mitra "${cust.name}"?`,
      text: nextActive
        ? 'Mitra akan kembali aktif untuk transaksi dan logo di Landing Page.'
        : 'Mitra nonaktif tidak akan muncul di Landing Page.',
      confirmText: nextActive ? 'Ya, Aktifkan' : 'Ya, Nonaktifkan',
      destructive: !nextActive,
    });
    if (!ok) return;

    try {
      await apiRequest(`/admin/customers/${cust.id}/status`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ is_active: nextActive }),
      });
      await showSuccessToast(
        nextActive ? 'Pelanggan diaktifkan' : 'Pelanggan dinonaktifkan'
      );
      setReloadKey((k) => k + 1);
    } catch (err) {
      await showErrorAlert(
        'Gagal Mengubah Status',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  return (
    <AdminShell title="Pelanggan" requiredPermission="customers.view">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-xl font-bold text-[#18261B] md:text-2xl">
              Pelanggan / Mitra B2B
            </h1>
            <p className="text-xs text-[#5A6D5E] sm:text-sm">
              Input &amp; kelola data mitra B2B, alamat wilayah, serta logo untuk Landing Page
            </p>
          </div>
          <Link
            href="/pelanggan/baru"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#2E7D32] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#246628] active:scale-[0.98]"
          >
            + Tambah Pelanggan
          </Link>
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
            placeholder="Cari kode mitra, nama, alias, WhatsApp, atau email..."
            className="min-h-[42px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] placeholder:text-[#9AA99D] focus:border-[#2E7D32] focus:outline-none sm:max-w-md"
          />
        </div>

        {/* Content */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-20 animate-pulse rounded-2xl border border-[#E3ECE4] bg-white"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-10 text-center">
            <p className="font-heading text-base font-bold text-[#18261B]">
              Belum ada data pelanggan
            </p>
            <p className="mt-1 text-sm text-[#5A6D5E]">
              Klik &quot;+ Tambah Pelanggan&quot; untuk menambahkan mitra B2B baru.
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
                      <th className="px-4 py-3.5">Mitra &amp; Logo</th>
                      <th className="px-4 py-3.5">Kontak</th>
                      <th className="px-4 py-3.5">Alamat &amp; Regional</th>
                      <th className="px-4 py-3.5">Transaksi</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2EE]">
                    {items.map((c) => {
                      const initial = c.name.trim().charAt(0).toUpperCase() || 'M';
                      return (
                        <tr key={c.id} className="hover:bg-[#F7FAF7]">
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              {c.logo_url ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={`${BACKEND_ORIGIN}${c.logo_url}`}
                                  alt={c.name}
                                  loading="lazy"
                                  className="h-10 w-10 shrink-0 rounded-xl border border-[#E3ECE4] bg-white object-contain p-1"
                                />
                              ) : (
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EDF7EE] font-heading text-sm font-bold text-[#2E7D32]">
                                  {initial}
                                </span>
                              )}
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-[#18261B]">
                                  {c.name}
                                </p>
                                <p className="font-mono text-[11px] text-[#5A6D5E]">
                                  {c.customer_code || `MTR-${String(c.id).padStart(4, '0')}`}
                                  {c.alias_name ? ` • ${c.alias_name}` : ''}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            <p className="font-mono font-semibold text-[#18261B]">
                              {c.phone || '-'}
                            </p>
                            <p className="text-[#5A6D5E]">{c.email || '-'}</p>
                          </td>
                          <td className="max-w-xs px-4 py-3.5 text-xs">
                            <p className="truncate text-[#18261B]">
                              {c.default_address?.address_line || '-'}
                            </p>
                            <p className="truncate text-[11px] text-[#5A6D5E]">
                              {c.default_address?.regional || ''}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            <p className="font-bold text-[#2E7D32]">
                              {formatRupiah(c.total_spent)}
                            </p>
                            <p className="text-[#5A6D5E]">{c.total_orders} faktur</p>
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
                              <Link
                                href={`/pelanggan/${c.id}/edit`}
                                className="rounded-xl border border-[#2E7D32]/30 bg-[#EDF7EE] px-3 py-1.5 text-xs font-bold text-[#2E7D32] hover:bg-[#DCEFD9]"
                              >
                                Edit
                              </Link>
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(c)}
                                className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
                                  c.is_active
                                    ? 'border-red-200 bg-red-50 text-[#DC2626] hover:bg-red-100'
                                    : 'border-[#2E7D32]/30 bg-white text-[#2E7D32] hover:bg-[#EDF7EE]'
                                }`}
                              >
                                {c.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Native Mobile Card List */}
            <div className="space-y-3 md:hidden">
              {items.map((c) => {
                const initial = c.name.trim().charAt(0).toUpperCase() || 'M';
                return (
                  <div
                    key={c.id}
                    className="rounded-2xl border border-[#E3ECE4] bg-white p-4 shadow-xs"
                  >
                    <div className="flex items-center gap-3">
                      {c.logo_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={`${BACKEND_ORIGIN}${c.logo_url}`}
                          alt={c.name}
                          loading="lazy"
                          className="h-11 w-11 shrink-0 rounded-xl border border-[#E3ECE4] bg-white object-contain p-1"
                        />
                      ) : (
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EDF7EE] font-heading text-sm font-bold text-[#2E7D32]">
                          {initial}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-[#18261B]">
                          {c.name}
                        </p>
                        <p className="font-mono text-[11px] text-[#5A6D5E]">
                          {c.phone || '-'}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                          c.is_active
                            ? 'border-[#2E7D32] bg-[#2E7D32] text-white'
                            : 'border-[#DCE5DD] bg-[#F3F6F4] text-[#5A6D5E]'
                        }`}
                      >
                        {c.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>

                    {c.default_address?.regional && (
                      <p className="mt-2 truncate text-xs text-[#5A6D5E]">
                        {c.default_address.regional}
                      </p>
                    )}

                    <div className="mt-3 flex items-center justify-between border-t border-[#EDF2EE] pt-3">
                      <span className="text-xs font-bold text-[#2E7D32]">
                        {formatRupiah(c.total_spent)} ({c.total_orders} faktur)
                      </span>
                      <div className="flex gap-1.5">
                        <Link
                          href={`/pelanggan/${c.id}/edit`}
                          className="inline-flex min-h-[38px] items-center rounded-xl border border-[#2E7D32]/30 bg-[#EDF7EE] px-3 text-xs font-bold text-[#2E7D32]"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(c)}
                          className={`min-h-[38px] rounded-xl border px-3 text-xs font-bold ${
                            c.is_active
                              ? 'border-red-200 bg-red-50 text-[#DC2626]'
                              : 'border-[#2E7D32]/30 bg-white text-[#2E7D32]'
                          }`}
                        >
                          {c.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            {meta.total_pages > 1 && (
              <div className="flex items-center justify-between rounded-2xl border border-[#E3ECE4] bg-white px-4 py-3 text-xs">
                <span className="text-[#5A6D5E]">
                  Halaman <strong>{meta.page}</strong> dari {meta.total_pages} ({meta.total} mitra)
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
    </AdminShell>
  );
}
