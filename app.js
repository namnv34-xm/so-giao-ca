/* App Sổ bàn giao ca — PWA, chạy được trên iPhone và Android sau khi "Thêm vào màn hình chính". */
(() => {
  'use strict';
  const CFG = self.SGC_CONFIG;
  const $view = document.getElementById('view');
  const $title = document.getElementById('title');
  const $back = document.getElementById('back');
  const $action = document.getElementById('bar-action');
  const $toast = document.getElementById('toast');

  const STATUS = { NHAP: 'Nháp', DA_KY: 'Đã ký · chờ nhận ca', DA_NHAN: 'Đã nhận ca' };
  const ROLE = { TRUONG_CA: 'Trưởng ca', QUAN_DOC: 'Quản đốc', ADMIN: 'Quản trị' };
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const pushConfigured = !!(CFG.firebase && CFG.firebase.apiKey && CFG.vapidKey);

  /* ---------------- tiện ích ---------------- */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const todayStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const shiftDay = (s, k) => { const [y, m, d] = s.split('-').map(Number); return todayStr(new Date(y, m - 1, d + k)); };
  const viDate = (s) => { const p = String(s || '').split('-'); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : s; };
  const viTime = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    return isNaN(d) ? '' : `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  };
  const canWrite = (u) => u && ['TRUONG_CA', 'ADMIN'].includes(u.vaiTro);
  const pxName = (px) => (CFG.pxNames && CFG.pxNames[px]) || px || '';
  const badge = (st) => `<span class="badge st-${esc(st)}">${esc(STATUS[st] || st)}</span>`;
  const errBox = (m) => (m ? `<div class="err">${esc(m)}</div>` : '');

  let toastTimer;
  function toast(msg, onTap) {
    $toast.textContent = msg;
    $toast.hidden = false;
    $toast.onclick = () => { $toast.hidden = true; if (onTap) onTap(); };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $toast.hidden = true; }, 5000);
  }

  /* ---------------- phiên đăng nhập ---------------- */
  const KEY = 'sgc_session';
  let session = null;
  try { session = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
  const saveSession = (s) => { session = s; localStorage.setItem(KEY, JSON.stringify(s)); };
  const clearSession = () => { session = null; localStorage.removeItem(KEY); pushRegistered = false; };

  /* ---------------- gọi máy chủ ---------------- */
  class ApiError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

  async function api(action, params = {}) {
    if (!/^https:\/\//.test(CFG.apiUrl || '')) throw new ApiError('CONFIG', 'Chưa cấu hình địa chỉ máy chủ (apiUrl trong config.js).');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 30000);
    let res;
    try {
      // text/plain để trình duyệt không gửi yêu cầu kiểm tra CORS trước (Apps Script không hỗ trợ)
      res = await fetch(CFG.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ ...params, action, token: session && session.token }),
        signal: ctrl.signal,
      });
    } catch {
      throw new ApiError('NETWORK', 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
    } finally {
      clearTimeout(timer);
    }
    let data;
    try { data = await res.json(); } catch {
      throw new ApiError('SERVER', 'Máy chủ trả về dữ liệu không đọc được. Kiểm tra URL và quyền truy cập Web App.');
    }
    if (!data.ok) {
      if (data.code === 'AUTH') { clearSession(); dirty = false; go('#/login', true); }
      throw new ApiError(data.code, data.message || 'Có lỗi xảy ra');
    }
    return data;
  }

  /* ---------------- điều hướng ---------------- */
  let dirty = false;          // form đang có thay đổi chưa lưu
  let lastHash = location.hash;
  let ignoreHash = false;
  let seq = 0;                // chống trường hợp màn hình cũ tải xong đè lên màn hình mới

  const go = (hash, replace) => {
    if (location.hash === hash) return render();
    if (replace) location.replace(hash); else location.hash = hash;
  };

  window.addEventListener('hashchange', () => {
    if (ignoreHash) { ignoreHash = false; return; }
    if (dirty && !confirm('Bạn có thay đổi chưa lưu. Thoát và bỏ các thay đổi?')) {
      ignoreHash = true;
      location.hash = lastHash;
      return;
    }
    dirty = false;
    render();
  });
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  function setBar({ title, back, action }) {
    $title.textContent = title;
    $back.hidden = !back;
    $back.onclick = () => go('#/');
    $action.hidden = !action;
    if (action) { $action.textContent = action.label; $action.onclick = action.fn; }
  }

  function render() {
    lastHash = location.hash;
    const my = ++seq;
    const parts = (location.hash.replace(/^#\/?/, '') || '').split('/');
    const route = parts[0] || '';
    document.body.classList.toggle('login', route === 'login');
    if (!session && route !== 'login') return go('#/login', true);
    if (session && route === 'login') return go('#/', true);
    window.scrollTo(0, 0);
    const alive = () => my === seq;
    if (route === 'login') return viewLogin();
    if (route === 'edit') return viewEdit(decodeURIComponent(parts[1] || 'new'), alive);
    if (route === 'log') return viewLog(decodeURIComponent(parts[1] || ''), alive);
    if (route === 'account') return viewAccount();
    return viewHome(alive);
  }

  const spinner = () => { $view.innerHTML = '<div class="spin"></div>'; };

  function installTip() {
    if (isStandalone) return '';
    if (isIOS) {
      return `<div class="tip"><b>Cài app lên iPhone:</b> mở trang này bằng <b>Safari</b>, bấm nút <b>Chia sẻ</b> (ô vuông có mũi tên lên), chọn <b>Thêm vào MH chính</b>, rồi mở app từ biểu tượng <b>Sổ giao ca</b>. Phải cài thì iPhone mới nhận được thông báo.</div>`;
    }
    return `<div class="tip"><b>Cài app:</b> bấm menu <b>⋮</b> của Chrome, chọn <b>Thêm vào màn hình chính</b> hoặc <b>Cài đặt ứng dụng</b>.${deferredInstall ? ' <button class="chip" id="do-install">Cài ngay</button>' : ''}</div>`;
  }
  let deferredInstall = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });

  /* ---------------- màn hình: đăng nhập ---------------- */
  function viewLogin() {
    $view.innerHTML = `
      <div class="login-wrap">
        <h2>SỔ GIAO CA</h2>
        <p class="sub">Sổ bàn giao ca trưởng ca</p>
        <form class="card" id="f" autocomplete="on">
          <div id="err"></div>
          <div class="field"><label>Tên đăng nhập</label>
            <input name="u" autocapitalize="none" autocorrect="off" autocomplete="username" required></div>
          <div class="field"><label>Mật khẩu</label>
            <input name="p" type="password" autocomplete="current-password" required></div>
          <button class="btn" id="go">Đăng nhập</button>
        </form>
        ${installTip()}
      </div>`;
    bindInstall();
    const f = document.getElementById('f');
    f.onsubmit = async (e) => {
      e.preventDefault();
      const btn = document.getElementById('go');
      btn.disabled = true; btn.textContent = 'Đang đăng nhập…';
      try {
        const thietBi = (isIOS ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Khác') + (isStandalone ? ' (app)' : ' (trình duyệt)');
        const r = await api('login', { username: f.u.value.trim(), password: f.p.value, thietBi });
        saveSession({ token: r.token, user: r.user });
        go('#/', true);
      } catch (err) {
        document.getElementById('err').innerHTML = errBox(err.message);
        btn.disabled = false; btn.textContent = 'Đăng nhập';
      }
    };
  }

  function bindInstall() {
    const b = document.getElementById('do-install');
    if (b && deferredInstall) b.onclick = async () => { deferredInstall.prompt(); deferredInstall = null; };
  }

  /* ---------------- màn hình: danh sách ---------------- */
  let filter = 'all';
  async function viewHome(alive) {
    const u = session.user;
    setBar({ title: pxName(u.phanXuong) || 'Sổ giao ca', back: false,
      action: { label: (u.hoTen || '').split(' ').slice(-1)[0] || 'Tài khoản', fn: () => go('#/account') } });
    spinner();
    let logs = [], error = '';
    try { logs = (await api('listLogs', { limit: 100 })).logs; } catch (e) { error = e.message; }
    if (!alive()) return;

    const draw = () => {
      const waiting = logs.filter((l) => l.choToiNhan);
      const drafts = logs.filter((l) => l.trangThai === 'NHAP');
      const shown = filter === 'wait' ? waiting : filter === 'draft' ? drafts : logs;
      const chips = [['all', 'Tất cả'], ['wait', `Chờ tôi nhận (${waiting.length})`]];
      if (canWrite(u)) chips.push(['draft', `Nháp (${drafts.length})`]);
      $view.innerHTML = `
        <div id="pushbox"></div>
        ${installTip()}
        ${errBox(error)}
        <div class="chips" style="margin-bottom:12px">
          ${chips.map(([v, t]) => `<button class="chip ${filter === v ? 'on' : ''}" data-filter="${v}">${esc(t)}</button>`).join('')}
        </div>
        ${shown.length ? shown.map((l) => `
          <button class="item ${l.choToiNhan ? 'wait' : ''}" data-open="${esc(l.trangThai === 'NHAP' ? '#/edit/' : '#/log/')}${esc(l.id)}">
            <div class="row1"><b>${esc(viDate(l.ngay))} · Kíp ${esc(l.kip || '?')} → ${esc(l.kipNhan || '?')}</b>${badge(l.trangThai)}</div>
            <div style="margin-top:6px">${esc(l.tenNguoiGiao)} → ${esc(l.tenNguoiNhan || '(chưa chọn người nhận)')}</div>
            <div class="muted small" style="margin-top:4px">${
              l.trangThai === 'DA_NHAN' ? 'Nhận lúc ' + esc(viTime(l.nhanLuc))
              : l.trangThai === 'DA_KY' ? 'Ký lúc ' + esc(viTime(l.kyLuc))
              : 'Sửa lúc ' + esc(viTime(l.capNhatLuc))}</div>
          </button>`).join('') : `<p class="center muted" style="margin-top:40px">${error ? '' : 'Chưa có sổ nào'}</p>`}
        ${canWrite(u) ? '<button class="btn accent fab" id="new">+ Ghi sổ giao ca mới</button>' : ''}
      `;
      $view.querySelectorAll('[data-filter]').forEach((b) => { b.onclick = () => { filter = b.dataset.filter; draw(); }; });
      $view.querySelectorAll('[data-open]').forEach((b) => { b.onclick = () => go(b.dataset.open); });
      const nb = document.getElementById('new');
      if (nb) nb.onclick = () => go('#/edit/new');
      bindInstall();
      pushBox();
    };
    draw();
  }

  /* ---------------- thông báo đẩy ---------------- */
  let messaging = null;
  let pushRegistered = false;

  function getMessaging() {
    if (!messaging) {
      const app = self.FB.initializeApp(CFG.firebase);
      messaging = self.FB.getMessaging(app);
      // App đang mở mà có thông báo: hiện dòng báo trên cùng, bấm để mở sổ
      self.FB.onMessage(messaging, (p) => {
        const n = p.notification || {};
        const id = p.data && p.data.logId;
        toast(`${n.title || 'Sổ giao ca'}: ${n.body || ''}`, id ? () => go('#/log/' + id) : null);
        if (!location.hash || location.hash === '#/') render();
      });
    }
    return messaging;
  }

  async function registerPushToken() {
    const reg = await navigator.serviceWorker.ready;
    const token = await self.FB.getToken(getMessaging(), { vapidKey: CFG.vapidKey, serviceWorkerRegistration: reg });
    if (!token) throw new Error('Không lấy được mã thông báo');
    await api('registerPush', { pushToken: token });
    pushRegistered = true;
  }

  async function pushBox() {
    const box = document.getElementById('pushbox');
    if (!box || !pushConfigured) return;
    if (isIOS && !isStandalone) return; // lời nhắc cài app đã nói việc này
    let supported = false;
    try { supported = 'Notification' in window && 'serviceWorker' in navigator && (await self.FB.isSupported()); } catch {}
    if (!supported) {
      box.innerHTML = '<div class="tip">Máy này chưa hỗ trợ thông báo đẩy (iPhone cần iOS 16.4 trở lên). Bạn vẫn dùng app bình thường, nhớ tự mở app kiểm tra sổ.</div>';
      return;
    }
    if (Notification.permission === 'granted') {
      if (!pushRegistered) registerPushToken().catch((e) => console.warn('push', e));
      return;
    }
    if (Notification.permission === 'denied') {
      box.innerHTML = `<div class="tip"><b>Thông báo đang bị chặn.</b> ${isIOS
        ? 'Vào Cài đặt → Thông báo → Sổ giao ca → bật Cho phép thông báo.'
        : 'Bấm giữ biểu tượng app → Thông tin ứng dụng → Thông báo → bật.'}</div>`;
      return;
    }
    box.innerHTML = `<div class="card hl"><p style="margin:0 0 10px">Bật thông báo để biết ngay khi ca trước ký giao ca cho bạn.</p>
      <button class="btn accent" id="enable-push">Bật thông báo</button></div>`;
    document.getElementById('enable-push').onclick = async (e) => {
      e.target.disabled = true;
      // iPhone chỉ cho xin quyền ngay trong lúc người dùng bấm nút
      const p = await Notification.requestPermission();
      if (p === 'granted') {
        try { await registerPushToken(); box.innerHTML = ''; toast('Đã bật thông báo'); }
        catch (err) { box.innerHTML = errBox('Bật thông báo lỗi: ' + err.message); }
      } else pushBox();
    };
  }

  /* ---------------- màn hình: ghi sổ ---------------- */
  async function viewEdit(id, alive) {
    const u = session.user;
    if (!canWrite(u)) return go('#/', true);
    const groups = (CFG.forms && CFG.forms[u.phanXuong]) || [];
    const form = { id: '', ngay: todayStr(), kip: '', nguoiNhan: '', kipNhan: '', congViec: '', banGiao: '', thongSo: {} };
    let users = [], savedAt = '', busy = false;

    setBar({ title: id === 'new' ? 'Ghi sổ mới' : 'Sửa sổ nháp', back: true, action: { label: 'Lưu', fn: () => saveDraft() } });
    spinner();
    try {
      const [ru, rl] = await Promise.all([api('listUsers'), id !== 'new' ? api('getLog', { id }) : null]);
      users = ru.users.filter((x) => x.username !== u.username && ['TRUONG_CA', 'ADMIN'].includes(x.vaiTro));
      if (rl) {
        if (rl.log.trangThai !== 'NHAP') return go('#/log/' + rl.log.id, true);
        Object.assign(form, rl.log, { thongSo: rl.log.thongSo || {} });
        savedAt = rl.log.capNhatLuc;
      }
    } catch (e) {
      if (!alive()) return;
      $view.innerHTML = errBox(e.message) + '<button class="btn" id="retry">Thử lại</button>';
      document.getElementById('retry').onclick = render;
      return;
    }
    if (!alive()) return;

    const chips = (name, opts) => `<div class="chips" data-chips="${name}">${opts.map(([v, t]) =>
      `<button type="button" class="chip ${form[name] === v ? 'on' : ''}" data-v="${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
    const kipOpts = CFG.kips.map((k) => [k, k]);

    $view.innerHTML = `
      <div id="err"></div>
      <div class="card">
        <p class="sec">${esc(pxName(u.phanXuong))} · Thông tin giao ca</p>
        <div class="lbl">Người giao ca</div>
        <div style="font-weight:600">${esc(u.hoTen)} · ${esc(u.chucVu)}</div>
        <div class="lbl">Ngày</div>
        <div class="datebox">
          <button type="button" class="btn outline" data-day="-1">‹</button>
          <strong id="ngay">${esc(viDate(form.ngay))}</strong>
          <button type="button" class="btn outline" data-day="1">›</button>
        </div>
        <div class="lbl">Trực ca (kíp giao)</div>${chips('kip', kipOpts)}
        <div class="lbl">Người nhận ca</div>
        ${users.length ? chips('nguoiNhan', users.map((x) => [x.username, x.hoTen]))
          : '<div class="err">Chưa có trưởng ca nào khác trong phân xưởng</div>'}
        <div class="lbl">Kíp nhận</div>${chips('kipNhan', kipOpts)}
      </div>
      ${groups.map((g) => `
        <div class="card"><p class="sec">${esc(g.title)}</p><div class="grid2">
          ${g.fields.map((f) => `
            <div class="field"><label>${esc(f.label)}${f.unit ? ` <i>(${esc(f.unit)})</i>` : ''}</label>
              <div style="display:flex;gap:6px">
                <input data-ts="${esc(f.key)}" value="${esc(form.thongSo[f.key])}" placeholder="${esc(f.placeholder || '')}"
                  ${f.kind === 'text' ? 'inputmode="text"' : 'inputmode="decimal"'} enterkeyhint="next" autocomplete="off">
                ${f.neg ? `<button type="button" class="chip" style="padding:0 12px" data-neg="${esc(f.key)}">±</button>` : ''}
              </div></div>`).join('')}
        </div></div>`).join('')}
      <div class="card"><p class="sec">II. Công việc thực hiện trong ca</p>
        <div class="field"><label>Mỗi việc một dòng</label><textarea data-f="congViec">${esc(form.congViec)}</textarea></div></div>
      <div class="card"><p class="sec">III. Những công việc bàn giao cho ca sau</p>
        <div class="field"><label>Việc cần làm tiếp, điểm cần chú ý</label><textarea data-f="banGiao">${esc(form.banGiao)}</textarea></div></div>
      <p class="center muted small" id="saved">${savedAt ? 'Đã lưu nháp lúc ' + esc(viTime(savedAt)) : ''}</p>
      <button class="btn outline" id="save">Lưu nháp</button>
      <button class="btn" id="submit">Ký xác nhận giao ca</button>`;

    const touch = () => { dirty = true; };
    $view.querySelectorAll('[data-ts]').forEach((el) => {
      el.oninput = () => { form.thongSo[el.dataset.ts] = el.value; touch(); };
    });
    $view.querySelectorAll('[data-neg]').forEach((b) => {
      b.onclick = () => {
        const el = $view.querySelector(`[data-ts="${b.dataset.neg}"]`);
        el.value = el.value.startsWith('-') ? el.value.slice(1) : '-' + el.value;
        form.thongSo[b.dataset.neg] = el.value; touch(); el.focus();
      };
    });
    $view.querySelectorAll('[data-f]').forEach((el) => { el.oninput = () => { form[el.dataset.f] = el.value; touch(); }; });
    $view.querySelectorAll('[data-chips]').forEach((box) => {
      box.onclick = (e) => {
        const b = e.target.closest('[data-v]');
        if (!b) return;
        const name = box.dataset.chips;
        form[name] = form[name] === b.dataset.v ? '' : b.dataset.v;
        box.querySelectorAll('[data-v]').forEach((x) => x.classList.toggle('on', x.dataset.v === form[name]));
        touch();
      };
    });
    $view.querySelectorAll('[data-day]').forEach((b) => {
      b.onclick = () => { form.ngay = shiftDay(form.ngay, Number(b.dataset.day)); document.getElementById('ngay').textContent = viDate(form.ngay); touch(); };
    });

    const payload = () => {
      const thongSo = {};
      Object.entries(form.thongSo).forEach(([k, v]) => { if (String(v ?? '').trim()) thongSo[k] = String(v).trim(); });
      return { id: form.id || undefined, ngay: form.ngay, kip: form.kip, nguoiNhan: form.nguoiNhan,
        kipNhan: form.kipNhan, congViec: form.congViec, banGiao: form.banGiao, thongSo };
    };
    const showErr = (m) => { document.getElementById('err').innerHTML = errBox(m); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    const setBusy = (b) => { busy = b; ['save', 'submit'].forEach((x) => { document.getElementById(x).disabled = b; }); };

    async function saveDraft() {
      if (busy) return;
      setBusy(true);
      document.getElementById('save').textContent = 'Đang lưu…';
      try {
        const r = await api('saveLog', { log: payload() });
        form.id = r.log.id;
        dirty = false;
        document.getElementById('err').innerHTML = '';
        document.getElementById('saved').textContent = 'Đã lưu nháp lúc ' + viTime(r.log.capNhatLuc);
        if (location.hash !== '#/edit/' + r.log.id) { ignoreHash = true; location.replace('#/edit/' + r.log.id); lastHash = '#/edit/' + r.log.id; }
        toast('Đã lưu nháp');
      } catch (e) {
        showErr(e.message);
      } finally {
        setBusy(false);
        const s = document.getElementById('save');
        if (s) s.textContent = 'Lưu nháp';
      }
    }

    document.getElementById('save').onclick = saveDraft;
    document.getElementById('submit').onclick = async () => {
      if (busy) return;
      const nhan = users.find((x) => x.username === form.nguoiNhan);
      if (!confirm(`Ký xác nhận giao ca?\n\nSau khi ký, sổ bị khóa và không sửa được nữa.\nThông báo gửi tới: ${nhan ? nhan.hoTen : '(chưa chọn người nhận)'} và Quản đốc PX.`)) return;
      setBusy(true);
      document.getElementById('submit').textContent = 'Đang ký…';
      try {
        const r = await api('submitLog', { log: payload() });
        dirty = false;
        go('#/log/' + r.log.id, true);
      } catch (e) {
        showErr(e.message);
        setBusy(false);
        document.getElementById('submit').textContent = 'Ký xác nhận giao ca';
      }
    };
  }

  /* ---------------- màn hình: xem sổ + nhận ca ---------------- */
  async function viewLog(id, alive) {
    const u = session.user;
    setBar({ title: 'Sổ giao ca', back: true });
    spinner();
    let log;
    try { log = (await api('getLog', { id })).log; } catch (e) {
      if (!alive()) return;
      $view.innerHTML = errBox(e.message) + '<button class="btn" id="retry">Thử lại</button>';
      document.getElementById('retry').onclick = render;
      return;
    }
    if (!alive()) return;

    const groups = (CFG.forms && CFG.forms[log.phanXuong]) || [];
    const known = new Set(groups.flatMap((g) => g.fields.map((f) => f.key)));
    const extra = Object.keys(log.thongSo || {}).filter((k) => !known.has(k));
    const canAck = log.trangThai === 'DA_KY' && log.nguoiNhan === u.username;
    const kv = (k, v) => `<div class="kv"><span>${esc(k)}</span><span>${esc(v)}</span></div>`;

    $view.innerHTML = `
      <div id="err"></div>
      ${canAck ? `<div class="card hl"><p style="margin:0 0 10px">${esc(log.tenNguoiGiao)} đã ký giao ca cho bạn. Đọc kỹ sổ rồi bấm nhận ca.</p>
        <button class="btn accent" id="ack">Tôi đã nhận ca</button></div>` : ''}
      <div class="card">
        <div class="row1" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <p class="sec" style="margin:0">${esc(pxName(log.phanXuong))}</p>${badge(log.trangThai)}</div>
        ${kv('Ngày', viDate(log.ngay))}
        ${kv('Người giao ca', `${log.tenNguoiGiao} · ${log.chucVuGiao} · Kíp ${log.kip}`)}
        ${kv('Người nhận ca', `${log.tenNguoiNhan} · ${log.chucVuNhan} · Kíp ${log.kipNhan}`)}
        ${kv('Ký giao ca lúc', viTime(log.kyLuc) || '—')}
        ${kv('Nhận ca lúc', viTime(log.nhanLuc) || 'Chưa nhận')}
      </div>
      ${groups.map((g) => `<div class="card"><p class="sec">${esc(g.title)}</p><div class="vals">
        ${g.fields.map((f) => `<div><small>${esc(f.label)}${f.unit ? ` (${esc(f.unit)})` : ''}</small>
          <strong>${esc((log.thongSo || {})[f.key] || '—')}</strong></div>`).join('')}</div></div>`).join('')}
      ${extra.length ? `<div class="card"><p class="sec">Thông số khác</p>${extra.map((k) => kv(k, log.thongSo[k])).join('')}</div>` : ''}
      <div class="card"><p class="sec">II. Công việc thực hiện trong ca</p><div class="pre">${esc(log.congViec || '—')}</div></div>
      <div class="card"><p class="sec">III. Bàn giao cho ca sau</p><div class="pre">${esc(log.banGiao || '—')}</div></div>
      ${log.trangThai === 'NHAP' && log.nguoiGiao === u.username ? '<button class="btn" id="cont">Tiếp tục ghi sổ</button>' : ''}`;

    const cont = document.getElementById('cont');
    if (cont) cont.onclick = () => go('#/edit/' + log.id, true);
    const ack = document.getElementById('ack');
    if (ack) ack.onclick = async () => {
      if (!confirm('Xác nhận bạn đã đọc sổ và nhận bàn giao ca?')) return;
      ack.disabled = true; ack.textContent = 'Đang gửi…';
      try { await api('ackLog', { id }); toast('Đã nhận ca'); render(); }
      catch (e) {
        document.getElementById('err').innerHTML = errBox(e.message);
        ack.disabled = false; ack.textContent = 'Tôi đã nhận ca';
      }
    };
  }

  /* ---------------- màn hình: tài khoản ---------------- */
  function viewAccount() {
    const u = session.user;
    setBar({ title: 'Tài khoản', back: true });
    $view.innerHTML = `
      <div class="card">
        <div style="font-size:20px;font-weight:700">${esc(u.hoTen)}</div>
        <div class="muted">${esc(u.chucVu)} · ${esc(ROLE[u.vaiTro] || u.vaiTro)} · ${esc(pxName(u.phanXuong))}</div>
        <div class="muted small">Tên đăng nhập: ${esc(u.username)}</div>
      </div>
      <form class="card" id="pw">
        <p class="sec">Đổi mật khẩu</p><div id="err"></div>
        <div class="field"><label>Mật khẩu hiện tại</label><input name="o" type="password" autocomplete="current-password" required></div>
        <div class="field"><label>Mật khẩu mới (ít nhất 6 ký tự)</label><input name="n" type="password" autocomplete="new-password" minlength="6" required></div>
        <button class="btn">Đổi mật khẩu</button>
      </form>
      <button class="btn outline" id="logout">Đăng xuất</button>`;
    const f = document.getElementById('pw');
    f.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api('changePassword', { oldPassword: f.o.value, newPassword: f.n.value });
        f.reset(); document.getElementById('err').innerHTML = ''; toast('Đã đổi mật khẩu');
      } catch (err) { document.getElementById('err').innerHTML = errBox(err.message); }
    };
    document.getElementById('logout').onclick = async () => {
      if (!confirm('Đăng xuất? Máy này sẽ không nhận thông báo sổ giao ca nữa.')) return;
      try { await api('logout'); } catch {}
      clearSession();
      go('#/login', true);
    };
  }

  /* ---------------- khởi động ---------------- */
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('SW lỗi', e));
    // Bấm thông báo khi app đang mở: service worker nhắn sang để mở đúng sổ
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data && e.data.type === 'open' && e.data.link) {
        const h = e.data.link.indexOf('#');
        if (h >= 0) go(e.data.link.slice(h));
      }
    });
  }
  render();
})();
