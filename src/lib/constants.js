export const KECAMATAN = ['Aertembaga','Girian','Lembeh Selatan','Lembeh Utara','Madidir','Maesa','Matuari','Ranowulu'];
export const STATUS = {
  menunggu: { label: 'Menunggu', color: '#d99b27', className: 'warning' },
  diperiksa: { label: 'Sedang diperiksa', color: '#3979c8', className: 'info' },
  terkonfirmasi: { label: 'Terkonfirmasi', color: '#269568', className: 'success' },
  ditolak: { label: 'Ditolak', color: '#d05252', className: 'danger' }
};
export const CATEGORIES = ['Sengketa atau perselisihan tanah','Batas atau patok bidang tanah','Dugaan penyerobotan tanah','Permasalahan sertifikat tanah','Penguasaan atau pemanfaatan tanah','Permasalahan pertanahan lainnya'];
export const BITUNG_CENTER = [-1.445, 125.182];
export const formatDate = (value) => value ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '-';
export const makeReportNumber = () => `PPT-${new Date().getFullYear()}-${Math.random().toString(36).slice(2,8).toUpperCase()}`;
