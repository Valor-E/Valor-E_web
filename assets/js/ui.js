/* ui.js — telas do AXIA (porte de layout.php, index.php, riscos.php, alertas.php, planos.php, relatorio.php, config.php, metodo.php, risco.php)
 * Rotas por hash: #/ (painel), #/alertas, #/riscos, #/risco?id=N, #/planos, #/relatorio, #/config, #/metodo */
(function (w) {
  'use strict';
  var h = E.esc, NIVEIS = E.NIVEIS, APP_NOME = 'Valor-E', APP_VERSAO = "Release 11/2026", APP_SLOGAN = 'Gestão e Realização Estratégica';
  w.APP_VERSAO = APP_VERSAO; w.APP_SLOGAN = APP_SLOGAN;

  function logoSvg() { return '<img src="assets/icon.png" width="36" height="36" alt="Valor-E" style="display:block;border-radius:8px">'; }
  function nvBadge(n) { return n ? '<span class="nv ' + h(String(n).replace(/ /g, '-')) + '">' + h(n) + '</span>' : '<span class="nv nd">—</span>'; }
  function trunc(t, n) { t = String(t == null ? '' : t); var a = Array.from(t); return a.length > n ? a.slice(0, n - 1).join('') + '…' : t; }
  function enc(s) { return encodeURIComponent(s); }
  function nl2br(s) { return h(s).replace(/\n/g, '<br>'); }
  function dBr(x) { return x ? E.dataBr(x) : '—'; }
  function opts(lista, sel, vazio) { return (vazio ? '<option value="">' + vazio + '</option>' : '') + lista.map(function (v) { return '<option' + (v === sel ? ' selected' : '') + '>' + h(v) + '</option>'; }).join(''); }
  function ambOpts(sel, vazio) { return '<option value="">' + vazio + '</option>' + E.ambientesLista().map(function (a) { return '<option value="' + h(a.ambiente) + '"' + (a.ambiente === sel ? ' selected' : '') + '>' + h(a.ambiente) + ' (' + a.n + ')</option>'; }).join(''); }

  function heat(m) {
    var o = '<div class="heatw"><div class="ylab"><span>Probabilidade</span></div><div class="yt">';
    for (var p = 5; p >= 1; p--) o += '<i>' + p + '</i>';
    o += '</div><div class="heat">';
    for (p = 5; p >= 1; p--) for (var i = 1; i <= 5; i++) {
      var n = E.matrizIndice(p, i).nivel, q = (m[p] && m[p][i]) || 0;
      o += '<div class="c ' + h(n.replace(/ /g, '-')) + (q ? '' : ' vz') + '" title="Probabilidade ' + p + ' × Impacto ' + i + ' = ' + (p * i) + ' (' + h(n) + ') — ' + q + ' risco(s)"><small>' + (p * i) + '</small>' + (q ? '<b class="n">' + q + '</b>' : '') + '</div>';
    }
    o += '</div><div></div><div></div><div class="xt">';
    for (i = 1; i <= 5; i++) o += '<i>' + i + '</i>';
    o += '</div><div></div><div></div><div class="xlab">Impacto</div></div><div class="heat-leg">';
    NIVEIS.forEach(function (n) { o += '<span><i style="background:' + E.COR_NIVEL[n] + '"></i>' + n + '</span>'; });
    return o + '</div>';
  }

  // ---------- navegação ----------
  /* eslint-disable-next-line security/detect-possible-timing-attacks -- comparação de rota (location.hash), não de segredo */
  var Nav = w.Nav = { q: function () { return parse().q; }, atual: '', ir: function (hash) { if (location.hash === hash) rota(); else location.hash = hash; } };
  function parse() {
    var s = location.hash.replace(/^#/, '') || '/', i = s.indexOf('?'), p = i < 0 ? s : s.slice(0, i), q = {};
    if (i >= 0) s.slice(i + 1).split('&').forEach(function (kv) { if (!kv) return; var j = kv.indexOf('='); var k = decodeURIComponent(j < 0 ? kv : kv.slice(0, j)); q[k] = j < 0 ? '' : decodeURIComponent(kv.slice(j + 1).replace(/\+/g, ' ')); });
    return { rota: p, q: q };
  }
  function qs(o) { var a = []; Object.keys(o).forEach(function (k) { if (o[k] !== '' && o[k] != null) a.push(enc(k) + '=' + enc(o[k])); }); return a.length ? '?' + a.join('&') : ''; }
  // filtros (substitui <form method=get>)
  Nav.f = function (form) {
    var o = {}; new FormData(form).forEach(function (v, k) { o[k] = v; });
    var r = parse(); if (SUB_RISCOS[r.rota.replace(/^\//, '')] || /^\/(riscos|alertas|planos|relatorio|painelrisco)$/.test(r.rota)) ['processo', 'projeto', 'plano'].forEach(function (k) { if (!o[k] && r.q[k]) o[k] = r.q[k]; });
    Nav.ir('#' + r.rota + qs(o));
  };
  w.addEventListener('submit', function (e) { if (e.target.classList && e.target.classList.contains('filtros')) { e.preventDefault(); Nav.f(e.target); } });

  // ---------- estrutura ----------
  function topo(ativo) {
    var s = E.alertasSelo(), n = s.critico + s.atencao;
    function a(k, href, ic, txt, extra) { return '<a href="' + href + '" class="' + (ativo === k ? 'ativo' : '') + '"><i class="bi ' + ic + '"></i> ' + txt + (extra || '') + '</a>'; }
    window.MAPRIS_SELO = s;
    return '<div class="topbar no-print"><a class="marca" href="#/">' + logoSvg() + ' <span class="marca-txt"><span class="nm">Valor<b class="e">-E</b></span><small title="' + APP_SLOGAN + '">' + APP_SLOGAN + '</small></span></a><nav class="nav-app">' +
      a('painel', '#/', 'bi-house-door', 'Painel') +
      a('identidade', '#/identidade', 'bi-buildings', 'Organização') + a('cva', '#/cva', 'bi-bezier2', 'CVA') + a('processos', '#/processos', 'bi-diagram-3', 'Processos') + a('mapa', '#/estrategia', 'bi-diagram-2', 'Planejamento Estratégico') + 
      a('valor', '#/valor', 'bi-bullseye', 'Valor Estratégico') +
      '' +
      '</nav><div class="d-flex align-items-center gap-2 ms-auto me-2">' + '' + '</div><div class="dropdown"><button class="btn btn-outline-light btn-sm dropdown-toggle" data-bs-toggle="dropdown" data-bs-boundary="viewport"><i class="bi bi-gear"></i> Mais</button><ul class="dropdown-menu dropdown-menu-end">' +
            '<li><a class="dropdown-item" href="#/painelrisco"><i class="bi bi-speedometer2"></i> Painel de riscos</a></li>' +
            '<li><a class="dropdown-item" href="#/lista-indicadores"><i class="bi bi-list-check"></i> Lista de indicadores</a></li>' +
      '<li><a class="dropdown-item" href="#/excelencia"><i class="bi bi-award"></i> Autoavaliação da excelência da gestão</a></li><li><a class="dropdown-item" href="#/guia"><i class="bi bi-book"></i> Guia do Usuário</a></li><li><hr class="dropdown-divider"></li>' +
      '<li><a class="dropdown-item" href="#/dados"><i class="bi bi-arrow-left-right"></i> Exportar / importar tudo</a></li>' +
      '<li><a class="dropdown-item" href="#/acesso"><i class="bi bi-person-lock"></i> Controle de acesso</a></li>' +
      '<li><a class="dropdown-item" href="#/seguranca"><i class="bi bi-shield-check"></i> Segurança (varredura de arquivos)</a></li><li><a class="dropdown-item" href="#/autenticidade"><i class="bi bi-patch-check"></i> Autenticidade (assinatura digital)</a></li><li><hr class="dropdown-divider"></li>' +
      '<li><a class="dropdown-item" href="#/config"><i class="bi bi-sliders"></i> Parâmetros de risco (apetite e prazos)</a></li>' +
      '</ul></div><input type="file" id="imp" accept=".xml,.json,.vbak" hidden></div>';
  }
  var RODAPE = '<footer class="rodape-app no-print"><span class="me-2">Valor-E ' + APP_VERSAO + '</span> · Desenvolvido por Angelo Christófaro - Contato e suporte: <a href="mailto:angelo.christofaro@gmail.com">angelo.christofaro@gmail.com</a> · <a href="#" data-on-click="limparBase();return false">Limpar todos os dados</a></footer>';
  var MODAL_INICIO = '<div class="modal fade" id="mInicio" tabindex="-1"><div class="modal-dialog modal-dialog-centered"><div class="modal-content"><div class="modal-header" style="background:#fdecea"><h5 class="modal-title text-danger"><i class="bi bi-bell-fill"></i> Antes de começar</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div><div class="modal-body" id="mInicioCorpo"></div><div class="modal-footer"><button class="btn btn-outline-secondary" data-bs-dismiss="modal">Depois</button><a class="btn btn-danger" href="#/alertas">Ver alertas e agir</a></div></div></div></div>';
  var tituloBase = { '/folha': 'Folha de dados', '/diagrama': 'Fluxo do processo', '/impfolha': 'Folha de dados — impressão', '/processos': 'Processos', '/projetos': 'Iniciativas', '/projeto': 'Projeto', '/processo': 'Processo', '/mapa': 'Mapa do processo', '/relmapa': 'Relatório do mapa', '/': 'Painel', '/alertas': 'Alertas', '/riscos': 'Riscos', '/planos': 'Planos de ação', '/relatorio': 'Relatório', '/config': 'Apetite e prazos de revisão', '/dados': 'Exportar e importar', '/metodo': 'Metodologia', '/risco': 'Risco' };
  var inicioMostrado = false;

  /** Submenu do módulo de Riscos: Riscos · Alertas · Planos de ação · Relatório. */
  var SUB_RISCOS = { painelrisco: ['#/painelrisco', 'bi-speedometer2', 'Painel de riscos'], riscos: ['#/riscos', 'bi-exclamation-triangle', 'Riscos'], alertas: ['#/alertas', 'bi-bell', 'Alertas'], planos: ['#/planos', 'bi-list-check', 'Planos de ação'], relatorio: ['#/relatorio', 'bi-file-earmark-text', 'Relatório'] };
  /** Contexto do módulo de riscos: os riscos pertencem a um processo, projeto ou plano de ação (vínculo). */
  function ctxRisco(q) {
    q = q || {}; var id, r;
    if ((id = parseInt(q.processo, 10)) && (r = DB.one('SELECT id, nome FROM processos WHERE id = ?', [id]))) return { tipo: 'processo', id: id, nome: r.nome, rotulo: 'Processo', param: 'processo=' + id, voltar: '#/folha?id=' + id, aba: 'processos' };
    if ((id = parseInt(q.projeto, 10)) && (r = DB.one('SELECT id, nome FROM projetos WHERE id = ?', [id]))) return { tipo: 'projeto', id: id, nome: r.nome, rotulo: 'Projeto', param: 'projeto=' + id, voltar: '#/projeto?id=' + id, aba: 'projetos' };
    if ((id = parseInt(q.plano, 10)) && (r = DB.one('SELECT id, nome FROM planos_acao WHERE id = ?', [id]))) return { tipo: 'plano', id: id, nome: r.nome, rotulo: 'Plano de ação', param: 'plano=' + id, voltar: '#/plano-acao?id=' + id, aba: 'projetos' };
    return null;
  }
  function subRiscos(k) {
    var c = ctxRisco(Nav.q()), ps = c ? '?' + c.param : '';
    return '<div class="subnav no-print"><div class="subnav-in">' + (c ? '<a href="' + c.voltar + '" title="Voltar"><i class="bi bi-arrow-left"></i> ' + h(c.rotulo) + ': ' + h(c.nome) + '</a><span style="opacity:.4">|</span>' : '') +
      Object.keys(SUB_RISCOS).map(function (x) { var v = SUB_RISCOS[x]; return '<a href="' + v[0] + ps + '" class="' + (k === x ? 'ativo' : '') + '"><i class="bi ' + v[1] + '"></i> ' + v[2] + '</a>'; }).join('') + '</div></div>';
  }
  function moldura(ativo, titulo, corpo) {
    var topAtivo = ativo, subk = SUB_RISCOS[ativo] ? ativo : '';
    if (subk) { var cr = ctxRisco(Nav.q()); topAtivo = cr ? cr.aba : ''; corpo = subRiscos(subk) + corpo; }
    ativo = topAtivo;
    // limpa restos de janelas modais (fundo escurecido) de uma tela anterior
    Array.prototype.forEach.call(document.querySelectorAll('.modal-backdrop'), function (x) { x.remove(); });
    document.body.classList.remove('modal-open'); document.body.style.removeProperty('overflow'); document.body.style.removeProperty('padding-right');
    var mr = document.getElementById('mRev'); if (mr) mr.remove();
    Array.prototype.forEach.call(document.querySelectorAll('#mdlw, #mdl, body > .modal'), function (x) { x.remove(); });
    /* html-seguro: topo(): links e rótulos literais; contagens numéricas do selo */
    document.getElementById('raiz').innerHTML = topo(ativo) + corpo + MODAL_INICIO + RODAPE;
    var s = window.MAPRIS_SELO, n = s.critico + s.atencao;
    document.title = (n > 0 ? '(' + n + ') ' : '') + titulo + ' — ' + APP_NOME;
    var imp = document.getElementById('imp');
    imp.addEventListener('change', function (e) { var f = e.target.files[0]; if (f) Acoes.importar(f); imp.value = ''; });
    var r = parse().rota;
    if (!inicioMostrado && s.critico > 0 && r !== '/alertas' && r !== '/risco') {
      inicioMostrado = true;
      /* html-seguro: contagens numéricas de alertas */
      document.getElementById('mInicioCorpo').innerHTML = '<p class="mb-2"><b>' + s.critico + ' alerta(s) crítico(s)</b>' + (s.atencao ? ' e ' + s.atencao + ' de atenção' : '') + ' exigem ação em ' + s.riscos_com_alerta + ' risco(s).</p><p class="mb-0 ajuda">Risco gerenciado é risco acompanhado: planos atrasados, revisões vencidas e riscos acima do apetite não resolvem sozinhos.</p>';
      new bootstrap.Modal(document.getElementById('mInicio')).show();
    }
    window.scrollTo(0, 0);
  }

  // ---------- ações globais ----------
  function nomeArq(s) { return String(s).replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'riscos'; }
  var Acoes = w.Acoes = {
    pdfRiscos: function (a) { pdfRiscos(a); },
    altRisco: function (id) { if (E.riscoAlternarAtivo(id) !== false) Nav.ir(location.hash || '#/riscos'); },
    expXml: function (amb, id) { Pacote.saida('valore-' + nomeArq(amb || 'riscos') + '.xml', E.riscosParaXml(E.riscosCompletos(amb, id)), 'application/xml'); },
    expJson: function () { if (w.SEC && !SEC.tentar('editor')) return; if (w.Pontos) Pontos.copiaExterna(); Pacote.saida('valore-backup-' + E.hoje() + '.json', E.backupJson(), 'application/json'); },
    expBanco: function () {
      if (w.SEC && !SEC.tentar('admin')) return;
      if (w.Pontos) Pontos.copiaExterna();
      DB.flush().then(function () {
        var u = DB.exportarBytes(), s = '', n = 0x8000; for (var i = 0; i < u.length; i += n) s += String.fromCharCode.apply(null, u.subarray(i, i + n));
        // o banco contém usuários e trilha desta instalação: sai sem eles, protegido por senha (ou em claro só por decisão do Administrador)
        var limpo = new DB.SQL.Database(u); try { limpo.run('DROP TABLE IF EXISTS sec_usuarios'); limpo.run('DROP TABLE IF EXISTS sec_auditoria'); limpo.run('DROP TABLE IF EXISTS sec_acesso'); limpo.run('DROP TABLE IF EXISTS sec_retomada'); limpo.run('VACUUM'); u = limpo.export(); } catch (e) { } limpo.close();
        if (w.SEC && SEC.exportarDados) SEC.exportarDados('valore-' + E.hoje() + '.sqlite', u, 'application/x-sqlite3').then(function (ok) { if (ok) SEC.audit('exportar', 'sqlite'); });
        else Mapris.baixarBin('valore-' + E.hoje() + '.sqlite', btoa(s), 'application/x-sqlite3');
      });
    },
    importar: function (f, destOk) {
      if (w.SEC && SEC.ehProtegido(f)) { SEC.desproteger(f).then(function (f2) { Acoes.importar(f2); }, function (e) { if (e && e.message !== 'cancelado') alert(MsgErro.texto(e)); }); return; }
      if (!destOk && w.Org && Org.comDestino) { Org.comDestino(function () { Acoes.importar(f, true); }); return; }
      if (w.SEC && !SEC.tentar('editor')) return;
      new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(String(fr.result)); }; fr.onerror = function () { rej(new Error('Arquivo inválido')); }; fr.readAsText(f); }).then(function (txt) {
        if (w.FolhaImp && FolhaImp.ehFolha(txt)) return FolhaImp.importarGenerico(f).then(function (id) { Nav.ir('#/folha?id=' + id); rota(); });   // folha de dados (XML/JSON) ou diagrama BPMN
        var pk = Pacote.importarTexto(txt, 'mesclar');
        if (pk) { alert('Importação concluída (mesclar).\n' + Pacote.resumo(pk)); Nav.ir('#/'); rota(); return; }
        var xml = /\.xml$/i.test(f.name) || txt.trimStart().charAt(0) === '<', lista = null, cens = null;
        if (xml) { lista = E.riscosDeXml(txt); }
        else {
          var j = JSON.parse(txt);
          if (j.formato === 'mapris-backup') { lista = Array.isArray(j.riscos) ? j.riscos : []; }
          else if (j.formato === 'mapris-riscos') lista = Array.isArray(j.riscos) ? j.riscos : [];
          else throw new Error('Arquivo não reconhecido (esperado backup ou exportação do Valor-E).');
        }
        var msg = [], av = [];
        if (lista && lista.length) { var r = E.importarLista(lista); msg.push(r.importados + ' risco(s) novo(s) e ' + (r.atualizados || 0) + ' atualizado(s).'); av = av.concat(r.erros); }
        alert(msg.join('\n') + (av.length ? '\n\nAvisos:\n' + av.join('\n') : ''));
        Nav.ir('#/riscos'); rota();
        return;
      }).catch(function (e) { alert(e && e.message && !/JSON/.test(e.message) ? MsgErro.texto(e, 'Arquivo inválido') : 'Arquivo inválido'); });
    },
    dup: function (id) { Mapris.api('duplicar', { id: id }).then(function (r) { if (r.ok) rota(); else alert(r.erro); }); },
    del: function (id, nome) { if (!confirm('Excluir o risco "' + nome + '"? Esta ação não pode ser desfeita.')) return; Mapris.api('excluir', { id: id }).then(function (r) { if (r.ok) rota(); else alert(r.erro); }); },
    concluir: function (id) { Mapris.api('plano_status', { plano: id, status: 'Concluído' }).then(function (r) { if (r.ok) rota(); else alert(r.erro); }); },
    reprogramar: function (id) {
      var v = prompt('Novo prazo (dd/mm/aaaa):'); if (v === null) return;
      var iso = Mapris.brToIso(v); if (!iso) { alert('Data inválida. Use dd/mm/aaaa.'); return; }
      Mapris.api('plano_prazo', { plano: id, prazo: iso }).then(function (r) { if (r.ok) rota(); else alert(r.erro); });
    },
    revisar: function (id, nome) { Mapris.revisar(id, nome, function () { rota(); }); },
    planoMudar: function (id, el) { Mapris.api('plano_status', { plano: id, status: el.value }).then(function (r) { if (!r.ok) alert(r.erro); else el.style.background = '#eceff1'; }); },
    gravarConfig: function () {
      var d = {}; ['apetite', 'antecedencia', 'monit_dias', 'rev_Extremo', 'rev_Alto', 'rev_Médio', 'rev_Baixo', 'rev_Muito Baixo'].forEach(function (k) { var e = document.getElementById('c_' + k); if (e) d[k] = e.value; });
      Mapris.api('config_salvar', d).then(function (r) { document.getElementById('msg').textContent = r.ok ? 'Parâmetros salvos. Os alertas já refletem a nova configuração.' : (r.erro || 'Erro'); });
    }
  };

  // ---------- telas ----------
  var ICO_SEV = { critico: 'bi-exclamation-octagon-fill', atencao: 'bi-exclamation-triangle-fill', aviso: 'bi-info-circle-fill' };
  var CL = { 'Extremo': 'e', 'Alto': 'a', 'Médio': 'm', 'Baixo': 'b', 'Muito Baixo': 'mb' };

  function telaPainel(q) {
    var amb = (q.ambiente || '').trim(), P = E.painelDados(amb), AL = E.alertasTodos(amb), AC = E.alertasContagem(AL), apet = E.config().apetite, acima = 0;
    (amb ? DB.all('SELECT nivel_res, nivel_medio FROM riscos WHERE ambiente = ?', [amb]) : DB.all('SELECT nivel_res, nivel_medio FROM riscos')).forEach(function (x) { var n = x.nivel_res || x.nivel_medio; if (n && E.nivelOrdem(n) > E.nivelOrdem(apet)) acima++; });
    var rv = {}; AL.forEach(function (a) { if (a.cod === 'REVISAO_VENCIDA') rv[a.risco_id] = 1; }); var revV = Object.keys(rv).length;
    var c = '<div class="pagina"><form class="filtros"><div><label>Ambiente de análise</label><select name="ambiente" class="form-select" data-on-change="Nav.f(this.form)">' + ambOpts(amb, 'Todos os ambientes') + '</select></div></form>';
    if (P.total === 0) {
      c += '<div class="cartao"><div class="vazio"><div style="width:64px;margin:0 auto 8px">' + logoSvg() + '</div><h4 style="color:var(--verde-esc)">Bem-vindo ao Valor-E</h4><p class="mb-3">Nenhum risco cadastrado' + (amb ? ' neste ambiente' : '') + ' ainda.<br>Informe o ambiente de análise (processo, unidade ou qualquer outro), descreva o evento de risco, as causas e os controles.<br>A partir daí o Valor-E acompanha prazos, revisões e o apetite ao risco, e cobra você quando algo sair do trilho.</p><a class="btn btn-success" href="#/risco' + qs({ ambiente: amb }) + '"><i class="bi bi-plus-lg"></i> Cadastrar o primeiro risco</a></div></div>';
      return c + '</div>';
    }
    var top = AL.filter(function (a) { return a.sev !== 'aviso'; }).slice(0, 5);
    c += '<div class="cartao mb-3 ' + (AC.critico ? 'central-crit' : '') + '"><h2><i class="bi bi-bell-fill"></i> Central de atenção <span class="sp"></span><a class="btn btn-sm btn-outline-success" href="#/alertas' + qs({ ambiente: amb }) + '">Ver todos (' + (AC.critico + AC.atencao + AC.aviso) + ')</a></h2><div class="corpo">';
    if (!top.length) c += '<div class="ok-alerta"><i class="bi bi-shield-check"></i> Nenhum alerta crítico ou de atenção. Continue revisando e monitorando.</div>';
    else {
      c += '<div class="mb-2"><b>' + AC.critico + '</b> crítico(s) · <b>' + AC.atencao + '</b> de atenção · <b>' + AC.aviso + '</b> aviso(s) — em <b>' + AC.riscos_com_alerta + '</b> risco(s). Isto exige uma decisão sua hoje:</div><div class="lista-alertas">';
      top.forEach(function (a) { c += '<a class="alerta ' + a.sev + ' comp" href="#/risco?id=' + a.risco_id + '"><div class="ic"><i class="bi ' + ICO_SEV[a.sev] + '"></i></div><div class="tx"><div class="ti">' + h(a.titulo) + '</div><div class="ri">' + h(a.risco) + ' · ' + h(a.ambiente) + '</div></div></a>'; });
      c += '</div>';
    }
    c += '</div></div><div class="kpi"><div class="k"><div class="v">' + P.total + '</div><div class="t">Riscos</div></div>' +
      '<div class="k ' + (acima ? 'e' : 'b') + '"><div class="v">' + acima + '</div><div class="t">Acima do apetite (' + h(apet) + ')</div></div>' +
      '<div class="k ' + (revV ? 'a' : 'b') + '"><div class="v">' + revV + '</div><div class="t">Revisões vencidas</div></div>';
    NIVEIS.slice().reverse().forEach(function (n) { c += '<div class="k ' + CL[n] + '"><div class="v">' + P.niveis[n] + '</div><div class="t">' + n + '</div></div>'; });
    c += '<div class="k"><div class="v">' + (P.planos.total - P.planos.conc) + '</div><div class="t">Planos em aberto</div></div><div class="k ' + (P.planos.atrasados ? 'e' : '') + '"><div class="v">' + P.planos.atrasados + '</div><div class="t">Planos atrasados</div></div></div>';
    c += '<div class="grade g2"><div class="cartao"><h2><i class="bi bi-grid-3x3-gap"></i> Matriz de risco inerente</h2><div class="corpo">' + heat(P.matriz_inerente) + '</div></div><div class="cartao"><h2><i class="bi bi-shield-check"></i> Matriz de risco residual <span class="ajuda">(após controles)</span></h2><div class="corpo">' + heat(P.matriz_residual) + '</div></div></div>';
    var mx = Math.max(1, P.total);
    c += '<div class="grade g2 mt-3"><div class="cartao"><h2><i class="bi bi-bar-chart"></i> Riscos por nível — inerente × residual</h2><div class="corpo">';
    NIVEIS.slice().reverse().forEach(function (n) {
      c += '<div class="barra"><div class="r">' + nvBadge(n) + '</div><div class="b" title="Inerente: ' + P.niveis[n] + '"><span style="width:' + (100 * P.niveis[n] / mx) + '%;background:' + E.COR_NIVEL[n] + '"></span></div><div class="n">' + P.niveis[n] + '</div></div>' +
        '<div class="barra"><div class="r ajuda">&nbsp;&nbsp;residual</div><div class="b" title="Residual: ' + P.niveis_res[n] + '"><span style="width:' + (100 * P.niveis_res[n] / mx) + '%;background:' + E.COR_NIVEL[n] + ';opacity:.55"></span></div><div class="n">' + P.niveis_res[n] + '</div></div>';
    });
    c += '</div></div><div class="cartao"><h2><i class="bi bi-diagram-2"></i> Por categoria e por ambiente</h2><div class="corpo"><div class="lbl">Categorias</div>';
    P.categorias.slice(0, 8).forEach(function (x) { c += '<div class="barra"><div class="r" title="' + h(x[0]) + '">' + h(x[0]) + '</div><div class="b"><span style="width:' + (100 * x[1] / P.total) + '%"></span></div><div class="n">' + x[1] + '</div></div>'; });
    if (!amb && P.ambientes.length) {
      c += '<div class="lbl mt-3">Ambientes de análise</div>';
      P.ambientes.slice(0, 8).forEach(function (x) { c += '<div class="barra"><div class="r" title="' + h(x[0]) + '"><a href="#/' + qs({ ambiente: x[0] }) + '" class="text-decoration-none">' + h(x[0]) + '</a></div><div class="b"><span style="width:' + (100 * x[1] / P.total) + '%"></span></div><div class="n">' + x[1] + '</div></div>'; });
    }
    c += '</div></div></div><div class="grade g2 mt-3"><div class="cartao"><h2><i class="bi bi-fire"></i> Riscos mais críticos</h2><table class="tabela"><thead><tr><th>Risco</th><th>Ambiente</th><th>Inerente</th><th>Residual</th></tr></thead><tbody>';
    P.top.forEach(function (r) { c += '<tr><td><a class="text-decoration-none fw-semibold" href="#/risco?id=' + r.id + '">' + h(r.nome) + '</a></td><td class="ajuda">' + h(r.ambiente) + '</td><td>' + nvBadge(r.nivel_medio) + '</td><td>' + nvBadge(r.nivel_res) + '</td></tr>'; });
    c += '</tbody></table></div><div class="cartao"><h2><i class="bi bi-list-check"></i> Próximos planos de ação</h2>';
    if (!P.planos_proximos.length) c += '<div class="vazio" style="padding:26px">Nenhum plano em aberto.</div>';
    else {
      c += '<table class="tabela"><thead><tr><th>Plano</th><th>Risco</th><th>Prazo</th><th>Status</th></tr></thead><tbody>';
      P.planos_proximos.forEach(function (p) { var atr = p.prazo && p.prazo < E.hoje(); c += '<tr><td>' + h(trunc(p.descricao, 60)) + '</td><td class="ajuda"><a href="#/risco?id=' + p.risco_id + '">' + h(trunc(p.risco_nome, 36)) + '</a></td><td class="' + (atr ? 'text-danger fw-semibold' : '') + '">' + (p.prazo ? h(E.dataBr(p.prazo)) : '—') + '</td><td>' + h(p.status) + '</td></tr>'; });
      c += '</tbody></table>';
    }
    return c + '</div></div></div>';
  }

  function telaRiscos(q) {
    var stAb = q.st || 'ativo';
    var f = { ambiente: (q.ambiente || '').trim(), nivel: q.nivel || '', status: q.status || '', categoria: q.categoria || '', processo: q.processo || '', cadeia: q.cadeia || '', q: (q.q || '').trim(), st: stAb, processo_id: q.processo || '', projeto_id: q.projeto || '', plano_acao_id: q.plano || '' };
    var lista = E.riscosListar(f), mapa = {}, hoje = E.hoje();
    E.alertasTodos(f.ambiente).forEach(function (a) { (mapa[a.risco_id] = mapa[a.risco_id] || {})[a.sev] = ((mapa[a.risco_id] || {})[a.sev] || 0) + 1; });
    function hrefSt(st) {
      var o = { st: st }; ['ambiente','nivel','status','categoria','processo','cadeia','q','projeto','plano'].forEach(function (k) { if (q[k]) o[k] = q[k]; });
      return '#/riscos' + qs(o);
    }
    var c = '<div class="pagina">' +
      '<div class="subnav no-print mb-2"><div class="subnav-in">' +
      '<a href="' + hrefSt('ativo') + '" class="' + (stAb !== 'inativo' ? 'ativo' : '') + '"><i class="bi bi-check2-circle"></i> Ativos</a>' +
      '<a href="' + hrefSt('inativo') + '" class="' + (stAb === 'inativo' ? 'ativo' : '') + '"><i class="bi bi-pause-circle"></i> Inativos</a></div></div>' +
      '<form class="filtros"><input type="hidden" name="st" value="' + h(stAb) + '"><div><label>Buscar</label><input class="form-control" name="q" value="' + h(f.q) + '" placeholder="evento, descrição, responsável…"></div>' +
      '<div><label>Ambiente de análise</label><select class="form-select" name="ambiente">' + ambOpts(f.ambiente, 'Todos').replace(/ \(\d+\)</g, '<') + '</select></div>' +
      (w.Cva && Cva.cadeias && Cva.cadeias().length > 1 ? '<div><label>Cadeia de valor</label><select class="form-select" name="cadeia"><option value="">Todas</option>' + Cva.cadeias().map(function (x) { return '<option value="' + h(x) + '"' + (f.cadeia === x ? ' selected' : '') + '>' + h(x) + '</option>'; }).join('') + '</select></div>' : '') +
      '<div><label>Nível inerente</label><select class="form-select" name="nivel">' + opts(NIVEIS.slice().reverse(), f.nivel, 'Todos') + '</select></div>' +
      '<div><label>Categoria</label><select class="form-select" name="categoria">' + opts(E.CATEGORIAS, f.categoria, 'Todas') + '</select></div>' +
      '<div><label>Status</label><select class="form-select" name="status">' + opts(E.STATUS_RISCO, f.status, 'Todos') + '</select></div>' +
      '<div><button class="btn btn-success btn-sm"><i class="bi bi-funnel"></i> Filtrar</button> <a class="btn btn-outline-secondary btn-sm" href="#/riscos">Limpar</a></div>' +
      '<div class="ms-auto"><a class="btn btn-success btn-sm" href="#/risco"><i class="bi bi-plus-lg"></i> Novo risco</a></div>' +
      (f.ambiente ? '<div><button type="button" class="btn btn-outline-secondary btn-sm" data-on-click="Acoes.expXml(' + h(JSON.stringify(f.ambiente)) + ',0)"><i class="bi bi-filetype-xml"></i> Exportar este ambiente (.xml)</button></div>' : '') + '</form><div class="cartao">';
    if (!lista.length) c += '<div class="vazio"><i class="bi bi-shield-exclamation" style="font-size:42px"></i><p class="mt-2 mb-3">Nenhum risco encontrado.</p><a class="btn btn-success" href="#/risco"><i class="bi bi-plus-lg"></i> Novo risco</a></div>';
    else {
      c += '<table class="tabela"><thead><tr><th>Código</th><th>Análise do ambiente</th><th>Atividade (bandeira)</th><th>Evento de risco</th><th>Categoria</th><th class="text-center">Causas</th><th>Inerente</th><th>Residual</th><th>Status</th><th>Próx. revisão</th><th>Alertas</th><th class="text-center">Planos</th><th class="text-end">Ações</th></tr></thead><tbody>';
      lista.forEach(function (r) {
        var m = mapa[r.id] || {}, al;
        if (!m.critico && !m.atencao && !m.aviso) al = '<span class="ok-alerta"><i class="bi bi-check-circle"></i></span>';
        else al = (m.critico ? '<span class="selo crit" title="Críticos">' + m.critico + '</span>' : '') + (m.atencao ? '<span class="selo atn" title="Atenção">' + m.atencao + '</span>' : '') + (m.aviso ? '<span class="selo" style="background:#fbc02d;color:#4a3b00" title="Avisos">' + m.aviso + '</span>' : '');
        c += '<tr><td><b>' + h(r.codigo || '') + '</b></td><td>' + (r.projeto_id
          ? '<a class="text-decoration-none" href="#/projeto?id=' + r.projeto_id + '">' + h(r.projeto_nome || ('Projeto #' + r.projeto_id)) + '</a>'
          : (r.processo_id
            ? '<a class="text-decoration-none" href="#/diagrama?id=' + r.processo_id + '"><i class="bi bi-diagram-3"></i> ' + h(r.ambiente) + '</a>'
            : (r.ambiente ? h(r.ambiente) : '<span class="ajuda">—</span>'))) + '</td><td>' + (r.flag_id ? '<a class="text-decoration-none" href="#/diagrama?id=' + r.processo_id + '&flag=' + r.flag_id + '" title="Ver no mapa"><i class="bi bi-flag-fill flag-nv ' + (r.nivel_medio ? h(String(r.nivel_medio).replace(/ /g, '-')) : 'nd') + '" title="Risco inerente: ' + h(r.nivel_medio || 'não avaliado') + '"></i> ' + h(r.tarefa || '') + '</a>' : '<span class="ajuda">—</span>') + '</td><td><a class="fw-semibold text-decoration-none" href="#/risco?id=' + r.id + '">' + h(r.nome) + '</a>' + '</td><td>' + h(r.categoria) + '</td><td class="text-center">' + r.n_fatores + '</td>' +
          '<td>' + nvBadge(r.nivel_medio) + '</td><td>' + nvBadge(r.nivel_res) + '</td><td>' + h(r.status) + '</td>' +
          '<td class="' + (r.proxima_revisao && r.proxima_revisao < hoje ? 'text-danger fw-semibold' : '') + '">' + (r.proxima_revisao ? h(E.dataBr(r.proxima_revisao)) : '—') + '</td><td>' + al + '</td><td class="text-center">' + (r.n_planos_abertos || '—') + '</td>' +
          '<td class="acoes-col"><div class="acoes"><a class="btn btn-sm btn-success" href="#/risco?id=' + r.id + '" title="Editar"><i class="bi bi-pencil-square"></i></a>' +
          '<button class="btn btn-sm btn-outline-secondary" title="' + ((r.ativo === 0 || r.ativo === '0') ? 'Reativar' : 'Inativar') + '" data-on-click="Acoes.altRisco(' + r.id + ')"><i class="bi bi-' + ((r.ativo === 0 || r.ativo === '0') ? 'play' : 'pause') + '-circle"></i></button>' +
          '<button class="btn btn-sm btn-outline-secondary" title="Exportar este risco (.xml)" data-on-click="Acoes.expXml(\'\',' + r.id + ')"><i class="bi bi-box-arrow-up"></i></button>' +
          '<button class="btn btn-sm btn-outline-secondary" title="Duplicar" data-on-click="Acoes.dup(' + r.id + ')"><i class="bi bi-files"></i></button>' +
          '<button class="btn btn-sm btn-outline-danger" title="Excluir" data-on-click="Acoes.del(' + r.id + ',' + h(JSON.stringify(r.nome)) + ')"><i class="bi bi-trash"></i></button></div></td></tr>';
      });
      c += '</tbody></table>';
    }
    return c + '</div></div>';
  }

  function telaAlertas(q) {
    var amb = (q.ambiente || '').trim(), sev = q.sev || '', todos = E.alertasTodos(amb), C = E.alertasContagem(todos);
    var nR = (amb ? DB.one('SELECT COUNT(*) n FROM riscos WHERE ambiente = ?', [amb]) : DB.one('SELECT COUNT(*) n FROM riscos')).n;
    var emDia = nR > 0 ? Math.round(100 * (nR - C.riscos_com_alerta) / nR) : 100;
    var lista = sev ? todos.filter(function (a) { return a.sev === sev; }) : todos;
    function kl(k, cls, t) { return '<a class="k ' + cls + ' kl ' + (sev === k ? 'sel' : '') + '" href="#/alertas' + qs({ ambiente: amb, sev: sev === k ? '' : k }) + '"><div class="v">' + C[k] + '</div><div class="t">' + t + '</div></a>'; }
    var c = '<div class="pagina"><form class="filtros"><div><label>Ambiente de análise</label><select class="form-select" name="ambiente" data-on-change="Nav.f(this.form)">' + ambOpts(amb, 'Todos os ambientes').replace(/ \(\d+\)</g, '<') + '</select></div><input type="hidden" name="sev" value="' + h(sev) + '"></form>' +
      '<div class="kpi">' + kl('critico', 'e', 'Críticos') + kl('atencao', 'a', 'Atenção') + kl('aviso', 'm', 'Avisos') + '<div class="k ' + (emDia >= 80 ? 'b' : emDia >= 50 ? 'm' : 'e') + '"><div class="v">' + emDia + '%</div><div class="t">Riscos em dia (sem crítico/atenção)</div></div></div>';
    if (!lista.length) c += '<div class="cartao"><div class="vazio"><i class="bi bi-shield-check" style="font-size:46px;color:var(--n-b)"></i><h5 class="mt-2" style="color:var(--verde-esc)">' + (nR ? 'Tudo em ordem por ora.' : 'Nenhum risco cadastrado.') + '</h5><p class="mb-0">' + (nR ? 'Nenhum alerta nesta seleção. O Valor-E continua vigiando prazos, revisões e o apetite ao risco.' : 'Cadastre o primeiro risco para o Valor-E começar a acompanhá-lo.') + '</p></div></div>';
    else {
      c += '<div class="lista-alertas">';
      lista.forEach(function (a) {
        c += '<div class="alerta ' + a.sev + '"><div class="ic"><i class="bi ' + ICO_SEV[a.sev] + '"></i></div><div class="tx"><div class="ti">' + h(a.titulo) + '</div><div class="pv">' + h(a.prov) + '</div><div class="ri"><a href="#/risco?id=' + a.risco_id + '">' + h(a.risco) + '</a> · ' + h(a.ambiente) + ' ' + (a.nivel ? nvBadge(a.nivel) : '') + '</div></div><div class="ac">' +
          (a.acao === 'revisar' ? '<button class="btn btn-sm btn-success" data-on-click="Acoes.revisar(' + a.risco_id + ',' + h(JSON.stringify(a.risco)) + ')"><i class="bi bi-clipboard-check"></i> Registrar revisão</button>' : '') +
          (a.acao === 'plano' ? '<button class="btn btn-sm btn-success" data-on-click="Acoes.concluir(' + a.plano_id + ')"><i class="bi bi-check2-circle"></i> Concluir</button><button class="btn btn-sm btn-outline-secondary" data-on-click="Acoes.reprogramar(' + a.plano_id + ')"><i class="bi bi-calendar-event"></i> Novo prazo</button>' : '') +
          '<a class="btn btn-sm btn-outline-secondary" href="#/risco?id=' + a.risco_id + '"><i class="bi bi-box-arrow-up-right"></i> Abrir</a></div></div>';
      });
      c += '</div>';
    }
    return c + '</div>';
  }

  function telaPlanos(q) {
    var st = q.status || 'abertos', amb = (q.amb || q.ambiente || '').trim(), wh = [], p = [];
    if (st === 'abertos') wh.push("p.status NOT IN ('Concluído','Cancelado')");
    else if (st === 'atrasados') { wh.push("p.status NOT IN ('Concluído','Cancelado') AND p.prazo IS NOT NULL AND p.prazo < ?"); p.push(E.hoje()); }
    else if (st !== 'todos') { wh.push('p.status = ?'); p.push(st); }
    if (amb) { wh.push('r.ambiente = ?'); p.push(amb); }
    var lista = DB.all('SELECT p.*, r.nome AS risco_nome, r.ambiente FROM planos p JOIN riscos r ON r.id = p.risco_id' + (wh.length ? ' WHERE ' + wh.join(' AND ') : '') + ' ORDER BY CASE WHEN p.prazo IS NULL THEN 1 ELSE 0 END, p.prazo, p.id', p);
    var sts = { abertos: 'Em aberto', atrasados: 'Atrasados', Pendente: 'Pendentes', 'Em Andamento': 'Em andamento', 'Concluído': 'Concluídos', Cancelado: 'Cancelados', todos: 'Todos' };
    var c = '<div class="pagina"><form class="filtros"><div><label>Situação</label><select class="form-select" name="status" data-on-change="Nav.f(this.form)">' + Object.keys(sts).map(function (k) { return '<option value="' + k + '"' + (st === k ? ' selected' : '') + '>' + sts[k] + '</option>'; }).join('') + '</select></div>' +
      '<div><label>Ambiente de análise</label><select class="form-select" name="ambiente" data-on-change="Nav.f(this.form)">' + ambOpts(amb, 'Todos').replace(/ \(\d+\)</g, '<') + '</select></div></form><div class="cartao">';
    if (!lista.length) c += '<div class="vazio">Nenhum plano de ação nesta seleção.<br><span class="ajuda">Os planos são cadastrados dentro de cada controle, no formulário do risco.</span></div>';
    else {
      c += '<table class="tabela"><thead><tr><th>Plano de ação</th><th>Risco / ambiente</th><th>Controle</th><th>Responsável</th><th>Prazo</th><th>Prioridade</th><th>Situação</th></tr></thead><tbody>';
      lista.forEach(function (x) {
        var atr = x.prazo && x.prazo < E.hoje() && ['Concluído', 'Cancelado'].indexOf(x.status) < 0;
        c += '<tr><td>' + h(x.descricao) + '</td><td><a class="text-decoration-none fw-semibold" href="#/risco?id=' + x.risco_id + '">' + h(x.risco_nome) + '</a><div class="ajuda">' + h(x.ambiente) + '</div></td><td class="ajuda">' + h(trunc(x.controle_desc, 50)) + '</td><td>' + h(x.responsavel) + '</td>' +
          '<td class="' + (atr ? 'text-danger fw-semibold' : '') + '">' + (x.prazo ? h(E.dataBr(x.prazo)) : '—') + (atr ? ' <i class="bi bi-exclamation-circle"></i>' : '') + '</td><td>' + h(x.prioridade) + '</td>' +
          '<td><select class="form-select form-select-sm" style="min-width:140px" data-on-change="Acoes.planoMudar(' + x.id + ',this)">' + opts(['Pendente', 'Em Andamento', 'Concluído', 'Cancelado'], x.status) + '</select></td></tr>';
      });
      c += '</tbody></table>';
    }
    return c + '</div></div>';
  }

  function telaDados() {
    var avancado = (w.Org ? Org.cartao() : '') + (w.Org && Org.cartaoPorOrg ? Org.cartaoPorOrg() : '') + Pacote.cartaoSeg();
    return '<div class="pagina"><div class="mb-3"><h1 class="h4 mb-1"><i class="bi bi-arrow-left-right"></i> Exportar e importar</h1><p class="ajuda mb-0">Salve seus dados em um arquivo (backup) ou traga dados de um arquivo. Os dados ficam só neste computador; o arquivo é a sua cópia de segurança.</p></div>' +
      Pacote.cartao() + (w.Pontos ? Pontos.cartao() : '') + (w.Exportar ? Exportar.cartao() : '') +
      '<details class="dx-avancado"><summary><i class="bi bi-gear"></i> Avançado: organizações, exportação por organização e segurança dos dados</summary><div class="mt-3">' + avancado + '</div></details></div>';
  }
  function telaConfig() {
    var cf = E.config();
    var c = '<div class="pagina"><div class="cartao mb-3"><h2><i class="bi bi-sliders"></i> Apetite ao risco e ciclo de revisão</h2><div class="corpo"><p class="ajuda">Estes parâmetros alimentam os alertas. O <b>apetite</b> é o nível máximo de risco residual que a organização aceita sem tratamento adicional (ABNT NBR ISO 31000 — critérios de risco).</p><div class="row g-3">' +
      '<div class="col-md-4 campo"><label>Apetite ao risco (nível máximo tolerado)</label><select class="form-select" id="c_apetite">' + opts(NIVEIS, cf.apetite) + '</select></div>' +
      '<div class="col-md-4 campo"><label>Avisar prazos com antecedência de (dias)</label><input type="number" min="1" class="form-control" id="c_antecedencia" value="' + cf.antecedencia + '"></div>' +
      '<div class="col-md-4 campo"><label>Controle implementado sem monitoramento há mais de (dias)</label><input type="number" min="1" class="form-control" id="c_monit_dias" value="' + cf.monit_dias + '"></div></div>' +
      '<h6 class="mt-4" style="color:var(--verde-esc)">Periodicidade de revisão por nível de risco (dias)</h6><div class="row g-3">';
    NIVEIS.slice().reverse().forEach(function (n) { c += '<div class="col campo"><label>' + nvBadge(n) + '</label><input type="number" min="1" class="form-control" id="c_rev_' + h(n) + '" value="' + cf['rev_' + n] + '"></div>'; });
    return c + '</div><div class="mt-4 d-flex gap-2 align-items-center"><button class="btn btn-success" data-on-click="Acoes.gravarConfig()"><i class="bi bi-save"></i> Salvar parâmetros</button><span class="ajuda" id="msg"></span></div></div></div></div>';
  }

  function telaMetodo() {
    var cf = E.config();
    var et = [['Estabelecimento do contexto', 'bi-bullseye', 'Defina o <b>ambiente de análise</b> (processo, unidade ou qualquer outro), os objetivos afetados, as partes interessadas e os critérios de risco (apetite).'],
      ['Identificação', 'bi-search', 'Descreva o <b>evento de risco</b>, suas <b>causas</b> (fontes de risco) e as <b>consequências</b>.'],
      ['Análise', 'bi-calculator', 'Estime a <b>probabilidade</b> e o <b>impacto</b> de cada causa. O nível do risco é o índice P × I (escala 1–5).'],
      ['Avaliação', 'bi-rulers', 'Compare o nível com o <b>apetite ao risco</b> e decida: o risco é tolerável ou exige tratamento?'],
      ['Tratamento', 'bi-shield-check', 'Escolha a <b>resposta</b> (COSO) e implemente <b>controles</b> e <b>planos de ação</b>, avaliando o risco residual.'],
      ['Monitoramento e análise crítica', 'bi-arrow-repeat', 'Acompanhe controles, planos e indicadores; <b>revise</b> periodicamente. É aqui que o Valor-E cobra você, com alertas.'],
      ['Registro e relato', 'bi-file-earmark-text', 'Tudo fica registrado: histórico de revisões, relatório imprimível e exportação em XML.']];
    var c = '<div class="pagina" style="max-width:1100px;margin-left:auto;margin-right:auto"><div class="cartao mb-3"><h2><i class="bi bi-journal-check"></i> Processo de gestão de riscos — ABNT NBR ISO 31000</h2><div class="corpo"><p class="ajuda">Comunicação e consulta e monitoramento e análise crítica acontecem durante todo o ciclo.</p><div class="etapas">';
    et.forEach(function (e, i) { c += '<div class="etapa"><div class="n">' + (i + 1) + '</div><div><div class="t"><i class="bi ' + e[1] + '"></i> ' + e[0] + '</div><div class="d">' + e[2] + '</div></div></div>'; });
    c += '</div></div></div><div class="grade g2"><div class="cartao"><h2><i class="bi bi-shield-shaded"></i> Tipos de controle</h2><div class="corpo">';
    Object.keys(E.TIPOS_CONTROLE_DESC).forEach(function (t) { c += '<p><b>' + t + 's</b> — ' + h(E.TIPOS_CONTROLE_DESC[t]) + '</p>'; });
    c += '<div class="ajuda">O <b>residual estimado</b> considera os controles preventivos e detectivos; o <b>residual definitivo</b>, os corretivos.</div></div></div><div class="cartao"><h2><i class="bi bi-signpost-split"></i> Respostas ao risco (COSO ERM)</h2><div class="corpo">';
    Object.keys(E.RESPOSTAS_DESC).forEach(function (t) { c += '<p><b>' + t + '</b> — ' + h(E.RESPOSTAS_DESC[t]) + '</p>'; });
    c += '</div></div></div><div class="grade g2 mt-3"><div class="cartao"><h2><i class="bi bi-grid-3x3-gap"></i> Níveis de risco</h2><div class="corpo"><p class="mb-2">Índice = probabilidade (1–5) × impacto (1–5).</p><table class="mini"><tr><th>Nível</th><th>Índice</th></tr>' +
      '<tr><td>' + nvBadge('Extremo') + '</td><td>20 a 25</td></tr><tr><td>' + nvBadge('Alto') + '</td><td>12 a 19</td></tr><tr><td>' + nvBadge('Médio') + '</td><td>6 a 11</td></tr><tr><td>' + nvBadge('Baixo') + '</td><td>2 a 5</td></tr><tr><td>' + nvBadge('Muito Baixo') + '</td><td>1</td></tr></table>' +
      '<p class="mt-2 mb-0 ajuda">Apetite atual: <b>' + h(cf.apetite) + '</b> — riscos acima desse nível geram alertas. <a href="#/config">Alterar</a></p></div></div>' +
      '<div class="cartao"><h2><i class="bi bi-bell"></i> O que o Valor-E vigia por você</h2><div class="corpo"><ul class="mb-0"><li>Riscos acima do apetite, sem resposta ou sem nenhum controle</li><li>Aceitação de risco sem justificativa, sem aprovação ou vencida</li><li>Revisões (análises críticas) vencidas ou próximas</li><li>Planos de ação atrasados, sem prazo ou sem responsável</li><li>Controles com implantação atrasada ou nunca verificados</li><li>Controles que não reduzem o risco; ausência de controle preventivo ou corretivo</li><li>Riscos sem proprietário ou parados nas etapas iniciais</li></ul></div></div></div></div>';
    return c;
  }



  /** Desenha as duas matrizes (inerente e residual) com o número de riscos dentro de cada célula. */
  function matrizesPng(mi, mr) {
    var W = 1500, H = 640, cv = document.createElement('canvas'); cv.width = W; cv.height = H; var g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle';
    function uma(m, x0, titulo) {
      var cs = 90, gx = x0 + 70, gy = 70;
      g.fillStyle = '#1b2a3a'; g.font = 'bold 28px Arial'; g.fillText(titulo, gx + cs * 2.5, 30);
      for (var p = 5; p >= 1; p--) for (var i = 1; i <= 5; i++) {
        var n = E.matrizIndice(p, i).nivel, q = (m[p] && m[p][i]) || 0, x = gx + (i - 1) * cs, y = gy + (5 - p) * cs;
        g.fillStyle = E.COR_NIVEL[n]; g.fillRect(x, y, cs, cs); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(x, y, cs, cs);
        g.fillStyle = (n === 'Médio' || n === 'Baixo') ? '#1b2a3a' : '#fff'; g.font = q ? 'bold 40px Arial' : '22px Arial'; g.globalAlpha = q ? 1 : 0.55; g.fillText(q ? String(q) : '0', x + cs / 2, y + cs / 2); g.globalAlpha = 1;
      }
      g.fillStyle = '#1b2a3a'; g.font = '22px Arial';
      for (p = 5; p >= 1; p--) g.fillText(String(p), gx - 22, gy + (5 - p) * cs + cs / 2);
      for (i = 1; i <= 5; i++) g.fillText(String(i), gx + (i - 1) * cs + cs / 2, gy + 5 * cs + 22);
      g.font = 'bold 22px Arial'; g.fillText('Impacto', gx + cs * 2.5, gy + 5 * cs + 56);
      g.save(); g.translate(x0 + 14, gy + cs * 2.5); g.rotate(-Math.PI / 2); g.fillText('Probabilidade', 0, 0); g.restore();
    }
    uma(mi, 20, 'Risco inerente'); uma(mr, 760, 'Risco residual');
    var lx = 40; g.font = '20px Arial'; g.textAlign = 'left';
    NIVEIS.forEach(function (n) { g.fillStyle = E.COR_NIVEL[n]; g.fillRect(lx, H - 28, 22, 22); g.fillStyle = '#1b2a3a'; g.fillText(n, lx + 30, H - 17); lx += 40 + g.measureText(n).width + 24; });
    return cv.toDataURL('image/png');
  }
  /** Relatório de gestão de riscos em PDF, no padrão do relatório de valor estratégico (capa, sumário, seções numeradas, tabelas ABNT). */
  w.pdfRiscosRel = pdfRiscos;
  function pdfRiscos(amb) {
    var riscos = E.riscosListar(amb ? { ambiente: amb } : {}).map(function (r) { return E.riscoCarregar(r.id); }).filter(Boolean);
    if (!riscos.length) return alert('Nenhum risco cadastrado para esta seleção.');
    var P = E.painelDados(amb), AL = E.alertasTodos(amb), apet = E.config().apetite, TX = function (x) { return String(x == null || x === '' ? '—' : x); };
    function FL(n) { return n && E.COR_NIVEL[n] ? '\u0001' + E.COR_NIVEL[n].slice(1) + '|' + n : TX(n); }
    var SEVTX = { critico: ['Crítica', 'd32f2f'], atencao: ['Moderada', 'f57c00'], aviso: ['Baixa', '1976d2'] };
    function mat(m) { var rows = []; for (var p = 5; p >= 1; p--) { var r = ['P = ' + p]; for (var i = 1; i <= 5; i++) r.push(String((m[p] && m[p][i]) || 0)); rows.push(r); } return rows; }
    var cm = [{ t: 'Probabilidade', w: 0.25 }, { t: 'I = 1', w: 0.15, al: 'r' }, { t: 'I = 2', w: 0.15, al: 'r' }, { t: 'I = 3', w: 0.15, al: 'r' }, { t: 'I = 4', w: 0.15, al: 'r' }, { t: 'I = 5', w: 0.15, al: 'r' }];
    RPT.exportarGenerico({ titulo: 'Relatório de gestão de riscos', periodo: 'Ambiente de análise: ' + (amb || 'todos os ambientes') + ' · Apetite ao risco: ' + apet }, function (S, F) {
      S.titulo(1, 'Finalidade e visão geral');
      S.para('Apresentar o diagnóstico da gestão de riscos do ambiente de análise, com a situação dos riscos, os controles, os planos de ação e os alertas em aberto, subsidiando o processo decisório. Metodologia: ABNT NBR ISO 31000 e COSO ERM.');
      S.titulo(1, 'Resumo');
      S.tabela('Quantitativo de riscos, planos e alertas', [{ t: 'Indicador', w: 0.6 }, { t: 'Quantidade', w: 0.4, al: 'r' }],
        [['Total de riscos', String(P.total)]].concat(NIVEIS.slice().reverse().map(function (n) { return ['Riscos de nível ' + n, String(P.niveis[n])]; })).concat([['Planos em aberto', String(P.planos.total - P.planos.conc)], ['Planos atrasados', String(P.planos.atrasados)], ['Alertas críticos', String(AL.filter(function (a) { return a.sev === 'critico' || a.sev === 3; }).length)]]), F);
      S.figura('Matrizes de risco inerente e residual (número de riscos em cada célula)', matrizesPng(P.matriz_inerente, P.matriz_residual), 193, F + ' Probabilidade × Impacto; a cor indica o nível do risco.');
      S.titulo(1, 'Quadro de riscos', { apos: 1 });
      S.tabela('Riscos do ambiente de análise', [{ t: 'Código', w: 0.07 }, { t: 'Ambiente', w: 0.13 }, { t: 'Evento de risco', w: 0.21 }, { t: 'Categoria', w: 0.15 }, { t: 'Inerente', w: 0.1 }, { t: 'Residual', w: 0.1 }, { t: 'Resposta', w: 0.13 }, { t: 'Status', w: 0.12 }],
        riscos.map(function (r, i) { return [TX(r.codigo || ('R' + (i + 1))), TX(r.ambiente), TX(r.nome), TX(r.categoria), FL(r.nivel_medio), FL(r.nivel_res), TX(r.resposta), TX(r.status)]; }), F, { gap: 0, gapTitulo: 1 });
      S.titulo(1, 'Detalhamento dos riscos');
      riscos.forEach(function (r, i) {
        S.titulo(2, r.nome);
        var fic = [['Ambiente', TX(r.ambiente)], ['Categoria', TX(r.categoria)], ['Proprietário', TX(r.responsavel)], ['Etapa', TX(r.status)], ['Nível inerente → residual', TX(r.nivel_medio) + ' → ' + TX(r.nivel_res)], ['Resposta (COSO)', TX(r.resposta)], ['Última revisão / próxima', dBr(r.ultima_revisao) + ' / ' + dBr(r.proxima_revisao)]];
        if (r.objetivo) fic.push(['Objetivo afetado', r.objetivo]); if (r.partes) fic.push(['Partes interessadas', r.partes]);
        if (r.resposta_just) fic.push(['Justificativa da resposta', r.resposta_just + (r.aceite_por ? ' — aprovada por ' + r.aceite_por + (r.aceite_validade ? ' (validade ' + dBr(r.aceite_validade) + ')' : '') : '')]);
        if (r.descricao) fic.push(['Descrição', r.descricao]); if (r.consequencias) fic.push(['Consequências', r.consequencias]);
        S.tabela('Ficha do risco ' + (r.codigo || ('R' + (i + 1))) + '', [{ t: 'Campo', w: 0.28 }, { t: 'Informação', w: 0.72 }], fic, F);
        var pl = [], mo = [];
        if (r.fatores.length) {
          S.tabela('Causas e controles do risco ' + (r.codigo || ('R' + (i + 1))) + '', [{ t: 'Causa', w: 0.16 }, { t: 'Probabilidade', w: 0.1 }, { t: 'Impacto', w: 0.08 }, { t: 'Nível inerente', w: 0.1 }, { t: 'Controles', w: 0.44 }, { t: 'Nível residual', w: 0.12 }],
            r.fatores.map(function (f) { f.controles.forEach(function (k) { k.planos.forEach(function (x) { pl.push([k, x]); }); k.monitoramentos.forEach(function (x) { mo.push([k, x]); }); }); return [f.nome, E.ROT_PROB[f.probabilidade] || String(f.probabilidade), E.ROT_IMP[f.impacto] || String(f.impacto), FL(f.nivel), f.controles.length ? f.controles.map(function (k) { return '• ' + k.tipo_controle + ' (' + k.status + ', eficácia ' + Math.round(k.eficacia) + '%): ' + k.descricao; }).join('\n') : '—', FL(f.nivel_res)]; }), F);
        }
        if (pl.length) S.tabela('Planos de ação do risco ' + (r.codigo || ('R' + (i + 1))) + '', [{ t: 'Ação', w: 0.3 }, { t: 'Controle', w: 0.2 }, { t: 'Responsável', w: 0.16 }, { t: 'Prazo', w: 0.12 }, { t: 'Prioridade', w: 0.11 }, { t: 'Situação', w: 0.11 }], pl.map(function (y) { return [TX(y[1].descricao), TX(y[0].descricao || y[0].tipo_controle || '—'), TX(y[1].responsavel), dBr(y[1].prazo), TX(y[1].prioridade), TX(y[1].status)]; }), F);
        if (mo.length) S.tabela('Monitoramento do risco ' + (r.codigo || ('R' + (i + 1))) + '', [{ t: 'Data', w: 0.12 }, { t: 'Controle', w: 0.2 }, { t: 'Ação', w: 0.22 }, { t: 'Resultado', w: 0.23 }, { t: 'Evidências', w: 0.23 }], mo.map(function (y) { return [dBr(y[1].data), TX(y[0].descricao || y[0].tipo_controle || '—'), TX(y[1].acao), TX(y[1].resultado), TX(y[1].evidencias)]; }), F);
        if (r.revisoes.length) S.tabela('Revisões do risco ' + (i + 1), [{ t: 'Data', w: 0.14 }, { t: 'Inerente', w: 0.16 }, { t: 'Residual', w: 0.16 }, { t: 'Parecer', w: 0.54 }], r.revisoes.map(function (x) { return [dBr(x.data), FL(x.nivel_inerente), FL(x.nivel_residual), TX(x.parecer)]; }), F);
      });
      S.titulo(1, 'Pendências e alertas');
      if (!AL.length) S.para('Nenhum alerta em aberto.');
      else S.tabela('Alertas em aberto', [{ t: 'Severidade', w: 0.16 }, { t: 'Risco', w: 0.34 }, { t: 'Alerta', w: 0.5 }], AL.map(function (a) { var v = SEVTX[a.sev] || [E.SEV_ROTULO[a.sev] || '—', '888888']; return ['\u0001' + v[1] + '|' + v[0], TX(a.risco), TX(a.titulo)]; }), F);
    }, 'relatorio-gestao-riscos');
  }
  function telaRelatorio(q) {
    var amb = (q.ambiente || '').trim(), riscos = E.riscosListar(amb ? { ambiente: amb } : {}).map(function (r) { return E.riscoCarregar(r.id); }).filter(Boolean);
    var P = E.painelDados(amb), AL = E.alertasTodos(amb), AC = E.alertasContagem(AL), apet = E.config().apetite;
    var agora = new Date(), p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    var c = '<div class="pagina"><form class="filtros no-print"><div><label>Ambiente de análise</label><select class="form-select" name="ambiente" data-on-change="Nav.f(this.form)">' + ambOpts(amb, 'Todos os ambientes').replace(/ \(\d+\)</g, '<') + '</select></div><div><button type="button" class="btn btn-success btn-sm" data-on-click="Acoes.pdfRiscos(' + JSON.stringify(amb).replace(/"/g, '&quot;') + ')"><i class="bi bi-file-earmark-pdf"></i> Exportar PDF</button> <button type="button" class="btn btn-outline-secondary btn-sm" data-on-click="window.print()"><i class="bi bi-printer"></i> Imprimir</button></div></form>' +
      '<div class="rc-rel-cfg no-print">' + RelCfg.tarjaHtml() + RelCfg.campos() + '</div>' +
      '<div class="rel">';
    var subt = 'Ambiente de análise: ' + (amb ? amb : 'todos os ambientes') + ' · Emitido em ' + p2(agora.getDate()) + '/' + p2(agora.getMonth() + 1) + '/' + agora.getFullYear() + ' ' + p2(agora.getHours()) + ':' + p2(agora.getMinutes()) + ' · Metodologia: ABNT NBR ISO 31000 e COSO ERM · ' + APP_NOME + ' ' + APP_VERSAO;
    if (!riscos.length) return c + '<h1>Relatório de gestão de riscos</h1><div class="ajuda">' + h(subt) + '</div><p class="mt-4 ajuda">Nenhum risco cadastrado para esta seleção.</p></div></div>';
    c += (w.ExecPainel ? ExecPainel.riscos(riscos, P, apet, heat, 'Relatório de gestão de riscos', subt) : '') +
      '<div class="xp-anexos"><h2>1. Quadro de riscos</h2>' +
      '<table class="mini"><thead><tr><th>Código</th><th>Ambiente</th><th>Evento de risco</th><th>Categoria</th><th>Inerente</th><th>Residual</th><th>Resposta</th><th>Status</th></tr></thead><tbody>';
    riscos.forEach(function (r, i) { c += '<tr><td><b>' + h(r.codigo || ('R' + (i + 1))) + '</b></td><td>' + h(r.ambiente) + '</td><td>' + h(r.nome) + '</td><td>' + h(r.categoria) + '</td><td>' + nvBadge(r.nivel_medio) + '</td><td>' + nvBadge(r.nivel_res) + '</td><td>' + h(r.resposta) + '</td><td>' + h(r.status) + '</td></tr>'; });
    c += '</tbody></table><h2>2. Detalhamento</h2>';
    riscos.forEach(function (r, i) {
      var codR = r.codigo || ('R' + (i + 1));
      c += '<div class="risco-bloco"><div class="h"><span>' + h(codR) + '</span><span class="flex-grow-1">' + h(r.nome) + '</span>' + nvBadge(r.nivel_medio) + '<span class="ajuda">→</span>' + nvBadge(r.nivel_res) + '</div><div class="c">' +
        '<h3 class="rel-sub">Ficha do risco ' + h(codR) + '</h3>' +
        '<div class="ajuda mb-1">Ambiente: <b>' + h(r.ambiente) + '</b> · Categoria: ' + h(r.categoria || '—') + ' · Proprietário: ' + h(r.responsavel || '—') + ' · Etapa: ' + h(r.status) + ' · Resposta (COSO): ' + h(r.resposta || '—') + ' · Última revisão: ' + dBr(r.ultima_revisao) + ' · Próxima: ' + dBr(r.proxima_revisao) + '</div>' +
        (r.objetivo ? '<div><b>Objetivo afetado:</b> ' + h(r.objetivo) + '</div>' : '') + (r.partes ? '<div><b>Partes interessadas:</b> ' + h(r.partes) + '</div>' : '') +
        (r.resposta_just ? '<div><b>Justificativa da resposta:</b> ' + nl2br(r.resposta_just) + (r.aceite_por ? ' — aprovada por ' + h(r.aceite_por) + (r.aceite_validade ? ' (validade ' + dBr(r.aceite_validade) + ')' : '') : '') + '</div>' : '') +
        (r.descricao ? '<div><b>Descrição:</b> ' + nl2br(r.descricao) + '</div>' : '') + (r.consequencias ? '<div><b>Consequências:</b> ' + nl2br(r.consequencias) + '</div>' : '');
      if (r.fatores.length) {
        c += '<h3 class="rel-sub">Causas e controles do risco ' + h(codR) + '</h3><table class="mini mini-ctl"><thead><tr><th>Causa</th><th>P</th><th>I</th><th>Inerente</th><th class="th-ctl">Controles</th><th>Residual</th></tr></thead><tbody>';
        var pl = [], mo = [];
        r.fatores.forEach(function (f) {
          c += '<tr><td>' + h(f.nome) + '</td><td>' + f.probabilidade + '</td><td>' + f.impacto + '</td><td>' + nvBadge(f.nivel) + '</td><td>' +
            (f.controles.length ? f.controles.map(function (k) { return '<div class="ctl-item">• <b>' + h(k.tipo_controle) + '</b> (' + h(k.status) + ', eficácia ' + Math.round(k.eficacia) + '%): ' + h(k.descricao || '') + '</div>'; }).join('') : '—') + '</td><td>' + (f.nivel_res ? nvBadge(f.nivel_res) : '—') + '</td></tr>';
          f.controles.forEach(function (k) { k.planos.forEach(function (x) { pl.push([k, x]); }); k.monitoramentos.forEach(function (x) { mo.push([k, x]); }); });
        });
        c += '</tbody></table>';
        if (pl.length) c += '<div class="lbl mt-2">Planos de ação do risco ' + h(codR) + '</div><table class="mini"><thead><tr><th>Ação</th><th>Controle</th><th>Responsável</th><th>Prazo</th><th>Prioridade</th><th>Situação</th></tr></thead><tbody>' + pl.map(function (y) { return '<tr><td>' + h(y[1].descricao) + '</td><td class="td-ctl">' + h(y[0].descricao || y[0].tipo_controle || '—') + '</td><td>' + h(y[1].responsavel) + '</td><td>' + dBr(y[1].prazo) + '</td><td>' + h(y[1].prioridade) + '</td><td>' + h(y[1].status) + '</td></tr>'; }).join('') + '</tbody></table>';
        if (mo.length) c += '<div class="lbl mt-2">Monitoramento do risco ' + h(codR) + '</div><table class="mini"><thead><tr><th>Data</th><th>Controle</th><th>Ação</th><th>Resultado</th><th>Evidências</th></tr></thead><tbody>' + mo.map(function (y) { return '<tr><td>' + dBr(y[1].data) + '</td><td class="td-ctl">' + h(y[0].descricao || y[0].tipo_controle || '—') + '</td><td>' + h(y[1].acao) + '</td><td>' + h(y[1].resultado) + '</td><td>' + h(y[1].evidencias) + '</td></tr>'; }).join('') + '</tbody></table>';
      }
      if (r.revisoes.length) c += '<div class="lbl mt-2">Revisões</div><table class="mini"><thead><tr><th>Data</th><th>Inerente</th><th>Residual</th><th>Parecer</th></tr></thead><tbody>' + r.revisoes.map(function (x) { return '<tr><td>' + dBr(x.data) + '</td><td>' + h(x.nivel_inerente || '—') + '</td><td>' + h(x.nivel_residual || '—') + '</td><td>' + h(x.parecer) + '</td></tr>'; }).join('') + '</tbody></table>';
      c += '</div></div>';
    });
    c += '<h2>3. Pendências e alertas</h2>';
    if (!AL.length) c += '<p class="ajuda">Nenhum alerta em aberto.</p>';
    else c += '<table class="mini"><thead><tr><th>Severidade</th><th>Risco</th><th>Alerta</th></tr></thead><tbody>' + AL.map(function (a) { return '<tr><td>' + E.SEV_ROTULO[a.sev] + '</td><td>' + h(a.risco) + '</td><td>' + h(a.titulo) + '</td></tr>'; }).join('') + '</tbody></table>';
    return c + '</div></div>' + RelCfg.fechoHtml() + '</div>';
  }

  function telaRisco(q) {
    var id = parseInt(q.id, 10) || 0, r = id > 0 ? E.riscoCarregar(id) : null;
    if (id > 0 && !r) { Nav.ir('#/riscos'); return null; }
    if (!r) r = { id: 0, processo_id: null, flag_id: null, projeto_id: null, ambiente: (q.ambiente || '').trim(), nome: '', descricao: '', consequencias: '', categoria: '', responsavel: '', status: 'Identificado', resposta: '', objetivo: '', partes: '', resposta_just: '', aceite_por: '', aceite_validade: null, ultima_revisao: null, proxima_revisao: null, revisoes: [], fatores: [] };
    var pjQ = parseInt(q.projeto, 10) || 0;
    if (!id && pjQ) { var pjN = DB.one('SELECT id, nome FROM projetos WHERE id = ?', [pjQ]); if (pjN) { r.projeto_id = pjN.id; r.ambiente = pjN.nome; } }
    // risco antigo, sem vínculo gravado: o sistema reconhece a origem pelo nome do ambiente de análise
    if (id && !r.projeto_id && !r.processo_id && (r.ambiente || '').trim()) {
      var pjM = DB.one('SELECT id FROM projetos WHERE nome = ? COLLATE NOCASE', [r.ambiente.trim()]);
      if (pjM) r.projeto_id = pjM.id;
      else { var pcM = DB.one('SELECT id FROM processos WHERE nome = ? COLLATE NOCASE', [r.ambiente.trim()]); if (pcM) r.processo_id = pcM.id; }
    }
    // risco de projeto não tem vínculo com processo/atividade: se um registro antigo tiver os dois, vale o projeto
    if (r.projeto_id) { r.processo_id = null; r.flag_id = null; }
    w.Risco = w.Risco || {};
    w.Risco.estado = { R: r, CFG: { niveis: NIVEIS, cor: E.COR_NIVEL, rotProb: E.ROT_PROB, rotImp: E.ROT_IMP, apetite: E.config().apetite, tiposDesc: E.TIPOS_CONTROLE_DESC, respostasDesc: E.RESPOSTAS_DESC }, ALERTAS: id ? E.alertasRisco(r) : [] };
    function o(l) { return l.map(function (v) { return '<option>' + h(v) + '</option>'; }).join(''); }
    var dvR = w.IndCtx ? w.IndCtx.destino(r, q) : null;
    r.__volta = dvR ? dvR.href : '#/riscos';
    return '<div class="pagina"><div class="d-flex align-items-center gap-2 mb-3 flex-wrap"><a class="btn btn-outline-secondary btn-sm" href="' + h(r.__volta) + '"><i class="bi bi-arrow-left"></i> ' + h(dvR ? dvR.rotulo : 'Riscos') + '</a><h5 class="mb-0 flex-grow-1" id="tituloPag" style="color:var(--verde-esc)">' + (id ? 'Editar risco' : 'Novo risco') + '</h5><span class="ajuda" id="st">Pronto</span>' +
      '<button class="btn btn-success btn-sm" data-on-click="Risco.salvar(true)"><i class="bi bi-save"></i> Salvar</button><button class="btn btn-outline-secondary btn-sm" id="bDup" data-on-click="Risco.duplicar()" ' + (id ? '' : 'disabled') + '><i class="bi bi-files"></i> Duplicar</button><button class="btn btn-outline-danger btn-sm" id="bDel" data-on-click="Risco.excluir()" ' + (id ? '' : 'disabled') + '><i class="bi bi-trash"></i> Excluir</button></div>' +
      '<div class="risco-grid"><div><div class="cartao mb-3"><h2><span class="passo">1</span><i class="bi bi-bullseye"></i> Contexto e identificação do risco</h2><div class="corpo"><div class="row g-3">' +
      '<div class="col-12 vinculo-mapa"><div id="blocoOrigem"' + (r.projeto_id || r.processo_id ? ' style="display:none"' : '') + '><div class="row g-2 align-items-end"><div class="col-md-6 campo"><label><i class="bi bi-signpost-split"></i> Origem do risco</label><select class="form-select" id="f_origem"><option value="">— selecione —</option><option value="processo">Processo</option>' + (r.projeto_id ? '<option value="projeto">Projeto</option>' : '') + '<option value="outro">Outro ambiente (texto livre)</option></select><div class="ajuda mt-1">Informe de onde nasce o risco: o formulário mostra só o vínculo que faz sentido.</div></div></div></div>' +
      '<div id="blocoProj"' + (r.projeto_id ? '' : ' style="display:none"') + '><div class="row g-2 align-items-end"><div class="col-md-6 campo"><label><i class="bi bi-kanban"></i> Projeto vinculado</label><select class="form-select" id="f_projeto_id"><option value="">— selecione o projeto —</option>' + DB.all('SELECT id, codigo, nome FROM projetos ORDER BY nome COLLATE NOCASE').map(function (p) { return '<option value="' + p.id + '"' + (p.id === r.projeto_id ? ' selected' : '') + '>' + h((p.codigo ? p.codigo + ' — ' : '') + p.nome) + '</option>'; }).join('') + '</select><div class="ajuda mt-1">Se o ambiente de análise é um projeto, o vínculo com processo e atividade do diagrama não se aplica.</div></div></div></div>' +
      '<div id="blocoProc"' + (r.processo_id ? '' : ' style="display:none"') + '><div class="row g-2 align-items-end mt-0"><div class="col-md-4 campo"><label><i class="bi bi-diagram-3"></i> Processo vinculado</label><select class="form-select" id="f_processo_id"><option value="">— sem processo —</option>' + E.processosListar({}).map(function (c) { return '<option value="' + c.id + '"' + (c.id === r.processo_id ? ' selected' : '') + '>' + h(c.nome) + '</option>'; }).join('') + '</select></div>' +
      '<div class="col-md-5 campo"><label><i class="bi bi-flag"></i> Atividade do diagrama (bandeira)</label><select class="form-select" id="f_flag_id"></select></div><div class="col-md-3"><a class="btn btn-outline-success w-100" id="verMapa" href="#" style="display:none"><i class="bi bi-geo-alt"></i> Abrir diagrama</a></div>' +
      '<div class="ajuda">Ao vincular a uma flag, o risco passa a aparecer no mapa do processo; renomear ou excluir vale nos dois lados. O ambiente de análise acompanha o nome do processo.</div></div></div></div>' +
      '<div class="col-md-2 campo"><label>Código</label><input class="form-control" id="f_codigo" maxlength="20" value="' + h(r.codigo || E.proximoCodigoRisco()) + '" title="Identificador do risco (R1, R2…)"></div>' +
      '<div class="col-md-4 campo"><label>Análise do ambiente *</label><input class="form-control" id="f_ambiente" list="lAmb" maxlength="500" placeholder="Ex.: Processo de Compras, Área X…" autocomplete="off"><datalist id="lAmb">' + E.ambientesLista().map(function (a) { return '<option value="' + h(a.ambiente) + '">'; }).join('') + '</datalist><div class="ajuda mt-1">Texto livre: um processo, uma unidade ou qualquer outro ambiente.</div></div>' +
      '<div class="col-md-6 campo"><label>Evento de risco *</label><input class="form-control" id="f_nome" maxlength="500" placeholder="O que pode acontecer?" autocomplete="off"></div>' +
      '<div class="col-md-6 campo"><label>Objetivo afetado</label><input class="form-control" id="f_objetivo" maxlength="1000" placeholder="Qual objetivo fica ameaçado se o evento ocorrer?"></div>' +
      '<div class="col-md-6 campo"><label>Partes interessadas</label><input class="form-control" id="f_partes" maxlength="1000" placeholder="Quem é afetado ou precisa ser consultado?"></div>' +
      '<div class="col-md-3 campo"><label>Categoria</label><select class="form-select" id="f_categoria"><option value=""></option>' + o(E.CATEGORIAS) + '</select></div>' +
      '<div class="col-md-3 campo"><label>Etapa / status</label><select class="form-select" id="f_status">' + o(E.STATUS_RISCO) + '</select></div>' +
      '<div class="col-md-6 campo"><label>Proprietário do risco (responsável)</label><input class="form-control" id="f_responsavel" maxlength="300" placeholder="Quem responde por este risco?"></div>' +
      '<div class="col-md-6 campo"><label>Descrição do risco</label><textarea class="form-control" id="f_descricao" rows="3"></textarea></div>' +
      '<div class="col-md-6 campo"><label>Consequências</label><textarea class="form-control" id="f_consequencias" rows="3"></textarea></div></div></div></div>' +
      '<div class="cartao mb-3"><h2><span class="passo">2</span><i class="bi bi-diagram-3"></i> Análise das causas — probabilidade e impacto inerentes <span class="sp"></span><button class="btn btn-success btn-sm" data-on-click="Risco.addFator()"><i class="bi bi-plus-lg"></i> Causa</button></h2><div class="corpo"><div class="ajuda mb-1">Cada causa tem probabilidade e impacto inerentes (antes de qualquer controle). Depois de definir a resposta ao risco (seção 3), os controles de cada causa são cadastrados na seção 4.</div><div id="fatores"></div><div class="vazio" id="semFatores" style="padding:26px">Nenhuma causa cadastrada. Use “+ Causa” e descreva a causa do risco.</div></div></div>' +
      '<div class="cartao mb-3"><h2><span class="passo">3</span><i class="bi bi-signpost-split"></i> Resposta ao risco e apetite</h2><div class="corpo"><div class="ajuda mb-1">Com base nas causas e na análise inerente, defina como o risco será tratado: com <b>Reduzir</b> ou <b>Compartilhar</b> abrem-se os controles, seus planos de ação e o monitoramento (seção 4); com <b>Evitar</b> ou <b>Aceitar</b> eles não se aplicam e o risco é avaliado frente ao apetite.</div><div class="row g-3"><div class="col-md-4 campo"><label>Resposta ao risco (COSO)</label><select class="form-select" id="f_resposta">' + o(E.RESPOSTAS) + '</select></div><div class="col-md-8 campo"><div class="dica mt-3" id="dicaResposta">Escolha entre evitar, reduzir, compartilhar ou aceitar o risco.</div></div>' +
      '<div class="col-12 campo"><label>Justificativa da decisão</label><textarea class="form-control" id="f_resposta_just" rows="2" placeholder="Por que esta resposta é a adequada?"></textarea></div><div id="blocoAceite" class="col-12 row g-3 m-0 p-0" style="display:none"><div class="col-md-6 campo"><label>Aceitação aprovada por (autoridade)</label><input class="form-control" id="f_aceite_por" maxlength="300" placeholder="Quem autorizou conviver com este risco?"></div><div class="col-md-3 campo"><label>Validade da aceitação</label><div id="slotAceiteVal"></div></div></div></div><div class="avaliacao mt-3" id="veredito"></div></div></div>' +
      '<div class="cartao mb-3"><h2><span class="passo">4</span><i class="bi bi-shield-check"></i> Controles e planos de ação</h2><div class="corpo"><div class="ajuda mb-1">Para cada causa, cadastre os controles (com a probabilidade e o impacto esperados <b>depois</b> do controle) e, em cada controle, os planos de ação e o monitoramento.</div><div class="resumo-ctl" id="resCtl"></div><div id="controles"></div></div></div>' +
      '<div class="cartao"><h2><span class="passo">5</span><i class="bi bi-arrow-repeat"></i> Monitoramento e análise crítica</h2><div class="corpo"><div class="row g-3 align-items-end"><div class="col-md-3 campo"><label>Última revisão</label><div class="form-control-plaintext fw-semibold" id="ultRev">—</div></div><div class="col-md-3 campo"><label>Próxima revisão</label><div id="slotProxRev"></div></div><div class="col-md-6"><button class="btn btn-success" data-on-click="Risco.revisarAgora()" id="bRev"><i class="bi bi-clipboard-check"></i> Registrar revisão agora</button></div></div><div class="mt-3" id="histRev"></div>' +
      '<h3 class="sub-tit mt-4"><i class="bi bi-binoculars"></i> Monitoramento dos controles e planos de ação</h3><div class="ajuda mb-2">Visão geral, controle a controle, dos planos de ação e dos registros de monitoramento. Para incluir um plano ou um registro, use o botão do próprio controle, na seção 4.</div><div id="monResumo"></div></div></div></div>' +
      '<aside><div class="cartao resumo-alertas mb-3" id="boxAlertas"><h2><i class="bi bi-bell"></i> Alertas deste risco</h2><div class="corpo" id="alertas"></div></div><div class="cartao resumo"><h2><i class="bi bi-bullseye"></i> Avaliação do risco</h2><div class="corpo" id="resumo"></div></div></aside></div></div>';
  }

  // ---------- roteador ----------
  var TELAS = { '/painelrisco': ['painelrisco', telaPainel], '/alertas': ['alertas', telaAlertas], '/riscos': ['riscos', telaRiscos], '/planos': ['planos', telaPlanos], '/relatorio': ['relatorio', telaRelatorio], '/config': ['', telaConfig], '/dados': ['', telaDados], '/metodo': ['metodo', telaMetodo], '/risco': ['riscos', telaRisco], '/folha': ['processos', function () { return FolhaHost('folha'); }], '/diagrama': ['processos', function () { return FolhaHost('diagrama'); }], '/impfolha': ['processos', function () { return FolhaHost('imprimir'); }] };
  /** Contêiner das telas do Folha (folha de dados, diagrama, impressão); o roteador as executa após montar a moldura. */
  var FOLHA_HTML_BASE = '<div class="modal fade" id="mAvisos" tabindex="-1"><div class="modal-dialog"><div class="modal-content"><div class="modal-header"><h5 class="modal-title"><i class="bi bi-exclamation-triangle text-warning"></i> Pontos de atenção</h5><button class="btn-close" data-bs-dismiss="modal"></button></div><div class="modal-body"><p>O diagrama foi gerado, mas algumas coisas merecem conferência:</p><ul class="avisos" id="avLista"></ul></div><div class="modal-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Voltar e corrigir</button><a class="btn btn-primary" id="avAbrir" href="#/diagrama">Abrir o diagrama</a></div></div></div></div><div id="tipo-pop"></div>';
  function FolhaHost(nome) {
    var id = parseInt(Nav.q().id, 10) || 0, c = id ? E.processoCarregar(id) : null;
    if (!c) { Nav.ir('#/processos'); return null; }
    w.__folhaTela = nome;
    return '<div id="fraiz" class="folha-host ' + (nome === 'diagrama' ? 'f-diag' : '') + '"></div>' + FOLHA_HTML_BASE;
  }
  function M_nome(id) { var c = E.processoCarregar(parseInt(id, 10) || 0); return c ? c.nome : ''; }
  /** Registro de módulos: cada módulo (cva.js, indicadores.js, valor.js…) registra suas rotas aqui.
   *  Modulos.registrar('/cva', { ativo:'cva', titulo:'CVA', html:function(q){return '<div class=pagina>…</div>';}, apos:function(q){…} }) */
  var Modulos = w.Modulos = { telas: {}, registrar: function (rota, cfg) { this.telas[rota] = cfg; } };
  Modulos.registrar('/guia', { ativo: 'guia', titulo: 'Guia do Usuário', html: function () { return w.Guia ? w.Guia.html() : ''; }, apos: function () { if (w.Guia && w.Guia.apos) w.Guia.apos(); } });
  var rotaOcupada = false;
  /** Falha ao montar uma tela: mostra o motivo e um caminho de volta (nunca deixa a janela em branco). */
  function falha(e) {
    var r = document.getElementById('raiz'); if (!r) return;
    r.insertAdjacentHTML('afterbegin', '<div class="pagina"><div class="cartao"><div class="vazio text-danger">Não foi possível montar esta tela: ' + h(MsgErro.texto(e)) + '<br><br><a class="btn btn-sm btn-outline-secondary" href="#/">Voltar ao painel</a></div></div></div>');
  }
  function rota() {
    var r = parse(), mod = Modulos.telas[r.rota] || (TELAS[r.rota] ? null : Modulos.telas['/']), t = mod ? [mod.ativo, mod.html] : TELAS[r.rota];
    if (r.rota === '/metodo') { Nav.ir('#/guia'); return; }
    var sair = w.__riscoSair ? w.__riscoSair() : Promise.resolve();
    w.__riscoSair = null;
    sair.then(function () {
      Nav.atual = location.hash;
      var corpo;
      try { var cx = SUB_RISCOS[t[0]] ? ctxRisco(r.q) : null; if (cx && !r.q.ambiente) r.q.ambiente = cx.nome; corpo = t[1](r.q); } catch (e) { console.error(e); corpo = '<div class="pagina"><div class="cartao"><div class="vazio text-danger">Erro ao montar a tela: ' + h(MsgErro.texto(e)) + '</div></div></div>'; }
      if (corpo == null) return;
      moldura(t[0], mod ? mod.titulo : (tituloBase[r.rota] || APP_NOME), corpo);
      if (mod && mod.apos) { try { mod.apos(r.q); } catch (e) { console.error(e); } }
      if (r.rota === '/risco') { document.title = (w.Risco.estado.R.id ? 'Risco — ' + w.Risco.estado.R.nome : 'Novo risco') + ' — ' + APP_NOME; try { w.Risco.iniciar(); } catch (e) { console.error(e); falha(e); } }
      if (w.__folhaTela && /^\/(folha|diagrama|impfolha)$/.test(r.rota)) { var ft = w.__folhaTela; w.__folhaTela = null; document.title = (tituloBase[r.rota]) + ' — ' + APP_NOME; try { Common.executar(ft); } catch (e) { console.error(e); falha(e); } }
    }).catch(function (e) { console.error(e); falha(e); });
  }
  w.addEventListener('hashchange', function () { if (location.hash !== Nav.atual) rota(); });
  w.Rota = rota;
})(window);
