'use client';

import { FormEvent, useEffect, useState } from 'react';
import Image from 'next/image';
import AdminShell from '@/components/AdminShell';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { confirmAction, showErrorAlert, showSuccessToast } from '@/lib/swal';

interface BankAccount {
  bank_name: string;
  account_number: string;
  account_holder: string;
}

interface StoreSettingsData {
  store_name: string;
  store_timezone: string;
  shipping_flat_rate: number;
  payment_deadline_hours: number;
  allow_voucher_membership_stack: boolean;
  bank_accounts: BankAccount[];
  store_contact_phone: string;
  store_contact_email: string;
}

export default function PengaturanPage() {
  const [storeName, setStoreName] = useState('SegarLokal.id');
  const [timezone, setTimezone] = useState('Asia/Jakarta');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [shippingFlatRate, setShippingFlatRate] = useState('0');
  const [paymentDeadlineHours, setPaymentDeadlineHours] = useState('24');
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiRequest<StoreSettingsData>('/admin/settings', {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (cancelled) return;
        const d = res.data;
        if (d) {
          setStoreName(d.store_name || 'SegarLokal.id');
          setTimezone(d.store_timezone || 'Asia/Jakarta');
          setContactPhone(d.store_contact_phone || '');
          setContactEmail(d.store_contact_email || '');
          setShippingFlatRate(String(d.shipping_flat_rate ?? 0));
          setPaymentDeadlineHours(String(d.payment_deadline_hours ?? 24));
          setBankAccounts(
            Array.isArray(d.bank_accounts) && d.bank_accounts.length > 0
              ? d.bank_accounts
              : [{ bank_name: '', account_number: '', account_holder: '' }]
          );
        }
        setLoaded(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoaded(true);
        showErrorAlert(
          'Gagal Memuat Pengaturan',
          err instanceof Error ? err.message : 'Terjadi kesalahan.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function addBankRow() {
    setBankAccounts((prev) => [
      ...prev,
      { bank_name: '', account_number: '', account_holder: '' },
    ]);
  }

  function removeBankRow(idx: number) {
    setBankAccounts((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)
    );
  }

  function updateBankRow(idx: number, patch: Partial<BankAccount>) {
    setBankAccounts((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanedBanks = bankAccounts
      .map((b) => ({
        bank_name: b.bank_name.trim(),
        account_number: b.account_number.trim(),
        account_holder: b.account_holder.trim(),
      }))
      .filter((b) => b.bank_name && b.account_number);

    if (cleanedBanks.length === 0) {
      await showErrorAlert(
        'Rekening Bank Wajib Diisi',
        'Minimal harus ada 1 rekening bank aktif agar fitur Add Payment dapat digunakan.'
      );
      return;
    }

    const ok = await confirmAction({
      title: 'Simpan Pengaturan Toko?',
      text: 'Perubahan informasi toko dan rekening bank akan langsung diterapkan ke seluruh sistem.',
      confirmText: 'Ya, Simpan',
    });
    if (!ok) return;

    setSaving(true);
    try {
      await apiRequest('/admin/settings', {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          store_name: storeName.trim() || 'SegarLokal.id',
          store_timezone: timezone,
          store_contact_phone: contactPhone.trim(),
          store_contact_email: contactEmail.trim(),
          shipping_flat_rate: Math.max(0, Number(shippingFlatRate) || 0),
          payment_deadline_hours: Math.max(1, Number(paymentDeadlineHours) || 24),
          allow_voucher_membership_stack: false,
          bank_accounts: cleanedBanks,
        }),
      });
      setBankAccounts(cleanedBanks);
      await showSuccessToast('Pengaturan toko berhasil disimpan');
    } catch (err) {
      await showErrorAlert(
        'Gagal Menyimpan Pengaturan',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell title="Pengaturan" requiredPermission="settings.manage">
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-xl font-bold text-[#18261B] md:text-2xl">
              Pengaturan Toko
            </h1>
            <p className="text-xs text-[#5A6D5E] sm:text-sm">
              Kelola identitas SegarLokal.id, rekening bank pembayaran, kontak, dan ongkir dasar
            </p>
          </div>
          <button
            type="submit"
            disabled={saving || !loaded}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#2E7D32] px-5 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#246628] disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>

        {!loaded ? (
          <div className="space-y-4">
            <div className="h-44 animate-pulse rounded-2xl border border-[#E3ECE4] bg-white" />
            <div className="h-44 animate-pulse rounded-2xl border border-[#E3ECE4] bg-white" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Identitas & Operasional */}
            <div className="space-y-5 lg:col-span-5">
              <section className="rounded-2xl border border-[#E3ECE4] bg-white p-5 shadow-xs">
                <h2 className="font-heading text-base font-bold text-[#18261B]">
                  Identitas &amp; Kontak
                </h2>

                <div className="mt-4 flex items-center gap-4 rounded-2xl border border-[#E3ECE4] bg-[#F7FAF7] p-3.5">
                  <Image
                    src="/segar-lokal.jpeg"
                    alt="SegarLokal.id"
                    width={96}
                    height={40}
                    className="h-10 w-auto rounded-lg bg-white object-contain p-1"
                  />
                  <div className="text-xs text-[#5A6D5E]">
                    <p className="font-bold text-[#18261B]">Logo Resmi Aktif</p>
                    <p>segar-lokal.jpeg</p>
                  </div>
                </div>

                <div className="mt-4 space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                      Nama Toko / Brand
                    </label>
                    <input
                      type="text"
                      required
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                      Zona Waktu Operasional
                    </label>
                    <select
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                    >
                      <option value="Asia/Jakarta">WIB — Asia/Jakarta</option>
                      <option value="Asia/Makassar">WITA — Asia/Makassar</option>
                      <option value="Asia/Jayapura">WIT — Asia/Jayapura</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                      No. WhatsApp / Telepon Toko
                    </label>
                    <input
                      type="tel"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="08xxxxxxxxxx"
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 font-mono text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                      Email Resmi Toko
                    </label>
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="admin@segarlokal.id"
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                    />
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-[#E3ECE4] bg-white p-5 shadow-xs">
                <h2 className="font-heading text-base font-bold text-[#18261B]">
                  Operasional &amp; Ongkir Dasar
                </h2>
                <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                      Ongkir Dasar (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={shippingFlatRate}
                      onChange={(e) => setShippingFlatRate(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 font-mono text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                      Batas Bayar (Jam)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={paymentDeadlineHours}
                      onChange={(e) => setPaymentDeadlineHours(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 font-mono text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                    />
                  </div>
                </div>
              </section>
            </div>

            {/* Right: Rekening Bank Tujuan (Synced to Add Payment) */}
            <div className="lg:col-span-7">
              <section className="rounded-2xl border border-[#E3ECE4] bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-heading text-base font-bold text-[#18261B]">
                      Rekening Bank Tujuan
                    </h2>
                    <p className="mt-0.5 text-xs text-[#5A6D5E]">
                      Data bank di sini menjadi daftar resmi pada dropdown{' '}
                      <strong>Add Payment</strong> (wajib bukti transfer).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addBankRow}
                    className="rounded-xl bg-[#EDF7EE] px-3.5 py-2 text-xs font-bold text-[#2E7D32] hover:bg-[#DCEFD9]"
                  >
                    + Tambah Bank
                  </button>
                </div>

                <div className="mt-4 space-y-3">
                  {bankAccounts.map((bank, idx) => (
                    <div
                      key={idx}
                      className="space-y-3 rounded-2xl border border-[#E3ECE4] bg-[#F7FAF7] p-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#2E7D32]">
                          Rekening #{idx + 1}
                        </span>
                        {bankAccounts.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeBankRow(idx)}
                            className="text-xs font-bold text-[#DC2626] hover:underline"
                          >
                            Hapus
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <label className="block text-[11px] font-bold uppercase text-[#5A6D5E]">
                            Nama Bank *
                          </label>
                          <input
                            type="text"
                            required
                            value={bank.bank_name}
                            onChange={(e) =>
                              updateBankRow(idx, { bank_name: e.target.value })
                            }
                            placeholder="BCA / Mandiri / BRI"
                            className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase text-[#5A6D5E]">
                            No. Rekening *
                          </label>
                          <input
                            type="text"
                            required
                            value={bank.account_number}
                            onChange={(e) =>
                              updateBankRow(idx, {
                                account_number: e.target.value,
                              })
                            }
                            placeholder="1234567890"
                            className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3 font-mono text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase text-[#5A6D5E]">
                            Atas Nama
                          </label>
                          <input
                            type="text"
                            value={bank.account_holder}
                            onChange={(e) =>
                              updateBankRow(idx, {
                                account_holder: e.target.value,
                              })
                            }
                            placeholder="PT Segar Lokal Indonesia"
                            className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex justify-end border-t border-[#EDF2EE] pt-4">
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[46px] w-full rounded-xl bg-[#2E7D32] px-6 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#246628] disabled:opacity-60 sm:w-auto"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
                  </button>
                </div>
              </section>
            </div>
          </div>
        )}
      </form>
    </AdminShell>
  );
}
