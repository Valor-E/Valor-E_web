/* indicadores.js — módulo Indicadores: lista, ficha (Registro de valores, metas por ciclo, gráfico, análise e plano de ação), relatório analítico. */
(function (w) {
  'use strict';
  var h = E.esc, U = function () { return w.UI._u; };
  function ehProj(i) { return !!(i && (i.vinculo === 'projeto' || i.vinculo === 'iniciativa' || i.iniciativa_id || i.projeto_id || i.plano_acao_id || /^(PRJ|PA)-PROG-/.test(i.codigo || ''))); }
  var SQL_PROJ = "(SELECT pj.nome FROM projetos pj WHERE pj.id = COALESCE(i.projeto_id, CASE WHEN i.codigo LIKE 'PRJ-PROG-%' THEN CAST(SUBSTR(i.codigo, 10) AS INTEGER) END)) AS proj_nome0, (SELECT pa.nome FROM planos_acao pa WHERE pa.id = COALESCE(i.plano_acao_id, CASE WHEN i.codigo LIKE 'PA-PROG-%' THEN CAST(SUBSTR(i.codigo, 9) AS INTEGER) END)) AS plano_nome";
  function nomeVinc(i) { return i.proj_nome0 || i.plano_nome || ''; }
  function aval(i) { try { return MET.avaliarIndicador(i); } catch (e) { return null; } }
  function linhas(q) {
    var sql = 'SELECT i.*, ' + SQL_PROJ + ', (SELECT GROUP_CONCAT(pr.nome, "; ") FROM ind_processos ip JOIN processos pr ON pr.id = ip.processo_id WHERE ip.indicador_id = i.id) AS proc_nome, (SELECT COUNT(*) FROM indicador_fatores x WHERE x.indicador_id = i.id) AS n_dim FROM indicadores i', wh = [], p = [];
    var stAb = (q.st || q.status_ind || 'ativo');
    if (stAb === 'inativo') wh.push("COALESCE(i.status,'ativo') = 'inativo'");
    else if (stAb === 'todos') { /* sem filtro de status */ }
    else wh.push("COALESCE(i.status,'ativo') <> 'inativo'");
    if (q.processo) { wh.push('i.id IN (SELECT indicador_id FROM ind_processos WHERE processo_id = ?)'); p.push(parseInt(q.processo, 10)); }
    if (q.cadeia) { wh.push('i.id IN (SELECT ip.indicador_id FROM ind_processos ip WHERE ip.processo_id IN (SELECT pr.id FROM processos pr JOIN macroprocessos m ON m.id = pr.macro_id JOIN cva_ciclos cc ON cc.id = m.ciclo_id WHERE cc.cadeia = ?))'); p.push(q.cadeia); }
    if (q.q) { wh.push('(i.nome LIKE ? OR i.codigo LIKE ?)'); p.push('%' + q.q + '%', '%' + q.q + '%'); }
    var l = DB.all(sql + (wh.length ? ' WHERE ' + wh.join(' AND ') : '') + ' ORDER BY i.nome COLLATE NOCASE', p).map(function (i) { return { i: i, e: aval(i) }; });
    l = l.filter(function (x) { return !ehProj(x.i); });   /* o módulo mostra só indicadores de processos; os de projetos/planos de ação ficam no Valor Estratégico */
    if (q.macro && w.EB) l = l.filter(function (x) { return EB.macroDe(x.i) === q.macro; });
    if (q.sit) l = l.filter(function (x) { return x.e && x.e.status === q.sit; });
    return l;
  }
  var NOMES_SIT = { ok: 'Atingido', atencao: 'Atenção', critico: 'Crítico', 'sem-dados': 'Sem dados' };
  function lista(q) {
    var eb = false;   /* a página principal é a lista de indicadores (sem cards por macroprocesso) */
    var l = eb ? [] : linhas(q), nProj = l.filter(function (x) { return ehProj(x.i); }).length, nProc = l.length - nProj, aba = 'processos', u = U(), todos = DB.one('SELECT COUNT(*) AS n FROM indicadores').n, o = '<main class="pagina">';
    if (eb) {
      var cs = EB.cartoes();
      return o + '<div class="d-flex flex-wrap align-items-center mb-3 gap-2"><h1 class="h4 mb-0 me-auto"><i class="bi bi-graph-up-arrow"></i> Indicadores por ' + 'macroprocesso da CVA' + '</h1><a class="btn btn-sm btn-outline-secondary" href="#/indicadores?todos=1"><i class="bi bi-list-ul"></i> Todos os indicadores</a><a class="btn btn-sm btn-outline-secondary" href="#/relindicadores"><i class="bi bi-file-earmark-bar-graph"></i> Relatórios</a><button class="btn btn-sm btn-success" data-on-click="UI.novoIndicador(0)"><i class="bi bi-plus-lg"></i> Novo indicador</button></div>' +
        (cs || '<div class="card"><p class="vazio mb-0">Nenhum indicador cadastrado. Clique em <b>+ Novo indicador</b>; ele é enquadrado no macroprocesso da CVA do processo ao qual for vinculado.</p></div>') + '</main>';
    }
    o += '<div class="d-flex flex-wrap align-items-center mb-3 gap-2"><h1 class="h4 mb-0 me-auto"><i class="bi bi-graph-up-arrow"></i> Indicadores' + (q.macro ? ' — ' + h(q.macro) : '') + '</h1>' + 
      '<form class="filtros d-flex flex-wrap align-items-center gap-1" style="margin:0">' +
      '<input class="form-control form-control-sm" name="q" value="' + h(q.q || '') + '" placeholder="Buscar…" style="width:170px">' +
      '<select class="form-select form-select-sm" name="processo" style="width:210px"><option value="">Todos os processos</option>' + UI.optsProc(q.processo).replace('<option value="">— sem processo —</option>', '') + '</select>' +
      (w.Cva && Cva.cadeias && Cva.cadeias().length > 1 ? '<select class="form-select form-select-sm" name="cadeia" title="Cadeia de valor" style="width:170px"><option value="">Todas as cadeias</option>' + Cva.cadeias().map(function (x) { return '<option value="' + h(x) + '"' + (q.cadeia === x ? ' selected' : '') + '>' + h(x) + '</option>'; }).join('') + '</select>' : '') +
      '<select class="form-select form-select-sm" name="sit" style="width:150px"><option value="">Toda situação</option>' + Object.keys(NOMES_SIT).map(function (k) { return '<option value="' + h(k) + '"' + (q.sit === k ? ' selected' : '') + '>' + NOMES_SIT[k] + '</option>'; }).join('') + '</select>' +
      '<button class="btn btn-sm btn-outline-secondary">Filtrar</button></form>' +
      '<button class="btn btn-sm btn-outline-secondary" data-on-click="Ind.relatorioSel()"><i class="bi bi-file-earmark-bar-graph"></i> Relatório</button>' +
      '<button class="btn btn-sm btn-success" data-on-click="UI.novoIndicador(' + (q.processo || 0) + ')"><i class="bi bi-plus-lg"></i> Novo indicador</button></div>';
    var stAb = (q.st || 'ativo');
    function hrefSt(st) {
      var o = {}; Object.keys(q || {}).forEach(function (k) { if (k !== 'st' && q[k] != null && q[k] !== '') o[k] = q[k]; });
      o.st = st; var a = []; Object.keys(o).forEach(function (k) { a.push(encodeURIComponent(k) + '=' + encodeURIComponent(o[k])); });
      return '#/indicadores?' + a.join('&');
    }
    o += '<div class="subnav no-print mb-2"><div class="subnav-in">' +
      '<a href="' + hrefSt('ativo') + '" class="' + (stAb !== 'inativo' && stAb !== 'todos' ? 'ativo' : '') + '"><i class="bi bi-check2-circle"></i> Ativos</a>' +
      '<a href="' + hrefSt('inativo') + '" class="' + (stAb === 'inativo' ? 'ativo' : '') + '"><i class="bi bi-pause-circle"></i> Inativos</a>' +
      '</div></div>';
    if (!eb) {
      l = l.filter(function (x) { return (aba === 'projetos') === ehProj(x.i); });
    }
    if (!l.length) o += '<div class="card"><p class="vazio mb-0">' + (todos ? 'Nenhum indicador com o filtro informado.' : 'Nenhum indicador cadastrado. Clique em <b>+ Novo indicador</b> — ou use o botão <b>Indicador</b> na Folha de dados de um processo.') + '</p></div>';
    else {
      o += '<div class="card border-0 shadow-sm"><div class="card-body p-0"><div class="table-responsive"><table class="table table-sm table-hover align-middle mb-0">' +
        '<thead class="table-light"><tr>' +
        '<th style="width:36px" class="text-center"><input type="checkbox" class="form-check-input" data-on-click="Ind.todos(this.checked)" title="Selecionar todos"></th>' +
        '<th style="min-width:200px">Indicador</th>' +
        '<th style="min-width:140px">' + (aba === 'projetos' ? 'Projeto' : 'Processo') + '</th>' +
        '<th class="text-end" style="width:90px">Meta</th>' +
        '<th class="text-end" style="width:110px">Último valor</th>' +
        '<th class="text-end" style="width:80px">% meta</th>' +
        '<th style="width:100px">Situação</th>' +
        '<th style="width:100px">Risco</th>' +
        '<th class="text-center" style="width:56px" title="Dimensões no Valor Estratégico">Dim.</th>' +
        '<th style="width:160px" class="text-end">Ações</th></tr></thead><tbody>';
      l.forEach(function (x) {
        var i = x.i, e = x.e || {}, multi = i.tipo === 'multiplo' || i.tipo === 'composto', comp = i.tipo === 'composto';
        var st = e.status || 'sem-dados';
        o += '<tr' + (e.ativo === false ? ' class="table-secondary"' : '') + '>' +
          '<td class="text-center"><input type="checkbox" class="form-check-input ind_ck" value="' + h(i.id) + '"></td>' +
          '<td><a class="fw-semibold text-decoration-none" href="#/indicador?id=' + i.id + '">' + h(i.nome) + '</a>' + (i.tipo_medicao === 'melhoria' ? ' <span class="badge text-bg-info" title="Mede a melhoria de um processo impactado">melhoria</span>' : '') +
          '<div class="small text-muted">' + h(i.codigo || '—') + ' · ' + (comp ? 'composto' : multi ? 'múltiplo' : 'simples') + (i.unidade && !multi ? ' · ' + h(i.unidade) : '') + '</div></td>' +
          '<td>' + (aba === 'projetos' ? (nomeVinc(i) ? '<a class="text-decoration-none" href="#/projetos"><i class="bi bi-kanban"></i> ' + h(nomeVinc(i)) + '</a>' : '<span class="text-muted">—</span>') : i.proc_nome ? '<a class="text-decoration-none" href="#/folha?id=' + i.processo_id + '"><i class="bi bi-diagram-3"></i> ' + h(i.proc_nome) + '</a>' : '<span class="text-muted">—</span>') + '</td>' +
          '<td class="text-end">' + (e.meta == null ? '<span class="text-muted">—</span>' : u.num(e.meta, 2)) + '</td>' +
          '<td class="text-end">' + (multi ? '<span class="badge text-bg-light border">composto</span>' : (e.valor == null ? '<span class="text-muted">—</span>' : u.num(e.valor, 2))) +
          (e.mes ? '<div class="small text-muted">' + MET.fmtMes(e.mes) + '</div>' : '') + '</td>' +
          '<td class="text-end fw-semibold">' + u.pct(e.pct, 0) + '</td>' +
          '<td>' + u.chip(st) + '</td><td>' + u.chipRisco(st) + '</td>' +
          '<td class="text-center">' + (i.n_dim ? '<a class="badge text-bg-primary text-decoration-none" href="#/valor" title="Usado em dimensões do Valor Estratégico">' + i.n_dim + '</a>' : '<span class="text-muted">0</span>') + '</td>' +
          '<td class="text-end text-nowrap">' +
          (comp ? '' : '<button type="button" class="btn btn-sm btn-success" data-on-click="UI.formLanc(' + i.id + ')" title="Registrar valor"><i class="bi bi-plus-lg"></i> Registro</button> ') +
          '<button type="button" class="btn btn-sm btn-outline-secondary" data-on-click="UI.alternarInd(' + i.id + ')" title="' + (e.ativo === false ? 'Reativar' : 'Inativar') + '"><i class="bi bi-' + (e.ativo === false ? 'play' : 'pause') + '-circle"></i></button> ' +
          '<a class="btn btn-sm btn-outline-primary" href="#/indicador?id=' + i.id + '" title="Abrir ficha"><i class="bi bi-box-arrow-up-right"></i></a></td></tr>';
      });
      o += '</tbody></table></div></div>' +
        '<div class="card-footer small text-muted py-2">' + l.length + ' indicador(es) listado(s)' + (todos !== l.length ? ' · ' + todos + ' no total' : '') + '</div></div>';
    }
    return o + '</main>';
  }
  /* ---------- análise estatística ---------- */
  function regressao(ys) {
    var n = ys.length; if (n < 3) return null;
    var sx = 0, sy = 0, sxy = 0, sxx = 0, syy = 0, i;
    for (i = 0; i < n; i++) { sx += i; sy += ys[i]; sxy += i * ys[i]; sxx += i * i; syy += ys[i] * ys[i]; }
    var den = n * sxx - sx * sx, a = (n * sxy - sx * sy) / den, b = (sy - a * sx) / n;
    var ssT = syy - sy * sy / n, ssE = 0; for (i = 0; i < n; i++) { var f = a * i + b; ssE += (ys[i] - f) * (ys[i] - f); }
    return { a: a, b: b, r2: ssT > 0 ? Math.max(0, 1 - ssE / ssT) : 0, n: n };
  }
  function analisar(i, e) {
    var s = e.serie || [], pol = i.polaridade === 'menor_melhor' ? -1 : 1, r = { s: s, pol: pol };
    if (!s.length) { r.rec = ['Sem registros de valores: lance os valores mensais para habilitar a análise de tendência, projeção e recomendações.'].concat(i.processo_id ? [] : ['Vincule o indicador a um processo para que a gestão do desempenho alcance a cadeia de valor e os riscos.']); return r; }
    var vals = s.map(function (x) { return +x.valor; }), ult = s[s.length - 1], janela = vals.slice(-12);
    r.ult = ult; r.reg = regressao(janela);
    var med = vals.reduce(function (a, b) { return a + b; }, 0) / vals.length; r.media = med;
    r.dp = vals.length > 1 ? Math.sqrt(vals.reduce(function (a, b) { return a + (b - med) * (b - med); }, 0) / (vals.length - 1)) : 0; r.cv = med ? Math.abs(r.dp / med) : null;
    var ok = s.filter(function (x) { return x.pct != null && x.pct >= 1; }).length, com = s.filter(function (x) { return x.pct != null; }).length; r.aderencia = com ? ok / com : null; r.mesesOk = ok; r.mesesCom = com;
    if (r.reg) {
      var mm = Math.abs(med) || 1, rel = r.reg.a / mm; r.relMes = rel;
      r.tend = Math.abs(rel) < 0.005 || r.reg.r2 < 0.15 ? 'estável' : ((r.reg.a * pol) > 0 ? 'melhora' : 'piora');
      r.proj = [1, 2, 3].map(function (k) { return r.reg.a * (janela.length - 1 + k) + r.reg.b; });
      var ci = (e.ciclos || []).filter(function (c) { return String(c.data_fim).slice(0, 7) >= String(ult.mes).slice(0, 7); })[0];
      if (ci) {
        var fim = String(ci.data_fim).slice(0, 7), a1 = ult.mes.split('-'), a2 = fim.split('-'), k = (+a2[0] - +a1[0]) * 12 + (+a2[1] - +a1[1]);
        r.fimCiclo = { mes: fim, k: k, valor: r.reg.a * (janela.length - 1 + k) + r.reg.b, meta: ci.meta };
        r.fimCiclo.atinge = pol > 0 ? r.fimCiclo.valor >= ci.meta : r.fimCiclo.valor <= ci.meta;
      }
    }
    var rec = [];
    if (e.pct != null) {
      if (e.pct >= 1) rec.push('Meta atingida no último período: mantenha o padrão de execução e avalie se a meta pode ser desafiada (benchmark interno/externo).');
      else if (e.pct >= 0.85) rec.push('Resultado próximo da meta (zona de atenção): identifique a causa do desvio residual e acione ações corretivas de baixo custo.');
      else rec.push('Resultado distante da meta (zona crítica): analise as causas raiz (5 Porquês / Ishikawa), defina plano de ação com responsável e prazo e reavalie em até 30 dias.');
    }
    if (r.tend === 'piora') rec.push('A tendência é de piora: a meta deve ser revista apenas após tratar as causas; intensifique o monitoramento (apuração mais frequente).');
    if (r.tend === 'melhora' && e.pct != null && e.pct < 1) rec.push('Há tendência de melhora, ainda insuficiente para a meta: preserve as ações em curso e verifique se o ritmo atual alcança a meta no fim do ciclo.');
    if (r.fimCiclo && !r.fimCiclo.atinge) rec.push('Pela projeção linear, a meta do ciclo (' + num(r.fimCiclo.meta) + ') não será atingida em ' + MET.fmtMes(r.fimCiclo.mes) + ' (previsto ' + num(r.fimCiclo.valor) + '): replaneje ações ou renegocie a meta formalmente.');
    if (r.cv != null && r.cv > 0.25) rec.push('Alta variabilidade (CV ' + (r.cv * 100).toFixed(0) + '%): o processo é instável; priorize reduzir a dispersão (padronização, controle estatístico) antes de perseguir a média.');
    if (s.length < 6) rec.push('Série curta (' + s.length + ' registro(s)): tendência e projeção são indicativas; recomenda-se ao menos 12 apurações para conclusões robustas.');
    if (!i.processo_id) rec.push('Vincule o indicador a um processo para que a gestão do desempenho alcance a cadeia de valor e os riscos.');
    r.rec = rec; return r;
  }
  function num(v, c) { return v == null || isNaN(v) ? '—' : (+v).toFixed(c == null ? 2 : c).replace('.', ','); }
  function relatorio(q) {
    var ids = String(q.ids || '').split(',').map(function (x) { return parseInt(x, 10); }).filter(Boolean), u = U();
    var all = DB.all('SELECT i.*, (SELECT GROUP_CONCAT(pr.nome, "; ") FROM ind_processos ip JOIN processos pr ON pr.id = ip.processo_id WHERE ip.indicador_id = i.id) AS proc_nome FROM indicadores i ORDER BY i.nome COLLATE NOCASE');
    var o = '<main class="pagina ind-host val-host"><div class="toolbar no-print"><h1 style="margin:0;font-size:20px"><i class="bi bi-file-earmark-bar-graph"></i> ' + (ehEB() ? 'Relatório de situação estratégica' : 'Relatório de indicadores') + '</h1><div class="sp"></div>' + (ids.length ? '<button class="btn btn-sm" data-on-click="Ind.pdfRelatorio()"><i class="bi bi-file-earmark-pdf"></i> ' + (ehEB() ? 'Relatório de Situação dos Indicadores (PDF)' : 'Exportar PDF') + '</button> ' + (ehEB() ? '<button class="btn btn-sm" data-on-click="Ind.pdfPlano()"><i class="bi bi-file-earmark-pdf"></i> Plano de Ação dos Indicadores (PDF)</button>' : '') + '  <button class="btn btn-sm btn-outline" data-on-click="window.print()"><i class="bi bi-printer"></i> Imprimir</button>' : '') + '</div>' + RelCfg.tarjaHtml() + RelCfg.campos();
    if (!ids.length) {
      o += '<div class="card no-print"><h2>Selecione os indicadores</h2>' + (all.length ? '<div class="caixa-lista">' + [[false, 'Indicadores de processos']].map(function (g) { var sub = all.filter(function (i) { return ehProj(i) === g[0]; }); return sub.length ? '<h3 style="font-size:14px;margin:10px 0 4px">' + g[1] + ' (' + sub.length + ')</h3>' + sub.map(function (i) { return '<label class="chk-lin"><input type="checkbox" class="rel_ck" value="' + h(i.id) + '" checked> <b>' + h(i.codigo) + '</b> · ' + h(i.nome) + (i.proc_nome ? ' <small class="muted">— ' + h(i.proc_nome) + '</small>' : '') + '</label>'; }).join('') : ''; }).join('') + '</div><div style="margin-top:10px"><button class="btn" data-on-click="Ind.gerar()">Gerar relatório</button></div>' : '<p class="vazio">Não há indicadores cadastrados.</p>') + '</div></main>';
      return o;
    }
    o += '<div class="card"><h2 style="margin:0 0 4px">Relatório de análise de indicadores</h2><div class="muted">Emitido em ' + E.dataBr(E.hoje()) + ' · ' + ids.length + ' indicador(es) · metodologia: atingimento da meta (conforme polaridade), tendência por regressão linear (últimos 12 registros), projeção linear, variabilidade (desvio-padrão e coeficiente de variação) e aderência histórica à meta.</div></div>';
    ids = ids.filter(function (x) { return !ehProj(DB.one('SELECT * FROM indicadores WHERE id=?', [x])); });
    ids.forEach(function (id, k) {
      var i = DB.one('SELECT * FROM indicadores WHERE id=?', [id]); if (!i) return;
      var e = aval(i), a = analisar(i, e), pn = i.proc_nome || (i.processo_id ? (DB.one('SELECT nome FROM processos WHERE id=?', [i.processo_id]) || {}).nome : '');
      o += '<div class="card rel-ind"><h2 style="margin:0">' + (k + 1) + '. ' + h(i.nome) + ' <small class="muted">' + h(i.codigo) + '</small></h2><div class="muted" style="font-size:12.5px">Processo: ' + (pn ? h(pn) : '—') + ' · Polaridade: ' + (a.pol > 0 ? 'maior é melhor' : 'menor é melhor') + ' · Unidade: ' + h(i.unidade || (i.tipo === 'multiplo' ? 'por item' : '—')) + '</div>' +
        '<div class="kpi-grid" style="margin-top:8px">' + u.kpi('Último valor', a.ult ? num(a.ult.valor) : '—', a.ult ? MET.fmtMes(a.ult.mes) : 'sem registros') + u.kpi('Meta vigente', e && e.meta != null ? num(e.meta) : '—', '') + u.kpi('% da meta', u.pct(e && e.pct, 1), '') + u.kpi('Aderência à meta', a.aderencia == null ? '—' : (a.aderencia * 100).toFixed(0) + '%', a.mesesOk + ' de ' + a.mesesCom + ' períodos') +
        '<div class="classe-card st-' + (e ? e.status : 'sem-dados') + ' kpi-status"><div class="cc-top"><span class="cc-cod">Situação</span></div>' + u.chip(e ? e.status : 'sem-dados') + '<div style="margin-top:6px">' + u.chipRisco(e ? e.status : 'sem-dados') + '</div></div></div>';
      if (a.s.length) {
        o += '<div class="chart-box" style="height:260px"><canvas id="rg_' + id + '"></canvas></div><table class="tabela-compacta" style="margin-top:8px"><tbody>' +
          '<tr><th>Tendência</th><td>' + (a.reg ? '<b>' + a.tend + '</b> — variação média de ' + num(a.reg.a, 3) + ' por período (' + (a.relMes * 100).toFixed(1).replace('.', ',') + '% da média); R² = ' + num(a.reg.r2, 2) : 'dados insuficientes (mínimo de 3 registros)') + '</td></tr>' +
          '<tr><th>Projeção</th><td>' + (a.proj ? 'Próximos 3 períodos: ' + a.proj.map(function (v) { return num(v); }).join(' · ') + (a.fimCiclo ? '<br>No fim do ciclo (' + MET.fmtMes(a.fimCiclo.mes) + '): <b>' + num(a.fimCiclo.valor) + '</b> versus meta ' + num(a.fimCiclo.meta) + ' → ' + (a.fimCiclo.atinge ? '<b style="color:#2e7d32">tende a atingir</b>' : '<b style="color:#c62828">tende a não atingir</b>') : '') : '—') + '</td></tr>' +
          '<tr><th>Variabilidade</th><td>média ' + num(a.media) + ' · desvio-padrão ' + num(a.dp) + (a.cv != null ? ' · CV ' + (a.cv * 100).toFixed(1).replace('.', ',') + '%' : '') + '</td></tr></tbody></table>';
      } else o += '<p class="vazio">Sem registros de valores para analisar.</p>';
      if (i.analise_html) o += '<h3 style="font-size:14px;margin:12px 0 4px">Análise crítica</h3><div class="sr-rich">' + w.SisrelHtml.seguro(i.analise_html) + '</div>';
      var ac = acoesInd(i);
      if (ac.length) o += '<h3 style="font-size:14px;margin:12px 0 4px">Plano de ação</h3><table class="tabela-compacta"><thead><tr><th>#</th><th>Ação</th><th>Responsável</th><th>Prazo</th><th>Como será realizada</th></tr></thead><tbody>' + ac.map(function (x, k) { return '<tr><td>' + (k + 1) + '</td><td><div class="sr-rich">' + w.SisrelHtml.seguro(x.acao_html || '') + '</div></td><td>' + h(x.responsavel || '') + '</td><td>' + h(dbr(x.prazo)) + '</td><td><div class="sr-rich">' + w.SisrelHtml.seguro(x.como_html || '') + '</div></td></tr>'; }).join('') + '</tbody></table>';
      o += '</div>';
    });
    return o + RelCfg.fechoHtml() + '</main>';
  }

  function dbr(d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : (d || ''); }
  /** Ações do plano de ação do indicador (Ação, Responsável, Prazo, Como). Planos antigos, em texto único, aparecem como uma ação. */
  function acoesInd(i) {
    var l = []; try { l = DB.all('SELECT * FROM ind_acoes WHERE indicador_id = ? ORDER BY ordem, id', [i.id]); } catch (e) { l = []; }
    return l;
  }
  function tx(html) { return w.SisrelHtml ? w.SisrelHtml.texto(w.SisrelHtml.seguro(html || '')).replace(/\n{3,}/g, '\n\n').trim() : String(html || ''); }
  w.Ind_acoes = acoesInd;
  /* cards por área responsável: edições Exército e civil */
  function ehCards() { return !!(w.EDICAO && (w.EDICAO.id === 'eb' || w.EDICAO.id === 'civil')); }
  function ehEB() { return !!(w.EDICAO && w.EDICAO.id === 'eb'); }
  /** PDF no padrão do relatório de valor estratégico (capa, sumário, seções, tabelas e figuras ABNT). */
  function pdfRelatorio(ids) {
    var MT = w.MET, L = MT.LIM, conf = Math.round(L.conf * 100), aten = Math.round(L.aten * 100);
    var dados = ids.map(function (id) { var i = DB.one('SELECT * FROM indicadores WHERE id=?', [id]); if (!i) return null; var e = aval(i); return { i: i, e: e, a: analisar(i, e), st: e ? e.status : 'sem-dados', pn: i.processo_id ? (DB.one('SELECT nome FROM processos WHERE id=?', [i.processo_id]) || {}).nome : '' }; }).filter(Boolean);
    dados = dados.filter(function (d) { return !ehProj(d.i); }); /* o relatório de indicadores é só de processos; projetos e planos de ação compõem o relatório do Valor Estratégico */
    var nProjR = 0;
    /* organizado por macroprocesso da CVA (sem macroprocesso por último) */
    dados.forEach(function (d) { d.macro = w.EB && EB.macroDe ? EB.macroDe(d.i) : 'Sem macroprocesso'; });
    dados.sort(function (x, y) { var sx = x.macro === 'Sem macroprocesso', sy = y.macro === 'Sem macroprocesso'; if (sx !== sy) return sx ? 1 : -1; return x.macro.localeCompare(y.macro, 'pt', { numeric: true }) || String(x.i.nome).localeCompare(String(y.i.nome), 'pt'); });
    var per = ''; try { var ms = []; dados.forEach(function (d) { d.a.s.forEach(function (x) { ms.push(x.mes); }); }); ms.sort(); if (ms.length) per = 'Período: ' + MT.fmtMes(ms[0]) + ' a ' + MT.fmtMes(ms[ms.length - 1]); } catch (er) {}
    RPT.exportarGenerico({ titulo: 'Relatório de análise de indicadores', periodo: per }, function (S, F) {
      S.titulo(1, 'Finalidade e visão geral');
      S.para('Apresentar o diagnóstico técnico dos indicadores selecionados, subsidiando o processo decisório com a avaliação do desempenho frente às metas, da tendência, da projeção e da variabilidade de cada indicador.');
      S.para('Foram analisados ' + dados.length + ' indicador(es) vinculado(s) a processos. Para cada um, o relatório apresenta a ficha, o gráfico de evolução (valor, meta, tendência, média móvel e projeção), a análise crítica e o plano de ação registrados.');
      S.titulo(1, 'Critérios de avaliação');
      S.para('A situação de cada indicador resulta do percentual da meta atingido no último lançamento do período, considerando a meta do ciclo vigente no mês do lançamento e a polaridade (maior ou menor é melhor). Nos indicadores múltiplos, o valor é a média ponderada dos itens, confrontada com a meta do próprio indicador; os itens abaixo da sua meta são deflatores.');
      S.tabela('Escala de situação e grau de risco', [{ t: 'Percentual da meta', w: 0.4 }, { t: 'Situação', w: 0.3 }, { t: 'Grau de risco', w: 0.3 }], [['Acima de ' + conf + '%', MT.ROTULO.ok, MT.RISCO.ok], ['De ' + aten + '% a ' + conf + '%', MT.ROTULO.atencao, MT.RISCO.atencao], ['Abaixo de ' + aten + '%', MT.ROTULO.critico, MT.RISCO.critico]], F);
      S.titulo(1, 'Quadro-resumo dos indicadores');
      S.tabela('Situação dos indicadores selecionados', [{ t: 'Indicador', w: 0.38 }, { t: 'Último valor', w: 0.13, al: 'r' }, { t: 'Meta', w: 0.12, al: 'r' }, { t: '% da meta', w: 0.11, al: 'r' }, { t: 'Situação', w: 0.14 }, { t: 'Risco', w: 0.12 }],
        dados.map(function (d) { return [(d.i.codigo ? d.i.codigo + ' – ' : '') + d.i.nome, d.a.ult ? num(d.a.ult.valor) : '—', d.e && d.e.meta != null ? num(d.e.meta) : '—', d.e && d.e.pct != null ? (d.e.pct * 100).toFixed(1).replace('.', ',') + '%' : '—', MT.ROTULO[d.st] || '—', MT.RISCO[d.st] || '—']; }), F);
      S.titulo(1, 'Análise dos indicadores');
      dados.forEach(function (d, k) {
        var i = d.i, e = d.e, a = d.a;
        if (k > 0) S.nova();
        if (k === 0 || dados[k - 1].macro !== d.macro) S.titulo(2, 'Macroprocesso: ' + d.macro);
        S.titulo(3, (i.codigo ? i.codigo + ' – ' : '') + i.nome);
        S.tabela('Ficha do indicador ' + (i.codigo || ''), [{ t: 'Campo', w: 0.3 }, { t: 'Informação', w: 0.7 }], [[i.iniciativa_id ? 'Iniciativa estratégica' : ehProj(i) ? 'Projeto / plano de ação' : 'Processo', i.iniciativa_id ? ((DB.one('SELECT nome FROM iniciativas_estrategicas WHERE id = ?', [i.iniciativa_id]) || {}).nome || '—') : ehProj(i) ? (DB.one("SELECT COALESCE((SELECT nome FROM projetos WHERE id = COALESCE(?, CASE WHEN ? LIKE 'PRJ-PROG-%' THEN CAST(SUBSTR(?, 10) AS INTEGER) END)), (SELECT nome FROM planos_acao WHERE id = COALESCE(?, CASE WHEN ? LIKE 'PA-PROG-%' THEN CAST(SUBSTR(?, 9) AS INTEGER) END))) AS nome", [i.projeto_id || null, i.codigo || '', i.codigo || '', i.plano_acao_id || null, i.codigo || '', i.codigo || '']) || {}).nome || '—' : (d.pn || '—')], ['Polaridade', a.pol > 0 ? 'maior é melhor' : 'menor é melhor'], ['Unidade', i.unidade || (i.tipo === 'multiplo' ? 'por item' : '—')], ['Último valor', a.ult ? num(a.ult.valor) + ' (' + MT.fmtMes(a.ult.mes) + ')' : 'sem registros'], ['Meta vigente', e && e.meta != null ? num(e.meta) : '—'], ['Percentual da meta', e && e.pct != null ? (e.pct * 100).toFixed(1).replace('.', ',') + '%' : '—'], ['Situação e grau de risco', (MT.ROTULO[d.st] || '—') + ' · risco ' + String(MT.RISCO[d.st] || '—').toLowerCase()], ['Aderência histórica à meta', a.aderencia == null ? '—' : (a.aderencia * 100).toFixed(0) + '% (' + a.mesesOk + ' de ' + a.mesesCom + ' períodos)']], F);
        if (a.s.length) {
          var u3 = RPT.imgChart(function (id) { return w.OPTCharts.evolucao(id, a.s.map(function (x) { return MT.fmtMes(x.mes); }), a.s.map(function (x) { return x.valor; }), a.s.map(function (x) { return x.meta; }), { titulo: i.nome, labelValor: 'Valor', labelMeta: 'Meta' }); }, 1000, 440);
          if (u3) S.figura('Evolução do indicador ' + (i.codigo || '') + ' (valor, meta, tendência, média móvel e projeção)', u3, 0.44 * (595.28 - 85.04 - 56.69), F);
          S.tabela('Tendência, projeção e variabilidade do indicador ' + (i.codigo || ''), [{ t: 'Medida', w: 0.28 }, { t: 'Resultado', w: 0.72 }], [
            ['Tendência', a.reg ? a.tend + ' – variação média de ' + num(a.reg.a, 3) + ' por período (' + (a.relMes * 100).toFixed(1).replace('.', ',') + '% da média); R² = ' + num(a.reg.r2, 2) : 'dados insuficientes (mínimo de 3 registros)'],
            ['Projeção', a.proj ? 'Próximos 3 períodos: ' + a.proj.map(function (v) { return num(v); }).join(' · ') + (a.fimCiclo ? '. No fim do ciclo (' + MT.fmtMes(a.fimCiclo.mes) + '): ' + num(a.fimCiclo.valor) + ' contra meta de ' + num(a.fimCiclo.meta) + ' – ' + (a.fimCiclo.atinge ? 'tende a atingir' : 'tende a não atingir') : '') : '—'],
            ['Variabilidade', 'média ' + num(a.media) + ' · desvio-padrão ' + num(a.dp) + (a.cv != null ? ' · CV ' + (a.cv * 100).toFixed(1).replace('.', ',') + '%' : '')]], F);
        } else S.para('Sem registros de valores para analisar.');
        var an = tx(i.analise_html); if (an) { S.titulo(3, 'Análise crítica', { semToc: true, semNum: true }); an.split(/\n+/).forEach(function (z) { if (z.trim()) S.para(z.trim()); }); }
        var ac = acoesInd(i);
        if (ac.length) { S.titulo(3, 'Plano de ação', { semToc: true, semNum: true }); S.tabela('Plano de ação do indicador ' + (i.codigo || ''), [{ t: 'Nº', w: 0.06 }, { t: 'Ação', w: 0.32 }, { t: 'Responsável', w: 0.18 }, { t: 'Prazo', w: 0.14 }, { t: 'Como a ação será realizada', w: 0.30 }], ac.map(function (x, n) { return [String(n + 1), tx(x.acao_html), x.responsavel || '—', dbr(x.prazo) || '—', tx(x.como_html) || '—']; }), F); }
      });
    }, 'relatorio-indicadores');
  }
  function aposRelatorio(q) {
    String(q.ids || '').split(',').map(function (x) { return parseInt(x, 10); }).filter(Boolean).forEach(function (id) {
      var i = DB.one('SELECT * FROM indicadores WHERE id=?', [id]); if (!i || !document.getElementById('rg_' + id)) return;
      var e = aval(i), a = analisar(i, e); if (!a.s.length) return;
      var lb = a.s.map(function (s) { return MET.fmtMes(s.mes); }), vs = a.s.map(function (s) { return s.valor; }), ms = a.s.map(function (s) { return s.meta; });
      var proj = a.proj ? lb.concat(['proj. +1', 'proj. +2', 'proj. +3']) : lb;
      var tend = a.reg ? a.s.map(function (s, k) { var off = a.s.length - Math.min(12, a.s.length); return k >= off ? a.reg.a * (k - off) + a.reg.b : null; }).concat(a.proj) : null;
      var ctx = document.getElementById('rg_' + id).getContext('2d');
      new Chart(ctx, { type: 'line', data: { labels: proj, datasets: [
        { label: 'Valor', data: vs, borderColor: '#0a6fc2', backgroundColor: '#0a6fc2', tension: .2, pointRadius: 3 },
        { label: 'Meta', data: ms.concat(a.proj ? [ms[ms.length - 1], ms[ms.length - 1], ms[ms.length - 1]] : []), borderColor: '#2e7d32', borderDash: [6, 4], pointRadius: 0 }
      ].concat(tend ? [{ label: 'Tendência / projeção', data: tend, borderColor: '#f57c00', borderDash: [2, 3], pointRadius: 0 }] : []) }, options: { responsive: true, maintainAspectRatio: false, animation: false } });
    });
  }
  var Ind = w.Ind = {
    todos: function (v) { Array.prototype.forEach.call(document.querySelectorAll('.ind_ck'), function (c) { c.checked = v; }); },
    relatorioSel: function () {
      var ids = Array.prototype.map.call(document.querySelectorAll('.ind_ck:checked'), function (c) { return c.value; });
      Nav.ir('#/relindicadores' + (ids.length ? '?ids=' + ids.join(',') : ''));
    },
    pdfRelatorio: function () { var ids = String((location.hash.split('ids=')[1] || '')).split('&')[0].split(',').map(function (x) { return parseInt(x, 10); }).filter(Boolean); if (!ids.length) return alert('Selecione ao menos um indicador.'); if (ehEB() && w.EB) EB.situacao(ids); else pdfRelatorio(ids); },
    pdfPlano: function () { var ids = String((location.hash.split('ids=')[1] || '')).split('&')[0].split(',').map(function (x) { return parseInt(x, 10); }).filter(Boolean); if (!ids.length) return alert('Selecione ao menos um indicador.'); EB.plano(ids); },
    gerar: function () {
      var ids = Array.prototype.map.call(document.querySelectorAll('.rel_ck:checked'), function (c) { return c.value; });
      if (!ids.length) return alert('Selecione ao menos um indicador.'); Nav.ir('#/relindicadores?ids=' + ids.join(','));
    },
    analisar: analisar, acoes: acoesInd,
    contarPorProcesso: function (id) { return DB.one('SELECT COUNT(*) AS n FROM ind_processos WHERE processo_id = ?', [id]).n; },
    excluirVinculoProcesso: function (id) { DB.run('DELETE FROM ind_processos WHERE processo_id = ?', [id]); DB.run('UPDATE indicadores SET processo_id = (SELECT MIN(processo_id) FROM ind_processos x WHERE x.indicador_id = indicadores.id) WHERE processo_id = ?', [id]); },
    /** Situação do indicador: 'ok' | 'atencao' | 'critico' (ou null, sem dados). */
    situacao: function (id) { var i = DB.one('SELECT * FROM indicadores WHERE id = ?', [id]), e = i && aval(i); return (e && e.ativo !== false && (e.status === 'ok' || e.status === 'atencao' || e.status === 'critico')) ? e.status : null; },
    resumo: function () {
      var r = { total: 0, verde: 0, amarelo: 0, vermelho: 0, semDados: 0 };
      DB.all('SELECT * FROM indicadores').forEach(function (i) { if (ehProj(i)) return; /* indicadores de projetos e planos de ação (das iniciativas) não entram no painel */ var e = aval(i); if (!e || e.ativo === false) return; r.total++; if (e.status === 'ok') r.verde++; else if (e.status === 'atencao') r.amarelo++; else if (e.status === 'critico') r.vermelho++; else r.semDados++; });
      return r;
    }
  };
  Modulos.registrar('/indicadores', { ativo: 'indicadores', titulo: 'Indicadores', html: function (q) { return UI.sub(UI.SUB_IND, 'lista') + lista(q); } });
  Modulos.registrar('/indicador', {
    ativo: 'indicadores', titulo: 'Indicador',
    html: function (q) {
      if (q.novo) { location.replace('#/indicador-form?id=0' + ['processo', 'projeto', 'plano', 'macro'].map(function (k) { return q[k] ? '&' + k + '=' + encodeURIComponent(q[k]) : ''; }).join('')); return ''; }   // atalho antigo: substitui no histórico
      return UI.render('indicador', q);
    }
  });
  Modulos.registrar('/indicador-form', { ativo: 'indicadores', titulo: 'Cadastro de indicador', html: function (q) { return UI.render('indicador-form', q); } });
  Modulos.registrar('/relindicadores', { ativo: 'indicadores', titulo: 'Relatório de indicadores', html: function (q) { return UI.sub(UI.SUB_IND, 'relind') + relatorio(q); }, apos: aposRelatorio });
})(window);
