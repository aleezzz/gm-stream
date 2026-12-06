// Necessário para o celular oferecer "Instalar app". Não guarda nada: o controle sempre fala com o GM ao vivo.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
