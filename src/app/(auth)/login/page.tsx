'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiRequest } from '@/lib/api';
import { AuthPayload, setToken } from '@/lib/auth';
import { showErrorAlert, showSuccessToast } from '@/lib/swal';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

interface OtpRequestResponse {
  phone_masked: string;
  expires_in_seconds: number;
  cooldown_seconds: number;
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpStep, setOtpStep] = useState<'phone' | 'verify'>('phone');
  const [phoneMasked, setPhoneMasked] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [storeLogoUrl, setStoreLogoUrl] = useState('/segar-lokal.jpeg');

  useEffect(() => {
    let cancelled = false;
    apiRequest<{ store_logo_url?: string }>('/store/branding')
      .then((res) => {
        if (!cancelled && res.data?.store_logo_url) {
          setStoreLogoUrl(`${BACKEND_ORIGIN}${res.data.store_logo_url}`);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function handleRequestOtp(e?: FormEvent) {
    if (e) e.preventDefault();

    const cleaned = phone.trim();
    if (cleaned.replace(/\D/g, '').length < 9) {
      await showErrorAlert(
        'Nomor WhatsApp tidak valid',
        'Masukkan nomor WhatsApp yang terdaftar pada akun Admin/Karyawan.'
      );
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest<OtpRequestResponse>('/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ phone: cleaned }),
      });

      setPhoneMasked(res.data?.phone_masked || cleaned);
      setCooldown(res.data?.cooldown_seconds || 60);
      setOtpStep('verify');
      setOtpCode('');
      await showSuccessToast('Kode OTP telah dikirim ke WhatsApp Anda');
    } catch (err) {
      await showErrorAlert(
        'Gagal Mengirim OTP',
        err instanceof Error
          ? err.message
          : 'Tidak dapat mengirim OTP ke WhatsApp. Coba lagi.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();

    const cleanedOtp = otpCode.replace(/\D/g, '');
    if (cleanedOtp.length !== 6) {
      await showErrorAlert(
        'Kode OTP belum lengkap',
        'Masukkan 6 digit kode OTP yang dikirim ke WhatsApp Anda.'
      );
      return;
    }

    setLoading(true);
    try {
      const res = await apiRequest<AuthPayload>('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({
          phone: phone.trim(),
          otp: cleanedOtp,
        }),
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
        'Verifikasi OTP Gagal',
        err instanceof Error
          ? err.message
          : 'Kode OTP salah atau sudah kedaluwarsa.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7FAF7] px-4 py-10">
      <main className="w-full max-w-md rounded-3xl border border-[#E3ECE4] bg-white p-7 shadow-sm sm:p-9">
        <div className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={storeLogoUrl}
            alt="SegarLokal.id"
            className="h-16 w-auto max-w-[180px] object-contain"
          />
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#EDF7EE] px-3 py-1 text-xs font-semibold text-[#2E7D32]">
            <span className="h-2 w-2 rounded-full bg-[#52B748]" />
            Admin Panel Operasional
          </span>
          <h1 className="mt-3 font-heading text-2xl font-bold text-[#18261B]">
            Masuk dengan WhatsApp
          </h1>
          <p className="mt-1 text-sm text-[#5A6D5E]">
            Gunakan nomor WhatsApp Admin atau Karyawan SegarLokal.id
          </p>
        </div>

        {otpStep === 'phone' ? (
          <form onSubmit={handleRequestOtp} className="mt-7 space-y-4">
            <div>
              <label
                htmlFor="wa-phone"
                className="block text-sm font-semibold text-[#18261B]"
              >
                Nomor WhatsApp
              </label>
              <input
                id="wa-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#E3ECE4] bg-white px-4 py-2.5 text-sm text-[#18261B] transition-colors placeholder:text-[#9AA99D] focus:border-[#2E7D32] focus:outline-none focus:ring-2 focus:ring-[#2E7D32]/15"
                placeholder="Contoh: 081234567890"
              />
              <p className="mt-1.5 text-xs text-[#5A6D5E]">
                Kode OTP 6 digit akan dikirim langsung ke WhatsApp Anda.
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#2E7D32] px-4 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#246628] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              )}
              {loading ? 'Mengirim OTP...' : 'Kirim Kode OTP WhatsApp'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="mt-7 space-y-4">
            <div className="rounded-2xl border border-[#D4E8D6] bg-[#EDF7EE] px-4 py-3 text-center">
              <p className="text-xs text-[#5A6D5E]">
                Kode OTP 6 digit telah dikirim ke WhatsApp
              </p>
              <p className="mt-0.5 text-sm font-bold text-[#2E7D32]">
                {phoneMasked}
              </p>
            </div>

            <div>
              <label
                htmlFor="otp-code"
                className="block text-sm font-semibold text-[#18261B]"
              >
                Masukkan Kode OTP
              </label>
              <input
                id="otp-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) =>
                  setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                }
                className="mt-1.5 min-h-[52px] w-full rounded-xl border border-[#E3ECE4] bg-white px-4 py-2.5 text-center text-2xl font-bold tracking-[0.4em] text-[#18261B] transition-colors placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-[#9AA99D] focus:border-[#2E7D32] focus:outline-none focus:ring-2 focus:ring-[#2E7D32]/15"
                placeholder="6 digit OTP"
              />
            </div>

            <button
              type="submit"
              disabled={loading || otpCode.length !== 6}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#2E7D32] px-4 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#246628] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              )}
              {loading ? 'Memverifikasi...' : 'Verifikasi & Masuk'}
            </button>

            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setOtpStep('phone');
                  setOtpCode('');
                }}
                className="font-semibold text-[#5A6D5E] hover:text-[#18261B]"
              >
                ← Ganti Nomor
              </button>
              <button
                type="button"
                disabled={loading || cooldown > 0}
                onClick={() => handleRequestOtp()}
                className="font-semibold text-[#2E7D32] hover:underline disabled:cursor-not-allowed disabled:text-[#9AA99D] disabled:no-underline"
              >
                {cooldown > 0
                  ? `Kirim ulang (${cooldown}s)`
                  : 'Kirim Ulang OTP'}
              </button>
            </div>
          </form>
        )}
      </main>

      <p className="mt-6 text-center text-xs text-[#5A6D5E]">
        © 2026 <strong className="text-[#2E7D32]">SegarLokal.id</strong> • Khusus Pengguna Internal
      </p>
    </div>
  );
}
