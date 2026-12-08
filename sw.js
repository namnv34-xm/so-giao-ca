/* Service worker: chạy nền trên điện thoại.
 * 1) Nhận thông báo đẩy từ Firebase kể cả khi app đang đóng.
 * 2) Bấm thông báo -> mở đúng sổ giao ca.
 * 3) Lưu sẵn khung giao diện để app mở nhanh (dữ liệu sổ vẫn luôn lấy từ máy chủ).
 */
const CACHE = 'sgc-v1';
const SHELL = ['./', './index.html', './style.css', './app.js', './config.js',
  './vendor/firebase-web.js', './manifest.webmanifest', './icons/icon-192.png'];

// Đặt trước Firebase để app tự xử lý việc bấm vào thông báo
self.addEventListener('notificationclick', (event) => {
  const n = event.notification;
  n.close();
  const d = n.data || {};
  const fcm = (d.FCM_MSG && d.FCM_MSG.data) || d;
  const scope = self.registration.scope;
  const link = fcm.link || (fcm.logId ? scope + '#/log/' + fcm.logId : scope);
  event.stopImmediatePropagation();
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      if (w.url.startsWith(scope)) {
        await w.focus();
        w.postMessage({ type: 'open', link });
        return;
      }
    }
    await self.clients.openWindow(link);
  })());
});

importScripts('./config.js', './vendor/firebase-sw.js');
const CFG = self.SGC_CONFIG || {};
if (CFG.firebase && CFG.firebase.apiKey) {
  try {
    const app = self.FBSW.initializeApp(CFG.firebase);
    const messaging = self.FBSW.getMessaging(app);
    // Tin có phần "notification" sẽ được Firebase tự hiện; ở đây không cần làm gì thêm
    self.FBSW.onBackgroundMessage(messaging, () => {});
  } catch (e) {
    console.warn('Firebase SW lỗi', e);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

// Ưu tiên tải mới từ mạng (để bản sửa lên ngay), mất mạng thì dùng bản đã lưu
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res.ok) {
        const c = await caches.open(CACHE);
        c.put(req, res.clone());
      }
      return res;
    } catch {
      return (await caches.match(req)) || (await caches.match('./index.html')) || Response.error();
    }
  })());
});
