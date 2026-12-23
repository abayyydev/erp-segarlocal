'use client';

import { ReactNode, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { apiRequest } from '@/lib/api';
import { AuthPayload, fetchMe, getAuthHeaders, logoutSession } from '@/lib/auth';
import { confirmAction, showSuccessToast } from '@/lib/swal';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

export interface ShellBadges {
  pending_invoices: number;
  pending_shipments: number;
  pending_payments: number;
}

interface AdminShellProps {
  title: string;
  requiredPermission?: string;
  badges?: ShellBadges;
  children: ReactNode;
}

interface NavChild {
  id: string;
  label: string;
  href: string;
  permission?: string;
  badgeKey?: keyof ShellBadges;
}

interface NavGroup {
  id: string;
  label: string;
  href?: string;
  permission?: string;
  children?: NavChild[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    href: '/dashboard',
    permission: 'dashboard.view',
  },
  {
    id: 'penjualan',
    label: 'Penjualan',
    children: [
      {
        id: 'faktur',
        label: 'Faktur',
        href: '/penjualan/faktur',
        permission: 'orders.manage',
        badgeKey: 'pending_invoices',
      },
      {
        id: 'penerimaan',
        label: 'Penerimaan',
        href: '/penjualan/penerimaan',
        permission: 'payments.verify',
        badgeKey: 'pending_payments',
      },
      {
        id: 'pengiriman',
        label: 'Pengiriman',
        href: '/penjualan/pengiriman',
        permission: 'orders.manage',
        badgeKey: 'pending_shipments',
      },
    ],
  },
  {
    id: 'persediaan',
    label: 'Persediaan',
    children: [
      { id: 'produk', label: 'Produk', href: '/persediaan/produk', permission: 'products.manage' },
      { id: 'kategori', label: 'Kategori', href: '/persediaan/kategori', permission: 'categories.manage' },
    ],
  },
  {
    id: 'stok',
    label: 'Manajemen Stok',
    children: [
      { id: 'inbound', label: 'Inbound', href: '/stok/inbound', permission: 'inventory.manage' },
      { id: 'outbound', label: 'Outbound', href: '/stok/outbound', permission: 'inventory.manage' },
      { id: 'opname', label: 'Opname', href: '/stok/opname', permission: 'inventory.manage' },
    ],
  },
  {
    id: 'pelanggan',
    label: 'Pelanggan',
    href: '/pelanggan',
    permission: 'customers.view',
  },
  {
    id: 'laporan',
    label: 'Laporan',
    href: '/laporan',
    permission: 'reports.view',
  },
  {
    id: 'karyawan',
    label: 'Karyawan',
    href: '/karyawan',
    permission: '__admin_only__',
  },
  {
    id: 'pengaturan',
    label: 'Pengaturan',
    href: '/pengaturan',
    permission: 'settings.manage',
  },
];

function MenuIcon({ id, active, size = 'md' }: { id: string; active?: boolean; size?: 'sm' | 'md' }) {
  const cls = `${size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} shrink-0 ${active ? 'text-[#2E7D32]' : 'text-[#5A6D5E]'}`;
  switch (id) {
    case 'faktur':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
          <path d="M8 7h8" />
          <path d="M8 11h8" />
          <path d="M8 15h5" />
        </svg>
      );
    case 'penerimaan':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <circle cx="12" cy="12" r="2.5" />
          <path d="M6 12h.01M18 12h.01" />
        </svg>
      );
    case 'pengiriman':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
          <path d="M15 18H9" />
          <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
          <circle cx="17" cy="18" r="2" />
          <circle cx="7" cy="18" r="2" />
        </svg>
      );
    case 'produk':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
          <rect x="8" y="2" width="8" height="4" rx="1" />
          <path d="M9 12h6M9 16h4" />
        </svg>
      );
    case 'kategori':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
          <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
        </svg>
      );
    case 'inbound':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v12" />
          <path d="m7 10 5 5 5-5" />
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        </svg>
      );
    case 'outbound':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 15V3" />
          <path d="m17 8-5-5-5 5" />
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        </svg>
      );
    case 'opname':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <rect x="8" y="2" width="8" height="4" rx="1" />
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
          <path d="m9 14 2 2 4-4" />
        </svg>
      );
    case 'dashboard':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="9" rx="1.5" />
          <rect x="14" y="3" width="7" height="5" rx="1.5" />
          <rect x="14" y="12" width="7" height="9" rx="1.5" />
          <rect x="3" y="16" width="7" height="5" rx="1.5" />
        </svg>
      );
    case 'penjualan':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
          <path d="M3 6h18" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
      );
    case 'persediaan':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="m7.5 4.27 9 5.15" />
          <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
          <path d="m3.3 7 8.7 5 8.7-5" />
          <path d="M12 22V12" />
        </svg>
      );
    case 'stok':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 3 4 7l4 4" />
          <path d="M4 7h16" />
          <path d="m16 21 4-4-4-4" />
          <path d="M20 17H4" />
        </svg>
      );
    case 'pelanggan':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case 'laporan':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 3v18h18" />
          <path d="m19 9-5 5-4-4-3 3" />
        </svg>
      );
    case 'karyawan':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case 'pengaturan':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
      );
    default:
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="1" />
          <circle cx="19" cy="12" r="1" />
          <circle cx="5" cy="12" r="1" />
        </svg>
      );
  }
}

export default function AdminShell({
  title,
  requiredPermission,
  badges: externalBadges,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [auth, setAuth] = useState<AuthPayload | null>(null);
  const [checking, setChecking] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => ({
    penjualan: pathname.startsWith('/penjualan'),
    persediaan: pathname.startsWith('/persediaan'),
    stok: pathname.startsWith('/stok'),
  }));
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<
    null | 'penjualan' | 'persediaan' | 'stok' | 'lainnya' | 'profil'
  >(null);
  const [fetchedBadges, setFetchedBadges] = useState<ShellBadges>({
    pending_invoices: 0,
    pending_shipments: 0,
    pending_payments: 0,
  });
  const [storeLogoUrl, setStoreLogoUrl] = useState('/segar-lokal.jpeg');
  const [storeName, setStoreName] = useState('SegarLokal.id');

  const badges = externalBadges ?? fetchedBadges;

  useEffect(() => {
    let cancelled = false;
    apiRequest<{ store_name?: string; store_logo_url?: string }>('/store/branding')
      .then((res) => {
        if (cancelled) return;
        if (res.data?.store_name) setStoreName(res.data.store_name);
        if (res.data?.store_logo_url) {
          setStoreLogoUrl(`${BACKEND_ORIGIN}${res.data.store_logo_url}`);
        }
      })
      .catch(() => {
        // Fallback to default local logo
      });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  useEffect(() => {
    let cancelled = false;
    fetchMe().then((data) => {
      if (!cancelled) {
        setAuth(data);
        setChecking(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch badge counts when not passed by Dashboard
  useEffect(() => {
    if (externalBadges || !auth) return;
    if (auth.user.role !== 'admin' && !auth.permissions.includes('dashboard.view')) {
      return;
    }
    let cancelled = false;
    apiRequest<{ badges?: ShellBadges }>('/admin/dashboard', {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (!cancelled && res.data?.badges) {
          setFetchedBadges(res.data.badges);
        }
      })
      .catch(() => {
        // Silent fail for nav badges
      });
    return () => {
      cancelled = true;
    };
  }, [auth, externalBadges]);

  const canAccess = useMemo(() => {
    return (permission?: string) => {
      if (!auth) return false;
      if (!permission) return true;
      if (auth.user.role === 'admin') return true;
      if (permission === '__admin_only__') return false;
      return auth.permissions.includes(permission);
    };
  }, [auth]);

  const visibleGroups = useMemo(() => {
    return NAV_GROUPS.map((group) => {
      if (group.children) {
        const filteredChildren = group.children.filter((c) => canAccess(c.permission));
        if (filteredChildren.length === 0) return null;
        return { ...group, children: filteredChildren };
      }
      return canAccess(group.permission) ? group : null;
    }).filter((g): g is NavGroup => g !== null);
  }, [canAccess]);

  async function handleLogout() {
    setProfileMenuOpen(false);
    setMobileSheet(null);
    const ok = await confirmAction({
      title: 'Keluar dari Admin Panel?',
      text: 'Sesi Anda akan diakhiri dan Anda perlu login kembali.',
      confirmText: 'Ya, Keluar',
      destructive: true,
    });
    if (!ok) return;
    await logoutSession();
    await showSuccessToast('Berhasil keluar');
    router.replace('/login');
  }

  function isHrefActive(href: string) {
    const baseHref = href.split('?')[0];
    return pathname === baseHref || pathname.startsWith(`${baseHref}/`);
  }

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7FAF7] px-4">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E3ECE4] bg-white px-8 py-6 shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={storeLogoUrl}
            alt={storeName}
            className="h-12 w-auto object-contain"
          />
          <div className="flex items-center gap-2 text-sm text-[#5A6D5E]">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#2E7D32] border-t-transparent" />
            Memeriksa sesi admin...
          </div>
        </div>
      </div>
    );
  }

  const isStaffOrAdmin =
    auth && (auth.user.role === 'admin' || auth.user.role === 'staff');
  const hasPermission = !requiredPermission || canAccess(requiredPermission);

  if (!auth || !isStaffOrAdmin || !hasPermission) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7FAF7] px-4">
        <div className="w-full max-w-md rounded-2xl border border-[#E3ECE4] bg-white p-8 text-center shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={storeLogoUrl}
            alt={storeName}
            className="mx-auto h-14 w-auto object-contain"
          />
          <h1 className="mt-4 font-heading text-lg font-bold text-[#18261B]">
            Akses Ditolak
          </h1>
          <p className="mt-2 text-sm text-[#5A6D5E]">
            {!auth
              ? 'Silakan login menggunakan akun Admin atau Karyawan SegarLokal.id.'
              : 'Akun Anda tidak memiliki izin untuk membuka halaman ini.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-[#2E7D32] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#246628]"
            >
              Masuk Admin Panel
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const userInitial = auth.user.name.trim().charAt(0).toUpperCase() || 'A';
  const totalSalesBadge = badges.pending_invoices + badges.pending_shipments;

  return (
    <div className="flex min-h-screen flex-col bg-[#F7FAF7] text-[#18261B]">
      {/* TOP BAR (Desktop & Native Mobile App Bar) */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E3ECE4] bg-white/95 px-3 backdrop-blur md:h-16 md:px-5">
        <div className="flex items-center gap-2.5 md:gap-3">
          {/* Desktop Collapse Button */}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-label={sidebarCollapsed ? 'Buka sidebar' : 'Tutup sidebar'}
            className="hidden h-9 w-9 items-center justify-center rounded-xl text-[#5A6D5E] transition-colors hover:bg-[#EDF7EE] hover:text-[#2E7D32] md:inline-flex"
          >
            <svg
              className={`h-5 w-5 transition-transform ${sidebarCollapsed ? 'rotate-180' : ''}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M19 12H5" />
              <path d="m12 19-7-7 7-7" />
            </svg>
          </button>

          <Link href="/dashboard" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={storeLogoUrl}
              alt={storeName}
              className="h-10 w-auto max-w-[140px] object-contain md:h-11"
            />
          </Link>

          {/* Mobile active page title */}
          <span className="truncate border-l border-[#E3ECE4] pl-2.5 font-heading text-sm font-bold text-[#18261B] md:hidden">
            {title}
          </span>
        </div>

        {/* Right side: Desktop Greeting Dropdown & Mobile Avatar */}
        <div className="relative flex items-center gap-2">
          {/* Desktop profile button */}
          <button
            type="button"
            onClick={() => setProfileMenuOpen((v) => !v)}
            className="hidden items-center gap-2.5 rounded-xl px-3 py-1.5 text-sm font-medium text-[#18261B] transition-colors hover:bg-[#EDF7EE] md:inline-flex"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EDF7EE] font-heading text-xs font-bold text-[#2E7D32]">
              {userInitial}
            </span>
            <span className="max-w-[180px] truncate">
              Hi, {auth.user.name}
            </span>
            <svg
              className="h-4 w-4 text-[#5A6D5E]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>

          {/* Mobile avatar button */}
          <button
            type="button"
            onClick={() => setMobileSheet('profil')}
            aria-label="Menu Profil"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EDF7EE] font-heading text-sm font-bold text-[#2E7D32] ring-1 ring-[#2E7D32]/20 md:hidden"
          >
            {userInitial}
          </button>

          {/* Desktop dropdown */}
          {profileMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setProfileMenuOpen(false)}
              />
              <div className="absolute right-0 top-12 z-50 w-60 rounded-2xl border border-[#E3ECE4] bg-white p-2 shadow-lg">
                <div className="border-b border-[#E3ECE4] px-3 py-2.5">
                  <p className="truncate text-sm font-bold text-[#18261B]">
                    {auth.user.name}
                  </p>
                  <p className="truncate text-xs text-[#5A6D5E]">
                    {auth.user.email}
                  </p>
                  <span className="mt-1.5 inline-block rounded-full bg-[#EDF7EE] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#2E7D32]">
                    {auth.user.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-[#DC2626] transition-colors hover:bg-red-50"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                  Keluar
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      {/* BODY: Desktop Sidebar + Main Content */}
      <div className="flex flex-1">
        {/* Desktop Sidebar (fixed/static viewport height so page scroll doesn't move it) */}
        <aside
          className={`hidden shrink-0 border-r border-[#E3ECE4] bg-white transition-all duration-200 md:sticky md:top-16 md:flex md:h-[calc(100vh-4rem)] md:flex-col ${
            sidebarCollapsed ? 'w-[76px]' : 'w-64'
          }`}
        >
          <nav className="flex-1 space-y-1 overflow-y-auto p-3">
            {visibleGroups.map((group) => {
              if (!group.children && group.href) {
                const active = isHrefActive(group.href);
                return (
                  <Link
                    key={group.id}
                    href={group.href}
                    title={sidebarCollapsed ? group.label : undefined}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-[#EDF7EE] text-[#2E7D32]'
                        : 'text-[#394A3D] hover:bg-[#F7FAF7] hover:text-[#2E7D32]'
                    } ${sidebarCollapsed ? 'justify-center px-2' : ''}`}
                  >
                    <MenuIcon id={group.id} active={active} />
                    {!sidebarCollapsed && <span>{group.label}</span>}
                  </Link>
                );
              }

              const isOpen = !!openGroups[group.id];
              const groupHasActive = group.children?.some((c) => isHrefActive(c.href));

              return (
                <div key={group.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (sidebarCollapsed) {
                        setSidebarCollapsed(false);
                        setOpenGroups((prev) => ({ ...prev, [group.id]: true }));
                      } else {
                        setOpenGroups((prev) => ({
                          ...prev,
                          [group.id]: !prev[group.id],
                        }));
                      }
                    }}
                    title={sidebarCollapsed ? group.label : undefined}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                      groupHasActive
                        ? 'bg-[#EDF7EE]/70 text-[#2E7D32]'
                        : 'text-[#394A3D] hover:bg-[#F7FAF7] hover:text-[#2E7D32]'
                    } ${sidebarCollapsed ? 'justify-center px-2' : ''}`}
                  >
                    <span className="flex items-center gap-3">
                      <MenuIcon id={group.id} active={groupHasActive} />
                      {!sidebarCollapsed && <span>{group.label}</span>}
                    </span>
                    {!sidebarCollapsed && (
                      <svg
                        className={`h-4 w-4 text-[#5A6D5E] transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    )}
                  </button>

                  {!sidebarCollapsed && isOpen && group.children && (
                    <div className="mt-1 space-y-0.5 pl-6 pr-1">
                      {group.children.map((child) => {
                        const childActive = isHrefActive(child.href);
                        const count = child.badgeKey ? badges[child.badgeKey] : 0;
                        return (
                          <Link
                            key={child.label}
                            href={child.href}
                            className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm transition-colors ${
                              childActive
                                ? 'bg-[#EDF7EE] font-semibold text-[#2E7D32]'
                                : 'font-medium text-[#5A6D5E] hover:bg-[#F7FAF7] hover:text-[#2E7D32]'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <MenuIcon id={child.id} active={childActive} size="sm" />
                              <span>{child.label}</span>
                            </span>
                            {count > 0 && (
                              <span className="inline-flex min-w-[22px] items-center justify-center rounded-full bg-[#DC2626] px-1.5 py-0.5 text-[11px] font-bold text-white">
                                {count > 99 ? '99+' : count}
                              </span>
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {!sidebarCollapsed && (
            <div className="border-t border-[#E3ECE4] p-3">
              <div className="rounded-xl bg-[#EDF7EE] px-3 py-2.5 text-xs text-[#2E7D32]">
                <p className="font-bold">SegarLokal.id Admin</p>
                <p className="mt-0.5 text-[#5A6D5E]">Panel Operasional v2.0</p>
              </div>
            </div>
          )}
        </aside>

        {/* Main Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-4 md:px-7 md:pb-8 md:pt-6">
            {children}
          </main>

          <footer className="hidden border-t border-[#E3ECE4] bg-white px-6 py-3.5 text-center text-xs text-[#5A6D5E] md:block">
            © 2026 <strong className="font-semibold text-[#2E7D32]">SegarLokal.id</strong> — Sistem Operasional Admin
          </footer>
        </div>
      </div>

      {/* NATIVE MOBILE BOTTOM NAVIGATION BAR */}
      <nav
        aria-label="Navigasi Utama Mobile"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[#E3ECE4] bg-white/95 backdrop-blur md:hidden"
      >
        <div className="grid grid-cols-5">
          {/* 1. Dashboard */}
          <Link
            href="/dashboard"
            onClick={() => setMobileSheet(null)}
            className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-semibold transition-colors ${
              pathname === '/dashboard'
                ? 'text-[#2E7D32]'
                : 'text-[#5A6D5E]'
            }`}
          >
            {pathname === '/dashboard' && (
              <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-[#2E7D32]" />
            )}
            <MenuIcon id="dashboard" active={pathname === '/dashboard'} />
            <span>Dashboard</span>
          </Link>

          {/* 2. Penjualan */}
          <button
            type="button"
            onClick={() =>
              setMobileSheet((v) => (v === 'penjualan' ? null : 'penjualan'))
            }
            className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-semibold transition-colors ${
              mobileSheet === 'penjualan' ||
              pathname.startsWith('/penjualan') ||
              pathname.startsWith('/admin/orders') ||
              pathname.startsWith('/admin/payments')
                ? 'text-[#2E7D32]'
                : 'text-[#5A6D5E]'
            }`}
          >
            {pathname.startsWith('/penjualan') && (
              <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-[#2E7D32]" />
            )}
            {totalSalesBadge > 0 && (
              <span className="absolute right-3 top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                {totalSalesBadge > 99 ? '99+' : totalSalesBadge}
              </span>
            )}
            <MenuIcon
              id="penjualan"
              active={
                mobileSheet === 'penjualan' ||
                pathname.startsWith('/penjualan') ||
                pathname.startsWith('/admin/orders') ||
                pathname.startsWith('/admin/payments')
              }
            />
            <span>Penjualan</span>
          </button>

          {/* 3. Persediaan */}
          <button
            type="button"
            onClick={() =>
              setMobileSheet((v) => (v === 'persediaan' ? null : 'persediaan'))
            }
            className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-semibold transition-colors ${
              mobileSheet === 'persediaan' ||
              pathname.startsWith('/persediaan') ||
              pathname.startsWith('/admin/products') ||
              pathname.startsWith('/admin/categories')
                ? 'text-[#2E7D32]'
                : 'text-[#5A6D5E]'
            }`}
          >
            {pathname.startsWith('/persediaan') && (
              <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-[#2E7D32]" />
            )}
            <MenuIcon
              id="persediaan"
              active={
                mobileSheet === 'persediaan' ||
                pathname.startsWith('/persediaan') ||
                pathname.startsWith('/admin/products') ||
                pathname.startsWith('/admin/categories')
              }
            />
            <span>Persediaan</span>
          </button>

          {/* 4. Stok */}
          <button
            type="button"
            onClick={() => setMobileSheet((v) => (v === 'stok' ? null : 'stok'))}
            className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-semibold transition-colors ${
              mobileSheet === 'stok' ||
              pathname.startsWith('/stok') ||
              pathname.startsWith('/admin/inventory')
                ? 'text-[#2E7D32]'
                : 'text-[#5A6D5E]'
            }`}
          >
            {pathname.startsWith('/stok') && (
              <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-[#2E7D32]" />
            )}
            <MenuIcon
              id="stok"
              active={
                mobileSheet === 'stok' ||
                pathname.startsWith('/stok') ||
                pathname.startsWith('/admin/inventory')
              }
            />
            <span>Stok</span>
          </button>

          {/* 5. Lainnya */}
          <button
            type="button"
            onClick={() =>
              setMobileSheet((v) => (v === 'lainnya' ? null : 'lainnya'))
            }
            className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-semibold transition-colors ${
              mobileSheet === 'lainnya' ||
              pathname.startsWith('/pelanggan') ||
              pathname.startsWith('/laporan') ||
              pathname.startsWith('/karyawan') ||
              pathname.startsWith('/pengaturan') ||
              pathname.startsWith('/admin/customers') ||
              pathname.startsWith('/admin/reports') ||
              pathname.startsWith('/admin/roles') ||
              pathname.startsWith('/admin/settings')
                ? 'text-[#2E7D32]'
                : 'text-[#5A6D5E]'
            }`}
          >
            <MenuIcon id="lainnya" active={mobileSheet === 'lainnya'} />
            <span>Lainnya</span>
          </button>
        </div>
      </nav>

      {/* NATIVE MOBILE BOTTOM SHEET */}
      {mobileSheet && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="absolute inset-0 bg-[#18261B]/35 backdrop-blur-[1px]"
            onClick={() => setMobileSheet(null)}
          />
          <div className="pb-safe absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-[#E3ECE4] bg-white px-5 pb-6 pt-3 shadow-2xl">
            <div className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-[#D7E3D9]" />

            {mobileSheet === 'profil' ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EDF7EE] font-heading text-lg font-bold text-[#2E7D32]">
                    {userInitial}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-heading text-base font-bold text-[#18261B]">
                      {auth.user.name}
                    </p>
                    <p className="truncate text-xs text-[#5A6D5E]">
                      {auth.user.email}
                    </p>
                    <span className="mt-1 inline-block rounded-full bg-[#EDF7EE] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#2E7D32]">
                      {auth.user.role}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-[#DC2626]"
                >
                  Keluar dari Akun
                </button>
              </div>
            ) : mobileSheet === 'lainnya' ? (
              <div>
                <h2 className="font-heading text-base font-bold text-[#18261B]">
                  Menu Lainnya
                </h2>
                <div className="mt-3 space-y-1.5">
                  {visibleGroups
                    .filter((g) =>
                      ['pelanggan', 'laporan', 'karyawan', 'pengaturan'].includes(g.id)
                    )
                    .map((g) => (
                      <Link
                        key={g.id}
                        href={g.href || '/dashboard'}
                        onClick={() => setMobileSheet(null)}
                        className="flex min-h-[48px] items-center gap-3 rounded-2xl border border-[#E3ECE4] px-4 py-3 text-sm font-semibold text-[#18261B] active:bg-[#EDF7EE]"
                      >
                        <MenuIcon id={g.id} active={isHrefActive(g.href || '')} />
                        <span>{g.label}</span>
                      </Link>
                    ))}
                </div>
              </div>
            ) : (
              <div>
                <h2 className="font-heading text-base font-bold text-[#18261B]">
                  {visibleGroups.find((g) => g.id === mobileSheet)?.label}
                </h2>
                <div className="mt-3 space-y-2">
                  {visibleGroups
                    .find((g) => g.id === mobileSheet)
                    ?.children?.map((child) => {
                      const childActive = isHrefActive(child.href);
                      const count = child.badgeKey ? badges[child.badgeKey] : 0;
                      return (
                        <Link
                          key={child.label}
                          href={child.href}
                          onClick={() => setMobileSheet(null)}
                          className={`flex min-h-[48px] items-center justify-between rounded-2xl border px-4 py-3 text-sm font-semibold active:bg-[#EDF7EE] ${
                            childActive
                              ? 'border-[#2E7D32]/40 bg-[#EDF7EE]/60 text-[#2E7D32]'
                              : 'border-[#E3ECE4] text-[#18261B]'
                          }`}
                        >
                          <span className="flex items-center gap-3">
                            <MenuIcon id={child.id} active={childActive} />
                            <span>{child.label}</span>
                          </span>
                          {count > 0 ? (
                            <span className="inline-flex min-w-[24px] items-center justify-center rounded-full bg-[#DC2626] px-2 py-0.5 text-xs font-bold text-white">
                              {count}
                            </span>
                          ) : (
                            <span className="text-xs text-[#2E7D32]">Buka →</span>
                          )}
                        </Link>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
