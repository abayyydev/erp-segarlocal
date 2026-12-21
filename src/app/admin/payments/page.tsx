'use client';

import { useEffect, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { formatRupiah } from '@/lib/format';
import { confirmAction, showErrorAlert, showSuccessToast } from '@/lib/swal';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

interface AdminPaymentRow {
  id: number;
  order_id: number;
  order_number: string;
  customer_name: string;
  customer_email: string;
  amount: number;
  status: string;
  submitted_at: string | null;
  rejection_note: string | null;
}

export default function AdminPaymentsPage() {
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('pending_verification');
  const [payments, setPayments] = useState<AdminPaymentRow[]>([]);
  const [rejectionNotes, setRejectionNotes] = useState<Record<number, string>>(
    {}
  );
  const [busyId, setBusyId] = useState<number | null>(null);

  async function reloadList(filter: string) {
    const res = await apiRequest<AdminPaymentRow[]>(
      `/admin/payments?status=${encodeURIComponent(filter)}`,
      { headers: getAuthHeaders() }
    );
    setPayments(res.data || []);
  }

  useEffect(() => {
    let cancelled = false;
    apiRequest<AdminPaymentRow[]>(
      `/admin/payments?status=${encodeURIComponent(statusFilter)}`,
      { headers: getAuthHeaders() }
    )
      .then((res) => {
        if (!cancelled) setPayments(res.data || []);
      })
      .catch((err) => {
        if (!cancelled) {
          showErrorAlert(
            'Gagal memuat daftar pembayaran',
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
  }, [statusFilter]);

  async function handleVerify(
    paymentId: number,
    decision: 'approve' | 'reject'
  ) {
    const note = (rejectionNotes[paymentId] || '').trim();
    if (decision === 'reject' && note.length < 3) {
      await showErrorAlert(
        'Catatan Wajib Diisi',
        'Alasan penolakan wajib diisi minimal 3 karakter.'
      );
      return;
    }

    const ok = await confirmAction({
      title:
        decision === 'approve' ? 'Setujui Pembayaran?' : 'Tolak Pembayaran?',
      text:
        decision === 'approve'
          ? 'Status pembayaran akan berubah menjadi paid dan pesanan dikonfirmasi.'
          : `Pembayaran akan ditolak dengan alasan: "${note}".`,
      confirmText: decision === 'approve' ? 'Ya, Setujui' : 'Ya, Tolak',
    });
    if (!ok) return;

    setBusyId(paymentId);
    try {
      await apiRequest(`/admin/payments/${paymentId}/verify`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          decision,
          rejection_note: decision === 'reject' ? note : undefined,
        }),
      });
      await reloadList(statusFilter);
      await showSuccessToast(
        decision === 'approve' ? 'Pembayaran disetujui' : 'Pembayaran ditolak'
      );
    } catch (err) {
      await showErrorAlert(
        'Gagal memverifikasi pembayaran',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleOpenProof(paymentId: number) {
    try {
      const res = await fetch(`${API_BASE_URL}/payments/${paymentId}/proof`, {
        headers: getAuthHeaders(),
      });
      if (!res.ok) throw new Error('Gagal membuka file bukti');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      await showErrorAlert(
        'Gagal membuka bukti transfer',
        err instanceof Error ? err.message : undefined
      );
    }
  }

  return (
    <AdminShell
      title="Verifikasi Pembayaran"
      requiredPermission="payments.verify"
    >
      <div className="mb-5 flex flex-wrap gap-2">
        {[
          { key: 'pending_verification', label: 'Menunggu Verifikasi' },
          { key: 'paid', label: 'Disetujui (Paid)' },
          { key: 'rejected', label: 'Ditolak' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
              statusFilter === tab.key
                ? 'bg-[#22C55E] font-semibold text-[#08120B]'
                : 'border border-[#263329] bg-[#161E18] text-[#94A398] hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-[#94A398]">Memuat pembayaran...</p>
      ) : payments.length === 0 ? (
        <div className="rounded-2xl border border-[#263329] bg-[#161E18] p-6 text-sm text-[#94A398]">
          Tidak ada data pembayaran untuk status ini.
        </div>
      ) : (
        <div className="space-y-4">
          {payments.map((pay) => (
            <div
              key={pay.id}
              className="rounded-2xl border border-[#263329] bg-[#161E18] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-mono font-bold text-[#22C55E]">
                    {pay.order_number} — {formatRupiah(pay.amount)}
                  </p>
                  <p className="mt-0.5 text-xs text-[#94A398]">
                    {pay.customer_name} ({pay.customer_email}) • Status:{' '}
                    <strong className="text-white">{pay.status}</strong>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenProof(pay.id)}
                  className="rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-1.5 text-xs font-medium text-[#22C55E] hover:bg-[#202B22]"
                >
                  Lihat Bukti Transfer
                </button>
              </div>

              {pay.status === 'pending_verification' && (
                <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#263329] pt-3">
                  <input
                    type="text"
                    placeholder="Catatan penolakan (wajib jika ditolak)"
                    value={rejectionNotes[pay.id] || ''}
                    onChange={(e) =>
                      setRejectionNotes((prev) => ({
                        ...prev,
                        [pay.id]: e.target.value,
                      }))
                    }
                    className="flex-1 rounded-lg border border-[#263329] bg-[#0E1410] px-3 py-1.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    disabled={busyId === pay.id}
                    onClick={() => handleVerify(pay.id, 'approve')}
                    className="rounded-lg bg-[#22C55E] px-3.5 py-1.5 text-xs font-semibold text-[#08120B] disabled:opacity-50"
                  >
                    Setujui
                  </button>
                  <button
                    type="button"
                    disabled={busyId === pay.id}
                    onClick={() => handleVerify(pay.id, 'reject')}
                    className="rounded-lg bg-[#FF453A] px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    Tolak
                  </button>
                </div>
              )}

              {pay.rejection_note && (
                <p className="mt-2 text-xs text-[#FF453A]">
                  Catatan penolakan: {pay.rejection_note}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </AdminShell>
  );
}
