/* exec_painel.js — visão executiva dos relatórios: cartões, gráficos (SVG/HTML, imprimem bem), análise e recomendações geradas por regras a partir dos dados.
 * Não grava dados. Devolve também o texto da análise (ExecPainel.analiseRiscos) para reaproveitar no PDF. */
(function (w) {
  'use strict';
  var EP = w.ExecPainel = {};
  function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pc(a, b) { return b ? Math.round(a * 100 / b) : 0; }
  var COR = { 'Muito Baixo': '#1b5e8b', Baixo: '#2e7d46', 'Médio': '#e8b800', Alto: '#e07b39', Extremo: '#c62828', nd: '#b0b8c0' };
  EP.COR = COR;

  /* ---------- gráficos ---------- */
  EP.donut = function (itens, centro, sub) {
    var tot = itens.reduce(function (a, i) { return a + i.v; }, 0), off = 25, o = '<svg viewBox="0 0 42 42" class="xp-donut" role="img"><circle cx="21" cy="21" r="15.9155" fill="none" stroke="#eef2f6" stroke-width="6"/>';
    if (tot) itens.forEach(function (i) { if (!i.v) return; var l = i.v * 100 / tot; o += '<circle cx="21" cy="21" r="15.9155" fill="none" stroke="' + i.c + '" stroke-width="6" stroke-dasharray="' + l.toFixed(2) + ' ' + (100 - l).toFixed(2) + '" stroke-dashoffset="' + off.toFixed(2) + '"><title>' + h(i.t) + ': ' + i.v + '</title></circle>'; off -= l; });
    o += '<text x="21" y="21.5" text-anchor="middle" class="xp-dn">' + h(centro) + '</text><text x="21" y="27" text-anchor="middle" class="xp-ds">' + h(sub || '') + '</text></svg>';
    return '<div class="xp-donutw">' + o + '<ul class="xp-leg">' + itens.map(function (i) { return '<li><i style="background:' + i.c + '"></i>' + h(i.t) + ' <b>' + i.v + '</b></li>'; }).join('') + '</ul></div>';
  };
  EP.hbars = function (itens, un, max) {
    var m = max || Math.max.apply(null, itens.map(function (i) { return i.v; }).concat([1]));
    return '<div class="xp-bars">' + itens.map(function (i) { return '<div class="xp-b"><span class="xp-bl" title="' + h(i.t) + '">' + h(i.t) + '</span><span class="xp-bt"><span class="xp-bf" style="width:' + Math.max(2, Math.round(i.v * 100 / m)) + '%;background:' + (i.c || '#1b5e8b') + '"></span></span><b class="xp-bv">' + i.v + (un || '') + '</b></div>'; }).join('') + '</div>';
  };
  /** Pares de colunas (antes × depois) por categoria. */
  EP.pares = function (cats, A, B, nomeA, nomeB) {
    var m = Math.max.apply(null, A.concat(B).concat([1])), H = 120;
    return '<div class="xp-pares">' + cats.map(function (c, i) { return '<div class="xp-par"><div class="xp-cols"><span class="xp-col a" style="height:' + Math.round(A[i] * H / m) + 'px" title="' + h(nomeA) + ': ' + A[i] + '"><em>' + A[i] + '</em></span><span class="xp-col b" style="height:' + Math.round(B[i] * H / m) + 'px;background:' + (COR[c] || '#0b3c5d') + '" title="' + h(nomeB) + ': ' + B[i] + '"><em>' + B[i] + '</em></span></div><small>' + h(c) + '</small></div>'; }).join('') + '</div><div class="xp-leg2"><span><i style="background:#c9d6e2"></i>' + h(nomeA) + '</span><span><i style="background:#0b3c5d"></i>' + h(nomeB) + ' (cor do nível)</span></div>';
  };
  EP.kpi = function (v, l, cor, s) { return '<div class="xp-kpi" style="--c:' + cor + '"><b>' + h(v) + '</b><span>' + h(l) + '</span>' + (s ? '<small>' + h(s) + '</small>' : '') + '</div>'; };
  EP.medidor = function (frac, cor) { var a = Math.max(0, Math.min(1, frac)) * 180; return '<svg viewBox="0 0 100 58" class="xp-gauge"><path d="M10 50 A40 40 0 0 1 90 50" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="9" stroke-linecap="round"/><path d="M10 50 A40 40 0 0 1 90 50" fill="none" stroke="' + cor + '" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + (a / 180 * 125.66).toFixed(1) + ' 200"/></svg>'; };

  /* ---------- análise de riscos ---------- */
  EP.analiseRiscos = function (riscos, apet) {
    var E = w.Engine || w.E, ord = function (n) { return E.nivelOrdem(n); }, hoje = E.hoje ? E.hoje() : new Date().toISOString().slice(0, 10);
    var N = E.NIVEIS, ref = function (r) { return r.nivel_res || r.nivel_medio || null; }, idx = function (r) { return r.indice_res != null ? r.indice_res : (r.indice_medio != null ? r.indice_medio : null); };
    var A = { n: riscos.length, apet: apet };
    var comNiv = riscos.filter(function (r) { return ref(r); });
    A.exposicao = comNiv.length ? comNiv.reduce(function (a, r) { return a + (idx(r) || 0); }, 0) / comNiv.length : 0;
    A.acima = riscos.filter(function (r) { return ref(r) && ord(ref(r)) > ord(apet); });
    A.altos = riscos.filter(function (r) { return ref(r) === 'Alto' || ref(r) === 'Extremo'; });
    A.altosInh = riscos.filter(function (r) { return r.nivel_medio === 'Alto' || r.nivel_medio === 'Extremo'; });
    A.semAv = riscos.filter(function (r) { return !ref(r); });
    A.semCtl = riscos.filter(function (r) { return !(r.fatores || []).some(function (f) { return (f.controles || []).length; }); });
    var ctl = [], pl = [], mon = 0;
    riscos.forEach(function (r) { (r.fatores || []).forEach(function (f) { (f.controles || []).forEach(function (k) { ctl.push({ k: k, r: r }); (k.planos || []).forEach(function (p) { pl.push({ p: p, k: k, r: r }); }); }); }); });
    A.ctl = ctl; A.nCtl = ctl.length; A.impl = ctl.filter(function (x) { return x.k.status === 'Implementado'; }).length;
    A.efic = ctl.length ? ctl.reduce(function (a, x) { return a + (+x.k.eficacia || 0); }, 0) / ctl.length : 0;
    A.semMon = ctl.filter(function (x) { return x.k.status === 'Implementado' && !(x.k.monitoramentos || []).length; });
    A.naoImpl = ctl.filter(function (x) { return x.k.status === 'Planejado' || x.k.status === 'Em Implementação'; });
    A.planos = pl; A.plAb = pl.filter(function (x) { return !/conclu|cancel/i.test(x.p.status || ''); });
    A.plAtr = A.plAb.filter(function (x) { return x.p.prazo && x.p.prazo < hoje; });
    A.plConc = pl.filter(function (x) { return /conclu/i.test(x.p.status || ''); }).length;
    var resp = {}; A.plAtr.forEach(function (x) { var q = x.p.responsavel || 'Sem responsável'; resp[q] = (resp[q] || 0) + 1; });
    A.atrResp = Object.keys(resp).sort(function (a, b) { return resp[b] - resp[a]; }).map(function (k) { return { t: k, v: resp[k] }; });
    A.revVenc = riscos.filter(function (r) { return r.proxima_revisao && r.proxima_revisao < hoje; });
    var sumI = 0, sumR = 0, red = 0, semRed = [];
    riscos.forEach(function (r) { if (r.indice_medio != null && r.indice_res != null) { sumI += r.indice_medio; sumR += r.indice_res; if (r.indice_res < r.indice_medio) red++; else if ((r.fatores || []).some(function (f) { return (f.controles || []).length; })) semRed.push(r); } });
    A.reducao = sumI ? Math.round((sumI - sumR) * 100 / sumI) : 0; A.nRed = red; A.semRed = semRed;
    function grupo(campo) { var g = {}; riscos.forEach(function (r) { var k = r[campo] || 'Sem ' + (campo === 'ambiente' ? 'ambiente' : 'categoria'); g[k] = g[k] || { t: k, v: 0, alto: 0 }; g[k].v++; if (A.altos.indexOf(r) >= 0) g[k].alto++; }); return Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b) { return b.alto - a.alto || b.v - a.v; }); }
    A.porAmb = grupo('ambiente'); A.porCat = grupo('categoria');
    var rs = {}; riscos.forEach(function (r) { var k = r.resposta || 'Sem resposta definida'; rs[k] = (rs[k] || 0) + 1; }); A.resp = Object.keys(rs).map(function (k) { return { t: k, v: rs[k] }; }).sort(function (a, b) { return b.v - a.v; });
    A.aceitosAcima = A.acima.filter(function (r) { return r.resposta === 'Aceitar'; });
    A.prior = riscos.slice().sort(function (a, b) { return (idx(b) || 0) - (idx(a) || 0) || (b.indice_medio || 0) - (a.indice_medio || 0); }).slice(0, 6);
    A.prior.forEach(function (r) {
      var temC = (r.fatores || []).some(function (f) { return (f.controles || []).length; }), atr = A.plAtr.filter(function (x) { return x.r === r; }).length, acao;
      if (!temC) acao = 'Cadastrar controles preventivos e corretivos: o risco está sem tratamento.';
      else if (atr) acao = 'Cobrar a conclusão de ' + atr + ' plano(s) de ação em atraso.';
      else if (A.acima.indexOf(r) >= 0 && r.resposta === 'Aceitar') acao = 'Rever a aceitação: o nível está acima do apetite (' + apet + ').';
      else if (A.acima.indexOf(r) >= 0) acao = 'Reforçar controles ou ampliar planos para levar o risco ao apetite (' + apet + ').';
      else if (A.semRed.indexOf(r) >= 0) acao = 'Os controles não reduziram o nível: reavaliar a eficácia e a probabilidade/impacto residuais.';
      else acao = 'Manter o monitoramento e as revisões em dia.';
      r._acao = acao;
    });
    /* leitura (texto corrido) e recomendações priorizadas */
    var L = [], R = [];
    var exp = A.exposicao, expN = exp >= 20 ? 'Extremo' : exp >= 12 ? 'Alto' : exp >= 6 ? 'Médio' : exp >= 3 ? 'Baixo' : 'Muito Baixo'; A.expNivel = expN;
    L.push('A exposição residual média da carteira é de ' + exp.toFixed(1).replace('.', ',') + ' pontos (de 25), nível ' + expN + ', frente a um apetite ' + apet + '. ' + A.acima.length + ' de ' + A.n + ' risco(s) (' + pc(A.acima.length, A.n) + '%) estão acima do apetite' + (A.acima.length ? '.' : ': a carteira está dentro do limite aceito.'));
    L.push('Antes dos controles havia ' + A.altosInh.length + ' risco(s) alto(s) ou extremo(s); depois deles restam ' + A.altos.length + '. Os controles reduziram a exposição total em ' + A.reducao + '% (índice somado) e melhoraram o nível de ' + A.nRed + ' risco(s).');
    if (A.porAmb.length && A.porAmb[0].alto) L.push('A criticidade se concentra em "' + A.porAmb[0].t + '" (' + A.porAmb[0].alto + ' alto/extremo) e, por categoria, em "' + A.porCat[0].t + '" (' + A.porCat[0].alto + ').');
    L.push('Dos ' + A.nCtl + ' controle(s) cadastrados, ' + A.impl + ' (' + pc(A.impl, A.nCtl) + '%) estão implementados, com eficácia média de ' + Math.round(A.efic) + '%; ' + A.semMon.length + ' implementado(s) ainda sem registro de monitoramento.');
    L.push('Há ' + A.plAb.length + ' plano(s) de ação em aberto, ' + A.plAtr.length + ' com prazo vencido' + (A.atrResp.length ? ' (mais atrasos com ' + A.atrResp[0].t + ': ' + A.atrResp[0].v + ')' : '') + ', e ' + A.revVenc.length + ' risco(s) com revisão vencida.');
    function rec(p, t) { R.push({ p: p, t: t }); }
    if (A.semCtl.length) rec(A.acima.some(function (r) { return A.semCtl.indexOf(r) >= 0; }) ? 'Alta' : 'Média', 'Implantar controles nos ' + A.semCtl.length + ' risco(s) sem tratamento, começando pelos acima do apetite: ' + A.semCtl.filter(function (r) { return A.acima.indexOf(r) >= 0; }).slice(0, 3).map(function (r) { return r.nome; }).join('; ') + '.');
    if (A.plAtr.length) rec('Alta', 'Cobrar os ' + A.plAtr.length + ' plano(s) de ação atrasados' + (A.atrResp.length ? ', priorizando ' + A.atrResp.slice(0, 2).map(function (x) { return x.t; }).join(' e ') : '') + ', ou reprogramar prazos com justificativa.');
    if (A.aceitosAcima.length) rec('Alta', 'Reavaliar a aceitação de ' + A.aceitosAcima.length + ' risco(s) acima do apetite: a decisão exige justificativa e aprovação formal da autoridade.');
    if (A.semRed.length) rec('Média', 'Rever a eficácia dos controles em ' + A.semRed.length + ' risco(s) em que o nível residual não caiu (' + A.semRed.slice(0, 3).map(function (r) { return r.nome; }).join('; ') + ').');
    if (A.semMon.length) rec('Média', 'Registrar o monitoramento dos ' + A.semMon.length + ' controle(s) implementado(s) que ainda não têm acompanhamento.');
    if (A.naoImpl.length) rec('Média', 'Acelerar a implantação de ' + A.naoImpl.length + ' controle(s) planejados ou em implementação.');
    if (A.revVenc.length) rec('Média', 'Realizar a análise crítica dos ' + A.revVenc.length + ' risco(s) com revisão vencida.');
    if (A.semAv.length) rec('Baixa', 'Avaliar probabilidade e impacto de ' + A.semAv.length + ' risco(s) ainda sem avaliação.');
    if (!R.length) rec('Baixa', 'Manter o ciclo de monitoramento e de revisões; a carteira não apresenta pendências relevantes.');
    A.leitura = L; A.recs = R; return A;
  };


  /** Visão executiva do valor estratégico (ICV por objetivo, IHC por capacidade, indicadores) a partir do modelo M de RPT.montar. */
  EP.valor = function (M, MET, labelObj) {
    if (!M || !M.objetivos || !M.objetivos.length) return '';
    var CS = { ok: '#2e7d46', atencao: '#e8b800', critico: '#c62828', 'sem-dados': '#9e9e9e' }, KS = ['ok', 'atencao', 'critico', 'sem-dados'], ROT = function (k) { return MET.ROTULO[k] || k; };
    var P1 = function (v) { return v == null ? '—' : (Math.round(v * 1000) / 10).toString().replace('.', ',') + '%'; };
    var cnt = function (arr, f) { var c = { ok: 0, atencao: 0, critico: 0, 'sem-dados': 0 }; arr.forEach(function (x) { var k = f(x); c[k] = (c[k] || 0) + 1; }); return c; };
    var inds = [], caps = [];
    M.objetivos.forEach(function (O) { O.caps.forEach(function (C) { caps.push({ C: C, O: O }); C.fatores.forEach(function (f) { f.inds.forEach(function (I) { inds.push({ I: I, O: O }); }); }); }); });
    var cI = cnt(inds, function (x) { return x.I.status || 'sem-dados'; }), cO = cnt(M.objetivos, function (O) { return O.status || 'sem-dados'; });
    var av = M.objetivos.filter(function (O) { return O.icv != null; }), med = av.length ? av.reduce(function (a, O) { return a + O.icv; }, 0) / av.length : null;
    var medSt = med == null ? 'sem-dados' : (med >= MET.LIM.conf ? 'ok' : (med >= MET.LIM.aten ? 'atencao' : 'critico'));
    var medRessalva = false;
    if (medSt === 'ok' && M.objetivos.some(function (O) { return O.status && O.status !== 'ok' && O.status !== 'sem-dados'; })) { medSt = 'atencao'; medRessalva = true; }
    var vistos0 = 0, capsAv = caps.filter(function (x) { return x.C.ihc != null; }), vistos = {}, pior = capsAv.slice().sort(function (a, b) { return a.C.ihc - b.C.ihc; }).filter(function (x) { var k = x.C.cap.codigo; if (vistos[k]) return false; vistos[k] = 1; return true; }).slice(0, 7);
    var ord = av.slice().sort(function (a, b) { return a.icv - b.icv; });
    var L = [], R = [];
    L.push('O ICV médio dos ' + M.objetivos.length + ' objetivo(s) é ' + P1(med) + ' (' + ROT(medSt).toLowerCase() + '): ' + (cO.ok || 0) + ' em conformidade, ' + (cO.atencao || 0) + ' em atenção e ' + (cO.critico || 0) + ' crítico(s).');
    if (medRessalva) L.push('Atenção: a média atinge a meta, mas há objetivos com itens ou indicadores em atenção ou críticos; a média, sozinha, não indica conformidade.');
    if (ord.length > 1) L.push('O menor desempenho é de ' + labelObj(ord[0].oe) + ' (' + P1(ord[0].icv) + ') e o melhor, de ' + labelObj(ord[ord.length - 1].oe) + ' (' + P1(ord[ord.length - 1].icv) + '): diferença de ' + Math.round((ord[ord.length - 1].icv - ord[0].icv) * 100) + ' pontos percentuais.');
    var defA = []; M.objetivos.forEach(function (O) { ((O.defEstr && O.defEstr.itens) || []).forEach(function (i) { if (i.classe_abc === 'A') defA.push(i.codigo + ' – ' + i.nome); }); });
    if (defA.length) L.push('Pela curva ABC, ' + defA.length + ' capacidade(s) concentram o maior déficit e devem receber esforço primeiro: ' + defA.slice(0, 4).join('; ') + '.');
    L.push(inds.length + ' indicador(es) avaliados: ' + cI.ok + ' em conformidade (' + (inds.length ? Math.round(cI.ok * 100 / inds.length) : 0) + '%), ' + cI.atencao + ' em atenção, ' + cI.critico + ' críticos e ' + cI['sem-dados'] + ' sem dados.');
    var crit = inds.filter(function (x) { return x.I.status === 'critico'; });
    if (crit.length) R.push({ p: 'Alta', t: 'Tratar os ' + crit.length + ' indicador(es) críticos: ' + crit.slice(0, 3).map(function (x) { return x.I.nome; }).join('; ') + (crit.length > 3 ? ' e outros.' : '.') });
    if (defA.length) R.push({ p: 'Alta', t: 'Direcionar recursos às capacidades de classe A da curva ABC (' + defA.slice(0, 3).map(function (d) { return d.split(' – ')[0]; }).join(', ') + '), onde o ganho em valor estratégico é maior.' });
    var atn = M.objetivos.filter(function (O) { return O.status === 'atencao' || O.status === 'critico'; });
    if (atn.length) R.push({ p: 'Média', t: 'Acompanhar de perto os objetivos fora da conformidade: ' + atn.map(function (O) { return O.oe.codigo; }).join(', ') + '.' });
    if (M.lim.semMeta) R.push({ p: 'Média', t: 'Definir meta para ' + M.lim.semMeta + ' indicador(es) que ainda não a possuem: sem meta não há apuração de conformidade.' });
    if (M.lim.semDados) R.push({ p: 'Média', t: 'Registrar valores para ' + M.lim.semDados + ' indicador(es) sem apuração válida.' });
    if (M.lim.capsNaoAval) R.push({ p: 'Baixa', t: 'Avaliar as ' + M.lim.capsNaoAval + ' capacidade(s) ainda não avaliadas, para completar o ICV.' });
    if (!R.length) R.push({ p: 'Baixa', t: 'Manter o ciclo de apuração; não há pendências relevantes no momento.' });
    var o = '<section class="xp"><div class="xp-hero"><div><h1>Relatório de valor estratégico</h1><p>Apuração em ' + h(M.gerado.toLocaleDateString('pt-BR')) + ' · conformidade ≥ ' + Math.round(MET.LIM.conf * 100) + '% da meta; atenção ≥ ' + Math.round(MET.LIM.aten * 100) + '%</p><div class="xp-chips"><span>' + M.objetivos.length + ' objetivo(s)</span><span>' + caps.length + ' capacidade(s)</span><span>' + inds.length + ' indicador(es)</span></div></div>' +
      '<div class="xp-exp">' + EP.medidor(med || 0, '#ffd166') + '<b>' + P1(med) + '</b><small>ICV médio · ' + h(ROT(medSt)) + '</small></div></div>';
    o += '<div class="xp-kpis">' + EP.kpi(M.objetivos.length, 'Objetivos estratégicos', '#1b5e8b') + EP.kpi(cO.ok || 0, 'Objetivos em conformidade', '#2e7d46') + EP.kpi((cO.atencao || 0) + (cO.critico || 0), 'Objetivos em atenção/críticos', (cO.atencao || cO.critico) ? '#c62828' : '#2e7d46') + EP.kpi(capsAv.length + '/' + caps.length, 'Capacidades avaliadas', '#7b4fa0') +
      EP.kpi(cI.ok, 'Indicadores conformes', '#2e7d46', inds.length ? Math.round(cI.ok * 100 / inds.length) + '% do total' : '') + EP.kpi(cI.atencao, 'Indicadores em atenção', '#e8b800') + EP.kpi(cI.critico, 'Indicadores críticos', cI.critico ? '#c62828' : '#2e7d46') + EP.kpi(cI['sem-dados'], 'Sem dados / sem meta', '#9e9e9e') + '</div>';
    o += '<div class="xp-leitura"><h3><i class="bi bi-binoculars"></i> Leitura executiva</h3>' + L.map(function (t) { return '<p>' + h(t) + '</p>'; }).join('') + '</div>';
    o += '<div class="xp-row"><div class="xp-card"><h3>ICV por objetivo</h3>' + EP.hbars(av.map(function (O) { return { t: O.oe.codigo + ' ' + (O.oe.nome || ''), v: Math.round(O.icv * 1000) / 10, c: CS[O.status] || '#9e9e9e' }; }), '%', 100) + '</div><div class="xp-card"><h3>Capacidades com menor IHC</h3>' + EP.hbars(pior.map(function (x) { return { t: x.C.cap.codigo + ' ' + (x.C.cap.nome || ''), v: Math.round(x.C.ihc * 1000) / 10, c: CS[x.C.status] || '#9e9e9e' }; }), '%', 100) + '</div></div>';
    o += '<div class="xp-row"><div class="xp-card"><h3>Situação dos indicadores</h3>' + EP.donut(KS.map(function (k) { return { t: ROT(k), v: cI[k] || 0, c: CS[k] }; }), inds.length, 'indicadores') + '</div><div class="xp-card"><h3>Situação dos objetivos</h3>' + EP.donut(KS.map(function (k) { return { t: ROT(k), v: cO[k] || 0, c: CS[k] }; }), M.objetivos.length, 'objetivos') + '</div></div>';
    o += '<div class="xp-card"><h3><i class="bi bi-bullseye"></i> Objetivos: desempenho e ponto de atenção</h3><table class="xp-tab"><thead><tr><th>Objetivo</th><th>ICV</th><th>Situação</th><th>Indicadores críticos</th><th>Ponto de atenção</th></tr></thead><tbody>' + M.objetivos.map(function (O) {
      var ci = 0, pcap = null; O.caps.forEach(function (C) { C.fatores.forEach(function (f) { f.inds.forEach(function (I) { if (I.status === 'critico') ci++; }); }); if (C.ihc != null && (!pcap || C.ihc < pcap.ihc)) pcap = C; });
      return '<tr><td><b>' + h(labelObj(O.oe)) + '</b></td><td>' + P1(O.icv) + '</td><td><span class="xp-st" style="background:' + (CS[O.status] || '#9e9e9e') + '">' + h(ROT(O.status || 'sem-dados')) + '</span></td><td>' + ci + '</td><td>' + (pcap ? 'Menor IHC: ' + h(pcap.cap.codigo + ' ' + (pcap.cap.nome || '')) + ' (' + P1(pcap.ihc) + ')' : 'Sem capacidade avaliada') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    o += '<div class="xp-card xp-recs"><h3><i class="bi bi-flag"></i> Recomendações ao decisor</h3><ol>' + R.map(function (r) { return '<li><span class="xp-p ' + r.p + '">' + r.p + '</span> ' + h(r.t) + '</li>'; }).join('') + '</ol></div></section>';
    EP._ult = { L: L, R: R };
    return o;
  };

  /** Bloco HTML da visão executiva de riscos. heat = função de matriz de calor da tela. */
  EP.riscos = function (riscos, P, apet, heat, titulo, subt) {
    var E = w.Engine || w.E, A = EP.analiseRiscos(riscos, apet), N = E.NIVEIS.slice().reverse(), tot = A.n;
    var cI = N.map(function (n) { return riscos.filter(function (r) { return r.nivel_medio === n; }).length; }), cR = N.map(function (n) { return riscos.filter(function (r) { return (r.nivel_res || r.nivel_medio) === n; }).length; });
    var corExp = COR[A.expNivel] || '#1b5e8b';
    var o = '<section class="xp"><div class="xp-hero"><div><h1>' + h(titulo) + '</h1><p>' + h(subt) + '</p><div class="xp-chips"><span>Apetite a risco: <b>' + h(apet) + '</b></span><span>' + tot + ' risco(s) analisado(s)</span><span>' + A.nCtl + ' controle(s)</span></div></div>' +
      '<div class="xp-exp">' + EP.medidor(A.exposicao / 25, '#ffd166') + '<b>' + h(A.expNivel) + '</b><small>Exposição residual média<br>' + A.exposicao.toFixed(1).replace('.', ',') + ' de 25 pontos</small></div></div>';
    o += '<div class="xp-kpis">' + EP.kpi(tot, 'Riscos analisados', '#1b5e8b') + EP.kpi(A.acima.length, 'Acima do apetite', A.acima.length ? '#c62828' : '#2e7d46', pc(A.acima.length, tot) + '% da carteira') + EP.kpi(A.altos.length, 'Alto ou extremo residual', '#e07b39', 'inerente: ' + A.altosInh.length) + EP.kpi(A.reducao + '%', 'Redução pelos controles', '#2a9d8f', A.nRed + ' risco(s) melhoraram') +
      EP.kpi(A.semCtl.length, 'Sem controle', A.semCtl.length ? '#e07b39' : '#2e7d46') + EP.kpi(pc(A.impl, A.nCtl) + '%', 'Controles implementados', '#7b4fa0', 'eficácia média ' + Math.round(A.efic) + '%') + EP.kpi(A.plAtr.length, 'Planos atrasados', A.plAtr.length ? '#c62828' : '#2e7d46', A.plAb.length + ' em aberto') + EP.kpi(A.revVenc.length, 'Revisões vencidas', A.revVenc.length ? '#e8b800' : '#2e7d46') + '</div>';
    o += '<div class="xp-leitura"><h3><i class="bi bi-binoculars"></i> Leitura executiva</h3>' + A.leitura.map(function (t) { return '<p>' + h(t) + '</p>'; }).join('') + '</div>';
    o += '<div class="xp-row"><div class="xp-card"><h3>Perfil de risco: inerente × residual</h3>' + EP.pares(N, cI, cR, 'Inerente', 'Residual') + '</div><div class="xp-card"><h3>Distribuição residual por nível</h3>' + EP.donut(N.map(function (n, i) { return { t: n, v: cR[i], c: COR[n] }; }), tot, 'riscos') + '</div></div>';
    o += '<div class="xp-row"><div class="xp-card"><h3>Matriz inerente</h3>' + heat(P.matriz_inerente) + '</div><div class="xp-card"><h3>Matriz residual (após controles)</h3>' + heat(P.matriz_residual) + '</div></div>';
    o += '<div class="xp-row"><div class="xp-card"><h3>Onde se concentra o risco (alto/extremo por ambiente)</h3>' + EP.hbars(A.porAmb.slice(0, 7).map(function (g) { return { t: g.t, v: g.alto, c: g.alto ? '#c62828' : '#9fb7cc' }; })) + '<p class="xp-nota">Cada barra mostra os riscos alto/extremo (residual) do ambiente.</p></div><div class="xp-card"><h3>Por categoria (alto/extremo)</h3>' + EP.hbars(A.porCat.slice(0, 7).map(function (g) { return { t: g.t, v: g.alto, c: g.alto ? '#e07b39' : '#9fb7cc' }; })) + '</div></div>';
    o += '<div class="xp-row3"><div class="xp-card"><h3><i class="bi bi-shield-check"></i> Controles</h3>' + EP.donut([{ t: 'Implementados', v: A.impl, c: '#2e7d46' }, { t: 'Em implantação / planejados', v: A.naoImpl.length, c: '#e8b800' }, { t: 'Cancelados', v: A.nCtl - A.impl - A.naoImpl.length, c: '#b0b8c0' }], A.nCtl, 'controles') + '<ul class="xp-ul"><li>Eficácia média: <b>' + Math.round(A.efic) + '%</b></li><li>Implementados sem monitoramento: <b>' + A.semMon.length + '</b></li><li>Riscos sem redução pelos controles: <b>' + A.semRed.length + '</b></li></ul></div>' +
      '<div class="xp-card"><h3><i class="bi bi-signpost-split"></i> Tratamento (resposta ao risco)</h3>' + EP.hbars(A.resp.map(function (x, i) { return { t: x.t, v: x.v, c: ['#1b5e8b', '#2a9d8f', '#7b4fa0', '#e07b39', '#9e9e9e'][i % 5] }; })) + '<ul class="xp-ul"><li>Aceitos acima do apetite: <b>' + A.aceitosAcima.length + '</b></li></ul></div>' +
      '<div class="xp-card"><h3><i class="bi bi-calendar-check"></i> Prazos</h3>' + EP.donut([{ t: 'Concluídos', v: A.plConc, c: '#2e7d46' }, { t: 'Em dia', v: A.plAb.length - A.plAtr.length, c: '#1b5e8b' }, { t: 'Atrasados', v: A.plAtr.length, c: '#c62828' }], A.planos.length, 'planos') + (A.atrResp.length ? '<div class="xp-sub">Atrasos por responsável</div>' + EP.hbars(A.atrResp.slice(0, 4).map(function (x) { return { t: x.t, v: x.v, c: '#c62828' }; })) : '') + '</div></div>';
    o += '<div class="xp-card"><h3><i class="bi bi-fire"></i> Riscos prioritários e ação recomendada</h3><table class="xp-tab"><thead><tr><th>Risco</th><th>Ambiente</th><th>Inerente</th><th>Residual</th><th>Ação recomendada</th></tr></thead><tbody>' +
      A.prior.map(function (r) { var nv = function (n) { return n ? '<span class="nv ' + h(String(n).replace(/ /g, '-')) + '">' + h(n) + '</span>' : '<span class="nv nd">—</span>'; }; return '<tr><td><b>' + h(r.codigo || '') + '</b> ' + h(r.nome) + '</td><td>' + h(r.ambiente) + '</td><td>' + nv(r.nivel_medio) + '</td><td>' + nv(r.nivel_res) + '</td><td>' + h(r._acao) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    o += '<div class="xp-card xp-recs"><h3><i class="bi bi-flag"></i> Recomendações ao decisor</h3><ol>' + A.recs.map(function (r) { return '<li><span class="xp-p ' + r.p + '">' + r.p + '</span> ' + h(r.t) + '</li>'; }).join('') + '</ol></div></section>';
    return o;
  };
})(window);
