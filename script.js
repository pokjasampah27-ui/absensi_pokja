// GANTI URL DI BAWAH INI DENGAN URL WEB APP GOOGLE APPS SCRIPT KAMU
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbx1ixzDpf0L_BehUHfo4UFYbizog_VS5iElhmjde63ddRpSpyF5FqefvxunJTeWH1_78w/exec';

let appData = { employees: [], classes: [], recentAttendance: [], recentDuty: [] };
let currentTab = 'emp';

document.addEventListener('DOMContentLoaded', () => {
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('emp-date').value = today;
  document.getElementById('cls-date').value = today;

  document.getElementById('emp-name').addEventListener('change', autoFillJabatan);
  document.getElementById('form-emp').addEventListener('submit', handleEmpSubmit);
  document.getElementById('form-cls').addEventListener('submit', handleClsSubmit);

  loadData();
});

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3500);
}

function switchTab(tab) {
  currentTab = tab;
  document.getElementById('tab-emp').classList.toggle('active', tab === 'emp');
  document.getElementById('tab-cls').classList.toggle('active', tab === 'cls');
  document.getElementById('panel-emp').classList.toggle('hidden', tab !== 'emp');
  document.getElementById('panel-cls').classList.toggle('hidden', tab !== 'cls');
  renderTable();
}

async function loadData() {
  try {
    const response = await fetch(`${APPS_SCRIPT_URL}?action=getData`);
    const res = await response.json();
    if (res.status === 'success') {
      appData = res;
      populateSelects();
      renderTable();
    }
  } catch (err) {
    console.error('Gagal mengambil data:', err);
    showToast('⚠️ Gagal terhubung ke server Spreadsheet. Cek URL Apps Script!');
  }
}

function populateSelects() {
  const empSel = document.getElementById('emp-name');
  empSel.innerHTML = '<option value="">-- Pilih Nama Pegawai --</option>';
  appData.employees.forEach(emp => {
    const opt = document.createElement('option');
    opt.value = emp.nama;
    opt.dataset.role = emp.jabatan;
    opt.textContent = `${emp.nama} (${emp.jabatan})`;
    empSel.appendChild(opt);
  });

  const clsSel = document.getElementById('cls-name');
  clsSel.innerHTML = '<option value="">-- Pilih Kelas --</option>';
  appData.classes.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c;
    opt.textContent = `Kelas ${c}`;
    clsSel.appendChild(opt);
  });
}

function autoFillJabatan() {
  const sel = document.getElementById('emp-name');
  const selectedOpt = sel.options[sel.selectedIndex];
  document.getElementById('emp-role').value = selectedOpt ? (selectedOpt.dataset.role || '') : '';
}

function renderTable() {
  const head = document.getElementById('recap-head');
  const body = document.getElementById('recap-body');
  const title = document.getElementById('recap-title');

  if (currentTab === 'emp') {
    title.textContent = '📋 10 Catatan Absensi Pegawai Terbaru';
    head.innerHTML = '<th>Tanggal</th><th>Nama</th><th>Jabatan</th><th>Status</th>';
    if (!appData.recentAttendance.length) {
      body.innerHTML = '<tr><td colspan="4" style="text-align:center;">Belum ada data terbaru.</td></tr>';
      return;
    }
    body.innerHTML = appData.recentAttendance.map(r => `
      <tr>
        <td>${r.tanggal}</td>
        <td><strong>${r.nama}</strong></td>
        <td>${r.jabatan}</td>
        <td><span class="tag">${r.status}</span></td>
      </tr>
    `).join('');
  } else {
    title.textContent = '📋 10 Catatan Piket Kelas Terbaru';
    head.innerHTML = '<th>Tanggal</th><th>Kelas</th><th>Area / Info</th><th>Status</th>';
    if (!appData.recentDuty.length) {
      body.innerHTML = '<tr><td colspan="4" style="text-align:center;">Belum ada data piket kelas.</td></tr>';
      return;
    }
    body.innerHTML = appData.recentDuty.map(r => `
      <tr>
        <td>${r[2] || '-'}</td>
        <td><strong>${r[3] || '-'}</strong></td>
        <td>${r[4] || '-'}</td>
        <td><span class="tag">${r[5] || '-'}</span></td>
      </tr>
    `).join('');
  }
}

async function postToAppsScript(type, data) {
  // Menggunakan text/plain agar terhindar dari CORS preflight block oleh Google Apps Script
  const response = await fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ type, data })
  });
  return await response.json();
}

async function handleEmpSubmit(e) {
  e.preventDefault();
  const btn = document.getElementById('btn-emp');
  btn.disabled = true;
  btn.textContent = 'Menyimpan... 🌱';

  const payload = {
    tanggal: document.getElementById('emp-date').value,
    nama: document.getElementById('emp-name').value,
    jabatan: document.getElementById('emp-role').value,
    status: document.querySelector('input[name="emp-status"]:checked').value,
    keterangan: document.getElementById('emp-note').value
  };

  try {
    const res = await postToAppsScript('attendance', payload);
    showToast('🎉 ' + res.message);
    document.getElementById('emp-note').value = '';
    loadData();
  } catch (err) {
    showToast('❌ Gagal menyimpan data. Coba lagi.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Simpan Kehadiran Pegawai 🌿';
  }
}

async function handleClsSubmit(e) {
  e.preventDefault();
  const btn = document.getElementById('btn-cls');
  btn.disabled = true;
  btn.textContent = 'Menyimpan... 🌻';

  const payload = {
    tanggal: document.getElementById('cls-date').value,
    kelas: document.getElementById('cls-name').value,
    areaTugas: document.getElementById('cls-area').value,
    status: document.getElementById('cls-status').value,
    koordinator: document.getElementById('cls-coord').value,
    keterangan: document.getElementById('cls-note').value
  };

  try {
    const res = await postToAppsScript('class_duty', payload);
    showToast('🎉 ' + res.message);
    document.getElementById('cls-coord').value = '';
    document.getElementById('cls-note').value = '';
    loadData();
  } catch (err) {
    showToast('❌ Gagal menyimpan data piket kelas.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Simpan Rekap Piket Kelas 🌻';
  }
}
