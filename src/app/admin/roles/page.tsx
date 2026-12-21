'use client';

import { useEffect, useState } from 'react';
import AdminShell from '@/components/AdminShell';
import { apiRequest } from '@/lib/api';
import { getAuthHeaders } from '@/lib/auth';
import { showErrorAlert, showSuccessToast } from '@/lib/swal';

interface PermissionItem {
  id: number;
  code: string;
  name: string;
  description: string | null;
}

interface RoleMatrixResponse {
  permissions: PermissionItem[];
  staff_permissions: string[];
}

export default function AdminRoleSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    apiRequest<RoleMatrixResponse>('/admin/roles/permissions', {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (!cancelled) {
          setPermissions(res.data?.permissions || []);
          setSelectedCodes(res.data?.staff_permissions || []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          showErrorAlert(
            'Gagal memuat daftar permission',
            err instanceof Error ? err.message : undefined
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function toggleCode(code: string) {
    setSelectedCodes((prev) =>
      prev.includes(code)
        ? prev.filter((item) => item !== code)
        : [...prev, code]
    );
  }

  async function handleSave() {
    setSaving(true);
    try {
      const res = await apiRequest<{ staff_permissions: string[] }>(
        '/admin/roles/staff/permissions',
        {
          method: 'PUT',
          headers: getAuthHeaders(),
          body: JSON.stringify({ permissions: selectedCodes }),
        }
      );
      setSelectedCodes(res.data?.staff_permissions || selectedCodes);
      await showSuccessToast('Hak akses role Staff berhasil disimpan');
    } catch (err) {
      await showErrorAlert(
        'Gagal menyimpan hak akses Staff',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell title="Hak Akses Role Staff" requiredPermission="__admin_only__">
      <p className="text-sm text-[#94A398]">
        Pilih fitur yang boleh diakses oleh pengguna dengan role Staff. Role
        Admin selalu memiliki seluruh akses.
      </p>

      {loading && (
        <p className="mt-6 text-sm text-[#94A398]">Memuat hak akses...</p>
      )}

      {!loading && (
        <div className="mt-6 rounded-2xl border border-[#263329] bg-[#161E18] p-5">
          <div className="divide-y divide-[#263329]">
            {permissions.map((perm) => {
              const checked = selectedCodes.includes(perm.code);
              return (
                <label
                  key={perm.code}
                  className="flex cursor-pointer items-start gap-3 py-3.5 hover:bg-[#202B22]"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCode(perm.code)}
                    className="mt-1 h-4 w-4 accent-[#22C55E]"
                  />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-white">
                        {perm.name}
                      </span>
                      <code className="rounded bg-[#1D2B20] px-1.5 py-0.5 font-mono text-xs text-[#22C55E]">
                        {perm.code}
                      </code>
                    </div>
                    {perm.description && (
                      <p className="mt-0.5 text-xs text-[#94A398]">
                        {perm.description}
                      </p>
                    )}
                  </div>
                </label>
              );
            })}
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="rounded-lg bg-[#22C55E] px-5 py-2.5 text-sm font-semibold text-[#08120B] disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan Staff'}
            </button>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
