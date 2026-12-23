'use client';

import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AdminShell from '@/components/AdminShell';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { showErrorAlert, showSuccessToast } from '@/lib/swal';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

interface RegionItem {
  code?: string;
  id?: string;
  name: string;
}

function getRegionCode(item: RegionItem): string {
  return String(item.code ?? item.id ?? '').trim();
}

interface CustomerDetail {
  id: number;
  customer_code: string | null;
  name: string;
  alias_name: string | null;
  email: string | null;
  phone: string | null;
  npwp: string | null;
  joined_at: string | null;
  logo_url: string | null;
  notes: string | null;
  is_active: boolean;
  default_address: {
    address_line: string | null;
    province: string | null;
    province_code: string | null;
    city: string | null;
    regency_code: string | null;
    district: string | null;
    district_code: string | null;
    village: string | null;
    village_code: string | null;
    postal_code: string | null;
  } | null;
}

function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function CustomerFormPage({
  customerId,
}: {
  customerId?: number;
}) {
  const router = useRouter();
  const isEdit = Boolean(customerId);

  const [customerCode, setCustomerCode] = useState('Auto Generated');
  const [joinedAt, setJoinedAt] = useState('');
  const [name, setName] = useState('');
  const [aliasName, setAliasName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [npwp, setNpwp] = useState('');
  const [notes, setNotes] = useState('');

  // Logo upload (optional B2B partner logo)
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [existingLogoUrl, setExistingLogoUrl] = useState<string | null>(null);

  // Address + Wilayah Indonesia cascade
  const [addressLine, setAddressLine] = useState('');
  const [provinces, setProvinces] = useState<RegionItem[]>([]);
  const [regencies, setRegencies] = useState<RegionItem[]>([]);
  const [districts, setDistricts] = useState<RegionItem[]>([]);
  const [villages, setVillages] = useState<RegionItem[]>([]);

  const [provinceCode, setProvinceCode] = useState('');
  const [provinceName, setProvinceName] = useState('');
  const [regencyCode, setRegencyCode] = useState('');
  const [cityName, setCityName] = useState('');
  const [districtCode, setDistrictCode] = useState('');
  const [districtName, setDistrictName] = useState('');
  const [villageCode, setVillageCode] = useState('');
  const [villageName, setVillageName] = useState('');
  const [postalCode, setPostalCode] = useState('');

  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  // Load provinces (+ existing customer if edit mode)
  useEffect(() => {
    let cancelled = false;
    const provPromise = apiRequest<RegionItem[]>('/regions/provinces').catch(
      () => ({ data: [] as RegionItem[] })
    );
    const detailPromise = customerId
      ? apiRequest<CustomerDetail>(`/admin/customers/${customerId}`, {
          headers: getAuthHeaders(),
        })
      : Promise.resolve(null);

    Promise.all([provPromise, detailPromise])
      .then(([provRes, detRes]) => {
        if (cancelled) return;
        setProvinces(provRes.data || []);

        if (detRes?.data) {
          const c = detRes.data;
          setCustomerCode(c.customer_code || `MTR-${String(c.id).padStart(4, '0')}`);
          setJoinedAt(c.joined_at ? String(c.joined_at).slice(0, 10) : getTodayIso());
          setName(c.name || '');
          setAliasName(c.alias_name || '');
          setPhone(c.phone || '');
          setEmail(c.email || '');
          setNpwp(c.npwp || '');
          setNotes(c.notes || '');
          setExistingLogoUrl(c.logo_url || null);

          const a = c.default_address;
          if (a) {
            setAddressLine(a.address_line || '');
            setProvinceCode(a.province_code || '');
            setProvinceName(a.province || '');
            setRegencyCode(a.regency_code || '');
            setCityName(a.city || '');
            setDistrictCode(a.district_code || '');
            setDistrictName(a.district || '');
            setVillageCode(a.village_code || '');
            setVillageName(a.village || '');
            setPostalCode(a.postal_code || '');
          }
        } else {
          setJoinedAt(getTodayIso());
        }
        setLoaded(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoaded(true);
        showErrorAlert(
          'Gagal Memuat Data Pelanggan',
          err instanceof Error ? err.message : 'Terjadi kesalahan.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [customerId]);

  // Cascade regencies
  useEffect(() => {
    if (!provinceCode) return;
    let cancelled = false;
    apiRequest<RegionItem[]>(`/regions/regencies/${provinceCode}`)
      .then((res) => {
        if (!cancelled) setRegencies(res.data || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [provinceCode]);

  // Cascade districts
  useEffect(() => {
    if (!regencyCode) return;
    let cancelled = false;
    apiRequest<RegionItem[]>(`/regions/districts/${regencyCode}`)
      .then((res) => {
        if (!cancelled) setDistricts(res.data || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [regencyCode]);

  // Cascade villages
  useEffect(() => {
    if (!districtCode) return;
    let cancelled = false;
    apiRequest<RegionItem[]>(`/regions/villages/${districtCode}`)
      .then((res) => {
        if (!cancelled) setVillages(res.data || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [districtCode]);

  useEffect(() => {
    return () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
    };
  }, [logoPreview]);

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
      showErrorAlert('Logo Terlalu Besar', 'Maksimal ukuran file logo adalah 2 MB.');
      e.target.value = '';
      setLogoFile(null);
      return;
    }
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      await showErrorAlert('Nama Lengkap Wajib Diisi', 'Minimal 2 karakter.');
      return;
    }
    if (phone.trim().length < 6) {
      await showErrorAlert('No. WhatsApp Wajib Diisi', 'Masukkan nomor WhatsApp yang valid.');
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      formData.append('phone', phone.trim());
      if (aliasName.trim()) formData.append('alias_name', aliasName.trim());
      if (email.trim()) formData.append('email', email.trim());
      if (npwp.trim()) formData.append('npwp', npwp.trim());
      if (joinedAt) formData.append('joined_at', joinedAt);
      if (notes.trim()) formData.append('notes', notes.trim());

      if (addressLine.trim()) formData.append('address_line', addressLine.trim());
      if (provinceName) formData.append('province', provinceName);
      if (provinceCode) formData.append('province_code', provinceCode);
      if (cityName) formData.append('city', cityName);
      if (regencyCode) formData.append('regency_code', regencyCode);
      if (districtName) formData.append('district', districtName);
      if (districtCode) formData.append('district_code', districtCode);
      if (villageName) formData.append('village', villageName);
      if (villageCode) formData.append('village_code', villageCode);
      if (postalCode.trim()) formData.append('postal_code', postalCode.trim());
      if (logoFile) formData.append('logo', logoFile);

      const url = isEdit
        ? `${API_BASE_URL}/admin/customers/${customerId}`
        : `${API_BASE_URL}/admin/customers`;
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: getAuthHeaders(),
        body: formData,
      });
      const payload = (await res.json()) as { success: boolean; message?: string };
      if (!res.ok) {
        throw new Error(payload.message || 'Gagal menyimpan data pelanggan');
      }

      await showSuccessToast(
        isEdit ? 'Data pelanggan berhasil diperbarui' : 'Pelanggan baru berhasil disimpan'
      );
      router.push('/pelanggan');
    } catch (err) {
      await showErrorAlert(
        'Gagal Menyimpan Pelanggan',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setSaving(false);
    }
  }

  const displayedLogo =
    logoPreview || (existingLogoUrl ? `${BACKEND_ORIGIN}${existingLogoUrl}` : null);

  return (
    <AdminShell
      title={isEdit ? 'Edit Pelanggan' : 'Form Input Pelanggan'}
      requiredPermission="customers.view"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Top Header matching reference */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-xl font-bold tracking-tight text-[#18261B] md:text-2xl">
              {isEdit ? 'EDIT DATA PELANGGAN' : 'FORM INPUT PELANGGAN'}
            </h1>
            <nav className="mt-0.5 flex items-center gap-1.5 text-xs text-[#5A6D5E]">
              <Link href="/dashboard" className="hover:text-[#2E7D32]">
                Beranda
              </Link>
              <span>›</span>
              <Link href="/pelanggan" className="hover:text-[#2E7D32]">
                Pelanggan
              </Link>
              <span>›</span>
              <span className="font-semibold text-[#2E7D32]">
                {isEdit ? 'Edit' : 'Input'}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving || !loaded}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#2E7D32] px-5 py-2 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#246628] disabled:opacity-60 sm:flex-none"
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
            <Link
              href="/pelanggan"
              className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-xl border border-[#E3ECE4] bg-white px-4 py-2 text-sm font-semibold text-[#5A6D5E] hover:bg-[#EDF7EE] hover:text-[#2E7D32] sm:flex-none"
            >
              ← Kembali
            </Link>
          </div>
        </div>

        {/* Main Card — 2 Columns matching reference */}
        <div className="rounded-2xl border border-[#E3ECE4] bg-white p-5 shadow-xs sm:p-6">
          {!loaded ? (
            <div className="space-y-3 py-8">
              <div className="h-11 animate-pulse rounded-xl bg-[#F7FAF7]" />
              <div className="h-11 animate-pulse rounded-xl bg-[#F7FAF7]" />
              <div className="h-28 animate-pulse rounded-xl bg-[#F7FAF7]" />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
              {/* LEFT: Informasi Pelanggan */}
              <div className="space-y-4">
                <h2 className="border-b border-[#EDF2EE] pb-2 font-heading text-sm font-bold text-[#2E7D32]">
                  Informasi Pelanggan / Mitra B2B
                </h2>

                <div>
                  <label className="block text-xs font-bold text-[#18261B]">
                    ID Pelanggan
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={customerCode}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-[#F7FAF7] px-3.5 font-mono text-sm text-[#5A6D5E]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#18261B]">
                    Tanggal Bergabung
                  </label>
                  <input
                    type="date"
                    value={joinedAt}
                    onChange={(e) => setJoinedAt(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#18261B]">
                    Nama Lengkap / Perusahaan <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Mis. PT Kuliner Nusantara / Restoran Segar"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#18261B]">
                    Alias / Panggilan
                  </label>
                  <input
                    type="text"
                    value={aliasName}
                    onChange={(e) => setAliasName(e.target.value)}
                    placeholder="Nama singkat / panggilan PIC"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#18261B]">
                    Whatsapp <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 font-mono text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-[#18261B]">
                      Email (Opsional)
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="mitra@perusahaan.com"
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#18261B]">
                      NPWP (Opsional)
                    </label>
                    <input
                      type="text"
                      value={npwp}
                      onChange={(e) => setNpwp(e.target.value)}
                      placeholder="00.000.000.0-000.000"
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 font-mono text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                    />
                  </div>
                </div>

                {/* B2B Partner Logo Upload (Optional — shown on Landing Page) */}
                <div className="rounded-2xl border border-[#E3ECE4] bg-[#F7FAF7] p-4">
                  <label className="block text-xs font-bold text-[#18261B]">
                    Logo Mitra B2B (Opsional)
                  </label>
                  <p className="mt-0.5 text-[11px] text-[#5A6D5E]">
                    Logo ini dapat ditampilkan pada bagian Mitra B2B di Landing Page (JPG/PNG/WEBP, maks. 2 MB).
                  </p>

                  <div className="mt-3 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
                    {displayedLogo && (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E3ECE4] bg-white p-1.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={displayedLogo}
                          alt="Preview logo mitra"
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleLogoChange}
                      className="block w-full rounded-xl border border-[#E3ECE4] bg-white px-3 py-2 text-xs text-[#18261B] file:mr-3 file:rounded-lg file:border-0 file:bg-[#2E7D32] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white hover:file:bg-[#246628]"
                    />
                  </div>
                </div>
              </div>

              {/* RIGHT: Informasi Alamat (Wilayah Indonesia) */}
              <div className="space-y-4">
                <h2 className="border-b border-[#EDF2EE] pb-2 font-heading text-sm font-bold text-[#2E7D32]">
                  Informasi Alamat
                </h2>

                <div>
                  <label className="block text-xs font-bold text-[#18261B]">
                    Alamat Lengkap
                  </label>
                  <textarea
                    rows={3}
                    value={addressLine}
                    onChange={(e) => setAddressLine(e.target.value)}
                    placeholder="Jalan, nomor gedung/rumah, RT/RW, patokan..."
                    className="mt-1.5 w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 py-2.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#18261B]">
                    Provinsi
                  </label>
                  <select
                    value={provinceCode}
                    onChange={(e) => {
                      const code = e.target.value;
                      const item = provinces.find((p) => getRegionCode(p) === code);
                      setProvinceCode(code);
                      setProvinceName(item?.name || '');
                      setRegencyCode('');
                      setCityName('');
                      setDistrictCode('');
                      setDistrictName('');
                      setVillageCode('');
                      setVillageName('');
                      setRegencies([]);
                      setDistricts([]);
                      setVillages([]);
                    }}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                  >
                    <option value="">-- Pilih Provinsi --</option>
                    {provinces.map((p) => {
                      const code = getRegionCode(p);
                      return (
                        <option key={code || p.name} value={code}>
                          {p.name}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#18261B]">
                    Kota / Kabupaten
                  </label>
                  <select
                    value={regencyCode}
                    disabled={!provinceCode}
                    onChange={(e) => {
                      const code = e.target.value;
                      const item = regencies.find((r) => getRegionCode(r) === code);
                      setRegencyCode(code);
                      setCityName(item?.name || '');
                      setDistrictCode('');
                      setDistrictName('');
                      setVillageCode('');
                      setVillageName('');
                      setDistricts([]);
                      setVillages([]);
                    }}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none disabled:bg-[#F7FAF7]"
                  >
                    <option value="">-- Pilih Kota / Kabupaten --</option>
                    {regencies.map((r) => {
                      const code = getRegionCode(r);
                      return (
                        <option key={code || r.name} value={code}>
                          {r.name}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#18261B]">
                    Kecamatan
                  </label>
                  <select
                    value={districtCode}
                    disabled={!regencyCode}
                    onChange={(e) => {
                      const code = e.target.value;
                      const item = districts.find((d) => getRegionCode(d) === code);
                      setDistrictCode(code);
                      setDistrictName(item?.name || '');
                      setVillageCode('');
                      setVillageName('');
                      setVillages([]);
                    }}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none disabled:bg-[#F7FAF7]"
                  >
                    <option value="">-- Pilih Kecamatan --</option>
                    {districts.map((d) => {
                      const code = getRegionCode(d);
                      return (
                        <option key={code || d.name} value={code}>
                          {d.name}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#18261B]">
                    Kelurahan / Desa
                  </label>
                  <select
                    value={villageCode}
                    disabled={!districtCode}
                    onChange={(e) => {
                      const code = e.target.value;
                      const item = villages.find((v) => getRegionCode(v) === code);
                      setVillageCode(code);
                      setVillageName(item?.name || '');
                    }}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none disabled:bg-[#F7FAF7]"
                  >
                    <option value="">-- Pilih Kelurahan --</option>
                    {villages.map((v) => {
                      const code = getRegionCode(v);
                      return (
                        <option key={code || v.name} value={code}>
                          {v.name}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#18261B]">
                    Kode POS
                  </label>
                  <input
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="Mis. 40288"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 font-mono text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#18261B]">
                    Catatan Internal (Opsional)
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Mis. jadwal pengiriman rutin Senin & Kamis"
                    className="mt-1.5 w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 py-2.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </form>
    </AdminShell>
  );
}
