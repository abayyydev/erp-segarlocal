'use client';

import { Suspense } from 'react';
import { useParams } from 'next/navigation';
import CustomerFormPage from '@/components/pelanggan/CustomerFormPage';

function PelangganEditContent() {
  const params = useParams<{ id: string }>();
  const id = Number(params?.id);
  return (
    <CustomerFormPage
      customerId={Number.isInteger(id) && id > 0 ? id : undefined}
    />
  );
}

export default function PelangganEditPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F7FAF7] text-sm text-[#5A6D5E]">
          Memuat form edit pelanggan...
        </div>
      }
    >
      <PelangganEditContent />
    </Suspense>
  );
}
