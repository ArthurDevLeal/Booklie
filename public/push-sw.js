// Lembrete da Amelie (ARCHITECTURE §8). Importado pelo service worker gerado (vite.config.ts, importScripts).
self.addEventListener('push', (event) => {
  const { title, body } = event.data.json()
  event.waitUntil(self.registration.showNotification(title, { body, icon: '/pwa-192x192.png' }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((windows) => (windows[0] ? windows[0].focus() : self.clients.openWindow('/'))),
  )
})
