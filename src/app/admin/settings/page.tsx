'use client';

import { FormEvent, useEffect, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { showErrorAlert, showSuccessToast } from '@/lib/swal';

interface BankAccount {
  bank_name: string;
  account_number: string;
  account_holder: string;
}

interface StoreSettings {
  store_name: string;
  store_timezone: string;
  shipping_flat_rate: number;
  payment_deadline_hours: number;
  allow_voucher_membership_stack: boolean;
  bank_accounts: BankAccount[];
  store_contact_phone: string;
  store_contact_email: string;
}

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [storeName, setStoreName] = useState('FreshMarket');
  const [timezone, setTimezone] = useState('Asia/Jakarta');
  const [shippingRate, setShippingRate] = useState('10000');
  const [deadlineHours, setDeadlineHours] = useState('24');
  const [allowStack, setAllowStack] = useState(false);
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [bankName, setBankName] = useState('BCA');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolder, setAccountHolder] = useState('');

  useEffect(() => {
    let cancelled = false;
    apiRequest<StoreSettings>('/admin/settings', { headers: getAuthHeaders() })
      .then((res) => {
        if (cancelled || !res.data) return;
        const d = res.data;
        setStoreName(d.store_name);
        setTimezone(d.store_timezone);
        setShippingRate(String(d.shipping_flat_rate));
        setDeadlineHours(String(d.payment_deadline_hours));
        setAllowStack(d.allow_voucher_membership_stack);
        setContactPhone(d.store_contact_phone);
        setContactEmail(d.store_contact_email);
        if (d.bank_accounts[0]) {
          setBankName(d.bank_accounts[0].bank_name);
          setAccountNumber(d.bank_accounts[0].account_number);
          setAccountHolder(d.bank_accounts[0].account_holder);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          showErrorAlert(
            'Gagal memuat pengaturan',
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

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/admin/settings', {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          store_name: storeName.trim(),
          store_timezone: timezone,
          shipping_flat_rate: Number(shippingRate),
          payment_deadline_hours: Number(deadlineHours),
          allow_voucher_membership_stack: allowStack,
          store_contact_phone: contactPhone.trim(),
          store_contact_email: contactEmail.trim(),
          bank_accounts: [
            {
              bank_name: bankName.trim(),
              account_number: accountNumber.trim(),
              account_holder: accountHolder.trim(),
            },
          ],
        }),
      });
      await showSuccessToast('Pengaturan toko berhasil disimpan');
    } catch (err) {
      await showErrorAlert(
        'Gagal menyimpan pengaturan',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell title="Pengaturan Toko" requiredPermission="settings.manage">

      {loading ? (
        <p className="text-sm text-[#94A398]">Memuat pengaturan...</p>
      ) : (
        <form
          onSubmit={handleSave}
          className="space-y-6 rounded-2xl border border-[#263329] bg-[#161E18] p-5"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#94A398]">
                Nama Toko
              </label>
              <input
                type="text"
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A398]">
                Zona Waktu Operasional
              </label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
              >
                <option value="Asia/Jakarta">Asia/Jakarta (WIB)</option>
                <option value="Asia/Makassar">Asia/Makassar (WITA)</option>
                <option value="Asia/Jayapura">Asia/Jayapura (WIT)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A398]">
                Ongkos Kirim Dasar (Rp)
              </label>
              <input
                type="number"
                min={0}
                value={shippingRate}
                onChange={(e) => setShippingRate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A398]">
                Batas Waktu Pembayaran (Jam)
              </label>
              <input
                type="number"
                min={1}
                value={deadlineHours}
                onChange={(e) => setDeadlineHours(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A398]">
                Nomor Kontak / WhatsApp Toko
              </label>
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A398]">
                Email Kontak Toko
              </label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-white">
            <input
              type="checkbox"
              checked={allowStack}
              onChange={(e) => setAllowStack(e.target.checked)}
              className="accent-[#22C55E]"
            />
            Izinkan penggabungan diskon Voucher + diskon Membership
          </label>

          <div className="border-t border-[#263329] pt-4">
            <h2 className="text-sm font-semibold text-white">
              Rekening Bank Tujuan Transfer
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                placeholder="Nama Bank (mis. BCA)"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
              />
              <input
                type="text"
                placeholder="Nomor Rekening"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                className="rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 font-mono text-sm text-white"
              />
              <input
                type="text"
                placeholder="Atas Nama"
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                className="rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#22C55E] px-5 py-2.5 text-sm font-semibold text-[#08120B] disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </form>
      )}
    </AdminShell>
  );
}
