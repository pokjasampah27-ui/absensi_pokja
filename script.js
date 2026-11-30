// GANTI URL DI BAWAH INI DENGAN URL WEB APP GOOGLE APPS SCRIPT KAMU
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyQft5nVZfobayyfM2A-eVG5hDsCB5tT_mn9QYpm27DA3Gf9bzRQI9efUjKwgRXVdjKjw/exec';

let appData = { employees: [], classes: [], recentAttendance: [], recentDuty: [] };
let currentTab = 'emp';
let verifiedAdminPin = sessionStorage.getItem('adiwiyata_admin_pin') || '';

document.addEventListener('DOMContentLoaded', () => {
  const today = new Date().toISOString().split('T')[0];
  const currentMonth = today.slice(0, 7);

  document.getElementById('emp-date').value = today;
  document.getElementById('cls-date').value = today;
  document.getElementById('admin-month').value = currentMonth;

  document.getElementById('emp-name').addEventListener('change', autoFillJabatan);
  document.getElementById('form-emp').addEventListener('submit', handleEmpSubmit);
  document.getElementById('form-cls').addEventListener('submit', handleClsSubmit);
  document.getElementById('form-pin').addEventListener('submit', verifyAdminPin);
  document.getElementById('admin-month').addEventListener('change', fetchAdminRecap);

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
  document.getElementById('tab-adm').classList.toggle('active', tab === 'adm');

  document.getElementById('panel-emp').classList.toggle('hidden', tab !== 'emp');
  document.getElementById('panel-cls').classList.toggle('hidden', tab !== 'cls');
  document.getElementById('panel-adm').classList.toggle('hidden', tab !== 'adm');
  document.getElementById('recent-card').classList.toggle('hidden', tab === 'adm');

  if (tab !== 'adm') renderTable();
}

function openAdminGate() {
  if (verifiedAdminPin) {
    switchTab('adm');
    fetchAdminRecap();
  } else {
    document.getElementById('pin-field').value = '';
    document.getElementById('pin-modal').classList.remove('hidden');
    setTimeout(() => document.getElementById('pin-field').focus(), 100);
  }
}

function closePinModal() {
  document.getElementById('pin-modal').classList.add('hidden');
}

function logoutAdmin() {
  verifiedAdminPin = '';
  sessionStorage.removeItem('adiwiyata_admin_pin');
  switchTab('emp');
  showToast('🔒 Sesi Admin dikunci.');
}

async function verifyAdminPin(e) {
  e.preventDefault();
  const inputPin = document.getElementById('pin-field').value;
  const month = document.getElementById('admin-month').value;
  const btn = document.getElementById('btn-verify-pin');
  btn.disabled = true;
  btn.textContent = 'Cek...';

  try {
    const response = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ type: 'admin_recap', pin: inputPin, month })
    });
    const res = await response.json();

    if (res.status === 'success') {
      verifiedAdminPin = inputPin;
      sessionStorage.setItem('adiwiyata_admin_pin', inputPin);
      closePinModal();
      switchTab('adm');
      renderAdminData(res);
      showToast('🔓 Selamat datang, Admin Adiwiyata!');
    } else {
      showToast('❌ ' + res.message);
      document.getElementById('pin-field').value = '';
    }
  } catch (err) {
    showToast('⚠️ Gagal memverifikasi PIN.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Masuk 🔓';
  }
}

async function fetchAdminRecap() {
  if (!verifiedAdminPin) return;
  const month = document.getElementById('admin-month').value;
  document.getElementById('adm-emp-summary').innerHTML = '<tr><td colspan="7" style="text-align:center;">Memuat data bulan ' + month + '... 🌱</td></tr>';
  document.getElementById('adm-cls-summary').innerHTML = '<tr><td colspan="5" style="text-align:center;">Memuat data bulan ' + month + '... 🌻</td></tr>';

  try {
    const response = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ type: 'admin_recap', pin: verifiedAdminPin, month })
    });
    const res = await response.json();
    if (res.status === 'success') {
      renderAdminData(res);
    } else {
      logoutAdmin();
    }
  } catch (err) {
    showToast('⚠️ Gagal memuat rekapan bulanan.');
  }
}

function switchAdminSub(sub) {
  document.getElementById('sub-emp').classList.toggle('active', sub === 'emp');
  document.getElementById('sub-cls').classList.toggle('active', sub === 'cls');
  document.getElementById('admin-content-emp').classList.toggle('hidden', sub !== 'emp');
  document.getElementById('admin-content-cls').classList.toggle('hidden', sub !== 'cls');
}

function renderAdminData(res) {
  const empSumBody = document.getElementById('adm-emp-summary');
  empSumBody.innerHTML = res.employeeSummary.map(e => `
    <tr>
      <td><strong>${e.nama}</strong></td>
      <td>${e.jabatan}</td>
      <td><span class="tag">${e.hadir}</span></td>
      <td><span class="tag tag-warn">${e.izin}</span></td>
      <td><span class="tag tag-warn">${e.sakit}</span></td>
      <td><span class="tag tag-danger">${e.alfa}</span></td>
      <td><strong>${e.total}</strong></td>
    </tr>
  `).join('');

  const empDetBody = document.getElementById('adm-emp-detail');
  empDetBody.innerHTML = res.employeeDetails.length
    ? res.employeeDetails.map(d => `
        <tr>
          <td>${d.tanggal}</td>
          <td><strong>${d.nama}</strong></td>
          <td><span class="tag">${d.status}</span></td>
          <td>${d.keterangan || '-'}</td>
        </tr>
      `).join('')
    : '<tr><td colspan="4" style="text-align:center;">Tidak ada catatan pada bulan ini.</td></tr>';

  const clsSumBody = document.getElementById('adm-cls-summary');
  clsSumBody.innerHTML = res.classSummary.length
    ? res.classSummary.map(c => `
        <tr>
          <td><strong>${c.kelas}</strong></td>
          <td><span class="tag">${c.terlaksana}</span></td>
          <td><span class="tag tag-warn">${c.sebagian}</span></td>
          <td><span class="tag tag-danger">${c.tidak}</span></td>
          <td><strong>${c.total}</strong></td>
        </tr>
      `).join('')
    : '<tr><td colspan="5" style="text-align:center;">Belum ada rekapan piket kelas pada bulan ini.</td></tr>';

  const clsDetBody = document.getElementById('adm-cls-detail');
  clsDetBody.innerHTML = res.classDetails.length
    ? res.classDetails.map(d => `
        <tr>
          <td>${d.tanggal}</td>
          <td><strong>${d.kelas}</strong></td>
          <td>${d.area}</td>
          <td><span class="tag">${d.status}</span></td>
          <td>${d.koordinator} ${d.keterangan ? '(' + d.keterangan + ')' : ''}</td>
        </tr>
      `).join('')
    : '<tr><td colspan="5" style="text-align:center;">Tidak ada log piket kelas pada bulan ini.</td></tr>';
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
    body.innerHTML = appData.recentAttendance.length
      ? appData.recentAttendance.map(r => `
          <tr>
            <td>${r.tanggal}</td>
            <td><strong>${r.nama}</strong></td>
            <td>${r.jabatan}</td>
            <td><span class="tag">${r.status}</span></td>
          </tr>
        `).join('')
      : '<tr><td colspan="4" style="text-align:center;">Belum ada data terbaru.</td></tr>';
  } else {
    title.textContent = '📋 10 Catatan Piket Kelas Terbaru';
    head.innerHTML = '<th>Tanggal</th><th>Kelas</th><th>Area / Info</th><th>Status</th>';
    body.innerHTML = appData.recentDuty.length
      ? appData.recentDuty.map(r => `
          <tr>
            <td>${r[2] || '-'}</td>
            <td><strong>${r[3] || '-'}</strong></td>
            <td>${r[4] || '-'}</td>
            <td><span class="tag">${r[5] || '-'}</span></td>
          </tr>
        `).join('')
      : '<tr><td colspan="4" style="text-align:center;">Belum ada data piket kelas.</td></tr>';
  }
}

async function postToAppsScript(type, data) {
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
