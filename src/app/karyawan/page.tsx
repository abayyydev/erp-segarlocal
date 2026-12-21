'use client';

import { FormEvent, useEffect, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import GreenSheetModal from '@/components/GreenSheetModal';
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
  created_at: string;
}

interface PermissionItem {
  id: number;
  code: string;
  name: string;
  description: string | null;
}

interface PermissionMatrix {
  permissions: PermissionItem[];
  staff_permissions: string[];
}

export default function KaryawanPage() {
  const [activeTab, setActiveTab] = useState<'employees' | 'roles'>('employees');

  // Employees state
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [search, setSearch] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedEmpKey, setLoadedEmpKey] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EmployeeRow | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'staff' | 'admin'>('staff');
  const [password, setPassword] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [savingEmp, setSavingEmp] = useState(false);

  // Role permissions state
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [loadedPerms, setLoadedPerms] = useState(false);
  const [savingPerms, setSavingPerms] = useState(false);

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
    apiRequest<PermissionMatrix>('/admin/roles/permissions', {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (cancelled) return;
        setPermissions(res.data?.permissions || []);
        setSelectedCodes(res.data?.staff_permissions || []);
        setLoadedPerms(true);
      })
      .catch(() => {
        if (!cancelled) setLoadedPerms(true);
      });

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
    setModalOpen(true);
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

      if (editing) {
        await apiRequest(`/admin/employees/${editing.id}`, {
          method: 'PUT',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        });
        await showSuccessToast('Data karyawan diperbarui');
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

  function togglePermission(code: string) {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  async function handleSavePermissions() {
    const ok = await confirmAction({
      title: 'Simpan Hak Akses Role Staff?',
      text: `Role Staff akan memiliki ${selectedCodes.length} izin modul aktif.`,
      confirmText: 'Ya, Simpan',
    });
    if (!ok) return;

    setSavingPerms(true);
    try {
      await apiRequest('/admin/roles/staff/permissions', {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ permissions: selectedCodes }),
      });
      await showSuccessToast('Hak akses role staff diperbarui');
    } catch (err) {
      await showErrorAlert(
        'Gagal Memperbarui Role',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setSavingPerms(false);
    }
  }

  return (
    <AdminShell title="Karyawan" requiredPermission="__admin_only__">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-xl font-bold text-[#18261B] md:text-2xl">
              Karyawan &amp; Akses Role
            </h1>
            <p className="text-xs text-[#5A6D5E] sm:text-sm">
              Kelola akun internal SegarLokal.id dan atur hak akses permission untuk role Staff
            </p>
          </div>
          {activeTab === 'employees' && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#2E7D32] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#246628]"
            >
              + Tambah Karyawan
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-2 rounded-2xl border border-[#E3ECE4] bg-white p-2 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab('employees')}
            className={`min-h-[42px] flex-1 rounded-xl text-sm font-bold transition-colors ${
              activeTab === 'employees'
                ? 'bg-[#2E7D32] text-white'
                : 'text-[#5A6D5E] hover:bg-[#EDF7EE] hover:text-[#2E7D32]'
            }`}
          >
            Daftar Karyawan ({employees.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('roles')}
            className={`min-h-[42px] flex-1 rounded-xl text-sm font-bold transition-colors ${
              activeTab === 'roles'
                ? 'bg-[#2E7D32] text-white'
                : 'text-[#5A6D5E] hover:bg-[#EDF7EE] hover:text-[#2E7D32]'
            }`}
          >
            Akses Role Staff ({selectedCodes.length}/{permissions.length})
          </button>
        </div>

        {/* TAB 1: EMPLOYEES */}
        {activeTab === 'employees' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#E3ECE4] bg-white p-3.5 shadow-xs">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, email, atau no. HP karyawan..."
                className="min-h-[42px] w-full rounded-xl border border-[#E3ECE4] bg-white px-3.5 text-sm text-[#18261B] placeholder:text-[#9AA99D] focus:border-[#2E7D32] focus:outline-none sm:max-w-md"
              />
            </div>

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
                        <th className="px-4 py-3.5">Role</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="px-4 py-3.5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF2EE]">
                      {employees.map((emp) => (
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
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                                emp.role === 'admin'
                                  ? 'bg-[#2E7D32] text-white'
                                  : 'bg-[#EDF7EE] text-[#2E7D32]'
                              }`}
                            >
                              {emp.role}
                            </span>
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
                          <td className="px-4 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => openEdit(emp)}
                              className="rounded-xl border border-[#2E7D32]/30 bg-[#EDF7EE] px-3 py-1.5 text-xs font-bold text-[#2E7D32] hover:bg-[#DCEFD9]"
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Native Mobile Card List */}
                <div className="space-y-3 md:hidden">
                  {employees.map((emp) => (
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
                      <div className="mt-3 flex items-center justify-between border-t border-[#EDF2EE] pt-3">
                        <span className="text-xs font-semibold text-[#5A6D5E]">
                          {emp.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                        <button
                          type="button"
                          onClick={() => openEdit(emp)}
                          className="min-h-[38px] rounded-xl border border-[#2E7D32]/30 bg-[#EDF7EE] px-3.5 text-xs font-bold text-[#2E7D32]"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 2: ROLE PERMISSIONS */}
        {activeTab === 'roles' && (
          <div className="rounded-2xl border border-[#E3ECE4] bg-white p-5 shadow-xs">
            <div className="flex flex-col gap-3 border-b border-[#EDF2EE] pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-heading text-base font-bold text-[#18261B]">
                  Matriks Hak Akses Role Staff
                </h2>
                <p className="text-xs text-[#5A6D5E]">
                  Role <strong>Admin</strong> selalu memiliki akses penuh. Centang modul yang diizinkan untuk karyawan dengan role <strong>Staff</strong>.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCodes(permissions.map((p) => p.code))}
                  className="rounded-xl border border-[#E3ECE4] px-3 py-1.5 text-xs font-semibold text-[#2E7D32] hover:bg-[#EDF7EE]"
                >
                  Pilih Semua
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCodes([])}
                  className="rounded-xl border border-[#E3ECE4] px-3 py-1.5 text-xs font-semibold text-[#5A6D5E] hover:bg-[#F7FAF7]"
                >
                  Kosongkan
                </button>
              </div>
            </div>

            {!loadedPerms ? (
              <div className="mt-4 space-y-2.5">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-14 animate-pulse rounded-xl bg-[#F7FAF7]" />
                ))}
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {permissions.map((perm) => {
                  const checked = selectedCodes.includes(perm.code);
                  return (
                    <label
                      key={perm.code}
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition-colors ${
                        checked
                          ? 'border-[#2E7D32]/40 bg-[#EDF7EE]/55'
                          : 'border-[#E3ECE4] bg-white hover:bg-[#F7FAF7]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePermission(perm.code)}
                        className="mt-0.5 h-4 w-4 accent-[#2E7D32]"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#18261B]">
                          {perm.name}
                        </p>
                        <p className="font-mono text-[11px] text-[#2E7D32]">
                          {perm.code}
                        </p>
                        {perm.description && (
                          <p className="mt-0.5 text-xs text-[#5A6D5E]">
                            {perm.description}
                          </p>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            )}

            <div className="mt-5 flex justify-end border-t border-[#EDF2EE] pt-4">
              <button
                type="button"
                disabled={savingPerms}
                onClick={handleSavePermissions}
                className="min-h-[46px] w-full rounded-xl bg-[#2E7D32] px-6 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#246628] disabled:opacity-60 sm:w-auto"
              >
                {savingPerms ? 'Menyimpan...' : 'Simpan Hak Akses Staff'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Employee Modal / Bottom Sheet */}
      <GreenSheetModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Karyawan — ${editing.name}` : 'Tambah Karyawan Baru'}
      >
        <form onSubmit={handleSaveEmployee} className="space-y-4">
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                <option value="staff">Staff Operasional</option>
                <option value="admin">Admin Penuh</option>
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
    </AdminShell>
  );
}
