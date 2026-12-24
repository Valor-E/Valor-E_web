/* backup.js — protege os dados do navegador (PWA/web):
 * 1) pede ao navegador armazenamento persistente (evita remoção automática por falta de espaço);
 * 2) Chrome/Edge no computador: backup automático numa pasta que o usuário escolhe uma vez (File System Access API);
 * 3) demais navegadores (Firefox, Safari, celular): lembrete para baixar uma cópia a cada 7 dias.
 * O arquivo é o mesmo da exportação manual (valore-AAAA-MM-DD.json), sem senha, e se restaura em "Exportar / importar tudo". */
(function (w) {
  'use strict';
  var PREF = 'Valor-E-backup-', MANTER = 14, INTERVALO = 60000, DIAS_LEMBRETE = 7;
  var mudou = false, hnd = null, barra = null, ultimo = 0;

  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }
  function suportaPasta() { return typeof w.showDirectoryPicker === 'function' && w.isSecureContext; }
  function hoje() { var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }

  // ---- guarda o "handle" da pasta no IndexedDB (próprio, separado do banco de dados) ----
  function idb(modo, valor) {
    return new Promise(function (res) {
      try {
        var rq = indexedDB.open('valore_bkp', 1);
        rq.onupgradeneeded = function () { rq.result.createObjectStore('h'); };
        rq.onerror = function () { res(null); };
        rq.onsuccess = function () {
          var tx = rq.result.transaction('h', modo === 'get' ? 'readonly' : 'readwrite'), st = tx.objectStore('h');
          if (modo === 'get') { var g = st.get('pasta'); g.onsuccess = function () { res(g.result || null); }; g.onerror = function () { res(null); }; }
          else if (modo === 'del') { st.delete('pasta'); tx.oncomplete = function () { res('ok'); }; }
          else { st.put(valor, 'pasta'); tx.oncomplete = function () { res('ok'); }; tx.onerror = function () { res(null); }; }
        };
      } catch (e) { res(null); }
    });
  }

  function permissao(h, pedir) {
    var o = { mode: 'readwrite' };
    return h.queryPermission(o).then(function (p) {
      if (p === 'granted') return 'granted';
      return pedir ? h.requestPermission(o) : p;
    });
  }

  function conteudo() {
    if (!w.Pacote || !Pacote.coletar) throw new Error('Os dados ainda não foram carregados.');
    return Pacote.jsonStr(Pacote.coletar());
  }

  function gravarBackup() {
    if (!hnd) return Promise.resolve(false);
    var txt;
    try { txt = conteudo(); } catch (e) { return Promise.resolve(false); }
    var nome = PREF + hoje() + '.json';
    return hnd.getFileHandle(nome, { create: true }).then(function (fh) {
      return fh.createWritable().then(function (ws) { return ws.write(txt).then(function () { return ws.close(); }); });
    }).then(function () {
      ultimo = Date.now(); mudou = false; ls('valore_bkp_ult', String(ultimo));
      return limpar();
    }).then(function () { return true; });
  }

  function limpar() {   // mantém só os MANTER arquivos mais recentes deste app
    var nomes = [];
    return (function varrer(it) {
      return it.next().then(function (r) {
        if (r.done) return;
        var e = r.value; if (e[1].kind === 'file' && e[0].indexOf(PREF) === 0 && /\.json$/.test(e[0])) nomes.push(e[0]);
        return varrer(it);
      });
    })(hnd.entries()).then(function () {
      nomes.sort(); var velhos = nomes.slice(0, Math.max(0, nomes.length - MANTER));
      return velhos.reduce(function (p, n) { return p.then(function () { return hnd.removeEntry(n).catch(function () {}); }); }, Promise.resolve());
    });
  }

  // ---- interface: faixa discreta no rodapé ----
  function fechar() { if (barra && barra.parentNode) barra.parentNode.removeChild(barra); barra = null; }
  function faixa(texto, botoes, cor) {
    fechar();
    var d = document.createElement('div'); d.id = 'bkp-faixa'; d.className = 'no-print';
    d.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:56px;z-index:9000;width:min(560px,94vw);box-sizing:border-box;background:' + (cor || '#0b2447') + ';color:#fff;border-radius:10px;padding:10px 14px;box-shadow:0 4px 18px rgba(0,0,0,.3);font:14px/1.35 system-ui,sans-serif;display:flex;flex-wrap:wrap;gap:8px;align-items:center';
    var t = document.createElement('span'); t.style.cssText = 'flex:1 1 220px'; t.textContent = texto; d.appendChild(t);
    botoes.forEach(function (b) {
      var x = document.createElement('button'); x.type = 'button'; x.textContent = b[0];
      x.style.cssText = 'border:0;border-radius:7px;padding:6px 12px;cursor:pointer;font-weight:600;' + (b[2] ? 'background:transparent;color:#cfe3ff;text-decoration:underline' : 'background:#22d3ee;color:#06183e');
      x.addEventListener('click', b[1]); d.appendChild(x);
    });
    document.body.appendChild(d); barra = d;
  }
  function aviso(msg, ok) { faixa(msg, [['OK', fechar]], ok ? '#14532d' : '#7f1d1d'); setTimeout(function () { if (barra && barra.firstChild && barra.firstChild.textContent === msg) fechar(); }, 7000); }
  function adiar(dias) { ls('valore_bkp_adiado', String(Date.now() + dias * 86400000)); fechar(); }

  function escolherPasta() {
    w.showDirectoryPicker({ id: 'valore-backup', mode: 'readwrite' }).then(function (pai) {
      return pai.getDirectoryHandle('Valor-E Backup', { create: true });
    }).then(function (sub) {
      hnd = sub; return idb('put', sub);
    }).then(function () { return gravarBackup(); }).then(function () {
      aviso('Backup automático ativado. Uma cópia é gravada na pasta "' + hnd.name + '" a cada alteração (guarda as últimas ' + MANTER + ').', true);
    }).catch(function (e) {
      if (e && e.name === 'AbortError') return;
      aviso('Não foi possível usar essa pasta. Escolha ou crie uma pasta comum, como "Valor-E Backup" dentro de Documentos. ' + (w.MsgErro ? MsgErro.texto(e) : ''), false);
    });
  }
  function reativar() {
    permissao(hnd, true).then(function (p) {
      if (p === 'granted') return gravarBackup().then(function () { aviso('Backup automático reativado.', true); });
      aviso('O navegador não liberou a pasta. Tente de novo e permita o acesso.', false);
    }).catch(function () { aviso('Não foi possível reativar o backup.', false); });
  }
  function baixarAgora() {
    try { Pacote.exportarJson(); ls('valore_bkp_ult', String(Date.now())); fechar(); } catch (e) { aviso(w.MsgErro ? MsgErro.texto(e) : 'Não foi possível exportar.', false); }
  }

  function avaliar() {
    if (document.hidden || !document.querySelector('.topbar')) return;
    var adiado = Number(ls('valore_bkp_adiado') || 0); if (adiado > Date.now()) return;
    if (hnd) {
      permissao(hnd, false).then(function (p) {
        if (p === 'granted') { if (barra && barra.id === 'bkp-faixa' && /reativ|Reativar/i.test(barra.textContent)) fechar(); if (mudou && Date.now() - ultimo > 20000) gravarBackup(); return; }
        if (!barra) faixa('O navegador pediu nova confirmação para gravar o backup automático.', [['Reativar', reativar], ['Depois', function () { adiar(1); }, true]]);
      }).catch(function () {});
      return;
    }
    if (barra) return;
    var ult = Number(ls('valore_bkp_ult') || 0), velho = Date.now() - ult > DIAS_LEMBRETE * 86400000;
    if (suportaPasta()) {
      faixa('Proteja seus dados: os dados ficam só neste navegador e somem se ele for limpo. Escolha uma pasta para o backup automático.',
        [['Escolher pasta', escolherPasta], ['Depois', function () { adiar(3); }, true]]);
    } else if (velho) {
      faixa('Seus dados ficam só neste navegador. Baixe uma cópia de segurança e guarde-a fora dele (pendrive, nuvem ou e-mail).',
        [['Baixar cópia', baixarAgora], ['Depois', function () { adiar(2); }, true]]);
    }
  }

  function iniciar() {
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); } catch (e) {}
    if (w.DB && DB.sujo && !DB._bkpHook) { var o = DB.sujo; DB.sujo = function () { mudou = true; return o.apply(this, arguments); }; DB._bkpHook = true; }
    ultimo = Number(ls('valore_bkp_ult') || 0);
    if (w.Pacote && Pacote.exportarJson && !Pacote._bkpHook) { var oe = Pacote.exportarJson; Pacote.exportarJson = function () { ls('valore_bkp_ult', String(Date.now())); return oe.apply(this, arguments); }; Pacote._bkpHook = true; }
    (suportaPasta() ? idb('get') : Promise.resolve(null)).then(function (h) {
      hnd = h; avaliar(); setInterval(avaliar, INTERVALO / 2);
    });
  }
  w.Backup = { escolherPasta: escolherPasta, gravarAgora: gravarBackup, desativar: function () { hnd = null; return idb('del'); } };
  var tent = 0, tm = setInterval(function () {
    if (w.DB && DB.db && w.Pacote && document.querySelector('.topbar')) { clearInterval(tm); setTimeout(iniciar, 4000); }
    else if (++tent > 600) clearInterval(tm);
  }, 1000);
})(window);
