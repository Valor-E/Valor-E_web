/* rel_analise.js — gráficos e análises críticas (texto gerado por regras a partir dos dados) para os relatórios em PDF.
 * Não grava dados. Texto simples; os números vêm sempre dos módulos. */
(function (w) {
  'use strict';
  var CORES = { ok: '#2e7d46', atencao: '#e8b800', critico: '#c62828', 'sem-dados': '#9e9e9e', azul: '#1b5e8b', azul2: '#5b9bd5', cinza: '#9e9e9e' };
  var PALETA = ['#1b5e8b', '#2e7d46', '#e8b800', '#c62828', '#7b4fa0', '#e07b39', '#2a9d8f', '#8d6e63', '#5b9bd5', '#9e9e9e'];
  function pct(a, b) { return b ? Math.round(a * 100 / b) : 0; }
  function lista(arr, n, f) { var l = arr.slice(0, n || 5).map(f || String); return l.join('; ') + (arr.length > (n || 5) ? ' e outros ' + (arr.length - (n || 5)) : ''); }
  function rot(ch, un, dec) { var x = ch.ctx; x.save(); x.font = 'bold 11px sans-serif'; x.fillStyle = '#222'; x.textAlign = 'center';
    ch.data.datasets.forEach(function (ds, di) { var m = ch.getDatasetMeta(di); if (m.hidden) return; m.data.forEach(function (b, i) { var v = ds.data[i]; if (v == null || v === 0) return; var t = (dec ? Math.round(v * 10) / 10 : Math.round(v)) + (un || '');
      if (ch.config.options.indexAxis === 'y') { x.textAlign = 'left'; x.fillText(t, b.x + 4, b.y + 4); } else if (ch.config.options.scales && ch.config.options.scales.x && ch.config.options.scales.x.stacked) { x.fillStyle = '#fff'; x.fillText(t, b.x, b.y + b.height / 2 + 4); x.fillStyle = '#222'; } else x.fillText(t, b.x, b.y - 4); }); }); x.restore(); }
  /** Cria a figura: tipo 'bar' | 'hbar' | 'stack' | 'group' | 'donut'. series: [{nome, vals, cor}] ou cores por barra em cor[]. */
  function figura(S, F, titulo, tipo, labels, series, o) {
    o = o || {}; if (!labels.length || !series.some(function (s) { return s.vals.some(function (v) { return v; }); })) return false;
    var hpt = o.hpt || (tipo === 'hbar' ? Math.max(150, 26 * labels.length + 60) : 200), un = o.un || '';
    var url = w.RPT.imgChart(function (id) {
      var cv = document.getElementById(id), C = w.Chart; if (!C || !cv) return null;
      var donut = tipo === 'donut', stack = tipo === 'stack';
      var ds = series.map(function (s, k) {
        var cor = s.cor || PALETA[k % PALETA.length];
        return { label: s.nome || '', data: s.vals, backgroundColor: donut || (s.cores) ? (s.cores || labels.map(function (_, i) { return o.cores ? o.cores[i] : PALETA[i % PALETA.length]; })) : cor, borderRadius: donut ? 0 : 3, maxBarThickness: 60 };
      });
      var ch = new C(cv.getContext('2d'), {
        type: donut ? 'doughnut' : 'bar', data: { labels: labels, datasets: ds },
        options: { responsive: true, maintainAspectRatio: false, indexAxis: tipo === 'hbar' ? 'y' : 'x', layout: { padding: { top: 16, right: tipo === 'hbar' ? 34 : 6 } },
          plugins: { legend: { display: series.length > 1 || donut, position: donut ? 'right' : 'bottom', labels: { boxWidth: 12, font: { size: 11 }, generateLabels: function (c) { if (!donut) return w.Chart.defaults.plugins.legend.labels.generateLabels(c); var tt = ds[0].data.reduce(function (a, b) { return a + (b || 0); }, 0); return labels.map(function (l, i) { var cr = ds[0].backgroundColor[i]; return { text: l + ': ' + ds[0].data[i] + (tt ? ' (' + Math.round(ds[0].data[i] * 100 / tt) + '%)' : ''), fillStyle: cr, strokeStyle: cr, lineWidth: 0, index: i }; }); } } }, title: { display: !!o.tit, text: o.tit, font: { size: 13, weight: '600' } } },
          scales: donut ? {} : (function () { var tv = { display: true, text: o.eixo || (un === '%' ? 'Percentual (%)' : (tipo === 'group' ? 'Índice de risco' : 'Quantidade')), font: { size: 11 } }, tc = o.eixoX ? { display: true, text: o.eixoX, font: { size: 11 } } : { display: false }; var hb = tipo === 'hbar'; return { x: { stacked: stack, grid: { display: hb }, ticks: { font: { size: 10 }, maxRotation: 30 }, title: hb ? tv : tc }, y: { stacked: stack, beginAtZero: true, suggestedMax: o.max, ticks: { precision: 0, callback: function (v) { return hb ? v : v + un; } }, title: hb ? tc : tv } }; })() },
        plugins: [{ id: 'rotulos', afterDatasetsDraw: function (c) { if (donut) { var x = c.ctx; x.save(); x.font = 'bold 11px sans-serif'; x.fillStyle = '#fff'; x.textAlign = 'center'; c.getDatasetMeta(0).data.forEach(function (a, i) { var v = ds[0].data[i]; if (v) { var p = a.tooltipPosition(); x.fillText(String(v), p.x, p.y + 4); } }); x.restore(); } else rot(c, un, o.dec); } }]
      });
      return ch;
    }, 1000, Math.round(hpt * 2.2));
    if (!url) return false;
    var lei = '';
    if (!o.nota && (tipo === 'bar' || tipo === 'hbar' || tipo === 'donut') && series.length === 1) {
      var vv = series[0].vals, tt = vv.reduce(function (a, b) { return a + (b || 0); }, 0), im = 0; vv.forEach(function (v, i) { if ((v || 0) > (vv[im] || 0)) im = i; });
      if (tt && vv[im]) lei = 'Leitura: maior concentração em ' + labels[im] + ' (' + vv[im] + (tt && un !== '%' ? ' de ' + tt + ', ' + Math.round(vv[im] * 100 / tt) + '%' : un) + ').';
    }
    S.figura(titulo, url, hpt, F + (o.nota ? ' ' + o.nota : (lei ? ' ' + lei : ''))); return true;
  }
  /** Parágrafos de análise crítica de um conjunto de indicadores [{nome,status,pct,macro}] */
  function analiseInd(L, escopo) {
    if (!L.length) return ['Não há indicadores cadastrados ' + (escopo || '') + ' para análise.'];
    var c = { ok: [], atencao: [], critico: [], 'sem-dados': [] }; L.forEach(function (x) { (c[x.status] || c['sem-dados']).push(x); });
    var av = L.length - c['sem-dados'].length, o = [];
    o.push('Dos ' + L.length + ' indicador(es) ' + (escopo || '') + ', ' + c.ok.length + ' (' + pct(c.ok.length, L.length) + '%) estão em conformidade, ' + c.atencao.length + ' (' + pct(c.atencao.length, L.length) + '%) em atenção, ' + c.critico.length + ' (' + pct(c.critico.length, L.length) + '%) em situação crítica e ' + c['sem-dados'].length + ' sem dados suficientes para avaliação.');
    if (c.critico.length) { var pior = c.critico.slice().sort(function (a, b) { return (a.pct == null ? 9 : a.pct) - (b.pct == null ? 9 : b.pct); }); o.push('Exigem ação imediata: ' + lista(pior, 5, function (x) { return x.nome + (x.pct != null ? ' (' + Math.round(x.pct * 100) + '% da meta)' : ''); }) + '.'); }
    if (c.atencao.length) o.push('Em atenção (monitorar a tendência para evitar migração à situação crítica): ' + lista(c.atencao, 5, function (x) { return x.nome; }) + '.');
    if (c['sem-dados'].length) o.push(pct(c['sem-dados'].length, L.length) >= 30 ? 'A parcela de indicadores sem dados (' + pct(c['sem-dados'].length, L.length) + '%) compromete a confiabilidade da avaliação.' : 'Há indicadores sem dados suficientes para avaliação.');
    if (!c.critico.length && av) o.push('O conjunto não apresenta indicadores críticos.');
    return o;
  }
  var NV = { Extremo: 5, Alto: 4, 'Médio': 3, Baixo: 2, 'Muito Baixo': 1 };
  function nivelDe(r) { return r.nivel_res || r.nivel_medio || 'Não avaliado'; }
  function analiseRiscos(rs, escopo) {
    if (!rs.length) return ['Não há riscos cadastrados ' + (escopo || '') + '.'];
    var n = {}; rs.forEach(function (r) { var k = nivelDe(r); n[k] = (n[k] || 0) + 1; });
    var ae = (n.Extremo || 0) + (n.Alto || 0), o = [];
    o.push('Foram identificados ' + rs.length + ' risco(s) ' + (escopo || '') + ': ' + ['Extremo', 'Alto', 'Médio', 'Baixo', 'Muito Baixo', 'Não avaliado'].filter(function (k) { return n[k]; }).map(function (k) { return n[k] + ' ' + k.toLowerCase(); }).join(', ') + '. ' + (ae ? 'A exposição relevante (alto e extremo) soma ' + ae + ' risco(s), ou ' + pct(ae, rs.length) + '% do total.' : 'Não há riscos em nível alto ou extremo.'));
    var red = rs.filter(function (r) { return r.indice_medio != null && r.indice_res != null; });
    if (red.length) { var m = red.reduce(function (a, r) { return a + (r.indice_medio - r.indice_res); }, 0) / red.length; o.push('Nos ' + red.length + ' risco(s) com avaliação inerente e residual, os controles reduzem em média ' + (Math.round(m * 10) / 10) + ' ponto(s) do índice de risco' + (m <= 0.5 ? ', o que indica controles pouco efetivos e a necessidade de revisá-los' : '') + '.'); }
    if (n['Não avaliado']) o.push(n['Não avaliado'] + ' risco(s) ainda não foram avaliados (probabilidade e impacto).');
    var venc = rs.filter(function (r) { return r.proxima_revisao && r.proxima_revisao < new Date().toISOString().slice(0, 10); });
    if (venc.length) o.push(venc.length + ' risco(s) estão com a revisão vencida: ' + lista(venc, 4, function (r) { return r.codigo || r.nome; }) + '.');
    if (ae) o.push(ae + ' risco(s) em nível alto ou extremo.');
    return o;
  }
  /** Análise crítica de um risco individual a partir de seus dados. */
  function analiseRisco(r, fs, cs, ps, ms) {
    var hoje = new Date().toISOString().slice(0, 10), o = [], niv = nivelDe(r);
    o.push('O risco está classificado como ' + niv.toLowerCase() + (r.nivel_res && r.nivel_medio && r.nivel_res !== r.nivel_medio ? ' (residual), tendo partido do nível ' + r.nivel_medio.toLowerCase() + ' (inerente)' : '') + ', com ' + fs.length + ' fator(es) de risco e ' + cs.length + ' controle(s) cadastrado(s).');
    var atras = ps.filter(function (p) { return p.prazo && p.prazo < hoje && !/conclu/i.test(p.status || ''); }), conc = ps.filter(function (p) { return /conclu/i.test(p.status || ''); });
    if (ps.length) o.push(ps.length + ' plano(s) de ação: ' + conc.length + ' concluído(s)' + (atras.length ? ', ' + atras.length + ' com prazo vencido' : '') + '.'); else if (NV[niv] >= 4) o.push('Não há plano de ação cadastrado para um risco de nível ' + niv.toLowerCase() + '.');
    if (!cs.length && NV[niv] >= 3) o.push('Não há controles registrados; avalie controles preventivos ou mitigadores.');
    var fracos = cs.filter(function (c) { return c.eficacia != null && c.eficacia < (c.eficacia <= 1 ? 0.5 : 50); });
    if (fracos.length) o.push(fracos.length + ' controle(s) com eficácia inferior a 50%: revise ou substitua.');
    if (!ms.length) o.push('Sem registros de monitoramento.'); else o.push('Último monitoramento em ' + w.MET.fmtData(ms[0].data) + '.');
    return o.join(' ');
  }
  /** Percentual esperado do cronograma (0–100) por datas. */
  function esperado(ini, fim) {
    if (!ini || !fim || fim <= ini) return null; var h = new Date().toISOString().slice(0, 10); if (h <= ini) return 0; if (h >= fim) return 100;
    var a = new Date(ini).getTime(), b = new Date(fim).getTime(); return Math.round((Date.now() - a) * 100 / (b - a));
  }
  function analiseIniciativas(ini) {
    if (!ini.length) return ['Não há projetos nem planos de ação cadastrados.'];
    var o = [], com = ini.filter(function (x) { return x.esp != null; }), at = com.filter(function (x) { return x.prog - x.esp < -20; }), atn = com.filter(function (x) { var d = x.prog - x.esp; return d < -5 && d >= -20; });
    var med = Math.round(ini.reduce(function (a, x) { return a + (x.prog || 0); }, 0) / ini.length);
    o.push('A carteira tem ' + ini.length + ' iniciativa(s), com progresso médio de ' + med + '%.' + (com.length ? ' Comparando o progresso com o cronograma decorrido, ' + (com.length - at.length - atn.length) + ' estão dentro do esperado, ' + atn.length + ' em atenção e ' + at.length + ' com atraso relevante (mais de 20 pontos abaixo do esperado).' : ''));
    if (at.length) o.push('Atraso relevante: ' + lista(at, 5, function (x) { return x.nome + ' (' + x.prog + '% contra ' + x.esp + '% esperado)'; }) + '.');
    var sem = ini.filter(function (x) { return !x.temAnalise; });
    if (sem.length) o.push(sem.length + ' iniciativa(s) sem análise crítica registrada: ' + lista(sem, 4, function (x) { return x.nome; }) + '.');
    return o;
  }
  function paras(S, arr, titulo) { if (titulo) S.titulo(titulo.n || 3, titulo.t, { semToc: true }); arr.forEach(function (t) { S.para(t); }); }
  w.RelAn = { CORES: CORES, PALETA: PALETA, figura: figura, analiseInd: analiseInd, analiseRiscos: analiseRiscos, analiseRisco: analiseRisco, analiseIniciativas: analiseIniciativas, esperado: esperado, paras: paras, pct: pct, nivelDe: nivelDe, lista: lista };
})(window);
