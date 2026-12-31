/* telas_processos.js — módulo Processos: lista, novo, importar Folha, exclusão sincronizada com riscos e indicadores. */
(function (w) {
  'use strict';
  var h = E.esc;
  /** Macroprocessos oferecidos ao enquadrar um processo: SOMENTE da cadeia a que o processo pertence (a do macro já escolhido; senão a cadeia selecionada), no seu ciclo vigente. */
  function macrosAgrupados(sel, cadeia) {
    var cad = cadeia || '', ref = sel ? DB.one("SELECT COALESCE(NULLIF(c.cadeia,''),'Principal') AS cadeia FROM macroprocessos m JOIN cva_ciclos c ON c.id = m.ciclo_id WHERE m.id = ?", [sel]) : null;
    if (ref) cad = ref.cadeia;
    if (!cad) cad = Vig.cadeiaAtiva();
    var cic = DB.all("SELECT id FROM cva_ciclos WHERE COALESCE(NULLIF(cadeia,''),'Principal') = ? AND status = 'Vigente' ORDER BY id", [cad]);
    if (!cic.length) cic = DB.all("SELECT id FROM cva_ciclos WHERE COALESCE(NULLIF(cadeia,''),'Principal') = ? ORDER BY id DESC LIMIT 1", [cad]);
    var ids = cic.map(function (x) { return parseInt(x.id, 10) || 0; }).join(',') || '0';
    /* sql-seguro: ids inteiros coagidos acima */
    var l = DB.all("SELECT m.id, m.nome, m.tipo FROM macroprocessos m WHERE m.ciclo_id IN (" + ids + ") ORDER BY m.tipo, m.ordem, m.nome");
    if (sel && !l.some(function (m) { return String(m.id) === String(sel); })) l = l.concat(DB.all('SELECT m.id, m.nome, m.tipo FROM macroprocessos m WHERE m.id = ?', [sel]));
    var g = {}, ord = [], o = '';
    l.forEach(function (m) { var k = m.tipo + 's'; if (!g[k]) { g[k] = []; ord.push(k); } g[k].push(m); });
    ord.forEach(function (k) { o += '<optgroup label="' + h(k) + '">' + g[k].map(function (m) { return '<option value="' + m.id + '"' + (String(sel) === String(m.id) ? ' selected' : '') + '>' + h(m.nome) + '</option>'; }).join('') + '</optgroup>'; });
    return o;
  }
  w.macrosAgrupados = macrosAgrupados;

  /** Situação do pior indicador composto do macroprocesso (crítico > atenção > conforme); sem composto ou sem apuração, nada é exibido. */
  function piorComposto(g) {
    if (g.sem || !w.IndCtx || !w.IndCtx.linhas || !/^\d+$/.test(String(g.id))) return '';
    var ORD = { critico: 3, atencao: 2, ok: 1 }, pior = null, n = 0;
    try { w.IndCtx.linhas({ macro: +g.id }).forEach(function (x) { if (x.tipo !== 'composto') return; n++; if (ORD[x.status] && (!pior || ORD[x.status] > ORD[pior.status])) pior = x; }); } catch (e) { return ''; }
    if (!n) return '';
    if (!pior) return '<span class="org-sit org-sit-sem-dados" title="Indicador composto sem apuração">Composto: sem dados</span>';
    var rot = (w.MET && w.MET.ROTULO && w.MET.ROTULO[pior.status]) || pior.status;
    return '<span class="org-sit org-sit-' + h(pior.status) + '" title="' + h((n > 1 ? 'Pior entre ' + n + ' indicadores compostos: ' : 'Indicador composto: ') + pior.nome) + '"><i></i>' + (n > 1 ? 'Pior composto: ' : 'Composto: ') + h(rot) + '</span>';
  }

  function html(q) {
    var l = E.processosListar({ q: q.q || '', macro: q.macro || '', cadeia: q.cadeia || '' }), orgs = E.processosPorMacro({ q: q.q || '', cadeia: q.cadeia || '' }), cads = (w.Cva && Cva.cadeias) ? Cva.cadeias() : [];
    var tem = DB.one('SELECT COUNT(*) AS n FROM processos').n;
    orgs = orgs.filter(function (g) { return g.n > 0; });   /* o card só existe quando o macroprocesso tem processos vinculados */
    var lista = !!(q.macro || q.q), nomeMacro = '';
    if (q.macro === '__sem__') nomeMacro = 'Sem macroprocesso'; else if (q.macro) { var mm = DB.one('SELECT nome FROM macroprocessos WHERE id = ?', [q.macro]); nomeMacro = mm ? mm.nome : ''; }
    var o = '<div class="pagina"><div class="d-flex flex-wrap align-items-center mb-3"><h1 class="h4 mb-0 me-auto">' + (q.macro ? '<a class="btn btn-sm btn-outline-secondary me-2" href="#/processos" title="Voltar aos macroprocessos"><i class="bi bi-arrow-left"></i> Macroprocessos</a>' : '') + '<i class="bi bi-diagram-3"></i> Processos' + (nomeMacro ? ' — ' + h(nomeMacro) : (q.q ? ' — busca' : '')) + '</h1>' +
      '<form class="filtros d-flex flex-wrap align-items-center" style="margin-right:8px"><input class="form-control form-control-sm" name="q" value="' + h(q.q || '') + '" placeholder="Buscar processo…" style="width:200px;margin-right:6px">' +
      (cads.length > 1 ? '<select class="form-select form-select-sm" name="cadeia" title="Cadeia de valor" style="width:190px;margin-right:6px"><option value="">Todas as cadeias</option>' + cads.map(function (x) { return '<option value="' + h(x) + '"' + (q.cadeia === x ? ' selected' : '') + '>' + h(x) + '</option>'; }).join('') + '</select>' : '') + (q.macro ? '<input type="hidden" name="macro" value="' + h(q.macro) + '">' : '') + '<button class="btn btn-sm btn-outline-secondary">Filtrar</button></form>' +
      '<a class="btn btn-sm btn-outline-dark me-1" href="#/processos-arvore" title="Árvore de gestão: macroprocessos, processos, indicadores e riscos"><i class="bi bi-diagram-3-fill"></i> Árvore de gestão</a>' +
      '<button class="btn btn-outline-secondary btn-sm" style="margin-right:6px" data-on-click="document.getElementById(\'impFolha\').click()"><i class="bi bi-upload"></i> Importar Folha</button><input type="file" id="impFolha" accept=".xml,.json,.docx,.bpmn" hidden title="Folha de dados (.xml, .json, .docx do modelo) ou diagrama BPMN 2.0 (.bpmn)">' +
      '<button class="btn btn-success btn-sm" data-on-click="Proc.novo()"><i class="bi bi-plus-lg"></i> Novo processo</button></div>';
    if (/^\d+$/.test(String(q.macro || '')) && nomeMacro) {
      try { o += w.IndCtx ? w.IndCtx.cartaoInd({ macro: +q.macro }, 'Indicadores compostos do macroprocesso ' + nomeMacro) : ''; } catch (eM) {}
    }
    if (!lista && orgs.length) {
      var base = function (m) { var a = []; ['q', 'cadeia'].forEach(function (k) { if (q[k]) a.push(k + '=' + encodeURIComponent(q[k])); }); if (m) a.push('macro=' + encodeURIComponent(m)); return '#/processos' + (a.length ? '?' + a.join('&') : ''); };
      o += '<div class="org-cards">' + orgs.map(function (g) {
        var ativo = false;
        return '<a class="org-card' + (ativo ? ' ativo' : '') + '" href="' + h(base(ativo ? '' : g.id)) + '" title="' + (ativo ? 'Clique para ver todos os macroprocessos' : 'Ver os processos deste macroprocesso') + '"><span class="org-nome">' + (g.sem ? 'Sem macroprocesso' : h(g.nome)) + '</span>' + (g.tipo ? '<span class="org-tipo">' + h(g.tipo) + '</span>' : '') + '<span class="org-qtd"><b>' + g.n + '</b> ' + (g.n === 1 ? 'processo' : 'processos') + '</span>' + piorComposto(g) + '</a>';
      }).join('') + '</div>';
    }
    if (!lista) { if (!orgs.length) o += '<div class="cartao"><div class="vazio">' + (tem ? 'Nenhum processo está vinculado a um macroprocesso da CVA. Vincule-os no cadastro do processo (campo Macroprocesso).' : 'Nenhum processo cadastrado. Clique em <b>Novo processo</b> para preencher a Folha de dados e gerar o diagrama BPMN.') + '</div></div>'; }
    else if (!l.length) o += '<div class="cartao"><div class="vazio">' + (tem ? 'Nenhum processo encontrado com o filtro.' : 'Nenhum processo cadastrado. Clique em <b>Novo processo</b> para preencher a Folha de dados e gerar o diagrama BPMN, onde você marca os riscos nas atividades.') + '</div></div>';
    else {
      o += '<div class="cartao"><div class="table-responsive"><table class="tabela"><thead><tr><th>Processo</th><th>Área responsável</th><th>Macroprocesso</th><th>Status</th><th class="text-center" title="Bandeiras de risco no diagrama">Bandeiras</th><th class="text-center">Riscos</th><th>Atualizado</th><th></th></tr></thead><tbody>';
      l.forEach(function (c) {
        o += '<tr><td><a href="#/folha?id=' + c.id + '"><b>' + h(c.nome) + '</b></a></td><td>' + (String(c.om_responsavel || '').trim() ? h(c.om_responsavel) : '<span class="text-muted">—</span>') + '</td><td>' + (c.macro_nome ? h(c.macro_nome) + (cads.length > 1 && c.cadeia ? ' <small class="text-muted">· ' + h(c.cadeia) + '</small>' : '') : '<span class="text-muted">—</span>') + '</td><td>' + h(c.status || '') + '</td>' +
          '<td class="text-center">' + c.n_flags + '</td><td class="text-center">' + (c.n_riscos ? '<a href="#/painelrisco?processo=' + c.id + '">' + c.n_riscos + '</a>' : 0) + '</td>' +
          '<td>' + h(E.dataBr(String(c.atualizado_em || '').slice(0, 10))) + '</td><td class="text-end text-nowrap">' +
          '<a class="btn btn-sm btn-outline-secondary" href="#/processo-form?id=' + c.id + '" title="Dados do processo"><i class="bi bi-pencil"></i></a> ' +
          '<a class="btn btn-sm btn-outline-success" href="#/folha?id=' + c.id + '" title="Folha de dados"><i class="bi bi-file-earmark-text"></i> Folha</a> ' +
          '<a class="btn btn-sm btn-outline-success" href="#/diagrama?id=' + c.id + '" title="Diagrama BPMN e riscos"><i class="bi bi-diagram-3"></i> Diagrama</a> ' +
          '<button class="btn btn-sm btn-outline-secondary" data-on-click="Proc.exportar(' + c.id + ')" title="Exportar Folha (.xml)"><i class="bi bi-download"></i></button> ' +
          '<button class="btn btn-sm btn-outline-danger" data-on-click="Proc.excluir(' + c.id + ')" title="Excluir"><i class="bi bi-trash"></i></button></td></tr>';
      });
      o += '</tbody></table></div></div>';
    }
    return o + '</div>';
  }
  function apos() {
    var f = document.getElementById('impFolha');
    if (f) f.addEventListener('change', function (e) {
      var a = e.target.files[0]; e.target.value = ''; if (!a) return;
      (function (corre) { if (w.Org && Org.comDestino) Org.comDestino(corre); else corre(); })(function () { FolhaImp.lerArquivo(a).then(function (dados) {
        var r = API.acao('importar_folha', { dados: dados });
        if (!r.ok) return alert(r.erro);
        var av = (dados.avisos || []).concat(r.avisos || []);
        if (av.length) alert('Importado com avisos:\n- ' + av.slice(0, 12).join('\n- '));
        Nav.ir('#/folha?id=' + r.id);
      }).catch(function (er) { alert('Não foi possível importar: ' + (er && er.message ? er.message : er)); }); });
    });
  }

  var COR_TIPO = { 'Finalístico': '#0b3a73', 'Gerencial': '#0a6fc2', 'Apoio': '#01b2a1' };
  var PLUR = { 'Finalístico': 'Macroprocessos finalísticos', 'Gerencial': 'Macroprocessos gerenciais', 'Apoio': 'Macroprocessos de apoio' };
  var COR_NIVEL = { 'Muito Baixo': ['#1976d2', '#ffffff'], 'Baixo': ['#388e3c', '#ffffff'], 'Médio': ['#fbc02d', '#4a3b00'], 'Alto': ['#f57c00', '#ffffff'], 'Extremo': ['#d32f2f', '#ffffff'] };
  var COR_SIT = { 'Ativo': ['#2e7d32', '#ffffff'], 'Em revisão': ['#f2c200', '#3b2f00'], 'Arquivado': ['#64748b', '#ffffff'] };
  var COR_VAL = { 'Manter': ['#2e7d32', '#ffffff'], 'Revisar': ['#f2c200', '#3b2f00'], 'Alterar': ['#c62828', '#ffffff'] };
  var COR_IND = { ok: ['#2e7d32', '#ffffff', 'Em conformidade'], atencao: ['#f2c200', '#3b2f00', 'Em atenção'], critico: ['#c62828', '#ffffff', 'Crítico'] };
  function selo(t, par, dica) { par = par || ['#64748b', '#ffffff']; return { t: t, cor: par[0], fg: par[1], dica: dica }; }

  /** Cadeia → nível → macroprocesso → processo → indicadores e riscos. Retorna a árvore já com selos de situação e criticidade. */
  function arvoreGestao(cadeia) {
    var macros = DB.all("SELECT m.*, c.nome AS ciclo_nome, c.cadeia, c.status AS ciclo_status FROM macroprocessos m LEFT JOIN cva_ciclos c ON c.id = m.ciclo_id ORDER BY c.cadeia, c.id DESC, CASE m.tipo WHEN 'Finalístico' THEN 1 WHEN 'Gerencial' THEN 2 WHEN 'Apoio' THEN 3 ELSE 4 END, m.ordem, m.nome");
    // só o ciclo vigente de cada cadeia (ou o mais recente, se nenhum estiver vigente)
    var ciclosUsados = {};
    macros.forEach(function (m) { var cd = m.cadeia || 'Principal'; if (m.ciclo_status === 'Vigente') ciclosUsados[cd] = m.ciclo_id; });
    macros.forEach(function (m) { var cd = m.cadeia || 'Principal'; if (!ciclosUsados[cd]) ciclosUsados[cd] = m.ciclo_id; });
    macros = macros.filter(function (m) { var cd = m.cadeia || 'Principal'; return (!cadeia || cd === cadeia) && ciclosUsados[cd] === m.ciclo_id; });
    var totais = { macro: 0, proc: 0, ind: 0, risco: 0, crit: 0 }, cads = [], porCad = {};
    function noProcesso(p) {
      var inds = [], riscos = [];
      try { inds = DB.all('SELECT id, codigo, nome FROM indicadores WHERE id IN (SELECT indicador_id FROM ind_processos WHERE processo_id = ?) ORDER BY codigo, nome', [p.id]); } catch (e) {}
      try { riscos = DB.all('SELECT id, codigo, nome, nivel_res, nivel_medio FROM riscos WHERE processo_id = ? ORDER BY CASE COALESCE(nivel_res, nivel_medio) WHEN \'Extremo\' THEN 1 WHEN \'Alto\' THEN 2 WHEN \'Médio\' THEN 3 WHEN \'Baixo\' THEN 4 ELSE 5 END, codigo, nome', [p.id]); } catch (e) {}
      totais.proc++; totais.ind += inds.length; totais.risco += riscos.length;
      var bs = [selo(p.status || 'Ativo', COR_SIT[p.status || 'Ativo'], 'Situação do processo')];
      if (p.validacao) bs.push(selo('Validação: ' + p.validacao, COR_VAL[p.validacao], 'Decisão da última validação da CVA'));
      var fil = [];
      inds.forEach(function (i) {
        var sit = null; try { sit = (w.Ind && Ind.situacao) ? Ind.situacao(i.id) : null; } catch (e) {}
        var c = sit && COR_IND[sit];
        fil.push({ tipo: 'ind', rotulo: (i.codigo ? i.codigo + ' — ' : '') + i.nome, href: '#/indicador?id=' + i.id, badges: c ? [selo(c[2], c, 'Situação do indicador')] : [] });
      });
      riscos.forEach(function (r) {
        var niv = r.nivel_res || r.nivel_medio, c = COR_NIVEL[niv]; if (niv === 'Extremo' || niv === 'Alto') totais.crit++;
        fil.push({ tipo: 'risco', rotulo: (r.codigo ? r.codigo + ' — ' : '') + r.nome, href: '#/risco?id=' + r.id, badges: [selo(niv ? ((r.nivel_res ? 'Residual ' : 'Inerente ') + niv) : 'Não avaliado', c || ['#94a3b8', '#ffffff'], 'Criticidade do risco')] });
      });
      return { tipo: 'proc', rotulo: p.nome, href: '#/folha?id=' + p.id, badges: bs, filhos: fil };
    }
    macros.forEach(function (m) {
      var cad = m.cadeia || 'Principal'; if (!porCad[cad]) { porCad[cad] = { tipo: 'raiz', rotulo: 'Cadeia de valor: ' + cad, meta: m.ciclo_nome || '', filhos: [], _g: {} }; cads.push(porCad[cad]); }
      var C = porCad[cad], tp = TIPOS_OK(m.tipo);
      if (!C._g[tp]) { C._g[tp] = { tipo: 'grupo', rotulo: PLUR[tp] || 'Outros macroprocessos', cor: COR_TIPO[tp] || '#64748b', filhos: [] }; C.filhos.push(C._g[tp]); }
      var procs = DB.all('SELECT * FROM processos WHERE macro_id = ? ORDER BY nome COLLATE NOCASE', [m.id]);
      totais.macro++;
      C._g[tp].filhos.push({ tipo: 'macro', rotulo: m.nome, cor: COR_TIPO[tp] || '#475569', badges: [selo(procs.length + ' processo(s)', ['#e2e8f0', '#334155'])], filhos: procs.map(noProcesso) });
    });
    var orf = DB.all('SELECT * FROM processos WHERE macro_id IS NULL OR macro_id NOT IN (SELECT id FROM macroprocessos) ORDER BY nome COLLATE NOCASE');
    if (orf.length) cads.push({ tipo: 'raiz', rotulo: 'Processos sem macroprocesso', cor: '#64748b', filhos: orf.map(noProcesso) });
        return { raiz: cads, totais: totais };
  }
  function TIPOS_OK(t) { return COR_TIPO[t] ? t : ''; }
  function legendaArvore() {
    return [selo('Ativo', COR_SIT['Ativo']), selo('Em revisão', COR_SIT['Em revisão']), selo('Arquivado', COR_SIT['Arquivado']), selo('Risco Extremo', COR_NIVEL['Extremo']), selo('Risco Alto', COR_NIVEL['Alto']), selo('Risco Médio', COR_NIVEL['Médio']), selo('Risco Baixo', COR_NIVEL['Baixo']), selo('Risco Muito Baixo', COR_NIVEL['Muito Baixo'])];
  }
  function resumoArvore(t) { return t.macro + ' macroprocesso(s) · ' + t.proc + ' processo(s) · ' + t.ind + ' indicador(es) · ' + t.risco + ' risco(s) (' + t.crit + ' alto/extremo)'; }
  function htmlArvore(q) {
    var cads = (w.Cva && Cva.cadeias) ? Cva.cadeias() : [], A = arvoreGestao(q.cadeia || '');
    var o = '<div class="pagina rel-proc"><div class="d-flex flex-wrap align-items-center mb-2 no-print"><h1 class="h4 mb-0 me-auto"><i class="bi bi-diagram-3-fill"></i> Árvore de gestão — Processos</h1>' +
      (cads.length > 1 ? '<select class="form-select form-select-sm" style="width:190px;margin-right:6px" title="Cadeia de valor" data-on-change="Nav.ir(\'#/processos-arvore?cadeia=\'+encodeURIComponent(this.value))"><option value="">Todas as cadeias</option>' + cads.map(function (x) { return '<option value="' + h(x) + '"' + (q.cadeia === x ? ' selected' : '') + '>' + h(x) + '</option>'; }).join('') + '</select>' : '') +
      '<button class="btn btn-sm btn-outline-secondary" style="margin-right:6px" data-on-click="Arvore.abrir(\'#arvProc\',true)"><i class="bi bi-arrows-expand"></i> Expandir</button><button class="btn btn-sm btn-outline-secondary" style="margin-right:6px" data-on-click="Arvore.abrir(\'#arvProc\',false)"><i class="bi bi-arrows-collapse"></i> Recolher</button>' +
      '<a class="btn btn-sm btn-outline-secondary" style="margin-right:6px" href="#/processos"><i class="bi bi-arrow-left"></i> Processos</a>' +
      '<button class="btn btn-sm btn-outline-danger" style="margin-right:6px" data-on-click="Proc.arvorePdf(' + E.jsa(q.cadeia || '') + ')"><i class="bi bi-filetype-pdf"></i> PDF</button><button class="btn btn-sm btn-outline-secondary" data-on-click="Arvore.imprimir()"><i class="bi bi-printer"></i> Imprimir</button></div>';
    if (!A.raiz.length) return o + '<div class="cartao"><div class="vazio">Nenhum macroprocesso ou processo cadastrado.</div></div></div>';
    o += '<div class="cartao"><h2><span class="me-auto"><i class="bi bi-diagram-3"></i> Macroprocessos, processos, indicadores e riscos</span><span class="small fw-normal text-muted">' + h(resumoArvore(A.totais)) + '</span></h2><div class="corpo">' +
      '<div class="ag-leg mb-2 no-print"><span style="margin-right:6px"><b>Situação do processo e criticidade do risco:</b></span>' + legendaArvore().map(function (b) { return '<span class="ag-b" style="background:' + b.cor + ';color:' + b.fg + '">' + h(b.t) + '</span>'; }).join('') + '</div>' +
      Arvore.html(A.raiz, { id: 'arvProc', aberto: true }) + '</div></div></div>';
    return o;
  }
  /** Página de cadastro do processo — mesmo padrão do cadastro de risco (página própria, seções numeradas, Salvar no topo). */
  /** Áreas já usadas em processos e indicadores (sugestões do campo). */
  function orgsConhecidas() {
    var m = {}, l = [];
    function add(v) { v = String(v || '').trim(); if (v && !m[v.toLowerCase()]) { m[v.toLowerCase()] = 1; l.push(v); } }
    try { DB.all("SELECT DISTINCT om_responsavel AS o FROM processos WHERE TRIM(COALESCE(om_responsavel,'')) <> ''").forEach(function (r) { add(r.o); }); } catch (e) {}
    try { DB.all("SELECT DISTINCT om_responsavel AS o FROM indicadores WHERE TRIM(COALESCE(om_responsavel,'')) <> ''").forEach(function (r) { add(r.o); }); } catch (e) {}
    return l.sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); });
  }
  function formulario(q) {
    var id = parseInt(q.id, 10) || 0, c = id ? E.processoCarregar(id) : null;
    if (id && !c) { Nav.ir('#/processos'); return ''; }
    if (!c) c = { nome: '', macro_id: parseInt(q.macro, 10) || '', status: 'Ativo', responsavel: '', om_responsavel: '', descricao: '' };
    setTimeout(function () { var d = document.getElementById('formProc'); if (!d) return; var m = function () { var st = document.getElementById('prSt'); if (st) st.textContent = 'Alterações não salvas…'; }; d.addEventListener('input', m); d.addEventListener('change', m); montarDescricao(c.descricao); }, 30);
    var sts = ['Ativo', 'Em revisão', 'Arquivado'];
    return '<div class="pagina" id="formProc" data-id="' + id + '"><div class="d-flex align-items-center gap-2 mb-3 flex-wrap"><a class="btn btn-outline-secondary btn-sm" href="#/processos"><i class="bi bi-arrow-left"></i> Processos</a>' +
      '<h5 class="mb-0 flex-grow-1" id="prTitulo" style="color:var(--verde-esc)">' + (id ? h(c.nome) : 'Novo processo') + '</h5><span class="ajuda" id="prSt">Pronto</span>' +
      '<button class="btn btn-success btn-sm" data-on-click="Proc.formSalvar()"><i class="bi bi-save"></i> Salvar</button>' +
      '<a class="btn btn-outline-success btn-sm' + (id ? '' : ' disabled') + '" id="prFolha" href="' + (id ? '#/folha?id=' + id : '#') + '" title="Folha de dados"><i class="bi bi-file-earmark-text"></i> Folha</a>' +
      '<a class="btn btn-outline-success btn-sm' + (id ? '' : ' disabled') + '" id="prDiag" href="' + (id ? '#/diagrama?id=' + id : '#') + '" title="Diagrama BPMN e riscos"><i class="bi bi-diagram-3"></i> Diagrama</a>' +
      '<button class="btn btn-outline-danger btn-sm" id="prDel" data-on-click="Proc.formExcluir()" ' + (id ? '' : 'disabled') + '><i class="bi bi-trash"></i> Excluir</button></div>' +
      '<div class="cartao mb-3"><h2><span class="passo">1</span><i class="bi bi-diagram-3"></i> Identificação do processo</h2><div class="corpo"><div class="row g-3">' +
      '<div class="col-md-8 campo"><label>Nome do processo *</label><input class="form-control" id="prn" maxlength="300" value="' + h(c.nome) + '" placeholder="Ex.: Realizar aquisição de material" autocomplete="off"></div>' +
      '<div class="col-md-4 campo"><label>Situação</label><select class="form-select" id="prs">' + sts.map(function (x) { return '<option' + ((c.status || 'Ativo') === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div>' +
      '<div class="col-md-8 campo"><label>Macroprocesso (Cadeia de Valor)</label><select class="form-select" id="prm"><option value="">— sem macroprocesso —</option>' + macrosAgrupados(c.macro_id) + '</select><div class="ajuda mt-1">Os macroprocessos são cadastrados em <b>CVA</b>.</div></div>' +
      '<div class="col-md-8 campo"><label>Área responsável pelo processo</label><input class="form-control" id="pro" list="dlOrgProc" maxlength="300" value="' + h(c.om_responsavel || '') + '" placeholder="Ex.: Diretoria de Planejamento" autocomplete="off"><datalist id="dlOrgProc">' + orgsConhecidas().map(function (x) { return '<option value="' + h(x) + '">'; }).join('') + '</datalist></div>' +
      '<div class="col-md-4 campo"><label>Responsável</label><input class="form-control" id="prr" maxlength="300" value="' + h(c.responsavel || '') + '" placeholder="Dono do processo"></div>' +
      '<div class="col-12 campo"><label>Descrição</label><div id="prd"></div></div></div></div></div>' +
      (id ? '' : '<div class="ajuda" id="prDica">Depois de salvar, use <b>Folha</b> para detalhar o processo (entradas, saídas, atores, regras) e <b>Diagrama</b> para modelá-lo em BPMN e associar riscos.</div>') + '</div>';
  }
  var edDesc = null;
  function descProc() { return edDesc ? w.SisrelHtml.seguro(edDesc.getData() || '') : ''; }
  function montarDescricao(html) {
    var el = document.getElementById('prd'); if (!el || !w.SisrelEditor) return;
    edDesc = null;
    w.SisrelEditor.criar(el, { placeholder: 'Descreva o processo: finalidade, abrangência, quando começa e termina…', dados: html || '', minAltura: 120, aoMudar: function () { var st = document.getElementById('prSt'); if (st) st.textContent = 'Alterações não salvas…'; } })
      .then(function (ed) { edDesc = ed; }).catch(function (er) { el.innerHTML = '<p class="alert alert-warn">Editor indisponível: ' + h(MsgErro.texto(er)) + '</p>'; });
  }
  var Proc = w.Proc = {
    arvorePdf: function (cadeia) {
      var A = arvoreGestao(cadeia || '');
      Arvore.pdf({ titulo: 'Árvore de gestão — Processos', subtitulo: 'Macroprocessos da CVA, processos vinculados, indicadores e riscos' + (cadeia ? ' · Cadeia: ' + cadeia : ''), resumo: [resumoArvore(A.totais)], raiz: A.raiz, legendaTitulo: 'Situação e criticidade:', legenda: legendaArvore(), arquivo: 'arvore-de-gestao-processos-' + E.hoje() });
    },
    novo: function () { Nav.ir('#/processo-form?id=0'); },
    editar: function (id) { if (E.processoCarregar(id)) Nav.ir('#/processo-form?id=' + id); },
    formSalvar: function () {
      var d = document.getElementById('formProc'); if (!d) return;
      var val = function (s) { var e = d.querySelector(s); return e ? e.value : ''; }, id = parseInt(d.getAttribute('data-id'), 10) || 0;
      if (!val('#prn').trim()) { alert('Informe o nome do processo.'); document.getElementById('prn').focus(); return; }
      var novo = !id;
      try { id = E.processoSalvar({ id: id, nome: val('#prn'), macro_id: val('#prm'), status: val('#prs'), responsavel: val('#prr'), om_responsavel: val('#pro'), descricao: descProc() }); } catch (e) { alert(MsgErro.texto(e)); return; }
      d.setAttribute('data-id', id);
      document.getElementById('prSt').textContent = 'Salvo ✓';
      document.getElementById('prTitulo').textContent = val('#prn').trim();
      ['prFolha', 'prDiag'].forEach(function (b) { var e = document.getElementById(b); e.classList.remove('disabled'); e.setAttribute('href', (b === 'prFolha' ? '#/folha?id=' : '#/diagrama?id=') + id); });
      document.getElementById('prDel').disabled = false;
      var dica = document.getElementById('prDica'); if (dica) dica.remove();
      if (novo) { history.replaceState(null, '', '#/processo-form?id=' + id); Nav.atual = '#/processo-form?id=' + id; }
    },
    formExcluir: function () {
      var d = document.getElementById('formProc'), id = parseInt(d && d.getAttribute('data-id'), 10) || 0; if (id) Proc.excluir(id);
    },
    exportar: function (id) { var r = API.acao('exportar_xml', { id: id }); if (r.ok) Common.baixar(r.nome, r.texto, r.tipo); else alert(r.erro); },
    excluir: function (id) {
      var c = E.processoCarregar(id); if (!c) return;
      var nr = DB.one('SELECT COUNT(*) AS n FROM riscos WHERE processo_id = ?', [id]).n, modo = 'riscos';
      if (!confirm('Excluir o processo "' + c.nome + '" (Folha de dados e diagrama)?')) return;
      if (nr) modo = confirm(nr + ' risco(s) estão vinculados a este processo.\n\nOK = excluir também esses riscos.\nCancelar = manter os riscos (sem vínculo, com o ambiente preservado).') ? 'riscos' : 'manter';
      E.processoExcluir(id, modo);
      if (w.Ind && Ind.excluirVinculoProcesso) Ind.excluirVinculoProcesso(id);
      Nav.ir('#/processos');
    }
  };
  w.ProcessosHtml = html; w.ProcessosApos = apos;
  Modulos.registrar('/processo-form', { ativo: 'processos', titulo: 'Cadastro de processo', html: formulario });
  Modulos.registrar('/processos', { ativo: 'processos', titulo: 'Processos', html: html, apos: apos });
  Modulos.registrar('/processos-arvore', { ativo: 'processos', titulo: 'Árvore de gestão — Processos', html: htmlArvore });
  Modulos.registrar('/processos-relatorio', { ativo: 'processos', titulo: 'Árvore de gestão — Processos', html: htmlArvore });   // rota antiga (relatório preliminar) agora abre a árvore

  function htmlOrg(q) {
    q = q || {};
    var aba = (q.aba === 'cva') ? 'cva' : 'processos';
    var tabs = '<ul class="nav nav-tabs no-print mb-3" id="poTabs">' +
      '<li class="nav-item"><a class="nav-link' + (aba === 'cva' ? ' active' : '') + '" href="#/processos-org?aba=cva"><i class="bi bi-bezier2"></i> CVA</a></li>' +
      '<li class="nav-item"><a class="nav-link' + (aba === 'processos' ? ' active' : '') + '" href="#/processos-org?aba=processos"><i class="bi bi-diagram-3"></i> Processos</a></li>' +
      '</ul>';
    var corpo = '';
    if (aba === 'cva') {
      corpo = (w.CvaHtml ? w.CvaHtml(q) : '<div class="vazio">CVA indisponível.</div>');
      // remove the outer pagina header duplication if present - keep simple
    } else {
      corpo = html(q);
    }
    // If corpo already has pagina class, inject tabs after first h1/toolbar
    if (corpo.indexOf('class="pagina') >= 0 || corpo.indexOf("class='pagina") >= 0) {
      // insert tabs after opening pagina div
      corpo = corpo.replace(/(<div class="pagina[^"]*">)/, '$1' + tabs);
      return corpo;
    }
    return '<div class="pagina">' + tabs + corpo + '</div>';
  }
  function aposOrg(q) {
    q = q || {};
    if ((q.aba || 'processos') !== 'cva' && typeof apos === 'function') apos();
  }
  Modulos.registrar('/processos-org', { ativo: 'processos', titulo: 'Processos organizacionais', html: htmlOrg, apos: aposOrg });

})(window);
