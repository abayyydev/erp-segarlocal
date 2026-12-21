'use client';

import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import GreenSheetModal from '@/components/GreenSheetModal';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { formatRupiah } from '@/lib/format';
import { showErrorAlert, showSuccessToast } from '@/lib/swal';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export interface BankAccountOption {
  bank_name: string;
  account_number: string;
  account_holder?: string;
}

export interface AddPaymentTarget {
  id: number;
  order_number: string;
  customer_name: string;
  grand_total: number;
  paid_amount: number;
  remaining_amount: number;
}

interface AddPaymentModalProps {
  target: AddPaymentTarget | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function AddPaymentModal({
  target,
  onClose,
  onSaved,
}: AddPaymentModalProps) {
  const [banks, setBanks] = useState<BankAccountOption[]>([]);
  const [loadedBanks, setLoadedBanks] = useState(false);

  const [selectedBankIdx, setSelectedBankIdx] = useState('');
  const [amount, setAmount] = useState(
    target ? String(target.remaining_amount) : ''
  );
  const [note, setNote] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiRequest<BankAccountOption[]>('/admin/payments/banks', {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (cancelled) return;
        const list = res.data || [];
        setBanks(list);
        if (list.length === 1) {
          setSelectedBankIdx('0');
        }
        setLoadedBanks(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadedBanks(true);
        showErrorAlert(
          'Gagal Memuat Data Bank',
          err instanceof Error ? err.message : 'Tidak dapat memuat daftar bank dari database.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!target) return null;

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    if (!file) {
      setProofFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showErrorAlert('File Terlalu Besar', 'Maksimal ukuran bukti transfer adalah 5 MB.');
      e.target.value = '';
      setProofFile(null);
      return;
    }
    setProofFile(file);
    if (file.type.startsWith('image/')) {
      setPreviewUrl(URL.createObjectURL(file));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!target) return;

    const bank = selectedBankIdx !== '' ? banks[Number(selectedBankIdx)] : null;
    if (!bank) {
      await showErrorAlert(
        'Rekening Bank Wajib Dipilih',
        'Pilih rekening bank tujuan yang terdaftar di database.'
      );
      return;
    }

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      await showErrorAlert('Nominal Tidak Valid', 'Masukkan nominal pembayaran lebih dari 0.');
      return;
    }
    if (numAmount > target.remaining_amount) {
      await showErrorAlert(
        'Nominal Melebihi Sisa Tagihan',
        `Maksimal pembayaran untuk faktur ini adalah ${formatRupiah(target.remaining_amount)}.`
      );
      return;
    }

    if (!proofFile) {
      await showErrorAlert(
        'Bukti Transfer Wajib Diunggah',
        'Setiap pencatatan pembayaran wajib melampirkan file bukti transfer (JPG/PNG/WEBP/PDF).'
      );
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('order_id', String(target.id));
      formData.append('bank_name', bank.bank_name);
      formData.append('bank_account_number', bank.account_number);
      formData.append('amount', String(numAmount));
      if (note.trim()) formData.append('note', note.trim());
      formData.append('proof', proofFile);

      const res = await fetch(`${API_BASE_URL}/admin/payments`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: formData,
      });
      const payload = (await res.json()) as {
        success: boolean;
        message?: string;
        data?: { payment_status: string; remaining_amount: number };
      };
      if (!res.ok) {
        throw new Error(payload.message || 'Gagal mencatat pembayaran');
      }

      const isLunas = payload.data?.payment_status === 'paid';
      await showSuccessToast(
        isLunas
          ? 'Pembayaran dicatat — Faktur LUNAS'
          : `Pembayaran TOP dicatat (Sisa ${formatRupiah(payload.data?.remaining_amount ?? 0)})`
      );
      onSaved();
      onClose();
    } catch (err) {
      await showErrorAlert(
        'Gagal Mencatat Pembayaran',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <GreenSheetModal
      open={true}
      onClose={onClose}
      title={`Add Payment — ${target.order_number}`}
      subtitle={`Mitra: ${target.customer_name}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Tagihan Summary */}
        <div className="space-y-1.5 rounded-2xl border border-[#E3ECE4] bg-[#F7FAF7] p-4 text-sm">
          <div className="flex justify-between text-[#5A6D5E]">
            <span>Total Tagihan</span>
            <span className="font-semibold text-[#18261B]">
              {formatRupiah(target.grand_total)}
            </span>
          </div>
          <div className="flex justify-between text-[#5A6D5E]">
            <span>Sudah Dibayar</span>
            <span className="font-semibold text-[#2E7D32]">
              {formatRupiah(target.paid_amount)}
            </span>
          </div>
          <div className="flex justify-between border-t border-[#E3ECE4] pt-2 font-heading text-base font-bold text-[#DC2626]">
            <span>Sisa Tagihan</span>
            <span>{formatRupiah(target.remaining_amount)}</span>
          </div>
        </div>

        {/* Bank dari Database */}
        <div>
          <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
            Rekening Bank Tujuan (Database) *
          </label>
          {!loadedBanks ? (
            <div className="mt-1.5 h-11 animate-pulse rounded-xl bg-[#F7FAF7]" />
          ) : banks.length === 0 ? (
            <div className="mt-1.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-[#DC2626]">
              Belum ada rekening bank terdaftar di database. Tambahkan rekening terlebih dahulu di menu <strong>Pengaturan</strong>.
            </div>
          ) : (
            <select
              required
              value={selectedBankIdx}
              onChange={(e) => setSelectedBankIdx(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
            >
              <option value="">-- Pilih Rekening Bank --</option>
              {banks.map((b, idx) => (
                <option key={`${b.bank_name}-${b.account_number}-${idx}`} value={idx}>
                  {b.bank_name} — {b.account_number}
                  {b.account_holder ? ` (a.n. ${b.account_holder})` : ''}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Nominal Pembayaran (supports partial TOP or full) */}
        <div>
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
              Nominal Dibayar (Rp) *
            </label>
            <button
              type="button"
              onClick={() => setAmount(String(target.remaining_amount))}
              className="text-xs font-bold text-[#2E7D32] hover:underline"
            >
              Bayar Penuh
            </button>
          </div>
          <input
            type="number"
            min={1}
            max={target.remaining_amount}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 font-mono text-sm font-bold text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-[#5A6D5E]">
            Bisa isi sebagian (cicilan/DP TOP) atau langsung lunas sesuai sisa tagihan.
          </p>
        </div>

        {/* Bukti Transfer WAJIB */}
        <div>
          <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
            Bukti Transfer (Wajib) *
          </label>
          <input
            type="file"
            required
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={handleFileChange}
            className="mt-1.5 block w-full rounded-xl border border-[#E3ECE4] bg-[#F7FAF7] px-3 py-2.5 text-xs text-[#18261B] file:mr-3 file:rounded-lg file:border-0 file:bg-[#2E7D32] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white hover:file:bg-[#246628]"
          />
          <p className="mt-1 text-[11px] text-[#5A6D5E]">
            Format JPG, PNG, WEBP, atau PDF (maks. 5 MB).
          </p>

          {previewUrl && (
            <div className="mt-2.5 overflow-hidden rounded-xl border border-[#E3ECE4] bg-[#F7FAF7] p-2 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Preview bukti transfer"
                loading="lazy"
                className="mx-auto max-h-44 rounded-lg object-contain"
              />
            </div>
          )}
          {proofFile && !previewUrl && (
            <p className="mt-2 rounded-xl bg-[#EDF7EE] px-3 py-2 text-xs font-semibold text-[#2E7D32]">
              File terpilih: {proofFile.name}
            </p>
          )}
        </div>

        {/* Catatan */}
        <div>
          <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
            Catatan Pembayaran (Opsional)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Mis. Pelunasan TOP termin 1"
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={saving || banks.length === 0}
          className="min-h-[46px] w-full rounded-xl bg-[#2E7D32] px-4 py-3 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#246628] disabled:opacity-60"
        >
          {saving ? 'Mengunggah & Menyimpan...' : 'Simpan Pembayaran'}
        </button>
      </form>
    </GreenSheetModal>
  );
}
