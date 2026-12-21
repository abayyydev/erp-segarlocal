'use client';

import { useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { fetchMe } from '@/lib/auth';

export default function HomeRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    fetchMe().then((auth) => {
      if (cancelled) return;
      if (auth && (auth.user.role === 'admin' || auth.user.role === 'staff')) {
        router.replace('/dashboard');
      } else {
        router.replace('/login');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7FAF7] px-4">
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-[#E3ECE4] bg-white px-8 py-7 shadow-sm">
        <Image
          src="/segar-lokal.jpeg"
          alt="SegarLokal.id"
          width={140}
          height={56}
          priority
          className="h-14 w-auto object-contain"
        />
        <div className="flex items-center gap-2.5 text-sm font-medium text-[#5A6D5E]">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#2E7D32] border-t-transparent" />
          Memuat Admin Panel SegarLokal.id...
        </div>
      </div>
    </div>
  );
}
