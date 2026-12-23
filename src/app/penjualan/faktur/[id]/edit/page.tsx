'use client';

import { Suspense } from 'react';
import { useParams } from 'next/navigation';
import FakturFormPage from '@/components/penjualan/FakturFormPage';

function EditFakturContent() {
  const params = useParams<{ id: string }>();
  const id = Number(params?.id);
  return (
    <FakturFormPage orderId={Number.isInteger(id) && id > 0 ? id : undefined} />
  );
}

export default function EditFakturPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F7FAF7] text-sm text-[#5A6D5E]">
          Memuat form edit faktur...
        </div>
      }
    >
      <EditFakturContent />
    </Suspense>
  );
}
