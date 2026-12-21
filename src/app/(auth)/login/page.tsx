'use client';

import { FormEvent, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { apiRequest } from '@/lib/api';
import { AuthPayload, setToken } from '@/lib/auth';
import { showErrorAlert, showSuccessToast } from '@/lib/swal';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (!email.trim() || !password) {
      await showErrorAlert(
        'Data belum lengkap',
        'Email dan password wajib diisi.'
      );
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest<AuthPayload>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const role = res.data?.user.role;
      if (role !== 'admin' && role !== 'staff') {
        await showErrorAlert(
          'Akses Ditolak',
          'Halaman ini khusus untuk akun Admin atau Karyawan SegarLokal.id.'
        );
        return;
      }

      if (res.data?.token) {
        setToken(res.data.token);
      }

      await showSuccessToast(`Selamat datang, ${res.data?.user.name}`);
      router.replace('/dashboard');
    } catch (err) {
      await showErrorAlert(
        'Login Gagal',
        err instanceof Error ? err.message : 'Periksa kembali email dan password Anda.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7FAF7] px-4 py-10">
      <main className="w-full max-w-md rounded-3xl border border-[#E3ECE4] bg-white p-7 shadow-sm sm:p-9">
        <div className="flex flex-col items-center text-center">
          <Image
            src="/segar-lokal.jpeg"
            alt="SegarLokal.id"
            width={160}
            height={64}
            priority
            className="h-16 w-auto object-contain"
          />
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#EDF7EE] px-3 py-1 text-xs font-semibold text-[#2E7D32]">
            <span className="h-2 w-2 rounded-full bg-[#52B748]" />
            Admin Panel Operasional
          </span>
          <h1 className="mt-3 font-heading text-2xl font-bold text-[#18261B]">
            Masuk ke Akun Anda
          </h1>
          <p className="mt-1 text-sm text-[#5A6D5E]">
            Gunakan akun Admin atau Karyawan SegarLokal.id
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-semibold text-[#18261B]"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#E3ECE4] bg-white px-4 py-2.5 text-sm text-[#18261B] transition-colors placeholder:text-[#9AA99D] focus:border-[#2E7D32] focus:outline-none focus:ring-2 focus:ring-[#2E7D32]/15"
              placeholder="admin@segarlokal.id"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-semibold text-[#18261B]"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#E3ECE4] bg-white px-4 py-2.5 pr-16 text-sm text-[#18261B] transition-colors placeholder:text-[#9AA99D] focus:border-[#2E7D32] focus:outline-none focus:ring-2 focus:ring-[#2E7D32]/15"
                placeholder="Masukkan password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-[#2E7D32] hover:bg-[#EDF7EE]"
              >
                {showPassword ? 'Tutup' : 'Lihat'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#2E7D32] px-4 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#246628] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading && (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            )}
            {loading ? 'Memproses...' : 'Masuk ke Dashboard'}
          </button>
        </form>
      </main>

      <p className="mt-6 text-center text-xs text-[#5A6D5E]">
        © 2026 <strong className="text-[#2E7D32]">SegarLokal.id</strong> • Khusus Pengguna Internal
      </p>
    </div>
  );
}
