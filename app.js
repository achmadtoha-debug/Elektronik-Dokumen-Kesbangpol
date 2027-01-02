// ================= KONFIGURASI SUPABASE =================
const SUPABASE_URL = 'https://zmuvsqzembfiepljpara.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_MJdyVToAjvBC2OIYx8uV1Q_iQpqT4XV';
// ========================================================

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Daftar Bidang & Sub Kegiatan Baku (sesuai struktur Memori Kesbangpol)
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

// Elemen DOM
const loginSection = document.getElementById('login-section');
const appSection = document.getElementById('app-section');
const loginForm = document.getElementById('login-form');
const loginError = document.getElementById('login-error');
const btnLogin = document.getElementById('btn-login');
const userEmailLabel = document.getElementById('user-email-label');

const filterTahun = document.getElementById('filter-tahun');
const filterBidang = document.getElementById('filter-bidang');
const filterSub = document.getElementById('filter-sub');
const filterSearch = document.getElementById('filter-search');
const docCount = document.getElementById('doc-count');
const docList = document.getElementById('doc-list');

const uploadModal = document.getElementById('upload-modal');
const uploadForm = document.getElementById('upload-form');
const upTahun = document.getElementById('up-tahun');
const upBidang = document.getElementById('up-bidang');
const upSub = document.getElementById('up-sub');
const upJudul = document.getElementById('up-judul');
const upFile = document.getElementById('up-file');
const fileSelectedInfo = document.getElementById('file-selected-info');
const subSuggestions = document.getElementById('sub-kegiatan-suggestions');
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

function initDropdownBidang() {
  DAFTAR_BIDANG.forEach(bidang => {
    const opt1 = document.createElement('option');
    opt1.value = bidang;
    opt1.textContent = bidang;
    filterBidang.appendChild(opt1);

    const opt2 = document.createElement('option');
    opt2.value = bidang;
    opt2.textContent = bidang;
    upBidang.appendChild(opt2);
  });
  upTahun.value = new Date().getFullYear();
  updateUploadSubSuggestions();
}

function updateUploadSubSuggestions() {
  const selectedBidang = upBidang.value;
  const presetSubs = SUB_KEGIATAN_BAKU[selectedBidang] || [];
  const customSubs = allDocs
    .filter(d => d.bidang === selectedBidang)
    .map(d => d.sub_kegiatan)
    .filter(Boolean);

  const combined = [...new Set([...presetSubs, ...customSubs])];
  subSuggestions.innerHTML = '';
  combined.forEach(sub => {
    const opt = document.createElement('option');
    opt.value = sub;
    subSuggestions.appendChild(opt);
  });
}

// Autentikasi
async function checkSession() {
  const { data: { session } } = await db.auth.getSession();
  if (session?.user) {
    showApp(session.user);
  } else {
    showLogin();
  }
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
  loadDocuments();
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

// Muat & Filter Data
async function loadDocuments() {
  docCount.textContent = 'Memuat dokumen...';
  const { data, error } = await db
    .from('arsip_dokumen')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    showToast('Gagal memuat data: ' + error.message, true);
    return;
  }

  allDocs = data || [];
  populateDynamicFilters();
  updateUploadSubSuggestions();
  renderDocuments();
}

function populateDynamicFilters() {
  const currentValTahun = filterTahun.value;
  const tahunSet = new Set(allDocs.map(d => d.tahun));
  tahunSet.add(2025);
  tahunSet.add(2026);
  tahunSet.add(new Date().getFullYear());
  const sortedYears = [...tahunSet].sort((a, b) => b - a);

  filterTahun.innerHTML = '<option value="">Semua Tahun</option>';
  sortedYears.forEach(t => {
    const opt = document.createElement('option');
    opt.value = t;
    opt.textContent = t;
    filterTahun.appendChild(opt);
  });
  if (currentValTahun) filterTahun.value = currentValTahun;

  updateSubFilterOptions();
}

function updateSubFilterOptions() {
  const prevSub = filterSub.value;
  const t = filterTahun.value;
  const b = filterBidang.value;

  const presetSubs = b
    ? (SUB_KEGIATAN_BAKU[b] || [])
    : Object.values(SUB_KEGIATAN_BAKU).flat();

  const docSubs = allDocs
    .filter(d => (!t || String(d.tahun) === t) && (!b || d.bidang === b))
    .map(d => d.sub_kegiatan)
    .filter(Boolean);

  const relevantSubs = [...new Set([...presetSubs, ...docSubs])];

  filterSub.innerHTML = '<option value="">Semua Sub Kegiatan</option>';
  relevantSubs.forEach(sub => {
    const opt = document.createElement('option');
    opt.value = sub;
    opt.textContent = sub;
    filterSub.appendChild(opt);
  });
  if (relevantSubs.includes(prevSub)) filterSub.value = prevSub;
}

function renderDocuments() {
  const t = filterTahun.value;
  const b = filterBidang.value;
  const s = filterSub.value;
  const q = filterSearch.value.trim().toLowerCase();

  const filtered = allDocs.filter(doc => {
    if (t && String(doc.tahun) !== t) return false;
    if (b && doc.bidang !== b) return false;
    if (s && doc.sub_kegiatan !== s) return false;
    if (q) {
      const text = `${doc.judul_dokumen} ${doc.nama_file} ${doc.sub_kegiatan} ${doc.bidang}`.toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });

  docCount.textContent = `Menampilkan ${filtered.length} dari ${allDocs.length} dokumen`;

  if (filtered.length === 0) {
    docList.innerHTML = `
      <div class="col-span-full bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
        <p class="text-slate-500 text-sm">Belum ada dokumen yang sesuai filter.</p>
      </div>`;
    return;
  }

  docList.innerHTML = filtered.map(doc => {
    const isPdf = doc.nama_file.toLowerCase().endsWith('.pdf');
    const badgeColor = isPdf ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700';
    const badgeText = isPdf ? 'PDF' : 'WORD';
    const tgl = new Date(doc.created_at).toLocaleDateString('id-ID', {
      day: '2-digit', month: 'short', year: 'numeric'
    });

    return `
      <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-3">
        <div>
          <div class="flex items-start justify-between gap-2 mb-2">
            <span class="px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${badgeColor}">${badgeText}</span>
            <span class="text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-lg">Tahun ${escapeHtml(doc.tahun)}</span>
          </div>
          <h3 class="font-bold text-slate-900 text-base leading-snug">${escapeHtml(doc.judul_dokumen)}</h3>
          <p class="text-xs font-medium text-blue-800 mt-1">${escapeHtml(doc.bidang)}</p>
          <p class="text-xs text-slate-600 mt-0.5">Sub Kegiatan: <span class="font-medium text-slate-800">${escapeHtml(doc.sub_kegiatan)}</span></p>
        </div>

        <div class="pt-3 border-t border-slate-100 space-y-2.5">
          <div class="flex items-center justify-between text-[11px] text-slate-400">
            <span class="truncate max-w-[60%]" title="${escapeHtml(doc.nama_file)}">${escapeHtml(doc.nama_file)} (${formatSize(doc.ukuran_file)})</span>
            <span>${tgl}</span>
          </div>
          <div class="flex items-center gap-2">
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
        </div>
      </div>
    `;
  }).join('');
}

// Aksi Lihat / Unduh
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

// Aksi Hapus
window.deleteDocument = async function (id) {
  const doc = allDocs.find(d => d.id === id);
  if (!doc) return;
  if (!confirm(`Yakin ingin menghapus dokumen "${doc.judul_dokumen}"?`)) return;

  const { error: storageErr } = await db.storage
    .from('berkas-memori')
    .remove([doc.file_path]);

  if (storageErr) {
    showToast('Gagal menghapus file dari penyimpanan: ' + storageErr.message, true);
    return;
  }

  const { error: dbErr } = await db
    .from('arsip_dokumen')
    .delete()
    .eq('id', id);

  if (dbErr) {
    showToast('Gagal menghapus catatan data: ' + dbErr.message, true);
    return;
  }

  showToast('Dokumen berhasil dihapus.');
  loadDocuments();
};

// Modal Upload & Multi-Upload
const openModal = () => {
  uploadModal.classList.remove('hidden');
  updateUploadSubSuggestions();
};
const closeModal = () => {
  uploadModal.classList.add('hidden');
  uploadForm.reset();
  upTahun.value = new Date().getFullYear();
  fileSelectedInfo.classList.add('hidden');
  updateUploadSubSuggestions();
};

document.getElementById('btn-open-upload').addEventListener('click', openModal);
document.getElementById('btn-close-upload').addEventListener('click', closeModal);
document.getElementById('btn-cancel-upload').addEventListener('click', closeModal);
upBidang.addEventListener('change', () => {
  upSub.value = '';
  updateUploadSubSuggestions();
});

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

  // Validasi semua file terlebih dahulu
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
      const filePath = `${upTahun.value}/${Date.now()}_${i}_${cleanName}`;

      const { error: uploadErr } = await db.storage
        .from('berkas-memori')
        .upload(filePath, file);
      if (uploadErr) throw uploadErr;

      // Tentukan judul: pakai input manual jika hanya 1 file dan diisi; selain itu pakai nama file tanpa ekstensi
      const defaultTitle = file.name.replace(/\.[^/.]+$/, '');
      const judulFinal = (files.length === 1 && upJudul.value.trim()) ? upJudul.value.trim() : defaultTitle;

      const { error: insertErr } = await db.from('arsip_dokumen').insert({
        tahun: parseInt(upTahun.value, 10),
        bidang: upBidang.value,
        sub_kegiatan: upSub.value.trim(),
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
    loadDocuments();
  } catch (err) {
    showToast(`Berhasil ${berhasil} file. Gagal pada file berikutnya: ${err.message}`, true);
    loadDocuments();
  } finally {
    btnSubmitUpload.disabled = false;
    btnSubmitUpload.textContent = 'Simpan & Upload';
  }
});

// Event Listener Filter
filterTahun.addEventListener('change', () => { updateSubFilterOptions(); renderDocuments(); });
filterBidang.addEventListener('change', () => { updateSubFilterOptions(); renderDocuments(); });
filterSub.addEventListener('change', renderDocuments);
filterSearch.addEventListener('input', renderDocuments);
document.getElementById('btn-reset-filter').addEventListener('click', () => {
  filterTahun.value = '';
  filterBidang.value = '';
  updateSubFilterOptions();
  filterSub.value = '';
  filterSearch.value = '';
  renderDocuments();
});

// Jalankan aplikasi
initDropdownBidang();
checkSession();
