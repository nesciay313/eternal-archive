/* Eternal·Archive: an open, shared class archive.
   Every visitor can add, edit and delete moments, captions, photos and profile cards.
   Data lives behind /api (Netlify Server + Netlify Database + Netlify Blobs). */
const $ = s => document.querySelector(s);
let mem = [], cover = null, people = [], shown = null, editId = null, editPlacement = "reel", online = false;
let pMine = false;

/* ---------- API ---------- */
async function api(path, opts = {}) {
  const res = await fetch("/api/" + path, {
    method: opts.method || "GET",
    headers: opts.body ? { "content-type": "application/json" } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch (e) {}
  if (!res.ok) throw new Error((data && data.error) || "Gagal terhubung ke arsip.");
  return data;
}
async function load() {
  try {
    const d = await api("archive");
    cover = d.cover; mem = d.memori || []; people = d.anggota || []; online = true;
    $("#status").textContent = "";
  } catch (e) {
    $("#status").textContent = mem.length || cover ? "Arsip belum terjangkau; data yang tampil mungkin belum terbaru." : "Arsip tidak bisa dimuat sekarang. Coba muat ulang halaman.";
  }
  renderPhotos(); renderReel(); renderFeed();
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });

/* "Profilku": this browser remembers which card it created, so the button says "Ubah profilku". */
function myProfile() { try { return localStorage.getItem("ea-profil") || null; } catch (e) { return null; } }
function setMyProfile(id) { try { id ? localStorage.setItem("ea-profil", id) : localStorage.removeItem("ea-profil"); } catch (e) {} }

/* Static archive photos go through the Image CDN; uploaded ones are already small JPEGs. */
function img(url, w) {
  if (!url) return "";
  return url.startsWith("/img/") ? "/.netlify/images?url=" + encodeURIComponent(url) + "&w=" + w + "&fm=webp" : url;
}

/* ---------- Toast with undo ---------- */
let toastT = null;
function toast(text, undo) {
  const t = $("#toast"); t.textContent = "";
  const s = document.createElement("span"); s.textContent = text; t.appendChild(s);
  if (undo) {
    const b = document.createElement("button"); b.textContent = "Urungkan";
    b.addEventListener("click", async () => {
      b.disabled = true;
      try { await undo(); hideToast(); await load(); } catch (e) { s.textContent = e.message; b.disabled = false; }
    });
    t.appendChild(b);
  }
  t.hidden = false; clearTimeout(toastT); toastT = setTimeout(hideToast, 8000);
}
function hideToast() { $("#toast").hidden = true; }

/* ---------- Gulungan film ---------- */
function hue(str) { let h = 0; for (const c of str) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
let filt = "";
let foto;
function resize(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const s = Math.min(1, 900 / Math.max(im.width, im.height));
      const c = document.createElement("canvas"); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      let q = 0.8, d = c.toDataURL("image/jpeg", q);
      while (d.length > 190000 && q > 0.3) { q -= 0.1; d = c.toDataURL("image/jpeg", q); }
      d.length > 190000 ? rej(new Error("besar")) : res(d);
    };
    im.onerror = () => rej(new Error("gagal")); im.src = url;
  });
}
const ASAL = ["XI.A", "X-A", "X-B", "X-C", "X-D", "X-E", "X-F", "X-G", "X-H", "X-I", "X-J", "X-K"];
function renderFilter() {
  const box = $("#filter"); box.textContent = "";
  [""].concat(ASAL).forEach(a => {
    const b = document.createElement("button"); b.textContent = a || "Semua";
    b.setAttribute("aria-pressed", String(filt === a));
    b.addEventListener("click", () => { filt = a; renderReel(); });
    box.appendChild(b);
  });
}
function renderReel() {
  const strip = $("#strip"); strip.textContent = "";
  $("#c1").textContent = mem.length + (cover ? 1 : 0);
  const list = filt ? mem.filter(m => (m.asal || "XI.A") === filt) : mem;
  renderFilter();
  if (!list.length) {
    const e = document.createElement("div"); e.className = "empty";
    e.textContent = filt ? "Belum ada momen dari " + filt + ". Kirim yang pertama lewat tombol “Kirim memori” dan pilih kelasnya." : "Gulungan ini masih kosong. Kirim momen pertama lewat tombol “Kirim memori”.";
    strip.appendChild(e); return;
  }
  list.forEach((m, i) => {
    const f = document.createElement("button"); f.className = "frame";
    const p = document.createElement("div"); p.className = "pic";
    const h = hue(m.judul || m.id);
    p.style.background = "linear-gradient(135deg,hsl(" + h + ",45%,26%),hsl(" + ((h + 50) % 360) + ",40%,14%))";
    const b = document.createElement("b"); b.textContent = String(list.length - i).padStart(2, "0");
    if (m.foto) { p.style.background = "#000 " + (m.pos || "center") + "/cover url(\"" + img(m.foto, 600) + "\")"; p.append(b); }
    else p.append(b, document.createTextNode((m.cerita || "").slice(0, 70) + ((m.cerita || "").length > 70 ? "…" : "")));
    const c = document.createElement("span"); c.textContent = (m.judul || "Tanpa judul") + " · " + (m.asal || "XI.A");
    f.append(p, c); f.addEventListener("click", () => openShow(m)); strip.appendChild(f);
  });
}

/* ---------- Detail dialog (memories and profile cards) ---------- */
function openShow(m) {
  $("#sJudul").textContent = m.judul || "Tanpa judul";
  $("#sCerita").textContent = m.cerita || "";
  const d = m.ts && m.kind !== "anggota" ? new Date(m.ts).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "";
  $("#sMeta").textContent = [m.kind === "anggota" ? m.nama : (m.nama || "Anonim"), m.asal || "XI.A", d].filter(Boolean).join(" · ");
  $("#sFoto").hidden = !m.foto; if (m.foto) $("#sFoto").src = img(m.foto, 1000);
  shown = m;
  $("#sEdit").hidden = !online; $("#sHapus").hidden = !online; $("#sHapus").textContent = "Hapus"; $("#sMsg").textContent = "";
  $("#dlgShow").showModal();
}
$("#sTutup").addEventListener("click", () => $("#dlgShow").close());
$("#sEdit").addEventListener("click", () => {
  $("#dlgShow").close();
  if (shown.kind === "anggota") openProf(shown.raw); else openForm(shown);
});
$("#sHapus").addEventListener("click", async () => {
  const b = $("#sHapus");
  if (b.textContent !== "Yakin hapus?") { b.textContent = "Yakin hapus?"; return; }
  const isMember = shown.kind === "anggota", col = isMember ? "members" : "memories", id = shown.id, label = shown.judul || "Momen";
  b.disabled = true;
  try {
    await api(col + "/" + id, { method: "DELETE" });
    if (isMember && id === myProfile()) setMyProfile(null);
    $("#dlgShow").close();
    toast("“" + label + "” dihapus.", async () => { await api(col + "/" + id + "/restore", { method: "POST" }); });
    await load();
  } catch (e) { $("#sMsg").textContent = e.message || "Belum terhapus. Periksa koneksimu."; b.textContent = "Hapus"; }
  b.disabled = false;
});

/* ---------- Add / edit a memory (reel frames and the opening photo) ---------- */
function openForm(m, placement) {
  editId = m ? m.id : null; editPlacement = m ? (m.placement || "reel") : (placement || "reel");
  const isCover = editPlacement === "cover";
  $("#dlgNewT").textContent = m ? (isCover ? "Ubah foto pembuka" : "Ubah memori") : (isCover ? "Foto pembuka" : "Kirim memori");
  $("#fJudulL").textContent = isCover ? "Keterangan foto" : "Judul momen";
  $("#fCeritaL").textContent = isCover ? "Cerita (opsional)" : "Ceritanya";
  $("#fJudul").value = m ? m.judul || "" : ""; $("#fNama").value = m ? m.nama || "" : ""; $("#fCerita").value = m ? m.cerita || "" : "";
  $("#fAsal").value = m ? m.asal || "XI.A" : (isCover ? "X-A" : filt || "XI.A");
  foto = undefined; $("#fFoto").value = "";
  const ada = !!(m && m.foto); $("#fPrev").hidden = !ada; $("#fFotoHapus").hidden = !ada; if (ada) $("#fPrev").src = img(m.foto, 800);
  $("#fFotoL").textContent = ada ? "Ganti foto (opsional)" : "Foto (opsional)";
  $("#needDb").hidden = online; $("#formBox").hidden = !online; $("#fKirim").hidden = !online;
  $("#fKirim").textContent = m ? "Simpan perubahan" : "Simpan ke arsip"; $("#fMsg").textContent = "";
  $("#dlgNew").showModal();
}
$("#kirim").addEventListener("click", () => openForm(null, "reel"));
$("#fBatal").addEventListener("click", () => $("#dlgNew").close());
$("#fFoto").addEventListener("change", async () => {
  const f = $("#fFoto").files[0]; if (!f) return;
  $("#fMsg").textContent = "Memproses foto…";
  try { foto = await resize(f); $("#fPrev").src = foto; $("#fPrev").hidden = false; $("#fFotoHapus").hidden = false; $("#fMsg").textContent = ""; }
  catch (e) { foto = undefined; $("#fFoto").value = ""; $("#fMsg").textContent = "Foto tidak bisa diproses. Coba foto lain."; }
});
$("#fFotoHapus").addEventListener("click", () => { foto = null; $("#fFoto").value = ""; $("#fPrev").hidden = true; $("#fFotoHapus").hidden = true; });
$("#fKirim").addEventListener("click", async () => {
  const judul = $("#fJudul").value.trim(), cerita = $("#fCerita").value.trim(), nama = $("#fNama").value.trim();
  const needStory = !editId && editPlacement === "reel";
  if (!judul || (needStory && !cerita)) { $("#fMsg").textContent = needStory ? "Isi judul dan ceritanya dulu." : "Isi judul atau keterangannya dulu."; return; }
  $("#fKirim").disabled = true; $("#fMsg").textContent = "Menyimpan…";
  try {
    const body = { judul, nama, cerita, asal: $("#fAsal").value };
    if (foto !== undefined) body.foto = foto;
    if (editId) await api("memories/" + editId, { method: "PATCH", body });
    else await api("memories", { method: "POST", body: Object.assign({ placement: editPlacement }, body) });
    $("#dlgNew").close(); toast(editId ? "Perubahan tersimpan." : "Tersimpan ke arsip.");
    await load();
  } catch (e) {
    $("#fMsg").textContent = e.message || "Memori belum tersimpan. Periksa koneksimu, lalu coba lagi.";
  }
  $("#fKirim").disabled = false;
});

/* ---------- Opening photo (Bab I) ---------- */
function renderPhotos() {
  const o = $("#open"); o.textContent = "";
  if (!cover) {
    if (!online) return;
    const e = document.createElement("div"); e.className = "empty"; e.style.maxWidth = "880px";
    e.textContent = "Belum ada foto pembuka. ";
    const b = document.createElement("button"); b.className = "link"; b.style.background = "none"; b.textContent = "Tambah foto pembuka";
    b.addEventListener("click", () => openForm(null, "cover"));
    e.appendChild(b); o.appendChild(e); return;
  }
  const f = document.createElement("figure");
  if (cover.foto) {
    const im = document.createElement("img"); im.src = img(cover.foto, 1400); im.alt = cover.judul || "Foto pembuka"; im.loading = "lazy";
    f.appendChild(im);
  }
  const fc = document.createElement("figcaption");
  const t = document.createElement("span"); t.textContent = cover.judul;
  fc.appendChild(t);
  if (online) {
    const b = document.createElement("button"); b.textContent = "Ubah keterangan atau foto";
    b.addEventListener("click", () => openShow(cover));
    fc.appendChild(b);
  }
  f.appendChild(fc); o.appendChild(f);
}

/* ---------- Penghuni: kartu anggota bergaya feed ---------- */
let pFoto, pId = null;
const KELAS_X = ASAL.slice(1).concat("Lainnya");
KELAS_X.forEach(k => { const o = document.createElement("option"); o.textContent = k; $("#pAsal").appendChild(o); });
function sq(file) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const s = Math.min(im.width, im.height), c = document.createElement("canvas"); c.width = c.height = 480;
      c.getContext("2d").drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 480, 480); URL.revokeObjectURL(u);
      let q = 0.8, d = c.toDataURL("image/jpeg", q);
      while (d.length > 90000 && q > 0.3) { q -= 0.1; d = c.toDataURL("image/jpeg", q); }
      d.length > 90000 ? rej(new Error("besar")) : res(d);
    };
    im.onerror = rej; im.src = u;
  });
}
function renderFeed() {
  const f = $("#feed"); f.textContent = "";
  people.forEach(p => {
    const t = document.createElement("button"); t.className = "tile"; t.setAttribute("aria-label", p.nama || "Penghuni");
    if (p.foto) { const im = document.createElement("img"); im.src = img(p.foto, 400); im.alt = ""; im.loading = "lazy"; t.appendChild(im); }
    else { const i = document.createElement("i"); i.textContent = (p.nama || "?").slice(0, 1).toUpperCase(); i.style.background = "hsl(" + hue(p.nama || p.id) + ",30%,22%)"; t.appendChild(i); }
    const s = document.createElement("span"); s.textContent = p.nama || ""; t.appendChild(s);
    t.addEventListener("click", () => openShow({ kind: "anggota", id: p.id, raw: p, judul: p.nama, cerita: p.kutip ? "“" + p.kutip + "”" : "", foto: p.foto, asal: p.asal ? "dari " + p.asal : "XI.A", nama: p.ig ? "@" + p.ig : "" }));
    f.appendChild(t);
  });
  $("#feedMsg").textContent = people.length ? "" : (online ? "Belum ada profil. Jadilah yang pertama." : "");
  const mine = myProfile();
  $("#profilku").textContent = mine && people.some(x => x.id === mine) ? "Ubah profilku" : "Isi profilku";
  $("#tambahProfil").hidden = !online;
}
function openProf(p) {
  const r = p || {}; pId = r.id || null; pFoto = undefined;
  $("#dlgProfT").textContent = !pId ? "Profil baru" : pId === myProfile() ? "Profilku" : "Ubah profil";
  $("#pNama").value = r.nama || ""; $("#pAsal").value = r.asal || KELAS_X[0]; $("#pKutip").value = r.kutip || ""; $("#pIg").value = r.ig || ""; $("#pFoto").value = "";
  const ada = !!r.foto; $("#pPrev").hidden = !ada; $("#pFotoHapus").hidden = !ada; if (ada) $("#pPrev").src = img(r.foto, 480);
  $("#pBox").hidden = !online; $("#pSimpan").hidden = !online;
  $("#pMsg").textContent = online ? "" : "Arsip belum terjangkau. Coba muat ulang halaman.";
  $("#dlgProf").showModal();
}
$("#profilku").addEventListener("click", () => { const mine = myProfile(); openProf(people.find(x => x.id === mine) || null); pMine = true; });
$("#tambahProfil").addEventListener("click", () => { openProf(null); pMine = false; });
$("#pBatal").addEventListener("click", () => $("#dlgProf").close());
$("#pFoto").addEventListener("change", async () => {
  const f = $("#pFoto").files[0]; if (!f) return;
  $("#pMsg").textContent = "Memproses foto…";
  try { pFoto = await sq(f); $("#pPrev").src = pFoto; $("#pPrev").hidden = false; $("#pFotoHapus").hidden = false; $("#pMsg").textContent = ""; }
  catch (e) { pFoto = undefined; $("#pFoto").value = ""; $("#pMsg").textContent = "Foto tidak bisa diproses. Coba foto lain."; }
});
$("#pFotoHapus").addEventListener("click", () => { pFoto = null; $("#pFoto").value = ""; $("#pPrev").hidden = true; $("#pFotoHapus").hidden = true; });
$("#pSimpan").addEventListener("click", async () => {
  const nama = $("#pNama").value.trim(), ig = $("#pIg").value.trim().replace(/^@/, "");
  if (!nama) { $("#pMsg").textContent = "Isi namanya dulu."; return; }
  if (ig && !/^[A-Za-z0-9._]{1,30}$/.test(ig)) { $("#pMsg").textContent = "Nama Instagram tidak valid."; return; }
  const body = { nama, asal: $("#pAsal").value, kutip: $("#pKutip").value.trim(), ig };
  if (pFoto !== undefined) body.foto = pFoto;
  $("#pSimpan").disabled = true; $("#pMsg").textContent = "Menyimpan…";
  try {
    if (pId) await api("members/" + pId, { method: "PATCH", body });
    else { const row = await api("members", { method: "POST", body }); if (pMine) setMyProfile(row.id); }
    $("#dlgProf").close(); toast("Profil tersimpan.");
    await load();
  } catch (e) { $("#pMsg").textContent = e.message || "Belum tersimpan. Periksa koneksimu."; }
  $("#pSimpan").disabled = false;
});

/* ---------- Cadangan arsip: anyone can download a JSON copy ---------- */
$("#cadang").addEventListener("click", async () => {
  const m = $("#bMsg");
  try {
    const d = await api("archive");
    const data = Object.assign({ versi: 2, dibuat: new Date().toISOString() }, d);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    a.download = "eternal-archive-cadangan-" + data.dibuat.slice(0, 10) + ".json";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    m.textContent = "Cadangan diunduh.";
  } catch (e) { m.textContent = "Cadangan belum bisa diunduh. Coba lagi."; }
});

load();
