/**
 * KONFIGURASI API GOOGLE APPS SCRIPT
 * Ganti DEFAULT_WEB_APP_URL dengan URL Web App (/exec) dari Google Apps Script Anda
 * sebelum di-push ke GitHub Pages / Vercel / Netlify.
 */
const DEFAULT_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbxqt6z9TEKB0Lwe-VCNsgCi7eQxcRO7MI4Hj3W1n3-h_Gd8pHo6xrSVwqLmyVhJ6CKffQ/exec";

function getApiUrl() {
  return localStorage.getItem('adiwiyata_api_url') || DEFAULT_WEB_APP_URL;
}

let appState = {
  employees: [],
  classes: [],
  options: {}
};

// Mendapatkan tanggal lokal (YYYY-MM-DD)
function getTodayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now - offset).toISOString().split('T')[0];
}

// Helper Fetch GET ke GAS (mendukung CORS redirect Google Apps Script)
async function apiGet(params = {}) {
  const baseUrl = getApiUrl();
  if (!baseUrl || baseUrl.includes('GANTI_DENGAN_DEPLOYMENT_ID_ANDA')) {
    throw new Error('URL Web App GAS belum diatur. Klik tombol "API URL" di pojok kanan atas untuk memasukkan URL /exec Anda.');
  }
  const url = new URL(baseUrl);
  Object.keys(params).forEach(k => {
    if (params[k] !== undefined && params[k] !== null && params[k] !== '') {
      url.searchParams.append(k, params[k]);
    }
  });
  const res = await fetch(url.toString(), {
    method: 'GET',
    redirect: 'follow'
  });
  return await res.json();
}

// Helper Fetch POST ke GAS (menggunakan text/plain agar bebas preflight CORS)
async function apiPost(payload = {}) {
  const baseUrl = getApiUrl();
  if (!baseUrl || baseUrl.includes('GANTI_DENGAN_DEPLOYMENT_ID_ANDA')) {
    throw new Error('URL Web App GAS belum diatur.');
  }
  const res = await fetch(baseUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8'
    },
    body: JSON.stringify(payload)
  });
  return await res.json();
}

// Pengaturan URL API via Modal (memudahkan pengujian di GitHub Pages)
async function openConfigModal() {
  const currentUrl = getApiUrl();
  const { value: newUrl } = await Swal.fire({
    title: 'Konfigurasi Endpoint GAS',
    input: 'url',
    inputLabel: 'Masukkan URL Web App Google Apps Script (/exec)',
    inputValue: currentUrl.includes('GANTI_DENGAN') ? '' : currentUrl,
    inputPlaceholder: 'https://script.google.com/macros/s/.../exec',
    showCancelButton: true,
    confirmButtonColor: '#15803d',
    confirmButtonText: 'Simpan & Hubungkan',
    cancelButtonText: 'Batal'
  });

  if (newUrl) {
    localStorage.setItem('adiwiyata_api_url', newUrl.trim());
    initApp(true);
  }
}

// Inisialisasi Aplikasi
async function initApp(showToast = false) {
  document.getElementById('global-loader').classList.remove('hidden');
  const today = getTodayISO();

  ['pgw-tanggal', 'filter-pgw-date', 'pkt-tanggal', 'filter-pkt-date'].forEach(id => {
    const el = document.getElementById(id);
    if (el && !el.value) el.value = today;
  });

  try {
    const res = await apiGet({ action: 'getInitialData' });
    if (res.success || res.status === 'success') {
      const d = res.data || {};
      appState.employees = d.employees || [];
      appState.classes = d.classes || [];
      appState.options = d;

      populateDropdowns();
      await Promise.all([
        loadAttendanceRows(),
        loadClassDutyRows(),
        loadAllRecap()
      ]);

      if (showToast) {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: 'Data tersinkronisasi',
          showConfirmButton: false,
          timer: 1500
        });
      }
    } else {
      throw new Error(res.message || 'Gagal memuat data awal dari spreadsheet');
    }
  } catch (err) {
    console.error(err);
    Swal.fire({
      icon: 'warning',
      title: 'Koneksi API Belum Siap',
      text: err.message,
      confirmButtonText: 'Atur URL API Sekarang',
      confirmButtonColor: '#15803d'
    }).then(r => {
      if (r.isConfirmed) openConfigModal();
    });
  } finally {
    document.getElementById('global-loader').classList.add('hidden');
  }
}

function populateDropdowns() {
  // Master Pegawai dari sheet EMPLOYEES
  const pgwSelect = document.getElementById('pgw-nama');
  pgwSelect.innerHTML = '<option value="">-- Pilih Pegawai --</option>' +
    appState.employees.map(emp =>
      `<option value="${emp.name}" data-id="${emp.id || ''}" data-pos="${emp.position || ''}">${emp.name}</option>`
    ).join('');

  // Status Pegawai
  const pgwStatus = document.getElementById('pgw-status');
  const empStatuses = appState.options.employeeStatusOptions || ['HADIR', 'IZIN', 'SAKIT', 'ALFA'];
  pgwStatus.innerHTML = empStatuses.map(st => `<option value="${st}">${st}</option>`).join('');

  // Master Kelas dari sheet PIKET KELAS
  const pktKelas = document.getElementById('pkt-kelas');
  pktKelas.innerHTML = '<option value="">-- Pilih Kelas --</option>' +
    appState.classes.map(cls => `<option value="${cls.className}">${cls.className}</option>`).join('');

  // Status Piket
  const pktKehadiran = document.getElementById('pkt-kehadiran');
  const piketStatuses = appState.options.piketStatusOptions || ['HADIR', 'TIDAK PIKET'];
  pktKehadiran.innerHTML = piketStatuses.map(st => `<option value="${st}">${st}</option>`).join('');

  // Kondisi Tong Sampah
  const pktKondisi = document.getElementById('pkt-kondisi');
  const kondisiOpts = appState.options.kondisiTongSampahOptions || ['BAIK', 'CUKUP', 'KOTOR', 'PENUH', 'RUSAK'];
  pktKondisi.innerHTML = kondisiOpts.map(st => `<option value="${st}">${st}</option>`).join('');

  // Respon Petugas
  const pktRespon = document.getElementById('pkt-respon');
  const responOpts = appState.options.responPetugasOptions || ['BAIK', 'CUKUP', 'KURANG', 'TIDAK ADA'];
  pktRespon.innerHTML = responOpts.map(st => `<option value="${st}">${st}</option>`).join('');
}

function onSelectEmployee() {
  const sel = document.getElementById('pgw-nama');
  const opt = sel.options[sel.selectedIndex];
  document.getElementById('pgw-jabatan').value = opt ? (opt.getAttribute('data-pos') || '') : '';
  document.getElementById('pgw-id').value = opt ? (opt.getAttribute('data-id') || '') : '';
}

function switchTab(tab) {
  ['pegawai', 'piket', 'rekap'].forEach(t => {
    document.getElementById(`view-${t}`).classList.add('hidden');
    document.getElementById(`tab-${t}`).classList.remove('tab-active');
  });
  document.getElementById(`view-${tab}`).classList.remove('hidden');
  document.getElementById(`tab-${tab}`).classList.add('tab-active');
}

function clearDateFilter(type) {
  if (type === 'pgw') {
    document.getElementById('filter-pgw-date').value = '';
    loadAttendanceRows();
  } else {
    document.getElementById('filter-pkt-date').value = '';
    loadClassDutyRows();
  }
}

// ==========================================
// PRESENSI PEGAWAI (SHEET: ATTENDANCE)
// ==========================================
async function submitAttendance(e) {
  e.preventDefault();
  const btn = document.getElementById('btn-submit-pgw');
  btn.disabled = true;
  btn.innerHTML = '<div class="loader-sm"></div> Menyimpan...';

  const payload = {
    action: 'saveAttendance',
    tanggal: document.getElementById('pgw-tanggal').value,
    idPegawai: document.getElementById('pgw-id').value,
    nama: document.getElementById('pgw-nama').value,
    jabatan: document.getElementById('pgw-jabatan').value,
    status: document.getElementById('pgw-status').value,
    keterangan: document.getElementById('pgw-keterangan').value
  };

  try {
    const res = await apiPost(payload);
    if (res.success || res.status === 'success') {
      Swal.fire('Berhasil', res.message, 'success');
      document.getElementById('pgw-keterangan').value = '';
      document.getElementById('filter-pgw-date').value = payload.tanggal;
      await Promise.all([loadAttendanceRows(), loadAllRecap()]);
    } else {
      Swal.fire('Perhatian', res.message || 'Gagal menyimpan data.', 'warning');
    }
  } catch (err) {
    Swal.fire('Error', err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Simpan Presensi';
  }
}

async function loadAttendanceRows() {
  const date = document.getElementById('filter-pgw-date').value;
  const tbody = document.getElementById('tbody-pegawai');
  tbody.innerHTML = '<tr><td colspan="6" class="py-6 text-center text-slate-400">Memuat data...</td></tr>';

  try {
    const res = await apiGet({ action: 'getAttendance', tanggal: date });
    const rows = (res.data || []).slice().reverse();

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="py-6 text-center text-slate-400">Tidak ada data presensi ditemukan.</td></tr>';
      return;
    }

    const badgeColor = {
      HADIR: 'bg-green-100 text-green-800',
      IZIN: 'bg-blue-100 text-blue-800',
      SAKIT: 'bg-amber-100 text-amber-800',
      ALFA: 'bg-red-100 text-red-800'
    };

    tbody.innerHTML = rows.map(r => `
      <tr class="hover:bg-slate-50 transition">
        <td class="py-3 px-3 text-xs text-slate-500 whitespace-nowrap">${r.tanggal || '-'}</td>
        <td class="py-3 px-3 font-medium text-slate-800">${r.nama}</td>
        <td class="py-3 px-3 text-slate-500 text-xs">${r.jabatan || '-'}</td>
        <td class="py-3 px-3">
          <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold ${badgeColor[r.status] || 'bg-slate-100 text-slate-700'}">
            ${r.status}
          </span>
        </td>
        <td class="py-3 px-3 text-xs text-slate-500">${r.keterangan || '-'}</td>
        <td class="py-3 px-3 text-center">
          <button onclick="deleteRecord('deleteAttendance', '${r.ID}')" class="text-red-500 hover:text-red-700 p-1.5 rounded hover:bg-red-50 transition" title="Hapus Baris">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="py-6 text-center text-red-500 text-xs">${err.message}</td></tr>`;
  }
}

// ==========================================
// MONITORING PIKET KELAS (SHEET: CLASS_DUTY)
// ==========================================
async function submitClassDuty(e) {
  e.preventDefault();
  const btn = document.getElementById('btn-submit-pkt');
  btn.disabled = true;
  btn.innerHTML = '<div class="loader-sm"></div> Menyimpan...';

  const payload = {
    action: 'saveClassDuty',
    tanggal: document.getElementById('pkt-tanggal').value,
    namaKelas: document.getElementById('pkt-kelas').value,
    kehadiran: document.getElementById('pkt-kehadiran').value,
    kondisiTongSampah: document.getElementById('pkt-kondisi').value,
    responPetugasPiket: document.getElementById('pkt-respon').value
  };

  try {
    const res = await apiPost(payload);
    if (res.success || res.status === 'success') {
      Swal.fire('Berhasil', res.message, 'success');
      document.getElementById('filter-pkt-date').value = payload.tanggal;
      await loadClassDutyRows();
    } else {
      Swal.fire('Perhatian', res.message || 'Gagal menyimpan data piket.', 'warning');
    }
  } catch (err) {
    Swal.fire('Error', err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Simpan Monitoring';
  }
}

async function loadClassDutyRows() {
  const date = document.getElementById('filter-pkt-date').value;
  const tbody = document.getElementById('tbody-piket');
  tbody.innerHTML = '<tr><td colspan="6" class="py-6 text-center text-slate-400">Memuat data...</td></tr>';

  try {
    const res = await apiGet({ action: 'getClassDuty', tanggal: date });
    const rows = (res.data || []).slice().reverse();

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="py-6 text-center text-slate-400">Tidak ada data piket ditemukan.</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map(r => `
      <tr class="hover:bg-slate-50 transition">
        <td class="py-3 px-3 text-xs text-slate-500 whitespace-nowrap">${r.tanggal || '-'}</td>
        <td class="py-3 px-3 font-medium text-slate-800">${r.namaKelas}</td>
        <td class="py-3 px-3">
          <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold ${r.kehadiran === 'HADIR' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}">
            ${r.kehadiran}
          </span>
        </td>
        <td class="py-3 px-3 text-xs font-medium text-slate-700">${r.kondisiTongSampah}</td>
        <td class="py-3 px-3 text-xs text-slate-600">${r.responPetugasPiket}</td>
        <td class="py-3 px-3 text-center">
          <button onclick="deleteRecord('deleteClassDuty', '${r.ID}')" class="text-red-500 hover:text-red-700 p-1.5 rounded hover:bg-red-50 transition" title="Hapus Baris">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="py-6 text-center text-red-500 text-xs">${err.message}</td></tr>`;
  }
}

// ==========================================
// HAPUS RECORD & REKAPITULASI
// ==========================================
async function deleteRecord(actionName, id) {
  const confirm = await Swal.fire({
    title: 'Hapus data ini?',
    text: 'Baris data pada spreadsheet akan dihapus.',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#dc2626',
    confirmButtonText: 'Ya, Hapus',
    cancelButtonText: 'Batal'
  });

  if (!confirm.isConfirmed) return;

  try {
    const res = await apiPost({ action: actionName, id: id });
    if (res.success || res.status === 'success') {
      Swal.fire('Terhapus', res.message, 'success');
      if (actionName === 'deleteAttendance') {
        await Promise.all([loadAttendanceRows(), loadAllRecap()]);
      } else {
        await loadClassDutyRows();
      }
    } else {
      Swal.fire('Gagal', res.message || 'Gagal menghapus data.', 'error');
    }
  } catch (err) {
    Swal.fire('Error', err.message, 'error');
  }
}

async function loadAllRecap() {
  document.getElementById('rekap-start').value = '';
  document.getElementById('rekap-end').value = '';
  await loadRecapData();
}

async function loadRecapData() {
  const startDate = document.getElementById('rekap-start').value;
  const endDate = document.getElementById('rekap-end').value;

  try {
    const res = await apiGet({ action: 'getEmployeeRecap', startDate, endDate });
    if (!(res.success || res.status === 'success')) return;

    const stats = res.data.stats || {};
    const details = res.data.details || {};

    document.getElementById('stat-hadir').innerText = stats.HADIR || 0;
    document.getElementById('stat-izin').innerText = stats.IZIN || 0;
    document.getElementById('stat-sakit').innerText = stats.SAKIT || 0;
    document.getElementById('stat-alfa').innerText = stats.ALFA || 0;

    const tbody = document.getElementById('tbody-rekap-pgw');
    const list = Object.values(details);

    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="py-6 text-center text-slate-400">Tidak ada data rekap pada periode ini.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map(item => `
      <tr class="hover:bg-slate-50 transition">
        <td class="py-3 px-3 font-medium text-slate-800">${item.nama}</td>
        <td class="py-3 px-3 text-xs text-slate-500">${item.jabatan || '-'}</td>
        <td class="py-3 px-3 text-center font-semibold text-green-700">${item.HADIR}</td>
        <td class="py-3 px-3 text-center text-blue-700">${item.IZIN}</td>
        <td class="py-3 px-3 text-center text-amber-700">${item.SAKIT}</td>
        <td class="py-3 px-3 text-center text-red-700">${item.ALFA}</td>
        <td class="py-3 px-3 text-center font-bold text-slate-800">${item.total}</td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Gagal memuat rekap:', err);
  }
}

window.addEventListener('DOMContentLoaded', () => initApp(false));
