/* Registro do service worker (uso offline no iPhone/iPad) e atualização para a versão nova. */
(function () {
  if (!('serviceWorker' in navigator)) return;
  var tinha = !!navigator.serviceWorker.controller, recarregou = false;
  // quando uma versão nova assume o controle, recarrega uma vez: evita misturar arquivos da versão antiga com os da nova
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (!tinha || recarregou) return;
    recarregou = true; try { location.reload(); } catch (e) { /* sem recarga */ }
  });
  window.addEventListener('load', function () {
    try { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (r) { try { r.update(); } catch (e) { /* sem atualização */ } }).catch(function () {}); } catch (e) { /* sem service worker */ }
  });
})();
