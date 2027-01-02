// ================= KONFIGURASI SUPABASE =================
const SUPABASE_URL = 'https://zmuvsqzembfiepljpara.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_MJdyVToAjvBC2OIYx8uV1Q_iQpqT4XV';
// ========================================================

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const SUB_KEGIATAN_BAKU = {
  'Sekretariat': [
    'Administrasi Perkantoran',
    'Aset',
    'Kepegawaian',
    'Keuangan',
    'Perencanaan Keuangan'
  ],
  'Bidang Ideologi, Wawasan Kebangsaan, dan Karakter Bangsa': [
    'Sub Pelaksanaan Kebijakan Bidang Ideologi Wasbang',
    'Sub Pembentukan Paskibraka'
  ],
  'Bidang Politik Dalam Negeri': [
    'Sub Pelaksanaan Kebijakan di Bidang Politik',
    'Sub Pelaksanaan Koordinasi di Bidang Politik',
    'Sub Pelaksanaan Monitoring di Bidang Politik'
  ],
  'Bidang Kewaspadaan Nasional dan Penanganan Konflik': [
    'Sub Penyusunan Program Kerja di Bidang Wasnas',
    'Sub Penyusunan Bahan Perumusan Kebijakan di Bidang Wasnas',
    'Sub Pelaksanaan Kebijakan di Bidang Wasnas',
    'Sub Pelaksanaan Koordinasi di Bidang Wasnas',
    'Sub Pelaksanaan Monitoring dan Pelaporan Bidang Wasnas',
    'Sub Pelaksanaan Forkopimda'
  ],
  'Bidang Ketahanan Ekonomi, Sosial, Budaya, Agama, dan Organisasi Kemasyarakatan': [
    'Sub Pelaksanaan Kebijakan di Bidang Ormas',
    'Sub Pelaksanaan Monitoring di Bidang Ormas',
    'Sub Penyusunan Program Kerja di Bidang Ketahanan Ekonomi',
    'Sub Penyusunan Bahan Perumusan Kebijakan di Bidang Ketahanan Ekonomi'
  ]
};

const DAFTAR_BIDANG = Object.keys(SUB_KEGIATAN_BAKU);

let currentUser = null;
let allDocs = [];
let allFolders = [];

// State navigasi folder saat ini
const nav = {
  tahun: null,       // contoh: 2025
  bidang: null,      // contoh: 'Sekretariat'
  sub: null,         // contoh: 'Kepegawaian'
  path: ''           // contoh: 'Anjab ABK 2025' atau 'Anjab ABK 2025/Lampiran'
};

// Elemen DOM
const loginSection = document.getElementById('login-section');
const appSection = document.getElementById('app-section');
const loginForm = document.getElementById('login-form');
const loginError = document.getElementById('login-error');
const btnLogin = document.getElementById('btn-login');
const userEmailLabel = document.getElementById('user-email-label');

const globalSearch = document.getElementById('global-search');
const btnClearSearch = document.getElementById('btn-clear-search');
const folderActions = document.getElementById('folder-actions');
const breadcrumbEl = document.getElementById('breadcrumb');
const explorerEl = document.getElementById('explorer-container');

const uploadModal = document.getElementById('upload-modal');
const uploadForm = document.getElementById('upload-form');
const uploadLocationLabel = document.getElementById('upload-location-label');
const upJudul = document.getElementById('up-judul');
const upFile = document.getElementById('up-file');
const fileSelectedInfo = document.getElementById('file-selected-info');
const btnSubmitUpload = document.getElementById('btn-submit-upload');

// Helper
function showToast(msg, isError = false) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-medium text-white ${
    isError ? 'bg-red-600' : 'bg-emerald-600'
  }`;
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 4000);
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatSize(bytes) {
  if (!bytes) return '0 KB';
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(2)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// Autentikasi
async function checkSession() {
  const { data: { session } } = await db.auth.getSession();
  if (session?.user) showApp(session.user);
  else showLogin();
}

function showLogin() {
  currentUser = null;
  appSection.classList.add('hidden');
  loginSection.classList.remove('hidden');
}

function showApp(user) {
  currentUser = user;
  userEmailLabel.textContent = user.email;
  loginSection.classList.add('hidden');
  appSection.classList.remove('hidden');
  loadAllData();
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.classList.add('hidden');
  btnLogin.disabled = true;
  btnLogin.textContent = 'Memeriksa akun...';

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  const { data, error } = await db.auth.signInWithPassword({ email, password });
  btnLogin.disabled = false;
  btnLogin.textContent = 'Masuk ke Aplikasi';

  if (error) {
    loginError.textContent = 'Email atau password salah.';
    loginError.classList.remove('hidden');
    return;
  }
  showApp(data.user);
});

document.getElementById('btn-logout').addEventListener('click', async () => {
  await db.auth.signOut();
  showLogin();
});

// Muat Semua Data (Dokumen + Folder)
async function loadAllData() {
  explorerEl.innerHTML = `<div class="bg-white rounded-2xl p-8 text-center text-sm text-slate-500">Memuat arsip...</div>`;

  const [docsRes, foldersRes] = await Promise.all([
    db.from('arsip_dokumen').select('*').order('created_at', { ascending: false }),
    db.from('arsip_folder').select('*').order('nama_folder', { ascending: true })
  ]);

  if (docsRes.error) {
    showToast('Gagal memuat dokumen: ' + docsRes.error.message, true);
    return;
  }
  if (foldersRes.error) {
    showToast('Gagal memuat folder (pastikan SQL tahap 1 sudah dijalankan): ' + foldersRes.error.message, true);
    return;
  }

  allDocs = docsRes.data || [];
  allFolders = foldersRes.data || [];
  renderView();
}

// Navigasi
window.goHome = function () {
  nav.tahun = null; nav.bidang = null; nav.sub = null; nav.path = '';
  globalSearch.value = '';
  btnClearSearch.classList.add('hidden');
  renderView();
};

window.openTahun = function (t) {
  nav.tahun = Number(t); nav.bidang = null; nav.sub = null; nav.path = '';
  renderView();
};

window.openBidang = function (b) {
  nav.bidang = b; nav.sub = null; nav.path = '';
  renderView();
};

window.openSub = function (s) {
  nav.sub = s; nav.path = '';
  renderView();
};

window.openFolderPath = function (p) {
  nav.path = p;
  renderView();
};

// Render Breadcrumb
function renderBreadcrumb() {
  const parts = [];
  parts.push(`<button onclick="goHome()" class="font-semibold text-blue-800 hover:underline">Beranda</button>`);

  if (nav.tahun) {
    parts.push(`<span class="text-slate-400">/</span>`);
    parts.push(`<button onclick="openTahun(${nav.tahun})" class="font-semibold text-blue-800 hover:underline">Tahun ${nav.tahun}</button>`);
  }
  if (nav.bidang) {
    parts.push(`<span class="text-slate-400">/</span>`);
    parts.push(`<button onclick="openBidang('${escapeHtml(nav.bidang).replace(/'/g, "\\'")}')" class="font-semibold text-blue-800 hover:underline">${escapeHtml(nav.bidang)}</button>`);
  }
  if (nav.sub) {
    parts.push(`<span class="text-slate-400">/</span>`);
    parts.push(`<button onclick="openSub('${escapeHtml(nav.sub).replace(/'/g, "\\'")}')" class="font-semibold text-blue-800 hover:underline">${escapeHtml(nav.sub)}</button>`);
  }
  if (nav.path) {
    const segments = nav.path.split('/');
    let acc = '';
    segments.forEach((seg, idx) => {
      acc = idx === 0 ? seg : `${acc}/${seg}`;
      const safeAcc = escapeHtml(acc).replace(/'/g, "\\'");
      parts.push(`<span class="text-slate-400">/</span>`);
      parts.push(`<button onclick="openFolderPath('${safeAcc}')" class="font-semibold text-blue-800 hover:underline">${escapeHtml(seg)}</button>`);
    });
  }

  breadcrumbEl.innerHTML = parts.join('');
}

// Render Tampilan Utama
function renderView() {
  const q = globalSearch.value.trim().toLowerCase();
  if (q) {
    folderActions.classList.add('hidden');
    breadcrumbEl.innerHTML = `<span class="text-slate-500">Hasil pencarian global untuk: <strong class="text-slate-800">"${escapeHtml(q)}"</strong></span>`;
    renderSearchResults(q);
    return;
  }

  renderBreadcrumb();

  // Tampilkan tombol "+ Folder Baru" & "+ Upload di Sini" hanya jika sudah masuk Sub Kegiatan
  if (nav.tahun && nav.bidang && nav.sub) {
    folderActions.classList.remove('hidden');
  } else {
    folderActions.classList.add('hidden');
  }

  // LEVEL 0: PILIH TAHUN
  if (!nav.tahun) {
    const tahunSet = new Set([2025, 2026, 2027, new Date().getFullYear()]);
    allDocs.forEach(d => tahunSet.add(d.tahun));
    allFolders.forEach(f => tahunSet.add(f.tahun));
    const years = [...tahunSet].sort((a, b) => b - a);

    explorerEl.innerHTML = `
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        ${years.map(y => {
          const count = allDocs.filter(d => d.tahun === y).length;
          return `
            <div onclick="openTahun(${y})" class="cursor-pointer bg-white hover:bg-blue-50/50 border border-slate-200 hover:border-blue-400 rounded-2xl p-5 shadow-sm transition flex flex-col items-center text-center gap-2">
              <div class="w-14 h-14 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center">
                <svg class="w-8 h-8" fill="currentColor" viewBox="0 0 20 20"><path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z"/></svg>
              </div>
              <h3 class="font-bold text-slate-900 text-lg">Tahun ${y}</h3>
              <span class="text-xs text-slate-500">${count} dokumen</span>
            </div>
          `;
        }).join('')}
      </div>`;
    return;
  }

  // LEVEL 1: PILIH BIDANG
  if (!nav.bidang) {
    explorerEl.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        ${DAFTAR_BIDANG.map(b => {
          const count = allDocs.filter(d => d.tahun === nav.tahun && d.bidang === b).length;
          const safeB = escapeHtml(b).replace(/'/g, "\\'");
          return `
            <div onclick="openBidang('${safeB}')" class="cursor-pointer bg-white hover:bg-blue-50/50 border border-slate-200 hover:border-blue-400 rounded-2xl p-4 shadow-sm transition flex items-center gap-4">
              <div class="w-12 h-12 bg-blue-100 text-blue-800 rounded-xl flex items-center justify-center shrink-0">
                <svg class="w-7 h-7" fill="currentColor" viewBox="0 0 20 20"><path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z"/></svg>
              </div>
              <div class="min-w-0">
                <h3 class="font-bold text-slate-900 text-sm leading-snug">${escapeHtml(b)}</h3>
                <span class="text-xs text-slate-500">${count} dokumen</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>`;
    return;
  }

  // LEVEL 2: PILIH SUB KEGIATAN
  if (!nav.sub) {
    const presetSubs = SUB_KEGIATAN_BAKU[nav.bidang] || [];
    const customSubs = allDocs
      .filter(d => d.tahun === nav.tahun && d.bidang === nav.bidang)
      .map(d => d.sub_kegiatan);
    const subs = [...new Set([...presetSubs, ...customSubs])];

    explorerEl.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        ${subs.map(s => {
          const count = allDocs.filter(d => d.tahun === nav.tahun && d.bidang === nav.bidang && d.sub_kegiatan === s).length;
          const safeS = escapeHtml(s).replace(/'/g, "\\'");
          return `
            <div onclick="openSub('${safeS}')" class="cursor-pointer bg-white hover:bg-blue-50/50 border border-slate-200 hover:border-blue-400 rounded-2xl p-4 shadow-sm transition flex items-center gap-3.5">
              <div class="w-11 h-11 bg-amber-100 text-amber-600 rounded-xl flex items-center justify-center shrink-0">
                <svg class="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z"/></svg>
              </div>
              <div class="min-w-0">
                <h3 class="font-bold text-slate-900 text-sm leading-snug">${escapeHtml(s)}</h3>
                <span class="text-xs text-slate-500">${count} dokumen</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>`;
    return;
  }

  // LEVEL 3+: ISI FOLDER (SUB-FOLDER BERTINGKAT + BERKAS)
  const childFolders = allFolders.filter(f =>
    f.tahun === nav.tahun &&
    f.bidang === nav.bidang &&
    f.sub_kegiatan === nav.sub &&
    (f.parent_path || '') === nav.path
  );

  const currentDocs = allDocs.filter(d =>
    d.tahun === nav.tahun &&
    d.bidang === nav.bidang &&
    d.sub_kegiatan === nav.sub &&
    (d.folder_path || '') === nav.path
  );

  if (childFolders.length === 0 && currentDocs.length === 0) {
    explorerEl.innerHTML = `
      <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
        <p class="text-slate-600 font-medium text-sm">Folder ini masih kosong.</p>
        <p class="text-slate-400 text-xs">Klik <strong>+ Folder Baru</strong> untuk membuat kamar/folder, atau <strong>+ Upload di Sini</strong> untuk menaruh berkas.</p>
      </div>`;
    return;
  }

  let html = '';

  // Bagian Daftar Folder
  if (childFolders.length > 0) {
    html += `
      <div>
        <h2 class="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5">Folder (${childFolders.length})</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          ${childFolders.map(f => {
            const nextPath = nav.path ? `${nav.path}/${f.nama_folder}` : f.nama_folder;
            const safeNext = escapeHtml(nextPath).replace(/'/g, "\\'");
            const insideCount = allDocs.filter(d =>
              d.tahun === nav.tahun && d.bidang === nav.bidang && d.sub_kegiatan === nav.sub &&
              (d.folder_path === nextPath || (d.folder_path || '').startsWith(nextPath + '/'))
            ).length;

            return `
              <div class="bg-white hover:bg-blue-50/40 border border-slate-200 hover:border-blue-400 rounded-2xl p-3.5 shadow-sm transition flex items-center justify-between gap-2">
                <div onclick="openFolderPath('${safeNext}')" class="cursor-pointer flex items-center gap-3 min-w-0 flex-1">
                  <div class="w-10 h-10 bg-amber-100 text-amber-600 rounded-xl flex items-center justify-center shrink-0">
                    <svg class="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z"/></svg>
                  </div>
                  <div class="min-w-0">
                    <h3 class="font-bold text-slate-900 text-sm truncate" title="${escapeHtml(f.nama_folder)}">${escapeHtml(f.nama_folder)}</h3>
                    <span class="text-[11px] text-slate-500">${insideCount} dokumen di dalam</span>
                  </div>
                </div>
                <button onclick="deleteFolder('${f.id}', '${safeNext}')" title="Hapus Folder"
                  class="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition shrink-0">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                </button>
              </div>
            `;
          }).join('')}
        </div>
      </div>`;
  }

  // Bagian Daftar Berkas
  if (currentDocs.length > 0) {
    html += `
      <div>
        <h2 class="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5">Berkas (${currentDocs.length})</h2>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          ${currentDocs.map(doc => renderDocCard(doc, false)).join('')}
        </div>
      </div>`;
  }

  explorerEl.innerHTML = html;
}

function renderSearchResults(q) {
  const filtered = allDocs.filter(doc => {
    const text = `${doc.judul_dokumen} ${doc.nama_file} ${doc.sub_kegiatan} ${doc.bidang} ${doc.folder_path || ''} ${doc.tahun}`.toLowerCase();
    return text.includes(q);
  });

  if (filtered.length === 0) {
    explorerEl.innerHTML = `<div class="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">Tidak ditemukan dokumen yang cocok.</div>`;
    return;
  }

  explorerEl.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
      ${filtered.map(doc => renderDocCard(doc, true)).join('')}
    </div>`;
}

function renderDocCard(doc, showFullPath) {
  const isPdf = doc.nama_file.toLowerCase().endsWith('.pdf');
  const badgeColor = isPdf ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700';
  const badgeText = isPdf ? 'PDF' : 'WORD';
  const tgl = new Date(doc.created_at).toLocaleDateString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric'
  });
  const lokasi = [doc.tahun, doc.bidang, doc.sub_kegiatan, doc.folder_path].filter(Boolean).join(' / ');

  return `
    <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-3">
      <div>
        <div class="flex items-center justify-between gap-2 mb-1.5">
          <span class="px-2 py-0.5 rounded-lg text-[11px] font-bold ${badgeColor}">${badgeText}</span>
          <span class="text-[11px] text-slate-400">${tgl}</span>
        </div>
        <h3 class="font-bold text-slate-900 text-sm sm:text-base leading-snug">${escapeHtml(doc.judul_dokumen)}</h3>
        ${showFullPath ? `<p class="text-[11px] text-blue-800 mt-1 break-words">${escapeHtml(lokasi)}</p>` : ''}
        <p class="text-[11px] text-slate-400 mt-1 truncate" title="${escapeHtml(doc.nama_file)}">${escapeHtml(doc.nama_file)} (${formatSize(doc.ukuran_file)})</p>
      </div>
      <div class="flex items-center gap-2 pt-2 border-t border-slate-100">
        ${isPdf ? `
          <button onclick="openDocument('${doc.id}', false)"
            class="flex-1 py-1.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition">
            Lihat PDF
          </button>` : ''}
        <button onclick="openDocument('${doc.id}', true)"
          class="flex-1 py-1.5 px-3 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold transition">
          Unduh
        </button>
        <button onclick="deleteDocument('${doc.id}')"
          class="py-1.5 px-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold transition">
          Hapus
        </button>
      </div>
    </div>`;
}

// Buat Folder Baru
document.getElementById('btn-new-folder').addEventListener('click', async () => {
  const nama = prompt('Masukkan nama folder baru:');
  if (!nama || !nama.trim()) return;

  const cleanFolder = nama.trim().replace(/[\/\\]/g, '-');
  const exists = allFolders.some(f =>
    f.tahun === nav.tahun &&
    f.bidang === nav.bidang &&
    f.sub_kegiatan === nav.sub &&
    (f.parent_path || '') === nav.path &&
    f.nama_folder.toLowerCase() === cleanFolder.toLowerCase()
  );

  if (exists) {
    showToast('Folder dengan nama tersebut sudah ada di sini.', true);
    return;
  }

  const { error } = await db.from('arsip_folder').insert({
    tahun: nav.tahun,
    bidang: nav.bidang,
    sub_kegiatan: nav.sub,
    parent_path: nav.path,
    nama_folder: cleanFolder
  });

  if (error) {
    showToast('Gagal membuat folder: ' + error.message, true);
    return;
  }

  showToast(`Folder "${cleanFolder}" berhasil dibuat.`);
  loadAllData();
});

// Hapus Folder (hanya jika kosong agar file tidak terhapus tidak sengaja)
window.deleteFolder = async function (folderId, fullPath) {
  const hasSubFolders = allFolders.some(f =>
    f.tahun === nav.tahun && f.bidang === nav.bidang && f.sub_kegiatan === nav.sub &&
    (f.parent_path === fullPath || (f.parent_path || '').startsWith(fullPath + '/'))
  );
  const hasDocs = allDocs.some(d =>
    d.tahun === nav.tahun && d.bidang === nav.bidang && d.sub_kegiatan === nav.sub &&
    (d.folder_path === fullPath || (d.folder_path || '').startsWith(fullPath + '/'))
  );

  if (hasSubFolders || hasDocs) {
    showToast('Kosongkan dulu isi folder (hapus file/sub-folder di dalamnya) sebelum menghapus folder ini.', true);
    return;
  }

  if (!confirm('Yakin ingin menghapus folder ini?')) return;

  const { error } = await db.from('arsip_folder').delete().eq('id', folderId);
  if (error) {
    showToast('Gagal menghapus folder: ' + error.message, true);
    return;
  }

  showToast('Folder dihapus.');
  loadAllData();
};

// Aksi Lihat / Unduh / Hapus Dokumen
window.openDocument = async function (id, forceDownload) {
  const doc = allDocs.find(d => d.id === id);
  if (!doc) return;

  const options = forceDownload ? { download: doc.nama_file } : {};
  const { data, error } = await db.storage
    .from('berkas-memori')
    .createSignedUrl(doc.file_path, 3600, options);

  if (error) {
    showToast('Gagal membuka berkas: ' + error.message, true);
    return;
  }
  window.open(data.signedUrl, '_blank');
};

window.deleteDocument = async function (id) {
  const doc = allDocs.find(d => d.id === id);
  if (!doc) return;
  if (!confirm(`Yakin ingin menghapus dokumen "${doc.judul_dokumen}"?`)) return;

  const { error: storageErr } = await db.storage.from('berkas-memori').remove([doc.file_path]);
  if (storageErr) {
    showToast('Gagal menghapus file: ' + storageErr.message, true);
    return;
  }

  const { error: dbErr } = await db.from('arsip_dokumen').delete().eq('id', id);
  if (dbErr) {
    showToast('Gagal menghapus data: ' + dbErr.message, true);
    return;
  }

  showToast('Dokumen berhasil dihapus.');
  loadAllData();
};

// Modal Upload
const openModal = () => {
  const lokasi = [ `Tahun ${nav.tahun}`, nav.bidang, nav.sub, nav.path ].filter(Boolean).join(' > ');
  uploadLocationLabel.textContent = lokasi;
  uploadModal.classList.remove('hidden');
};
const closeModal = () => {
  uploadModal.classList.add('hidden');
  uploadForm.reset();
  fileSelectedInfo.classList.add('hidden');
};

document.getElementById('btn-open-upload').addEventListener('click', openModal);
document.getElementById('btn-close-upload').addEventListener('click', closeModal);
document.getElementById('btn-cancel-upload').addEventListener('click', closeModal);

upFile.addEventListener('change', () => {
  const count = upFile.files.length;
  if (count > 0) {
    fileSelectedInfo.textContent = `${count} file dipilih siap diunggah.`;
    fileSelectedInfo.classList.remove('hidden');
  } else {
    fileSelectedInfo.classList.add('hidden');
  }
});

uploadForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const files = Array.from(upFile.files);
  if (files.length === 0) return;

  for (const file of files) {
    const ext = file.name.split('.').pop().toLowerCase();
    if (!['pdf', 'doc', 'docx'].includes(ext)) {
      showToast(`File "${file.name}" ditolak. Format harus PDF atau Word (.doc/.docx).`, true);
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      showToast(`File "${file.name}" melebihi batas maksimal 25 MB.`, true);
      return;
    }
  }

  btnSubmitUpload.disabled = true;
  let berhasil = 0;

  try {
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      btnSubmitUpload.textContent = `Mengunggah ${i + 1} / ${files.length}...`;

      const ext = file.name.split('.').pop().toLowerCase();
      const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `${nav.tahun}/${Date.now()}_${i}_${cleanName}`;

      const { error: uploadErr } = await db.storage.from('berkas-memori').upload(filePath, file);
      if (uploadErr) throw uploadErr;

      const defaultTitle = file.name.replace(/\.[^/.]+$/, '');
      const judulFinal = (files.length === 1 && upJudul.value.trim()) ? upJudul.value.trim() : defaultTitle;

      const { error: insertErr } = await db.from('arsip_dokumen').insert({
        tahun: nav.tahun,
        bidang: nav.bidang,
        sub_kegiatan: nav.sub,
        folder_path: nav.path,
        judul_dokumen: judulFinal,
        nama_file: file.name,
        ukuran_file: file.size,
        tipe_file: file.type || ext,
        file_path: filePath,
        diunggah_oleh: currentUser.email
      });
      if (insertErr) throw insertErr;

      berhasil++;
    }

    showToast(`${berhasil} dokumen berhasil diunggah!`);
    closeModal();
    loadAllData();
  } catch (err) {
    showToast(`Berhasil ${berhasil} file. Gagal pada file berikutnya: ${err.message}`, true);
    loadAllData();
  } finally {
    btnSubmitUpload.disabled = false;
    btnSubmitUpload.textContent = 'Simpan & Upload';
  }
});

// Pencarian Global
globalSearch.addEventListener('input', () => {
  btnClearSearch.classList.toggle('hidden', !globalSearch.value.trim());
  renderView();
});
btnClearSearch.addEventListener('click', () => {
  globalSearch.value = '';
  btnClearSearch.classList.add('hidden');
  renderView();
});

// Jalankan aplikasi
checkSession();
