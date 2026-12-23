'use client';

import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { confirmAction, showErrorAlert, showSuccessToast } from '@/lib/swal';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

interface BankAccount {
  bank_name: string;
  account_number: string;
  account_holder: string;
}

interface StoreSettingsData {
  store_name: string;
  store_timezone: string;
  store_address: string;
  shipping_flat_rate: number;
  payment_deadline_hours: number;
  allow_voucher_membership_stack: boolean;
  bank_accounts: BankAccount[];
  store_contact_phone: string;
  store_contact_email: string;
  store_logo_url: string;
  invoice_signature_url: string;
}

export default function PengaturanPage() {
  const [storeName, setStoreName] = useState('SegarLokal.id');
  const [timezone, setTimezone] = useState('Asia/Jakarta');
  const [storeAddress, setStoreAddress] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [shippingFlatRate, setShippingFlatRate] = useState('0');
  const [paymentDeadlineHours, setPaymentDeadlineHours] = useState('24');
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);

  // Logo & TTD Invoice uploads
  const [existingLogoUrl, setExistingLogoUrl] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  const [existingSigUrl, setExistingSigUrl] = useState('');
  const [sigFile, setSigFile] = useState<File | null>(null);
  const [sigPreview, setSigPreview] = useState<string | null>(null);
  const [removeSig, setRemoveSig] = useState(false);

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
          setStoreAddress(d.store_address || '');
          setContactPhone(d.store_contact_phone || '');
          setContactEmail(d.store_contact_email || '');
          setShippingFlatRate(String(d.shipping_flat_rate ?? 0));
          setPaymentDeadlineHours(String(d.payment_deadline_hours ?? 24));
          setExistingLogoUrl(d.store_logo_url || '');
          setExistingSigUrl(d.invoice_signature_url || '');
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

  useEffect(() => {
    return () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
      if (sigPreview) URL.revokeObjectURL(sigPreview);
    };
  }, [logoPreview, sigPreview]);

  function handleLogoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    if (logoPreview) {
      URL.revokeObjectURL(logoPreview);
      setLogoPreview(null);
    }
    if (!file) {
      setLogoFile(null);
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showErrorAlert('File Logo Terlalu Besar', 'Maksimal ukuran file logo adalah 2 MB.');
      e.target.value = '';
      return;
    }
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  }

  function handleSigChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    if (sigPreview) {
      URL.revokeObjectURL(sigPreview);
      setSigPreview(null);
    }
    if (!file) {
      setSigFile(null);
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showErrorAlert('File TTD Terlalu Besar', 'Maksimal ukuran file tanda tangan adalah 2 MB.');
      e.target.value = '';
      return;
    }
    setRemoveSig(false);
    setSigFile(file);
    setSigPreview(URL.createObjectURL(file));
  }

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
      text: 'Perubahan identitas, logo, TTD invoice, dan rekening bank akan langsung diterapkan.',
      confirmText: 'Ya, Simpan',
    });
    if (!ok) return;

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('store_name', storeName.trim() || 'SegarLokal.id');
      formData.append('store_timezone', timezone);
      formData.append('store_address', storeAddress.trim());
      formData.append('store_contact_phone', contactPhone.trim());
      formData.append('store_contact_email', contactEmail.trim());
      formData.append(
        'shipping_flat_rate',
        String(Math.max(0, Number(shippingFlatRate) || 0))
      );
      formData.append(
        'payment_deadline_hours',
        String(Math.max(1, Number(paymentDeadlineHours) || 24))
      );
      formData.append('allow_voucher_membership_stack', 'false');
      formData.append('bank_accounts', JSON.stringify(cleanedBanks));
      if (removeSig) formData.append('remove_invoice_signature', 'true');
      if (logoFile) formData.append('store_logo', logoFile);
      if (sigFile) formData.append('invoice_signature', sigFile);

      const res = await fetch(`${API_BASE_URL}/admin/settings`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: formData,
      });
      const payload = (await res.json()) as {
        success: boolean;
        message?: string;
        data?: StoreSettingsData;
      };
      if (!res.ok) {
        throw new Error(payload.message || 'Gagal menyimpan pengaturan');
      }

      if (payload.data) {
        setExistingLogoUrl(payload.data.store_logo_url || '');
        setExistingSigUrl(payload.data.invoice_signature_url || '');
      }
      setLogoFile(null);
      setSigFile(null);
      setRemoveSig(false);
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

  const displayedLogo =
    logoPreview ||
    (existingLogoUrl ? `${BACKEND_ORIGIN}${existingLogoUrl}` : '/segar-lokal.jpeg');

  const displayedSig = removeSig
    ? null
    : sigPreview || (existingSigUrl ? `${BACKEND_ORIGIN}${existingSigUrl}` : null);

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
              Kelola identitas, logo toko, tanda tangan (TTD) invoice, rekening bank, dan ongkir dasar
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
            {/* Left: Identitas, Logo & TTD Invoice */}
            <div className="space-y-5 lg:col-span-5">
              <section className="rounded-2xl border border-[#E3ECE4] bg-white p-5 shadow-xs">
                <h2 className="font-heading text-base font-bold text-[#18261B]">
                  Identitas, Logo &amp; Kontak
                </h2>

                {/* Upload / Ubah Logo Toko */}
                <div className="mt-4 rounded-2xl border border-[#E3ECE4] bg-[#F7FAF7] p-4">
                  <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                    Logo Toko (Invoice &amp; Brand)
                  </label>
                  <div className="mt-2.5 flex items-center gap-3.5">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E3ECE4] bg-white p-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={displayedLogo}
                        alt="Logo Toko"
                        loading="lazy"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleLogoChange}
                        className="block w-full rounded-xl border border-[#E3ECE4] bg-white px-2.5 py-2 text-xs text-[#18261B] file:mr-2.5 file:rounded-lg file:border-0 file:bg-[#2E7D32] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white hover:file:bg-[#246628]"
                      />
                      <p className="mt-1 text-[11px] text-[#5A6D5E]">
                        JPG / PNG / WEBP (maks. 2 MB)
                      </p>
                    </div>
                  </div>
                </div>

                {/* Upload TTD Invoice */}
                <div className="mt-3.5 rounded-2xl border border-[#E3ECE4] bg-[#F7FAF7] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                      Tanda Tangan (TTD) Invoice
                    </label>
                    {displayedSig && (
                      <button
                        type="button"
                        onClick={() => {
                          setSigFile(null);
                          setSigPreview(null);
                          setRemoveSig(true);
                        }}
                        className="text-[11px] font-bold text-[#DC2626] hover:underline"
                      >
                        Hapus TTD
                      </button>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#5A6D5E]">
                    Muncul otomatis di bagian <strong>Authorized by</strong> saat cetak invoice. Disarankan PNG transparan.
                  </p>

                  {displayedSig && (
                    <div className="mt-2.5 flex h-20 items-center justify-center rounded-xl border border-[#E3ECE4] bg-white p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={displayedSig}
                        alt="Preview TTD Invoice"
                        loading="lazy"
                        className="max-h-16 w-auto object-contain"
                      />
                    </div>
                  )}

                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleSigChange}
                    className="mt-2.5 block w-full rounded-xl border border-[#E3ECE4] bg-white px-2.5 py-2 text-xs text-[#18261B] file:mr-2.5 file:rounded-lg file:border-0 file:bg-[#2E7D32] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white hover:file:bg-[#246628]"
                  />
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
                      Alamat Toko (Header Invoice)
                    </label>
                    <textarea
                      rows={2}
                      value={storeAddress}
                      onChange={(e) => setStoreAddress(e.target.value)}
                      placeholder="Almira Andalusia No.25, Kec. Ciomas, Kab. Bogor, Jawa Barat 16610"
                      className="mt-1.5 w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 py-2.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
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
                      placeholder="082111695640"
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
                      placeholder="segarlokal.id@gmail.com"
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

            {/* Right: Rekening Bank Tujuan (Synced to Add Payment & Invoice) */}
            <div className="lg:col-span-7">
              <section className="rounded-2xl border border-[#E3ECE4] bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-heading text-base font-bold text-[#18261B]">
                      Rekening Bank Tujuan
                    </h2>
                    <p className="mt-0.5 text-xs text-[#5A6D5E]">
                      Otomatis muncul di dropdown <strong>Add Payment</strong> dan bagian{' '}
                      <strong>Payment Instructions</strong> saat cetak invoice.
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
                            placeholder="Bank BSI / BCA"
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
                            placeholder="7370868705"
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
                            placeholder="Astri Kartika Sari"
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
