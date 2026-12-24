/* global self, URL, MessageChannel, setTimeout */
/* Avisos do navegador e do app na Tela de Início do iPhone (doc 36). Entra no service worker do PWA. */
self.addEventListener('push', (event) => {
  let m = {};
  try {
    m = event.data.json();
  } catch {
    /* aviso sem conteúdo: mostra o texto padrão */
  }
  // O iPhone cancela os avisos de quem recebe e não mostra: sempre mostrar.
  event.waitUntil(
    self.registration.showNotification(m.title || 'Nação Digital', {
      body: m.body || 'Há novidades esperando por você.',
      icon: '/icon-192.png',
      badge: '/badge-96.png',
      tag: m.tag,
      data: { route: m.route },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const r = event.notification.data && event.notification.data.route;
  const url = new URL(typeof r === 'string' ? r : '/', self.location.origin);
  const route = url.origin === self.location.origin ? url.pathname + url.search + url.hash : '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (list) => {
      const open = list[0];
      if (!open) return self.clients.openWindow(route);
      await open.focus().catch(() => {});
      open.postMessage({ type: 'nd-aviso', route });
    }),
  );
});

/*
 * Versão nova (doc 11, seção 12): telas abertas de antes desta correção não sabem se atualizar e ficariam
 * pretas ao procurar um arquivo que saiu. Quem não responde é recarregado aqui.
 */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((list) =>
      Promise.all(
        list.map(async (client) => {
          const knows = await new Promise((done) => {
            const c = new MessageChannel();
            c.port1.onmessage = () => done(true);
            setTimeout(() => done(false), 1500);
            client.postMessage({ type: 'nd-versao' }, [c.port2]);
          });
          // Sem esperar: a recarga só anda depois que esta ativação termina.
          if (!knows) client.navigate(client.url).catch(() => {});
        }),
      ),
    ),
  );
});
