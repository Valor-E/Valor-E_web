/* rel_eb.js — Edição Exército: Relatório de Situação dos Indicadores, Plano de Ação dos Indicadores, slide do indicador
 * e painel de indicadores por macroprocesso da CVA.
 * Só atua quando window.EDICAO.id === 'eb'; nas demais edições nada muda. */
(function (w) {
  'use strict';
  function eb() { return !!(w.EDICAO && w.EDICAO.id === 'eb'); }
  var PW = 595.28, ML = 85.04, MR = 56.69, TW = PW - ML - MR, h = function (s) { return E.esc(s); };
  var COR = { critico: [198, 40, 40], atencao: [217, 142, 4], ok: [46, 125, 50], 'sem-dados': [107, 114, 128] }, VERDE = [47, 93, 74];
  var ORD = { critico: 0, atencao: 1, ok: 2, 'sem-dados': 3 };
  function rot(st) { return (w.MET && MET.ROTULO[st]) || '—'; }
  function risco(st) { return (w.MET && MET.RISCO[st]) || '—'; }
  function num(v, c) { return v == null || isNaN(v) ? '—' : (+v).toFixed(c == null ? 2 : c).replace('.', ','); }
  function desv(p) { if (p == null || isNaN(p)) return '—'; var d = (p - 1) * 100; return (d >= 0 ? '+' : '') + d.toFixed(1).replace('.', ',') + '%'; }
  function nomeInd(i) { var c = String(i.codigo || '').trim(), n = String(i.nome || ''); return c && n.toLowerCase().indexOf(c.toLowerCase()) !== 0 ? c + ' ' + n : n; }
  function tx(t) { return w.SisrelHtml ? w.SisrelHtml.texto(w.SisrelHtml.seguro(t || '')).replace(/\n{3,}/g, '\n\n').trim() : String(t || ''); }
  function dbr(d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : (d || ''); }
  var SEM_MACRO = 'Sem macroprocesso';
  /** Macroprocesso da CVA do indicador: o do primeiro processo vinculado (ou do processo principal). */
  function macroDe(i) {
    var r = null;
    try {
      r = (i.macro_id ? DB.one('SELECT nome AS n FROM macroprocessos WHERE id = ?', [i.macro_id]) : null)
        || DB.one('SELECT m.nome AS n FROM ind_processos ip JOIN processos p ON p.id = ip.processo_id JOIN macroprocessos m ON m.id = p.macro_id WHERE ip.indicador_id = ? ORDER BY m.ordem, m.id LIMIT 1', [i.id])
        || (i.processo_id ? DB.one('SELECT m.nome AS n FROM processos p JOIN macroprocessos m ON m.id = p.macro_id WHERE p.id = ?', [i.processo_id]) : null);
    } catch (e) { r = null; }
    return r && String(r.n || '').trim() ? String(r.n).trim() : SEM_MACRO;
  }
  function aval(i) { try { return MET.avaliarIndicador(i); } catch (e) { return null; } }
  function pior(l) { var p = 'sem-dados'; l.forEach(function (x) { if ((ORD[x] == null ? 3 : ORD[x]) < ORD[p]) p = x; }); return p; }
  if (eb() && w.MET) { MET.ROTULO.ok = 'Adequado'; if (MET.ROTULO_F) MET.ROTULO_F.ok = 'Adequada'; }

  /** Indicadores selecionados, avaliados e agrupados pelo macroprocesso da CVA; dentro de cada um, do mais crítico ao mais adequado. */
  function coletar(ids) {
    if (w.MET) { MET.ROTULO.ok = 'Adequado'; }
    var l = ids.map(function (id) { var i = DB.one('SELECT * FROM indicadores WHERE id=?', [id]); if (!i) return null; var e = aval(i) || {}, st = e.status || 'sem-dados';
      var org = macroDe(i); if (org === SEM_MACRO) org = '';
      return { i: i, e: e, st: st, org: org, a: Ind.analisar ? Ind.analisar(i, e) : null }; }).filter(Boolean);
    var gr = {}, ordem = [];
    l.forEach(function (d) { var k = d.org ? 'o:' + d.org : 'sem'; if (!gr[k]) { gr[k] = { org: d.org, ind: [] }; ordem.push(k); } gr[k].ind.push(d); });
    ordem.sort(function (a, b) { if (a === 'sem') return 1; if (b === 'sem') return -1; return gr[a].org.localeCompare(gr[b].org, 'pt', { numeric: true }); });
    return ordem.map(function (k) { var g = gr[k];
      g.ind.sort(function (x, y) { return (ORD[x.st] - ORD[y.st]) || ((x.e.pct == null ? 9 : x.e.pct) - (y.e.pct == null ? 9 : y.e.pct)); });
      g.nome = g.org || SEM_MACRO; g.st = pior(g.ind.map(function (d) { return d.st; }));
      g.n = { ok: 0, atencao: 0, critico: 0 }; g.ind.forEach(function (d) { if (g.n[d.st] != null) g.n[d.st]++; }); return g; });
  }
  function periodo(grs) { var ms = []; grs.forEach(function (g) { g.ind.forEach(function (d) { (d.e.serie || []).forEach(function (x) { ms.push(x.mes); }); }); }); ms.sort(); return ms.length ? 'Período: ' + MET.fmtMes(ms[0]) + ' a ' + MET.fmtMes(ms[ms.length - 1]) : ''; }

  /** Gráfico de evolução como PNG. O Chart.js desenha de forma assíncrona; por isso espera, confere se há pixels e tenta de novo. */
  function pixels(url) { return new Promise(function (ok) { var im = new Image(); im.onload = function () { var c = document.createElement('canvas'); c.width = im.width; c.height = im.height; var x = c.getContext('2d'); x.drawImage(im, 0, 0); var d = x.getImageData(0, 0, c.width, c.height).data, n = 0; for (var k = 3; k < d.length; k += 4) if (d[k]) n++; ok(n); }; im.onerror = function () { ok(0); }; im.src = url; }); }
  function espera(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function graficoURL(ind, serie, wpx, hpx, tentativa) {
    tentativa = tentativa || 0; if (!serie || !serie.length || !w.OPTCharts) return Promise.resolve(null);
    var box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-20000px;top:0;width:' + wpx + 'px;height:' + hpx + 'px;background:#fff';
    var cv = document.createElement('canvas'); cv.id = 'ebcv'; box.appendChild(cv); document.body.appendChild(box);
    var ch = null; try { ch = w.OPTCharts.evolucao('ebcv', serie.map(function (x) { return MET.fmtMes(x.mes); }), serie.map(function (x) { return x.valor; }), serie.map(function (x) { return x.meta; }), { titulo: ind.nome, labelValor: 'Valor real', labelMeta: 'Meta' }); } catch (e) { ch = null; }
    return espera(450).then(function () {
      var url = null; try { if (ch) { ch.options.animation = false; ch.resize(wpx, hpx); ch.update('none'); url = cv.toDataURL('image/png'); } } catch (e) { url = null; }
      try { w.OPTCharts.destroy('ebcv'); } catch (e) { /* ignora */ } box.remove();
      if (!url) return null;
      return pixels(url).then(function (n) { return n > 500 ? url : (tentativa < 3 ? graficoURL(ind, serie, wpx, hpx, tentativa + 1) : url); });
    });
  }
  function preGraficos(grs) {
    var l = []; grs.forEach(function (g) { g.ind.forEach(function (d) { l.push(d); }); });
    return l.reduce(function (p, d) { return p.then(function () { return graficoURL(d.i, d.e.serie || [], 1000, 440).then(function (u) { d.url = u; }); }); }, Promise.resolve());
  }

  /* ---- elementos gráficos do PDF ---- */
  function tituloOculto(S, nivel, texto) { S.cnt[nivel]++; for (var i = nivel + 1; i < S.cnt.length; i++) S.cnt[i] = 0; S.heads.push({ nivel: nivel, texto: S.cnt.slice(1, nivel + 1).join('.') + ' ' + texto, pagina: S.page }); }
  function bloco(S, t) { var d = S.doc; S.ensure(60); d.setFillColor(VERDE[0], VERDE[1], VERDE[2]); d.rect(ML, S.y + 1, 4, 15, 'F'); S.fonte('bold', 12); d.setTextColor(0); d.text(String(t), ML + 10, S.y + 13); S.y += 24; }
  function banda(S, d) {
    var doc = S.doc, i = d.i, linhas = S.linhas(nomeInd(i), TW - 26, 15, 'bold'), hb = 30 + linhas.length * 18 + 8;
    S.ensure(hb + 70); var y0 = S.y;
    doc.setFillColor(VERDE[0], VERDE[1], VERDE[2]); doc.rect(ML, y0, TW, hb, 'F'); doc.setFillColor(198, 40, 40); doc.rect(ML, y0, 7, hb, 'F');
    doc.setTextColor(214, 226, 219); S.fonte('normal', 9); doc.text(String(i.om_responsavel || i.responsavel || '') + '  ·  Unidade: ' + String(i.unidade || (i.tipo === 'multiplo' ? 'por item' : '—')), ML + 16, y0 + 16);
    doc.setTextColor(255, 255, 255); S.fonte('bold', 15); linhas.forEach(function (ln, k) { doc.text(ln, ML + 16, y0 + 34 + k * 18); });
    S.y = y0 + hb + 8;
    var c = COR[d.st] || COR['sem-dados'], wc = (TW - 12) / 2, y1 = S.y, e = d.e;
    [[ 'SITUAÇÃO DO INDICADOR', rot(d.st) + '  ·  ' + (e.pct == null ? 'sem dados' : num(e.pct * 100, 1) + '% da meta') ], [ 'GRAU DE RISCO', risco(d.st) + '  ·  ' + (e.pct == null ? '—' : 'desvio ' + desv(e.pct)) ]].forEach(function (q, k) {
      var x = ML + k * (wc + 12); doc.setFillColor(c[0], c[1], c[2]); doc.roundedRect(x, y1, wc, 40, 4, 4, 'F');
      doc.setTextColor(255, 255, 255); S.fonte('normal', 8); doc.text(q[0], x + 8, y1 + 13); S.fonte('bold', 13); doc.text(q[1], x + 8, y1 + 31);
    });
    doc.setTextColor(0); S.y = y1 + 50;
  }
  function itensTab(S, d, F) {
    var it = (d.e.itens || []).filter(function (x) { return x.pct != null; }); if (!it.length) return;
    var cols = [{ t: 'Item', w: 0.42 }, { t: 'Meta do item', w: 0.14, al: 'r' }, { t: 'Valor', w: 0.12, al: 'r' }, { t: 'Situação', w: 0.16 }, { t: 'Distância da meta', w: 0.16, al: 'r' }], f = function (x) { return [x.nome, x.meta == null ? '—' : String(Math.round(x.meta * 100) / 100).replace('.', ','), x.valor == null ? '—' : String(Math.round(x.valor * 100) / 100).replace('.', ','), rot(x.status), desv(x.pct)]; };
    var neg = it.filter(function (x) { return x.deflator; }).sort(function (a, b) { return a.pct - b.pct; }), pos = it.filter(function (x) { return !x.deflator; }).sort(function (a, b) { return b.pct - a.pct; });
    if (neg.length) S.tabela('Itens deflatores do indicador (abaixo da própria meta)', cols, neg.map(f), F);
    if (pos.length) S.tabela('Itens que sustentam o indicador (na meta ou acima)', cols, pos.map(f), F);
  }
  function graficoInd(S, d, F) {
    var s = (d.e.serie || []); if (!s.length) { S.para('Sem registros de valores para este indicador.', { ind: false }); return; }
    var a = d.a || { s: s }, n = s.length, proj = a.proj || [];
    var url = d.url;
    if (url) S.figura('Evolução histórica de ' + nomeInd(d.i) + ' (' + n + ' períodos: valor real, meta, tendência e projeção)', url, 0.44 * TW, F);
    var rows = s.map(function (x) { return [MET.fmtMes(x.mes), num(x.valor), x.meta == null ? '—' : num(x.meta), '—']; });
    proj.forEach(function (v, k) { rows.push(['Projeção +' + (k + 1), '—', '—', num(v)]); });
    S.tabela('Valores do gráfico – ' + nomeInd(d.i), [{ t: 'Período', w: 0.34 }, { t: 'Valor real', w: 0.22, al: 'r' }, { t: 'Meta', w: 0.22, al: 'r' }, { t: 'Projeção', w: 0.22, al: 'r' }], rows, F);
  }
  function textoPlano(i) {
    var ac = Ind.acoes ? Ind.acoes(i) : [], out = [];
    ac.forEach(function (x) { var t = tx(x.acao_html); if (!t) return; var p = []; if (x.responsavel) p.push('responsável: ' + x.responsavel); if (x.prazo) p.push('prazo: ' + dbr(x.prazo)); var c = tx(x.como_html); if (c) p.push('como: ' + c.replace(/\s*\n+\s*/g, '; '));
      out.push('- ' + t.replace(/\s*\n+\s*/g, ' ') + (p.length ? ' (' + p.join('; ') + ')' : '') + '.'); });
    if (!out.length) { var pl = tx(i.plano_html); if (pl) out = pl.split(/\n+/).map(function (z) { return z.trim(); }).filter(Boolean); }
    return out;
  }
  function analiseTexto(i) { var t = tx(i.analise_html); return t ? t.split(/\n+/).map(function (z) { return z.trim(); }).filter(Boolean) : []; }
  function escala(S, F, rotulo) {
    var L = MET.LIM, conf = Math.round(L.conf * 100), aten = Math.round(L.aten * 100);
    S.tabela('Escala de situação e grau de risco', [{ t: 'Percentual da meta', w: 0.34 }, { t: 'Situação', w: 0.33 }, { t: 'Grau de risco', w: 0.33 }],
      [['Acima de ' + conf + '%', rot('ok'), risco('ok')], ['De ' + aten + '% a ' + conf + '%', rot('atencao'), risco('atencao')], ['Abaixo de ' + aten + '%', rot('critico'), risco('critico')]], F);
  }
  function fonteTxt() { var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return 'Fonte: Valor-E, relatório gerado em ' + p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + ' às ' + p(d.getHours()) + ':' + p(d.getMinutes()) + '.'; }

  /* ---- Relatório de Situação dos Indicadores ---- */
  function pdfSituacao(ids) {
    var grs = coletar(ids); if (!grs.length) return alert('Selecione ao menos um indicador.');
    return preGraficos(grs).then(function () { corpoSituacao(grs); });
  }
  function corpoSituacao(grs) {
    RPT.exportarGenerico({ titulo: 'Relatório de Situação dos Indicadores', periodo: periodo(grs) }, function (S, F) {
      F = fonteTxt();
      S.titulo(1, 'Finalidade e visão geral');
      S.para('Apresentar o diagnóstico técnico dos indicadores dos processos, organizados pelo macroprocesso da Cadeia de Valor Agregado (CVA) ao qual o processo de cada indicador está vinculado, subsidiando o processo decisório e a priorização de ações corretivas.');
      S.para('• Avaliação de Desempenho: mensurar o desempenho dos indicadores frente às metas estabelecidas.', { ind: false, esq: true });
      S.para('• Visão por macroprocesso: identificar, em cada macroprocesso, os indicadores que concentram riscos e tendências desfavoráveis e aqueles que sustentam o desempenho esperado.', { ind: false, esq: true });
      S.titulo(1, 'Critérios de avaliação');
      S.para('A situação de cada indicador resulta do percentual da meta atingido no último lançamento do período, considerando a meta do ciclo vigente no mês do lançamento e a polaridade (maior ou menor é melhor).');
      S.para('Nos indicadores múltiplos, o valor do indicador é a média ponderada dos valores dos seus itens, confrontada com a meta do próprio indicador; os itens abaixo da sua meta são considerados deflatores do indicador.');
      S.para('Da mesma forma, a situação e o grau de risco de cada macroprocesso estão vinculados à pior situação e ao pior grau de risco entre os seus indicadores, isto é, ao seu pior indicador.');
      escala(S, F);
      S.titulo(1, 'Quadro-resumo dos macroprocessos');
      S.tabela('Situação dos macroprocessos', [{ t: 'Macroprocesso', w: 0.46 }, { t: 'Total', w: 0.1, al: 'r' }, { t: 'Adeq.', w: 0.1, al: 'r' }, { t: 'Atenção', w: 0.1, al: 'r' }, { t: 'Crítico', w: 0.1, al: 'r' }, { t: 'Situação', w: 0.14 }],
        grs.map(function (g) { return [g.nome, String(g.ind.length), String(g.n.ok), String(g.n.atencao), String(g.n.critico), rot(g.st)]; }), F);
      if (w.RelAn) {
        var RA = w.RelAn;
        RA.figura(S, F, 'Situação dos indicadores por macroprocesso', 'stack', grs.map(function (g) { return g.nome; }), [{ nome: 'Em conformidade', vals: grs.map(function (g) { return g.n.ok; }), cor: RA.CORES.ok }, { nome: 'Em atenção', vals: grs.map(function (g) { return g.n.atencao; }), cor: RA.CORES.atencao }, { nome: 'Crítico', vals: grs.map(function (g) { return g.n.critico; }), cor: RA.CORES.critico }], { tit: 'Indicadores por situação' });
        var todos = []; grs.forEach(function (g) { g.ind.forEach(function (d) { todos.push({ nome: nomeInd(d.i), status: d.st, pct: d.e ? d.e.pct : null }); }); });
        S.titulo(2, 'Análise crítica geral'); RA.analiseInd(todos, 'avaliados').forEach(function (z) { S.para(z); });
      }
      grs.forEach(function (g, k) {
        S.titulo(1, 'Macroprocesso ' + (k + 1) + ': ' + g.nome);
        S.para('Situação do macroprocesso: ' + rot(g.st) + ' · risco ' + risco(g.st).toLowerCase() + ' — ' + g.ind.length + ' indicador(es).', { ind: false });
        S.titulo(2, 'Análise do macroprocesso');
        var pr = g.ind[0], nc = g.n.critico, na = g.n.atencao;
        S.para((g.org ? 'O macroprocesso ' + g.nome : 'Os indicadores sem macroprocesso vinculado') + ' ' + (g.org ? 'está' : 'estão') + ' em situação ' + rot(g.st).toLowerCase() + ': ' + (nc ? nc + ' de ' + g.ind.length + ' indicador(es) abaixo de ' + Math.round(MET.LIM.aten * 100) + '% da meta' : (na ? na + ' de ' + g.ind.length + ' indicador(es) na faixa de atenção' : 'todos os indicadores dentro da meta')) + (pr && pr.e.pct != null && pr.st !== 'ok' ? ' (o pior, ' + nomeInd(pr.i) + ', com ' + num(pr.e.pct * 100, 1) + '%).' : '.'));
        var cols = [{ t: 'Indicador', w: 0.5 }, { t: 'Situação', w: 0.16 }, { t: 'Risco', w: 0.14 }, { t: 'Desvio da meta', w: 0.2, al: 'r' }], f = function (d) { return [nomeInd(d.i), rot(d.st), risco(d.st), desv(d.e.pct)]; };
        var neg = g.ind.filter(function (d) { return d.st !== 'ok'; }), pos = g.ind.filter(function (d) { return d.st === 'ok'; });
        if (neg.length) S.tabela('Indicadores que comprometem o desempenho de ' + g.nome + ' (' + neg.length + ')', cols, neg.map(f), F);
        if (pos.length) S.tabela('Indicadores que sustentam o desempenho de ' + g.nome + ' (' + pos.length + ')', cols, pos.map(f), F);
        g.ind.forEach(function (d, j) {
          S.nova(); tituloOculto(S, 2, nomeInd(d.i)); banda(S, d);
          if (d.i.tipo === 'multiplo' || d.i.tipo === 'composto') S.para((d.i.tipo === 'composto' ? 'Indicador composto' : 'Indicador múltiplo') + ': valor = média ponderada dos ' + (d.i.tipo === 'composto' ? 'componentes' : 'itens') + ', confrontada com a meta do próprio indicador; os abaixo da própria meta são deflatores.', { ind: false, st: 'italic' });
          itensTab(S, d, F); graficoInd(S, d, F);
          var an = analiseTexto(d.i), pl = textoPlano(d.i);
          if (an.length) { bloco(S, 'Análise da situação'); an.forEach(function (z) { S.para(z); }); }
          if (pl.length) { bloco(S, 'Plano de ação'); pl.forEach(function (z) { S.para(z); }); }
        });
      });
    }, 'relatorio-situacao-dos-indicadores');
  }

  /* ---- Plano de Ação dos Indicadores ---- */
  function pdfPlano(ids) {
    var grs = coletar(ids); if (!grs.length) return alert('Selecione ao menos um indicador.');
    var tot = 0; grs.forEach(function (g) { tot += g.ind.length; });
    RPT.exportarGenerico({ titulo: 'Plano de Ação dos Indicadores', periodo: periodo(grs) + (periodo(grs) ? '\n' : '') + grs.length + ' macroprocesso(s) · ' + tot + ' indicador(es)' }, function (S, F) {
      F = fonteTxt();
      S.titulo(1, 'Apresentação');
      S.para('Este documento reúne, por macroprocesso, a análise da situação e o plano de ação registrados em cada indicador, realizados pelos setores responsáveis por cada um.');
      S.para('Os indicadores estão ordenados do mais crítico ao mais adequado, dentro de cada macroprocesso, classificados conforme as faixas percentuais da escala abaixo.');
      escala(S, F);
      S.para('De forma consolidada, a tabela 2 abaixo apresenta os quantitativos das situações dos indicadores, bem como o registro daqueles que possuem plano de ação definido.');
      S.tabela('Indicadores por macroprocesso', [{ t: 'Macroprocesso', w: 0.42 }, { t: 'Total', w: 0.09, al: 'r' }, { t: 'Adeq.', w: 0.09, al: 'r' }, { t: 'Atenção', w: 0.1, al: 'r' }, { t: 'Crítico', w: 0.1, al: 'r' }, { t: 'Plano de Ação', w: 0.2, al: 'r' }],
        grs.map(function (g) { var cp = g.ind.filter(function (d) { return textoPlano(d.i).length; }).length; return [g.nome, String(g.ind.length), String(g.n.ok), String(g.n.atencao), String(g.n.critico), cp + ' de ' + g.ind.length]; }), F);
      grs.forEach(function (g, k) {
        S.titulo(1, 'Macroprocesso ' + (k + 1) + ': ' + g.nome);
        S.para(g.ind.length + ' indicador(es) · situação do macroprocesso: ' + rot(g.st) + ', risco ' + risco(g.st).toLowerCase() + '.', { ind: false });
        g.ind.forEach(function (d) {
          S.nova(); tituloOculto(S, 2, nomeInd(d.i)); banda(S, d);
          var an = analiseTexto(d.i), pl = textoPlano(d.i);
          bloco(S, '1. Análise da situação'); if (an.length) an.forEach(function (z) { S.para(z); }); else S.para('Análise da situação não registrada.', { st: 'italic' });
          bloco(S, '2. Plano de ação'); if (pl.length) pl.forEach(function (z) { S.para(z); }); else S.para('Plano de ação não registrado.', { st: 'italic' });
        });
      });
    }, 'plano-de-acao-dos-indicadores');
  }

  /* ---- Slide do indicador (modelo: cartão do indicador, itens críticos e Evolução Histórica) ---- */
  function carregarPptx() {
    if (w.PptxGenJS) return Promise.resolve();
    return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'assets/js/pptxgen.bundle.js'; s.onload = ok; s.onerror = function () { no(new Error('Biblioteca de apresentação indisponível.')); }; document.head.appendChild(s); });
  }
  function slide(indId) {
    var ind = DB.one('SELECT * FROM indicadores WHERE id=?', [indId]); if (!ind) return Promise.reject(new Error('Indicador não encontrado.'));
    if (w.MET) MET.ROTULO.ok = 'Adequado';
    var e = aval(ind) || {}, st = e.status || 'sem-dados';
    var a = Ind.analisar ? Ind.analisar(ind, e) : { s: e.serie || [] }, s = e.serie || [];
    var url = null;
    return graficoURL(ind, s, 1300, 406).then(function (u) { url = u; return carregarPptx(); }).then(function () {
      var X = function (c) { return c.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('').toUpperCase(); };
      var pptx = new w.PptxGenJS(); pptx.layout = 'LAYOUT_WIDE'; var sl = pptx.addSlide(); sl.background = { color: 'FFFFFF' };
      sl.addText([{ text: 'MATERIAL DE ACESSO RESTRITO', options: { bold: true } }, { text: '    Art. 44 e 45 do Decreto nº 7.845/2012', options: { bold: true } }], { x: 0.5, y: 0.12, w: 12.33, h: 0.3, fontSize: 11, color: 'D32F2F', align: 'center', fontFace: 'Arial' });
      sl.addShape(pptx.ShapeType.line, { x: 0.5, y: 0.47, w: 12.33, h: 0, line: { color: 'D32F2F', width: 1 } });
      var cor = X(COR[st] || COR['sem-dados']);
      sl.addShape(pptx.ShapeType.rect, { x: 0.5, y: 0.65, w: 12.33, h: 1.25, fill: { color: 'F3F6F1' }, line: { color: 'DDE5DD', width: 0.75 } });
      sl.addShape(pptx.ShapeType.rect, { x: 0.5, y: 0.65, w: 0.07, h: 1.25, fill: { color: X(VERDE) }, line: { color: X(VERDE) } });
      sl.addText(nomeInd(ind), { x: 0.75, y: 0.7, w: 11.9, h: 0.45, fontSize: 20, bold: true, color: X(VERDE), fontFace: 'Arial', fit: 'shrink' });
      sl.addText([{ text: 'Situação:  ', options: { color: '6B7280' } }, { text: ' ' + rot(st) + ' ', options: { bold: true, color: cor, highlight: 'E4F1E6' } }, { text: '      Grau de risco:  ', options: { color: '6B7280' } }, { text: ' ' + risco(st) + ' ', options: { bold: true, color: cor, highlight: 'E4F1E6' } }], { x: 0.75, y: 1.15, w: 11.9, h: 0.35, fontSize: 13, fontFace: 'Arial' });
      sl.addText([{ text: 'Macroprocesso:  ', options: { color: '6B7280' } }, { text: macroDe(ind), options: { bold: true, color: '1F2937' } }], { x: 0.75, y: 1.48, w: 11.9, h: 0.35, fontSize: 13, fontFace: 'Arial' });
      var crit = (e.itens || []).filter(function (x) { return x.status === 'critico'; }).map(function (x) { return x.nome; });
      if (!(e.itens || []).length && st === 'critico') crit = [nomeInd(ind)];
      sl.addShape(pptx.ShapeType.rect, { x: 0.5, y: 2.1, w: 12.33, h: 0.6, fill: { color: 'FBE3E4' }, line: { color: 'F2C4C6', width: 0.75 } });
      sl.addShape(pptx.ShapeType.rect, { x: 0.5, y: 2.1, w: 0.07, h: 0.6, fill: { color: 'D32F2F' }, line: { color: 'D32F2F' } });
      sl.addText([{ text: 'Itens em situação crítica e alto risco: ', options: { bold: true, color: '9B1C1C' } }, { text: crit.length ? crit.join('; ') : 'nenhum.', options: { color: '1F2937' } }], { x: 0.75, y: 2.12, w: 11.95, h: 0.56, fontSize: 13, fontFace: 'Arial', valign: 'middle', fit: 'shrink' });
      sl.addShape(pptx.ShapeType.rect, { x: 0.5, y: 2.9, w: 12.33, h: 4.2, fill: { color: 'F3F6F1' }, line: { color: 'DDE5DD', width: 0.75 } });
      sl.addText('Evolução Histórica', { x: 0.7, y: 2.95, w: 6, h: 0.35, fontSize: 14, bold: true, color: X(VERDE), fontFace: 'Arial' });
      if (url) sl.addImage({ data: url, x: 0.65, y: 3.3, w: 12.0, h: 3.75 }); else sl.addText('Sem registros de valores.', { x: 0.7, y: 4.5, w: 11, h: 0.5, fontSize: 16, color: '6B7280', fontFace: 'Arial' });
      return pptx.write({ outputType: 'base64' });
    }).then(function (b64) { var u = (w.RelCfg && RelCfg.get().org) || ''; Mapris.baixarBin('valore-slide-' + String(ind.codigo || ind.id).replace(/[^A-Za-z0-9_-]+/g, '') + '-' + E.hoje() + '.pptx', b64, 'application/vnd.openxmlformats-officedocument.presentationml.presentation'); return true; });
  }

  /* ---- painel por unidade (macroprocesso) ---- */
  function unidades() {
    var m = {}, l = [];
    DB.all('SELECT * FROM indicadores').forEach(function (i) {
      if (i.vinculo === 'projeto' || i.vinculo === 'iniciativa' || i.iniciativa_id || i.projeto_id || i.plano_acao_id || /^(PRJ|PA)-PROG-/.test(String(i.codigo || ''))) return; /* cards: indicadores de processos */
      var e = aval(i); if (!e || e.ativo === false) return; var om = macroDe(i);
      var u = m[om] || (m[om] = { nome: om, sts: [], n: { ok: 0, atencao: 0, critico: 0 }, nInd: 0, reg: 0 }); u.nInd++; u.sts.push(e.status); if (u.n[e.status] != null) u.n[e.status]++;
      try { u.reg += DB.one('SELECT COUNT(*) AS n FROM lanc_ind WHERE indicador_id=?', [i.id]).n + DB.one('SELECT COUNT(*) AS n FROM lanc_itm WHERE item_id IN (SELECT id FROM indicador_itens WHERE indicador_id=?)', [i.id]).n; } catch (er) { /* sem registros */ }
    });
    Object.keys(m).sort(function (a, b) { if (a === SEM_MACRO) return 1; if (b === SEM_MACRO) return -1; return a.localeCompare(b, 'pt', { numeric: true }); }).forEach(function (k) { m[k].st = pior(m[k].sts); l.push(m[k]); });
    return l;
  }
  function cartoes() {
    var us = unidades(), o = '<div class="eb-unid">' + us.map(function (u) {
      var c = { ok: '#2e9e4f', atencao: '#d98e04', critico: '#c62828', 'sem-dados': '#9aa3ad' }[u.st];
      function chip(k, t, cl) { return u.n[k] ? '<span class="eb-chip eb-' + cl + '"><i></i>' + u.n[k] + ' ' + t + '</span>' : ''; }
      return '<div class="eb-card" style="border-top:4px solid ' + c + ';cursor:pointer" data-on-click="EB.abrirUnidade(event, ' + h(JSON.stringify(u.nome)).replace(/"/g, '&quot;') + ')"><a class="eb-cab" href="#/indicadores?macro=' + encodeURIComponent(u.nome) + '"><div class="eb-tit"><i class="bi bi-bank"></i> ' + h(u.nome) + '</div><span class="eb-sit eb-' + u.st + '">' + h(rot(u.st)) + ' · Risco ' + h(risco(u.st)) + '</span></a>' +
        '<div class="eb-sub">Todos os indicadores deste macroprocesso</div><div class="eb-chips">' + chip('ok', 'Adequado', 'ok') + chip('atencao', 'Atenção', 'atencao') + chip('critico', 'Crítico', 'critico') + '</div>' +
        '<div class="eb-rod"><span><i class="bi bi-card-checklist"></i> <b>' + u.nInd + '</b> indicadores</span><span><i class="bi bi-bar-chart-fill"></i> <b>' + u.reg + '</b> registros</span></div>' +
        '<div class="eb-acoes"><a class="btn btn-sm btn-outline-success" href="#/indicadores?macro=' + encodeURIComponent(u.nome) + '" title="Abrir os indicadores do macroprocesso"><i class="bi bi-box-arrow-up-right"></i></a>' +
        '</div></div>';
    }).join('') + '</div>';
    return us.length ? o : '';
  }
  w.EB = {
    ativo: eb, unidades: unidades, cartoes: cartoes, slide: slide,
    situacao: pdfSituacao, plano: pdfPlano,
    abrirUnidade: function (ev, nome) { var el = ev && ev.target; if (el && el.closest && el.closest('button, a')) return; location.hash = '#/indicadores?macro=' + encodeURIComponent(nome); },
    macroDe: macroDe
  };
  if (eb() && w.Exportar) w.Exportar.slideIndicador = slide;
})(window);
