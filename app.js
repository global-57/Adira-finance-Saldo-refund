(function () {
  "use strict";
  var STATUS = ["Menunggu", "Diproses", "Selesai", "Ditolak"];
  var COLOR = { Menunggu: "var(--c-wait)", Diproses: "var(--c-proc)", Selesai: "var(--c-done)", Ditolak: "var(--c-rej)" };
  var EWALLET = ["GoPay", "OVO", "DANA", "ShopeePay", "LinkAja", "E-wallet lainnya"];
  var $ = function (id) { return document.getElementById(id); };
  var rupiah = function (n) { return "Rp " + Number(n || 0).toLocaleString("id-ID"); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var fmtDate = function (t) { try { return new Date(t).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; } };
  var digits = function (s) { return s.replace(/\D/g, ""); };
  var isWallet = function (b) { return EWALLET.indexOf(b) > -1; };

  var cfg = window.APP_CONFIG || {};
  var sb = null, session = null, isAdmin = false, fullName = "", mode = "login";
  var mine = [], all = [];

  function toast(m) { var t = $("toast"); t.textContent = m; t.classList.add("show"); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.remove("show"); }, 2600); }
  function note(m) { var n = $("status-msg"); n.textContent = m || ""; n.hidden = !m; }
  function setErr(f, m) { $("e-" + f).textContent = m || ""; $(f).classList.toggle("invalid", !!m); return !m; }

  // ---------- Tampilan ----------
  function showAuth() { $("view-auth").hidden = false; $("view-app").hidden = true; }
  function showApp() { $("view-auth").hidden = true; $("view-app").hidden = false; }
  function showView(v) {
    if (v === "dashboard" && !isAdmin) v = "formulir";
    $("view-formulir").hidden = v !== "formulir";
    $("view-dashboard").hidden = v !== "dashboard";
    ["formulir", "dashboard"].forEach(function (n) {
      var b = $("tab-" + n);
      if (n === v) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
  }
  document.querySelector("nav").addEventListener("click", function (e) { var v = e.target.getAttribute("data-view"); if (v) showView(v); });

  // ---------- Daftar / Masuk ----------
  function setMode(m) {
    mode = m;
    $("m-login").setAttribute("aria-pressed", m === "login");
    $("m-register").setAttribute("aria-pressed", m === "register");
    $("f-fullname").hidden = m !== "register";
    $("h-pass").hidden = m !== "register";
    $("auth-go").textContent = m === "login" ? "Masuk" : "Daftar";
    $("password").autocomplete = m === "login" ? "current-password" : "new-password";
    ["fullname", "email", "password"].forEach(function (f) { setErr(f, ""); });
  }
  $("m-login").addEventListener("click", function () { setMode("login"); });
  $("m-register").addEventListener("click", function () { setMode("register"); });

  $("auth-go").addEventListener("click", async function () {
    var name = $("fullname").value.trim(), email = $("email").value.trim(), pass = $("password").value;
    var ok = true;
    if (mode === "register") ok = setErr("fullname", name.length >= 3 ? "" : "Masukkan nama lengkap, minimal 3 huruf.") && ok;
    ok = setErr("email", /^\S+@\S+\.\S+$/.test(email) ? "" : "Masukkan alamat email yang valid.") && ok;
    ok = setErr("password", pass.length >= 8 ? "" : "Kata sandi minimal 8 karakter.") && ok;
    if (!ok) return;
    var btn = this; btn.disabled = true; note("");
    try {
      if (mode === "login") {
        var r = await sb.auth.signInWithPassword({ email: email, password: pass });
        if (r.error) { setErr("password", /confirm/i.test(r.error.message) ? "Email belum dikonfirmasi. Cek kotak masuk Anda." : "Email atau kata sandi salah."); }
      } else {
        var s = await sb.auth.signUp({ email: email, password: pass, options: { data: { full_name: name } } });
        if (s.error) { setErr("email", /registered/i.test(s.error.message) ? "Email ini sudah terdaftar. Silakan masuk." : "Pendaftaran gagal. Coba lagi."); }
        else if (!s.data.session) { note("Pendaftaran berhasil. Cek email Anda untuk konfirmasi, lalu masuk."); setMode("login"); }
      }
    } catch (e) { note("Tidak dapat terhubung ke server. Coba lagi."); }
    btn.disabled = false;
  });
  $("logout").addEventListener("click", function () { sb.auth.signOut(); });

  // ---------- Formulir ----------
  function adapt() {
    var w = isWallet($("bank").value);
    $("l-norek").textContent = w ? "Nomor e-wallet (nomor HP)" : "Nomor rekening";
    $("h-norek").textContent = w ? "Hanya angka, 8 sampai 15 digit. Contoh: 081234567890" : "Hanya angka, 6 sampai 20 digit.";
    $("norek").placeholder = w ? "Contoh: 081234567890" : "Contoh: 1234567890";
    $("l-nama").textContent = w ? "Nama pemilik akun e-wallet" : "Nama pemilik rekening";
    $("nama").placeholder = w ? "Sesuai nama di aplikasi e-wallet" : "Sesuai buku tabungan";
  }
  $("bank").addEventListener("change", adapt);
  $("nominal").addEventListener("input", function () { var d = digits(this.value); this.value = d ? Number(d).toLocaleString("id-ID") : ""; });
  $("norek").addEventListener("input", function () { this.value = digits(this.value); });

  $("simpan").addEventListener("click", async function () {
    var bank = $("bank").value, norek = $("norek").value.trim(), nama = $("nama").value.trim(), nominal = Number(digits($("nominal").value));
    var w = isWallet(bank), min = w ? 8 : 6, max = w ? 15 : 20, ok = true;
    ok = setErr("bank", bank ? "" : "Pilih bank atau e-wallet tujuan.") && ok;
    ok = setErr("norek", (norek.length >= min && norek.length <= max) ? "" : (w ? "Nomor e-wallet" : "Nomor rekening") + " harus " + min + " sampai " + max + " digit angka.") && ok;
    ok = setErr("nama", nama.length >= 3 ? "" : "Masukkan nama pemilik, minimal 3 huruf.") && ok;
    ok = setErr("nominal", nominal > 0 ? "" : "Masukkan nominal lebih dari Rp 0.") && ok;
    if (!ok) return;
    var btn = this; btn.disabled = true;
    var r = await sb.from("refunds").insert({ bank: bank, kind: w ? "E-wallet" : "Bank", account_number: norek, account_name: nama, amount: nominal });
    btn.disabled = false;
    if (r.error) { toast("Gagal mengirim pengajuan. Coba lagi."); return; }
    $("bank").value = ""; $("norek").value = ""; $("nama").value = ""; $("nominal").value = ""; adapt();
    toast("Pengajuan terkirim");
    loadMine(); if (isAdmin) loadAll();
  });

  async function loadMine() {
    var r = await sb.from("refunds").select("*").eq("user_id", session.user.id).order("created_at", { ascending: false });
    mine = r.data || [];
    $("mine").hidden = !mine.length;
    $("mine-list").innerHTML = mine.map(function (it) {
      return '<div class="row"><div>' + esc(it.bank) + ' <span class="acc">' + esc(it.account_number) + '</span><div class="time">' + esc(fmtDate(it.created_at)) + '</div></div>' +
        '<div class="r"><b>' + rupiah(it.amount) + '</b><div><span class="status s-' + esc(it.status) + '">' + esc(it.status) + '</span></div></div></div>';
    }).join("");
  }

  // ---------- Dashboard admin ----------
  function who(it) { return (it.profiles && it.profiles.full_name) || "Pelanggan"; }
  function filtered() {
    var q = $("q").value.trim().toLowerCase(), st = $("f-status").value;
    return all.filter(function (it) {
      if (st && it.status !== st) return false;
      return !q || (it.account_name + " " + it.bank + " " + it.account_number + " " + who(it)).toLowerCase().indexOf(q) > -1;
    });
  }
  async function loadAll() {
    var r = await sb.from("refunds").select("*, profiles(full_name)").order("created_at", { ascending: false });
    if (r.error) { note("Data pengajuan tidak dapat dibaca."); return; }
    all = r.data || []; render();
  }
  function render() {
    var sum = {}, cnt = {}, total = 0;
    STATUS.forEach(function (s) { sum[s] = 0; cnt[s] = 0; });
    all.forEach(function (it) { sum[it.status] += it.amount; cnt[it.status]++; total += it.amount; });
    $("stats").innerHTML =
      '<div class="stat"><small>Total pengajuan</small><b>' + all.length + '</b></div>' +
      '<div class="stat"><small>Total nominal</small><b>' + rupiah(total) + '</b></div>' +
      '<div class="stat"><small>Perlu ditindak (' + (cnt.Menunggu + cnt.Diproses) + ')</small><b>' + rupiah(sum.Menunggu + sum.Diproses) + '</b></div>' +
      '<div class="stat"><small>Sudah terkirim (' + cnt.Selesai + ')</small><b>' + rupiah(sum.Selesai) + '</b></div>';
    $("bar").innerHTML = total ? STATUS.map(function (s) { return '<i style="width:' + (sum[s] / total * 100) + '%;background:' + COLOR[s] + '"></i>'; }).join("") : "";
    $("legend").innerHTML = STATUS.map(function (s) { return '<span style="--c:' + COLOR[s] + '">' + s + ': ' + cnt[s] + ' pengajuan, ' + rupiah(sum[s]) + '</span>'; }).join("");
    var list = filtered();
    $("rows").innerHTML = list.map(function (it) {
      var opts = STATUS.map(function (s) { return '<option' + (s === it.status ? ' selected' : '') + '>' + s + '</option>'; }).join("");
      return '<tr><td class="time">' + esc(fmtDate(it.created_at)) + '</td><td>' + esc(who(it)) + '</td><td>' + esc(it.account_name) + '</td>' +
        '<td>' + esc(it.bank) + ' <span class="time">(' + esc(it.kind) + ')</span><div class="acc">' + esc(it.account_number) + '</div></td>' +
        '<td class="num">' + rupiah(it.amount) + '</td>' +
        '<td><select class="status s-' + esc(it.status) + '" data-id="' + esc(it.id) + '" aria-label="Status untuk ' + esc(it.account_name) + '">' + opts + '</select></td>' +
        '<td><button class="ghost del" data-del="' + esc(it.id) + '" aria-label="Hapus pengajuan ' + esc(it.account_name) + '">Hapus</button></td></tr>';
    }).join("");
    var e = $("empty"); e.hidden = list.length > 0;
    e.textContent = all.length ? "Tidak ada pengajuan yang cocok dengan pencarian atau filter." : "Belum ada pengajuan. Pengajuan baru dari pelanggan akan muncul di sini.";
  }
  $("q").addEventListener("input", render);
  $("f-status").addEventListener("change", render);
  $("refresh").addEventListener("click", function () { loadAll().then(function () { toast("Data dimuat ulang"); }); });

  $("rows").addEventListener("change", async function (e) {
    var id = e.target.getAttribute("data-id"); if (!id) return;
    var r = await sb.from("refunds").update({ status: e.target.value, updated_at: new Date().toISOString() }).eq("id", id);
    toast(r.error ? "Gagal memperbarui status" : "Status diperbarui"); loadAll();
  });
  $("rows").addEventListener("click", async function (e) {
    var id = e.target.getAttribute("data-del"); if (!id) return;
    if (!confirm("Hapus pengajuan ini? Tindakan ini tidak bisa dibatalkan.")) return;
    var r = await sb.from("refunds").delete().eq("id", id);
    toast(r.error ? "Gagal menghapus" : "Pengajuan dihapus"); loadAll();
  });
  $("csv").addEventListener("click", function () {
    var q = function (v) { v = String(v == null ? "" : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    var rows = [["Diajukan", "Akun pengaju", "Nama penerima", "Tujuan", "Jenis", "Nomor", "Nominal", "Status"]].concat(filtered().map(function (it) {
      return [fmtDate(it.created_at), who(it), it.account_name, it.bank, it.kind, it.account_number, it.amount, it.status];
    }));
    var blob = new Blob(["\ufeff" + rows.map(function (r) { return r.map(q).join(","); }).join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "pengembalian-dana.csv";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });

  // ---------- Sesi ----------
  async function onSession(s) {
    session = s;
    if (!s) { isAdmin = false; mine = []; all = []; showAuth(); return; }
    var p = await sb.from("profiles").select("full_name,is_admin").eq("id", s.user.id).maybeSingle();
    isAdmin = !!(p.data && p.data.is_admin);
    fullName = (p.data && p.data.full_name) || s.user.email;
    $("who").textContent = "Masuk sebagai " + fullName + (isAdmin ? " (admin)" : "");
    $("tab-dashboard").hidden = !isAdmin;
    showApp(); showView(isAdmin ? "dashboard" : "formulir");
    loadMine(); if (isAdmin) loadAll();
  }

  function start() {
    if (!window.supabase || !cfg.SUPABASE_URL || /YOUR_/.test(cfg.SUPABASE_URL) || /YOUR_/.test(cfg.SUPABASE_ANON_KEY || "")) {
      note("Aplikasi belum dikonfigurasi. Isi SUPABASE_URL dan SUPABASE_ANON_KEY di config.js."); return;
    }
    sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    sb.auth.onAuthStateChange(function (_ev, s) { setTimeout(function () { onSession(s); }, 0); });
  }
  start();
})();
