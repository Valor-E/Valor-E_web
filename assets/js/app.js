/* app.js — inicialização */
(function (w) {
  'use strict';
  var avisou = false;
  DB.erroGravar = function (m) { if (avisou) return; avisou = true; alert('Não foi possível gravar os dados no disco: ' + m + '\nExporte um backup pelo menu "Mais" assim que possível.'); };
  /* Instalação nova sobre dados existentes: pergunta se mantém os dados (atualizar) ou apaga tudo. O instalador do Windows já faz essa pergunta e deixa um selo (instalador.flag). */
  var BUILD = 'civil-20261222030500';
  function cfgGet(k) { try { var r = DB.one('SELECT valor FROM config WHERE chave = ?', [k]); return r ? r.valor : null; } catch (e) { return null; } }
  function cfgSet(k, v) { try { DB.run('INSERT OR REPLACE INTO config (chave, valor) VALUES (?, ?)', [k, v]); } catch (e) { /* sem config */ } }
  function temDados() {
    var t = 0;
    ['processos', 'macroprocessos', 'indicadores', 'projetos', 'pg_org_nos', 'objetivos', 'capacidades'].forEach(function (n) { try { t += DB.one('SELECT COUNT(*) AS n FROM ' + DB.ident(n)).n; } catch (e) { /* tabela ausente */ } });
    return t > 0;
  }
  function lerSelo() {
    return (w.fetch ? fetch('instalador.flag', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }) : Promise.resolve('')).then(function (t) { return String(t || '').trim(); }, function () { return ''; });
  }
  function apagarTudo() {
    var d = DB.db;
    try { d.run('PRAGMA foreign_keys = OFF'); } catch (e) { /* ignora */ }
    var res = d.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
    /* sql-seguro: nomes de tabelas vindos do próprio sqlite_master */
    ((res[0] && res[0].values) || []).forEach(function (r) { if (/^sec_/.test(r[0])) return; try { d.run('DELETE FROM "' + r[0] + '"'); } catch (e) { /* tabela protegida */ } });
    try { d.run('DELETE FROM sqlite_sequence'); } catch (e) { /* sem sequência */ }
    cfgSet('build_instalado', BUILD);
    DB.sujo();
    return DB.flush();
  }
  function perguntaInstalacao() {
    return new Promise(function (ok) {
      var f = document.createElement('div');
      f.setAttribute('style', 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:99999;display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif');
      f.innerHTML = '<div role="dialog" aria-modal="true" style="background:#fff;color:#1f2937;max-width:520px;width:92%;border-radius:12px;padding:24px;box-shadow:0 20px 50px rgba(0,0,0,.35)">' +
        '<h2 style="margin:0 0 8px;font-size:20px">Instalação anterior encontrada</h2>' +
        '<p style="margin:0 0 16px;line-height:1.45">Já existem dados cadastrados neste computador. O que deseja fazer com esta nova instalação?</p>' +
        '<button type="button" id="inst_atual" style="display:block;width:100%;text-align:left;padding:12px 14px;margin-bottom:10px;border:2px solid #0a6fc2;background:#eaf3fc;border-radius:8px;cursor:pointer"><b>Atualizar</b><br><small>Mantém todos os dados já cadastrados.</small></button>' +
        '<button type="button" id="inst_apagar" style="display:block;width:100%;text-align:left;padding:12px 14px;border:2px solid #b71c1c;background:#fdecea;border-radius:8px;cursor:pointer"><b>Apagar tudo e começar do zero</b><br><small>Todos os dados cadastrados na instalação anterior serão apagados. Não é possível desfazer.</small></button></div>';
      document.body.appendChild(f);
      f.querySelector('#inst_atual').addEventListener('click', function () { f.remove(); ok(false); });
      f.querySelector('#inst_apagar').addEventListener('click', function () {
        if (!confirm('Apagar TODOS os dados cadastrados na instalação anterior?\nEsta ação não pode ser desfeita.')) return;
        f.remove(); ok(true);
      });
    });
  }
  function verificarInstalacao() {
    var ant = cfgGet('build_instalado');
    if (ant === BUILD) return Promise.resolve();
    return lerSelo().then(function (selo) {
      var visto = cfgGet('instalador_selo');
      if (selo && selo !== visto) { cfgSet('instalador_selo', selo); cfgSet('build_instalado', BUILD); DB.sujo(); return DB.flush(); }   /* o instalador já perguntou */
      if (!temDados()) { cfgSet('build_instalado', BUILD); DB.sujo(); return DB.flush(); }
      return perguntaInstalacao().then(function (apagar) {
        if (apagar) return apagarTudo().then(function () { location.reload(); return new Promise(function () { /* recarrega */ }); });
        cfgSet('build_instalado', BUILD); DB.sujo(); return DB.flush();
      });
    });
  }
  DB.iniciar().then(function () {
    return window.SEC ? SEC.gateLogin() : null;
  }).then(function () {
    return verificarInstalacao();
  }).then(function () {
    if (window.SEC) { SEC.installActivityWatchers(); SEC.touch(); SEC.audit('inicio', 'aplicativo'); }
    Rota();
  }).catch(function (e) {
    try { console.error('[ERR-BANCO]', e); } catch (x) { /* sem console */ }
    document.getElementById('raiz').innerHTML = '<div style="padding:40px;font-family:sans-serif;color:#b71c1c"><h3>Não foi possível abrir o banco de dados</h3><pre style="white-space:pre-wrap">' + 'Verifique se o arquivo de dados foi alterado ou se há espaço em disco. Se o problema continuar, restaure um ponto de restauração ou entre em contato com o suporte.' + '\n\n' + String(navigator.userAgent).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</pre></div>';
  });
})(window);
