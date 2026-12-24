/* ind_ctx.js — Indicadores e riscos exibidos dentro do processo, do macroprocesso (CVA), do projeto e do plano de ação.
 * Os indicadores nascem vinculados ao contexto em que são criados; este módulo só lista e resume. */
(function (w) {
  'use strict';
  var h = E.esc;
  function nz(v) { return v == null || !isFinite(v) ? '—' : (Math.round(v * 100) / 100).toLocaleString('pt-BR'); }
  function filtro(ctx) {
    if (ctx.processo) return ['(i.id IN (SELECT indicador_id FROM ind_processos WHERE processo_id = ?) OR i.processo_id = ?)', [+ctx.processo, +ctx.processo]];
    if (ctx.projeto) return ["(i.projeto_id = ? OR i.codigo = 'PRJ-PROG-' || ?)", [+ctx.projeto, +ctx.projeto]];
    if (ctx.plano) return ["(i.plano_acao_id = ? OR i.codigo = 'PA-PROG-' || ?)", [+ctx.plano, +ctx.plano]];
    if (ctx.macroSub) return ['(i.macro_id = ? AND i.org_origem_id IS NOT NULL)', [+ctx.macroSub]];
    if (ctx.macro) return ['(i.macro_id = ? AND i.org_origem_id IS NULL)', [+ctx.macro]];
    return ['0', []];
  }
  /** Indicadores do contexto com meta, ciclo, último valor, situação e responsável. */
  function linhas(ctx) {
    var f = filtro(ctx), out = [];
    /* sql-seguro: f[0] é fragmento constante devolvido por filtro(); os valores seguem como parâmetros (?) */
    var l = []; try { l = DB.all("SELECT i.* FROM indicadores i WHERE " + f[0] + " AND COALESCE(i.status,'ativo') <> 'inativo' ORDER BY i.codigo, i.nome", f[1]); } catch (e) { l = []; }
    l.forEach(function (i) {
      var a = null; try { a = w.MET.avaliarIndicador(i); } catch (e) { a = null; }
      var vig = a ? w.MET.cicloVigenteInd(a.ciclos || []) : null;
      out.push({
        i: i, a: a, id: i.id, codigo: i.codigo || '', nome: i.nome, tipo: i.tipo || 'simples', meta: a ? a.meta : null, unidade: i.unidade || '',
        ciclo: vig ? w.MET.fmtData(vig.data_inicio) + ' a ' + w.MET.fmtData(vig.data_fim) : '—', periodicidade: i.periodicidade || 'mensal',
        valor: a ? a.valor : null, mes: a && a.mes ? w.MET.fmtMes(a.mes) : '', status: a ? a.status : 'sem-dados', pct: a ? a.pct : null,
        situacao: a ? w.MET.ROTULO[a.status] || '—' : '—', responsavel: i.om_responsavel || i.responsavel || ''
      });
    });
    return out;
  }
  var COR = { ok: '#2e7d46', atencao: '#c47a00', critico: '#c62828', 'sem-dados': '#6b7280' };
  function novoHref(ctx) {
    return '#/indicador-form?id=0' + (ctx.processo ? '&processo=' + ctx.processo : ctx.projeto ? '&projeto=' + ctx.projeto : ctx.plano ? '&plano=' + ctx.plano : ctx.macro ? '&macro=' + ctx.macro : '');
  }
  /** Tabela (HTML) para as telas. opts.botao: mostra o botão "Indicador". */
  function tabelaHtml(ctx, opts) {
    opts = opts || {};
    var L = linhas(ctx);
    if (!L.length) return '<p class="vazio mb-0 small">Nenhum indicador vinculado. Use o botão <b>Indicador</b> para criar o primeiro.</p>';
    return '<div class="table-responsive"><table class="table table-sm align-middle mb-0"><thead><tr><th>Indicador</th><th class="text-end">Meta</th><th>Ciclo de medição</th><th class="text-end">Último valor</th><th>Situação</th><th>Responsável</th></tr></thead><tbody>' +
      L.map(function (x) {
        return '<tr><td><a href="#/indicador?id=' + x.id + '" class="fw-semibold text-decoration-none">' + h((x.codigo ? x.codigo + ' — ' : '') + x.nome) + '</a>' + (x.tipo !== 'simples' ? ' <span class="badge text-bg-light border">' + (x.tipo === 'composto' ? 'composto' : 'múltiplo') + '</span>' : '') + '</td>' +
          '<td class="text-end">' + nz(x.meta) + (x.unidade ? ' ' + h(x.unidade) : '') + '</td><td class="small">' + h(x.ciclo) + ' · ' + h(x.periodicidade) + '</td>' +
          '<td class="text-end">' + (x.tipo === 'composto' || x.tipo === 'multiplo' ? '' : '') + nz(x.valor) + (x.mes ? ' <small class="text-muted">(' + h(x.mes) + ')</small>' : '') + '</td>' +
          '<td><span style="color:' + (COR[x.status] || '#6b7280') + ';font-weight:600">' + h(x.situacao) + '</span>' + (x.pct != null ? ' <small class="text-muted">' + Math.round(x.pct * 100) + '% da meta</small>' : '') + '</td><td class="small">' + h(x.responsavel || '—') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function cartaoInd(ctx, titulo) {
    return '<div class="card mb-3 ind-ctx"><div class="card-header d-flex align-items-center flex-wrap gap-2 py-2"><strong><i class="bi bi-graph-up-arrow"></i> ' + h(titulo || 'Indicadores') + '</strong>' +
      '<a class="btn btn-sm btn-outline-success ms-auto no-print" href="' + novoHref(ctx) + '"><i class="bi bi-plus-lg"></i> Indicador' + (ctx.macro ? ' composto' : '') + '</a></div><div class="card-body py-2">' + tabelaHtml(ctx) + '</div></div>';
  }
  /** Riscos do contexto: lista curta com nível e situação; link para o painel dos riscos do contexto. */
  function riscosDe(ctx) {
    var f = {}; if (ctx.processo) f.processo_id = +ctx.processo; else if (ctx.projeto) f.projeto_id = +ctx.projeto; else if (ctx.plano) f.plano_acao_id = +ctx.plano;
    try { return E.riscosListar(f); } catch (e) { return []; }
  }
  var CNV = { Extremo: '#7f1d1d', Alto: '#c62828', 'Médio': '#b88700', Baixo: '#2e7d46', 'Muito Baixo': '#1b5e8b' };
  /** Tabela (HTML) dos riscos do contexto: código, risco, criticidade, status e responsável. */
  function riscosHtml(ctx) {
    var L = riscosDe(ctx);
    if (!L.length) return '<p class="vazio mb-0 small">Nenhum risco vinculado. Os riscos do processo são inseridos pelas bandeiras no diagrama BPMN.</p>';
    return '<div class="table-responsive"><table class="table table-sm align-middle mb-0"><thead><tr><th>Código</th><th>Risco</th><th>Criticidade</th><th>Status</th><th>Responsável</th></tr></thead><tbody>' +
      L.map(function (r) { var n = r.nivel_res || r.nivel_medio || 'Não avaliado';
        return '<tr><td><b>' + h(r.codigo || '') + '</b></td><td><a href="#/risco?id=' + r.id + '" class="text-decoration-none">' + h(r.nome) + '</a></td><td><span style="color:' + (CNV[n] || '#6b7280') + ';font-weight:600">' + h(n) + '</span>' + (r.nivel_res ? ' <small class="text-muted">(residual)</small>' : '') + '</td><td>' + h(r.status || '') + '</td><td class="small">' + h(r.responsavel || '—') + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  /** Destino de retorno dos formulários: o processo, projeto, plano de ação ou macroprocesso ao qual o registro está vinculado. */
  function destino(v, q) {
    q = q || {}; var id, r;
    function nm(t, i) { try { var x = DB.one('SELECT nome FROM ' + t + ' WHERE id = ?', [i]); return x ? x.nome : ''; } catch (e) { return ''; } } /* sql-seguro: tabela fixa no código */
    if ((id = +v.iniciativa_id || +q.iniciativa || 0)) return { href: '#/estrategia-tabela', rotulo: 'Desdobramento estratégico' };
    if ((id = +v.projeto_id || +q.projeto || 0)) return { href: '#/projeto?id=' + id, rotulo: 'Projeto' + ((r = nm('projetos', id)) ? ': ' + r : '') };
    if ((id = +v.plano_acao_id || +q.plano || 0)) return { href: '#/plano-acao?id=' + id, rotulo: 'Plano de ação' + ((r = nm('planos_acao', id)) ? ': ' + r : '') };
    if ((id = +v.processo_id || +q.processo || 0)) return { href: '#/folha?id=' + id, rotulo: 'Processo' + ((r = nm('processos', id)) ? ': ' + r : '') };
    if ((id = +v.macro_id || +q.macro || 0)) return { href: '#/processos', rotulo: 'Macroprocesso' + ((r = nm('macroprocessos', id)) ? ': ' + r : '') };
    return null;
  }
  /** Indicador: além dos campos diretos, usa o primeiro processo vinculado (ind_processos). */
  function destinoInd(ind, q) {
    ind = ind || {}; var d = destino(ind, q);
    if (!d && ind.id) { try { var x = DB.one('SELECT processo_id FROM ind_processos WHERE indicador_id = ? LIMIT 1', [ind.id]); if (x) d = destino({ processo_id: x.processo_id }, {}); } catch (e) { d = null; } }
    if (!d && ind.codigo) { var m = /^(PRJ|PA)-PROG-(\d+)$/.exec(ind.codigo); if (m) d = destino(m[1] === 'PA' ? { plano_acao_id: +m[2] } : { projeto_id: +m[2] }, {}); }
    return d;
  }
  w.IndCtx = { destino: destino, destinoInd: destinoInd, linhas: linhas, tabelaHtml: tabelaHtml, cartaoInd: cartaoInd, riscosDe: riscosDe, riscosHtml: riscosHtml, novoHref: novoHref };
})(window);
