export const ORDER_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  pending: {
    label: 'Menunggu',
    className: 'bg-[#F3F6F4] text-[#5A6D5E] border-[#DCE5DD]',
  },
  confirmed: {
    label: 'Terkonfirmasi',
    className: 'bg-[#EDF7EE] text-[#2E7D32] border-[#CBE6CD]',
  },
  processing: {
    label: 'Dikemas',
    className: 'bg-[#E5F4E7] text-[#246628] border-[#B9DFBC]',
  },
  shipped: {
    label: 'Dikirim',
    className: 'bg-[#2E7D32]/12 text-[#1F5C23] border-[#2E7D32]/25',
  },
  completed: {
    label: 'Selesai',
    className: 'bg-[#2E7D32] text-white border-[#2E7D32]',
  },
  cancelled: {
    label: 'Dibatalkan',
    className: 'bg-red-50 text-[#DC2626] border-red-200',
  },
};

export const PAYMENT_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  unpaid: {
    label: 'Belum Bayar',
    className: 'bg-[#F3F6F4] text-[#5A6D5E] border-[#DCE5DD]',
  },
  pending_verification: {
    label: 'Menunggu Verifikasi',
    className: 'bg-[#EDF7EE] text-[#2E7D32] border-[#2E7D32]/30',
  },
  paid: {
    label: 'Lunas',
    className: 'bg-[#2E7D32] text-white border-[#2E7D32]',
  },
  rejected: {
    label: 'Ditolak',
    className: 'bg-red-50 text-[#DC2626] border-red-200',
  },
  refunded: {
    label: 'Refund',
    className: 'bg-[#F3F6F4] text-[#5A6D5E] border-[#DCE5DD]',
  },
};

export function formatDateTimeId(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
