/* org_sub.js — organização superior e subordinadas. A relação é feita ao nível dos INDICADORES: o macroprocesso da cadeia de valor
 * e as dimensões das capacidades da organização superior enxergam e vinculam os indicadores dos processos das subordinadas.
 * Cada indicador vinculado vira um "espelho" no banco da superior (copia a definição, as metas e os lançamentos; o nome leva a sigla
 * da subordinada) e é atualizado a partir dos dados guardados da subordinada. Assim IHC, relatórios e telas funcionam sem mudança. */
(function (w) {
  'use strict';
  var h = function (s) { return w.E && E.esc ? E.esc(s) : String(s); };
  var Sub = w.OrgSub = {};
  DB.migracao('valor-030-org-superior', function () { try { DB.db.run('ALTER TABLE organizacoes ADD COLUMN superior_id INTEGER'); } catch (e) { /* já existe */ } });
  DB.migracao('valor-031-ind-origem', function () {
    ['org_origem_id INTEGER', 'ind_origem_id INTEGER', 'origem_sync TEXT'].forEach(function (c) { try { /* sql-seguro: lista constante de definições de coluna */ DB.db.run('ALTER TABLE indicadores ADD COLUMN ' + c); } catch (e) { /* já existe */ } });
  });

  function ativa() { return w.Org ? Org.ativa() : null; }
  Sub.superior = function (orgId) { var o = DB.one('SELECT superior_id FROM organizacoes WHERE id = ?', [orgId]); return o && o.superior_id ? DB.one('SELECT id, nome, codigo FROM organizacoes WHERE id = ?', [o.superior_id]) : null; };
  Sub.subordinadas = function (orgId) {
    var a = orgId ? { id: orgId } : ativa(); if (!a) return [];
    try { return DB.all('SELECT id, nome, codigo FROM organizacoes WHERE superior_id = ? ORDER BY codigo COLLATE NOCASE', [a.id]); } catch (e) { return []; }
  };
  Sub.tem = function () { return Sub.subordinadas().length > 0; };
  /** Define a organização superior (evita ciclos: a superior não pode ser a própria nem descender dela). */
  Sub.definirSuperior = function (orgId, supId) {
    supId = +supId || null;
    if (supId) {
      if (supId === +orgId) throw new Error('A organização não pode ser superior de si mesma.');
      var x = supId, n = 0; while (x && n++ < 20) { var s = DB.one('SELECT superior_id FROM organizacoes WHERE id = ?', [x]); x = s ? s.superior_id : null; if (x && +x === +orgId) throw new Error('Essa escolha criaria um ciclo na hierarquia das organizações.'); }
    }
    DB.run('UPDATE organizacoes SET superior_id = ? WHERE id = ?', [supId, orgId]); DB.sujo();
  };

  /** Executa fn sobre uma CÓPIA SOMENTE-LEITURA dos dados guardados da organização (ou sobre o banco vivo, se ela for a ativa). */
  Sub.vista = function (orgId, fn) {
    var at = ativa(); if (at && +at.id === +orgId) return fn();
    var row = DB.one('SELECT payload FROM org_arquivo WHERE organizacao_id = ?', [orgId]);
    if (!row || !row.payload) return null;
    var P; try { P = JSON.parse(row.payload); } catch (e) { return null; }
    var tmp = new DB.SQL.Database();
    try {
      tmp.run('PRAGMA foreign_keys = OFF');
      DB.all("SELECT sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND sql IS NOT NULL").forEach(function (t) { try { tmp.run(t.sql); } catch (e) { /* tabela fora do necessário */ } });
      Object.keys(P.tabelas || {}).forEach(function (n) {
        var X = P.tabelas[n]; if (!X || !X.colunas || !X.linhas) return;
        var ex; try { ex = tmp.exec('PRAGMA table_info(' + DB.ident(n) + ')'); } catch (e) { return; }
        var nomes = ex.length ? ex[0].values.map(function (r) { return r[1]; }) : []; if (!nomes.length) return;
        var idx = []; X.colunas.forEach(function (c, i) { if (nomes.indexOf(c) >= 0) idx.push(i); }); if (!idx.length) return;
        var sql = 'INSERT OR REPLACE INTO ' + DB.ident(n) + ' (' + idx.map(function (i) { return DB.ident(X.colunas[i]); }).join(',') + ') VALUES (' + idx.map(function () { return '?'; }).join(',') + ')';
        X.linhas.forEach(function (l) { try { tmp.run(sql, idx.map(function (i) { return l[i] == null ? null : l[i]; })); } catch (e) { /* linha inválida */ } });
      });
    } catch (e) { try { tmp.close(); } catch (e2) { } return null; }
    var orig = DB.usar(tmp);
    try { return fn(); } finally { DB.usar(orig); try { tmp.close(); } catch (e3) { } }
  };

  /** Indicadores simples (de processos, projetos e planos) de uma subordinada, com o último valor. */
  Sub.listar = function (orgId) {
    var r = Sub.vista(orgId, function () {
      var l = []; try {
        l = DB.all("SELECT i.id, i.codigo, i.nome, i.unidade, i.polaridade, COALESCE(i.tipo,'simples') tipo, (CASE WHEN i.projeto_id IS NOT NULL OR i.iniciativa_id IS NOT NULL THEN 'projeto' WHEN i.plano_acao_id IS NOT NULL THEN 'plano' WHEN i.processo_id IS NOT NULL OR EXISTS (SELECT 1 FROM ind_processos x WHERE x.indicador_id = i.id) THEN 'processo' ELSE '' END) AS vinculo, " +
          "COALESCE((SELECT p.nome FROM ind_processos x JOIN processos p ON p.id = x.processo_id WHERE x.indicador_id = i.id LIMIT 1), (SELECT nome FROM processos WHERE id = i.processo_id), " +
          "(SELECT 'Projeto: ' || nome FROM projetos WHERE id = i.projeto_id), (SELECT 'Plano de ação: ' || nome FROM planos_acao WHERE id = i.plano_acao_id), '') AS origem, " +
          "(SELECT valor FROM lanc_ind WHERE indicador_id = i.id ORDER BY mes_ano DESC LIMIT 1) AS ultimo, (SELECT mes_ano FROM lanc_ind WHERE indicador_id = i.id ORDER BY mes_ano DESC LIMIT 1) AS mes " +
          "FROM indicadores i WHERE COALESCE(i.status,'ativo') <> 'inativo' AND COALESCE(i.tipo,'simples') = 'simples' ORDER BY origem, i.codigo, i.nome");
      } catch (e) { l = []; }
      return l;
    });
    return r || [];
  };

  function colunasLocais(t) { return DB.all('PRAGMA table_info(' + DB.ident(t) + ')').map(function (c) { return c.name; }); }
  function copiar(linha, cols, fora) { var o = {}; cols.forEach(function (c) { if (fora.indexOf(c) < 0 && linha[c] !== undefined) o[c] = linha[c]; }); return o; }
  function inserir(t, o) { var k = Object.keys(o); DB.run('INSERT INTO ' + DB.ident(t) + ' (' + k.map(DB.ident).join(',') + ') VALUES (' + k.map(function () { return '?'; }).join(',') + ')', k.map(function (x) { return o[x]; })); }

  /** Cria ou atualiza o espelho local do indicador da subordinada; devolve o id local. dest: { macro } para vincular ao macroprocesso. */
  Sub.espelhar = function (orgId, indId, dest) {
    dest = dest || {};
    var org = DB.one('SELECT id, nome, codigo FROM organizacoes WHERE id = ?', [orgId]); if (!org) throw new Error('Organização não encontrada.');
    var dados = Sub.vista(orgId, function () {
      var i = DB.one('SELECT * FROM indicadores WHERE id = ?', [indId]); if (!i) return null;
      return { i: i, c: DB.all('SELECT * FROM ind_ciclos WHERE indicador_id = ?', [indId]), l: DB.all('SELECT * FROM lanc_ind WHERE indicador_id = ?', [indId]) };
    });
    if (!dados) throw new Error('Não foi possível ler o indicador da organização ' + org.codigo + '. Abra-a ao menos uma vez para que seus dados fiquem guardados.');
    var loc = DB.one('SELECT id, macro_id FROM indicadores WHERE org_origem_id = ? AND ind_origem_id = ?', [orgId, indId]);
    var fora = ['id', 'processo_id', 'projeto_id', 'plano_acao_id', 'macro_id', 'org_origem_id', 'ind_origem_id', 'origem_sync', 'tipo', 'nome', 'codigo', 'status', 'om_responsavel'];
    var base = copiar(dados.i, colunasLocais('indicadores'), fora);
    base.tipo = 'simples'; base.status = 'ativo'; base.nome = '[' + org.codigo + '] ' + dados.i.nome;
    base.om_responsavel = org.codigo + (dados.i.om_responsavel ? ' · ' + dados.i.om_responsavel : (dados.i.responsavel ? ' · ' + dados.i.responsavel : ''));
    base.org_origem_id = orgId; base.ind_origem_id = indId; base.origem_sync = new Date().toISOString();
    var id;
    DB.tx(function () {
      if (loc) {
        id = loc.id; var k = Object.keys(base);
        DB.run('UPDATE indicadores SET ' + k.map(function (x) { return DB.ident(x) + ' = ?'; }).join(', ') + ' WHERE id = ?', k.map(function (x) { return base[x]; }).concat([id]));
        if (dest.macro) DB.run('UPDATE indicadores SET macro_id = ? WHERE id = ?', [dest.macro, id]);
        DB.run('DELETE FROM ind_ciclos WHERE indicador_id = ?', [id]); DB.run('DELETE FROM lanc_ind WHERE indicador_id = ?', [id]);
      } else {
        var cod = org.codigo + '-' + (dados.i.codigo || indId), n = 1, c0 = cod; while (DB.one('SELECT 1 x FROM indicadores WHERE codigo = ?', [cod])) cod = c0 + '-' + (++n);
        base.codigo = cod; base.macro_id = dest.macro || null; inserir('indicadores', base); id = DB.lastId();
      }
      var cc = colunasLocais('ind_ciclos'), cl = colunasLocais('lanc_ind');
      dados.c.forEach(function (x) { var o = copiar(x, cc, ['id', 'indicador_id']); o.indicador_id = id; inserir('ind_ciclos', o); });
      dados.l.forEach(function (x) { var o = copiar(x, cl, ['id', 'indicador_id']); o.indicador_id = id; inserir('lanc_ind', o); });
    });
    DB.sujo(); return id;
  };
  /** Atualiza todos os espelhos a partir dos dados guardados das subordinadas. Devolve { ok, falhas }. */
  Sub.sincronizar = function () {
    var r = { ok: 0, falhas: 0 };
    DB.all('SELECT org_origem_id o, ind_origem_id i FROM indicadores WHERE org_origem_id IS NOT NULL').forEach(function (x) { try { Sub.espelhar(x.o, x.i, {}); r.ok++; } catch (e) { r.falhas++; } });
    return r;
  };

  /** Escolha dos indicadores das subordinadas. dest: { macro } ou { fator }. */
  Sub.escolher = function (dest) {
    var subs = Sub.subordinadas();
    var ja = {}; DB.all('SELECT org_origem_id o, ind_origem_id i, id FROM indicadores WHERE org_origem_id IS NOT NULL').forEach(function (x) { ja[x.o + ':' + x.i] = x.id; });
    var vinc = {}; if (dest.fator) DB.all('SELECT indicador_id FROM indicador_fatores WHERE fator_id = ?', [dest.fator]).forEach(function (x) { vinc[x.indicador_id] = 1; });
    if (dest.macro) DB.all('SELECT id FROM indicadores WHERE macro_id = ? AND org_origem_id IS NOT NULL', [dest.macro]).forEach(function (x) { vinc[x.id] = 1; });
    var corpo = '', total = 0, at = ativa();
    /* indicadores da própria organização (processos, projetos e planos; no macroprocesso, os dos processos dele) */
    var prop = DB.all("SELECT i.id, i.codigo, i.nome, i.unidade, COALESCE(i.tipo,'simples') tipo, " +
      "COALESCE((SELECT p.nome FROM processos p WHERE p.id = i.processo_id), (SELECT 'Projeto: ' || nome FROM projetos WHERE id = i.projeto_id), (SELECT 'Plano de ação: ' || nome FROM planos_acao WHERE id = i.plano_acao_id), '') AS origem, " +
      "(CASE WHEN i.projeto_id IS NOT NULL OR i.iniciativa_id IS NOT NULL THEN 'projeto' WHEN i.plano_acao_id IS NOT NULL THEN 'plano' WHEN i.processo_id IS NOT NULL OR EXISTS (SELECT 1 FROM ind_processos x WHERE x.indicador_id = i.id) THEN 'processo' ELSE '' END) AS vinculo, " +
      "(SELECT valor FROM lanc_ind WHERE indicador_id = i.id ORDER BY mes_ano DESC LIMIT 1) AS ultimo, " +
      "(CASE WHEN i.macro_id IS NOT NULL THEN 1 WHEN EXISTS (SELECT 1 FROM ind_processos x JOIN processos p ON p.id = x.processo_id WHERE x.indicador_id = i.id AND p.macro_id = ?) THEN 1 ELSE 0 END) AS noMacro " +
      "FROM indicadores i WHERE i.org_origem_id IS NULL AND COALESCE(i.status,'ativo') <> 'inativo' AND COALESCE(i.tipo,'simples') <> 'composto' ORDER BY origem, i.codigo", [dest.macro || 0]);
    if (dest.macro) prop = prop.filter(function (x) { return x.vinculo === 'processo' && x.noMacro; });
    if (prop.length) {
      corpo += '<div class="fw-semibold mt-2 mb-1"><i class="bi bi-building"></i> ' + h(at ? at.codigo + ' — ' + at.nome : 'Esta organização') + ' <span class="badge text-bg-light border">própria</span></div><table class="table table-sm align-middle mb-2"><tbody>' + prop.map(function (x) {
        var jaV = dest.macro ? true : !!vinc[x.id]; total++;
        return '<tr><td style="width:34px"><input type="checkbox" class="form-check-input oprop" data-i="' + x.id + '"' + (jaV ? ' checked disabled' : '') + '></td><td><b>' + h(x.codigo || '') + '</b> ' + h(x.nome) +
          '<div class="small muted">' + h(x.origem || '') + (x.ultimo != null ? ' · último valor: ' + h(x.ultimo) + ' ' + h(x.unidade || '') : '') + (jaV ? (dest.macro ? ' · já pertence a este macroprocesso' : ' · já vinculado') : '') + '</div></td></tr>';
      }).join('') + '</tbody></table>';
    }
    subs.forEach(function (o) {
      var L = Sub.listar(o.id); if (dest.macro) L = L.filter(function (x) { return x.vinculo === 'processo'; });   /* macroprocesso: só indicadores de processos; dimensões: processos, projetos e planos */
      corpo += '<div class="fw-semibold mt-2 mb-1"><i class="bi bi-buildings"></i> ' + h(o.codigo) + ' — ' + h(o.nome) + '</div>';
      if (!L.length) { corpo += '<p class="vazio small mb-1">Sem indicadores disponíveis' + (dest.macro ? ' de processos' : '') + ' (a organização precisa ter sido aberta e ter indicadores cadastrados).</p>'; return; }
      corpo += '<table class="table table-sm align-middle mb-2"><tbody>' + L.map(function (x) {
        var key = o.id + ':' + x.id, ld = ja[key], jaV = ld && vinc[ld]; total++;
        return '<tr><td style="width:34px"><input type="checkbox" class="form-check-input osub" data-o="' + o.id + '" data-i="' + x.id + '"' + (jaV ? ' checked disabled' : '') + '></td><td><b>' + h(x.codigo || '') + '</b> ' + h(x.nome) +
          '<div class="small muted">' + h(x.origem || '') + (x.ultimo != null ? ' · último valor: ' + h(x.ultimo) + ' ' + h(x.unidade || '') : '') + (jaV ? ' · já vinculado' : '') + '</div></td></tr>';
      }).join('') + '</tbody></table>';
    });
    var d = w.Mdl('Indicadores da organização e das subordinadas', '<p class="small muted">' + (dest.macro ? 'Macroprocesso: são oferecidos os indicadores dos <b>processos</b> da organização e das subordinadas. ' : 'Dimensão: são oferecidos os indicadores de <b>processos</b> da organização e das subordinadas. ') + 'Os das subordinadas passam a aparecer aqui com a sigla da organização de origem e são atualizados a partir dos dados guardados dela.</p>' + corpo, function (dd) {
      var sel = Array.prototype.slice.call(dd.querySelectorAll('.osub:checked:not(:disabled), .oprop:checked:not(:disabled)')); if (!sel.length) throw new Error('Marque ao menos um indicador.');
      sel.filter(function (c) { return c.classList.contains('oprop') && dest.fator; }).forEach(function (c) { var iid = +c.getAttribute('data-i'); if (!DB.one('SELECT id FROM indicador_fatores WHERE indicador_id = ? AND fator_id = ?', [iid, dest.fator])) DB.run('INSERT INTO indicador_fatores (indicador_id, fator_id, grh) VALUES (?,?,0)', [iid, dest.fator]); });
      var n = 0, novos = [];
      sel = sel.filter(function (c) { return c.classList.contains('osub'); });
      sel.forEach(function (c) {
        var id = Sub.espelhar(+c.getAttribute('data-o'), +c.getAttribute('data-i'), dest.macro ? { macro: dest.macro } : {});
        if (dest.fator && !DB.one('SELECT id FROM indicador_fatores WHERE indicador_id = ? AND fator_id = ?', [id, dest.fator])) DB.run('INSERT INTO indicador_fatores (indicador_id, fator_id, grh) VALUES (?,?,0)', [id, dest.fator]);
        novos.push(id); n++;
      });
      if (dest.fator) { var q = DB.one('SELECT COUNT(*) n FROM indicador_fatores WHERE fator_id = ?', [dest.fator]).n; DB.run('UPDATE indicador_fatores SET grh = ? WHERE fator_id = ?', [1 / q, dest.fator]); }
      DB.sujo();
      if (dest.aoFim) dest.aoFim(novos); else setTimeout(function () { Nav.ir(location.hash); }, 250);
    }, 'Vincular');
    try { d.querySelector('.modal-dialog').classList.add('modal-lg'); } catch (e) { /* tamanho padrão */ }
    if (!total) { /* mantém o aviso */ }
  };

  /** Cartão do macroprocesso: indicadores das subordinadas vinculados + botão. */
  Sub.cartaoMacro = function (macroId) {
    if (!Sub.tem() && !DB.one('SELECT 1 x FROM indicadores WHERE macro_id = ? AND org_origem_id IS NOT NULL', [macroId])) return '';
    return '<div class="card mb-3 ind-ctx"><div class="card-header d-flex align-items-center flex-wrap gap-2 py-2"><strong><i class="bi bi-buildings"></i> Indicadores das organizações subordinadas</strong>' +
      '<button type="button" class="btn btn-sm btn-outline-success ms-auto no-print" data-on-click="OrgSub.escolherMacro(' + (+macroId) + ')"><i class="bi bi-plus-lg"></i> Vincular indicador</button>' +
      '<button type="button" class="btn btn-sm btn-outline-secondary no-print" data-on-click="OrgSub.atualizar()" title="Atualiza os valores a partir dos dados guardados das subordinadas"><i class="bi bi-arrow-repeat"></i> Atualizar</button></div>' +
      '<div class="card-body py-2">' + (w.IndCtx ? IndCtx.tabelaHtml({ macroSub: macroId }) : '') + '</div></div>';
  };
  /** Remove o espelho se não estiver mais vinculado a dimensão nem a macroprocesso. */
  Sub.limparOrfao = function (id) {
    var i = DB.one('SELECT org_origem_id, macro_id FROM indicadores WHERE id = ?', [id]); if (!i || !i.org_origem_id) return;
    if (i.macro_id || DB.one('SELECT 1 x FROM indicador_fatores WHERE indicador_id = ?', [id]) || DB.one('SELECT 1 x FROM indicador_comp WHERE componente_id = ?', [id])) return;
    ['ind_ciclos', 'lanc_ind', 'indicador_fatores', 'indicador_comp'].forEach(function (t) { DB.run('DELETE FROM ' + DB.ident(t) + ' WHERE indicador_id = ?', [id]); });
    DB.run('DELETE FROM indicadores WHERE id = ?', [id]); DB.sujo();
  };
  function recarregarComp(macroId, indId, marcados) {
    var el = document.getElementById('wrap_comp'); if (!el || !w.UI) return;
    var d = document.createElement('div'); /* html-seguro: UI.checksComp escapa todos os textos com E.esc e só recebe ids numéricos */ d.innerHTML = UI.checksComp(indId || 0, macroId, marcados);
    el.parentNode.replaceChild(d.firstChild, el);
  }
  function marcadosComp() { return Array.prototype.filter.call(document.querySelectorAll('.i_compchk'), function (c) { return c.checked; }).map(function (c) { return +c.getAttribute('data-id'); }); }
  /** No formulário do indicador composto: vincula indicadores (da organização e das subordinadas) sem sair da tela. */
  Sub.escolherComp = function (macroId, indId) {
    var antes = marcadosComp();
    Sub.escolher({ macro: +macroId, aoFim: function (novos) { recarregarComp(+macroId, +indId, antes.concat(novos || [])); } });
  };
  /** Desvincula do macroprocesso o indicador de subordinada (e remove o espelho se não for usado em dimensão). */
  Sub.desvincularComp = function (id, macroId, indId) {
    var i = DB.one('SELECT nome FROM indicadores WHERE id = ?', [id]); if (!i) return;
    if (!confirm('Desvincular "' + i.nome + '" deste macroprocesso? Ele deixa de ser componente dos indicadores compostos dele; os dados da subordinada não são alterados.')) return;
    var marc = marcadosComp().filter(function (x) { return x !== +id; });
    DB.run('DELETE FROM indicador_comp WHERE componente_id = ? AND indicador_id IN (SELECT id FROM indicadores WHERE macro_id = ?)', [id, macroId]);
    DB.run('UPDATE indicadores SET macro_id = NULL WHERE id = ?', [id]);
    Sub.limparOrfao(id); DB.sujo(); recarregarComp(+macroId, +indId, marc);
  };
  Sub.escolherMacro = function (id) { Sub.escolher({ macro: +id }); };
  Sub.escolherFator = function (id) { Sub.escolher({ fator: +id }); };
  Sub.atualizar = function () { var r = Sub.sincronizar(); alert('Indicadores das subordinadas atualizados: ' + r.ok + (r.falhas ? ' (' + r.falhas + ' não puderam ser lidos)' : '') + '.'); Nav.ir(location.hash); };

  /** Bloco da página Organização: superior e subordinadas. */
  Sub.bloco = function () {
    var a = ativa(); if (!a) return '';
    var outras = DB.all('SELECT id, nome, codigo FROM organizacoes WHERE id <> ? ORDER BY codigo COLLATE NOCASE', [a.id]);
    var sup = Sub.superior(a.id), subs = Sub.subordinadas(a.id);
    var ops = '<option value="">— nenhuma (organização de topo) —</option>' + outras.map(function (o) { return '<option value="' + o.id + '"' + (sup && sup.id === o.id ? ' selected' : '') + '>' + h(o.codigo) + ' — ' + h(o.nome) + '</option>'; }).join('');
    return '<div class="card mb-3 no-print"><div class="card-header py-2"><strong><i class="bi bi-diagram-2"></i> Hierarquia entre organizações</strong></div><div class="card-body">' +
      '<p class="small muted mb-2">Uma organização subordinada pode ter cadeia de valor e planejamento estratégico próprios. A organização superior enxerga e vincula, a partir dos macroprocessos da cadeia de valor e das dimensões das capacidades, os <b>indicadores</b> das subordinadas.</p>' +
      (outras.length ? '<div class="d-flex flex-wrap align-items-center gap-2"><label class="mb-0">Esta organização é subordinada a:</label><select class="form-select form-select-sm" id="orgSup" style="max-width:360px">' + ops + '</select>' +
        '<button type="button" class="btn btn-sm btn-primary" data-on-click="OrgSub.salvarSuperior()">Salvar</button></div>' : '<p class="small muted mb-0">Cadastre outras organizações no Painel para definir a hierarquia.</p>') +
      '<div class="mt-2 small"><b>Subordinadas:</b> ' + (subs.length ? subs.map(function (o) { return h(o.codigo) + ' — ' + h(o.nome); }).join('; ') : '<span class="muted">nenhuma</span>') + '</div>' +
      (subs.length ? '<div class="mt-2"><button type="button" class="btn btn-sm btn-outline-secondary" data-on-click="OrgSub.atualizar()"><i class="bi bi-arrow-repeat"></i> Atualizar indicadores das subordinadas</button></div>' : '') + '</div></div>';
  };
  Sub.salvarSuperior = function () {
    var a = ativa(), s = document.getElementById('orgSup'); if (!a || !s) return;
    try { Sub.definirSuperior(a.id, s.value); Nav.ir(location.hash); } catch (e) { alert(MsgErro.texto(e)); }
  };
})(window);
