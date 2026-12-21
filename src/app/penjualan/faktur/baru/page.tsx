'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AdminShell from '@/components/AdminShell';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { formatRupiah } from '@/lib/format';
import { showErrorAlert, showSuccessToast } from '@/lib/swal';

interface MitraOption {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  default_address: {
    recipient_name: string | null;
    phone: string | null;
    address_line: string | null;
    regional: string | null;
  } | null;
}

interface ProductOption {
  id: number;
  name: string;
  sku: string | null;
  unit: string | null;
  price: number;
  stock: number;
  is_active: boolean;
}

interface ItemRow {
  product_id: number;
  quantity: number;
  discount: number;
}

const ORDER_TYPES = [
  'WhatsApp',
  'TikTok',
  'COD',
  'Shopee',
  'Tokopedia',
  'Offline / Toko',
  'Website',
  'Lainnya',
];

const COURIER_OPTIONS = [
  'Kurir SegarLokal',
  'GoSend',
  'GrabExpress',
  'Lalamove',
  'JNE',
  'J&T Express',
  'Ambil Sendiri',
];

function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function BuatFakturPage() {
  const router = useRouter();

  const [mitras, setMitras] = useState<MitraOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loadedMaster, setLoadedMaster] = useState(false);

  // Form fields matching reference layout (NO payment input — TOP flow!)
  const [invoiceDate, setInvoiceDate] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [orderType, setOrderType] = useState('');
  const [phone, setPhone] = useState('');
  const [addressText, setAddressText] = useState('');
  const [regional, setRegional] = useState('');

  const [items, setItems] = useState<ItemRow[]>([
    { product_id: 0, quantity: 1, discount: 0 },
  ]);

  const [customerNote, setCustomerNote] = useState('');
  const [termsConditions, setTermsConditions] = useState('');
  const [termOfPayment, setTermOfPayment] = useState('');

  const [otherFee, setOtherFee] = useState('0');
  const [courierName, setCourierName] = useState('');
  const [shippingCost, setShippingCost] = useState('0');
  const [shippingNotes, setShippingNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiRequest<MitraOption[]>('/admin/customers?limit=100', {
        headers: getAuthHeaders(),
      }),
      apiRequest<ProductOption[]>('/admin/products?limit=100', {
        headers: getAuthHeaders(),
      }),
    ])
      .then(([custRes, prodRes]) => {
        if (cancelled) return;
        setMitras(custRes.data || []);
        setProducts((prodRes.data || []).filter((p) => p.is_active && p.stock > 0));
        setInvoiceDate((prev) => prev || getTodayIso());
        setLoadedMaster(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadedMaster(true);
        showErrorAlert(
          'Gagal Memuat Data Master',
          err instanceof Error ? err.message : 'Tidak dapat memuat daftar mitra/produk.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  // Auto-fill No WhatsApp, Alamat, and Regional when Mitra is selected
  function handleMitraChange(nextId: string) {
    setCustomerId(nextId);
    const found = mitras.find((m) => String(m.id) === nextId);
    if (!found) {
      setPhone('');
      setAddressText('');
      setRegional('');
      return;
    }
    setPhone(found.default_address?.phone || found.phone || '');
    setAddressText(found.default_address?.address_line || '');
    setRegional(found.default_address?.regional || '');
  }

  function addItemRow() {
    setItems((prev) => [...prev, { product_id: 0, quantity: 1, discount: 0 }]);
  }

  function removeItemRow(idx: number) {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  }

  function updateItemRow(idx: number, patch: Partial<ItemRow>) {
    setItems((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  }

  // Live Summary Calculations (authoritative total still computed by backend)
  const summary = useMemo(() => {
    let subtotal = 0;
    let totalItemDiscount = 0;
    for (const row of items) {
      const prod = productMap.get(row.product_id);
      if (!prod) continue;
      const gross = prod.price * Math.max(0, row.quantity);
      const disc = Math.min(gross, Math.max(0, Number(row.discount) || 0));
      subtotal += gross;
      totalItemDiscount += disc;
    }
    const ship = Math.max(0, Number(shippingCost) || 0);
    const other = Math.max(0, Number(otherFee) || 0);
    const total = Math.max(0, subtotal - totalItemDiscount + ship + other);
    return {
      subtotal,
      totalItemDiscount,
      ship,
      other,
      total,
    };
  }, [items, productMap, shippingCost, otherFee]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (!customerId) {
      await showErrorAlert('Mitra Belum Dipilih', 'Silakan pilih Mitra / Pelanggan terlebih dahulu.');
      return;
    }
    if (!orderType) {
      await showErrorAlert('Type Order Wajib Dipilih', 'Silakan pilih Type Order (WhatsApp, TikTok, COD, dll).');
      return;
    }

    const validItems = items.filter((it) => it.product_id > 0 && it.quantity > 0);
    if (validItems.length === 0) {
      await showErrorAlert('Daftar Item Kosong', 'Tambahkan minimal 1 produk pada faktur.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ order_number: string }>('/admin/orders', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          invoice_date: invoiceDate,
          customer_id: Number(customerId),
          order_type: orderType,
          phone: phone.trim() || undefined,
          address_text: addressText.trim() || undefined,
          regional: regional.trim() || undefined,
          items: validItems,
          shipping_cost: Number(shippingCost) || 0,
          other_fee: Number(otherFee) || 0,
          courier_name: courierName || undefined,
          shipping_notes: shippingNotes.trim() || undefined,
          customer_note: customerNote.trim() || undefined,
          terms_conditions: termsConditions.trim() || undefined,
          term_of_payment: termOfPayment.trim() || undefined,
        }),
      });

      await showSuccessToast(
        `Faktur ${res.data?.order_number || ''} tersimpan (Belum Bayar / TOP)`
      );
      router.push('/penjualan/faktur');
    } catch (err) {
      await showErrorAlert(
        'Gagal Menyimpan Faktur',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan faktur.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AdminShell title="Faktur Penjualan" requiredPermission="orders.manage">
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Top Header Bar matching reference */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-xl font-bold tracking-tight text-[#18261B] md:text-2xl">
              FAKTUR PENJUALAN
            </h1>
            <nav className="mt-0.5 flex items-center gap-1.5 text-xs text-[#5A6D5E]">
              <Link href="/dashboard" className="hover:text-[#2E7D32]">
                Beranda
              </Link>
              <span>›</span>
              <Link href="/penjualan/faktur" className="hover:text-[#2E7D32]">
                Penjualan
              </Link>
              <span>›</span>
              <span className="font-semibold text-[#2E7D32]">Buat Faktur</span>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={submitting || !loadedMaster}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#2E7D32] px-4 py-2 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#246628] disabled:opacity-60 sm:flex-none"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                <polyline points="17 21 17 13 7 13 7 21" />
                <polyline points="7 3 7 8 15 8" />
              </svg>
              {submitting ? 'Menyimpan...' : 'Simpan'}
            </button>

            <Link
              href="/penjualan/faktur"
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E3ECE4] bg-white px-4 py-2 text-sm font-semibold text-[#5A6D5E] transition-colors hover:bg-[#EDF7EE] hover:text-[#2E7D32] sm:flex-none"
            >
              ← Kembali
            </Link>
          </div>
        </div>

        {/* Main 2-Column Layout: Left Form (8 cols) + Right Ringkasan (4 cols) */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* LEFT: Main Form */}
          <div className="space-y-5 rounded-2xl border border-[#E3ECE4] bg-white p-4 shadow-xs sm:p-6 lg:col-span-8">
            {!loadedMaster ? (
              <div className="space-y-3 py-8">
                <div className="h-11 animate-pulse rounded-xl bg-[#F7FAF7]" />
                <div className="h-11 animate-pulse rounded-xl bg-[#F7FAF7]" />
                <div className="h-32 animate-pulse rounded-xl bg-[#F7FAF7]" />
              </div>
            ) : (
              <>
                {/* Top Customer & Order Info Grid */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Tanggal */}
                  <div>
                    <label className="block text-xs font-bold text-[#18261B]">
                      Tanggal
                    </label>
                    <input
                      type="date"
                      required
                      value={invoiceDate}
                      onChange={(e) => setInvoiceDate(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                    />
                  </div>

                  {/* Type Order */}
                  <div>
                    <label className="block text-xs font-bold text-[#18261B]">
                      Type Order *
                    </label>
                    <select
                      required
                      value={orderType}
                      onChange={(e) => setOrderType(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                    >
                      <option value="">-- Pilih Type Penjualan --</option>
                      {ORDER_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Mitra / Pelanggan */}
                  <div>
                    <label className="block text-xs font-bold text-[#18261B]">
                      Mitra *
                    </label>
                    <select
                      required
                      value={customerId}
                      onChange={(e) => handleMitraChange(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                    >
                      <option value="">-- Pilih Mitra / Pelanggan --</option>
                      {mitras.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} {m.phone ? `(${m.phone})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* No WhatsApp (auto-filled) */}
                  <div>
                    <label className="block text-xs font-bold text-[#18261B]">
                      No WhatsApp
                    </label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Otomatis terisi saat pilih Mitra"
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-[#F7FAF7] px-3.5 text-sm text-[#18261B] placeholder:text-[#9AA99D] focus:border-[#2E7D32] focus:bg-white focus:outline-none"
                    />
                  </div>

                  {/* Alamat (auto-filled) */}
                  <div>
                    <label className="block text-xs font-bold text-[#18261B]">
                      Alamat
                    </label>
                    <input
                      type="text"
                      value={addressText}
                      onChange={(e) => setAddressText(e.target.value)}
                      placeholder="Otomatis terisi dari alamat Mitra"
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-[#F7FAF7] px-3.5 text-sm text-[#18261B] placeholder:text-[#9AA99D] focus:border-[#2E7D32] focus:bg-white focus:outline-none"
                    />
                  </div>

                  {/* Regional (auto-filled) */}
                  <div>
                    <label className="block text-xs font-bold text-[#18261B]">
                      Regional
                    </label>
                    <input
                      type="text"
                      value={regional}
                      onChange={(e) => setRegional(e.target.value)}
                      placeholder="Kelurahan, Kecamatan, Kab/Kota, Provinsi"
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-[#F7FAF7] px-3.5 text-sm text-[#18261B] placeholder:text-[#9AA99D] focus:border-[#2E7D32] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* Daftar Item */}
                <div className="border-t border-[#EDF2EE] pt-4">
                  <div className="flex items-center justify-between">
                    <h2 className="flex items-center gap-2 font-heading text-sm font-bold text-[#18261B]">
                      <svg className="h-4 w-4 text-[#2E7D32]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="m7.5 4.27 9 5.15" />
                        <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                        <path d="m3.3 7 8.7 5 8.7-5" />
                        <path d="M12 22V12" />
                      </svg>
                      Daftar Item
                    </h2>
                  </div>

                  {/* Desktop Table */}
                  <div className="mt-3 hidden overflow-x-auto rounded-xl border border-[#E3ECE4] md:block">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#E3ECE4] bg-[#F7FAF7] text-xs font-bold text-[#5A6D5E]">
                        <tr>
                          <th className="px-3 py-2.5">Produk</th>
                          <th className="w-24 px-3 py-2.5 text-center">Qty</th>
                          <th className="w-32 px-3 py-2.5 text-right">Harga</th>
                          <th className="w-32 px-3 py-2.5 text-right">Diskon (Rp)</th>
                          <th className="w-32 px-3 py-2.5 text-right">Subtotal</th>
                          <th className="w-16 px-3 py-2.5 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF2EE]">
                        {items.map((row, idx) => {
                          const prod = productMap.get(row.product_id);
                          const unitPrice = prod ? prod.price : 0;
                          const lineTotal = Math.max(
                            0,
                            unitPrice * row.quantity - (Number(row.discount) || 0)
                          );
                          return (
                            <tr key={idx}>
                              <td className="px-3 py-2">
                                <select
                                  value={row.product_id}
                                  onChange={(e) =>
                                    updateItemRow(idx, {
                                      product_id: Number(e.target.value),
                                    })
                                  }
                                  className="min-h-[40px] w-full rounded-lg border border-[#E3ECE4] bg-white px-2.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                                >
                                  <option value={0}>Cari / Pilih Produk...</option>
                                  {products.map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.name} (Stok: {p.stock})
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  type="number"
                                  min={1}
                                  max={prod ? prod.stock : undefined}
                                  value={row.quantity}
                                  onChange={(e) =>
                                    updateItemRow(idx, {
                                      quantity: Math.max(1, Number(e.target.value) || 1),
                                    })
                                  }
                                  className="min-h-[40px] w-full rounded-lg border border-[#E3ECE4] px-2 text-center text-sm font-semibold text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                                />
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-xs font-semibold text-[#5A6D5E]">
                                {formatRupiah(unitPrice)}
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  type="number"
                                  min={0}
                                  value={row.discount}
                                  onChange={(e) =>
                                    updateItemRow(idx, {
                                      discount: Math.max(0, Number(e.target.value) || 0),
                                    })
                                  }
                                  className="min-h-[40px] w-full rounded-lg border border-[#E3ECE4] px-2 text-right text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                                />
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-xs font-bold text-[#2E7D32]">
                                {formatRupiah(lineTotal)}
                              </td>
                              <td className="px-3 py-2 text-center">
                                <button
                                  type="button"
                                  disabled={items.length <= 1}
                                  onClick={() => removeItemRow(idx)}
                                  aria-label="Hapus item"
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#DC2626] hover:bg-red-50 disabled:opacity-30"
                                >
                                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <polyline points="3 6 5 6 21 6" />
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                  </svg>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Native Item Cards */}
                  <div className="mt-3 space-y-3 md:hidden">
                    {items.map((row, idx) => {
                      const prod = productMap.get(row.product_id);
                      const unitPrice = prod ? prod.price : 0;
                      const lineTotal = Math.max(
                        0,
                        unitPrice * row.quantity - (Number(row.discount) || 0)
                      );
                      return (
                        <div
                          key={idx}
                          className="space-y-2.5 rounded-2xl border border-[#E3ECE4] bg-[#F7FAF7] p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#2E7D32]">
                              Item #{idx + 1}
                            </span>
                            {items.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeItemRow(idx)}
                                className="text-xs font-bold text-[#DC2626]"
                              >
                                Hapus
                              </button>
                            )}
                          </div>
                          <select
                            value={row.product_id}
                            onChange={(e) =>
                              updateItemRow(idx, {
                                product_id: Number(e.target.value),
                              })
                            }
                            className="min-h-[42px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3 text-sm text-[#18261B]"
                          >
                            <option value={0}>Pilih Produk...</option>
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} • {formatRupiah(p.price)} (Stok: {p.stock})
                              </option>
                            ))}
                          </select>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-[11px] font-semibold text-[#5A6D5E]">
                                Qty
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={row.quantity}
                                onChange={(e) =>
                                  updateItemRow(idx, {
                                    quantity: Math.max(1, Number(e.target.value) || 1),
                                  })
                                }
                                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3 text-sm font-semibold"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] font-semibold text-[#5A6D5E]">
                                Diskon (Rp)
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={row.discount}
                                onChange={(e) =>
                                  updateItemRow(idx, {
                                    discount: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3 text-sm"
                              />
                            </div>
                          </div>
                          <div className="flex justify-between border-t border-[#E3ECE4] pt-2 text-xs">
                            <span className="text-[#5A6D5E]">
                              Harga: {formatRupiah(unitPrice)}
                            </span>
                            <span className="font-bold text-[#2E7D32]">
                              Subtotal: {formatRupiah(lineTotal)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={addItemRow}
                    className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#2E7D32] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#246628]"
                  >
                    + Tambah Item
                  </button>
                </div>

                {/* Bottom Notes, TOP, Fees & Courier Grid */}
                <div className="grid grid-cols-1 gap-4 border-t border-[#EDF2EE] pt-4 sm:grid-cols-2">
                  {/* Left: Catatan, S&K, TOP */}
                  <div className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-bold text-[#18261B]">
                        Catatan
                      </label>
                      <textarea
                        rows={2}
                        value={customerNote}
                        onChange={(e) => setCustomerNote(e.target.value)}
                        placeholder="Catatan tambahan untuk pesanan ini..."
                        className="mt-1.5 w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 py-2.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#18261B]">
                        Syarat &amp; Ketentuan
                      </label>
                      <textarea
                        rows={2}
                        value={termsConditions}
                        onChange={(e) => setTermsConditions(e.target.value)}
                        placeholder="Mis. barang segar tidak dapat dikembalikan setelah 1x24 jam"
                        className="mt-1.5 w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 py-2.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#18261B]">
                        Term of Payment (TOP)
                      </label>
                      <textarea
                        rows={2}
                        value={termOfPayment}
                        onChange={(e) => setTermOfPayment(e.target.value)}
                        placeholder="Mis. TOP 7 Hari / Pembayaran di akhir sesuai kesepakatan"
                        className="mt-1.5 w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 py-2.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Right: Biaya Lain-lain, Kurir, Ongkir, Catatan Kurir */}
                  <div className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-bold text-[#18261B]">
                        Biaya Lain-lain (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={otherFee}
                        onChange={(e) => setOtherFee(e.target.value)}
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-bold text-[#18261B]">
                          Pilih Kurir
                        </label>
                        <select
                          value={courierName}
                          onChange={(e) => setCourierName(e.target.value)}
                          className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                        >
                          <option value="">-- Pilih Kurir --</option>
                          {COURIER_OPTIONS.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#18261B]">
                          Ongkir (Rp)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={shippingCost}
                          onChange={(e) => setShippingCost(e.target.value)}
                          className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#18261B]">
                        Catatan Kurir (Opsional)
                      </label>
                      <input
                        type="text"
                        value={shippingNotes}
                        onChange={(e) => setShippingNotes(e.target.value)}
                        placeholder="Mis. kirim pagi sebelum jam 09.00"
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* RIGHT: Sticky Ringkasan Panel matching reference */}
          <aside className="lg:col-span-4">
            <div className="rounded-2xl border border-[#E3ECE4] bg-white p-5 shadow-xs lg:sticky lg:top-20">
              <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[#18261B]">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#EDF7EE] text-xs text-[#2E7D32]">
                  Rp
                </span>
                Ringkasan
              </h2>

              <div className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between text-[#5A6D5E]">
                  <span>Subtotal:</span>
                  <span className="font-mono font-semibold text-[#18261B]">
                    {formatRupiah(summary.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-[#5A6D5E]">
                  <span>Diskon Item:</span>
                  <span className="font-mono font-semibold text-[#2E7D32]">
                    {summary.totalItemDiscount > 0
                      ? `-${formatRupiah(summary.totalItemDiscount)}`
                      : formatRupiah(0)}
                  </span>
                </div>
                <div className="flex justify-between text-[#5A6D5E]">
                  <span>Ongkir:</span>
                  <span className="font-mono font-semibold text-[#18261B]">
                    {formatRupiah(summary.ship)}
                  </span>
                </div>
                <div className="flex justify-between text-[#5A6D5E]">
                  <span>Biaya Lain-lain:</span>
                  <span className="font-mono font-semibold text-[#18261B]">
                    {formatRupiah(summary.other)}
                  </span>
                </div>

                <div className="border-t border-[#EDF2EE] pt-3">
                  <div className="flex justify-between font-heading text-base font-bold text-[#2E7D32]">
                    <span>Total:</span>
                    <span>{formatRupiah(summary.total)}</span>
                  </div>
                  <div className="mt-1.5 flex justify-between text-xs font-semibold text-[#18261B]">
                    <span>Total Tagihan:</span>
                    <span>{formatRupiah(summary.total)}</span>
                  </div>
                  <div className="mt-1 flex justify-between text-xs text-[#5A6D5E]">
                    <span>Total Dibayar:</span>
                    <span>-</span>
                  </div>
                  <div className="mt-1 flex justify-between text-xs font-bold text-[#DC2626]">
                    <span>Sisa Tagihan:</span>
                    <span>{formatRupiah(summary.total)}</span>
                  </div>
                </div>

                <div className="space-y-1.5 border-t border-[#EDF2EE] pt-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#5A6D5E]">Status Pembayaran:</span>
                    <span className="rounded-full bg-[#F3F6F4] px-2.5 py-0.5 font-bold text-[#5A6D5E]">
                      Belum Bayar (TOP)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5A6D5E]">Status Pengiriman:</span>
                    <span className="font-semibold text-[#5A6D5E]">-</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 rounded-xl bg-[#EDF7EE] p-3 text-xs leading-relaxed text-[#2E7D32]">
                <strong>Sistem TOP:</strong> Faktur disimpan sebagai{' '}
                <em>Belum Bayar</em>. Pembayaran dapat ditambahkan kemudian melalui
                aksi <strong>Add Payment</strong> di halaman Faktur atau menu{' '}
                <strong>Penerimaan</strong>.
              </div>

              <button
                type="submit"
                disabled={submitting || !loadedMaster}
                className="mt-4 min-h-[46px] w-full rounded-xl bg-[#2E7D32] px-4 py-3 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#246628] disabled:opacity-60"
              >
                {submitting ? 'Menyimpan Faktur...' : 'Simpan Faktur Penjualan'}
              </button>
            </div>
          </aside>
        </div>
      </form>
    </AdminShell>
  );
}
