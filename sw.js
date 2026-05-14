// Tasky Service Worker — handles background notifications
const CACHE = 'tasky-v1';
let scheduled = {}; // id -> { task, fireAt }

// ── Install & Activate ──────────────────────────────
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });

// ── Receive tasks from main thread ──────────────────
self.addEventListener('message', e => {
  if (!e.data) return;

  if (e.data.type === 'SYNC_TASKS') {
    // Receive full task list, rebuild schedule
    scheduled = {};
    e.data.tasks.forEach(task => {
      if (task.done) return;
      const fireAt = new Date(task.datetime).getTime(); // fire AT due time
      if (fireAt > Date.now()) {
        scheduled[task.id] = { task, fireAt };
      }
    });
  }

  if (e.data.type === 'REMOVE_TASK') {
    delete scheduled[e.data.id];
  }
});

// ── Poll every 30 seconds ───────────────────────────
// SW may get killed but this runs while page is in background
setInterval(() => {
  const now = Date.now();
  Object.keys(scheduled).forEach(id => {
    const { task, fireAt } = scheduled[id];
    // Fire if within a 35s window around the exact due time
    if (now >= fireAt && now <= fireAt + 35000) {
      self.registration.showNotification('⏰ Time is up — Tasky!', {
        body: `"${task.name}" is due RIGHT NOW! Go go go! 🚀`,
        icon: 'https://em-content.zobj.net/source/google/387/alarm-clock_23f0.png',
        badge: 'https://em-content.zobj.net/source/google/387/alarm-clock_23f0.png',
        tag: `tasky-${id}`,
        renotify: false,
        requireInteraction: true,
        vibrate: [200, 100, 200],
        data: { taskId: id }
      });
      delete scheduled[id];
    }
  });
}, 30000);

// ── Notification click ───────────────────────────────
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
      if (clients.length > 0) return clients[0].focus();
      return self.clients.openWindow('/');
    })
  );
});
