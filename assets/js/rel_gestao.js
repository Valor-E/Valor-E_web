/* rel_gestao.js — Mais ▸ Relatório de Gestão de Riscos e Relatório de Gestão (PDF no padrão do relatório do valor estratégico).
 * Leitura direta dos módulos; não grava dados. */
(function (w) {
  'use strict';
  var SEL = null;   /* seleção do usuário antes de gerar: { riscos, processos, projetos, planos } (conjuntos de ids; null = tudo) */
  function ok(k, id) { return !SEL || !SEL[k] || SEL[k][id]; }
  function q(sql, p) { try { return DB.all(sql, p || []); } catch (e) { return []; } }
  function T(x) { return w.SisrelHtml && w.SisrelHtml.texto ? w.SisrelHtml.texto(x || '') : String(x || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); }
  function d(v) { return v ? w.MET.fmtData(v) : '-'; }
  function nz(v, c) { return v == null || !isFinite(v) ? '-' : (Math.round(v * Math.pow(10, c == null ? 2 : c)) / Math.pow(10, c == null ? 2 : c)).toLocaleString('pt-BR'); }
  function pc(v) { return v == null ? '-' : Math.round(v * 100) + '%'; }
  var CN5 = null;
  var ORD_NIVEL = ['Extremo', 'Alto', 'Médio', 'Baixo', 'Muito Baixo', 'Não avaliado'];
  var COR_NIV = { Extremo: '#7f1d1d', Alto: '#c62828', 'Médio': '#e8b800', Baixo: '#2e7d46', 'Muito Baixo': '#1b5e8b', 'Não avaliado': '#9e9e9e' };
  CN5 = ORD_NIVEL.slice(0, 5).map(function (n) { return COR_NIV[n]; });
  function nivelDe(r) { return r.nivel_res || r.nivel_medio || 'Não avaliado'; }

  /** Gráfico de barras simples (rótulos, valores, cores) para figuras do PDF. */
  function barras(id, labels, vals, cores, titulo, un) {
    var C = w.Chart, cv = document.getElementById(id); if (!C || !cv) return null; un = un || '';
    return new C(cv.getContext('2d'), {
      type: 'bar', data: { labels: labels, datasets: [{ data: vals, backgroundColor: cores, borderRadius: 4, maxBarThickness: 70 }] },
      options: { responsive: true, maintainAspectRatio: false, layout: { padding: { top: 18 } }, plugins: { legend: { display: false }, title: { display: !!titulo, text: titulo, font: { size: 13, weight: '600' } } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0, callback: function (v) { return v + un; } }, title: { display: true, text: un === '%' ? 'Percentual (%)' : 'Quantidade', font: { size: 11 } } }, x: { grid: { display: false } } } },
      plugins: [{ id: 'rot', afterDatasetsDraw: function (ch) { var x = ch.ctx; x.save(); x.font = 'bold 12px sans-serif'; x.textAlign = 'center'; x.fillStyle = '#222'; ch.getDatasetMeta(0).data.forEach(function (b, i) { if (vals[i] != null) x.fillText(vals[i] + un, b.x, b.y - 5); }); x.restore(); } }]
    });
  }
  function fig(S, F, titulo, labels, vals, cores, tit, un, leg) {
    if (!vals.some(function (v) { return v; })) return;
    var u = w.RPT.imgChart(function (id) { return barras(id, labels, vals, cores, tit, un); }, 1000, 420);
    if (u) S.figura(titulo, u, 190, F + (leg ? ' ' + leg : ''));
  }

  /** Painel executivo da gestão de riscos: cartões, gráficos e leitura para o alto gestor. */
  function painelRiscos(S, F, riscos, altos, semCtl, plAb, plAtr, SEGS, CN) {
    var R = w.RPT, A = w.RelAn; if (!R || !R.img || !w.Chart) return;
    function nivInh(r) { return r.nivel_medio || 'Não avaliado'; }
    var cont = function (f) { return ORD_NIVEL.map(function (n) { return riscos.filter(function (r) { return f(r) === n; }).length; }); };
    var inh = cont(nivInh), res = cont(nivelDe), semAv = riscos.filter(function (r) { return r.niv === 'Não avaliado'; }).length;
    var venc = riscos.filter(function (r) { return r.proxima_revisao && r.proxima_revisao < new Date().toISOString().slice(0, 10); }).length;
    var niv5 = ORD_NIVEL.slice(0, 5), cores5 = CN.slice(0, 5);
    var seg = SEGS.map(function (sg) { return riscos.filter(function (r) { return r.org.seg === sg; }).length; });
    var cat = {}; riscos.forEach(function (r) { var c = r.categoria || 'Sem categoria'; cat[c] = (cat[c] || 0) + 1; });
    var cl = Object.keys(cat).sort(function (a, b) { return cat[b] - cat[a]; }).slice(0, 6);
    var top = riscos.filter(function (r) { return r.niv === 'Extremo' || r.niv === 'Alto'; }).slice(0, 3);
    var pts = [];
    pts.push({ c: altos.length ? '#c62828' : '#2e7d46', t: riscos.length ? altos.length + ' de ' + riscos.length + ' risco(s) (' + A.pct(altos.length, riscos.length) + '%) estão em nível alto ou extremo' + (top.length ? ', com destaque para: ' + top.map(function (r) { return r.nome; }).join('; ') + '.' : '.') : 'Não há riscos cadastrados.' });
    var gan = riscos.filter(function (r) { return r.nivel_medio && r.nivel_res && r.nivel_medio !== r.nivel_res && ORD_NIVEL.indexOf(r.nivel_res) > ORD_NIVEL.indexOf(r.nivel_medio); }).length;
    if (riscos.length) pts.push({ c: '#1b5e8b', t: 'Os controles reduziram o nível de ' + gan + ' risco(s) em relação ao risco inerente; ' + res[0] + ' extremo(s) e ' + res[1] + ' alto(s) permanecem após os controles.' });
    pts.push({ c: semCtl.length ? '#e07b39' : '#2e7d46', t: semCtl.length ? semCtl.length + ' risco(s) ainda não têm controle cadastrado: priorize o tratamento deles.' : 'Todos os riscos possuem ao menos um controle cadastrado.' });
    pts.push({ c: plAtr.length ? '#c62828' : '#2e7d46', t: plAb.length + ' plano(s) de ação em aberto' + (plAtr.length ? ', dos quais ' + plAtr.length + ' com prazo vencido (cobrar responsáveis)' : ', nenhum com prazo vencido') + (venc ? '; ' + venc + ' risco(s) com revisão vencida.' : '.') });
    if (semAv) pts.push({ c: '#9e9e9e', t: semAv + ' risco(s) ainda sem avaliação de probabilidade e impacto.' });
    var AN = null, recs = [], prior = [];
    try { var E = w.Engine || w.E; var full = riscos.map(function (r) { return E.riscoCarregar(r.id); }).filter(Boolean); AN = w.ExecPainel.analiseRiscos(full, E.config().apetite);
      recs = AN.recs; prior = AN.prior.map(function (r) { return [r.codigo || ('#' + r.id), r.nome || '', r.nivel_res || r.nivel_medio || '-', r._acao || '']; }); } catch (eAn) { AN = null; }
    if (AN) pts = AN.leitura.map(function (t) { return { t: t }; });
    S.painel({ recs: recs, prior: prior, titulo: 'Painel executivo da gestão de riscos', subtitulo: 'Situação em ' + new Date().toLocaleDateString('pt-BR') + ' | ' + riscos.length + ' risco(s) analisado(s)',
      kpis: [{ v: riscos.length, l: 'Riscos cadastrados', c: '#1b5e8b' }, { v: altos.length, l: 'Alto ou extremo', c: '#c62828', s: A.pct(altos.length, riscos.length) + '% do total' }, { v: semCtl.length, l: 'Sem controle', c: '#e07b39' }, { v: plAb.length, l: 'Planos em aberto', c: '#2a9d8f' },
        { v: plAtr.length, l: 'Planos atrasados', c: plAtr.length ? '#c62828' : '#2e7d46' }, { v: venc, l: 'Revisões vencidas', c: venc ? '#e8b800' : '#2e7d46' }, { v: res[0] + res[1], l: 'Alto/extremo residual', c: '#7f1d1d', s: 'após os controles' }, { v: semAv, l: 'Sem avaliação', c: '#9e9e9e' }],
      graficos: [{ img: R.img(R.gRosca(niv5, res.slice(0, 5), cores5, 'Riscos por nível (residual)')) },
        { img: R.img(R.gAgrup(niv5, [{ nome: 'Risco inerente (antes dos controles)', vals: inh.slice(0, 5), cor: '#9fb7cc' }, { nome: 'Risco residual (após os controles)', vals: res.slice(0, 5), cor: '#0b3c5d' }], 'Riscos por nível: inerente x residual', 'Nº de riscos')) },
        { img: R.img(R.gBarras(SEGS, seg, ['#1b5e8b', '#2a9d8f', '#7b4fa0', '#9e9e9e'], 'Riscos por segmento', '', true, 'Nº de riscos')) },
        { img: R.img(R.gBarras(cl, cl.map(function (c) { return cat[c]; }), cl.map(function (c, i) { return R.cor[i % R.cor.length]; }), 'Riscos por categoria', '', true, 'Nº de riscos')) }],
      pontos: pts });
  }
  /* ======================= RELATÓRIO DE GESTÃO DE RISCOS ======================= */
  function origemDe(r) {
    if (r.processo_id) { var p = q('SELECT p.nome, m.nome AS macro FROM processos p LEFT JOIN macroprocessos m ON m.id = p.macro_id WHERE p.id = ?', [r.processo_id])[0]; return { seg: 'Processos', nome: p ? p.nome : r.ambiente, extra: p && p.macro ? 'Macroprocesso: ' + p.macro : '' }; }
    if (r.projeto_id) { var j = q('SELECT nome FROM projetos WHERE id = ?', [r.projeto_id])[0]; return { seg: 'Projetos', nome: j ? j.nome : r.ambiente, extra: '' }; }
    if (r.plano_acao_id) { var a = q('SELECT nome FROM planos_acao WHERE id = ?', [r.plano_acao_id])[0]; return { seg: 'Planos de ação', nome: a ? a.nome : r.ambiente, extra: '' }; }
    return { seg: 'Sem vínculo', nome: r.ambiente || '-', extra: '' };
  }
  function corpoRiscos(S, F) {
    var A = w.RelAn, hoje = new Date().toISOString().slice(0, 10);
    var riscos = q('SELECT * FROM riscos ORDER BY COALESCE(indice_res, indice_medio, 0) DESC, id');
    riscos = riscos.filter(function (r) { return ok('riscos', r.id); });
    riscos.forEach(function (r) { r.org = origemDe(r); r.niv = nivelDe(r); });
    var SEGS = ['Processos', 'Projetos', 'Planos de ação', 'Sem vínculo'], CN = ORD_NIVEL.map(function (n) { return COR_NIV[n]; });
    function porNivel(l) { return ORD_NIVEL.map(function (n) { return l.filter(function (r) { return r.niv === n; }).length; }); }
    S.titulo(1, 'Identificação e escopo');
    S.para('Este relatório consolida os riscos cadastrados nos processos e em outros ambientes de análise, organizados por segmento e, dentro de cada segmento, por nível de criticidade (residual, quando avaliado; do contrário, inerente). Para cada risco constam a ficha, a análise (fatores e níveis), os controles, os planos de ação, o monitoramento e uma análise crítica. Cada seção traz gráficos e análise crítica do conjunto.');
    S.para('Total de riscos: ' + riscos.length + '. ' + SEGS.map(function (s) { return s + ': ' + riscos.filter(function (r) { return r.org.seg === s; }).length; }).join(' · ') + '.');
    /* ---- resumo executivo e matriz de riscos ---- */
    var altos = riscos.filter(function (r) { return r.niv === 'Alto' || r.niv === 'Extremo'; }), semCtl = riscos.filter(function (r) { return !q('SELECT 1 FROM controles c JOIN fatores f ON f.id = c.fator_id WHERE f.risco_id = ? LIMIT 1', [r.id]).length; });
    var plAb = q('SELECT * FROM planos').filter(function (p) { return !/conclu/i.test(p.status || ''); }), plAtr = plAb.filter(function (p) { return p.prazo && p.prazo < hoje; });
    S.titulo(1, 'Resumo executivo');
    painelRiscos(S, F, riscos, altos, semCtl, plAb, plAtr, SEGS, CN);
    S.tabela('Indicadores-chave da gestão de riscos', [{ t: 'Indicador', w: 0.7 }, { t: 'Valor', w: 0.3, al: 'r' }], [
      ['Riscos cadastrados', String(riscos.length)], ['Riscos em nível alto ou extremo', altos.length + ' (' + A.pct(altos.length, riscos.length) + '%)'],
      ['Riscos sem controle cadastrado', String(semCtl.length)], ['Planos de ação em aberto', String(plAb.length)], ['Planos de ação em atraso', String(plAtr.length)]], F);
    S.para(riscos.length ? 'Panorama: ' + altos.length + ' de ' + riscos.length + ' risco(s) estão em nível alto ou extremo; ' + semCtl.length + ' não têm controle cadastrado e ' + plAtr.length + ' plano(s) de ação estão com o prazo vencido. A leitura detalhada, por segmento e por criticidade, segue nas próximas seções.' : 'Ainda não há riscos cadastrados; o relatório será preenchido à medida que os gestores os registrarem nos processos, projetos e planos de ação.');
    var mx = {}; q('SELECT f.probabilidade p, f.impacto i FROM fatores f JOIN riscos r ON r.id = f.risco_id').forEach(function (x) { var k = (x.p || 0) + '-' + (x.i || 0); mx[k] = (mx[k] || 0) + 1; });
    var rowsM = [5, 4, 3, 2, 1].map(function (p) { return ['Prob. ' + p].concat([1, 2, 3, 4, 5].map(function (i) { return String(mx[p + '-' + i] || 0); })); });
    S.tabela('Matriz de riscos: fatores por probabilidade (linhas) e impacto (colunas)', [{ t: 'Probabilidade', w: 0.25 }].concat([1, 2, 3, 4, 5].map(function (i) { return { t: 'Imp. ' + i, w: 0.15, al: 'r' }; })), rowsM, F);
    S.titulo(1, 'Visão consolidada');
    S.tabela('Riscos por segmento e criticidade', [{ t: 'Segmento', w: 0.22 }].concat(ORD_NIVEL.map(function (n) { return { t: n, w: 0.1, al: 'r' }; })).concat([{ t: 'Total', w: 0.08, al: 'r' }]),
      SEGS.map(function (s) { var l = riscos.filter(function (r) { return r.org.seg === s; }); return [s].concat(porNivel(l).map(String)).concat([String(l.length)]); }), F);
    A.figura(S, F, 'Riscos por nível de criticidade', 'bar', ORD_NIVEL, [{ nome: 'Riscos', vals: porNivel(riscos), cores: CN }], { tit: 'Quantidade de riscos por criticidade' });
    var segs = SEGS.filter(function (s) { return riscos.some(function (r) { return r.org.seg === s; }); });
    A.figura(S, F, 'Composição da criticidade por segmento', 'stack', segs, ORD_NIVEL.map(function (n, k) { return { nome: n, vals: segs.map(function (s) { return riscos.filter(function (r) { return r.org.seg === s && r.niv === n; }).length; }), cor: CN[k] }; }), { tit: 'Criticidade por segmento' });
    var cat = {}; riscos.forEach(function (r) { var c = r.categoria || 'Sem categoria'; cat[c] = (cat[c] || 0) + 1; });
    var cats = Object.keys(cat).sort(function (x, y) { return cat[y] - cat[x]; }).slice(0, 8);
    A.figura(S, F, 'Riscos por categoria', 'hbar', cats, [{ nome: 'Riscos', vals: cats.map(function (c) { return cat[c]; }), cores: cats.map(function (c, i) { return A.PALETA[i % A.PALETA.length]; }) }], { tit: 'Categorias com mais riscos' });
    var top = riscos.filter(function (r) { return r.indice_medio != null || r.indice_res != null; }).slice(0, 10);
    A.figura(S, F, 'Índice de risco inerente e residual dos riscos mais críticos', 'group', top.map(function (r) { return r.codigo || ('#' + r.id); }), [{ nome: 'Inerente', vals: top.map(function (r) { return r.indice_medio || 0; }), cor: '#c62828' }, { nome: 'Residual', vals: top.map(function (r) { return r.indice_res || 0; }), cor: '#1b5e8b' }], { tit: 'Efeito dos controles (10 maiores riscos)' });
    var pl = q('SELECT * FROM planos'), plc = pl.filter(function (p) { return /conclu/i.test(p.status || ''); }).length, pla = pl.filter(function (p) { return p.prazo && p.prazo < hoje && !/conclu/i.test(p.status || ''); }).length, plp = pl.length - plc - pla;
    A.figura(S, F, 'Situação dos planos de ação dos riscos', 'donut', ['Concluídos', 'Em andamento / pendentes', 'Atrasados'], [{ nome: 'Planos', vals: [plc, plp, pla] }], { cores: ['#2e7d46', '#e8b800', '#c62828'], hpt: 170 });
    S.titulo(2, 'Análise crítica da visão consolidada');
    A.analiseRiscos(riscos, 'cadastrados').forEach(function (x) { S.para(x); });
    if (pl.length) S.para('Dos ' + pl.length + ' plano(s) de ação de riscos, ' + plc + ' estão concluídos (' + A.pct(plc, pl.length) + '%) e ' + pla + ' estão com prazo vencido' + (pla ? ', o que demanda reprogramação ou escalonamento aos responsáveis' : '') + '.');
    SEGS.forEach(function (seg) {
      var ls = riscos.filter(function (r) { return r.org.seg === seg; }); if (!ls.length) return;
      S.nova(); S.titulo(1, 'Riscos de ' + seg.toLowerCase());
      S.para(ls.length + ' risco(s) neste segmento.');
      var og = {}; ls.forEach(function (r) { var k = r.org.nome; og[k] = og[k] || { n: 0, c: 0 }; og[k].n++; if (r.niv === 'Alto' || r.niv === 'Extremo') og[k].c++; });
      var ogs = Object.keys(og).sort(function (x, y) { return og[y].c - og[x].c || og[y].n - og[x].n; });
      S.tabela('Origens com mais riscos – ' + seg.toLowerCase(), [{ t: 'Origem', w: 0.6 }, { t: 'Riscos', w: 0.2, al: 'r' }, { t: 'Alto/extremo', w: 0.2, al: 'r' }], ogs.slice(0, 15).map(function (k) { return [k, String(og[k].n), String(og[k].c)]; }), F);
      A.figura(S, F, 'Criticidade dos riscos de ' + seg.toLowerCase(), 'bar', ORD_NIVEL, [{ nome: 'Riscos', vals: porNivel(ls), cores: CN }], { tit: 'Riscos por criticidade – ' + seg, hpt: 170 });
      S.titulo(2, 'Análise crítica de ' + seg.toLowerCase());
      A.analiseRiscos(ls, 'de ' + seg.toLowerCase()).forEach(function (x) { S.para(x); });
      if (ogs.length > 1 && og[ogs[0]].c) S.para('A maior concentração de riscos alto/extremo está em ' + ogs[0] + ' (' + og[ogs[0]].c + ' de ' + og[ogs[0]].n + ').');
      ORD_NIVEL.forEach(function (n) {
        var ln = ls.filter(function (r) { return r.niv === n; }); if (!ln.length) return;
        S.titulo(2, 'Criticidade ' + n + ' (' + ln.length + ')');
        S.tabela('Riscos de ' + seg.toLowerCase() + ' com criticidade ' + n.toLowerCase(), [{ t: 'Código', w: 0.09 }, { t: 'Risco', w: 0.31 }, { t: 'Origem', w: 0.25 }, { t: 'Responsável', w: 0.15 }, { t: 'Status', w: 0.2 }],
          ln.map(function (r) { return [r.codigo || '-', r.nome, r.org.nome, r.responsavel || '-', r.status || '-']; }), F);
        ln.forEach(function (r) { detalheRisco(S, F, r); });
      });
    });
    S.titulo(1, 'Conclusões');
    var topC = riscos.filter(function (r) { return r.niv === 'Extremo' || r.niv === 'Alto'; });
    S.para(topC.length ? topC.length + ' risco(s) em nível alto ou extremo exigem atenção prioritária dos gestores: ' + A.lista(topC, 12, function (r) { return (r.codigo ? r.codigo + ' ' : '') + '(' + r.org.nome + ')'; }) + '.' : 'Não há riscos em nível alto ou extremo no momento.');
  }
  function detalheRisco(S, F, r) {
    S.titulo(3, (r.codigo ? r.codigo + ' – ' : '') + r.nome, { semToc: true });
    S.tabela('Ficha do risco ' + (r.codigo || r.id), [{ t: 'Campo', w: 0.2 }, { t: 'Informação', w: 0.3 }, { t: 'Campo', w: 0.2 }, { t: 'Informação', w: 0.3 }], [
      ['Origem', r.org.seg + ': ' + r.org.nome, 'Categoria', r.categoria || '-'],
      ['Responsável', r.responsavel || '-', 'Status', r.status || '-'],
      ['Nível inerente', (r.nivel_medio || '-') + (r.indice_medio != null ? ' (' + r.indice_medio + ')' : ''), 'Nível residual', (r.nivel_res || '-') + (r.indice_res != null ? ' (' + r.indice_res + ')' : '')],
      ['Resposta ao risco', r.resposta || '-', 'Próxima revisão', d(r.proxima_revisao)],
      ['Descrição', T(r.descricao) || '-', 'Consequências', T(r.consequencias) || '-'], ['Extra', r.org.extra || '-', 'Última revisão', d(r.ultima_revisao)]], F);
    var fs = q('SELECT * FROM fatores WHERE risco_id = ? ORDER BY ordem, id', [r.id]);
    if (fs.length) S.tabela('Análise do risco ' + (r.codigo || r.id) + ' (fatores)', [{ t: 'Fator / causa', w: 0.4 }, { t: 'Prob.', w: 0.08, al: 'r' }, { t: 'Imp.', w: 0.08, al: 'r' }, { t: 'Inerente', w: 0.18 }, { t: 'Residual', w: 0.18 }, { t: 'Eficácia', w: 0.08, al: 'r' }],
      fs.map(function (f) { return [f.nome + (f.descricao ? ' – ' + T(f.descricao) : ''), String(f.probabilidade || '-'), String(f.impacto || '-'), f.nivel || '-', f.nivel_res || '-', f.eficacia != null ? Math.round(f.eficacia * (f.eficacia <= 1 ? 100 : 1)) + '%' : '-']; }), F);
    var cs = q('SELECT c.*, f.nome AS fator FROM controles c JOIN fatores f ON f.id = c.fator_id WHERE f.risco_id = ? ORDER BY f.ordem, c.ordem, c.id', [r.id]);
    if (cs.length) S.tabela('Controles do risco ' + (r.codigo || r.id), [{ t: 'Controle', w: 0.32 }, { t: 'Fator', w: 0.2 }, { t: 'Tipo / natureza', w: 0.16 }, { t: 'Status', w: 0.12 }, { t: 'Responsável', w: 0.12 }, { t: 'Prazo', w: 0.08 }],
      cs.map(function (c) { return [c.descricao || '-', c.fator, (c.tipo_controle || '-') + ' / ' + (c.natureza || '-'), c.status || '-', c.responsavel || '-', d(c.prazo)]; }), F);
    var ps = q('SELECT * FROM planos WHERE risco_id = ? ORDER BY prazo, id', [r.id]);
    if (ps.length) S.tabela('Planos de ação do risco ' + (r.codigo || r.id), [{ t: 'Ação', w: 0.38 }, { t: 'Responsável', w: 0.18 }, { t: 'Prazo', w: 0.12 }, { t: 'Prioridade', w: 0.14 }, { t: 'Status', w: 0.18 }],
      ps.map(function (p) { return [p.descricao || '-', p.responsavel || '-', d(p.prazo), p.prioridade || '-', p.status || '-']; }), F);
    var ms = q('SELECT * FROM monitoramentos WHERE risco_id = ? ORDER BY data DESC, id DESC', [r.id]);
    if (ms.length) S.tabela('Monitoramento do risco ' + (r.codigo || r.id), [{ t: 'Data', w: 0.12 }, { t: 'Ação', w: 0.4 }, { t: 'Resultado', w: 0.28 }, { t: 'Evidências', w: 0.2 }],
      ms.map(function (m) { return [d(m.data), m.acao || '-', m.resultado || '-', m.evidencias || '-']; }), F);
    var cs2 = cs, ps2 = ps, ms2 = ms, fs2 = fs;
    S.para('Análise crítica: ' + w.RelAn.analiseRisco(r, fs2, cs2, ps2, ms2), { ind: false, size: 10.5, lh: 14 });
    var rv = q('SELECT * FROM revisoes WHERE risco_id = ? ORDER BY data DESC, id DESC LIMIT 6', [r.id]);
    if (rv.length) S.tabela('Revisões do risco ' + (r.codigo || r.id), [{ t: 'Data', w: 0.12 }, { t: 'Parecer', w: 0.5 }, { t: 'Autor', w: 0.14 }, { t: 'Inerente → residual', w: 0.24 }],
      rv.map(function (v) { return [d(v.data), v.parecer || '-', v.autor || '-', (v.nivel_inerente || '-') + ' → ' + (v.nivel_residual || '-')]; }), F);
  }

  /* ======================= RELATÓRIO DE GESTÃO E ESTRATÉGIA ======================= */
  function sitInd(L) { var c = { ok: 0, atencao: 0, critico: 0, 'sem-dados': 0 }; L.forEach(function (x) { c[x.status] = (c[x.status] || 0) + 1; }); return c; }
  function corpoGestao(S, F, MET) {
    var IC = w.IndCtx, A = w.RelAn, SIT = { ok: 'Em conformidade', atencao: 'Em atenção', critico: 'Crítico', 'sem-dados': 'Sem dados' }, CS = [A.CORES.ok, A.CORES.atencao, A.CORES.critico, A.CORES['sem-dados']], KS = ['ok', 'atencao', 'critico', 'sem-dados'];
    function contSit(l) { var c = sitInd(l); return KS.map(function (k) { return c[k] || 0; }); }
    function lstInd(l) { return l.map(function (x) { return { nome: x.nome, status: x.status, pct: x.pct }; }); }
    S.titulo(1, 'Identificação e escopo');
    S.para('Este relatório segue a cadeia de gestão dos processos cadastrada no módulo Processos: macroprocessos, processos, indicadores (com situação e nível de risco) e riscos de cada processo, com gráficos e a análise crítica correspondente. Este relatório trata dos indicadores dos processos; o relatório de desempenho baseado em capacidades apresenta o valor estratégico.');
    S.titulo(1, 'Resumo executivo');
    var nProc = q('SELECT id FROM processos').filter(function (x) { return ok('processos', x.id); }).length, nMac = q('SELECT COUNT(*) n FROM macroprocessos')[0].n, nInd = q("SELECT COUNT(*) n FROM indicadores WHERE COALESCE(status,'ativo') <> 'inativo' AND projeto_id IS NULL AND plano_acao_id IS NULL AND codigo NOT LIKE 'PRJ-PROG-%' AND codigo NOT LIKE 'PA-PROG-%'")[0].n, nRis = q('SELECT COUNT(*) n FROM riscos WHERE processo_id IS NOT NULL')[0].n;
    var macros = q('SELECT m.*, c.nome AS ciclo FROM macroprocessos m LEFT JOIN cva_ciclos c ON c.id = m.ciclo_id ORDER BY c.id DESC, m.ordem, m.id');
    var semMacro = q('SELECT * FROM processos WHERE macro_id IS NULL OR macro_id NOT IN (SELECT id FROM macroprocessos) ORDER BY nome COLLATE NOCASE').filter(function (p) { return ok('processos', p.id); });
    var totP = 0, totI = 0, totR = 0, todosInd = [], todosRis = [];
    function procLinhas(p) { var inds = IC.linhas({ processo: p.id }), rs = IC.riscosDe({ processo: p.id }); return { p: p, inds: inds, rs: rs }; }
    var blocos = macros.map(function (m) { return { m: m, procs: q('SELECT * FROM processos WHERE macro_id = ? ORDER BY nome COLLATE NOCASE', [m.id]).filter(function (p) { return ok('processos', p.id); }).map(procLinhas) }; });
    if (SEL && SEL.processos) blocos = blocos.filter(function (b) { return b.procs.length; });
    if (semMacro.length) blocos.push({ m: { nome: 'Processos sem macroprocesso', tipo: '', id: 0 }, procs: semMacro.map(procLinhas) });
    blocos.forEach(function (b) { b.il = []; b.rl = []; b.procs.forEach(function (x) { totP++; totI += x.inds.length; totR += x.rs.length; b.il = b.il.concat(x.inds); b.rl = b.rl.concat(x.rs); }); todosInd = todosInd.concat(b.il); todosRis = todosRis.concat(b.rl); });
    var bl = blocos.filter(function (b) { return b.procs.length; });
    var R = w.RPT;
    if (R && R.img && w.Chart) {
      var st = sitInd(todosInd), nI = todosInd.length, okp = A.pct(st.ok || 0, nI), nivR = ORD_NIVEL.slice(0, 5).map(function (n) { return todosRis.filter(function (r) { return A.nivelDe(r) === n; }).length; });
      var altR = nivR[0] + nivR[1], bm = bl.filter(function (b) { return b.il.length; }), pc2 = bm.map(function (b) { return A.pct(sitInd(b.il).ok || 0, b.il.length); });
      var crit = todosInd.filter(function (z) { return z.status === 'critico'; }).map(function (z) { return z.nome; });
      var ptsG = [];
      ptsG.push({ c: crit.length ? '#c62828' : '#2e7d46', t: nI ? okp + '% dos ' + nI + ' indicador(es) de processos estão em conformidade' + (crit.length ? '; ' + crit.length + ' em situação crítica' + (crit.length <= 3 ? ' (' + crit.join('; ') + ')' : '') + '.' : '; nenhum em situação crítica.') : 'Não há indicadores de processos com apuração.' });
      if (bm.length > 1) { var ordM = bm.map(function (b, ix) { return { n: b.m.nome, p: pc2[ix] }; }).sort(function (x, y) { return x.p - y.p; }); ptsG.push({ c: '#e07b39', t: 'Menor conformidade: ' + ordM[0].n + ' (' + ordM[0].p + '%). Melhor desempenho: ' + ordM[ordM.length - 1].n + ' (' + ordM[ordM.length - 1].p + '%).' }); }
      ptsG.push({ c: altR ? '#c62828' : '#2e7d46', t: todosRis.length ? altR + ' de ' + todosRis.length + ' risco(s) de processos estão em nível alto ou extremo.' : 'Não há riscos cadastrados nos processos selecionados.' });
      S.painel({ titulo: 'Painel executivo da gestão dos processos', subtitulo: 'Situação em ' + new Date().toLocaleDateString('pt-BR') + ' | ' + nMac + ' macroprocesso(s), ' + nProc + ' processo(s)',
        kpis: [{ v: nMac, l: 'Macroprocessos', c: '#1b5e8b' }, { v: nProc, l: 'Processos', c: '#2a9d8f' }, { v: nI, l: 'Indicadores', c: '#7b4fa0' }, { v: okp + '%', l: 'Indicadores em conformidade', c: okp >= 80 ? '#2e7d46' : (okp >= 60 ? '#e8b800' : '#c62828') },
          { v: st.atencao || 0, l: 'Em atenção', c: '#e8b800' }, { v: st.critico || 0, l: 'Críticos', c: '#c62828' }, { v: todosRis.length, l: 'Riscos de processos', c: '#0b3c5d' }, { v: altR, l: 'Riscos alto/extremo', c: '#7f1d1d' }],
        graficos: [{ img: R.img(R.gRosca(KS.map(function (k) { return SIT[k]; }), contSit(todosInd), CS, 'Situação dos indicadores')) },
          { img: R.img(R.gRosca(ORD_NIVEL.slice(0, 5), nivR, CN5, 'Riscos de processos por nível')) },
          { img: R.img(R.gBarras(bm.map(function (b) { return b.m.nome; }), pc2, pc2.map(function (v) { return v >= 80 ? '#2e7d46' : (v >= 60 ? '#e8b800' : '#c62828'); }), '% de indicadores em conformidade', '%', true, '% de indicadores em conformidade', [{ t: 'Meta de 80% ou mais', c: '#2e7d46' }, { t: 'Entre 60% e 79%', c: '#e8b800' }, { t: 'Abaixo de 60%', c: '#c62828' }])) },
          { img: R.img(R.gBarras(bl.map(function (b) { return b.m.nome; }), bl.map(function (b) { return b.rl.filter(function (r) { var n = A.nivelDe(r); return n === 'Alto' || n === 'Extremo'; }).length; }), bl.map(function () { return '#c62828'; }), 'Riscos alto/extremo por macroprocesso', '', true, 'Nº de riscos alto/extremo')) }],
        pontos: ptsG, recs: (function () { var r = []; if (crit.length) r.push({ p: 'Alta', t: 'Tratar os ' + crit.length + ' indicador(es) críticos de processos' + (crit.length <= 3 ? ': ' + crit.join('; ') : '') + ', com plano de ação e responsável definidos.' }); if (altR) r.push({ p: 'Alta', t: 'Priorizar o tratamento dos ' + altR + ' risco(s) alto/extremo de processos, reforçando controles e planos de ação.' }); if (bm.length > 1) { var o2 = bm.map(function (b, ix) { return { n: b.m.nome, p: pc2[ix] }; }).sort(function (x, y) { return x.p - y.p; }); if (o2[0].p < 80) r.push({ p: 'Média', t: 'Acompanhar de perto o macroprocesso ' + o2[0].n + ' (' + o2[0].p + '% de conformidade), o de menor desempenho.' }); } if ((st.atencao || 0)) r.push({ p: 'Média', t: 'Revisar metas e ações dos ' + st.atencao + ' indicador(es) em atenção antes que se tornem críticos.' }); if (!r.length) r.push({ p: 'Baixa', t: 'Manter o ciclo de apuração e de análise crítica; não há pendências relevantes.' }); return r; })() });
    }
    S.tabela('A gestão em números', [{ t: 'Elemento', w: 0.7 }, { t: 'Quantidade', w: 0.3, al: 'r' }], [['Macroprocessos', String(nMac)], ['Processos', String(nProc)], ['Indicadores de processos e compostos', String(nInd)], ['Riscos de processos', String(nRis)]], F);
    /* ---- 1 gestão dos processos ---- */
    S.nova(); S.titulo(1, 'Gestão dos processos');
    S.titulo(2, 'Visão consolidada dos processos');
    S.para('A árvore de gestão contém ' + macros.length + ' macroprocesso(s), ' + totP + ' processo(s), ' + totI + ' indicador(es) de processo e ' + totR + ' risco(s) de processo.');
    S.tabela('Árvore de gestão: situação por macroprocesso', [{ t: 'Macroprocesso', w: 0.34 }, { t: 'Processos', w: 0.1, al: 'r' }, { t: 'Indicadores', w: 0.11, al: 'r' }, { t: 'Em conformidade', w: 0.13, al: 'r' }, { t: 'Em atenção', w: 0.1, al: 'r' }, { t: 'Críticos', w: 0.1, al: 'r' }, { t: 'Riscos alto/extremo', w: 0.12, al: 'r' }],
      bl.map(function (b) { var s = sitInd(b.il), rc = b.rl.filter(function (r) { var n = A.nivelDe(r); return n === 'Alto' || n === 'Extremo'; }).length; return [b.m.nome + (b.m.tipo ? ' (' + b.m.tipo + ')' : ''), String(b.procs.length), String(b.il.length), String(s.ok), String(s.atencao), String(s.critico), String(rc)]; }), F);
    A.figura(S, F, 'Situação dos indicadores de processos', 'donut', KS.map(function (k) { return SIT[k]; }), [{ nome: 'Indicadores', vals: contSit(todosInd) }], { cores: CS, hpt: 170 });
    A.figura(S, F, 'Situação dos indicadores por macroprocesso', 'stack', bl.map(function (b) { return b.m.nome; }), KS.map(function (k, i) { return { nome: SIT[k], vals: bl.map(function (b) { return sitInd(b.il)[k] || 0; }), cor: CS[i] }; }), { tit: 'Indicadores por situação e macroprocesso' });
    A.figura(S, F, 'Riscos de processos por macroprocesso e criticidade', 'stack', bl.map(function (b) { return b.m.nome; }), ORD_NIVEL.map(function (n) { return { nome: n, vals: bl.map(function (b) { return b.rl.filter(function (r) { return A.nivelDe(r) === n; }).length; }), cor: COR_NIV[n] }; }), { tit: 'Riscos por macroprocesso' });
    S.titulo(2, 'Análise crítica da gestão dos processos');
    A.analiseInd(lstInd(todosInd), 'dos processos').forEach(function (x) { S.para(x); });
    A.analiseRiscos(todosRis, 'dos processos').forEach(function (x) { S.para(x); });
    var pior = bl.filter(function (b) { return b.il.length; }).map(function (b) { return { n: b.m.nome, p: A.pct(sitInd(b.il).ok, b.il.length) }; }).sort(function (x, y) { return x.p - y.p; });
    if (pior.length > 1) S.para('O macroprocesso com menor índice de indicadores em conformidade é ' + pior[0].n + ' (' + pior[0].p + '%); o melhor desempenho é de ' + pior[pior.length - 1].n + ' (' + pior[pior.length - 1].p + '%).');
    S.titulo(2, 'Macroprocessos e processos');
    bl.forEach(function (b) {
      S.titulo(3, 'Macroprocesso ' + b.m.nome);
      if (b.il.length) A.figura(S, F, 'Situação dos indicadores – ' + b.m.nome, 'bar', KS.map(function (k) { return SIT[k]; }), [{ nome: 'Indicadores', vals: contSit(b.il), cores: CS }], { hpt: 140 });
      if (b.m.id) { var ic = IC.linhas({ macro: b.m.id }); if (ic.length) S.tabela('Indicadores compostos do macroprocesso ' + b.m.nome, [{ t: 'Indicador', w: 0.34 }, { t: 'Meta', w: 0.1, al: 'r' }, { t: 'Último valor', w: 0.14, al: 'r' }, { t: 'Situação', w: 0.2 }, { t: 'Responsável', w: 0.22 }], ic.map(function (x) { return [x.nome, nz(x.meta), nz(x.valor), x.situacao, x.responsavel || '-']; }), F); }
      S.para('Análise crítica do macroprocesso: ' + A.analiseInd(lstInd(b.il), 'do macroprocesso').join(' '), { ind: false, size: 10.5, lh: 14 });
      b.procs.forEach(function (x) {
        S.titulo(4, 'Processo ' + x.p.nome);
        S.para('Situação do processo: ' + (x.p.status || '-') + '. Responsável: ' + (x.p.responsavel || '-') + '. ' + x.inds.length + ' indicador(es) e ' + x.rs.length + ' risco(s).');
        if (x.inds.length) S.tabela('Indicadores do processo ' + x.p.nome, [{ t: 'Indicador', w: 0.28 }, { t: 'Meta', w: 0.09, al: 'r' }, { t: 'Ciclo', w: 0.2 }, { t: 'Último valor', w: 0.11, al: 'r' }, { t: 'Situação', w: 0.14 }, { t: 'Responsável', w: 0.18 }], x.inds.map(function (z) { return [z.nome, nz(z.meta), z.ciclo, nz(z.valor), z.situacao, z.responsavel || '-']; }), F);
        if (x.rs.length) S.tabela('Riscos do processo ' + x.p.nome, [{ t: 'Código', w: 0.1 }, { t: 'Risco', w: 0.46 }, { t: 'Criticidade', w: 0.16 }, { t: 'Status', w: 0.14 }, { t: 'Responsável', w: 0.14 }], x.rs.map(function (r) { return [r.codigo || '-', r.nome, A.nivelDe(r), r.status || '-', r.responsavel || '-']; }), F);
        if (x.inds.length || x.rs.length) S.para('Análise crítica: ' + (x.inds.length ? A.analiseInd(lstInd(x.inds), 'do processo')[0] + ' ' : 'Sem indicadores cadastrados. ') + (x.rs.length ? A.analiseRiscos(x.rs, 'do processo')[0] : 'Sem riscos cadastrados no diagrama do processo.'), { ind: false, size: 10.5, lh: 14 });
        else S.para('Análise crítica: o processo não possui indicadores nem riscos cadastrados.', { ind: false, size: 10.5, lh: 14 });
      });
    });
    /* ---- 2 estratégia ---- */
    S.titulo(1, 'Conclusões');
    var crit = todosInd.filter(function (z) { return z.status === 'critico'; }).map(function (z) { return z.nome; });
    S.para(crit.length ? crit.length + ' indicador(es) de processos em situação crítica: ' + A.lista(crit, 12, String) + '.' : 'Nenhum indicador de processo em situação crítica.');
  }

  function exportar(titulo, corpo, arq) {
    if (!w.RPT || !w.RPT.exportarGenerico) { alert('Gerador de relatórios indisponível.'); return; }
    w.RPT.exportarGenerico({ titulo: titulo, periodo: 'Apuração em ' + new Date().toLocaleDateString('pt-BR') }, corpo, arq);
  }

  /* ---- formulário de seleção antes de gerar o PDF ---- */
  function listaCk(k, titulo, linhas) {
    return '<fieldset class="mb-3"><legend class="fs-6 fw-semibold d-flex align-items-center gap-2">' + E.esc(titulo) + ' <span class="badge text-bg-light border">' + linhas.length + '</span>' +
      '<button type="button" class="btn btn-sm btn-link p-0 ms-auto sel-tudo" data-k="' + k + '">Marcar todos</button><button type="button" class="btn btn-sm btn-link p-0 sel-nada" data-k="' + k + '">Desmarcar todos</button></legend>' +
      (linhas.length ? '<div class="border rounded p-2" style="max-height:200px;overflow-y:auto">' + linhas.map(function (x) { return '<label class="d-flex gap-2 small py-1"><input type="checkbox" class="form-check-input sel-' + k + '" value="' + x.id + '" checked><span>' + E.esc(x.t) + (x.s ? ' <span class="muted">· ' + E.esc(x.s) + '</span>' : '') + '</span></label>'; }).join('') + '</div>' : '<p class="vazio small mb-0">Nada cadastrado.</p>') + '</fieldset>';
  }
  function selecionar(titulo, grupos, gerar) {
    SEL = null;
    var corpo = '<p class="small muted">Marque o que deve constar no relatório. Tudo vem marcado; desmarque o que não quiser incluir.</p>' + grupos.map(function (g) { return listaCk(g.k, g.t, g.l); }).join('');
    var d = w.Mdl(titulo, corpo, function (dd) {
      var sel = {}, total = 0;
      grupos.forEach(function (g) {
        var cs = Array.prototype.slice.call(dd.querySelectorAll('.sel-' + g.k)), on = cs.filter(function (c) { return c.checked; });
        total += on.length;
        if (cs.length && on.length < cs.length) { sel[g.k] = {}; on.forEach(function (c) { sel[g.k][c.value] = 1; }); }
      });
      if (!total) throw new Error('Marque ao menos um item para o relatório.');
      SEL = Object.keys(sel).length ? sel : null;
      setTimeout(gerar, 200);   /* SEL permanece até a próxima seleção: o gerador pode montar o corpo de forma assíncrona */
    }, 'Gerar relatório');
    try { d.querySelector('.modal-dialog').classList.add('modal-lg'); } catch (e) { /* tamanho padrão */ }
    d.addEventListener('click', function (ev) {
      var t = ev.target; if (!t || !t.classList) return; var k = t.getAttribute('data-k');
      if (t.classList.contains('sel-tudo') || t.classList.contains('sel-nada')) Array.prototype.forEach.call(d.querySelectorAll('.sel-' + k), function (c) { c.checked = t.classList.contains('sel-tudo'); });
    });
  }
  function selRiscos() {
    var rs = q('SELECT * FROM riscos ORDER BY COALESCE(indice_res, indice_medio, 0) DESC, id').map(function (r) { var o = origemDe(r); return { id: r.id, t: (r.codigo ? r.codigo + ' — ' : '') + (r.nome || r.descricao || 'Risco'), s: nivelDe(r) + ' · ' + o.seg + ': ' + o.nome }; });
    selecionar('Relatório de Gestão de Riscos — o que incluir', [{ k: 'riscos', t: 'Riscos', l: rs }], function () { exportar('Relatório de Gestão de Riscos', corpoRiscos, 'relatorio-gestao-riscos'); });
  }
  function selGestao() {
    var pr = q('SELECT p.id, p.nome, m.nome AS macro FROM processos p LEFT JOIN macroprocessos m ON m.id = p.macro_id ORDER BY m.nome, p.nome COLLATE NOCASE').map(function (x) { return { id: x.id, t: x.nome, s: x.macro || 'sem macroprocesso' }; });
    selecionar('Relatório de Gestão — processos que entram', [{ k: 'processos', t: 'Processos', l: pr }], function () { exportar('Relatório de Gestão', corpoGestao, 'relatorio-gestao'); });
  }

  /* ======================= TELAS: MATRIZ DE RISCOS E CONTROLES · LISTA DE INDICADORES ======================= */
  var h = function (x) { return E.esc(x == null ? '' : String(x)); };
  function corNivel(n) { return COR_NIV[n] || '#6b7280'; }
  function chipNivel(n) { return '<span style="color:' + corNivel(n) + ';font-weight:600">' + h(n || 'Não avaliado') + '</span>'; }
  function csv(linhas) { return '\ufeff' + linhas.map(function (l) { return l.map(function (c) { c = String(c == null ? '' : c).replace(/\r?\n/g, ' '); return /[;"]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(';'); }).join('\r\n'); }
  function baixar(nome, texto) {
    var arq = nome + '-' + new Date().toISOString().slice(0, 10) + '.csv';
    if (w.Common && Common.baixar) { Common.baixar(arq, texto, 'text/csv;charset=utf-8'); return; }
    var b = new Blob([texto], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = arq;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }
  function qh() { var o = {}, i = location.hash.indexOf('?'); if (i >= 0) location.hash.slice(i + 1).split('&').forEach(function (kv) { var j = kv.indexOf('='); if (j > 0) o[decodeURIComponent(kv.slice(0, j))] = decodeURIComponent(kv.slice(j + 1).replace(/\+/g, ' ')); }); return o; }
  var SEG_ROT = { processos: 'Processos', projetos: 'Projetos', planos: 'Planos de ação' };

  /** Linhas da matriz: uma por controle aplicado ao risco (ou uma única, sem controle). */
  function linhasMatriz(filtro) {
    var out = [];
    q('SELECT * FROM riscos ORDER BY COALESCE(indice_res, indice_medio, 0) DESC, id').forEach(function (r) {
      var o = origemDe(r); if (filtro.seg && SEG_ROT[filtro.seg] !== o.seg) return;
      if (filtro.nivel && nivelDe(r) !== filtro.nivel) return;
      var vinc = o.seg + ': ' + o.nome, inh = r.nivel_medio || 'Não avaliado', temCtl = false;
      q('SELECT * FROM fatores WHERE risco_id = ? ORDER BY ordem, id', [r.id]).forEach(function (f) {
        var cs = q('SELECT * FROM controles WHERE fator_id = ? ORDER BY ordem, id', [f.id]);
        cs.forEach(function (c) {
          temCtl = true;
          out.push({ id: r.id, fid: f.id, cod: r.codigo || '', risco: r.nome, vinc: vinc, fator: f.nome || '', inerente: f.nivel || inh, controle: c.descricao || 'Controle sem descrição', tipo: [c.tipo_controle, c.natureza].filter(Boolean).join(' / '), residual: c.nivel || f.nivel_res || r.nivel_res || 'Não avaliado', resp: c.responsavel || r.responsavel || '' });
        });
      });
      if (!temCtl) out.push({ id: r.id, cod: r.codigo || '', risco: r.nome, vinc: vinc, fator: '', inerente: inh, controle: '', tipo: '', residual: r.nivel_res || inh, resp: r.responsavel || '' });
    });
    return out;
  }
  function telaMatriz(qs) {
    qs = qs || {};
    var L = linhasMatriz({ seg: qs.seg || '', nivel: qs.nivel || '' }), nr = {}; L.forEach(function (x) { nr[x.id] = 1; });
    var opS = '<option value="">Todas as vinculações</option>' + Object.keys(SEG_ROT).map(function (k) { return '<option value="' + k + '"' + (qs.seg === k ? ' selected' : '') + '>' + h(SEG_ROT[k]) + '</option>'; }).join('');
    var opN = '<option value="">Todos os níveis</option>' + ORD_NIVEL.map(function (n) { return '<option' + (qs.nivel === n ? ' selected' : '') + '>' + h(n) + '</option>'; }).join('');
    return '<div class="pagina"><div class="d-flex flex-wrap align-items-center gap-2 mb-3 no-print"><h1 class="h4 mb-0"><i class="bi bi-grid-3x3-gap"></i> Matriz de riscos e controles</h1>' +
      '<span class="ms-auto d-flex flex-wrap gap-2"><button class="btn btn-sm btn-outline-secondary" data-on-click="RelGestao.exportarMatriz()"><i class="bi bi-filetype-csv"></i> Exportar tabela (CSV)</button>' +
      '<button class="btn btn-sm btn-primary" data-on-click="RelGestao.riscos()"><i class="bi bi-file-earmark-pdf"></i> Gerar Relatório de Gestão de Riscos (PDF)</button></span></div>' +
      '<div class="rc-rel-cfg no-print">' + (w.RelCfg ? RelCfg.tarjaHtml() + RelCfg.campos() : '') + '</div>' +
      '<form class="filtros no-print mb-2"><div><label>Vinculação</label><select class="form-select" name="seg" data-on-change="Nav.f(this.form)">' + opS + '</select></div><div><label>Nível</label><select class="form-select" name="nivel" data-on-change="Nav.f(this.form)">' + opN + '</select></div></form>' +
      '<p class="small text-muted">' + Object.keys(nr).length + ' risco(s) e ' + L.filter(function (x) { return x.controle; }).length + ' controle(s). Cada linha é um controle aplicado ao risco; o nível inerente é o do fator de risco e o residual é o nível após aquele controle.</p>' +
      (L.length ? '<div class="table-responsive"><table class="table table-sm align-middle"><thead><tr><th>Risco</th><th>Vinculação</th><th>Fator de risco</th><th>Inerente</th><th>Controle aplicado</th><th>Residual</th><th>Responsável</th></tr></thead><tbody>' +
        (function () {
          // células mescladas: risco/vinculação por risco; fator/inerente por fator; responsável quando igual em linhas seguidas do mesmo risco
          function span(i, chave) { var k = 1; while (i + k < L.length && chave(L[i + k]) === chave(L[i])) k++; return k; }
          var kR = function (x) { return x.id; }, kF = function (x) { return x.id + '|' + (x.fid || '') + '|' + x.fator + '|' + x.inerente; }, kP = function (x) { return x.id + '|' + x.resp; };
          return L.map(function (x, i) {
            var p = i ? L[i - 1] : null, c = '<tr>';
            if (!p || kR(p) !== kR(x)) { var n1 = span(i, kR), rs = n1 > 1 ? ' rowspan="' + n1 + '"' : ''; c += '<td' + rs + '><a href="#/risco?id=' + x.id + '" class="text-decoration-none"><b>' + h(x.cod) + '</b> ' + h(x.risco) + '</a></td><td class="small"' + rs + '>' + h(x.vinc) + '</td>'; }
            if (!p || kF(p) !== kF(x)) { var n2 = span(i, kF), r2 = n2 > 1 ? ' rowspan="' + n2 + '"' : ''; c += '<td class="small"' + r2 + '>' + h(x.fator || '—') + '</td><td' + r2 + '>' + chipNivel(x.inerente) + '</td>'; }
            c += '<td class="small">' + (x.controle ? h(x.controle) + (x.tipo ? ' <span class="text-muted">(' + h(x.tipo) + ')</span>' : '') : '<span class="text-muted">Sem controle cadastrado</span>') + '</td><td>' + chipNivel(x.residual) + '</td>';
            if (!p || kP(p) !== kP(x)) { var n3 = span(i, kP); c += '<td class="small"' + (n3 > 1 ? ' rowspan="' + n3 + '"' : '') + '>' + h(x.resp || '—') + '</td>'; }
            return c + '</tr>';
          }).join('');
        })() + '</tbody></table></div>' : '<div class="vazio">Nenhum risco encontrado.</div>') + '</div>';
  }

  /** Indicadores que entram na lista e no Relatório de Gestão: todos, exceto os de projetos e planos de ação. */
  var NIV_IND = { ok: 'Baixo', atencao: 'Médio', critico: 'Alto', 'sem-dados': 'Não avaliado' };
  var COR_IND = { ok: '#2e7d46', atencao: '#b88700', critico: '#c62828', 'sem-dados': '#6b7280' };
  function linhasInd(filtro) {
    var out = [];
    q("SELECT * FROM indicadores WHERE COALESCE(status,'ativo') <> 'inativo' AND projeto_id IS NULL AND plano_acao_id IS NULL AND COALESCE(codigo,'') NOT LIKE 'PRJ-PROG-%' AND COALESCE(codigo,'') NOT LIKE 'PA-PROG-%' ORDER BY codigo, nome").forEach(function (i) {
      var a = null; try { a = w.MET.avaliarIndicador(i); } catch (e) { a = null; }
      var st = a ? a.status : 'sem-dados', vinc = 'Sem vínculo';
      var ps = q('SELECT p.nome, m.nome AS macro FROM processos p LEFT JOIN macroprocessos m ON m.id = p.macro_id WHERE p.id IN (SELECT processo_id FROM ind_processos WHERE indicador_id = ?) OR p.id = ?', [i.id, i.processo_id || 0]);
      if (ps.length) vinc = 'Processo: ' + ps.map(function (p) { return p.nome; }).join(', ');
      else if (i.macro_id) { var m = q('SELECT nome FROM macroprocessos WHERE id = ?', [i.macro_id])[0]; vinc = 'Macroprocesso: ' + (m ? m.nome : '—') + (i.org_origem_id ? ' (subordinada)' : ' (composto)'); }
      if (filtro.sit && st !== filtro.sit) return;
      if (filtro.vinc && vinc.indexOf(filtro.vinc) !== 0) return;
      out.push({ id: i.id, cod: i.codigo || '', nome: i.nome, vinc: vinc, st: st, estado: a ? (w.MET.ROTULO[st] || '—') : 'Sem dados', nivel: NIV_IND[st] || 'Não avaliado', pct: a && a.pct != null ? Math.round(a.pct * 100) + '%' : '—', resp: i.om_responsavel || i.responsavel || '' });
    });
    return out;
  }
  function telaIndicadores(qs) {
    qs = qs || {};
    var L = linhasInd({ sit: qs.sit || '', vinc: qs.vinc || '' });
    var SITS = [['ok', 'Em conformidade'], ['atencao', 'Em atenção'], ['critico', 'Crítico'], ['sem-dados', 'Sem dados']];
    var opS = '<option value="">Todos os estados</option>' + SITS.map(function (s) { return '<option value="' + s[0] + '"' + (qs.sit === s[0] ? ' selected' : '') + '>' + h(s[1]) + '</option>'; }).join('');
    var opV = '<option value="">Todas as vinculações</option>' + ['Processo', 'Macroprocesso', 'Sem vínculo'].map(function (s) { return '<option' + (qs.vinc === s ? ' selected' : '') + '>' + h(s) + '</option>'; }).join('');
    return '<div class="pagina"><div class="d-flex flex-wrap align-items-center gap-2 mb-3 no-print"><h1 class="h4 mb-0"><i class="bi bi-list-check"></i> Lista de indicadores</h1>' +
      '<span class="ms-auto d-flex flex-wrap gap-2"><button class="btn btn-sm btn-outline-secondary" data-on-click="RelGestao.exportarLista()"><i class="bi bi-filetype-csv"></i> Exportar tabela (CSV)</button>' +
      '<button class="btn btn-sm btn-primary" data-on-click="RelGestao.estrategia()"><i class="bi bi-file-earmark-pdf"></i> Gerar Relatório de Gestão (PDF)</button></span></div>' +
      '<div class="rc-rel-cfg no-print">' + (w.RelCfg ? RelCfg.tarjaHtml() + RelCfg.campos() : '') + '</div>' +
      '<form class="filtros no-print mb-2"><div><label>Vinculação</label><select class="form-select" name="vinc" data-on-change="Nav.f(this.form)">' + opV + '</select></div><div><label>Estado</label><select class="form-select" name="sit" data-on-change="Nav.f(this.form)">' + opS + '</select></div></form>' +
      '<p class="small text-muted">' + L.length + ' indicador(es). São os indicadores dos processos; o valor estratégico é apresentado no relatório de desempenho baseado em capacidades.</p>' +
      (L.length ? '<div class="table-responsive"><table class="table table-sm align-middle"><thead><tr><th>Indicador</th><th>Vinculação</th><th>Estado</th><th>Nível de risco</th><th>Responsável</th></tr></thead><tbody>' +
        L.map(function (x) {
          return '<tr><td><a href="#/indicador?id=' + x.id + '" class="text-decoration-none"><b>' + h(x.cod) + '</b> ' + h(x.nome) + '</a></td><td class="small">' + h(x.vinc) + '</td><td><span style="color:' + COR_IND[x.st] + ';font-weight:600">' + h(x.estado) + '</span> <small class="text-muted">' + h(x.pct) + ' da meta</small></td><td><span style="color:' + COR_IND[x.st] + ';font-weight:600">' + h(x.nivel) + '</span></td><td class="small">' + h(x.resp || '—') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="vazio">Nenhum indicador encontrado.</div>') + '</div>';
  }
  function reg() { if (!w.Modulos) return setTimeout(reg, 15); Modulos.registrar('/matriz-riscos', { ativo: '', titulo: 'Matriz de riscos e controles', html: telaMatriz }); Modulos.registrar('/lista-indicadores', { ativo: '', titulo: 'Lista de indicadores', html: telaIndicadores }); }
  reg();

  w.RelGestao = {
    riscos: function () { if (w.RelCfg) RelCfg.usar('matriz-riscos'); selRiscos(); },
    estrategia: function () { if (w.RelCfg) RelCfg.usar('relindicadores'); selGestao(); },
    exportarMatriz: function () { var qs = qh(); baixar('matriz-riscos-controles', csv([['Código', 'Risco', 'Vinculação', 'Fator de risco', 'Nível inerente', 'Controle aplicado', 'Tipo / natureza', 'Nível residual', 'Responsável']].concat(linhasMatriz({ seg: qs.seg || '', nivel: qs.nivel || '' }).map(function (x) { return [x.cod, x.risco, x.vinc, x.fator, x.inerente, x.controle || 'Sem controle cadastrado', x.tipo, x.residual, x.resp]; })))); },
    exportarLista: function () { var qs = qh(); baixar('lista-indicadores', csv([['Código', 'Indicador', 'Vinculação', 'Estado', '% da meta', 'Nível de risco', 'Responsável']].concat(linhasInd({ sit: qs.sit || '', vinc: qs.vinc || '' }).map(function (x) { return [x.cod, x.nome, x.vinc, x.estado, x.pct, x.nivel, x.resp]; })))); },
    _corpoRiscos: corpoRiscos, _corpoGestao: corpoGestao
  };
})(window);
