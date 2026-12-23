'use client';

import { FormEvent, useEffect, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import GreenSheetModal from '@/components/GreenSheetModal';
import TablePagination from '@/components/TablePagination';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { confirmAction, showErrorAlert, showSuccessToast } from '@/lib/swal';

interface EmployeeRow {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: 'admin' | 'staff';
  is_active: boolean;
  use_custom_permissions: boolean;
  permissions: string[] | null;
  created_at: string;
}

interface PermissionItem {
  id: number;
  code: string;
  name: string;
  description: string | null;
}

interface PermissionCatalog {
  permissions: PermissionItem[];
}

export default function KaryawanPage() {
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedEmpKey, setLoadedEmpKey] = useState('');
  const pageSize = 10;

  // Add/Edit Employee Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EmployeeRow | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'staff' | 'admin'>('staff');
  const [password, setPassword] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [formPerms, setFormPerms] = useState<string[]>([]);
  const [savingEmp, setSavingEmp] = useState(false);

  // Per-account Access Modal state
  const [accessTarget, setAccessTarget] = useState<EmployeeRow | null>(null);
  const [accessPerms, setAccessPerms] = useState<string[]>([]);
  const [savingAccess, setSavingAccess] = useState(false);

  const empQueryKey = `${search}|${reloadKey}`;
  const loadingEmployees = loadedEmpKey !== empQueryKey;

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());

    apiRequest<EmployeeRow[]>(`/admin/employees?${params.toString()}`, {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (cancelled) return;
        setEmployees(res.data || []);
        setLoadedEmpKey(empQueryKey);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadedEmpKey(empQueryKey);
        showErrorAlert(
          'Gagal Memuat Karyawan',
          err instanceof Error ? err.message : 'Terjadi kesalahan.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [search, reloadKey, empQueryKey]);

  useEffect(() => {
    let cancelled = false;
    apiRequest<PermissionCatalog>('/admin/roles/permissions', {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (!cancelled) {
          setPermissions(res.data?.permissions || []);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  function openCreate() {
    setEditing(null);
    setName('');
    setEmail('');
    setPhone('');
    setRole('staff');
    setPassword('');
    setIsActive(true);
    setFormPerms(['dashboard.view']);
    setModalOpen(true);
  }

  function openEdit(emp: EmployeeRow) {
    setEditing(emp);
    setName(emp.name);
    setEmail(emp.email);
    setPhone(emp.phone || '');
    setRole(emp.role);
    setPassword('');
    setIsActive(emp.is_active);
    setFormPerms(emp.permissions || []);
    setModalOpen(true);
  }

  function openPerAccountAccess(emp: EmployeeRow) {
    setAccessTarget(emp);
    setAccessPerms(emp.permissions || []);
  }

  async function handleSaveEmployee(e: FormEvent) {
    e.preventDefault();
    setSavingEmp(true);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        role,
        is_active: isActive,
      };
      if (password) payload.password = password;
      if (role === 'staff') {
        payload.permissions = formPerms;
      }

      if (editing) {
        await apiRequest(`/admin/employees/${editing.id}`, {
          method: 'PUT',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        });
        await showSuccessToast('Data & akses karyawan diperbarui');
      } else {
        await apiRequest('/admin/employees', {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        });
        await showSuccessToast('Karyawan baru ditambahkan');
      }
      setModalOpen(false);
      setReloadKey((k) => k + 1);
    } catch (err) {
      await showErrorAlert(
        'Gagal Menyimpan Karyawan',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setSavingEmp(false);
    }
  }

  async function handleDeleteEmployee(emp: EmployeeRow) {
    const ok = await confirmAction({
      title: `Hapus karyawan "${emp.name}"?`,
      text: `Akun ${emp.email} akan dihapus permanen dan tidak bisa login lagi.`,
      confirmText: 'Ya, Hapus',
      destructive: true,
    });
    if (!ok) return;

    try {
      await apiRequest(`/admin/employees/${emp.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      await showSuccessToast(`Karyawan ${emp.name} berhasil dihapus`);
      setReloadKey((k) => k + 1);
    } catch (err) {
      await showErrorAlert(
        'Gagal Menghapus Karyawan',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  }

  async function handleSavePerAccountAccess() {
    if (!accessTarget) return;
    setSavingAccess(true);
    try {
      await apiRequest(`/admin/employees/${accessTarget.id}/permissions`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ permissions: accessPerms }),
      });
      await showSuccessToast(
        `Hak akses ${accessTarget.name} disimpan (${accessPerms.length} modul)`
      );
      setAccessTarget(null);
      setReloadKey((k) => k + 1);
    } catch (err) {
      await showErrorAlert(
        'Gagal Menyimpan Hak Akses',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setSavingAccess(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(employees.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedEmployees = employees.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  return (
    <AdminShell title="Karyawan" requiredPermission="__admin_only__">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-xl font-bold text-[#18261B] md:text-2xl">
              Karyawan &amp; Akses Per Akun
            </h1>
            <p className="text-xs text-[#5A6D5E] sm:text-sm">
              Kelola akun karyawan internal dan atur hak akses modul secara berbeda untuk setiap akun Staff
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#2E7D32] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#246628]"
          >
            + Tambah Karyawan
          </button>
        </div>

        {/* Search */}
        <div className="rounded-2xl border border-[#E3ECE4] bg-white p-3.5 shadow-xs">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama, email, atau no. HP karyawan..."
            className="min-h-[42px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] placeholder:text-[#9AA99D] focus:border-[#2E7D32] focus:outline-none sm:max-w-md"
          />
        </div>

        {/* Employee List */}
        {loadingEmployees ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-16 animate-pulse rounded-2xl border border-[#E3ECE4] bg-white"
              />
            ))}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-hidden rounded-2xl border border-[#E3ECE4] bg-white shadow-xs md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E3ECE4] bg-[#F7FAF7] text-xs font-bold uppercase text-[#5A6D5E]">
                  <tr>
                    <th className="px-4 py-3.5">Karyawan</th>
                    <th className="px-4 py-3.5">Kontak</th>
                    <th className="px-4 py-3.5">Role &amp; Hak Akses</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2EE]">
                  {paginatedEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-[#F7FAF7]">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EDF7EE] font-heading text-sm font-bold text-[#2E7D32]">
                            {emp.name.trim().charAt(0).toUpperCase()}
                          </span>
                          <p className="font-semibold text-[#18261B]">{emp.name}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-semibold text-[#18261B]">{emp.email}</p>
                        <p className="font-mono text-[#5A6D5E]">{emp.phone || '-'}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                              emp.role === 'admin'
                                ? 'bg-[#2E7D32] text-white'
                                : 'bg-[#EDF7EE] text-[#2E7D32]'
                            }`}
                          >
                            {emp.role}
                          </span>
                          {emp.role === 'admin' ? (
                            <span className="text-[11px] text-[#5A6D5E]">
                              Akses Penuh
                            </span>
                          ) : (
                            <span className="rounded-full border border-[#E3ECE4] bg-[#F7FAF7] px-2 py-0.5 text-[11px] font-semibold text-[#18261B]">
                              {emp.permissions?.length ?? 0}/{permissions.length || 12} modul
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                            emp.is_active
                              ? 'border-[#2E7D32] bg-[#2E7D32]/10 text-[#2E7D32]'
                              : 'border-[#DCE5DD] bg-[#F3F6F4] text-[#5A6D5E]'
                          }`}
                        >
                          {emp.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex justify-end gap-1.5">
                          {emp.role === 'staff' && (
                            <button
                              type="button"
                              onClick={() => openPerAccountAccess(emp)}
                              className="rounded-xl bg-[#2E7D32] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#246628]"
                            >
                              Atur Akses
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(emp)}
                            className="rounded-xl border border-[#2E7D32]/30 bg-[#EDF7EE] px-3 py-1.5 text-xs font-bold text-[#2E7D32] hover:bg-[#DCEFD9]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEmployee(emp)}
                            className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-[#DC2626] hover:bg-red-100"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Native Mobile Card List */}
            <div className="space-y-3 md:hidden">
              {paginatedEmployees.map((emp) => (
                <div
                  key={emp.id}
                  className="rounded-2xl border border-[#E3ECE4] bg-white p-4 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EDF7EE] font-heading text-sm font-bold text-[#2E7D32]">
                        {emp.name.trim().charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#18261B]">
                          {emp.name}
                        </p>
                        <p className="truncate text-xs text-[#5A6D5E]">{emp.email}</p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        emp.role === 'admin'
                          ? 'bg-[#2E7D32] text-white'
                          : 'bg-[#EDF7EE] text-[#2E7D32]'
                      }`}
                    >
                      {emp.role}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF2EE] pt-3">
                    <span className="text-xs font-semibold text-[#5A6D5E]">
                      {emp.role === 'admin'
                        ? 'Akses Penuh'
                        : `${emp.permissions?.length ?? 0}/${permissions.length || 12} modul`}
                    </span>
                    <div className="flex gap-1.5">
                      {emp.role === 'staff' && (
                        <button
                          type="button"
                          onClick={() => openPerAccountAccess(emp)}
                          className="min-h-[38px] rounded-xl bg-[#2E7D32] px-3 text-xs font-bold text-white"
                        >
                          Atur Akses
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(emp)}
                        className="min-h-[38px] rounded-xl border border-[#2E7D32]/30 bg-[#EDF7EE] px-3.5 text-xs font-bold text-[#2E7D32]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEmployee(emp)}
                        className="min-h-[38px] rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-bold text-[#DC2626]"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <TablePagination
              page={safePage}
              totalPages={totalPages}
              total={employees.length}
              limit={pageSize}
              onPageChange={setPage}
              itemLabel="karyawan"
            />
          </>
        )}
      </div>

      {/* Add / Edit Employee Modal (with per-account permissions when role = staff) */}
      <GreenSheetModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Karyawan — ${editing.name}` : 'Tambah Karyawan Baru'}
        maxWidthClass="md:max-w-2xl"
      >
        <form onSubmit={handleSaveEmployee} className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                Nama Lengkap *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                Email Login *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                No. HP / WhatsApp
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 font-mono text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
                Role *
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'staff' | 'admin')}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
              >
                <option value="staff">Staff (Akses Khusus Per Akun)</option>
                <option value="admin">Admin (Akses Penuh)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#5A6D5E]">
              {editing ? 'Reset Password (Opsional, min. 8 karakter)' : 'Password * (min. 8 karakter)'}
            </label>
            <input
              type="password"
              required={!editing}
              minLength={editing ? undefined : 8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={editing ? 'Kosongkan jika tidak mengubah password' : 'Minimal 8 karakter'}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] focus:border-[#2E7D32] focus:outline-none"
            />
          </div>

          {/* Per-account permissions directly in form when staff */}
          {role === 'staff' && permissions.length > 0 && (
            <div className="rounded-2xl border border-[#E3ECE4] bg-[#F7FAF7] p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase text-[#2E7D32]">
                  Hak Akses Akun Ini ({formPerms.length}/{permissions.length})
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setFormPerms(permissions.map((p) => p.code))}
                    className="text-[11px] font-bold text-[#2E7D32] hover:underline"
                  >
                    Pilih Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormPerms([])}
                    className="text-[11px] font-semibold text-[#5A6D5E] hover:underline"
                  >
                    Kosongkan
                  </button>
                </div>
              </div>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {permissions.map((perm) => {
                  const checked = formPerms.includes(perm.code);
                  return (
                    <label
                      key={perm.code}
                      className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                        checked
                          ? 'border-[#2E7D32]/40 bg-[#EDF7EE] text-[#2E7D32]'
                          : 'border-[#E3ECE4] bg-white text-[#5A6D5E]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setFormPerms((prev) =>
                            prev.includes(perm.code)
                              ? prev.filter((c) => c !== perm.code)
                              : [...prev, perm.code]
                          )
                        }
                        className="h-4 w-4 accent-[#2E7D32]"
                      />
                      <span className="truncate">{perm.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#E3ECE4] bg-[#F7FAF7] px-4 py-3 text-sm font-semibold text-[#18261B]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[#2E7D32]"
            />
            Akun Aktif
          </label>

          <button
            type="submit"
            disabled={savingEmp}
            className="min-h-[46px] w-full rounded-xl bg-[#2E7D32] px-4 py-3 text-sm font-bold text-white hover:bg-[#246628] disabled:opacity-60"
          >
            {savingEmp ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambah Karyawan'}
          </button>
        </form>
      </GreenSheetModal>

      {/* Dedicated Per-Account Access Modal */}
      <GreenSheetModal
        open={accessTarget !== null}
        onClose={() => setAccessTarget(null)}
        title={accessTarget ? `Atur Akses — ${accessTarget.name}` : 'Atur Akses Staff'}
        subtitle={accessTarget ? `${accessTarget.email} • Pilih modul yang diizinkan khusus akun ini` : undefined}
        maxWidthClass="md:max-w-2xl"
      >
        {accessTarget && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#2E7D32]">
                {accessPerms.length} dari {permissions.length} modul dipilih
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAccessPerms(permissions.map((p) => p.code))}
                  className="rounded-lg border border-[#E3ECE4] px-2.5 py-1 text-xs font-semibold text-[#2E7D32] hover:bg-[#EDF7EE]"
                >
                  Pilih Semua
                </button>
                <button
                  type="button"
                  onClick={() => setAccessPerms([])}
                  className="rounded-lg border border-[#E3ECE4] px-2.5 py-1 text-xs font-semibold text-[#5A6D5E] hover:bg-[#F7FAF7]"
                >
                  Kosongkan
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {permissions.map((perm) => {
                const checked = accessPerms.includes(perm.code);
                return (
                  <label
                    key={perm.code}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3 transition-colors ${
                      checked
                        ? 'border-[#2E7D32]/40 bg-[#EDF7EE]/60'
                        : 'border-[#E3ECE4] bg-white hover:bg-[#F7FAF7]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setAccessPerms((prev) =>
                          prev.includes(perm.code)
                            ? prev.filter((c) => c !== perm.code)
                            : [...prev, perm.code]
                        )
                      }
                      className="mt-0.5 h-4 w-4 accent-[#2E7D32]"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#18261B]">{perm.name}</p>
                      <p className="font-mono text-[11px] text-[#2E7D32]">{perm.code}</p>
                    </div>
                  </label>
                );
              })}
            </div>

            <button
              type="button"
              disabled={savingAccess}
              onClick={handleSavePerAccountAccess}
              className="min-h-[46px] w-full rounded-xl bg-[#2E7D32] px-4 py-3 text-sm font-bold text-white hover:bg-[#246628] disabled:opacity-60"
            >
              {savingAccess ? 'Menyimpan...' : `Simpan Akses ${accessTarget.name}`}
            </button>
          </div>
        )}
      </GreenSheetModal>
    </AdminShell>
  );
}
