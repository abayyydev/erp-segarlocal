import Swal from 'sweetalert2';

const baseTheme = {
  background: '#FFFFFF',
  color: '#18261B',
  confirmButtonColor: '#2E7D32',
  cancelButtonColor: '#F3F6F4',
  customClass: {
    popup: 'segar-swal-popup',
    confirmButton: 'segar-swal-confirm',
    cancelButton: 'segar-swal-cancel',
  },
};

export function showSuccessToast(title: string) {
  return Swal.fire({
    ...baseTheme,
    toast: true,
    position: 'top-end',
    icon: 'success',
    iconColor: '#2E7D32',
    title,
    showConfirmButton: false,
    timer: 2600,
    timerProgressBar: true,
  });
}

export function showInfoToast(title: string) {
  return Swal.fire({
    ...baseTheme,
    toast: true,
    position: 'top-end',
    icon: 'info',
    iconColor: '#2E7D32',
    title,
    showConfirmButton: false,
    timer: 2600,
    timerProgressBar: true,
  });
}

export function showErrorAlert(title: string, text?: string) {
  return Swal.fire({
    ...baseTheme,
    icon: 'error',
    iconColor: '#DC2626',
    title,
    text,
    confirmButtonText: 'Mengerti',
  });
}

export async function confirmAction({
  title,
  text,
  confirmText = 'Ya, Lanjutkan',
  destructive = false,
}: {
  title: string;
  text?: string;
  confirmText?: string;
  destructive?: boolean;
}): Promise<boolean> {
  const result = await Swal.fire({
    ...baseTheme,
    icon: 'warning',
    iconColor: destructive ? '#DC2626' : '#2E7D32',
    title,
    text,
    showCancelButton: true,
    confirmButtonColor: destructive ? '#DC2626' : '#2E7D32',
    confirmButtonText: confirmText,
    cancelButtonText: 'Batal',
    reverseButtons: true,
  });
  return result.isConfirmed;
}
