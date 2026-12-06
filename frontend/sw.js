
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();

  event.waitUntil(
    self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    }).then(clients => {
      if (clients.length > 0) {
        return clients[0].focus();
      }

      return self.clients.openWindow('/');
    })
  );
});
self.addEventListener('push', event => {
  let data = {};

  try {
    data = event.data ? event.data.json() : {};
  } catch (error) {
    data = {
      title: 'TerraGuard Emergency Alert',
      body: event.data
        ? event.data.text()
        : 'New emergency update.'
    };
  }

  const title = data.title || 'TerraGuard Emergency Alert';

  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || 'Please check the latest emergency update.',
      icon: '/favicon.ico',
      badge: '/favicon.ico',
      data: {
        url: data.url || '/'
      },
      tag: 'terraguard-emergency-alert',
      renotify: true
    })
  );
});