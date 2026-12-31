/* org.js — organizações. A organização é a dona da Cadeia de Valor, do Planejamento Estratégico e de tudo o que deles decorre
 * (processos, projetos, indicadores, riscos, valor estratégico). O banco guarda várias organizações; só a ATIVA fica "viva" nas telas.
 * As demais ficam guardadas, de forma compacta, em `org_arquivo`. Trocar de organização no Painel guarda a atual e carrega a escolhida,
 * de modo que o efeito é em cascata em todos os módulos, sem que nenhuma tela precise filtrar por organização.
 * Configurações do aplicativo (`config`) e usuários valem para todas as organizações. */
(function (w) {
  'use strict';
  var Org = w.Org = w.Org || {};
  var GLOBAIS = ['config', 'usuarios', 'sec_usuarios', 'sec_auditoria', 'sec_acesso', 'sec_retomada'];            // não acompanham a organização
  var h = function (s) { return w.E && E.esc ? E.esc(s) : String(s); };
  var recarregar = false;

  DB.migracao('org-001-ativa', function () {
    try { DB.db.run('ALTER TABLE organizacoes ADD COLUMN ativa INTEGER DEFAULT 0'); } catch (e) { /* já existe */ }
    DB.db.run('CREATE TABLE IF NOT EXISTS org_arquivo (organizacao_id INTEGER PRIMARY KEY, payload TEXT, tam INTEGER DEFAULT 0, atualizado_em TEXT)');
    // a "unidade" informada na versão anterior passa a ser a identificação da organização
    var sg = '', nm = '';
    try { sg = (DB.one("SELECT valor FROM config WHERE chave = 'unidade_sigla'") || {}).valor || ''; nm = (DB.one("SELECT valor FROM config WHERE chave = 'unidade_nome'") || {}).valor || ''; } catch (e) {}
    var p = DB.one('SELECT id FROM organizacoes ORDER BY id LIMIT 1');
    if (!p) { DB.db.run("INSERT INTO organizacoes (id, nome, codigo) VALUES (1, 'Organização', 'ORG')"); p = { id: 1 }; }
    if (sg) { try { DB.db.run('UPDATE organizacoes SET codigo = ?, nome = ? WHERE id = ?', [sg, nm || sg, p.id]); } catch (e) { /* sigla repetida: mantém */ } }
    if (!DB.one('SELECT 1 AS x FROM organizacoes WHERE ativa = 1')) DB.db.run('UPDATE organizacoes SET ativa = 1 WHERE id = ?', [p.id]);
  });

  Org.lista = function () { return DB.all('SELECT o.id, o.nome, o.codigo, o.ativa, (SELECT tam FROM org_arquivo a WHERE a.organizacao_id = o.id) AS tam FROM organizacoes o ORDER BY o.codigo COLLATE NOCASE'); };
  Org.ativa = function () { try { return DB.one('SELECT id, nome, codigo FROM organizacoes WHERE ativa = 1 ORDER BY id LIMIT 1') || DB.one('SELECT id, nome, codigo FROM organizacoes ORDER BY id LIMIT 1') || null; } catch (e) { return null; } };
  Org.achar = function (codigo) { return DB.one('SELECT id, nome, codigo FROM organizacoes WHERE codigo = ? COLLATE NOCASE', [String(codigo || '').trim()]); };
  Org.rotulo = function (o) { o = o || Org.ativa(); return o ? (o.codigo && o.nome && o.nome !== o.codigo ? o.codigo + ' — ' + o.nome : (o.codigo || o.nome)) : ''; };

  Org.criar = function (codigo, nome) {
    if (w.SEC) SEC.exigir('admin', 'Criar organização é restrito ao Administrador.');
    codigo = String(codigo || '').trim(); nome = String(nome || '').trim() || codigo;
    if (!codigo) throw new Error('Informe a sigla da organização.');
    if (Org.achar(codigo)) throw new Error('Já existe uma organização com a sigla ' + codigo + '.');
    DB.run('INSERT INTO organizacoes (nome, codigo, ativa) VALUES (?, ?, 0)', [nome, codigo]); DB.sujo();
    return Org.achar(codigo).id;
  };
  Org.salvar = function (id, codigo, nome) {
    codigo = String(codigo || '').trim(); nome = String(nome || '').trim() || codigo;
    if (!codigo) throw new Error('Informe a sigla da organização.');
    var outra = Org.achar(codigo); if (outra && outra.id !== id) throw new Error('Já existe uma organização com a sigla ' + codigo + '.');
    DB.run('UPDATE organizacoes SET codigo = ?, nome = ? WHERE id = ?', [codigo, nome, id]); DB.sujo();
  };

  /** Torna a organização ativa: guarda os dados da atual e carrega os da escolhida (vazio, se for nova). Síncrono. */
  Org.ativar = function (id) {
    if (w.SEC && SEC.usuario) SEC.exigir('editor', 'Seu perfil (Leitor) não permite trocar de organização.');
    var atual = Org.ativa(), alvo = DB.one('SELECT id FROM organizacoes WHERE id = ?', [id]); if (!alvo) throw new Error('Organização não encontrada.');
    if (atual && atual.id === alvo.id) return false;
    var P = w.Pacote, guardou = false;
    if (atual) {
      var txt = P.jsonStr(P.coletar(GLOBAIS));
      DB.run('INSERT OR REPLACE INTO org_arquivo (organizacao_id, payload, tam, atualizado_em) VALUES (?, ?, ?, ?)', [atual.id, txt, txt.length, new Date().toISOString()]); guardou = true;
    }
    try {
      var row = DB.one('SELECT payload FROM org_arquivo WHERE organizacao_id = ?', [alvo.id]);
      var o = row && row.payload ? JSON.parse(row.payload) : { formato: 'axia-pacote', versao: '4.0', tabelas: {} };
      P.aplicar(o, 'substituir', { ignorar: GLOBAIS });
    } catch (e) {
      if (guardou) DB.run('DELETE FROM org_arquivo WHERE organizacao_id = ?', [atual.id]);
      throw e;
    }
    DB.run('DELETE FROM org_arquivo WHERE organizacao_id = ?', [alvo.id]);
    DB.run('UPDATE organizacoes SET ativa = CASE WHEN id = ? THEN 1 ELSE 0 END', [alvo.id]); DB.sujo();
    if (w.SEC) SEC.audit('organizacao', 'ativar ' + alvo.id);
    return true;
  };

  Org.excluir = function (id) {
    if (w.SEC) SEC.exigir('admin', 'Excluir organização é restrito ao Administrador.');
    id = parseInt(id, 10) || 0;
    var org = DB.one('SELECT id, codigo, nome, ativa FROM organizacoes WHERE id = ?', [id]);
    if (!org) throw new Error('Organização não encontrada.');
    var n = (DB.one('SELECT COUNT(*) AS n FROM organizacoes') || {}).n || 0;
    if (n < 2) throw new Error('É preciso manter ao menos uma organização no sistema.');
    var a = Org.ativa();
    // Se for a ativa, troca para outra antes de apagar (dados vivos da ativa seriam perdidos sem arquivar)
    if (a && a.id === id) {
      var outra = DB.one('SELECT id FROM organizacoes WHERE id <> ? ORDER BY ativa DESC, id LIMIT 1', [id]);
      if (!outra) throw new Error('É preciso manter ao menos uma organização no sistema.');
      Org.ativar(outra.id); // arquiva os dados da que será excluída em org_arquivo
    }
    DB.run('DELETE FROM org_arquivo WHERE organizacao_id = ?', [id]);
    DB.run('DELETE FROM organizacoes WHERE id = ?', [id]);
    try { if (DB.persistir) DB.persistir(); else DB.sujo(); } catch (eP) { try { DB.sujo(); } catch (e2) {} }
    if (w.SEC) SEC.audit('organizacao', 'excluir ' + (org.codigo || id));
  };

  /** Pacote com os dados de uma organização (a ativa vem do banco vivo; as demais, do arquivo interno). */
  Org.pacoteDe = function (id) {
    var a = Org.ativa(); if (a && a.id === id) return Pacote.coletar();
    var org = DB.one('SELECT nome, codigo FROM organizacoes WHERE id = ?', [id]), row = DB.one('SELECT payload FROM org_arquivo WHERE organizacao_id = ?', [id]);
    var o = row && row.payload ? JSON.parse(row.payload) : { formato: 'axia-pacote', versao: '4.0', tabelas: {} };
    o.unidade = org.codigo; o.unidade_nome = org.nome; o.gerado_em = new Date().toISOString(); o.aplicativo = 'Valor-E ' + (w.APP_VERSAO || '');
    return o;
  };
  Org.exportar = function (id, fmt) {
    var o = Org.pacoteDe(id), org = DB.one('SELECT codigo FROM organizacoes WHERE id = ?', [id]);
    var nome = 'valore-' + String(org.codigo).replace(/[^A-Za-z0-9_-]+/g, '') + '-' + E.hoje() + (fmt === 'json' ? '.json' : '.xml');
    if (w.Pontos) Pontos.copiaExterna();
    Pacote.saida(nome, fmt === 'json' ? Pacote.jsonStr(o) : Pacote.serializarXml(o), fmt === 'json' ? 'application/json' : 'application/xml');
    if (w.SEC) SEC.audit('exportar', 'organização ' + org.codigo + ' ' + fmt);
  };

  /** Chamado antes de importar um pacote: se o arquivo é de outra organização, passa para ela (criando-a, se nova). Devolve false se o usuário desistir. */
  Org.rotear = function (o) {
    var cod = String((o && o.unidade) || '').trim(); if (!cod) return true;
    var a = Org.ativa(); if (a && String(a.codigo).toLowerCase() === cod.toLowerCase()) return true;
    var alvo = Org.achar(cod), nome = (o.unidade_nome || cod);
    var msg = alvo
      ? 'Este arquivo é da organização ' + Org.rotulo(alvo) + ', e a organização ativa agora é ' + Org.rotulo(a) + '.\n\nPara importar, o Valor-E vai abrir ' + alvo.codigo + ' (os dados de ' + (a ? a.codigo : 'a atual') + ' ficam guardados). Continuar?'
      : 'Este arquivo é de uma organização nova: ' + cod + ' — ' + nome + '.\n\nO Valor-E vai cadastrá-la e abri-la para importar (os dados de ' + (a ? a.codigo : 'a atual') + ' ficam guardados). Continuar?';
    if (!confirm(msg)) return false;
    if (w.Pontos) Pontos.criar('Antes de abrir a organização ' + cod + ' para importar', 'antes');
    var id = alvo ? alvo.id : Org.criar(cod, nome);
    Org.ativar(id); recarregar = true; Org.atualizarSelos();
    return true;
  };
  w.addEventListener('hashchange', function () { if (recarregar) { recarregar = false; Org.recarregarTela(); } });
  Org.recarregarTela = function () { SEC.recarregar(); };

  // ---- interface ----
  Org.atualizarSelos = function () { Array.prototype.forEach.call(document.querySelectorAll('.org-selo'), function (e) { e.textContent = Org.rotulo(); }); };
  /** Seletor para o cabeçalho do Painel. */
  /* Destino da importação: pergunta a qual organização encaminhar, salvo se houver uma só (a pré-definida). */
  Org.comDestino = function (fn) {
    var ls = Org.lista(), at = Org.ativa();
    if (ls.length <= 1 || !w.Mdl) { fn(); return; }
    var corpo = '<p class="small">Para qual organização esta importação deve ser encaminhada?</p>' + ls.map(function (o) {
      return '<div class="form-check"><input class="form-check-input" type="radio" name="impDest" id="impD' + o.id + '" value="' + o.id + '"' + (at && at.id === o.id ? ' checked' : '') + '><label class="form-check-label" for="impD' + o.id + '">' + h(Org.rotulo(o)) + (at && at.id === o.id ? ' <span class="text-muted small">(ativa)</span>' : '') + '</label></div>';
    }).join('') + '<div class="text-danger small mt-2" data-erro></div>';
    var feito = false;
    var d = w.Mdl('Destino da importação', corpo, function (m) {
      var r = m.querySelector('input[name=impDest]:checked'); if (!r) throw new Error('Escolha a organização de destino.');
      var id = parseInt(r.value, 10); if (!at || id !== at.id) Org.ativar(id);
      feito = true; setTimeout(fn, 0);
    }, 'Importar');
    return d;
  };

  Org.seletor = function () {
    var ls = Org.lista(); if (!ls.length) return w.Vig ? Vig.seletor() : '';
    return (w.Vig ? Vig.seletor() : '') + '<div class="d-flex align-items-center gap-2 me-3"><label class="small text-muted mb-0" for="orgSel"><i class="bi bi-building"></i> Organização</label>' +
      '<select id="orgSel" class="form-select form-select-sm" style="width:auto;max-width:280px" data-on-change="Org.trocarUI(this.value)">' +
      ls.map(function (o) { return '<option value="' + h(o.id) + '"' + (o.ativa ? ' selected' : '') + '>' + h(Org.rotulo(o)) + '</option>'; }).join('') +
      '<option value="gerir">Gerenciar organizações…</option></select></div>';
  };
  Org.trocarUI = function (v) {
    if (v === 'gerir') { Nav.ir('#/dados'); return; }
    try { Org.ativar(parseInt(v, 10)); } catch (e) { alert('Não foi possível trocar de organização: ' + MsgErro.texto(e)); return; }
    Nav.ir('#/painel'); SEC.recarregar();
  };
  function kb(n) { return n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  Org.cartao = function () {
    var ls = Org.lista();
    return '<div class="cartao mb-3" id="orgCartao"><h2><i class="bi bi-building"></i> Organizações</h2><div class="corpo">' +
      '<p class="ajuda">A <b>organização</b> é a dona da Cadeia de Valor, do Planejamento Estratégico e de tudo o que decorre deles: processos, indicadores, riscos e valor estratégico. ' +
      'Escolha a organização ativa no seletor de qualquer tela; todas as telas passam a mostrar só os dados dela. Ao importar um arquivo, o Valor-E identifica a organização pela sigla e a cadastra se for nova.</p>' +
      '<table class="table table-sm align-middle"><thead><tr><th>Sigla</th><th>Nome</th><th>Situação</th><th></th></tr></thead><tbody>' +
      ls.map(function (o) {
        return '<tr><td><b>' + h(o.codigo) + '</b></td><td>' + h(o.nome) + '</td><td>' + (o.ativa ? '<span class="badge text-bg-success">Ativa</span>' : '<span class="text-muted small">guardada' + (o.tam ? ' (' + kb(o.tam) + ')' : '') + '</span>') + '</td><td class="text-end text-nowrap">' +
          (o.ativa ? '' : '<button class="btn btn-sm btn-outline-primary" data-on-click="Org.abrirUI(' + o.id + ')">Abrir</button> ') +
          '<button class="btn btn-sm btn-outline-success" data-on-click="Org.exportar(' + (+o.id) + ',\'xml\')" title="Exportar os dados desta organização (.xml)">Exportar XML</button> ' +
          '<button class="btn btn-sm btn-outline-success" data-on-click="Org.exportar(' + (+o.id) + ',\'json\')" title="Exportar os dados desta organização (.json)">Exportar JSON</button>' +
          ' <button class="btn btn-sm btn-outline-danger" data-on-click="Org.excluirUI(' + o.id + ')" title="Excluir esta organização e todos os dados dela"><i class="bi bi-trash"></i> Excluir</button>' + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<p class="ajuda mb-0">A organização é cadastrada na <a href="#/identidade"><b>Organização</b></a> (sigla, nome e logo). Para criar outra organização, use <b>+ Nova organização</b> na Organização ou importe um arquivo: o Valor-E a cadastra pela sigla.</p></div></div>';
  };

  /* ===== Exportar / importar POR ORGANIZAÇÃO ===== */
  var FORMATO_MULTI = 'valore-organizacoes';
  function escH(s) { return h(s); }
  Org.cartaoPorOrg = function () {
    var ls = Org.lista();
    return '<div class="cartao mb-3" id="orgPor"><h2><i class="bi bi-building-up"></i> Exportar e importar por organização</h2><div class="corpo">' +
      '<p class="ajuda">Leve os dados de <b>uma ou várias organizações</b> de uma vez, ou receba o arquivo de uma organização escolhendo para onde ele vai: <b>mesclar</b> numa organização existente, <b>substituir</b> o conteúdo dela ou <b>criar</b> uma nova. Os arquivos saem como pacote portátil (.vbak), sem senha e com selo de integridade, como as demais exportações.</p>' +
      '<h6>Exportar</h6><table class="table table-sm align-middle mb-2"><thead><tr><th style="width:34px"><input type="checkbox" id="orgSelTodas" data-on-click="Org.selTodas(this.checked)" title="Marcar todas"></th><th>Sigla</th><th>Nome</th><th>Situação</th></tr></thead><tbody>' +
      ls.map(function (o) { return '<tr><td><input type="checkbox" class="orgSel" value="' + (+o.id) + '"' + (o.ativa ? ' checked' : '') + '></td><td><b>' + h(o.codigo) + '</b></td><td>' + h(o.nome) + '</td><td>' + (o.ativa ? '<span class="badge text-bg-success">Ativa</span>' : '<span class="text-muted small">guardada</span>') + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<div class="d-flex flex-wrap gap-2 mb-3"><button class="btn btn-success" data-on-click="Org.exportarSel(\'json\')">Exportar selecionadas (.json)</button><button class="btn btn-outline-success" data-on-click="Org.exportarSel(\'xml\')">Exportar uma organização (.xml)</button></div>' +
      '<div class="small text-muted mb-3">Com várias organizações marcadas o arquivo é um pacote único (.json). O formato .xml serve para uma organização por vez (intercâmbio com outros sistemas).</div>' +
      '<h6>Importar</h6><div class="d-flex flex-wrap gap-2 align-items-center mb-2"><input type="file" class="form-control" id="orgArq" accept=".json,.xml,.vbak" style="max-width:420px"><button class="btn btn-outline-primary" data-on-click="Org.lerArquivoUI()">Ler arquivo</button></div>' +
      '<div id="orgImp"></div></div></div>';
  };
  Org.selTodas = function (v) { Array.prototype.forEach.call(document.querySelectorAll('.orgSel'), function (c) { c.checked = v; }); };
  Org.exportarSel = function (fmt) {
    if (w.SEC && !SEC.tentar('editor')) return;
    var ids = Array.prototype.map.call(document.querySelectorAll('.orgSel:checked'), function (c) { return +c.value; });
    if (!ids.length) return alert('Marque ao menos uma organização.');
    if (ids.length === 1) return Org.exportar(ids[0], fmt);
    if (fmt === 'xml') return alert('O formato .xml exporta uma organização por vez. Marque só uma, ou use .json para várias.');
    var orgs = ids.map(function (id) { var o = DB.one('SELECT codigo, nome FROM organizacoes WHERE id = ?', [id]); return { codigo: o.codigo, nome: o.nome, pacote: Org.pacoteDe(id) }; });
    var pac = { formato: FORMATO_MULTI, versao: '1', gerado_em: new Date().toISOString(), aplicativo: 'Valor-E ' + (w.APP_VERSAO || ''), organizacoes: orgs };
    if (w.Pontos) Pontos.copiaExterna();
    Pacote.saida('valore-organizacoes-' + orgs.length + '-' + E.hoje() + '.json', JSON.stringify(pac), 'application/json').then(function (ok) { if (ok && w.SEC) SEC.audit('exportar', 'organizações ' + orgs.map(function (x) { return x.codigo; }).join(',') + ' json'); });
  };
  var LIDO = null;
  Org.lerArquivoUI = function (fArg) {
    var f = fArg || document.getElementById('orgArq').files[0]; if (!f) return alert('Escolha um arquivo.');
    if (w.SEC && SEC.ehProtegido(f)) { SEC.desproteger(f).then(function (f2) { Org.lerArquivoUI(f2); }, function (e) { if (e && e.message !== 'cancelado') alert(MsgErro.texto(e)); }); return; }
    if (w.SEC && !SEC.tentar('editor')) return;
    if (f.size > ((w.SEC && SEC.MAX_IMPORT_BYTES) || 80 * 1024 * 1024)) return alert('Arquivo acima do limite de segurança.');
    var fr = new FileReader(); fr.onload = function () {
      var box = document.getElementById('orgImp');
      try {
        var txt = String(fr.result); if (w.SEC) SEC.validateImportText(txt);
        var itens = [];
        if (txt.trim().charAt(0) === '{') {
          var j = JSON.parse(txt);
          if (j && j.formato === FORMATO_MULTI && Array.isArray(j.organizacoes)) itens = j.organizacoes.map(function (x) { return { codigo: String(x.codigo || ''), nome: String(x.nome || x.codigo || ''), pacote: x.pacote }; });
          else itens = [{ codigo: String(j.unidade || ''), nome: String(j.unidade_nome || j.unidade || ''), pacote: j }];
        } else {
          var po = Pacote.ler(txt); if (!po) throw new Error('Arquivo não é um pacote do Valor-E.');
          itens = [{ codigo: String(po.unidade || ''), nome: String(po.unidade_nome || po.unidade || ''), pacote: po }];
        }
        itens = itens.filter(function (x) { return x.pacote && typeof x.pacote === 'object' && x.pacote.tabelas; });
        if (!itens.length) throw new Error('Nenhuma organização encontrada no arquivo.');
        if (itens.length > 50) throw new Error('Pacote com organizações demais.');
        LIDO = { itens: itens, arquivo: f.name }; mostrarImp();
      } catch (e) { LIDO = null; box.innerHTML = '<div class="alert alert-danger small py-2 mb-0">' + h(MsgErro.texto(e)) + '</div>'; }
    }; fr.readAsText(f, 'UTF-8');
  };
  function mostrarImp() {
    var ls = Org.lista(), adm = !(w.SEC && !SEC.pode('admin')), ativa = Org.ativa();
    var box = document.getElementById('orgImp');
    /* html-seguro: contagens numéricas; nomes e ids escapados por h() */
    box.innerHTML = '<div class="alert alert-info small py-2">Arquivo <b>' + h(LIDO.arquivo) + '</b>: ' + LIDO.itens.length + ' organização(ões). Escolha o destino de cada uma.</div>' +
      '<table class="table table-sm align-middle"><thead><tr><th>No arquivo</th><th>Registros</th><th>Destino</th><th>Se for nova: sigla e nome</th></tr></thead><tbody>' +
      LIDO.itens.map(function (it, i) {
        var n = Object.keys(it.pacote.tabelas || {}).reduce(function (s, t) { var T = it.pacote.tabelas[t]; return s + ((T && T.linhas && T.linhas.length) || 0); }, 0);
        var igual = it.codigo ? Org.achar(it.codigo) : null;
        var op = ls.map(function (o) { return '<option value="' + h(o.id) + '"' + (igual ? (igual.id === o.id ? ' selected' : '') : (!it.codigo && ativa && ativa.id === o.id ? ' selected' : '')) + '>Colocar em ' + h(Org.rotulo(o)) + '</option>'; }).join('');
        var nova = adm ? '<option value="nova"' + (!igual && it.codigo ? ' selected' : '') + '>Criar organização nova</option>' : '';
        return '<tr><td><b>' + h(it.codigo || '(sem sigla)') + '</b><div class="small text-muted">' + h(it.nome) + '</div></td><td>' + n + '</td><td><select class="form-select form-select-sm orgDest" data-i="' + h(i) + '" style="min-width:230px"><option value="">— não importar —</option>' + op + nova + '</select></td>' +
          '<td><div class="d-flex gap-1"><input class="form-control form-control-sm orgNovaSigla" data-i="' + h(i) + '" style="width:110px" maxlength="20" value="' + h(igual ? '' : it.codigo) + '" placeholder="sigla"><input class="form-control form-control-sm orgNovaNome" data-i="' + h(i) + '" maxlength="100" value="' + h(igual ? '' : it.nome) + '" placeholder="nome"></div></td></tr>';
      }).join('') + '</tbody></table>' +
      '<div class="mb-2 small"><b>Modo:</b> <label class="ms-2"><input type="radio" name="orgModo" value="mesclar" checked> Mesclar (mantém o que já existe e acrescenta/atualiza)</label>' + (adm ? ' <label class="ms-3"><input type="radio" name="orgModo" value="substituir"> Substituir o conteúdo do destino</label>' : '') + '</div>' +
      '<button class="btn btn-warning" data-on-click="Org.importarSelUI()">Importar</button> <button class="btn btn-outline-secondary" data-on-click="LIDO_cancel()">Cancelar</button><pre id="orgRes" class="small mt-2 mb-0"></pre>';
  }
  w.LIDO_cancel = function () { LIDO = null; document.getElementById('orgImp').innerHTML = ''; };
  Org.importarSelUI = function () {
    if (!LIDO) return;
    var modo = (document.querySelector('input[name=orgModo]:checked') || {}).value || 'mesclar';
    if (w.SEC && !SEC.tentar(modo === 'substituir' ? 'admin' : 'editor')) return;
    var plano = [];
    Array.prototype.forEach.call(document.querySelectorAll('.orgDest'), function (s) {
      if (!s.value) return; var i = +s.getAttribute('data-i');
      plano.push({ it: LIDO.itens[i], dest: s.value, sigla: (document.querySelector('.orgNovaSigla[data-i="' + h(i) + '"]') || {}).value || '', nome: (document.querySelector('.orgNovaNome[data-i="' + h(i) + '"]') || {}).value || '' });
    });
    if (!plano.length) return alert('Escolha o destino de ao menos uma organização.');
    var alvos = {};
    var resumo = plano.map(function (p) { return (p.it.codigo || '(sem sigla)') + ' → ' + (p.dest === 'nova' ? 'nova: ' + (p.sigla || '?') : Org.rotulo(DB.one('SELECT id, nome, codigo FROM organizacoes WHERE id = ?', [+p.dest]))); }).join('\n');
    if (!confirm((modo === 'substituir' ? 'ATENÇÃO: o conteúdo dos destinos será APAGADO e substituído.\n\n' : 'Os dados serão mesclados nos destinos.\n\n') + resumo + '\n\nContinuar?')) return;
    var inicial = Org.ativa(), linhas = [];
    try {
      if (w.Pontos) Pontos.criar('Antes de importar organizações de ' + LIDO.arquivo, 'antes');
      plano.forEach(function (p) {
        var id;
        if (p.dest === 'nova') { id = Org.criar(p.sigla, p.nome || p.it.nome); }
        else id = +p.dest;
        if (modo === 'substituir' && alvos[id]) throw new Error('Dois itens do arquivo apontam para o mesmo destino em modo substituir.');
        alvos[id] = 1;
        Org.ativar(id);
        var r = Pacote.importarTexto(JSON.stringify(p.it.pacote), modo);
        if (!r) throw new Error('O conteúdo de ' + (p.it.codigo || 'uma organização') + ' não está no formato do Valor-E.');
        linhas.push('✓ ' + (p.it.codigo || '(sem sigla)') + ' → ' + Org.rotulo());
      });
      if (inicial && (!Org.ativa() || Org.ativa().id !== inicial.id)) Org.ativar(inicial.id);
      if (w.SEC) SEC.audit('importar', 'por organização: ' + linhas.length + ' (' + modo + ')');
      DB.sujo(); document.getElementById('orgRes').textContent = linhas.join('\n') + '\nConcluído. Atualizando…';
      LIDO = null; setTimeout(function () { Org.recarregarTela(); }, 900);
    } catch (e) {
      try { if (inicial && Org.ativa() && Org.ativa().id !== inicial.id) Org.ativar(inicial.id); } catch (x) {}
      document.getElementById('orgRes').textContent = linhas.join('\n') + '\nInterrompido: ' + MsgErro.texto(e) + '\nUse o ponto de restauração criado antes da importação, se precisar desfazer.';
    }
  };
  Org.abrirUI = function (id) { Org.trocarUI(String(id)); };
  Org.novaUI = function () {
    try {
      var id = Org.criar(document.getElementById('orgSigla').value, document.getElementById('orgNome').value);
      Org.ativar(id); Nav.ir('#/painel'); SEC.recarregar();
    } catch (e) { alert(MsgErro.texto(e)); }
  };
  Org.editarUI = function (id) {
    var o = DB.one('SELECT codigo, nome FROM organizacoes WHERE id = ?', [id]); if (!o) return;
    var cod = prompt('Sigla da organização:', o.codigo); if (cod === null) return;
    var nm = prompt('Nome da organização:', o.nome); if (nm === null) return;
    try { Org.salvar(id, cod, nm); Nav.ir('#/dados'); SEC.recarregar(); } catch (e) { alert(MsgErro.texto(e)); }
  };
  Org.excluirUI = function (id) {
    var o = DB.one('SELECT id, codigo, nome, ativa FROM organizacoes WHERE id = ?', [id]); if (!o) return;
    var n = (DB.one('SELECT COUNT(*) AS n FROM organizacoes') || {}).n || 0;
    if (n < 2) { alert('É preciso manter ao menos uma organização no sistema.'); return; }
    var rot = o.codigo + (o.nome && o.nome !== o.codigo ? ' — ' + o.nome : '');
    var msg = 'Excluir permanentemente a organização "' + rot + '"?\n\n' +
      'Serão apagados TODOS os dados guardados dela (cadeia de valor, planejamento estratégico, processos, indicadores, riscos e valor estratégico).\n\n' +
      'Esta ação não pode ser desfeita. Exporte um backup antes, se precisar.';
    if (o.ativa) msg += '\n\nEsta é a organização ATIVA: o sistema abrirá outra organização antes de excluí-la.';
    if (!confirm(msg)) return;
    if (!confirm('Confirma a exclusão definitiva de "' + (o.codigo || '') + '"?')) return;
    try {
      Org.excluir(id);
      alert('Organização excluída.');
      if (w.Nav) Nav.ir('#/dados');
      if (w.SEC && SEC.recarregar) SEC.recarregar();
      else if (w.Org && Org.recarregarTela) Org.recarregarTela();
      else location.reload();
    } catch (e) { alert(MsgErro.texto(e)); }
  };
})(window);
