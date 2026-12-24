/* autenticidade.js — verificação da assinatura digital do aplicativo (manifesto assinado, ECDSA P-256 / SHA-256).
   Confere se os arquivos do Valor-E são exatamente os que foram assinados por quem o publicou. */
(function (w) {
  'use strict';
  var A = w.AUT = { estado: 'verificando', total: 0, ok: 0, falhas: [], ilegiveis: [], versao: '', geradoEm: '', impressao: w.VALORE_CHAVE_IMPRESSAO || '', hashManifesto: '' };
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function b64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function hex(buf) { var u = new Uint8Array(buf), s = ''; for (var i = 0; i < u.length; i++) s += (u[i] < 16 ? '0' : '') + u[i].toString(16); return s; }
  function baixar(url) {
    if (w.fetch) return fetch(url, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer(); });
    return Promise.reject(new Error('sem fetch'));
  }
  function baixarXhr(url) {
    return new Promise(function (res, rej) { var x = new XMLHttpRequest(); x.open('GET', url); x.responseType = 'arraybuffer'; x.onload = function () { (x.status === 200 || x.status === 0) && x.response && x.response.byteLength ? res(x.response) : rej(new Error(url)); }; x.onerror = function () { rej(new Error(url)); }; x.send(); });
  }
  function comTempo(p, ms) { return new Promise(function (res, rej) { var t = setTimeout(function () { rej(new Error('tempo esgotado')); }, ms); p.then(function (v) { clearTimeout(t); res(v); }, function (e) { clearTimeout(t); rej(e); }); }); }
  function obter(url) { return comTempo(baixar(url).catch(function () { return baixarXhr(url); }), 8000); }
  function pool(itens, n, fn) {
    var i = 0, ativos = [];
    function prox() { if (i >= itens.length) return Promise.resolve(); var it = itens[i++]; return fn(it).then(prox); }
    for (var k = 0; k < n; k++) ativos.push(prox());
    return Promise.all(ativos);
  }
  A.verificarEReabrir = function () { return A.verificar().then(function () { location.hash = '#/'; setTimeout(function () { location.hash = '#/autenticidade'; }, 40); }); };
  A.verificar = function () {
    A.estado = 'verificando'; A.falhas = []; A.ilegiveis = []; A.ok = 0;
    var sub = w.crypto && w.crypto.subtle;
    if (!sub || !w.VALORE_CHAVE_PUB) { A.estado = 'indisponivel'; A.motivo = 'Recursos de criptografia indisponíveis neste ambiente.'; return Promise.resolve(A); }
    var man, manBuf;
    var M = w.VALORE_MANIFESTO;
    if (!M || !M.json || !M.sig) { A.estado = 'indisponivel'; A.motivo = 'Manifesto de assinatura ausente neste exemplar.'; aviso(); return Promise.resolve(A); }
    return Promise.resolve([new TextEncoder().encode(M.json).buffer, new TextEncoder().encode(M.sig)]).then(function (r) {
      manBuf = r[0];
      var sigTxt = new TextDecoder().decode(r[1]).trim();
      return sub.importKey('spki', b64(w.VALORE_CHAVE_PUB), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']).then(function (k) {
        return sub.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, b64(sigTxt), manBuf);
      });
    }).then(function (valida) {
      return sub.digest('SHA-256', manBuf).then(function (d) {
        A.hashManifesto = hex(d);
        if (!valida) { A.estado = 'adulterado'; A.motivo = 'A assinatura do manifesto não confere com a chave pública do Valor-E.'; return A; }
        man = JSON.parse(new TextDecoder().decode(manBuf));
        A.versao = man.versao; A.geradoEm = man.gerado_em; A.total = man.total;
        var nomes = Object.keys(man.arquivos);
        return pool(nomes, 6, function (nome) {
          return obter(nome).then(function (b) { return sub.digest('SHA-256', b); }).then(function (d2) {
            if (hex(d2) === man.arquivos[nome]) A.ok++; else A.falhas.push({ arquivo: nome, motivo: 'conteúdo alterado' });
          }, function () { A.ilegiveis.push(nome); });
        }).then(function () {
          if (A.falhas.length) { A.estado = 'adulterado'; A.motivo = A.falhas.length + ' arquivo(s) não conferem com o manifesto assinado: ' + A.falhas.slice(0, 4).map(function (f) { return f.arquivo; }).join(', ') + (A.falhas.length > 4 ? '…' : '') + '. Se o app foi publicado por partes, envie todos os arquivos da mesma versão e recarregue.'; }
          else if (A.ilegiveis.length) { A.estado = 'parcial'; A.motivo = 'A assinatura do manifesto é válida, mas este ambiente não permitiu reler ' + A.ilegiveis.length + ' de ' + A.total + ' arquivos para conferir um a um.'; }
          else A.estado = 'ok';
          return A;
        });
      });
    }).catch(function (e) {
      A.estado = 'indisponivel'; A.motivo = 'Não foi possível ler o manifesto de assinatura neste ambiente (' + (window.MsgErro ? MsgErro.texto(e) : 'erro interno') + ').'; return A;
    }).then(function (r) { aviso(); try { if (w.SEC && SEC.audit && SEC.usuario) SEC.audit('autenticidade', A.estado + (A.falhas.length ? ' · ' + A.falhas.length + ' divergência(s)' : '')); } catch (e) {} return r; });
  };
  function aviso() {
    var ant = document.getElementById('aut-aviso'); if (ant) ant.remove();
    var cor = A.estado === 'adulterado' ? '#8f1d1d' : null;
    if (!cor) return;
    var d = document.createElement('div'); d.id = 'aut-aviso'; d.className = 'no-print';
    d.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:2147482500;background:' + cor + ';color:#fff;font:600 13px system-ui,sans-serif;padding:7px 14px;text-align:center';
    d.innerHTML = (A.estado === 'adulterado' ? 'ATENÇÃO: este exemplar do Valor-E não corresponde à versão assinada. ' : 'Autenticidade não verificada neste ambiente. ') + esc(A.motivo || '') + ' <a href="#/autenticidade" style="color:#ffd9d9;margin-left:8px">Detalhes</a> <span style="cursor:pointer;margin-left:10px" id="aut-x">×</span>';
    document.body.appendChild(d); document.getElementById('aut-x').onclick = function () { d.remove(); };
  }
  function tela() {
    var ok = A.estado === 'ok', rot = { ok: 'Autêntico — assinatura válida', adulterado: 'NÃO CONFERE com a assinatura', parcial: 'Assinatura válida — conferência dos arquivos limitada neste ambiente', indisponivel: 'Verificação indisponível', verificando: 'Verificando…' }[A.estado];
    var cor = ok ? '#0c9c79' : (A.estado === 'adulterado' ? '#b3261e' : (A.estado === 'parcial' ? '#2f7fb8' : '#8a6d00'));
    return '<div class="pagina"><h1 class="h4 mb-3"><i class="bi bi-patch-check"></i> Autenticidade do aplicativo</h1>' +
      '<div class="cartao mb-3"><div class="corpo"><div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap"><div style="width:64px;height:64px;border-radius:50%;background:' + cor + ';color:#fff;display:flex;align-items:center;justify-content:center;font-size:32px"><i class="bi bi-' + (ok || A.estado === 'parcial' ? 'patch-check-fill' : 'exclamation-triangle-fill') + '"></i></div>' +
      '<div><div style="font-size:1.25rem;font-weight:700;color:' + cor + '">' + esc(rot) + '</div><div class="text-muted small">' + (A.estado === 'verificando' ? 'Aguarde…' : esc(A.motivo || (A.ok + ' de ' + A.total + ' arquivos conferidos com o manifesto assinado.'))) + '</div></div>' +
      '<div class="ms-auto"><button class="btn btn-outline-success btn-sm" data-on-click="AUT.verificarEReabrir()">Verificar novamente</button></div></div></div></div>' +
      '<div class="cartao mb-3"><h2><i class="bi bi-info-circle"></i> Dados da assinatura</h2><div class="corpo"><table class="table table-sm small mb-0"><tbody>' +
      '<tr><th style="width:230px">Aplicativo / versão</th><td>Valor-E ' + esc(/^(\d{4})\.(\d{2})$/.test(A.versao || '') ? 'Release ' + A.versao.slice(5) + '/' + A.versao.slice(0, 4) : (A.versao || '—')) + '</td></tr>' +
      '<tr><th>Assinado em</th><td>' + esc(A.geradoEm ? A.geradoEm.replace('T', ' ').slice(0, 19) + ' UTC' : '—') + '</td></tr>' +
      '<tr><th>Algoritmo</th><td>ECDSA P-256 com SHA-256 (Web Crypto)</td></tr>' +
      '<tr><th>Impressão da chave pública</th><td><code>' + esc(A.impressao) + '</code></td></tr>' +
      '<tr><th>SHA-256 do manifesto</th><td><code style="word-break:break-all">' + esc(A.hashManifesto || '—') + '</code></td></tr>' +
      '<tr><th>Arquivos conferidos</th><td>' + A.ok + ' de ' + A.total + (A.ilegiveis.length ? ' (' + A.ilegiveis.length + ' não puderam ser relidos neste ambiente)' : '') + '</td></tr></tbody></table></div></div>' +
      (A.falhas.length ? '<div class="cartao mb-3"><h2><i class="bi bi-exclamation-octagon"></i> Divergências</h2><div class="corpo"><ul class="small mb-0">' + A.falhas.slice(0, 60).map(function (f) { return '<li><code>' + esc(f.arquivo) + '</code> — ' + esc(f.motivo) + '</li>'; }).join('') + '</ul></div></div>' : '') +
      '<div class="cartao"><h2><i class="bi bi-question-circle"></i> Como isso protege você</h2><div class="corpo small">' +
      '<p>Cada arquivo do aplicativo tem uma impressão digital (SHA-256) registrada em um manifesto <b>assinado digitalmente</b> por quem publica o Valor-E. Ao abrir, o sistema confere a assinatura e todos os arquivos; se algo foi alterado, você é avisado e o evento fica na trilha de auditoria.</p>' +
      '<p>Para validar o pacote <b>antes de instalar</b>, compare o SHA-256 do arquivo baixado com o do arquivo <code>SHA256SUMS.txt</code> e confira a assinatura (<code>.asc</code>) com a chave pública distribuída junto aos pacotes. Em ambientes institucionais, recomenda-se ainda a assinatura com certificado oficial (Authenticode no Windows e Developer ID/notarização no macOS) — veja <code>assinatura-oficial/LEIA-ME.txt</code> nas ferramentas de qualidade.</p>' +
      '<p class="mb-0 text-muted">Limite do método: a verificação interna detecta adulteração acidental ou de arquivos isolados; quem substituir o aplicativo inteiro também pode substituir a verificação. Por isso a conferência do pacote baixado (hash e assinatura externa) é indispensável.</p></div></div></div>';
  }
  (function reg() { if (!w.Modulos) return setTimeout(reg, 15); Modulos.registrar('/autenticidade', { ativo: '', titulo: 'Autenticidade', html: tela }); })();
  function iniciar() { setTimeout(function () { A.verificar(); }, 400); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})(window);
