// network first, so new deploys show up; cache is only for offline
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith(
    fetch(request)
      .then((res) => {
        const copy = res.clone();
        if (res.ok) caches.open('vr-v1').then((c) => c.put(request, copy));
        return res;
      })
      .catch(() => caches.match(request)),
  );
});
