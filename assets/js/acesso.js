/* acesso.js — controle de acesso (perfis), auditoria encadeada, exportação protegida e integridade de pacotes.
   Estende SEC (sec.js). Nada aqui sai da máquina: tudo roda localmente. */
(function (w) {
  'use strict';
  var SEC = w.SEC; if (!SEC) return;
  var ORDEM = { leitor: 1, editor: 2, admin: 3 };
  var ROTULO = { leitor: 'Leitor', editor: 'Editor', admin: 'Administrador' };
  var MG_BKP = 'VMAP3BKP1';

  function est(k, v) { SEC[k] = v; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function u8(s) { return new TextEncoder().encode(s); }
  function rnd(n) { return crypto.getRandomValues(new Uint8Array(n)); }
  function u32(n) { return new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]); }
  function rd32(u, o) { return ((u[o] << 24) | (u[o + 1] << 16) | (u[o + 2] << 8) | u[o + 3]) >>> 0; }
  function cat() { var p = [].slice.call(arguments), n = 0, i; for (i = 0; i < p.length; i++) n += p[i].length; var o = new Uint8Array(n), k = 0; for (i = 0; i < p.length; i++) { o.set(p[i], k); k += p[i].length; } return o; }
  function b64de(t) { var b = atob(t), u = new Uint8Array(b.length), i; for (i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function b64(u) { var s = '', n = 0x8000; for (var i = 0; i < u.length; i += n) s += String.fromCharCode.apply(null, u.subarray(i, i + n)); return btoa(s); }

  /* ---------- SHA-256 síncrono (a trilha de auditoria e a integridade dos pacotes precisam de hash imediato) ---------- */
  var K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  SEC.sha256s = function (str) {
    var m = typeof str === 'string' ? u8(str) : str, l = m.length, n = (((l + 8) >> 6) + 1) << 6, b = new Uint8Array(n), i, j;
    b.set(m); b[l] = 0x80;
    var bits = l * 8; b[n - 4] = (bits >>> 24) & 255; b[n - 3] = (bits >>> 16) & 255; b[n - 2] = (bits >>> 8) & 255; b[n - 1] = bits & 255;
    b[n - 8] = Math.floor(l / 0x20000000) & 255; // bits altos (arquivos < 4 GiB)
    var H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]), W = new Uint32Array(64);
    function R(x, k) { return (x >>> k) | (x << (32 - k)); }
    for (i = 0; i < n; i += 64) {
      for (j = 0; j < 16; j++) W[j] = (b[i + 4 * j] << 24) | (b[i + 4 * j + 1] << 16) | (b[i + 4 * j + 2] << 8) | b[i + 4 * j + 3];
      for (j = 16; j < 64; j++) { var s0 = R(W[j - 15], 7) ^ R(W[j - 15], 18) ^ (W[j - 15] >>> 3), s1 = R(W[j - 2], 17) ^ R(W[j - 2], 19) ^ (W[j - 2] >>> 10); W[j] = (W[j - 16] + s0 + W[j - 7] + s1) | 0; }
      var a = H[0], bb = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (j = 0; j < 64; j++) {
        var S1 = R(e, 6) ^ R(e, 11) ^ R(e, 25), ch = (e & f) ^ (~e & g), t1 = (h + S1 + ch + K[j] + W[j]) | 0, S0 = R(a, 2) ^ R(a, 13) ^ R(a, 22), mj = (a & bb) ^ (a & c) ^ (bb & c), t2 = (S0 + mj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      H[0] += a; H[1] += bb; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
    }
    var out = ''; for (i = 0; i < 8; i++) out += ('00000000' + H[i].toString(16)).slice(-8); return out;
  };

  /* ---------- perfis ---------- */
  SEC.papel = function () { return SEC.usuario ? SEC.usuario.papel : null; };
  SEC.pode = function (min) { var p = SEC.papel(); return !!p && (ORDEM[p] || 0) >= (ORDEM[min] || 99); };
  SEC.exigir = function (min, msg) {
    if (SEC.pode(min)) return true;
    var m = msg || ('Operação restrita ao perfil ' + ROTULO[min] + (min === 'editor' ? ' ou superior' : '') + '.');
    SEC.audit('acesso_negado', (SEC.papel() || 'sem sessão') + ' → ' + min);
    throw new Error(m);
  };
  function tenta(min) { try { SEC.exigir(min); return true; } catch (e) { alert(MsgErro.texto(e)); return false; } }
  SEC.tentar = tenta;

  /* ---------- esquema: usuários e auditoria ---------- */
  function rawRun(sql, p) { var d = DB.db; return (d._runOrig || d.run).call(d, sql, p); }
  function rawAll(sql, p) {
    var st = DB.db.prepare(sql), out = []; try { if (p) st.bind(p); while (st.step()) out.push(st.getAsObject()); } finally { st.free(); } return out;
  }
  function preparar() {
    rawRun("CREATE TABLE IF NOT EXISTS sec_usuarios (id INTEGER PRIMARY KEY AUTOINCREMENT, login TEXT NOT NULL UNIQUE, nome TEXT, papel TEXT NOT NULL DEFAULT 'leitor', ver TEXT NOT NULL, ativo INTEGER NOT NULL DEFAULT 1, criado_em TEXT, ult_acesso TEXT, falhas INTEGER NOT NULL DEFAULT 0, bloq_ate INTEGER NOT NULL DEFAULT 0)");
    rawRun('CREATE TABLE IF NOT EXISTS sec_acesso (chave TEXT PRIMARY KEY, valor TEXT)');
    rawRun('CREATE TABLE IF NOT EXISTS sec_retomada (tok TEXT PRIMARY KEY, uid INTEGER, ate INTEGER)');
    rawRun("CREATE TABLE IF NOT EXISTS sec_auditoria (id INTEGER PRIMARY KEY AUTOINCREMENT, em TEXT, usuario TEXT, acao TEXT, detalhe TEXT, ant TEXT, hash TEXT)");
    var cols = rawAll('PRAGMA table_info(sec_auditoria)').map(function (c) { return c.name; });
    ['usuario', 'ant', 'hash'].forEach(function (c) { if (cols.indexOf(c) < 0) rawRun('ALTER TABLE sec_auditoria ADD COLUMN ' + w.DB.ident(c) + ' TEXT'); });
    protegerDb();
  }
  SEC.prepararAcesso = preparar;

  /* O banco em memória recusa gravações do perfil Leitor (defesa em profundidade, além da interface). */
  function protegerDb() {
    var d = DB.db; if (!d || d._runOrig) return;
    d._runOrig = d.run;
    d.run = function (sql, p) {
      if (SEC.papel() === 'leitor' && !/^\s*(SELECT|PRAGMA|BEGIN|COMMIT|ROLLBACK|SAVEPOINT|RELEASE|END)\b/i.test(String(sql))) {
        SEC.audit('acesso_negado', 'leitor tentou gravar');
        throw new Error('Seu perfil (Leitor) não permite alterar dados.');
      }
      return d._runOrig.call(d, sql, p);
    };
  }
  if (w.DB) {
    DB.substituir = function (bytes) {
      SEC.exigir('admin', 'Restaurar o banco inteiro é restrito ao Administrador.');
      var snap = { u: rawAll('SELECT * FROM sec_usuarios'), a: rawAll('SELECT * FROM sec_auditoria') };
      DB.substituirBruto(bytes);
      preparar();
      // usuários e trilha pertencem a ESTA instalação: nunca são trocados por um arquivo restaurado
      rawRun('DELETE FROM sec_usuarios'); rawRun('DELETE FROM sec_auditoria');
      snap.u.forEach(function (r) { var k = Object.keys(r); rawRun('INSERT INTO sec_usuarios (' + k.map(w.DB.ident).join(',') + ') VALUES (' + k.map(function () { return '?'; }).join(',') + ')', k.map(function (c) { return r[c]; })); });
      snap.a.forEach(function (r) { var k = Object.keys(r); rawRun('INSERT INTO sec_auditoria (' + k.map(w.DB.ident).join(',') + ') VALUES (' + k.map(function () { return '?'; }).join(',') + ')', k.map(function (c) { return r[c]; })); });
      SEC.audit('restaurar_banco', 'banco substituído por arquivo/ponto de restauração');
    };
  }

  /* ---------- auditoria obrigatória, encadeada por hash (inviolável a edições) ---------- */
  var ANCORA = 'valore_audit_ancora';
  SEC.audit = function (acao, detalhe) {
    try {
      if (!w.DB || !DB.db) return;
      if (!DB.db._runOrig) preparar();
      var ult = rawAll('SELECT id, hash FROM sec_auditoria WHERE hash IS NOT NULL ORDER BY id DESC LIMIT 1')[0];
      var ant = ult ? ult.hash : 'GENESIS', em = new Date().toISOString(), us = (SEC.usuario && SEC.usuario.login) || '-';
      acao = String(acao || '').slice(0, 80); detalhe = String(detalhe || '').slice(0, 500);
      var h = SEC.sha256s([ant, em, us, acao, detalhe].join('\u001f'));
      rawRun('INSERT INTO sec_auditoria (em, usuario, acao, detalhe, ant, hash) VALUES (?,?,?,?,?,?)', [em, us, acao, detalhe, ant, h]);
      var id = rawAll('SELECT last_insert_rowid() AS i')[0].i;
      try { localStorage.setItem(ANCORA, JSON.stringify({ id: id, hash: h })); } catch (e) {}
      SEC._sujoAud = true; if (DB.sujo) DB.sujo(); SEC._sujoAud = false;
    } catch (e) {}
  };
  SEC.verificarAuditoria = function () {
    var rs = rawAll('SELECT * FROM sec_auditoria WHERE hash IS NOT NULL ORDER BY id'), ant = 'GENESIS', i;
    for (i = 0; i < rs.length; i++) {
      var r = rs[i];
      if (r.ant !== ant) return { ok: false, total: rs.length, erro: 'Encadeamento rompido no registro ' + r.id + ' (registro removido ou inserido).' };
      if (SEC.sha256s([r.ant, r.em, r.usuario, r.acao, r.detalhe].join('\u001f')) !== r.hash) return { ok: false, total: rs.length, erro: 'Registro ' + r.id + ' foi alterado.' };
      ant = r.hash;
    }
    var an = null; try { an = JSON.parse(localStorage.getItem(ANCORA) || 'null'); } catch (e) {}
    if (an && rs.length && (rs[rs.length - 1].id < an.id || (rs[rs.length - 1].id === an.id && rs[rs.length - 1].hash !== an.hash)))
      return { ok: false, total: rs.length, erro: 'Registros finais da trilha foram apagados ou substituídos.' };
    return { ok: true, total: rs.length };
  };

  /* ---------- interface básica ---------- */
  var CSS_CARD = 'max-width:420px;width:92%;max-height:94vh;overflow:auto;background:#0f2744;border-radius:12px;padding:24px;color:#fff;font-family:system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.4)';
  var CSS_IN = 'width:100%;padding:9px 11px;border-radius:8px;border:1px solid #345;margin-bottom:8px;background:#0a1a2e;color:#fff';
  var CSS_BT = 'padding:10px;border:0;border-radius:8px;background:#0a6fc2;color:#fff;font-weight:600;cursor:pointer';
  var CSS_BT2 = 'padding:10px;border-radius:8px;border:1px solid #456;background:transparent;color:#fff;cursor:pointer';
  function overlay(z) {
    var d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:' + (z || 99990) + ';background:rgba(8,20,40,.94);display:flex;align-items:center;justify-content:center';
    document.body.appendChild(d); return d;
  }
  /* form: campos [{id,label,type,val,ajuda}] → onOk(vals) devolve Promise (rejeição mostra erro) */
  function form(titulo, texto, campos, okTxt, onOk, opt) {
    opt = opt || {};
    return new Promise(function (resolve) {
      var d = overlay(opt.z), html = '<div style="' + CSS_CARD + '"><h2 style="margin:0 0 8px;font-size:1.15rem">' + esc(titulo) + '</h2>' + (texto ? '<p style="opacity:.85;font-size:.9rem;margin:0 0 12px">' + texto + '</p>' : '');
      campos.forEach(function (c) {
        if (c.type === 'checks') html += '<div style="margin:4px 0 10px;font-size:.88rem"><div style="font-size:.8rem;opacity:.8;margin-bottom:4px">' + esc(c.label) + '</div>' + c.opts.map(function (o) { return '<label style="display:block;margin:3px 0"><input type="checkbox" class="fx-ck-' + c.id + '" value="' + esc(o[0]) + '"' + (o[2] ? ' checked' : '') + (o[3] ? ' disabled' : '') + '> ' + esc(o[1]) + '</label>'; }).join('') + '</div>';
        else if (c.type === 'select') html += '<label style="font-size:.8rem;opacity:.8">' + esc(c.label) + '</label><select id="fx-' + c.id + '" style="' + CSS_IN + '">' + c.opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === c.val ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
        else html += '<label style="font-size:.8rem;opacity:.8">' + esc(c.label) + '</label><input id="fx-' + c.id + '" type="' + (c.type || 'text') + '" autocomplete="' + (c.type === 'password' ? 'new-password' : 'off') + '" value="' + esc(c.val || '') + '" style="' + CSS_IN + '">';
      });
      html += '<div id="fx-err" style="color:#f88;font-size:.85rem;min-height:1.2em;margin-bottom:8px"></div><div style="display:flex;gap:8px">' + (opt.semCancelar ? '' : '<button id="fx-no" style="flex:1;' + CSS_BT2 + '">Cancelar</button>') + '<button id="fx-ok" style="flex:1;' + CSS_BT + '">' + esc(okTxt || 'Continuar') + '</button></div>' + (opt.extra || '') + '</div>';
      /* html-seguro: tela de acesso: HTML montado só com literais e constantes pelos chamadores (sem dado do usuário) */
      d.innerHTML = opt.tela ? telaMarca(html) : html;
      if (opt.tela) d.style.background = '#eef3f8';
      function val() { var v = {}; campos.forEach(function (c) { v[c.id] = c.type === 'checks' ? [].slice.call(d.querySelectorAll('.fx-ck-' + c.id + ':checked')).map(function (x) { return x.value; }) : d.querySelector('#fx-' + c.id).value; }); return v; }
      function go() {
        var b = d.querySelector('#fx-ok'); b.disabled = true;
        Promise.resolve().then(function () { return onOk(val(), d); }).then(function (r) { d.remove(); resolve(r === undefined ? true : r); }, function (e) { b.disabled = false; d.querySelector('#fx-err').textContent = MsgErro.texto(e, 'Erro.'); });
      }
      d.querySelector('#fx-ok').onclick = go;
      var no = d.querySelector('#fx-no'); if (no) no.onclick = function () { d.remove(); resolve(false); };
      d.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
      var f = d.querySelector('input,select'); if (f) setTimeout(function () { f.focus(); }, 40);
    });
  }

  /* ---------- tela de entrada com a identidade do Valor-E ---------- */
  var CSS_TELA = '#sec-tela{position:absolute;inset:0;display:flex;font-family:Inter,"Segoe UI",system-ui,sans-serif;color:#13243a}' +
    '#sec-tela .lt-brand{position:relative;flex:1.05;min-width:0;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;padding:48px 56px;color:#fff;background:linear-gradient(145deg,#06183e 0%,#0b3a73 55%,#0a6fc2 130%)}' +
    '#sec-tela .lt-brand .orb{position:absolute;border-radius:50%;filter:blur(70px);opacity:.55;animation:ltfl 11s ease-in-out infinite alternate}' +
    '@keyframes ltfl{from{transform:translate(-30px,20px) scale(1)}to{transform:translate(50px,-30px) scale(1.2)}}' +
    '#sec-tela .lt-brand .grade{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px);background-size:56px 56px;-webkit-mask-image:radial-gradient(circle at 30% 40%,#000 15%,transparent 75%);mask-image:radial-gradient(circle at 30% 40%,#000 15%,transparent 75%)}' +
    '#sec-tela .lt-brand>*{position:relative;z-index:2}#sec-tela .lt-brand .orb,#sec-tela .lt-brand .grade{position:absolute;z-index:1}' +
    '#sec-tela .lt-logo{display:flex;align-items:center;gap:18px}#sec-tela .lt-logo img{width:84px;height:84px;border-radius:20px;box-shadow:0 12px 34px rgba(0,0,0,.4)}' +
    '#sec-tela .lt-nome{font-size:54px;font-weight:800;letter-spacing:-1.5px;line-height:1}#sec-tela .lt-nome b{color:#12d3a8}' +
    '#sec-tela .lt-slogan{font-size:15px;letter-spacing:.14em;text-transform:uppercase;color:#a9d6ff;margin-top:6px;font-weight:600}' +
    '#sec-tela .lt-msg{max-width:520px}#sec-tela .lt-msg h1{font-size:34px;line-height:1.2;font-weight:700;margin:0 0 18px}#sec-tela .lt-msg h1 span{color:#22d3ee}' +
    '#sec-tela .lt-it{display:flex;gap:12px;align-items:flex-start;margin:11px 0;font-size:15.5px;color:#d6e8fa;line-height:1.45}' +
    '#sec-tela .lt-it i{flex:0 0 26px;height:26px;border-radius:50%;background:rgba(18,211,168,.18);border:1px solid rgba(18,211,168,.6);display:flex;align-items:center;justify-content:center;color:#12d3a8;font-style:normal;font-size:14px;font-weight:700}' +
    '#sec-tela .lt-rod{font-size:12.5px;color:#8fb6dc;letter-spacing:.3px}' +
    '#sec-tela .lt-form{flex:.95;min-width:420px;display:flex;align-items:center;justify-content:center;padding:32px;overflow:auto;background:radial-gradient(900px 500px at 100% 0%,#dcebfa 0%,transparent 60%),#f4f8fc}' +
    '#sec-tela .lt-form>div{max-width:410px!important;width:100%!important;background:#fff!important;color:#13243a!important;border-radius:18px!important;padding:34px 32px!important;box-shadow:0 20px 60px rgba(6,24,62,.16),0 0 0 1px #e1ebf5!important;max-height:none!important}' +
    '#sec-tela .lt-form h2{font-size:1.6rem!important;font-weight:800!important;color:#06183e;letter-spacing:-.4px;margin:0 0 6px!important}' +
    '#sec-tela .lt-form p{color:#51667d!important;opacity:1!important;font-size:.92rem!important;line-height:1.5}' +
    '#sec-tela .lt-form label{color:#3b5068!important;opacity:1!important;font-size:.8rem!important;font-weight:600;display:block;margin-bottom:4px}' +
    '#sec-tela .lt-form input,#sec-tela .lt-form select{background:#f4f8fc!important;color:#13243a!important;border:1.5px solid #cfdbe8!important;border-radius:10px!important;padding:11px 13px!important;margin-bottom:14px!important;font-size:.95rem;outline:none;transition:border-color .15s,box-shadow .15s}' +
    '#sec-tela .lt-form input:focus,#sec-tela .lt-form select:focus{border-color:#0a6fc2!important;box-shadow:0 0 0 4px rgba(10,111,194,.15);background:#fff!important}' +
    '#sec-tela .lt-form #fx-ok{background:linear-gradient(135deg,#22d3ee,#2563eb)!important;color:#fff!important;border:0!important;border-radius:10px!important;padding:13px!important;font-size:1rem;font-weight:700!important;box-shadow:0 8px 20px rgba(37,99,235,.35);transition:transform .12s,filter .15s}' +
    '#sec-tela .lt-form #fx-ok:hover{filter:brightness(.95)}#sec-tela .lt-form #fx-ok:active{transform:translateY(1px)}' +
    '#sec-tela .lt-form #fx-no{background:#fff!important;color:#0a6fc2!important;border:1.5px solid #0a6fc2!important;border-radius:10px!important}' +
    '#sec-tela .lt-form #fx-err{color:#b3261e!important}#sec-tela .lt-form a{color:#0a6fc2!important;font-weight:600}' +
    '@media(max-width:900px){#sec-tela{flex-direction:column;overflow:auto}#sec-tela .lt-brand{flex:none;padding:26px}#sec-tela .lt-msg,#sec-tela .lt-rod{display:none}#sec-tela .lt-form{min-width:0;flex:1}}';
  function telaMarca(cardHtml) {
    if (!document.getElementById('sec-tela-css')) { var st = document.createElement('style'); st.id = 'sec-tela-css'; st.textContent = CSS_TELA; document.head.appendChild(st); }
    var ck = function (t) { return '<div class="lt-it"><i>✓</i><span>' + t + '</span></div>'; };
    return '<div id="sec-tela"><aside class="lt-brand"><div class="orb" style="width:520px;height:520px;left:-120px;top:-140px;background:#0a6fc2"></div><div class="orb" style="width:460px;height:460px;right:-100px;bottom:-160px;background:#12d3a8;animation-delay:-5s"></div><div class="grade"></div>' +
      '<div class="lt-logo"><img src="assets/icon-256.png" alt="Valor-E"><div><div class="lt-nome">Valor<b>-E</b></div><div class="lt-slogan">Gestão e Realização Estratégica</div></div></div>' +
      '<div class="lt-msg"><h1>Da estratégia à <span>operação</span>, em um só lugar.</h1>' +
      ck('Cadeia de valor, processos, riscos, indicadores e valor estratégico integrados') +
      ck('Funciona offline: seus dados ficam no seu computador') +
      ck('Dados cifrados e trilha de auditoria de tudo o que é feito') + '</div>' +
      '<div class="lt-rod">Valor-E Release 11/2026 · Desenvolvido por Angelo Christófaro - Contato e suporte: angelo.christofaro@gmail.com</div></aside><section class="lt-form">' + cardHtml + '</section></div>';
  }
  SEC._form = form;

  function senhaForte(s, login) {
    if (!s || s.length < SEC.MIN_SENHA) return 'A senha precisa ter ao menos ' + SEC.MIN_SENHA + ' caracteres.';
    if (/^\d+$/.test(s) || /^(.)\1+$/.test(s)) return 'Senha fraca: misture letras, números ou símbolos.';
    if (login && s.toLowerCase().indexOf(String(login).toLowerCase()) >= 0) return 'A senha não pode conter o nome de usuário.';
    return '';
  }
  function checaLogin(l) { return /^[a-z0-9._-]{3,32}$/i.test(l) ? '' : 'Usuário: 3 a 32 caracteres (letras, números, ponto, hífen ou sublinhado).'; }
  /* ---------- Kit de recuperação do Administrador (chave + QR Code vetorial + PDF + .vkey) ---------- */
  function cfgGet(k) { var r = rawAll('SELECT valor FROM sec_acesso WHERE chave = ?', [k])[0]; return r ? r.valor : null; }
  function cfgSet(k, v) { rawRun('INSERT OR REPLACE INTO sec_acesso (chave, valor) VALUES (?,?)', [k, v]); }
  function normK(c) { c = String(c || ''); try { var j = JSON.parse(c); if (j && j.chave) c = j.chave; else if (j && j.key) c = j.key; } catch (e) {} return c.replace(/^VALORE-REC:1:/i, '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  /** Gera uma nova chave, guarda só o verificador (PBKDF2) e mostra o Kit; resolve quando o usuário confirma que anotou. */
  SEC.gerarKitAdmin = function () {
    var chave = SEC.gerarChaveRec();
    return SEC.criarVerificador(normK(chave)).then(function (ver) {
      cfgSet('rec_ver', JSON.stringify(ver)); cfgSet('rec_em', new Date().toISOString()); cfgSet('kit_pendente', '0'); cfgSet('kit_conf_em', new Date().toISOString());
      SEC.audit('kit_recuperacao_gerado', 'novo kit do administrador'); DB.sujo();
      return new Promise(function (res) {
        SEC.mostrarChaveRec(chave, { titulo: 'Kit de recuperação do Administrador', texto: 'Se você esquecer a senha do administrador, <b>esta chave é a única forma de redefini-la</b>. Baixe o kit (PDF com QR Code vetorial ou arquivo .vkey) e guarde-o <b>fora do computador</b>. Quem tiver a chave pode redefinir a senha do administrador.', aoConfirmar: function () { SEC.uiCustodia({ aoFim: res }); } });
      });
    });
  };

  /* ---------- continuidade institucional: o Kit pertence à organização, não à pessoa ---------- */
  function custodia() { return { g: cfgGet('kit_guardiao') || '', l: cfgGet('kit_local') || '', em: cfgGet('rec_em'), conf: cfgGet('kit_conf_em') || cfgGet('rec_em'), dias: +(cfgGet('kit_revisao_dias') || 180) }; }
  SEC.statusContinuidade = function () {
    var c = custodia(), pend = [], idade = c.conf ? Math.floor((Date.now() - Date.parse(c.conf)) / 864e5) : null;
    if (!c.em) pend.push('Kit de recuperação ainda não emitido.');
    if (!c.g || !c.l) pend.push('Custódia do kit não registrada (guardião e local de guarda).');
    if (idade != null && idade > c.dias) pend.push('Revisão da custódia vencida há ' + (idade - c.dias) + ' dia(s).');
    return { c: c, idade: idade, pend: pend, venc: c.conf ? new Date(Date.parse(c.conf) + c.dias * 864e5) : null };
  };
  SEC.uiCustodia = function (opt) {
    opt = opt || {}; var c = custodia();
    return form('Custódia do Kit de Recuperação',
      'O Kit é da <b>organização</b>, não de quem o gerou. Registre quem o guarda e onde, para que a informação sobreviva à troca de pessoas. O sistema lembrará a revisão periódica.',
      [{ id: 'g', label: 'Guardião (função e nome)', val: c.g }, { id: 'l', label: 'Local de guarda (ex.: cofre da Seção X, armário Y)', val: c.l },
       { id: 'd', label: 'Revisar a custódia a cada', type: 'select', val: String(c.dias), opts: [['90', '90 dias'], ['180', '180 dias (recomendado)'], ['365', '365 dias']] }],
      'Registrar custódia', function (v) {
        if (!v.g.trim() || !v.l.trim()) throw new Error('Informe o guardião e o local de guarda.');
        cfgSet('kit_guardiao', v.g.trim().slice(0, 120)); cfgSet('kit_local', v.l.trim().slice(0, 160)); cfgSet('kit_revisao_dias', v.d); cfgSet('kit_conf_em', new Date().toISOString());
        SEC.audit('custodia_kit', 'guardião: ' + v.g.trim().slice(0, 60)); DB.sujo();
      }, { z: 99996 }).then(function (r) { if (opt.aoFim) opt.aoFim(); else redesenhar(); return r; });
  };
  SEC.avisoContinuidade = function () {
    if (!SEC.usuario || SEC.usuario.papel !== 'admin' || SEC._avisouCont) return;
    var st = SEC.statusContinuidade(); if (!st.pend.length) return;
    est('_avisouCont', true);
    var d = overlay(99991); d.style.background = 'rgba(8,20,40,.7)';
    d.innerHTML = '<div style="' + CSS_CARD + '"><h2 style="margin:0 0 8px;font-size:1.15rem">Continuidade do acesso</h2><p style="opacity:.9;font-size:.92rem;margin:0 0 10px">Para que o histórico do sistema nunca fique sem acesso quando houver troca de pessoas:</p><ul style="font-size:.9rem;padding-left:18px;margin:0 0 14px">' + st.pend.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul><div style="display:flex;gap:8px"><button id="ct-dep" style="flex:1;' + CSS_BT2 + '">Depois</button><button id="ct-ok" style="flex:1;' + CSS_BT + '">Revisar agora</button></div></div>';
    d.querySelector('#ct-dep').onclick = function () { d.remove(); };
    d.querySelector('#ct-ok').onclick = function () { d.remove(); location.hash = '#/acesso'; if (!custodia().em) SEC.uiNovoKit(); else SEC.uiCustodia(); };
  };
  /* Passagem de administração: o titular entrega o acesso a um sucessor; o kit anterior é invalidado e o sucessor emite um novo no primeiro acesso. */
  SEC.uiPassagem = function () {
    if (!tenta('admin')) return;
    form('Passagem de administração',
      'Transfere o acesso de administrador para o seu sucessor. <b>Você perderá o acesso a esta conta</b>. O Kit atual deixa de valer e o sucessor emitirá um novo no primeiro acesso, já registrando a nova custódia.',
      [{ id: 'nome', label: 'Nome do sucessor' }, { id: 'login', label: 'Usuário (login) do sucessor' }, { id: 'senha', label: 'Senha provisória', type: 'password' }, { id: 'conf', label: 'Repita a senha provisória', type: 'password' }, { id: 'atual', label: 'Sua senha (confirmação)', type: 'password' }],
      'Transferir', function (v) {
        var me = SEC.usuario, row = rawAll('SELECT * FROM sec_usuarios WHERE id = ?', [me.id])[0];
        var e = checaLogin(v.login) || senhaForte(v.senha, v.login) || (v.senha !== v.conf ? 'As senhas não conferem.' : ''); if (e) throw new Error(e);
        if (!v.nome.trim()) throw new Error('Informe o nome do sucessor.');
        if (rawAll('SELECT 1 FROM sec_usuarios WHERE login = ? COLLATE NOCASE AND id <> ?', [v.login.trim(), me.id]).length) throw new Error('Já existe um usuário com esse login.');
        return SEC.conferirVerificador(v.atual, JSON.parse(row.ver)).then(function (ok) {
          if (!ok) throw new Error('Sua senha está incorreta.');
          return Promise.all([SEC.criarVerificador(v.senha), SEC.criarVerificador(SEC.gerarChaveRec().replace(/[^A-Z0-9]/gi, ''))]);
        }).then(function (vs) {
          rawRun('UPDATE sec_usuarios SET login = ?, nome = ?, ver = ?, falhas = 0, bloq_ate = 0, ativo = 1 WHERE id = ?', [v.login.trim(), v.nome.trim(), JSON.stringify(vs[0]), me.id]);
          cfgSet('rec_ver', JSON.stringify(vs[1])); cfgSet('kit_pendente', '1'); cfgSet('troca_senha', v.login.trim().toLowerCase());
          cfgSet('kit_guardiao', ''); cfgSet('kit_local', '');
          SEC.audit('passagem_administracao', 'de ' + me.login + ' para ' + v.login.trim()); DB.sujo();
        });
      }).then(function (ok) { if (ok) { alert('Administração transferida. O sistema será encerrado; o sucessor deve entrar com a senha provisória.'); SEC.sair(); } });
  };
  function trocaPendente(u) {
    if (cfgGet('troca_senha') !== String(u.login).toLowerCase()) return Promise.resolve();
    return new Promise(function (res) {
      form('Defina a sua senha', 'Este é o seu primeiro acesso com a senha provisória. Escolha uma senha pessoal.',
        [{ id: 'senha', label: 'Nova senha', type: 'password' }, { id: 'conf', label: 'Repita a nova senha', type: 'password' }], 'Salvar senha', function (v) {
          var e = senhaForte(v.senha, u.login) || (v.senha !== v.conf ? 'As senhas não conferem.' : ''); if (e) throw new Error(e);
          return SEC.criarVerificador(v.senha).then(function (ver) { rawRun('UPDATE sec_usuarios SET ver = ? WHERE id = ?', [JSON.stringify(ver), u.id]); cfgSet('troca_senha', ''); SEC.audit('senha_definida', u.login); DB.sujo(); });
        }, { semCancelar: true, z: 99996 }).then(res);
    });
  }
  SEC.uiNovoKit = function () {
    if (!tenta('admin')) return;
    form('Gerar novo Kit de recuperação', 'O kit anterior deixa de funcionar. Confirme sua senha de administrador.', [{ id: 'senha', label: 'Sua senha', type: 'password' }], 'Gerar kit', function (v) {
      var row = rawAll('SELECT * FROM sec_usuarios WHERE id = ?', [SEC.usuario.id])[0];
      return SEC.conferirVerificador(v.senha, JSON.parse(row.ver)).then(function (ok) { if (!ok) throw new Error('Senha incorreta.'); });
    }).then(function (ok) { if (ok) SEC.gerarKitAdmin(); });
  };
  function usuarios() { return rawAll('SELECT id, login, nome, papel, ativo, criado_em, ult_acesso, falhas, bloq_ate FROM sec_usuarios ORDER BY login'); }
  function admsAtivos() { return rawAll("SELECT COUNT(*) AS n FROM sec_usuarios WHERE papel='admin' AND ativo=1")[0].n; }

  /* ---------- tela de entrada (primeiro acesso / login / recuperação) ---------- */
  var FAKE = null;

  /* Usuário da sessão do sistema operacional (auditoria): operação 'usuario' do aplicativo nativo; na falta dela,
     deduz do caminho da pasta de dados ('info'); sem nenhuma das duas, rótulo genérico. */
  function usuarioSO() {
    var hb = w.__maprisHost, limpa = function (v) { v = String(v == null ? '' : v).replace(/[\u0000-\u001f<>"'&]/g, '').trim().slice(0, 80); return v; };
    if (!hb || typeof hb.invocar !== 'function') return Promise.resolve('Usuário do computador');
    var t = function (op) { return Promise.race([Promise.resolve().then(function () { return hb.invocar(op, ''); }), new Promise(function (r) { setTimeout(function () { r(''); }, 1500); })]).then(limpa, function () { return ''; }); };
    return t('usuario').then(function (n) {
      if (n && !/^(erro|desconhecid)/i.test(n)) return n;
      return t('info').then(function (c) { var m = /(?:^|[\\\/])(?:Users|home)[\\\/]([^\\\/]+)/i.exec(c); return m ? limpa(m[1]) : 'Usuário do computador'; });
    });
  }
  SEC.gateLogin = function () {
    return new Promise(function (resolve) {
      preparar();
      var n = rawAll('SELECT COUNT(*) AS n FROM sec_usuarios')[0].n;
      if (n && retomarSessao()) { DB.sujo(); resolve(true); return; }
      if (!n) primeiroAcesso(resolve); else entrar(resolve);
    });
  };
  function iniciarSessao(u, retomada) {
    SEC.usuario = { id: u.id, login: u.login, nome: u.nome || u.login, papel: u.papel };
    document.body.className = (document.body.className + ' papel-' + u.papel).trim();
    if (retomada) SEC.audit('sessao_retomada', 'após recarga interna (troca, importação ou exclusão de organização)');
    else { rawRun('UPDATE sec_usuarios SET ult_acesso = ?, falhas = 0, bloq_ate = 0 WHERE id = ?', [new Date().toISOString(), u.id]); SEC.audit('entrada', u.nome || u.login); }
    chip();
  }
  /* Retomada de sessão de uso único: ao recarregar a tela por uma operação interna (organização), o sistema deixa um
     código aleatório na sessão da janela (sessionStorage) e só o seu resumo SHA-256, com validade de 30 s, no banco cifrado.
     Na abertura seguinte o código é conferido, consumido e apagado. Sem código válido, o login é exigido normalmente. */
  function retomarSessao() {
    try {
      var tok = null; try { tok = sessionStorage.getItem('valore.retomar'); sessionStorage.removeItem('valore.retomar'); } catch (e0) { tok = null; }
      /* reserva: algumas janelas nativas (webview) não preservam o sessionStorage no recarregamento; window.name sobrevive e é só desta janela */
      var mn = /^valore\.retomar:([0-9a-f]{48})$/.exec(String(w.name || '')); if (mn) { if (!tok) tok = mn[1]; w.name = ''; }
      if (!tok) return false;
      var r = rawAll('SELECT * FROM sec_retomada WHERE tok = ?', [SEC.sha256s(tok)])[0]; rawRun('DELETE FROM sec_retomada');
      if (!r || Number(r.ate) < Date.now()) return false;
      var u = rawAll('SELECT * FROM sec_usuarios WHERE id = ? AND ativo = 1', [r.uid])[0]; if (!u) return false;
      iniciarSessao(u, true); return true;
    } catch (e) { return false; }
  }
  SEC.recarregar = function () {
    function ir() { location.reload(); }
    if (SEC.usuario) {
      try {
        var a = new Uint8Array(24), tok = ''; crypto.getRandomValues(a); for (var i = 0; i < a.length; i++) tok += ('0' + a[i].toString(16)).slice(-2);
        rawRun('DELETE FROM sec_retomada'); rawRun('INSERT INTO sec_retomada (tok, uid, ate) VALUES (?, ?, ?)', [SEC.sha256s(tok), SEC.usuario.id, Date.now() + 120000]);
        DB.sujo(); try { sessionStorage.setItem('valore.retomar', tok); } catch (e1) { /* usa window.name */ } w.name = 'valore.retomar:' + tok;
      } catch (e) { /* sem retomada: o login será pedido */ }
    }
    (DB.flush ? DB.flush() : Promise.resolve()).then(ir, ir);
  };
  function primeiroAcesso(resolve) {
    form('Primeiro acesso',
      'Crie o <b>Administrador</b>, usuário com controle total do sistema (usuários, restauração e exportação sem proteção).',
      [{ id: 'nome', label: 'Nome completo' }, { id: 'login', label: 'Usuário (login)' }, { id: 'senha', label: 'Senha (mín. ' + SEC.MIN_SENHA + ' caracteres)', type: 'password' }, { id: 'conf', label: 'Repita a senha', type: 'password' }],
      'Criar administrador',
      function (v) {
        var e = checaLogin(v.login) || senhaForte(v.senha, v.login) || (v.senha !== v.conf ? 'As senhas não conferem.' : '');
        if (e) throw new Error(e);
        return SEC.criarVerificador(v.senha).then(function (ver) {
          rawRun('INSERT INTO sec_usuarios (login, nome, papel, ver, ativo, criado_em) VALUES (?,?,?,?,1,?)', [v.login.trim(), v.nome.trim() || v.login.trim(), 'admin', JSON.stringify(ver), new Date().toISOString()]);
          var u = rawAll('SELECT * FROM sec_usuarios WHERE login = ?', [v.login.trim()])[0];
          SEC.audit('admin_criado', v.login.trim());
          iniciarSessao(u); DB.sujo();
          return SEC.gerarKitAdmin().then(resolve);
        });
      }, { semCancelar: true, z: 99995, tela: true });
  }
  function entrar(resolve) {
    form('Bem-vindo', 'Informe seu usuário e senha para acessar o Valor-E.',
      [{ id: 'login', label: 'Usuário' }, { id: 'senha', label: 'Senha', type: 'password' }], 'Entrar',
      function (v) {
        var agora = Date.now(), u = rawAll('SELECT * FROM sec_usuarios WHERE login = ? COLLATE NOCASE', [String(v.login).trim()])[0];
        function falha() {
          if (u) {
            var f = (u.falhas || 0) + 1, bl = f >= 5 ? Date.now() + Math.min(900, 30 * Math.pow(2, f - 5)) * 1000 : 0;
            rawRun('UPDATE sec_usuarios SET falhas = ?, bloq_ate = ? WHERE id = ?', [f, bl, u.id]);
          }
          SEC.audit('login_falha', String(v.login).slice(0, 40));
          DB.sujo();
          throw new Error('Usuário ou senha incorretos.');
        }
        if (u && u.bloq_ate > agora) throw new Error('Conta temporariamente bloqueada. Tente em ' + Math.ceil((u.bloq_ate - agora) / 1000) + ' s.');
        var ver = u && u.ativo ? JSON.parse(u.ver) : (FAKE || (FAKE = { v: 2, iter: SEC.ITERATIONS, salt: b64(rnd(16)), hash: b64(rnd(32)) }));
        return SEC.conferirVerificador(String(v.senha), ver).then(function (ok) {
          if (!ok || !u || !u.ativo) return falha();
          iniciarSessao(u); DB.sujo();
          return (u.papel === 'admin' && (!cfgGet('rec_ver') || cfgGet('kit_pendente') === '1') ? SEC.gerarKitAdmin() : Promise.resolve()).then(function () { return trocaPendente(u); }).then(function () { resolve(); setTimeout(SEC.avisoContinuidade, 1500); });
        });
      }, {
        semCancelar: true, z: 99995, tela: true,
        extra: '<div style="margin-top:12px;text-align:center"><a href="#" id="fx-esq" style="color:#8cc4ff;font-size:.85rem">Esqueci a senha</a></div>'
      });
    setTimeout(function () {
      var a = document.getElementById('fx-esq'); if (!a) return;
      a.onclick = function (ev) { ev.preventDefault(); recuperarSenha(); };
    }, 80);
  }
  /* Conferência da chave de recuperação do Kit contra o envelope de dados desta instalação */
  SEC.conferirChaveRec = function (chave) {
    var rv = null; try { rv = cfgGet('rec_ver'); } catch (e) {}
    if (rv) {
      if (Date.now() < SEC._bloqAte) return Promise.reject(new Error('Aguarde ' + Math.ceil((SEC._bloqAte - Date.now()) / 1000) + ' s.'));
      var n = normK(chave); if (n.length !== 25) return Promise.reject(new Error('A chave de recuperação tem 25 letras e números.'));
      return SEC.conferirVerificador(n, JSON.parse(rv)).then(function (ok) {
        if (ok) { est('_falhas', 0); return true; }
        est('_falhas', SEC._falhas + 1); if (SEC._falhas >= 3) est('_bloqAte', Date.now() + Math.min(300, Math.pow(2, SEC._falhas - 2)) * 1000);
        SEC.audit('recuperacao_falha', 'chave incorreta'); throw new Error('Chave de recuperação incorreta.');
      });
    }
    var p = SEC._ks || SEC._pub;
    if (!p || !p.saltR) return Promise.reject(new Error('Chave de recuperação indisponível nesta instalação.'));
    var c = String(chave || '');
    try { var j = JSON.parse(c); if (j && j.key) c = j.key; } catch (e) {}
    c = c.replace(/^VALORE-REC:1:/i, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (c.length !== 25) return Promise.reject(new Error('A chave de recuperação tem 25 letras e números.'));
    if (Date.now() < SEC._bloqAte) return Promise.reject(new Error('Aguarde ' + Math.ceil((SEC._bloqAte - Date.now()) / 1000) + ' s.'));
    return SEC.deriveKey(c, p.saltR, 100000).then(function (kek) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: p.ivR, additionalData: u8(SEC.MAGIC3) }, kek, p.wrapR);
    }).then(function () { est('_falhas', 0); return true; }, function () {
      est('_falhas', SEC._falhas + 1); if (SEC._falhas >= 3) est('_bloqAte', Date.now() + Math.min(300, Math.pow(2, SEC._falhas - 2)) * 1000);
      throw new Error('Chave de recuperação incorreta.');
    });
  };
  function recuperarSenha() {
    var adms = rawAll("SELECT login FROM sec_usuarios WHERE papel='admin' ORDER BY login");
    form('Redefinir senha do administrador', 'Cole a chave de recuperação (25 caracteres, ou o conteúdo do arquivo .vkey do Kit) e defina uma nova senha.',
      [{ id: 'login', label: 'Administrador', type: 'select', opts: adms.map(function (a) { return [a.login, a.login]; }), val: adms[0] && adms[0].login },
       { id: 'chave', label: 'Chave de recuperação' }, { id: 'senha', label: 'Nova senha', type: 'password' }, { id: 'conf', label: 'Repita a nova senha', type: 'password' }],
      'Redefinir', function (v) {
        var e = senhaForte(v.senha, v.login) || (v.senha !== v.conf ? 'As senhas não conferem.' : ''); if (e) throw new Error(e);
        return SEC.conferirChaveRec(v.chave).then(function () { return SEC.criarVerificador(v.senha); }).then(function (ver) {
          rawRun('UPDATE sec_usuarios SET ver = ?, ativo = 1, falhas = 0, bloq_ate = 0 WHERE login = ? AND papel = ?', [JSON.stringify(ver), v.login, 'admin']);
          var u = rawAll('SELECT * FROM sec_usuarios WHERE login = ?', [v.login])[0];
          SEC.audit('senha_admin_redefinida', 'por chave de recuperação: ' + v.login);
          iniciarSessao(u); DB.sujo();
          return DB.flush().then(function () { location.reload(); }, function () { location.reload(); });
        });
      }, { z: 99996, extra: '<div style="margin-top:10px;font-size:.85rem">ou carregue o arquivo do kit: <input type="file" id="fx-vkey" accept=".vkey,.json,.txt" style="color:#fff;max-width:230px"></div>' });
    setTimeout(function () {
      var i = document.getElementById('fx-vkey'); if (!i) return;
      i.onchange = function () { var f = i.files[0]; if (!f || f.size > 20000) return; var fr = new FileReader(); fr.onload = function () { document.getElementById('fx-chave').value = normK(String(fr.result)).replace(/(.{5})(?=.)/g, '$1-'); }; fr.readAsText(f); };
    }, 80);
  }

  /* ---------- bloqueio por inatividade (também no modo sistema) e saída ---------- */
  SEC.lock = function () {
    if (!SEC.usuario) return;
    if (!SEC.modoSistema()) return SEC.lockBase.apply(SEC, arguments);
    if (SEC._locked) return;
    est('_locked', true);
    var d = overlay(99999), u = SEC.usuario;
    d.style.background = 'rgba(8,20,40,.97)';
    d.innerHTML = '<div style="' + CSS_CARD + '"><h2 style="margin:0 0 8px;font-size:1.15rem">Sessão bloqueada</h2><p style="opacity:.85;font-size:.9rem;margin:0 0 12px">Bloqueada por inatividade. Confirme a senha de <b>' + esc(u.login) + '</b>.</p><input id="lk-p" type="password" style="' + CSS_IN + '"><div id="lk-e" style="color:#f88;font-size:.85rem;min-height:1.2em;margin-bottom:8px"></div><div style="display:flex;gap:8px"><button id="lk-s" style="flex:1;' + CSS_BT2 + '">Sair</button><button id="lk-ok" style="flex:1;' + CSS_BT + '">Desbloquear</button></div></div>';
    function go() {
      var row = rawAll('SELECT * FROM sec_usuarios WHERE id = ?', [u.id])[0], v = d.querySelector('#lk-p').value;
      if (Date.now() < SEC._bloqAte) { d.querySelector('#lk-e').textContent = 'Aguarde ' + Math.ceil((SEC._bloqAte - Date.now()) / 1000) + ' s.'; return; }
      SEC.conferirVerificador(v, JSON.parse(row.ver)).then(function (ok) {
        if (!ok) { est('_falhas', SEC._falhas + 1); if (SEC._falhas >= 3) est('_bloqAte', Date.now() + Math.min(300, Math.pow(2, SEC._falhas - 2)) * 1000); SEC.audit('desbloqueio_falha', u.login); d.querySelector('#lk-e').textContent = 'Senha incorreta.'; return; }
        est('_falhas', 0); est('_locked', false); d.remove(); SEC.audit('desbloqueio', 'sessão'); SEC.touch();
      });
    }
    d.querySelector('#lk-ok').onclick = go; d.querySelector('#lk-s').onclick = SEC.sair;
    d.querySelector('#lk-p').addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    setTimeout(function () { d.querySelector('#lk-p').focus(); }, 40);
  };
  SEC.sair = function () {
    w.name = ''; try { sessionStorage.removeItem('valore.retomar'); } catch (e0) { /* ok */ } try { rawRun('DELETE FROM sec_retomada'); } catch (e) { /* ok */ }
    SEC.audit('logout', ''); 
    var f = DB.flush ? DB.flush() : Promise.resolve();
    f.then(function () { SEC.usuario = null; location.reload(); }, function () { location.reload(); });
  };
  function chip() {
    if (document.getElementById('sec-chip')) return;
    var c = document.createElement('div'); c.id = 'sec-chip'; c.className = 'no-print';
    c.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:9000;background:#0f2744;color:#fff;border-radius:16px;padding:3px 10px;font:12px system-ui,sans-serif;opacity:.85;display:flex;gap:8px;align-items:center';
    var u = SEC.usuario;
    c.innerHTML = '<span>' + esc(u.nome || u.login) + '</span><a href="#" style="color:#8cc4ff" id="sec-chip-sair">Sair</a>';
    document.body.appendChild(c);
    c.querySelector('#sec-chip-sair').onclick = function (e) { e.preventDefault(); SEC.sair(); };
  }

  /* ---------- gestão de usuários (cartão em "Exportar e importar") ---------- */
  SEC.blocoContinuidade = function (h) {
    var st = SEC.statusContinuidade(), c = st.c, ok = !st.pend.length;
    return '<div class="p-3 mb-3" style="border:1px solid ' + (ok ? '#bfe6dc' : '#f0d28a') + ';background:' + (ok ? '#f0faf7' : '#fff8e6') + ';border-radius:10px">' +
      '<div class="fw-bold mb-1"><i class="bi bi-' + (ok ? 'shield-check' : 'exclamation-triangle') + '"></i> Continuidade do acesso (Kit de Recuperação institucional)</div>' +
      '<div class="small mb-2">O Kit pertence à organização: registre o guardião e o local, revise periodicamente e use a passagem de administração quando o titular for substituído.</div>' +
      '<table class="table table-sm small mb-2" style="background:transparent"><tbody>' +
      '<tr><th style="width:190px">Kit emitido em</th><td>' + h(c.em ? c.em.slice(0, 10).split('-').reverse().join('/') : 'não emitido') + '</td></tr>' +
      '<tr><th>Guardião</th><td>' + h(c.g || '— não registrado —') + '</td></tr><tr><th>Local de guarda</th><td>' + h(c.l || '— não registrado —') + '</td></tr>' +
      '<tr><th>Próxima revisão</th><td>' + h(st.venc ? st.venc.toLocaleDateString('pt-BR') : '—') + ' (a cada ' + c.dias + ' dias)</td></tr></tbody></table>' +
      (st.pend.length ? '<ul class="small text-danger-emphasis mb-2">' + st.pend.map(function (p) { return '<li>' + h(p) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="d-flex flex-wrap gap-2"><button class="btn btn-outline-primary btn-sm" data-on-click="SEC.uiCustodia()"><i class="bi bi-journal-check"></i> Registrar / revisar custódia</button>' +
      '<button class="btn btn-outline-secondary btn-sm" data-on-click="SEC.uiPassagem()"><i class="bi bi-arrow-left-right"></i> Passagem de administração</button></div></div>';
  };
  SEC.cartaoAcesso = function (h) {
    var adm = SEC.pode('admin'), us = [];
    try { us = usuarios(); } catch (e) {}
    var aud = []; try { aud = rawAll('SELECT id, em, usuario, acao, detalhe FROM sec_auditoria ORDER BY id DESC LIMIT 12'); } catch (e) {}
    var multi = us.length > 1; /* Conta única (padrão em instalação individual): sem gestão de usuários/perfis. Bases antigas com vários usuários mantêm a tela completa. */
    var s = '<div class="cartao mb-3"><h2><i class="bi bi-person-lock"></i> Acesso e auditoria</h2><div class="corpo">' +
      (multi ? '<p class="ajuda">Perfis: <b>Administrador</b> (tudo), <b>Editor</b> (cadastros, riscos, indicadores, importar em modo mesclar, relatórios) e <b>Leitor</b> (somente consulta e relatórios). Você está como <b>' + h(SEC.usuario ? SEC.usuario.login + ' — ' + ROTULO[SEC.usuario.papel] : '—') + '</b>.</p>'
        : '<p class="ajuda">Este aplicativo é de uso individual e funciona sem internet: não há login nem senha. O acesso é protegido pela sessão do seu sistema operacional e os dados em disco são cifrados com a chave do sistema. Você está identificado como <b>' + h(SEC.usuario ? (SEC.usuario.nome || SEC.usuario.login) : '—') + '</b>, nome que consta na trilha de auditoria abaixo.</p>');
    s += '<div class="d-flex flex-wrap gap-2 mb-2">' + (adm && multi ? '<button class="btn btn-primary btn-sm" data-on-click="SEC.uiNovoUsuario()"><i class="bi bi-person-plus"></i> Novo usuário</button>' : '') + '</div>';
    if (adm) {
      if (multi) s += '<div class="table-responsive"><table class="table table-sm align-middle"><thead><tr><th>Usuário</th><th>Perfil</th><th>Situação</th><th>Último acesso</th><th></th></tr></thead><tbody>' +
        us.map(function (u) {
          return '<tr><td>' + h(u.login) + '<div class="small text-muted">' + h(u.nome || '') + '</div></td><td>' + h(ROTULO[u.papel] || u.papel) + '</td><td>' + (u.ativo ? '<span class="badge text-bg-success">Ativo</span>' : '<span class="badge text-bg-secondary">Inativo</span>') + '</td><td class="small">' + h((u.ult_acesso || '—').replace('T', ' ').slice(0, 16)) + '</td>' +
            '<td class="text-end text-nowrap"><button class="btn btn-sm btn-outline-secondary" data-on-click="SEC.uiEditarUsuario(' + (+u.id) + ')" title="Perfil / ativar / desativar"><i class="bi bi-pencil"></i></button> <button class="btn btn-sm btn-outline-warning" data-on-click="SEC.uiSenhaUsuario(' + (+u.id) + ')" title="Redefinir senha"><i class="bi bi-key"></i></button></td></tr>';
        }).join('') + '</tbody></table></div>';
      s += '<h6 class="mt-3">Trilha de auditoria</h6><p class="ajuda mb-1">Obrigatória e encadeada por hash: qualquer alteração, remoção ou inserção de registros é detectada.</p>' +
        '<div class="d-flex flex-wrap gap-2 mb-2"><button class="btn btn-outline-success btn-sm" data-on-click="SEC.uiVerificarAuditoria()"><i class="bi bi-shield-check"></i> Verificar integridade</button><button class="btn btn-outline-secondary btn-sm" data-on-click="SEC.uiExportarAuditoria()"><i class="bi bi-filetype-csv"></i> Exportar trilha (.csv)</button></div>' +
        '<div class="table-responsive"><table class="table table-sm small mb-0"><thead><tr><th>Quando</th><th>Usuário</th><th>Ação</th><th>Detalhe</th></tr></thead><tbody>' +
        aud.map(function (a) { return '<tr><td class="text-nowrap">' + h(String(a.em || '').replace('T', ' ').slice(0, 19)) + '</td><td>' + h(a.usuario || '') + '</td><td>' + h(a.acao) + '</td><td>' + h(a.detalhe || '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }
    return s + '</div></div>';
  };
    SEC.cartaoUI = function (h) {
    h = h || esc;
    return SEC.pode('admin') ? SEC.cartaoBase(h) : '<div class="alert alert-info small"><i class="bi bi-shield-lock"></i> As configurações de cifragem e chaves são restritas ao Administrador.</div>';
  };
  function redesenhar() { if (typeof w.Rota === 'function') w.Rota(); }
  SEC.uiNovoUsuario = function () {
    if (!tenta('admin')) return;
    form('Novo usuário', '', [{ id: 'nome', label: 'Nome' }, { id: 'login', label: 'Usuário (login)' }, { id: 'papel', label: 'Perfil', type: 'select', val: 'editor', opts: [['editor', 'Editor'], ['leitor', 'Leitor'], ['admin', 'Administrador']] },
      { id: 'senha', label: 'Senha inicial', type: 'password' }, { id: 'conf', label: 'Repita a senha', type: 'password' }], 'Criar', function (v) {
      var e = checaLogin(v.login) || senhaForte(v.senha, v.login) || (v.senha !== v.conf ? 'As senhas não conferem.' : ''); if (e) throw new Error(e);
      if (rawAll('SELECT 1 FROM sec_usuarios WHERE login = ? COLLATE NOCASE', [v.login.trim()]).length) throw new Error('Já existe um usuário com esse login.');
      return SEC.criarVerificador(v.senha).then(function (ver) {
        rawRun('INSERT INTO sec_usuarios (login, nome, papel, ver, ativo, criado_em) VALUES (?,?,?,?,1,?)', [v.login.trim(), v.nome.trim(), ORDEM[v.papel] ? v.papel : 'leitor', JSON.stringify(ver), new Date().toISOString()]);
        SEC.audit('usuario_criado', v.login.trim() + ' (' + v.papel + ')'); DB.sujo();
      });
    }).then(function (ok) { if (ok) redesenhar(); });
  };
  SEC.uiEditarUsuario = function (id) {
    if (!tenta('admin')) return;
    var u = rawAll('SELECT * FROM sec_usuarios WHERE id = ?', [id])[0]; if (!u) return;
    form('Editar ' + u.login, '', [{ id: 'papel', label: 'Perfil', type: 'select', val: u.papel, opts: [['admin', 'Administrador'], ['editor', 'Editor'], ['leitor', 'Leitor']] }, { id: 'ativo', label: 'Situação', type: 'select', val: u.ativo ? '1' : '0', opts: [['1', 'Ativo'], ['0', 'Inativo']] }], 'Salvar', function (v) {
      var perdeAdm = u.papel === 'admin' && u.ativo && (v.papel !== 'admin' || v.ativo !== '1');
      if (perdeAdm && admsAtivos() <= 1) throw new Error('É preciso manter ao menos um Administrador ativo.');
      rawRun('UPDATE sec_usuarios SET papel = ?, ativo = ? WHERE id = ?', [v.papel, +v.ativo, id]);
      SEC.audit('usuario_alterado', u.login + ': ' + v.papel + ', ' + (v.ativo === '1' ? 'ativo' : 'inativo')); DB.sujo();
      if (SEC.usuario && SEC.usuario.id === id) { SEC.usuario.papel = v.papel; }
    }).then(function (ok) { if (ok) redesenhar(); });
  };
  SEC.uiSenhaUsuario = function (id) {
    if (!tenta('admin')) return;
    var u = rawAll('SELECT * FROM sec_usuarios WHERE id = ?', [id])[0]; if (!u) return;
    form('Redefinir senha de ' + u.login, '', [{ id: 'senha', label: 'Nova senha', type: 'password' }, { id: 'conf', label: 'Repita', type: 'password' }], 'Redefinir', function (v) {
      var e = senhaForte(v.senha, u.login) || (v.senha !== v.conf ? 'As senhas não conferem.' : ''); if (e) throw new Error(e);
      return SEC.criarVerificador(v.senha).then(function (ver) { rawRun('UPDATE sec_usuarios SET ver = ?, falhas = 0, bloq_ate = 0 WHERE id = ?', [JSON.stringify(ver), id]); SEC.audit('senha_redefinida', u.login); DB.sujo(); });
    });
  };
  SEC.uiMinhaSenha = function () {
    var me = SEC.usuario; if (!me) return;
    form('Alterar minha senha', '', [{ id: 'atual', label: 'Senha atual', type: 'password' }, { id: 'senha', label: 'Nova senha', type: 'password' }, { id: 'conf', label: 'Repita a nova senha', type: 'password' }], 'Alterar', function (v) {
      var row = rawAll('SELECT * FROM sec_usuarios WHERE id = ?', [me.id])[0], e = senhaForte(v.senha, me.login) || (v.senha !== v.conf ? 'As senhas não conferem.' : ''); if (e) throw new Error(e);
      return SEC.conferirVerificador(v.atual, JSON.parse(row.ver)).then(function (ok) {
        if (!ok) throw new Error('A senha atual está incorreta.');
        return SEC.criarVerificador(v.senha);
      }).then(function (ver) { rawRun('UPDATE sec_usuarios SET ver = ? WHERE id = ?', [JSON.stringify(ver), me.id]); SEC.audit('senha_alterada', me.login); DB.sujo(); });
    });
  };
  SEC.uiVerificarAuditoria = function () {
    if (!tenta('admin')) return;
    var r = SEC.verificarAuditoria();
    alert(r.ok ? 'Trilha íntegra: ' + r.total + ' registro(s) verificados.' : 'ATENÇÃO — trilha comprometida: ' + r.erro);
    SEC.audit('auditoria_verificada', r.ok ? 'íntegra' : 'FALHA: ' + r.erro);
  };
  SEC.uiExportarAuditoria = function () {
    if (!tenta('admin')) return;
    var rs = rawAll('SELECT id, em, usuario, acao, detalhe, hash FROM sec_auditoria ORDER BY id');
    function c(v) { v = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
    var csv = 'id;em;usuario;acao;detalhe;hash\n' + rs.map(function (r) { return [r.id, r.em, r.usuario, r.acao, r.detalhe, r.hash].map(c).join(';'); }).join('\n');
    SEC.exportarDados('valore-auditoria-' + new Date().toISOString().slice(0, 10) + '.csv', '﻿' + csv, 'text/csv');
  };

  /* ---------- exportação protegida (padrão) / em claro (exceção do Administrador) ---------- */
  SEC.protegerBytes = function (dados, nome, senha) {
    var salt = rnd(16), iv = rnd(12), nb = u8(nome), iter = 600000;
    return SEC.deriveKey(senha, salt, iter).then(function (k) {
      return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: u8(MG_BKP) }, k, cat(u32(nb.length), nb, dados));
    }).then(function (ct) { return cat(u8(MG_BKP), u32(iter), salt, iv, new Uint8Array(ct)); });
  };
  SEC.abrirProtegido = function (u, senha) {
    var m = MG_BKP.length;
    if (u.length < m + 4 + 16 + 12 + 16 || new TextDecoder().decode(u.subarray(0, m)) !== MG_BKP) return Promise.reject(new Error('Arquivo protegido inválido.'));
    var iter = rd32(u, m); if (iter < 100000 || iter > 5000000) return Promise.reject(new Error('Parâmetros inválidos no arquivo.'));
    var salt = u.subarray(m + 4, m + 20), iv = u.subarray(m + 20, m + 32), ct = u.subarray(m + 32);
    return SEC.deriveKey(senha, salt, iter).then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv, additionalData: u8(MG_BKP) }, k, ct); })
      .then(function (pt) {
        var p = new Uint8Array(pt), n = rd32(p, 0); if (n > 255 || 4 + n > p.length) throw new Error('x');
        return { nome: new TextDecoder().decode(p.subarray(4, 4 + n)).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_'), bytes: p.subarray(4 + n) };
      }, function () { throw new Error('Senha incorreta ou arquivo alterado.'); });
  };

  /* ---------- intercâmbio SEM senha compartilhada ----------
     Cada instalação tem um par de chaves de intercâmbio (ECDH P-256) criado na primeira necessidade e guardado no banco
     cifrado. A chave PÚBLICA pode ser entregue a quem for enviar arquivos: ela não é segredo. Quem exporta escolhe os
     destinatários; o conteúdo é cifrado com AES-256-GCM por uma chave aleatória, e essa chave é embrulhada (ECDH + HKDF)
     para cada destinatário e para a própria instalação. Quem importa abre o arquivo sem digitar senha alguma. */
  var MG_IX = 'VMAP3ENC4', IX_INFO = 'valore-intercambio-v1';
  function jpub(j) { return { kty: 'EC', crv: 'P-256', x: j.x, y: j.y, ext: true }; }
  function ixFp(j) { return SEC.sha256s('P-256.' + j.x + '.' + j.y).slice(0, 32).toUpperCase().replace(/(.{4})(?=.)/g, '$1 '); }
  SEC.ixMinha = function () {
    var pv = cfgGet('ix_priv'), pb = cfgGet('ix_pub');
    if (pv && pb) return Promise.resolve({ priv: JSON.parse(pv), pub: JSON.parse(pb) });
    return crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']).then(function (kp) {
      return Promise.all([crypto.subtle.exportKey('jwk', kp.privateKey), crypto.subtle.exportKey('jwk', kp.publicKey)]);
    }).then(function (r) {
      cfgSet('ix_priv', JSON.stringify(r[0])); cfgSet('ix_pub', JSON.stringify(jpub(r[1]))); DB.sujo(); SEC.audit('chave_intercambio_criada', ixFp(r[1]));
      return { priv: r[0], pub: jpub(r[1]) };
    });
  };
  function ixDestinos() { try { var l = JSON.parse(cfgGet('ix_dest') || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function ixSalvarDestinos(l) { cfgSet('ix_dest', JSON.stringify(l)); DB.sujo(); }
  function kekDe(privJwk, pubJwk, usos) {
    return Promise.all([
      crypto.subtle.importKey('jwk', privJwk, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']),
      crypto.subtle.importKey('jwk', jpub(pubJwk), { name: 'ECDH', namedCurve: 'P-256' }, false, [])
    ]).then(function (k) { return crypto.subtle.deriveBits({ name: 'ECDH', public: k[1] }, k[0], 256); })
      .then(function (bits) { return crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']); })
      .then(function (m) { return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: u8(IX_INFO) }, m, { name: 'AES-GCM', length: 256 }, false, usos); });
  }
  /** Cifra para a própria instalação e para os destinatários (lista de chaves públicas JWK). */
  SEC.protegerPara = function (dados, nome, pubs) {
    var nb = u8(nome), ck = rnd(32), iv = rnd(12), alvos = [];
    return SEC.ixMinha().then(function (eu) {
      alvos.push(eu.pub); pubs.forEach(function (p) { if (!alvos.some(function (a) { return a.x === p.x && a.y === p.y; })) alvos.push(jpub(p)); });
      return Promise.all(alvos.map(function (alvo) {
        return crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']).then(function (eph) {
          return crypto.subtle.exportKey('jwk', eph.privateKey).then(function (priv) {
            return crypto.subtle.exportKey('jwk', eph.publicKey).then(function (pub) {
              var iv2 = rnd(12);
              return kekDe(priv, alvo, ['encrypt']).then(function (kek) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv2 }, kek, ck); })
                .then(function (wk) { return { fp: ixFp(alvo), epk: jpub(pub), iv: b64(iv2), wk: b64(new Uint8Array(wk)) }; });
            });
          });
        });
      }));
    }).then(function (entradas) {
      var hdr = u8(JSON.stringify({ v: 1, iv: b64(iv), dest: entradas })), aad = cat(u8(MG_IX), hdr);
      return crypto.subtle.importKey('raw', ck, 'AES-GCM', false, ['encrypt']).then(function (k) {
        return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: aad }, k, cat(u32(nb.length), nb, dados));
      }).then(function (ct) { return cat(u8(MG_IX), u32(hdr.length), hdr, new Uint8Array(ct)); });
    });
  };
  /* Pacote portátil: abre em QUALQUER instalação do Valor-E, sem senha e sem troca de chaves.
   * Não é cifrado (só tem selo de integridade SHA-256): quem o obtiver consegue ler. */
  var MG_PORT = 'VMAP3PORT1';
  SEC.protegerPortatil = function (dados, nome) {
    var nb = u8(nome);
    return crypto.subtle.digest('SHA-256', dados).then(function (h) { return cat(u8(MG_PORT), new Uint8Array(h), u32(nb.length), nb, dados); });
  };
  SEC.ehPortatil = function (u) { return u.length > MG_PORT.length + 36 && new TextDecoder().decode(u.subarray(0, MG_PORT.length)) === MG_PORT; };
  SEC.abrirPortatil = function (u) {
    var m = MG_PORT.length, h0 = u.subarray(m, m + 32), n = rd32(u, m + 32);
    if (n > 255 || m + 36 + n > u.length) return Promise.reject(new Error('Arquivo portátil inválido.'));
    var nome = new TextDecoder().decode(u.subarray(m + 36, m + 36 + n)).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_'), dados = u.subarray(m + 36 + n);
    return crypto.subtle.digest('SHA-256', dados).then(function (h) {
      var a = new Uint8Array(h), i, d = 0; for (i = 0; i < 32; i++) d |= a[i] ^ h0[i];
      if (d !== 0) throw new Error('O arquivo foi alterado após a exportação (o selo de integridade não confere).');
      return { nome: nome, bytes: dados };
    });
  };
  SEC.ehIntercambio = function (u) { return u.length > 20 && new TextDecoder().decode(u.subarray(0, MG_IX.length)) === MG_IX; };
  /** Abre arquivo cifrado para esta instalação, sem pedir senha. */
  SEC.abrirPara = function (u) {
    var m = MG_IX.length;
    if (!SEC.ehIntercambio(u)) return Promise.reject(new Error('Arquivo protegido inválido.'));
    var n = rd32(u, m); if (n < 10 || n > 2000000 || m + 4 + n + 16 > u.length) return Promise.reject(new Error('Cabeçalho do arquivo inválido.'));
    var hdr = u.subarray(m + 4, m + 4 + n), ct = u.subarray(m + 4 + n), h;
    try { h = JSON.parse(new TextDecoder().decode(hdr)); } catch (e) { return Promise.reject(new Error('Cabeçalho do arquivo inválido.')); }
    return SEC.ixMinha().then(function (eu) {
      var e = (h.dest || []).filter(function (x) { return x && x.fp === ixFp(eu.pub); })[0];
      if (!e) throw new Error('Este arquivo foi cifrado para outra instalação. Peça a quem o enviou que o exporte novamente como «Pacote portátil» (padrão) ou que marque a sua chave de intercâmbio.');
      return kekDe(eu.priv, e.epk, ['decrypt']).then(function (kek) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64de(e.iv) }, kek, b64de(e.wk)); })
        .then(function (ck) { return crypto.subtle.importKey('raw', ck, 'AES-GCM', false, ['decrypt']); })
        .then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64de(h.iv), additionalData: cat(u8(MG_IX), hdr) }, k, ct); })
        .then(function (pt) {
          var p = new Uint8Array(pt), t = rd32(p, 0); if (t > 255 || 4 + t > p.length) throw new Error('x');
          return { nome: new TextDecoder().decode(p.subarray(4, 4 + t)).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_'), bytes: p.subarray(4 + t) };
        });
    }).then(null, function (err) { throw (err && /foi cifrado para outra/.test(err.message)) ? err : new Error('Não foi possível abrir o arquivo: ele foi alterado ou não pertence a esta instalação.'); });
  };
  SEC.ixPublicaJson = function () {
    return SEC.ixMinha().then(function (eu) { return JSON.stringify({ valore: 'chave-publica-intercambio', versao: 1, jwk: eu.pub, impressao: ixFp(eu.pub) }, null, 1); });
  };
  SEC.ixBaixar = function () {
    SEC.ixPublicaJson().then(function (t) { Mapris.baixar('valore-chave-publica.vpub', t, 'application/json'); SEC.audit('chave_intercambio_baixada', ''); });
  };
  SEC.ixAdicionar = function () {
    if (!tenta('editor')) return;
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.vpub,.json';
    inp.onchange = function () {
      var f = inp.files && inp.files[0]; if (!f) return; if (f.size > 20000) { alert('Arquivo grande demais para uma chave pública.'); return; }
      var fr = new FileReader(); fr.onload = function () {
        var o; try { o = JSON.parse(String(fr.result)); } catch (e) { o = null; }
        if (!o || o.valore !== 'chave-publica-intercambio' || !o.jwk || o.jwk.kty !== 'EC' || o.jwk.crv !== 'P-256' || typeof o.jwk.x !== 'string' || typeof o.jwk.y !== 'string') { alert('Este não é um arquivo de chave pública do Valor-E.'); return; }
        var jwk = jpub(o.jwk), fp = ixFp(jwk);
        form('Novo destinatário', 'Impressão da chave: <b>' + esc(fp) + '</b><br>Confira esta impressão com o destinatário por outro meio (telefone, por exemplo) antes de confiar.', [{ id: 'nome', label: 'Nome do destinatário (instalação ou pessoa)' }], 'Adicionar', function (v) {
          var nome = String(v.nome || '').trim().slice(0, 80); if (!nome) throw new Error('Informe o nome do destinatário.');
          return crypto.subtle.importKey('jwk', jwk, { name: 'ECDH', namedCurve: 'P-256' }, false, []).then(function () {
            var l = ixDestinos().filter(function (d) { return d.fp !== fp; }); l.push({ nome: nome, jwk: jwk, fp: fp }); ixSalvarDestinos(l); SEC.audit('destinatario_adicionado', nome + ' ' + fp);
          }, function () { throw new Error('Chave pública inválida.'); });
        }).then(function (ok) { if (ok) redesenhar(); });
      }; fr.readAsText(f);
    };
    inp.click();
  };
  SEC.ixRemover = function (fp) {
    if (!tenta('editor') || !confirm('Remover este destinatário? Arquivos já enviados continuam abrindo para ele; os próximos não incluirão a chave dele.')) return;
    ixSalvarDestinos(ixDestinos().filter(function (d) { return d.fp.replace(/ /g, '') !== fp; })); SEC.audit('destinatario_removido', fp); redesenhar();
  };
  SEC.cartaoIntercambio = function (h) {
    var l = ixDestinos();
    setTimeout(function () { SEC.ixMinha().then(function (eu) { var e = document.getElementById('ix-fp'); if (e) e.textContent = ixFp(eu.pub); }); }, 30);
    return '<div class="cartao mb-3"><h2><i class="bi bi-key"></i> Intercâmbio sem senha</h2><div class="corpo">' +
      '<p class="ajuda">Para enviar um arquivo a outra instalação do Valor-E <b>sem compartilhar senha</b>: o destinatário baixa a sua <b>chave pública</b> (ela não é segredo) e a envia a você; você a adiciona abaixo e marca o destinatário ao exportar. Só ele consegue abrir o arquivo, e ele abre sem digitar senha. Os arquivos exportados também abrem nesta instalação.</p>' +
      '<p class="mb-2">Impressão da chave desta instalação: <code id="ix-fp">…</code></p>' +
      '<div class="d-flex flex-wrap gap-2 mb-3"><button class="btn btn-outline-primary btn-sm" data-on-click="SEC.ixBaixar()"><i class="bi bi-download"></i> Baixar a minha chave pública</button> <button class="btn btn-primary btn-sm" data-on-click="SEC.ixAdicionar()"><i class="bi bi-plus-lg"></i> Adicionar destinatário</button></div>' +
      (l.length ? '<table class="table table-sm"><thead><tr><th>Destinatário</th><th>Impressão da chave</th><th></th></tr></thead><tbody>' + l.map(function (d) { return '<tr><td>' + h(d.nome) + '</td><td><code>' + h(d.fp) + '</code></td><td class="text-end"><button class="btn btn-sm btn-outline-danger" data-on-click="SEC.ixRemover(\'' + h(d.fp.replace(/ /g, '')) + '\')"><i class="bi bi-x"></i></button></td></tr>'; }).join('') + '</tbody></table>' : '<p class="small text-muted mb-0">Nenhum destinatário cadastrado.</p>') +
      '</div></div>';
  };
  function entregar(nome, dados, mime) {
    if (typeof dados === 'string') Mapris.baixar(nome, dados, mime); else Mapris.baixarBin(nome, b64(dados), mime);
  }
  function exportarBase(nome, conteudo, mime) {
    if (!tenta('editor')) return Promise.resolve(false);
    var bytes = typeof conteudo === 'string' ? u8(conteudo) : conteudo, adm = SEC.pode('admin');
    var isRel = /\.(csv)$/i.test(nome);
    var dest = ixDestinos(), opts = [['_port', 'Pacote portátil — abre em qualquer instalação do Valor-E, sem senha (não cifrado)', true], ['_eu', 'Cifrado para esta instalação (sempre incluída)', false]].concat(dest.map(function (d, k) { return [String(k), 'Cifrado também para ' + d.nome + ' — ' + d.fp, false]; }));
    return form('Exportar',
      '<b>Pacote portátil</b> (padrão): pode ser importado em outra máquina sem senha e sem troca de chaves; leva selo de integridade (SHA-256), mas <b>não é cifrado</b> — guarde-o em local seguro. Desmarque-o para gerar um arquivo <b>cifrado (AES-256-GCM)</b> que só esta instalação e os destinatários marcados abrem (cadastro em <b>Controle de acesso ▸ Intercâmbio sem senha</b>).',
      [{ id: 'dest', label: 'Formato e destinatários', type: 'checks', opts: opts }],
      'Exportar', function (v) {
        var sel = v.dest || [];
        if (sel.indexOf('_port') >= 0) {
          return SEC.protegerPortatil(bytes, nome).then(function (enc) {
            Mapris.baixarBin(nome + '.vbak', b64(enc), 'application/octet-stream');
            SEC.audit('exportacao_portatil', nome);
            return 'portatil';
          });
        }
        var pubs = sel.filter(function (x) { return x !== '_eu' && x !== '_port' && dest[+x]; }).map(function (x) { return dest[+x].jwk; });
        return SEC.protegerPara(bytes, nome, pubs).then(function (enc) {
          Mapris.baixarBin(nome + '.vbak', b64(enc), 'application/octet-stream');
          SEC.audit('exportacao_protegida', nome + ' (' + (pubs.length + 1) + ' destinatário(s))');
          return 'protegido';
        });
      }, {
        extra: adm ? '<div style="margin-top:12px;text-align:center"><a href="#" id="fx-claro" style="color:#f9a">Exportar sem proteção (exceção, para intercâmbio com outros sistemas)</a></div>' : ''
      });
  }
  // O link "sem proteção" é tratado por delegação (o formulário é criado dinamicamente)
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.id === 'fx-claro' ? ev.target : null; if (!a) return;
    ev.preventDefault();
    if (!tenta('admin')) return;
    var ov = a.closest('div[style*="fixed"]'), nome = SEC._saidaPend && SEC._saidaPend.nome;
    if (!SEC._saidaPend) return;
    if (!confirm('ATENÇÃO: o arquivo ficará LEGÍVEL por qualquer pessoa que o obtiver (dados da organização sem cifragem).\n\nA operação será registrada na trilha de auditoria.\n\nExportar sem proteção mesmo assim?')) return;
    var p = SEC._saidaPend; entregar(p.nome, p.dados, p.mime); SEC.audit('exportacao_em_claro', p.nome);
    if (ov) ov.remove();
  });
  /** Confirma a identidade de quem exporta ou importa: cobra a senha da conta em uso (vale por 90 s para o mesmo tipo de operação). */
  SEC._cf = { falhas: 0, bloq: 0, ok: {} };
  SEC.confirmarSenha = function (motivo, papel) {
    if (!SEC.usuario) return Promise.resolve(false);
    var cf = SEC._cf, agora = Date.now();
    if (cf.ok[papel] && agora - cf.ok[papel] < 90000) return Promise.resolve(true);
    if (cf.bloq > agora) { alert('Muitas tentativas incorretas. Aguarde ' + Math.ceil((cf.bloq - agora) / 1000) + ' segundos.'); return Promise.resolve(false); }
    return form('Confirme a sua senha', 'Para ' + esc(motivo) + ', informe a senha de <b>' + esc(SEC.usuario.nome) + '</b> (' + esc(papel) + ').', [{ id: 'senha', label: 'Senha do ' + papel, type: 'password' }], 'Confirmar', function (v) {
      var row = rawAll('SELECT * FROM sec_usuarios WHERE id = ?', [SEC.usuario.id])[0];
      return SEC.conferirVerificador(v.senha || '', JSON.parse(row.ver)).then(function (ok) {
        if (!ok) { cf.falhas++; SEC.audit('confirmacao_senha_falhou', motivo); if (cf.falhas >= 5) { cf.falhas = 0; cf.bloq = Date.now() + 60000; throw new Error('Muitas tentativas incorretas. Operação bloqueada por 1 minuto.'); } throw new Error('Senha incorreta.'); }
        cf.falhas = 0; cf.ok[papel] = Date.now(); SEC.audit('confirmacao_senha', motivo + ' (' + papel + ')');
      });
    }).then(function (ok) { return !!ok; });
  };
  SEC.exportarDados = function (nome, conteudo, mime) {
    return SEC.exportarDados2(nome, conteudo, mime);
  };
  SEC.exportarDados2 = function (nome, conteudo, mime) {
    SEC._saidaPend = { nome: nome, dados: typeof conteudo === 'string' ? conteudo : conteudo, mime: mime };
    return exportarBase(nome, conteudo, mime).then(function (r) { SEC._saidaPend = null; return r; });
  };

  /* Abertura de arquivo .vbak (restauração/importação) */
  SEC.ehProtegido = function (f) { return !!f && /\.vbak$/i.test(f.name || ''); };
  SEC.desproteger = function (f) {
    if (f.size > SEC.MAX_IMPORT_BYTES) return Promise.reject(new Error('Arquivo acima do limite de segurança.'));
    return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(new Uint8Array(fr.result)); }; fr.onerror = function () { rej(new Error('Falha ao ler o arquivo.')); }; fr.readAsArrayBuffer(f); })
      .then(function (u) {
        if (SEC.ehPortatil(u)) return SEC.abrirPortatil(u).then(function (r) { SEC.audit('arquivo_portatil_aberto', r.nome); return new File([r.bytes], r.nome); });
        if (SEC.ehIntercambio(u)) return SEC.abrirPara(u).then(function (r) { SEC.audit('arquivo_protegido_aberto', r.nome); return new File([r.bytes], r.nome); });
        return form('Arquivo no formato antigo', 'Este arquivo foi gerado por uma versão anterior, que protegia com senha. Informe a senha definida na exportação. Os novos arquivos não pedem senha.', [{ id: 'senha', label: 'Senha', type: 'password' }], 'Abrir', function (v) {
          return SEC.abrirProtegido(u, v.senha).then(function (r) { SEC.audit('arquivo_protegido_aberto', r.nome); return new File([r.bytes], r.nome); });
        });
      }).then(function (r) { if (!r) throw new Error('cancelado'); return r; });
  };

  /* ---------- integridade e limites de importação ---------- */
  SEC.selarJson = function (body) {
    try { var j = JSON.parse(body); j.seguranca = j.seguranca || {}; delete j.seguranca.sha256; j.seguranca.sha256 = SEC.sha256s(JSON.stringify(j)); return JSON.stringify(j); } catch (e) { return body; }
  };
  SEC.selarXml = function (txt) { return txt + '<!-- valore-sha256:' + SEC.sha256s(txt) + ' -->\n'; };
  SEC.conferirIntegridade = function (txt) {
    var t = txt.replace(/^﻿/, ''), m;
    if (t.trim().charAt(0) === '<') {
      m = /<!-- valore-sha256:([0-9a-f]{64}) -->\s*$/.exec(t);
      if (!m) return 'ausente';
      return SEC.sha256s(t.slice(0, m.index)) === m[1] ? 'ok' : 'falhou';
    }
    var j; try { j = JSON.parse(t); } catch (e) { return 'ausente'; }
    if (!j || !j.seguranca || !j.seguranca.sha256) return 'ausente';
    var h = String(j.seguranca.sha256); delete j.seguranca.sha256;
    return SEC.sha256s(JSON.stringify(j)) === h ? 'ok' : 'falhou';
  };
    SEC.validateImportText = function (txt) {
    SEC.validateBase(txt);
    var st = SEC.conferirIntegridade(txt);
    if (st === 'falhou') { SEC.audit('importacao_recusada', 'hash de integridade não confere'); throw new Error('Falha de integridade: o arquivo foi alterado ou está corrompido (hash SHA-256 não confere). Importação recusada.'); }
    if (st === 'ausente' && /"formato"\s*:\s*"(axia|nomika)-pacote|<(axia|nomika)-pacote/.test(txt.slice(0, 600))) SEC._semHash = true;
    return true;
  };
  /* Limites estruturais de um pacote já lido */
  SEC.validarPacote = function (o) {
    var MAXL = 1500000, MAXC = 8 * 1024 * 1024, tot = 0;
    if (!o || typeof o !== 'object' || !o.tabelas) return o;
    Object.keys(o.tabelas).forEach(function (t) {
      var T = o.tabelas[t]; if (!T || !Array.isArray(T.colunas) || !Array.isArray(T.linhas)) throw new Error('Pacote rejeitado: estrutura inválida na tabela ' + t + '.');
      if (T.colunas.length > 200) throw new Error('Pacote rejeitado: colunas demais em ' + t + '.');
      T.colunas.forEach(function (c) { if (!/^[a-z0-9_]+$/i.test(String(c)) || /^(__proto__|constructor|prototype)$/i.test(c)) throw new Error('Pacote rejeitado: nome de coluna inválido (' + c + ').'); });
      tot += T.linhas.length; if (tot > MAXL) throw new Error('Pacote rejeitado: registros demais (limite ' + MAXL + ').');
      T.linhas.forEach(function (l) { if (!Array.isArray(l) || l.length > T.colunas.length + 1) throw new Error('Pacote rejeitado: linha inválida em ' + t + '.'); l.forEach(function (v) { if (typeof v === 'string' && v.length > MAXC) throw new Error('Pacote rejeitado: campo grande demais em ' + t + '.'); }); });
    });
    return o;
  };


  /* ---------- varredura de arquivos (módulo Segurança) ---------- */
  var SEV = { critico: 3, atencao: 2, info: 1 };
  var PADROES = [
    ['critico', /<\s*script\b/i, 'Contém marcação <script> (código executável embutido).'],
    ['critico', /<!DOCTYPE[^>]*\[|<!ENTITY/i, 'Declaração de entidade XML (DOCTYPE/ENTITY) — técnica de ataque XXE.'],
    ['critico', /<\s*(iframe|object|embed|applet|meta\s+http-equiv)\b/i, 'Contém elemento ativo (iframe/object/embed/meta refresh).'],
    ['critico', /\bon(?:error|load|click|mouseover|focus|toggle|begin)\s*=\s*["']?[^"'\s>]/i, 'Contém manipulador de evento embutido (onerror/onload/onclick…).'],
    ['critico', /(?:href|src|action|formaction|xlink:href)\s*=\s*["']?\s*(?:javascript|vbscript):/i, 'Contém link javascript:/vbscript:.'],
    ['critico', /data:\s*text\/html|data:\s*application\/(?:x-)?(?:javascript|msdownload)/i, 'Contém URI data: com HTML ou executável.'],
    ['critico', /"__b64"\s*:\s*"(?:TVq|f0VM|z\/rt|zvrv|UEsDB)/, 'Dado binário embutido com assinatura de executável/compactado (MZ, ELF, Mach-O, ZIP).'],
    ['critico', /\b(?:eval|Function|setTimeout|setInterval)\s*\(\s*["'`]|document\.cookie|\.innerHTML\s*=|new\s+XMLHttpRequest|\bfetch\s*\(/, 'Contém trecho de código JavaScript (eval/fetch/XHR/innerHTML).'],
    ['atencao', /\bhttps?:\/\/[^\s"'<>]+/i, 'Contém endereços externos (URLs). Verifique se são esperados.'],
    ['atencao', /\\u003c\s*script|&lt;\s*script|%3c\s*script/i, 'Contém marcação <script> codificada (possível tentativa de ofuscação).'],
    ['atencao', /\b(?:powershell|cmd\.exe|\/bin\/(?:ba)?sh|wscript|mshta|rundll32|certutil)\b/i, 'Menciona interpretadores de comando do sistema.'],
    ['atencao', /\.\.[\/\\]\.\.[\/\\]/, 'Contém sequência de travessia de diretórios (../../).']
  ];
  function achar(txt, nome) {
    var fs = [], seen = {};
    PADROES.forEach(function (p) { var m = p[1].exec(txt); if (m && !seen[p[2]]) { seen[p[2]] = 1; fs.push({ nivel: p[0], msg: p[2], trecho: String(m[0]).slice(0, 80) }); } });
    // fórmulas em planilha (injeção de fórmula ao abrir em Excel)
    var f = /"(?:=|\+|@|-)(?:cmd|HYPERLINK|DDE|IMPORTXML|WEBSERVICE)[^"]{0,60}"/i.exec(txt);
    if (f) fs.push({ nivel: 'atencao', msg: 'Contém células com fórmulas potencialmente perigosas (HYPERLINK/DDE/WEBSERVICE).', trecho: f[0].slice(0, 80) });
    return fs;
  }
  /** Varre um texto (JSON/XML) e devolve achados + situação do hash de integridade. */
  SEC.varrerTexto = function (txt, nome) {
    var fs = achar(txt, nome), st = SEC.conferirIntegridade(txt);
    if (st === 'falhou') fs.unshift({ nivel: 'critico', msg: 'O hash SHA-256 de integridade NÃO confere: o arquivo foi alterado depois de exportado.', trecho: '' });
    else if (st === 'ausente') fs.push({ nivel: 'atencao', msg: 'Arquivo sem hash de integridade (exportado por versão antiga ou por outro sistema).', trecho: '' });
    else fs.push({ nivel: 'info', msg: 'Hash de integridade SHA-256 conferido.', trecho: '' });
    try { var j = JSON.parse(txt.replace(/^﻿/, '')); if (j && j.tabelas) SEC.validarPacote(JSON.parse(JSON.stringify(j))); } catch (e) { if (/Pacote rejeitado/.test(e.message)) fs.push({ nivel: 'critico', msg: e.message, trecho: '' }); }
    return fs;
  };
  function nivelGeral(fs) { var n = 0; fs.forEach(function (f) { n = Math.max(n, SEV[f.nivel]); }); return n >= 3 ? 'critico' : n === 2 ? 'atencao' : 'ok'; }
  var MAGIC = [['MZ', 'Executável do Windows (PE)'], ['\x7fELF', 'Executável do Linux (ELF)'], ['\xcf\xfa\xed\xfe', 'Executável do macOS (Mach-O)'], ['\xca\xfe\xba\xbe', 'Executável/classe Java ou Mach-O universal'], ['PK\x03\x04', 'Arquivo compactado/ZIP/Office (não é um pacote do Valor-E)'], ['%PDF', 'Documento PDF (não é um pacote do Valor-E)'], ['#!', 'Script executável'], ['<!DOCTYPE html', 'Página HTML'], ['<html', 'Página HTML']];
  /** Varre um arquivo escolhido pelo usuário. Devolve Promise<{nome,tamanho,sha256,nivel,achados}> */
  SEC.varrerArquivo = function (f) {
    return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(new Uint8Array(fr.result)); }; fr.onerror = function () { rej(new Error('Falha ao ler o arquivo.')); }; fr.readAsArrayBuffer(f); }).then(function (u) {
      var fs = [], r = { nome: f.name, tamanho: f.size, sha256: SEC.sha256s(u) };
      if (f.size > SEC.MAX_IMPORT_BYTES) fs.push({ nivel: 'critico', msg: 'Arquivo acima do limite de ' + Math.round(SEC.MAX_IMPORT_BYTES / 1048576) + ' MiB.', trecho: '' });
      var cab = String.fromCharCode.apply(null, u.subarray(0, 16)), ext = (f.name.split('.').pop() || '').toLowerCase();
      var prot = new TextDecoder().decode(u.subarray(0, 9)) === MG_BKP;
      if (prot) { fs.push({ nivel: 'info', msg: 'Arquivo protegido (.vbak, AES-256-GCM): o conteúdo só pode ser varrido depois de aberto com a senha, na importação (a varredura roda automaticamente nesse momento).', trecho: '' }); r.achados = fs; r.nivel = 'ok'; return r; }
      if (cab.indexOf('SQLite format 3') === 0) {
        if (ext !== 'sqlite' && ext !== 'db') fs.push({ nivel: 'atencao', msg: 'Banco SQLite com extensão diferente de .sqlite/.db.', trecho: '' });
        try {
          var d = new DB.SQL.Database(u), txt = [], tb = d.exec("SELECT type, name, sql FROM sqlite_master");
          (tb[0] ? tb[0].values : []).forEach(function (v) {
            if (v[0] === 'trigger') fs.push({ nivel: 'critico', msg: 'O banco contém gatilho (TRIGGER) "' + v[1] + '" — pode executar comandos ao gravar dados.', trecho: String(v[2] || '').slice(0, 80) });
            if (v[0] === 'view') fs.push({ nivel: 'atencao', msg: 'O banco contém visão (VIEW) "' + v[1] + '".', trecho: '' });
            if (/^sec_/i.test(v[1])) fs.push({ nivel: 'atencao', msg: 'O banco traz tabelas de segurança (' + v[1] + '). Elas são ignoradas na restauração.', trecho: '' });
            /* sql-seguro: aspas duplas dobradas em nome de tabela vindo do próprio sqlite_master (identificador entre aspas) */
            if (v[0] === 'table' && !/^sqlite_/.test(v[1])) { var q = d.exec('SELECT * FROM "' + String(v[1]).replace(/"/g, '""') + '" LIMIT 20000'); if (q[0]) q[0].values.forEach(function (row) { row.forEach(function (c) { if (typeof c === 'string' && c.length > 3) txt.push(c); }); }); }
          });
          d.close();
          achar(txt.join('\n'), f.name).forEach(function (a) { a.msg = 'Dados do banco: ' + a.msg; fs.push(a); });
          fs.push({ nivel: 'info', msg: 'Estrutura SQLite lida em memória (nada foi gravado).', trecho: '' });
        } catch (e) { fs.push({ nivel: 'critico', msg: 'Banco SQLite ilegível ou corrompido.', trecho: '' }); }
      } else {
        var mg = null; MAGIC.forEach(function (m) { if (!mg && cab.toLowerCase().indexOf(m[0].toLowerCase()) === 0) mg = m[1]; });
        if (mg) fs.push({ nivel: 'critico', msg: 'O conteúdo é: ' + mg + '. Não é um arquivo de dados do Valor-E.', trecho: '' });
        else {
          var nul = false; for (var i = 0; i < Math.min(u.length, 10000); i++) if (u[i] === 0) { nul = true; break; }
          if (nul) fs.push({ nivel: 'critico', msg: 'Arquivo binário com extensão .' + ext + ' (bytes nulos): não é JSON/XML.', trecho: '' });
          else {
            var t = new TextDecoder().decode(u);
            if (ext !== 'json' && ext !== 'xml' && ext !== 'csv') fs.push({ nivel: 'atencao', msg: 'Extensão .' + ext + ' incomum para dados do Valor-E.', trecho: '' });
            fs = fs.concat(SEC.varrerTexto(t, f.name));
          }
        }
      }
      r.achados = fs; r.nivel = nivelGeral(fs); return r;
    });
  };
  /* A varredura também roda em TODA importação: crítico bloqueia; atenção avisa. */
  var validarBase = SEC.validateImportText;
  SEC.validateImportText = function (txt) {
    var fs = achar(txt, ''), crit = fs.filter(function (f) { return f.nivel === 'critico'; });
    if (crit.length) {
      SEC.audit('importacao_bloqueada', crit.map(function (f) { return f.msg; }).join(' | ').slice(0, 300));
      throw new Error('ALERTA DE SEGURANÇA — importação bloqueada: ' + crit[0].msg + (crit.length > 1 ? ' (+' + (crit.length - 1) + ' outro(s) achado(s); veja Mais ▸ Segurança)' : ''));
    }
    var at = fs.filter(function (f) { return f.nivel === 'atencao'; });
    if (at.length) SEC.audit('importacao_com_alerta', at.map(function (f) { return f.msg; }).join(' | ').slice(0, 300));
    return validarBase(txt);
  };
  var COR = { critico: ['#fdecea', '#b42318', 'bi-x-octagon-fill', 'CRÍTICO'], atencao: ['#fff6e0', '#a15c00', 'bi-exclamation-triangle-fill', 'ATENÇÃO'], info: ['#eaf4ff', '#0a58ca', 'bi-info-circle-fill', 'INFO'] };
  SEC.uiVarrer = function (inp) {
    var f = inp.files && inp.files[0]; if (!f) return; var box = document.getElementById('varrRes');
    box.innerHTML = '<div class="text-muted"><span class="spinner-border spinner-border-sm"></span> Varrendo ' + esc(f.name) + '…</div>';
    SEC.varrerArquivo(f).then(function (r) {
      SEC.audit('varredura', r.nome + ' → ' + r.nivel + ' (' + r.achados.length + ' achado(s))'); DB.sujo();
      var tit = { ok: ['#e7f6ec', '#146c43', 'bi-shield-check', 'Nenhuma ameaça encontrada'], atencao: ['#fff6e0', '#a15c00', 'bi-shield-exclamation', 'Arquivo com pontos de atenção'], critico: ['#fdecea', '#b42318', 'bi-shield-x', 'ARQUIVO PERIGOSO — não importe'] }[r.nivel];
      /* html-seguro: tit é tabela constante (cores, ícone, rótulo); nome e hash do arquivo são escapados por esc() */
      box.innerHTML = '<div style="background:' + tit[0] + ';color:' + tit[1] + ';border-radius:10px;padding:12px 14px;margin-bottom:10px"><b><i class="bi ' + tit[2] + '"></i> ' + tit[3] + '</b><div class="small">' + esc(r.nome) + ' · ' + Math.round(r.tamanho / 1024) + ' KiB<br>SHA-256: <code>' + esc(r.sha256) + '</code></div></div>' +
        r.achados.slice().sort(function (a, b) { return SEV[b.nivel] - SEV[a.nivel]; }).map(function (a) { var c = COR[a.nivel]; return '<div style="background:' + c[0] + ';border-left:4px solid ' + c[1] + ';padding:7px 10px;margin-bottom:6px;border-radius:6px"><span style="color:' + c[1] + ';font-weight:700;font-size:.75rem"><i class="bi ' + c[2] + '"></i> ' + c[3] + '</span> ' + esc(a.msg) + (a.trecho ? '<div class="small text-muted"><code>' + esc(a.trecho) + '</code></div>' : '') + '</div>'; }).join('');
    }, function (e) { box.innerHTML = '<div class="alert alert-danger">' + esc(MsgErro.texto(e)) + '</div>'; });
    inp.value = '';
  };
  function telaSeguranca() {
    var ev = []; try { ev = rawAll("SELECT em, usuario, acao, detalhe FROM sec_auditoria WHERE acao IN ('varredura','importacao_bloqueada','importacao_com_alerta','importacao_recusada','acesso_negado','login_falha') ORDER BY id DESC LIMIT 15"); } catch (e) {}
    var adm = SEC.pode('admin');
    return '<div class="pagina"><h1 class="h4 mb-3"><i class="bi bi-shield-check"></i> Segurança</h1>' +
      '<div class="cartao mb-3"><h2><i class="bi bi-search"></i> Varredura de arquivos antes de importar</h2><div class="corpo">' +
      '<p class="ajuda">Escolha um arquivo recebido de terceiros (.json, .xml, .sqlite, .csv). O Valor-E o analisa <b>sem importar nada</b>: verifica tipo real do arquivo, código embutido (script, iframe, manipuladores de evento, javascript:), XXE, executáveis escondidos, gatilhos em banco SQLite, URLs externas, fórmulas perigosas e o hash de integridade. Toda importação também passa por esta varredura automaticamente; achados <b>críticos bloqueiam</b> a importação.</p>' +
      '<input type="file" class="form-control mb-3" accept=".json,.xml,.sqlite,.db,.csv,.vbak,*/*" data-on-change="SEC.uiVarrer(this)"><div id="varrRes"></div></div></div>' +
      '<div class="cartao mb-3"><h2><i class="bi bi-journal-check"></i> Eventos de segurança recentes</h2><div class="corpo">' +
      (adm ? '<div class="d-flex flex-wrap gap-2 mb-2"><button class="btn btn-outline-success btn-sm" data-on-click="SEC.uiVerificarAuditoria()"><i class="bi bi-shield-check"></i> Verificar integridade da trilha</button><button class="btn btn-outline-secondary btn-sm" data-on-click="SEC.uiExportarAuditoria()"><i class="bi bi-filetype-csv"></i> Exportar trilha (.csv)</button></div>' : '') +
      '<div class="table-responsive"><table class="table table-sm small mb-0"><thead><tr><th>Quando</th><th>Usuário</th><th>Evento</th><th>Detalhe</th></tr></thead><tbody>' +
      (ev.length ? ev.map(function (a) { return '<tr><td class="text-nowrap">' + esc(String(a.em || '').replace('T', ' ').slice(0, 19)) + '</td><td>' + esc(a.usuario) + '</td><td>' + esc(a.acao) + '</td><td>' + esc(a.detalhe) + '</td></tr>'; }).join('') : '<tr><td colspan="4" class="text-muted">Nenhum evento registrado.</td></tr>') + '</tbody></table></div></div></div>' +
      (adm ? SEC.cartaoBase(esc) : '') + '</div>';
  }
  function telaAcesso() { return '<div class="pagina"><h1 class="h4 mb-3"><i class="bi bi-person-lock"></i> Controle de acesso</h1>' + SEC.cartaoAcesso(esc) + SEC.cartaoIntercambio(esc) + '</div>'; }

  /* ---------- ponte nativa: lista branca de operações e saneamento de nomes de arquivo ---------- */
  var EXT_OK = /\.(pdf|xml|json|csv|xlsx|pptx|docx|png|jpg|jpeg|svg|vbak|vkey|sqlite|db|txt|html|zip|bpmn)$/i;
  SEC.nomeSeguro = function (n) {
    n = String(n == null ? '' : n).split(/[\\/]/).pop().replace(/[\u0000-\u001f<>:"|?*\u007f]/g, '_').replace(/\.{2,}/g, '.').replace(/^[. ]+/, '').slice(0, 120);
    if (!n) n = 'arquivo';
    return EXT_OK.test(n) ? n : n + '.bin';
  };
  (function guardarPonte() {
    var hb = w.__maprisHost; if (!hb || typeof hb.invocar !== 'function' || hb._guardada) return;
    var orig = hb.invocar.bind(hb), OPS = { carregar: 1, gravar: 1, chave: 1, salvar: 1, usuario: 1, info: 1 };
    var g = function (op, dados) {
      if (!OPS[op]) { try { SEC.audit('ponte_bloqueada', String(op).slice(0, 30)); } catch (e) {} return ''; }
      if (op === 'salvar') {
        try { var o = JSON.parse(dados); if (typeof o.b64 !== 'string' || o.b64.length > 600e6) throw new Error('tamanho'); o.nome = SEC.nomeSeguro(o.nome); dados = JSON.stringify(o); }
        catch (e) { try { SEC.audit('ponte_bloqueada', 'salvar inválido'); } catch (x) {} return ''; }
      }
      return orig(op, dados);
    };
    try { hb.invocar = g; } catch (e) {}
    if (hb.invocar !== g) { try { w.__maprisHost = { invocar: g, _guardada: true }; } catch (e) {} }
    else { try { hb._guardada = true; } catch (e) {} }
  })();
  (function reg() {
    if (!w.Modulos) return setTimeout(reg, 15);
    Modulos.registrar('/acesso', { ativo: '', titulo: 'Controle de acesso', html: telaAcesso });
    Modulos.registrar('/seguranca', { ativo: '', titulo: 'Segurança', html: telaSeguranca });
  })();


  /* ---------- Abertura sem login: boas-vindas + "Entrar" ----------
     Aplicativo de desktop, offline e de uso individual: a proteção do acesso é a da conta do sistema operacional
     (e a cifragem dos dados usa a chave do sistema, que não depende de senha do Valor-E). O nome informado na
     abertura identifica o autor na trilha de auditoria. */
  SEC.gateLogin = function () {
    return new Promise(function (resolve) {
      preparar();
      var u = rawAll("SELECT * FROM sec_usuarios WHERE ativo = 1 ORDER BY (papel = 'admin') DESC, id LIMIT 1")[0];
      if (!u) {
        rawRun('INSERT INTO sec_usuarios (login, nome, papel, ver, ativo, criado_em) VALUES (?,?,?,?,1,?)', ['usuario', 'Usuário', 'admin', '{}', new Date().toISOString()]);
        u = rawAll("SELECT * FROM sec_usuarios WHERE login = 'usuario'")[0];
      } else if (u.papel !== 'admin') { rawRun("UPDATE sec_usuarios SET papel = 'admin' WHERE id = ?", [u.id]); u.papel = 'admin'; }
      var recarga = /^valore\.retomar:/.test(String(w.name || '')); if (recarga) w.name = ''; /* recarga interna (organização): não repete a boas-vindas */
      if ((recarga || retomarSessao())) { iniciarSessao(u, true); DB.sujo(); resolve(true); return; }
      usuarioSO().then(function (n) {
        form('Bem-vindo ao Valor-E', 'Gestão e realização estratégica, no seu computador, sem internet. Clique em <b>Entrar</b>. As ações ficam registradas na trilha de auditoria com o usuário da sessão do computador.',
          [], 'Entrar',
          function () {
            if (n !== u.nome) { rawRun('UPDATE sec_usuarios SET nome = ? WHERE id = ?', [n, u.id]); u.nome = n; }
            iniciarSessao(u); DB.sujo(); resolve();
          }, { semCancelar: true, z: 99995, tela: true });
      });
    });
  };
  SEC.lock = function () { /* sem bloqueio por senha: a proteção é a da sessão do sistema operacional */ };
  SEC.avisoContinuidade = function () {};
  SEC.blocoContinuidade = function () { return ''; };
  SEC.confirmarSenha = function () { return Promise.resolve(!!SEC.usuario); };

  /* ---------- pronto: banco aberto → prepara, loga, libera a aplicação ---------- */
  SEC.iniciarAcesso = function () { return SEC.gateLogin(); };
})(window);
