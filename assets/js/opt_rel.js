(function (DB) {
/* relatorio.js — OPTIMUS: relatório único (resultado + painéis + diagnóstico + plano de ação)
   Organização: objetivo estratégico → capacidades → dimensões → indicadores. Tela e PDF (ABNT) usam o mesmo modelo. */
(function (w) {
  'use strict';
  var RPT = w.RPT = {};
  var U = function () { return w.UI._u; };
  function h(s) { return U().h(s); }
  function labelObj(o) {
    if (!o) return '';
    var nome = o.nome || '', cod = o.codigo || '';
    if (!nome || nome.toLowerCase() === cod.toLowerCase()) return cod;
    return cod + ' — ' + nome;
  }
  function nz(v, c) { return v == null || isNaN(v) ? '—' : (+v).toFixed(c == null ? 2 : c).replace('.', ','); }
  function pc(v, c) { return v == null || isNaN(v) ? '—' : (v * 100).toFixed(c == null ? 1 : c).replace('.', ',') + '%'; }
  function fdata(iso) { return w.MET.fmtData(iso); }
  var SITUACOES = ['planejada', 'em execução', 'concluída', 'cancelada'];

  /* ================= MODELO ================= */
  function pior(a) { return a == null ? 'não avaliado' : w.MET.ROTULO[w.MET.classe(a)].toLowerCase(); }
  function textoIndicador(I) {
    var t = [], M = w.MET;
    if (I.pct == null) t.push('O indicador não pôde ser avaliado: ' + (I.meta == null ? 'não há ciclo de meta definido' : 'não há registro de valor válido') + '.');
    else {
      t.push('O último valor apurado é ' + nz(I.valor, 2) + (I.unidade ? ' ' + I.unidade : '') + (I.mes ? ' (' + M.fmtMes(I.mes) + ')' : '') + ', para meta de ' + nz(I.meta, 2) + ', o que corresponde a ' + pc(I.pct, 0) + ' da meta. Situação: ' + M.ROTULO[I.status].toLowerCase() + '; grau de risco: ' + M.RISCO[I.status].toLowerCase() + '.');
      if (I.desvio != null) t.push(I.desvio > 0 ? 'O desvio (distância) da meta é de ' + nz(I.desvio, 2) + '.' : 'A meta foi alcançada ou superada.');
      if (I.d != null) t.push('Déficit ponderado de ' + nz(I.d, 3) + (I.abc ? ' (classe ' + I.abc + ' da curva ABC' + (I.part != null ? ', ' + pc(I.part, 0) + ' do déficit da capacidade' : '') + ')' : '') + '.');
    }
    if (I.essencial && I.status === 'critico') t.push('Atenção: a dimensão é essencial e está comprometida; exige prioridade independentemente da participação no déficit.');
    if (I.disp) t.push('Análise de dispersão (exploratória, ' + I.disp.n + ' registros): média ' + nz(I.disp.media, 2) + ', desvio-padrão ' + nz(I.disp.desvio, 2) + ' e distância desfavorável à meta de ' + nz(I.disp.z, 2) + ' desvios-padrão.');
    if (!I.plano && I.status !== 'ok' && I.status !== 'sem-dados') t.push('Não há plano de ação registrado para este indicador.');
    return t.join(' ');
  }
  /* Análise das curvas do gráfico: tendência linear, média móvel (3 períodos) e projeção (mesmo método do gráfico) */
  function analiseCurva(I) {
    var ser = (I.serie || []).filter(function (x) { return x.valor != null && !isNaN(x.valor); }), n = ser.length, M = w.MET;
    if (n < 3) return { ok: false, texto: n ? 'Há apenas ' + n + ' registro(s); são necessários ao menos 3 para analisar tendência, média móvel e projeção.' : '' };
    var y = ser.map(function (x) { return +x.valor; }), sx = 0, sy = 0, sxy = 0, sx2 = 0, i;
    for (i = 0; i < n; i++) { sx += i; sy += y[i]; sxy += i * y[i]; sx2 += i * i; }
    var den = n * sx2 - sx * sx, b = den ? (n * sxy - sx * sy) / den : 0, a = (sy - b * sx) / n, ym = sy / n, sst = 0, sse = 0;
    for (i = 0; i < n; i++) { sst += Math.pow(y[i] - ym, 2); sse += Math.pow(y[i] - (a + b * i), 2); }
    var r2 = sst > 0 ? 1 - sse / sst : 1, dp = Math.sqrt(sst / (n - 1)), cv = ym ? dp / Math.abs(ym) : null;
    var mm = y.map(function (_, k) { var ini = Math.max(0, k - 2), t = 0; for (var j = ini; j <= k; j++) t += y[j]; return t / (k - ini + 1); });
    var nR = Math.min(3, n - 1), dl = 0; for (i = n - nR; i < n; i++) dl += mm[i] - mm[i - 1]; var ritmo = dl / nR;
    var proj = [1, 2, 3].map(function (k) { var v = mm[n - 1] + ritmo * k; return Math.min.apply(null, y) >= 0 ? Math.max(0, v) : v; });
    var menor = I.polaridade === 'menor_melhor', meta = I.meta, ult = y[n - 1];
    var escala = Math.max(Math.abs(ym), 1e-9), rel = b / escala, estavel = Math.abs(rel) < 0.005;
    var dir = estavel ? 'estável' : (b > 0 ? 'crescente' : 'decrescente'), favoravel = estavel ? null : (menor ? b < 0 : b > 0);
    var forca = r2 >= 0.7 ? 'forte' : r2 >= 0.4 ? 'moderada' : 'fraca';
    var t = [];
    t.push('A linha de tendência (regressão linear sobre ' + n + ' registros) é ' + dir + (estavel ? '' : ', com variação média de ' + nz(b, 2) + (I.unidade ? ' ' + I.unidade : '') + ' por período') + ', com aderência ' + forca + ' (R² = ' + nz(r2, 2) + ')' + (favoravel === null ? '.' : '; o sentido é ' + (favoravel ? 'favorável' : 'desfavorável') + ' para a meta (' + (menor ? 'menor é melhor' : 'maior é melhor') + ').'));
    t.push('A média móvel de 3 períodos está em ' + nz(mm[n - 1], 2) + ' (valor atual ' + nz(ult, 2) + '), ' + (Math.abs(ult - mm[n - 1]) / escala < 0.02 ? 'em linha com o valor atual' : (ult > mm[n - 1] ? 'abaixo do valor atual, indicando aceleração recente' : 'acima do valor atual, indicando desaceleração recente')) + '; o ritmo recente suavizado é de ' + nz(ritmo, 2) + ' por período.');
    t.push('Mantido o ritmo recente, a projeção para os próximos três períodos é ' + proj.map(function (v) { return nz(v, 2); }).join(', ') + (meta != null ? (function () {
      var ok = menor ? proj[2] <= meta : proj[2] >= meta, jaOk = menor ? ult <= meta : ult >= meta;
      if (jaOk) return ', mantendo-se ' + (ok ? 'em' : 'com risco de perder o') + ' patamar da meta (' + nz(meta, 2) + ').';
      if (ok) return ', alcançando a meta (' + nz(meta, 2) + ') dentro do horizonte projetado.';
      var f = ritmo && ((menor ? ritmo < 0 : ritmo > 0)) ? Math.ceil((meta - mm[n - 1]) / ritmo) : null;
      return f && f > 0 && f <= 60 ? ', ainda distante da meta (' + nz(meta, 2) + '); no ritmo atual a meta seria atingida em cerca de ' + f + ' período(s).' : ', sem atingir a meta (' + nz(meta, 2) + ') no ritmo atual' + (favoravel === false || (ritmo && (menor ? ritmo > 0 : ritmo < 0)) ? ', com afastamento progressivo.' : '.');
    })() : '.'));
    if (cv != null) t.push('A dispersão da série é ' + (cv < 0.1 ? 'baixa' : cv < 0.25 ? 'moderada' : 'alta') + ' (coeficiente de variação de ' + pc(cv, 0) + '), o que ' + (cv < 0.25 ? 'sustenta' : 'reduz') + ' a confiança na projeção.');
    return { ok: true, texto: t.join(' '), n: n, b: b, r2: r2, dir: dir, favoravel: favoravel, mm: mm[n - 1], ritmo: ritmo, proj: proj, cv: cv,
      linhas: [['Tendência (inclinação por período)', nz(b, 3)], ['Aderência (R²)', nz(r2, 2) + ' — ' + forca], ['Média móvel (3 períodos)', nz(mm[n - 1], 2)], ['Ritmo recente (média móvel)', nz(ritmo, 3)], ['Projeção +1 / +2 / +3', proj.map(function (v) { return nz(v, 2); }).join(' / ')], ['Coef. de variação', cv == null ? '—' : pc(cv, 0)]] };
  }
  RPT.analiseCurva = analiseCurva;
  function textoCapacidade(C) {
    var t = [], M = w.MET;
    if (C.ihc == null) return 'A capacidade não foi avaliada: não há indicador ativo com registro e meta válidos.';
    t.push('O IHC é de ' + pc(C.ihc) + ' (' + M.ROTULO[C.status].toLowerCase() + '; risco ' + M.RISCO[C.status].toLowerCase() + '), com cobertura de ' + pc(C.cobertura, 0) + (C.parcial ? ' (resultado parcial: dimensões sem dados foram desconsideradas)' : '') + '.');
    var A = C.itensABC.filter(function (i) { return i.classe_abc === 'A' && i.d > 0.0001; });
    t.push(A.length ? 'Indicadores prioritários (classe A da curva ABC): ' + A.map(function (i) { return i.codigo + ' (' + i.nome + ')'; }).join(', ') + '.' : 'Não há déficit relevante entre os indicadores avaliados.');
    if (C.semDados.length) t.push('Sem dados válidos: ' + C.semDados.join(', ') + '.');
    if (C.essenciaisCrit.length) t.push('Alerta: dimensão essencial comprometida — ' + C.essenciaisCrit.join('; ') + '.');
    return t.join(' ');
  }
  function textoObjetivo(O) {
    var M = w.MET;
    if (O.icv == null) return 'Nenhuma capacidade vinculada possui IHC apurado; o objetivo não pôde ser avaliado.';
    var cic = O.ciclo ? ' no ciclo estratégico ' + O.ciclo.nome + ', com meta de ' + pc(O.meta, 0) + (O.metaDefinida ? '' : ' (meta padrão, não definida no ciclo)') : ', com meta de 100% (nenhum ciclo estratégico definido)';
    return 'O ICV é de ' + pc(O.icv) + cic + ', correspondendo a situação \u201c' + M.ROTULO[O.status].toLowerCase() + '\u201d' + (O.limitadoPorDeflatores ? ' (limitada pela existência de ' + O.nDeflatores + ' deflator(es): o ICV atinge a meta, mas há itens ou indicadores em atenção ou críticos, de modo que o objetivo não é considerado em conformidade)' : ' pela Curva ABC') + '. O desvio em relação à meta é de ' + pc(O.desvio) + ' (' + (O.sigma ? M.SIGMA_ROT[O.sigma].toLowerCase() + ': ' + M.SIGMA_TXT[O.sigma].charAt(0).toLowerCase() + M.SIGMA_TXT[O.sigma].slice(1).replace(/\.$/, '') : 'sem classificação') + '), com cobertura de ' + pc(O.cobertura, 0) + (O.parcial ? ' (resultado parcial)' : '') + (O.pesoDefinido ? '' : '; os pesos das capacidades ainda não foram calculados por AHP e foram considerados iguais') + '. O ICV não representa valor financeiro nem relação causal; a efetividade estratégica deve ser verificada por evidências próprias.';
  }

  RPT.montar = function (oeId) {
    var MET = w.MET;
    var org = (w.Org && Org.ativa()) || DB.one('SELECT nome FROM organizacoes ORDER BY id LIMIT 1') || {};
    var objs = DB.rows("SELECT * FROM objetivos_estrategicos WHERE status='ativo' AND id IN (SELECT objetivo_id FROM objetivo_capacidades)" + (oeId ? ' AND id=' + (+oeId) : '') + ' ORDER BY codigo');
    var M = { org: org.nome || '', gerado: new Date(), objetivos: [], lim: { semMeta: 0, semDados: 0, parciais: 0, capsNaoAval: 0, inds: 0 } };
    objs.forEach(function (oe) {
      var res = MET.icvObjetivo(oe.id);
      var O = { oe: oe, icv: res.icv, status: res.status, risco: res.risco, ciclo: res.ciclo, meta: res.meta, metaDefinida: res.metaDefinida, desvio: res.desvio, sigma: res.sigma, sigmaElevado: res.sigmaElevado, limitadoPorDeflatores: res.limitadoPorDeflatores, nDeflatores: (res.deflatores || []).length, metaAtingida: res.metaAtingida, cobertura: res.cobertura, parcial: res.parcial, pesoDefinido: res.pesoDefinido, caps: [], defEstr: { itens: res.caps.filter(function (x) { return x.ihc != null && x.d > 0.0001; }).sort(function (a, b) { return b.d - a.d; }).map(function (x) { return { codigo: x.c.codigo, nome: x.c.nome, d: x.d, classe_abc: x.abc }; }) } };
      res.caps.forEach(function (x) {
        var r = x.res, mapa = {}; r.itens.forEach(function (it) { mapa[it.id] = it; });
        var C = { cap: x.c, wc: x.wc, wcEf: x.wcN != null ? x.wcN : null, ihc: r.ihc, status: r.status, cobertura: r.cobertura, parcial: r.parcial, itensABC: r.itens, fatores: [], semDados: [], essenciaisCrit: r.essenciaisCrit.slice() };
        r.dims.forEach(function (d) {
          var F = { id: d.f.id, codigo: d.f.codigo, nome: d.f.nome, essencial: !!d.f.essencial, status: d.status, inds: [] };
          d.ativos.forEach(function (e) {
            var it = mapa[e.id], ind = e.ind;
            var I = { row: ind, id: e.id, codigo: ind.codigo, nome: ind.nome, tipo: e.tipo, unidade: ind.unidade, polaridade: e.polaridade, a: e.a, pct: e.pct, valor: e.valor, meta: e.meta, mes: e.mes, status: e.status, risco: e.risco, desvio: e.desvio, serie: e.serie, itens: (e.tipo === 'multiplo' || e.tipo === 'composto') ? e.itens : [], ciclos: e.ciclos,
              grh: it ? it.grh : null, d: it ? it.d : null, abc: it ? it.classe_abc : null, part: it ? it.participacao : null, essencial: !!d.f.essencial, plano: ((w.Ind_acoes ? w.Ind_acoes(ind) : []).length ? 'sim' : ''), analise: w.SisrelHtml.texto(ind.analise_html), acoes: (w.Ind_acoes ? w.Ind_acoes(ind) : []), analiseHtml: ind.analise_html };
            I.disp = (e.tipo === 'multiplo' || e.tipo === 'composto') ? null : MET.dispersao(e);
            I.texto = textoIndicador(I); I.curva = analiseCurva(I);
            M.lim.inds++; if (e.meta == null) M.lim.semMeta++; if (e.pct == null) { M.lim.semDados++; C.semDados.push(ind.codigo); }
            F.inds.push(I);
          });
          if (F.inds.length) C.fatores.push(F);
        });
        if (C.ihc == null) M.lim.capsNaoAval++;
        C.texto = textoCapacidade(C);
        O.caps.push(C);
      });
      O.texto = textoObjetivo(O);
      M.objetivos.push(O);
    });
    M.validacao = MET.validar();
    M.ahp = DB.rows('SELECT * FROM ahp_registros ORDER BY id DESC LIMIT 40');
    M.historico = DB.rows('SELECT * FROM historico ORDER BY id DESC LIMIT 40');
    return M;
  };

  /* ================= GRÁFICOS ================= */
  RPT.dadosInd = function (I) {
    var ser = I.serie || [];
    return {
      labels: ser.map(function (s) { return w.MET.fmtMes(s.mes); }),
      valores: ser.map(function (s) { return s.valor; }),
      metas: ser.map(function (s) { return s.meta; }),
      iniciativa: w.OPTCharts.ehIniciativa(I.row || I), meta: I.meta, progresso: I.valor, un: I.unidade === '%' ? '%' : '',
      titulo: I.nome + (I.unidade ? ' (' + I.unidade + ')' : ''),
      labelValor: (I.tipo === 'multiplo' || I.tipo === 'composto') ? 'Valor composto' : 'Valor apurado'
    };
  };
  RPT._pend = [];
  function desenharTela() {
    var P = RPT._pend; RPT._pend = [];
    try { if (w.OPTCharts && w.OPTCharts.destroyAll) w.OPTCharts.destroyAll(); } catch (e) {}
    function um(p) {
      try {
        var cv = document.getElementById(p.id); if (!cv) return;
        var box = cv.parentNode;
        if (box && (!box.style.height || box.clientHeight < 40)) {
          box.style.minHeight = (p.tipo === 'ind' ? '240px' : '200px');
          box.style.position = box.style.position || 'relative';
        }
        if (p.tipo === 'ind') {
          var d = p.dados || {};
          if (d.iniciativa) { w.OPTCharts.duasBarras(p.id, d.meta, d.progresso, { titulo: d.titulo, unidade: d.un }); return; }
          if (!d.valores || !d.valores.length) { box.innerHTML = '<p class="vazio" style="padding:40px 0">Sem registros de valor.</p>'; return; }
          w.OPTCharts.evolucao(p.id, d.labels || [], d.valores, d.metas || [], { titulo: d.titulo, labelValor: d.labelValor, labelMeta: 'Meta' });
        } else {
          w.OPTCharts.barras(p.id, p.labels || [], p.valores || [], { titulo: p.titulo, label: p.label });
        }
      } catch (err) {
        try { var el = document.getElementById(p.id); if (el && el.parentNode) el.parentNode.innerHTML = '<p class="muted" style="padding:20px 0">Não foi possível desenhar este gráfico.</p>'; } catch (e2) {}
      }
    }
    var i = 0;
    function lote() {
      var fim = Math.min(i + 8, P.length);
      for (; i < fim; i++) um(P[i]);
      if (i < P.length) setTimeout(lote, 0);
    }
    lote();
  }
  function stTxt(I) { return w.MET.ROTULO[I.status]; }

  /* ================= TELA ================= */
  RPT.tela = function (q) {
    var u = U(), MET = w.MET;
    var objs = DB.rows("SELECT * FROM objetivos_estrategicos WHERE status='ativo' AND id IN (SELECT objetivo_id FROM objetivo_capacidades) ORDER BY codigo");
    var oeId = q && q.oe ? parseInt(q.oe, 10) : 0;
    var sel = '<option value="0">Todos os objetivos</option>' + objs.map(function (o) { return '<option value="' + o.id + '"' + (o.id === oeId ? ' selected' : '') + '>' + h(labelObj(o)) + '</option>'; }).join('');
    var html = '<div class="card"><div class="toolbar"><a class="btn btn-outline btn-sm" href="#/valor">← Dashboard</a><h2 style="margin:0 0 0 6px">Relatório de desempenho</h2><div class="sp"></div><button class="btn" data-on-click="RPT.exportarPdf()">Exportar PDF</button></div>' +
      RelCfg.tarjaHtml() + RelCfg.campos() + (u.cadeiaValor ? u.cadeiaValor() : '') + u.ajuda('Relatório único, organizado por <b>objetivo estratégico → capacidades → dimensões → indicadores</b>, com situação, grau de risco, análise crítica e plano de ação de cada indicador. O PDF segue as normas ABNT.') +
      '<div class="campo" style="max-width:520px"><label>Objetivo estratégico</label><select id="rel_oe" data-on-change="Delegado.irCom(\'#/valor/relatorio?oe=\', this.value)">' + sel + '</select></div></div>';
    if (!objs.length) return html + '<div class="card"><p class="vazio">Nenhum objetivo estratégico possui capacidades vinculadas. Cadastre capacidades em Valor Estratégico; só objetivos com capacidades entram no relatório.</p></div>';
    var M = RPT.montar(oeId);
    RPT._pend = [];
    try { html += w.ExecPainel ? ExecPainel.valor(M, MET, labelObj) : ''; } catch (eEx) { /* painel é complemento */ }
    html += '<div class="card"><p class="muted" style="margin:0">Apuração em ' + M.gerado.toLocaleDateString('pt-BR') + ' · critérios de cálculo da metodologia (conformidade ≥ ' + Math.round(MET.LIM.conf * 100) + '% da meta; atenção ≥ ' + Math.round(MET.LIM.aten * 100) + '%)</p>' +
      (M.lim.semMeta || M.lim.semDados || M.lim.capsNaoAval ? '<p class="muted" style="margin:6px 0 0"><b>Limitações dos dados:</b> ' + M.lim.semMeta + ' indicador(es) sem meta; ' + M.lim.semDados + ' sem registro válido; ' + M.lim.capsNaoAval + ' capacidade(s) não avaliada(s).</p>' : '') + '</div>';
    var n = 0, chartSeq = 0;
    function nextCid(p) { return p + (chartSeq++); }
    M.objetivos.forEach(function (O) {
      var k = n++, oid = nextCid('g_oe');
      html += '<div class="rel-oe"><h2>' + h(labelObj(O.oe)) + '</h2>' + (O.oe.descricao ? '<p class="muted">' + h(O.oe.descricao) + '</p>' : '') +
        '<div class="kpi-grid">' + u.kpi('ICV', pc(O.icv), 'Σ Wc × IHC' + (O.parcial ? ' · parcial' : ''), O.icv == null ? '' : ({ ok: 'ok', atencao: 'warn', critico: 'err' }[O.status])) +
        u.kpi('Situação', u.chip(O.status), '') + u.kpi('Desvio Six Sigma', h(O.sigma ? MET.SIGMA_ROT[O.sigma] : '—'), (O.desvio == null ? '' : pc(O.desvio) + ' da meta') + (O.sigmaElevado ? ' · elevado pela situação' : '')) + u.kpi('Capacidades', String(O.caps.length), '') + '</div><div class="rel-diag">' + h(O.texto) + '</div>';
      if (O.caps.length) {
        html += '<div class="chart-box" style="height:220px"><canvas id="' + oid + '"></canvas></div>';
        RPT._pend.push({ tipo: 'bar', id: oid, labels: O.caps.map(function (c) { return c.cap.codigo; }), valores: O.caps.map(function (c) { return c.ihc; }), titulo: 'IHC (%) por capacidade', label: 'IHC' });
        html += '<table class="tabela-compacta rel-tab"><thead><tr><th class="col-item">Capacidade</th><th class="num">Peso</th><th class="num">Peso efetivo</th><th class="num">IHC</th><th class="col-st">Situação</th><th class="col-st">Risco</th></tr></thead><tbody>' +
          O.caps.map(function (c) { var s = c.status; return '<tr><td>' + h(c.cap.codigo + ' — ' + c.cap.nome) + '</td><td class="num">' + pc(c.wc, 0) + '</td><td class="num">' + (c.wcEf == null ? '—' : pc(c.wcEf, 0)) + '</td><td class="num">' + pc(c.ihc) + '</td><td class="txt-' + s + '">' + (c.ihc == null ? 'não avaliada' : h(MET.ROTULO_F[s])) + '</td><td class="txt-' + s + '">' + h(MET.RISCO[s]) + '</td></tr>'; }).join('') + '</tbody></table>';
        if (O.defEstr.itens.length) html += '<h4 style="margin:12px 0 4px">Curva ABC das capacidades (déficit Wc × (1 − IHC))</h4><table class="tabela-compacta rel-tab"><thead><tr><th class="col-item">Capacidade</th><th class="num">Déficit</th><th>ABC</th></tr></thead><tbody>' +
          O.defEstr.itens.map(function (i) { return '<tr><td>' + h(i.codigo + ' — ' + i.nome) + '</td><td class="num">' + nz(i.d, 3) + '</td><td>' + u.badgeAbc(i.classe_abc) + '</td></tr>'; }).join('') + '</tbody></table>';
      }
      O.caps.forEach(function (C, ci) {
        var cid = nextCid('g_cap');
        html += '<div class="rel-cap"><h3 style="margin:0 0 4px"><a href="#/valor/capacidade?id=' + C.cap.id + '">' + h(C.cap.codigo + ' — ' + C.cap.nome) + '</a> <span class="muted" style="font-weight:400">· IHC ' + pc(C.ihc) + ' · ' + h(MET.ROTULO_F[C.status]) + ' · risco ' + h(MET.RISCO[C.status].toLowerCase()) + '</span></h3><div class="rel-diag">' + h(C.texto) + '</div>';
        var inds = []; C.fatores.forEach(function (f) { f.inds.forEach(function (i) { inds.push(i); }); });
        if (inds.length) { html += '<div class="chart-box" style="height:200px"><canvas id="' + cid + '"></canvas></div>'; RPT._pend.push({ tipo: 'bar', id: cid, labels: inds.map(function (i) { return i.codigo; }), valores: inds.map(function (i) { return i.a; }), titulo: '% da meta dos indicadores', label: '% da meta' }); html += '<p class="leg-ind" style="font-size:12px;color:#55677a;margin:4px 0 10px"><b>Legenda:</b> ' + inds.map(function (i) { return '<b>' + h(i.codigo) + '</b> = ' + h(i.nome); }).join(' · ') + '</p>'; }
        C.fatores.forEach(function (F) {
          html += '<div class="rel-fat"><h4 style="margin:8px 0 2px">Dimensão ' + h(F.codigo + ' — ' + F.nome) + (F.essencial ? ' <span class="badge badge-warn">essencial</span>' : '') + '</h4>' +
            '<table class="tabela-compacta rel-tab"><thead><tr><th class="col-item">Indicador</th><th class="num">Valor</th><th class="num">Meta</th><th class="num col-n">% meta</th><th class="num col-n">Desvio</th><th class="col-st">Situação</th><th class="col-st">Risco</th></tr></thead><tbody>' +
            F.inds.map(function (I) { return '<tr><td><a href="#/indicador?id=' + I.id + '">' + h(I.nome) + '</a></td><td class="num">' + ((I.tipo === 'multiplo' || I.tipo === 'composto') ? 'composto' : nz(I.valor)) + '</td><td class="num">' + nz(I.meta) + '</td><td class="num">' + pc(I.pct, 0) + '</td><td class="num">' + (I.desvio == null ? '—' : nz(I.desvio)) + '</td><td class="txt-' + I.status + '">' + h(stTxt(I)) + '</td><td class="txt-' + I.status + '">' + h(MET.RISCO[I.status]) + '</td></tr>'; }).join('') + '</tbody></table>';
          F.inds.forEach(function (I) {
            var iid = nextCid('g_ind');
            html += '<div class="rel-ind"><h5>' + h(I.nome) + ' ' + (I.abc ? u.badgeAbc(I.abc) : '') + '</h5><div class="rel-chart"><canvas id="' + iid + '"></canvas></div><div class="rel-diag">' + h(I.texto) + '</div>' + (I.curva && I.curva.texto ? '<h6>Análise das curvas (tendência, média móvel e projeção)</h6><div class="rel-diag rel-curva">' + h(I.curva.texto) + '</div>' : '') +
              (function () { var AI = w.IniAnalise ? w.IniAnalise.ultimaDoIndicador(I.row) : null; return AI ? '<h6>Análise crítica da iniciativa (' + h(MET.fmtData(AI.data)) + ')</h6><p><b>Situação atual:</b> ' + h(AI.situacao) + '</p><p><b>Ações para mitigar:</b> ' + h(AI.acoes) + '</p>' : ''; })() + (I.analiseHtml ? '<h6>Análise crítica</h6><div class="sr-rich">' + w.SisrelHtml.seguro(I.analiseHtml) + '</div>' : '') + ((I.acoes && I.acoes.length) ? '<h6>Plano de ação</h6><table class="mini"><thead><tr><th>Ação</th><th>Responsável</th><th>Prazo</th><th>Como</th></tr></thead><tbody>' + I.acoes.map(function (a) { return '<tr><td><div class="sr-rich">' + w.SisrelHtml.seguro(a.acao_html) + '</div></td><td>' + h(a.responsavel || '—') + '</td><td>' + (a.prazo ? MET.fmtData(a.prazo) : '—') + '</td><td><div class="sr-rich">' + w.SisrelHtml.seguro(a.como_html) + '</div></td></tr>'; }).join('') + '</tbody></table>' : '') + '</div>';
            RPT._pend.push({ tipo: 'ind', id: iid, dados: RPT.dadosInd(I) });
          });
          html += '</div>';
        });
        html += '</div>';
      });
      html += '</div>';
    });
    setTimeout(desenharTela, 150);
    return html + RelCfg.fechoHtml();
  };


  /* ================= Dados do documento: organização, logo e classificação (público / acesso restrito) ================= */
  var RelCfg = w.RelCfg = {
    get LEG() { return 'Uso restrito aos autorizados pela organização'; },
    _ctx: null, _hc: (function () { try { window.addEventListener('hashchange', function () { RelCfg._ctx = null; }); } catch (e) { /* sem janela */ } return 1; })(),
    /** Identifica o relatório em uso (cada relatório guarda o seu próprio cabeçalho, logo, classificação e assinaturas). */
    chave: function () { var c = RelCfg._ctx; if (!c) c = String(location.hash || '#/').replace(/^#\/?/, '').split('?')[0] || 'inicio'; return c.replace(/[^A-Za-z0-9_\/-]/g, '').slice(0, 60); },
    usar: function (c) { RelCfg._ctx = c || null; },
    _ler: function (k) { try { var r = DB.one('SELECT valor FROM config WHERE chave = ?', [k]); return r && r.valor ? (JSON.parse(r.valor) || null) : null; } catch (e) { return null; } },
    get: function () {
      var c = RelCfg._ler('relcfg:' + RelCfg.chave());
      if (!c) { var leg = RelCfg._ler('relcfg') || {}; c = {}; ['local', 'dataDoc', 'elab', 'aprov'].forEach(function (f) { if (leg[f] != null) c[f] = leg[f]; }); }
      try { var oa = w.Org && w.Org.ativa(); c.org = (oa && oa.nome) || ''; } catch (e2) { c.org = ''; }
      try { var pl = DB.one('SELECT logo FROM pg_plano ORDER BY id LIMIT 1'); c.logo = null; if (pl && pl.logo) { var lg = JSON.parse(pl.logo); if (lg && /^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(lg.png || '')) c.logo = lg; } } catch (e3) { c.logo = null; }
      c.restrito = !!c.restrito;
      try { var bs = c.brasao; c.brasao = bs && /^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(bs.png || '') ? bs : null; } catch (e4) { c.brasao = null; }
      c.cab = (Array.isArray(c.cab) ? c.cab : []).slice(0, 3).map(function (x) { return String(x || ''); });
      c.elab = c.elab || { nome: '', cargo: '' }; c.aprov = c.aprov || { nome: '', cargo: '' };
      ['orgCab', 'desig', 'local', 'dataDoc'].forEach(function (k) { c[k] = typeof c[k] === 'string' ? c[k] : ''; });
      c.militar = !!(c.brasao || c.cab.some(function (x) { return x.trim(); }));   /* "tem cabeçalho": logo e/ou linhas definidos neste relatório */
      return c;
    },
    CHAVES: ['restrito', 'brasao', 'cab', 'local', 'dataDoc', 'elab', 'aprov'],
    set: function (p) { var c = RelCfg.get(); Object.keys(p).forEach(function (k) { c[k] = p[k]; }); try { DB.run("INSERT OR REPLACE INTO config (chave, valor) VALUES (?, ?)", ['relcfg:' + RelCfg.chave(), JSON.stringify(RelCfg.CHAVES.reduce(function (o, k) { o[k] = c[k]; return o; }, {}))]); if (DB.persistir) DB.persistir(); } catch (e) {} return c; },
    /** Cartão de preenchimento exibido antes de imprimir/exportar. */
    campos: function () {
      var c = RelCfg.get(), el = c.elab || {}, ap = c.aprov || {};
      var aberto = false; try { aberto = sessionStorage.getItem('rcAberto') === '1'; } catch (eS) { aberto = false; }
      var resumo = (c.restrito ? 'acesso restrito' : 'público') + (el.nome ? ' · elaborador: ' + el.nome : '') + (ap.nome ? ' · aprovador: ' + ap.nome : '');
      return '<details class="card no-print rc-card" id="rcDet"' + (aberto ? ' open' : '') + '><summary data-on-click="RelCfg.alternar()"><i class="bi bi-file-earmark-text"></i> <b>Dados do documento</b> <span class="muted">— cabeçalho, classificação e assinaturas (' + h(resumo) + ')</span> <span class="rc-abre">expandir ▾</span></summary>' +
        '<div class="rc-grid">' +
        '<div class="campo rc-cab-def"><label>Logo do cabeçalho deste relatório</label><div class="rc-logo">' + (c.brasao ? '<img src="' + c.brasao.png + '" alt="logo">' : '<span class="muted">sem logo</span>') + '</div><input type="file" class="form-control form-control-sm mt-1" id="rc_logo" accept="image/png,image/jpeg,image/webp" data-on-change="RelCfg.logoCab(this)">' + (c.brasao ? '<button type="button" class="btn btn-sm btn-outline-secondary mt-1" data-on-click="RelCfg.semLogoCab()">Remover logo</button>' : '') + '</div>' +
        '<div class="campo rc-cab-def"><label>Linhas do cabeçalho (até 3)</label><input class="form-control form-control-sm mb-1" id="rc_c1" maxlength="80" value="' + h(c.cab[0] || '') + '" placeholder="Linha 1 (ex.: nome da instituição)"><input class="form-control form-control-sm mb-1" id="rc_c2" maxlength="80" value="' + h(c.cab[1] || '') + '" placeholder="Linha 2 (ex.: unidade ou setor)"><input class="form-control form-control-sm" id="rc_c3" maxlength="80" value="' + h(c.cab[2] || '') + '" placeholder="Linha 3 (opcional)"></div>' +
        '<div class="rc-ass rc-trio">' +
        '<div class="campo"><label>Classificação do relatório</label><label class="chk-lin" style="margin:6px 0 0"><input type="checkbox" id="rc_rest" data-on-change="RelCfg.restritoAgora(this)"' + (c.restrito ? ' checked' : '') + '> <b>Acesso restrito</b> <small class="muted">(desmarcado = público)</small></label></div>' +
        '<div class="campo"><label>Local de elaboração</label><input class="form-control form-control-sm" id="rc_local" value="' + h(c.local || '') + '" placeholder="Ex.: cidade e UF"></div>' +
        '<div class="campo"><label>Data do documento</label><input type="date" class="form-control form-control-sm" id="rc_data" value="' + h(c.dataDoc || '') + '"></div>' +
        '</div>' +
        '<div class="rc-ass">' +
        '<div class="campo"><label>Elaborador — nome</label><input class="form-control form-control-sm" id="rc_elab_nome" value="' + h(el.nome || '') + '" placeholder="Nome de quem elaborou"></div>' +
        '<div class="campo"><label>Elaborador — cargo/função</label><input class="form-control form-control-sm" id="rc_elab_cargo" value="' + h(el.cargo || '') + '" placeholder="Cargo ou função"></div>' +
        '<div class="campo"><label>Aprovador — nome</label><input class="form-control form-control-sm" id="rc_aprov_nome" value="' + h(ap.nome || '') + '" placeholder="Nome de quem aprova"></div>' +
        '<div class="campo"><label>Aprovador — cargo/função</label><input class="form-control form-control-sm" id="rc_aprov_cargo" value="' + h(ap.cargo || '') + '" placeholder="Cargo ou função"></div>' +
        '</div>' +
        '</div>' +
        '<div class="d-flex flex-wrap gap-2 align-items-center mt-2">' +
        '<button type="button" class="btn btn-sm btn-primary" data-on-click="RelCfg.salvar()"><i class="bi bi-check2"></i> Aplicar ao relatório</button>' +
        '<span class="muted" style="font-size:12px">Logo, linhas, classificação e assinaturas valem <b>para este relatório</b>. Elaborador e aprovador entram no fecho (tela, impressão e PDF), conforme ABNT.</span></div></details>';
    },
    /** Guarda se o cartão de dados do documento está aberto (recolhido por padrão, para não ocupar espaço). */
    alternar: function () { setTimeout(function () { var d = document.getElementById('rcDet'); try { sessionStorage.setItem('rcAberto', d && d.open ? '1' : '0'); } catch (e) { /* sem armazenamento */ } }, 0); },
    /** Marca/desmarca a tarja de acesso restrito e aplica na hora (tela, impressão e PDF). */
    restritoAgora: function (el) {
      try { sessionStorage.setItem('rcAberto', '1'); } catch (e) { /* sem armazenamento */ }
      RelCfg.set({ restrito: !!(el && el.checked) }); if (w.Nav) Nav.ir(location.hash);
    },
    salvar: function () {
      function vv(id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; }
      var r = document.getElementById('rc_rest');
      RelCfg.set({
        restrito: !!(r && r.checked),
        cab: [vv('rc_c1'), vv('rc_c2'), vv('rc_c3')],
        local: vv('rc_local'),
        dataDoc: vv('rc_data'),
        elab: { nome: vv('rc_elab_nome'), cargo: vv('rc_elab_cargo') },
        aprov: { nome: vv('rc_aprov_nome'), cargo: vv('rc_aprov_cargo') }
      });
      try { sessionStorage.setItem('rcAberto', '1'); } catch (e) { /* sem armazenamento */ }
      if (w.Nav) Nav.ir(location.hash);
    },
    semLogoCab: function () { try { sessionStorage.setItem('rcAberto', '1'); } catch (e) { /* sem armazenamento */ } RelCfg.set({ brasao: null }); if (w.Nav) Nav.ir(location.hash); },
    logoCab: function (inp) {
      var f = inp.files && inp.files[0]; if (!f) return;
      var rd = new FileReader(); rd.onload = function () {
        var im = new Image(); im.onload = function () {
          var k = Math.min(1, 400 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(im.width * k)); cv.height = Math.max(1, Math.round(im.height * k));
          cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
          var vv = function (id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
          try { sessionStorage.setItem('rcAberto', '1'); } catch (e) { /* sem armazenamento */ }
          RelCfg.set({ brasao: { png: cv.toDataURL('image/png'), w: cv.width, h: cv.height }, cab: [vv('rc_c1'), vv('rc_c2'), vv('rc_c3')] }); if (w.Nav) Nav.ir(location.hash);
        }; im.onerror = function () { alert('Não foi possível ler a imagem.'); }; im.src = rd.result;
      }; rd.readAsDataURL(f);
    },
    MESES: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
    /** Data do documento por extenso ("1 de dezembro de 2026"); sem data informada, usa a de hoje. */
    dataExtenso: function (c) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((c || RelCfg.get()).dataDoc || ''), d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date();
      return d.getDate() + ' de ' + RelCfg.MESES[d.getMonth()] + ' de ' + d.getFullYear();
    },
    /** Linha de local e data ("Brasília-DF, 1 de dezembro de 2026."); sem local, deixa o espaço para preencher. */
    localData: function (c) { c = c || RelCfg.get(); return (c.local ? c.local : '______________________') + ', ' + RelCfg.dataExtenso(c) + '.'; },
    /** Linhas do cabeçalho do relatório (até 3; o logo é à parte). */
    linhasCab: function (c) {
      c = c || RelCfg.get(); return (c.cab || []).slice(0, 3).filter(function (x) { return String(x || '').trim(); }).map(function (x, i) { return { t: String(x).trim(), d: false, i: i }; });
    },
    /** Cabeçalho do documento (organização militar): brasão e linhas centralizadas, no topo do relatório na tela e na impressão. */
    cabecalhoHtml: function () {
      var c = RelCfg.get(); if (!c.militar) return '';
      return '<div class="rc-cabmil">' + (c.brasao ? '<img src="' + c.brasao.png + '" alt="Brasão">' : '') + RelCfg.linhasCab(c).map(function (x) { return '<div class="' + (x.d ? 'rc-desig' : 'rc-linha') + '">' + h(x.t) + '</div>'; }).join('') + '</div>';
    },
    /** Fecho do documento: local e data, assinatura do elaborador e do aprovador (ABNT NBR 14724; modelo do Exército para organização militar). */
    fechoHtml: function () {
      var c = RelCfg.get();
      var elab = c.elab || {}, aprov = c.aprov || {};
      var elabNome = elab.nome ? elab.nome : '________________';
      var aprovNome = aprov.nome ? aprov.nome : '________________';
      // Padrão ABNT: local e data à esquerda; signatários com linha, nome e cargo centralizados, um abaixo do outro
      var bl = function (nome, cargo, papel) { return '<div style="flex:1 1 0;min-width:0;text-align:center;page-break-inside:avoid"><div style="border-top:1px solid #000;width:90%;max-width:7cm;margin:0 auto 2px"></div>' + h(nome) + '<div>' + h(cargo || '') + '</div><div>' + papel + '</div></div>'; };
      return '<div class="rc-fecho" style="font-family:\'Times New Roman\',Times,serif;font-size:12pt;page-break-inside:avoid">' +
        '<p class="rc-ld" style="text-align:left;margin:24px 0 0">' + h(RelCfg.localData(c)) + '</p>' +
        '<div style="display:flex;gap:24px;margin-top:3em;align-items:flex-start">' + bl(elabNome, elab.cargo, 'Elaborador') + bl(aprovNome, aprov.cargo, 'Aprovador') + '</div></div>';
    },
    /** Cabeçalho militar na capa do PDF; devolve o y seguinte. */
    pdfCabMil: function (doc, y, PWv, tx0) {
      var c = RelCfg.get(); if (!c.militar) return y;
      if (c.brasao) { var k = Math.min(70 / c.brasao.w, 70 / c.brasao.h), bw = c.brasao.w * k, bh = c.brasao.h * k; doc.addImage(c.brasao.png, 'PNG', (PWv - bw) / 2, y, bw, bh); y += bh + 8; }
      RelCfg.linhasCab(c).forEach(function (x) { doc.setFont('times', x.d ? 'italic' : 'bold'); doc.setFontSize(12); doc.text(tx0(x.t), PWv / 2, y + 10, { align: 'center' }); y += 15; });
      return y + 10;
    },
    /** Fecho no PDF: local e data, assinaturas do elaborador e do aprovador (bloco mantido na mesma página). */
    pdfFecho: function (S, PWv, MLv, TWv, tx0) {
      var c = RelCfg.get(), doc = S.doc; S.ensure(150); S.y += 20;
      S.y = RelCfg.pdfAbnt(doc, S.y, MLv, MLv + TWv, 'times', 12, tx0, c);
    },
    /** Bloco de assinaturas no padrão ABNT (NBR 14724 / uso corrente de folha de assinatura): local e data à esquerda; cada signatário
     *  com linha de ~7 cm centralizada, nome, cargo/função e papel, em Times 12, um abaixo do outro. Devolve o y seguinte. */
    pdfAbnt: function (doc, y, xmin, xmax, fam, tam, tx0, c) {
      var cw = (xmax - xmin) / 2, lw = Math.min(200, cw - 24);
      doc.setTextColor(0, 0, 0); doc.setFont(fam, 'normal'); doc.setFontSize(tam);
      doc.text(tx0(RelCfg.localData(c)), xmin, y + tam, { align: 'left' }); y += tam + 46;
      var fim = y;
      [['Elaborador', c.elab], ['Aprovador', c.aprov]].forEach(function (a, k) {
        var p = a[1] || {}, cx = xmin + cw * k + cw / 2; doc.setLineWidth(0.6); doc.setDrawColor(0, 0, 0); doc.line(cx - lw / 2, y, cx + lw / 2, y);
        doc.setFont(fam, 'normal'); doc.setFontSize(tam); var yy = y + tam + 2;
        [p.nome, p.cargo].forEach(function (t) { if (!t) return; var ls = doc.splitTextToSize(tx0(t), cw - 16); doc.text(ls, cx, yy, { align: 'center' }); yy += ls.length * (tam + 2); });
        doc.text(a[0], cx, yy, { align: 'center' }); fim = Math.max(fim, yy);
      });
      return fim + 16;
    },
    /** Cabeçalho militar para PDFs simples (jsPDF direto): brasão e linhas centralizadas entre xmin e xmax; devolve o y seguinte. */
    pdfCabLivre: function (doc, y, xmin, xmax, fam, tx0) {
      var c = RelCfg.get(); if (!c.militar) return y; var cx = (xmin + xmax) / 2;
      if (c.brasao) { var k = Math.min(60 / c.brasao.w, 60 / c.brasao.h), bw = c.brasao.w * k, bh = c.brasao.h * k; doc.addImage(c.brasao.png, 'PNG', cx - bw / 2, y, bw, bh); y += bh + 6; }
      doc.setTextColor(0, 0, 0); RelCfg.linhasCab(c).forEach(function (x) { doc.setFont(fam, x.d ? 'italic' : 'bold'); doc.setFontSize(10.5); doc.text(tx0(x.t), cx, y + 9, { align: 'center' }); y += 13; });
      return y + 8;
    },
    /** Fecho (local, data e assinaturas) para PDFs simples; abre nova página se faltar espaço. Devolve o y seguinte. */
    pdfFechoLivre: function (doc, y, xmin, xmax, ymax, ytop, fam, tx0) {
      var c = RelCfg.get(); if (y + 150 > ymax) { doc.addPage(); y = ytop; } y += 18;
      return RelCfg.pdfAbnt(doc, y, xmin, xmax, 'times', 12, tx0, c);
    },
    /** Tarja de acesso restrito para a tela e a impressão (fixa no topo e no rodapé de cada página impressa). */
    tarjaHtml: function () {
      if (!RelCfg.get().restrito) return RelCfg.cabecalhoHtml();
      var t = '<span>MATERIAL DE ACESSO RESTRITO</span><small>' + RelCfg.LEG + '</small>';
      return '<div class="rc-tarja rc-tela">' + t + '</div><div class="rc-tarja rc-print rc-top">' + t + '</div><div class="rc-tarja rc-print rc-base">' + t + '</div><div class="rc-esp"></div>' + RelCfg.cabecalhoHtml();
    },
    /** Desenha a tarja vermelha em todas as páginas de um jsPDF (cabeçalho e rodapé). */
    pdfTarja: function (doc) {
      if (!RelCfg.get().restrito) return;
      var n = doc.getNumberOfPages(), pw = doc.internal.pageSize.getWidth(), ph = doc.internal.pageSize.getHeight(), bh = 30, i;
      for (i = 1; i <= n; i++) {
        doc.setPage(i);
        [0, ph - bh].forEach(function (y0) {
          doc.setFillColor(198, 40, 40); doc.rect(0, y0, pw, bh, 'F'); doc.setTextColor(255, 255, 255);
          doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text('MATERIAL DE ACESSO RESTRITO', pw / 2, y0 + 13, { align: 'center' });
          doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.text(RelCfg.LEG, pw / 2, y0 + 24, { align: 'center' });
        });
        doc.setTextColor(0, 0, 0);
      }
    }
  };

  /* ================= PDF (ABNT) ================= */
  var PW = 595.28, PH = 841.89, ML = 85.04, MT = 85.04, MR = 56.69, MB = 56.69, TW = PW - ML - MR, BOTTOM = PH - MB;
  var FS = 12, LH = 20.7, SFS = 10, SLH = 12, TFS = 8.5, TLH = 10.4;
  function tx(s) {
    return String(s == null ? '' : s).replace(/²/g, '2').replace(/→/g, '->').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/[✔✓]/g, 'OK').replace(/[✖✗]/g, 'X')
      .replace(/ /g, ' ').replace(/Σ/g, 'soma').replace(/σ/g, 'desvio').replace(/μ/g, 'media').replace(/−/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x09\x0a\x0d\x20-\x7e¡-ÿ–—•…]/g, '');
  }
  function imgChartD(fn, wpx, hpx) {
    var box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:-20000px;top:0;width:' + wpx + 'px;height:' + hpx + 'px;background:#fff';
    var cv = document.createElement('canvas'); cv.id = 'pdfcv'; cv.width = wpx; cv.height = hpx; box.appendChild(cv); document.body.appendChild(box);
    var url = null, dim = null;
    try { var ch = fn('pdfcv'); if (ch) { ch.options.animation = false; ch.update('none'); ch.draw(); url = cv.toDataURL('image/png'); dim = { w: cv.width, h: cv.height }; } } catch (e) { url = null; }
    try { w.OPTCharts.destroy('pdfcv'); } catch (e) {}
    box.remove(); return { titulo: fn.titulo, leitura: fn.leitura, url: url, str: url, w: dim ? dim.w : wpx, h: dim ? dim.h : hpx, toString: function () { return url || ''; } };
  }

  function imgChart(fn, wpx, hpx) { return imgChartD(fn, wpx, hpx).url; }

  /** Gráficos do painel executivo (Chart.js, paleta própria; devolvem a instância para RPT.imgChart). */
  var PAL = ['#1b5e8b', '#2e7d46', '#e8b800', '#c62828', '#7b4fa0', '#e07b39', '#2a9d8f', '#8d6e63', '#5b9bd5', '#9e9e9e'];
  RPT.cor = PAL;
  RPT.gRosca = function (labels, vals, cores, titulo) {
    return function (id) { var cv = document.getElementById(id), tot = vals.reduce(function (a, b) { return a + (b || 0); }, 0);
      return new w.Chart(cv.getContext('2d'), { type: 'doughnut', data: { labels: labels, datasets: [{ data: vals, backgroundColor: cores, borderColor: '#fff', borderWidth: 3 }] },
        options: { responsive: false, devicePixelRatio: 2, cutout: '62%', layout: { padding: 6 }, plugins: { legend: { position: 'right', labels: { boxWidth: 12, font: { size: 13 }, generateLabels: function (c) { return c.data.labels.map(function (l, i) { return { text: l + ': ' + vals[i] + (tot ? ' (' + Math.round(vals[i] * 100 / tot) + '%)' : ''), fillStyle: cores[i], strokeStyle: cores[i], index: i }; }); } } }, title: { display: false, text: titulo + (tot ? '' : ' - sem dados') } } },
        plugins: [{ id: 'centro', afterDraw: function (ch) { var a = ch.getDatasetMeta(0).data[0]; if (!a) return; var x = ch.ctx; x.save(); x.textAlign = 'center'; x.fillStyle = '#0b3c5d'; x.font = 'bold 30px sans-serif'; x.fillText(String(tot), a.x, a.y + 8); x.restore(); } }] }); }; };
  RPT.gBarras = function (labels, vals, cores, titulo, un, horiz, eixo, leg) {
    return function (id) { var cv = document.getElementById(id); un = un || '';
      return new w.Chart(cv.getContext('2d'), { type: 'bar', data: { labels: labels, datasets: [{ data: vals, backgroundColor: cores, borderRadius: 5, maxBarThickness: horiz ? 26 : 60 }] },
        options: { responsive: false, devicePixelRatio: 2, indexAxis: horiz ? 'y' : 'x', layout: { padding: { top: horiz ? 6 : 24, right: horiz ? 44 : 6 } }, plugins: { legend: { display: !!leg, position: 'bottom', onClick: null, labels: { boxWidth: 12, font: { size: 12 }, generateLabels: function () { return (leg || []).map(function (x) { return { text: x.t, fillStyle: x.c, strokeStyle: x.c, lineWidth: 0 }; }); } } }, title: { display: false, text: titulo } },
          scales: { x: { grid: { display: !!horiz }, ticks: { font: { size: 12 } }, title: { display: !!horiz, text: eixo || (un === '%' ? 'Percentual (%)' : 'Quantidade'), font: { size: 12 } } }, y: { beginAtZero: true, grid: { display: !horiz }, ticks: { precision: 0, font: { size: 12 } }, title: { display: !horiz, text: eixo || (un === '%' ? 'Percentual (%)' : 'Quantidade'), font: { size: 12 } } } } },
        plugins: [{ id: 'rot', afterDatasetsDraw: function (ch) { var x = ch.ctx; x.save(); x.font = 'bold 13px sans-serif'; x.fillStyle = '#222'; ch.getDatasetMeta(0).data.forEach(function (b, i) { var v = vals[i]; if (v == null) return; var t = (Math.round(v * 10) / 10) + un; if (horiz) { x.textAlign = 'left'; x.fillText(t, b.x + 5, b.y + 5); } else { x.textAlign = 'center'; x.fillText(t, b.x, b.y - 5); } }); x.restore(); } }] }); }; };
  RPT.gAgrup = function (labels, series, titulo, eixo) {
    return function (id) { var cv = document.getElementById(id);
      return new w.Chart(cv.getContext('2d'), { type: 'bar', data: { labels: labels, datasets: series.map(function (s) { return { label: s.nome, data: s.vals, backgroundColor: s.cor, borderRadius: 4, maxBarThickness: 34 }; }) },
        options: { responsive: false, devicePixelRatio: 2, layout: { padding: 6 }, plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 12 } } }, title: { display: false, text: titulo } }, scales: { x: { grid: { display: false }, ticks: { font: { size: 12 } } }, y: { beginAtZero: true, ticks: { precision: 0, font: { size: 12 } }, title: { display: true, text: eixo || 'Quantidade', font: { size: 12 } } } } } }); }; };
  ['gRosca', 'gBarras', 'gAgrup'].forEach(function (nm) {
    var f0 = RPT[nm];
    RPT[nm] = function () {
      var a = arguments, fn = f0.apply(null, a); fn.titulo = nm === 'gAgrup' ? a[2] : a[3];
      try {
        if (nm !== 'gAgrup') {
          var vals = a[1], labs = a[0], tot = vals.reduce(function (x, y) { return x + (y || 0); }, 0), im = 0; vals.forEach(function (v, i) { if ((v || 0) > (vals[im] || 0)) im = i; });
          if (vals.length && vals[im]) fn.leitura = 'Leitura: maior valor em ' + labs[im] + ' (' + (Math.round(vals[im] * 10) / 10) + (nm === 'gBarras' ? (a[4] || '') : '') + (nm === 'gRosca' && tot ? ', ' + Math.round(vals[im] * 100 / tot) + '% do total' : '') + ').';
        }
      } catch (e) { /* leitura é complemento */ }
      return fn;
    };
  });
  RPT.img = function (fn) { return imgChartD(fn, 640, 300); };

  function Doc(M, tocPages, tocEntries) {
    var jsPDF = w.jspdf.jsPDF;
    var doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
    var tf = TFS, tlh = TLH;
    var S = { doc: doc, y: MT, page: 1, heads: [], cnt: [0, 0, 0, 0, 0], tab: 0, fig: 0 };
    doc.setFont('times', 'normal'); doc.setFontSize(FS);
    function numero() { if (S.page > 1) { doc.setFont('times', 'normal'); doc.setFontSize(SFS); doc.text(String(S.page), PW - MR, 56.69 + 8, { align: 'right' }); doc.setFontSize(FS); } }
    S.nova = function () { doc.addPage(); S.page++; S.y = MT; numero(); };
    S.ensure = function (hh) { if (S.y + hh > BOTTOM) S.nova(); };
    S.fonte = function (st, size) { doc.setFont('times', st || 'normal'); doc.setFontSize(size || FS); };
    /** Só tokens maiores que a linha (URLs, caminhos) são partidos; palavras comuns nunca são cortadas. */
    S.prep = function (txt, wd) {
      return String(txt).split(' ').map(function (p) {
        if (doc.getTextWidth(p) <= wd) return p; var r = '', cur = '';
        p.split('').forEach(function (ch) { if (doc.getTextWidth(cur + ch) > wd) { r += cur + ' '; cur = ch; } else cur += ch; }); return r + cur;
      }).join(' ');
    };
    S.linhas = function (t, wd, size, st) { S.fonte(st, size); return doc.splitTextToSize(S.prep(tx(t), wd), wd); };
    S.novaSe = function () { if (S.y > MT + 1) S.nova(); };
    /** Linhas de célula de tabela: quebra também palavras maiores que a coluna (códigos, caminhos, URLs). */
    S.linhasT = function (t, wd, st) {
      S.fonte(st, tf); var out = [];
      String(tx(t)).split('\n').forEach(function (par) {
        var partes = par.split(' ').map(function (p) {
          if (doc.getTextWidth(p) <= wd) return p; var r = '', cur = '';
          p.split('').forEach(function (ch) { if (doc.getTextWidth(cur + ch) > wd) { r += cur + ' '; cur = ch; } else cur += ch; }); return r + cur;
        }).join(' ');
        out = out.concat(doc.splitTextToSize(partes, wd));
      });
      return out.length ? out : [''];
    };

    S.para = function (t, o) {
      o = o || {}; var ind = o.ind === false ? 0 : 35.4, st = o.st || 'normal', size = o.size || FS, lh = o.lh || LH;
      var lines = S.linhas(t, TW, size, st);
      // 1ª linha recuada: refaz o quebra considerando o recuo
      if (ind) { S.fonte(st, size); var first = doc.splitTextToSize(tx(t), TW - ind)[0] || ''; var rest = tx(t).slice(first.length).replace(/^\s+/, ''); lines = [first].concat(rest ? doc.splitTextToSize(rest, TW) : []); }
      if (lines.length <= 4) S.ensure(lines.length * lh); else S.ensure(2 * lh);
      lines.forEach(function (ln, i) {
        S.ensure(lh); S.fonte(st, size);
        var x = ML + (i === 0 ? ind : 0), wd = TW - (i === 0 ? ind : 0), base = S.y + size + (lh - size) / 2 - 1, ult = i === lines.length - 1;
        var words = ln.split(' ').filter(function (z) { return z.length; });
        var twj = words.reduce(function (a, z) { return a + doc.getTextWidth(z); }, 0), espj = words.length > 1 ? (wd - twj) / (words.length - 1) : 0;
        if (!ult && !o.esq && words.length > 1 && espj <= doc.getTextWidth(' ') * 3) {
          var tw = twj, esp = espj, cx = x;
          words.forEach(function (z) { doc.text(z, cx, base); cx += doc.getTextWidth(z) + esp; });
        } else doc.text(ln, x, base);
        S.y += lh;
      });
    };
    S.titulo = function (nivel, texto, o) {
      o = o || {};
      if (nivel === 1) { if (S.y > MT + 1) S.nova(); }
      var label = '';
      if (!o.semNum) { S.cnt[nivel]++; for (var i = nivel + 1; i < S.cnt.length; i++) S.cnt[i] = 0; label = S.cnt.slice(1, nivel + 1).join('.') + ' '; }
      var full = label + (nivel === 1 ? String(texto).toUpperCase() : texto), st = nivel === 1 || nivel === 2 ? 'bold' : (nivel === 3 ? 'normal' : 'italic');
      if (nivel === 3) st = 'bold'; if (nivel === 4) st = 'bolditalic';
      var lines = S.linhas(full, TW, FS, st);
      S.ensure(lines.length * LH + LH * 2);
      if (S.y > MT + 1 && nivel > 1) S.y += LH * 0.35;
      lines.forEach(function (ln) { S.fonte(st, FS); doc.text(ln, o.centro ? PW / 2 : ML, S.y + FS + (LH - FS) / 2 - 1, o.centro ? { align: 'center' } : undefined); S.y += LH; });
      S.y += o.apos != null ? o.apos : (nivel === 1 ? 2 : LH * 0.15);
      if (nivel <= 3 && !o.semToc) S.heads.push({ nivel: nivel, texto: full, pagina: S.page });
    };
    S.tabela = function (titulo, cols, rows, fonte, o) {
      o = o || {}; S.tab++;
      var gapAntes = (o.gap != null ? o.gap : 2);
      if (S.y > MT + 1 && gapAntes > 0) S.y += gapAntes;
      var ww = cols.map(function (c) { return c.w * TW; }), pad = 3;
      // largura mínima: a maior palavra de cada coluna deve caber inteira; se não couber, reduz a fonte da tabela (até 6,5 pt) em vez de cortar palavras
      var mins, somaM0, tf0 = TFS;
      for (;;) {
        tf = tf0; tlh = tf * 1.22;
        S.fonte('bold', tf); mins = cols.map(function (c, i) { var m = 0; String(c.t).split(/\s+/).forEach(function (p) { m = Math.max(m, doc.getTextWidth(tx(p))); }); return m + 2 * pad + 3; });
        S.fonte('normal', tf); rows.forEach(function (r) { r.forEach(function (c, i) { var t = String(c); var fl0 = /^\u0001[0-9a-fA-F]{6}\|/.test(t); if (fl0) t = t.slice(8); var m = 0; t.split(/\s+/).forEach(function (p) { m = Math.max(m, doc.getTextWidth(tx(p))); }); m = Math.min(m, TW * 0.45) + 2 * pad + 3 + (fl0 ? 9 : 0); if (m > mins[i]) mins[i] = m; }); });
        somaM0 = mins.reduce(function (x, y) { return x + y; }, 0);
        if (somaM0 <= TW * 0.98 || tf0 <= 6.5) break; tf0 -= 0.5;
      }
      var somaM = mins.reduce(function (x, y) { return x + y; }, 0); if (somaM > TW) mins = mins.map(function (v) { return v * TW / somaM; });
      for (var it = 0; it < 6; it++) {
        var falta = 0, folga = 0; ww.forEach(function (v, i) { if (v < mins[i]) falta += mins[i] - v; else folga += v - mins[i]; });
        if (falta <= 0.01 || folga <= 0) break;
        var k = Math.min(1, folga / falta); ww = ww.map(function (v, i) { return v < mins[i] ? v + (mins[i] - v) * k : v - (v - mins[i]) / folga * falta * k; });
      }
      var cab = cols.map(function (c, i) { return S.linhasT(c.t, ww[i] - 2 * pad, 'bold'); });
      var hCab = Math.max.apply(null, cab.map(function (l) { return l.length; })) * tlh + 2 * pad;
      var FLG = 9, flg = rows.map(function (r) { return r.map(function (c) { var m = /^\u0001([0-9a-fA-F]{6})\|/.exec(String(c)); return m ? m[1] : null; }); });
      var rl = rows.map(function (r, ri) { return r.map(function (c, i) { var t = flg[ri][i] ? String(c).slice(8) : c; return S.linhasT(t, ww[i] - 2 * pad - (flg[ri][i] ? FLG : 0), 'normal'); }); });
      var rh = rl.map(function (r) { return Math.max.apply(null, r.map(function (l) { return l.length; })) * tlh + 2 * pad; });
      var tl = S.linhas('Tabela ' + S.tab + ' – ' + titulo, TW, SFS, 'bold'), hTit = tl.length * SLH + 4, fl = fonte ? S.linhas(fonte, TW, SFS, 'normal') : [], hFon = fl.length ? fl.length * SLH + 4 : 0;
      var total = hTit + hCab + rh.reduce(function (a, b) { return a + b; }, 0) + hFon + 8;
      if (total <= BOTTOM - MT - 10) S.ensure(total); else S.ensure(hTit + hCab + (rh[0] || 0) + 10);
      S.fonte('bold', SFS); tl.forEach(function (ln) { doc.text(ln, ML, S.y + SFS); S.y += SLH; }); S.y += (o.gapTitulo != null ? o.gapTitulo : 2);
      function cabeca() {
        S.ensure(hCab + (rh[0] || 0));
        doc.setLineWidth(0.9); doc.line(ML, S.y, ML + TW, S.y);
        var x = ML; cab.forEach(function (l, i) { S.fonte('bold', tf); l.forEach(function (ln, k) { var tx0 = cols[i].al === 'r' ? x + ww[i] - pad : x + pad; doc.text(ln, tx0, S.y + pad + tf + k * tlh - 1, cols[i].al === 'r' ? { align: 'right' } : undefined); }); x += ww[i]; });
        S.y += hCab; doc.setLineWidth(0.5); doc.line(ML, S.y, ML + TW, S.y);
      }
      cabeca();
      rows.forEach(function (r, ri) {
        if (rh[ri] > BOTTOM - MT - hCab - 10) {
          /* linha mais alta que uma página: divide as células em blocos de linhas, repetindo o cabeçalho */
          var nTot = Math.max.apply(null, rl[ri].map(function (l) { return l.length; })), pos = 0;
          while (pos < nTot) {
            var disp = Math.floor((BOTTOM - S.y - 2 * pad) / tlh);
            if (disp < 3) { S.nova(); cabeca(); continue; }
            var nn = Math.min(disp, nTot - pos), xx = ML;
            rl[ri].forEach(function (l, i) { S.fonte('normal', tf); l.slice(pos, pos + nn).forEach(function (ln, k) { var tx1 = cols[i].al === 'r' ? xx + ww[i] - pad : xx + pad; doc.text(ln, tx1, S.y + pad + tf + k * tlh - 1, cols[i].al === 'r' ? { align: 'right' } : undefined); }); xx += ww[i]; });
            S.y += nn * tlh + 2 * pad; pos += nn;
            if (pos < nTot) { S.nova(); cabeca(); }
          }
          if (ri < rows.length - 1) { doc.setDrawColor(200); doc.setLineWidth(0.25); doc.line(ML, S.y, ML + TW, S.y); doc.setDrawColor(0); }
          return;
        }
        if (S.y + rh[ri] > BOTTOM) { S.nova(); cabeca(); }
        var x = ML; rl[ri].forEach(function (l, i) { S.fonte('normal', tf); if (flg[ri][i]) { var rg = flg[ri][i]; doc.setFillColor(parseInt(rg.slice(0, 2), 16), parseInt(rg.slice(2, 4), 16), parseInt(rg.slice(4, 6), 16)); doc.rect(x + pad, S.y + pad + 1, 6, 6, 'F'); doc.setFillColor(0); } l.forEach(function (ln, k) { var tx0 = cols[i].al === 'r' ? x + ww[i] - pad : x + pad + (flg[ri][i] ? FLG : 0); doc.text(ln, tx0, S.y + pad + tf + k * tlh - 1, cols[i].al === 'r' ? { align: 'right' } : undefined); }); x += ww[i]; });
        S.y += rh[ri];
        if (ri < rows.length - 1) { doc.setDrawColor(200); doc.setLineWidth(0.25); doc.line(ML, S.y, ML + TW, S.y); doc.setDrawColor(0); }
      });
      doc.setLineWidth(0.9); doc.line(ML, S.y, ML + TW, S.y);
      S.y += 2;
      if (fl.length) { S.fonte('normal', SFS); fl.forEach(function (ln) { doc.text(ln, ML, S.y + SFS); S.y += SLH; }); S.y += 2; }
      S.y += 8; tf = TFS; tlh = TLH;
    };
    S.figura = function (titulo, url, hpt, fonte, larg) {
      S.fig++; if (S.y > MT + 1) S.y += 6;
      var tl = S.linhas('Figura ' + S.fig + ' – ' + titulo, TW, SFS, 'bold'), fl = S.linhas(fonte || '', TW, SFS, 'normal');
      var total = tl.length * SLH + 4 + hpt + fl.length * SLH + 12;
      S.ensure(total);
      S.fonte('bold', SFS); tl.forEach(function (ln) { doc.text(ln, ML, S.y + SFS); S.y += SLH; }); S.y += 4;
      if (url) { var lw = larg || TW; doc.addImage(url, 'PNG', ML + (TW - lw) / 2, S.y, lw, hpt, undefined, 'FAST'); }
      S.y += hpt + 2;
      S.fonte('normal', SFS); fl.forEach(function (ln) { doc.text(ln, ML, S.y + SFS); S.y += SLH; });
      S.y += 10;
    };
    /** Leitura executiva e figuras no padrão do relatório (ABNT): parágrafos justificados e figuras numeradas, sem elementos fora do padrão.
     *  o = { pontos:[{t}], graficos:[{t, img:{url,w,h}}], fonte } */
    S.painel = function (o) {
      var k = o.kpis || [], rows = [], n;
      for (n = 0; n < k.length; n += 2) rows.push([String(k[n].l), String(k[n].v), k[n + 1] ? String(k[n + 1].l) : '', k[n + 1] ? String(k[n + 1].v) : '']);
      if (rows.length) S.tabela('Indicadores-chave' + (o.subtitulo ? ' (' + o.subtitulo + ')' : ''), [{ t: 'Indicador', w: 0.32 }, { t: 'Valor', w: 0.18, al: 'r' }, { t: 'Indicador', w: 0.32 }, { t: 'Valor', w: 0.18, al: 'r' }], rows, o.fonte || 'Fonte: dados cadastrados no sistema.');
      if ((o.pontos || []).length) { S.titulo(2, 'Leitura executiva'); o.pontos.forEach(function (p) { S.para(p.t); }); }
      var gs0 = (o.graficos || []);
      var gs = gs0.filter(function (g) { return g && g.img && g.img.url; });
      if (gs.length) S.titulo(2, 'Representação gráfica');
      gs.forEach(function (g) {
        var larg = TW * 0.78, hpt = larg * g.img.h / g.img.w;   // proporção real do gráfico: nunca achatado
        S.figura(g.img.titulo || g.t || 'Gráfico', g.img.url, hpt, (o.fonte || 'Fonte: dados cadastrados no sistema.') + (g.img.leitura ? ' ' + g.img.leitura : ''), larg);
      });
      if ((o.recs || []).length) { S.titulo(2, 'Recomendações priorizadas'); S.tabela('Recomendações ao gestor, por prioridade', [{ t: 'Prioridade', w: 0.16 }, { t: 'Recomendação', w: 0.84 }], o.recs.map(function (x) { return [x.p, x.t]; }), o.fonte || 'Fonte: análise do sistema sobre os dados cadastrados.'); }
      if ((o.prior || []).length) S.tabela('Riscos prioritários e ação sugerida', [{ t: 'Código', w: 0.1 }, { t: 'Risco', w: 0.38 }, { t: 'Nível residual', w: 0.14 }, { t: 'Ação sugerida', w: 0.38 }], o.prior, o.fonte || 'Fonte: dados cadastrados no sistema.');
    };
    return S;
  }


  /** Capa padronizada (organização, logo, título, período, data de emissão). */
  function capaPdf(S, titulo, periodo, sobre) {
    var doc = S.doc, cfg = RelCfg.get(), agora = new Date(), p2 = function (n) { return (n < 10 ? '0' : '') + n; }, y = 100;
    if (sobre) { if (sobre.org) cfg.org = sobre.org; if (sobre.logo) cfg.logo = sobre.logo; }
    doc.setTextColor(0, 0, 0);
    if (cfg.militar) y = RelCfg.pdfCabMil(doc, 50, PW, tx), y = Math.max(y, 110); else
    if (cfg.org) { doc.setFont('times', 'bold'); doc.setFontSize(14); var ol = doc.splitTextToSize(tx(String(cfg.org).toUpperCase()), TW); doc.text(ol, PW / 2, y, { align: 'center' }); y += ol.length * 18 + 14; }
    var lg = cfg.militar ? null : (cfg.logo || w.LOGO_PDF);
    if (lg) { var mw = cfg.logo ? 180 : 300, mh = cfg.logo ? 150 : 140, k = Math.min(mw / lg.w, mh / lg.h), lw = lg.w * k, lh = lg.h * k; doc.addImage(lg.png, 'PNG', (PW - lw) / 2, y, lw, lh); y += lh + 30; }
    doc.setFont('times', 'bold'); doc.setFontSize(20); var tt = doc.splitTextToSize(tx(titulo.toUpperCase()), TW); doc.text(tt, PW / 2, Math.max(y + 40, 330), { align: 'center' });
    doc.setFont('times', 'normal'); doc.setFontSize(12);
    if (periodo) doc.text(tx(periodo), PW / 2, 690, { align: 'center' });
    doc.text(tx('Documento gerado em ' + p2(agora.getDate()) + '/' + p2(agora.getMonth() + 1) + '/' + agora.getFullYear() + ' às ' + p2(agora.getHours()) + ':' + p2(agora.getMinutes())), PW / 2, 708, { align: 'center' });
    doc.text('Emitido pelo sistema Valor-E', PW / 2, 726, { align: 'center' });
  }
  function salvarDoc(doc, nome) {
    var buf = doc.output('arraybuffer'), hb = w.__maprisHost;
    if (hb && hb.invocar) hb.invocar('salvar', JSON.stringify({ nome: nome, b64: b64(buf) }));
    else { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf], { type: 'application/pdf' })); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800); }
  }
  /** Relatório genérico no padrão do relatório de valor estratégico: capa, sumário, seções numeradas, tabelas e figuras ABNT. corpo(S, F, MET) preenche o conteúdo. */
  RPT.pdfGenerico = function (cfg, corpo) {
    var Ch = w.Chart, oldA = Ch && Ch.defaults.animation, oldD = Ch && Ch.defaults.devicePixelRatio;
    if (Ch) { Ch.defaults.animation = false; Ch.defaults.devicePixelRatio = 1.5; }
    var M = { gerado: new Date() }, F = nomeFonte(M);
    function monta(tocPages, ent) {
      var S = Doc(M, tocPages, ent); capaPdf(S, cfg.titulo, cfg.periodo || '', cfg);
      S.nova(); var n0 = S.page; drawToc(S, ent, tocPages); while (S.page - n0 + 1 < tocPages) S.nova();
      S.heads = []; S.cnt = [0, 0, 0, 0, 0]; S.tab = 0; S.fig = 0; S.nova(); S.y = MT;
      corpo(S, F, w.MET); RelCfg.pdfFecho(S, PW, ML, TW, tx); return S;
    }
    try {
      var S0 = monta(0, []), ent = S0.heads.slice(), T = Doc(M, 0, []); T.nova(); var n = T.page; drawToc(T, ent, 1); var tocPages = T.page - n + 1;
      var S = monta(tocPages, ent); RelCfg.pdfTarja(S.doc); return S.doc;
    } finally { if (Ch) { Ch.defaults.animation = oldA; Ch.defaults.devicePixelRatio = oldD; } }
  };
  RPT.salvar = salvarDoc; RPT.imgChart = imgChart; RPT.txPdf = tx;
  RPT.exportarGenerico = function (cfg, corpo, nomeArq) {
    var av = document.createElement('div'); av.id = 'pdf_aviso'; av.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:99999;display:flex;align-items:center;justify-content:center;color:#fff;font:600 18px sans-serif';
    av.textContent = 'Gerando o relatório em PDF…'; document.body.appendChild(av);
    setTimeout(function () { try { salvarDoc(RPT.pdfGenerico(cfg, corpo), nomeArq + '-' + new Date().toISOString().slice(0, 10) + '.pdf'); } catch (e) { alert('Falha ao gerar o PDF: ' + MsgErro.texto(e)); } finally { av.remove(); } }, 60);
  };

  function nomeFonte(M) { return 'Fonte: Valor-E, apuração em ' + M.gerado.toLocaleDateString('pt-BR') + '.'; }

  function drawToc(S, tocEntries, tocPages) {
    var doc = S.doc;
    doc.setFont('times', 'bold'); doc.setFontSize(12); doc.text('SUM\u00c1RIO', PW / 2, MT + 12, { align: 'center' }); S.y = MT + 12 + LH;
    (tocEntries || []).forEach(function (e) {
      if (S.y + SLH * 1.6 > BOTTOM) S.nova();
      var ind = (e.nivel - 1) * 14, st = e.nivel === 1 ? 'bold' : 'normal';
      S.fonte(st, SFS + 1);
      var pg = String(e.pagina + tocPages - 1), room = TW - ind - doc.getTextWidth(pg) - 8, lines = doc.splitTextToSize(tx(e.texto), room);
      lines.forEach(function (ln) { doc.text(ln, ML + ind, S.y + SFS, undefined); S.y += SLH + 1; });
      var last = S.y - (SLH + 1) + SFS, wl = doc.getTextWidth(lines[lines.length - 1]), wp = doc.getTextWidth(pg);
      var avail = TW - ind - wl - wp - 8; S.fonte('normal', SFS + 1);
      if (avail > 10) { var dw = doc.getTextWidth('.'); doc.text(new Array(Math.floor(avail / dw)).join('.'), ML + ind + wl + 4, last); }
      S.fonte(st, SFS + 1); doc.text(pg, ML + TW, last, { align: 'right' });
      S.y += 3;
    });
  }
  function tocPaginas(M, entries) { var S = Doc(M, 0, []); S.nova(); var n = S.page; drawToc(S, entries, 1); return S.page - n + 1; }

  /** Painel executivo do relatório de valor estratégico (ICV por objetivo, IHC por capacidade, situação dos indicadores). */
  function painelValor(S, M, MET, F) {
    if (!w.Chart || !M.objetivos.length) return;
    var CS = { ok: '#2e7d46', atencao: '#e8b800', critico: '#c62828', 'sem-dados': '#9e9e9e' }, KS = ['ok', 'atencao', 'critico', 'sem-dados'];
    var ROT = function (k) { return MET.ROTULO[k] || k; };
    var cnt = function (arr, f) { var c = { ok: 0, atencao: 0, critico: 0, 'sem-dados': 0 }; arr.forEach(function (x) { var k = f(x); c[k] = (c[k] || 0) + 1; }); return c; };
    var inds = [], caps = [];
    M.objetivos.forEach(function (O) { O.caps.forEach(function (C) { caps.push({ C: C, O: O }); C.fatores.forEach(function (f) { f.inds.forEach(function (I) { inds.push(I); }); }); }); });
    var cI = cnt(inds, function (I) { return I.status || 'sem-dados'; }), cO = cnt(M.objetivos, function (O) { return O.status || 'sem-dados'; });
    var av = M.objetivos.filter(function (O) { return O.icv != null; }), med = av.length ? av.reduce(function (a, O) { return a + O.icv; }, 0) / av.length : null;
    var capsAv = caps.filter(function (x) { return x.C.ihc != null; }), pior = capsAv.slice().sort(function (a, b) { return a.C.ihc - b.C.ihc; }).slice(0, 6);
    var pontos = [];
    if (av.length) { var ord = av.slice().sort(function (a, b) { return a.icv - b.icv; }), p0 = ord[0], p1 = ord[ord.length - 1];
      pontos.push({ c: CS[p0.status] || '#9e9e9e', t: 'Objetivo com menor ICV: ' + labelObj(p0.oe) + ' (' + pc(p0.icv) + ', ' + ROT(p0.status).toLowerCase() + ').' });
      if (ord.length > 1) pontos.push({ c: '#2e7d46', t: 'Melhor desempenho: ' + labelObj(p1.oe) + ' (' + pc(p1.icv) + ').' }); }
    var defA = []; M.objetivos.forEach(function (O) { (O.defEstr.itens || []).forEach(function (i) { if (i.classe_abc === 'A') defA.push(i.codigo + ' – ' + i.nome); }); });
    if (defA.length) pontos.push({ c: '#c62828', t: 'Capacidades de maior déficit (classe A da curva ABC), onde concentrar esforço: ' + defA.slice(0, 4).join('; ') + (defA.length > 4 ? ' e outras ' + (defA.length - 4) + '.' : '.') });
    pontos.push({ c: cI.critico ? '#c62828' : '#2e7d46', t: inds.length + ' indicador(es) avaliados: ' + cI.ok + ' em conformidade, ' + cI.atencao + ' em atenção, ' + cI.critico + ' críticos e ' + cI['sem-dados'] + ' sem dados.' });
    if (M.lim.semMeta || M.lim.semDados) pontos.push({ c: '#9e9e9e', t: 'Limitações: ' + M.lim.semMeta + ' indicador(es) sem meta e ' + M.lim.semDados + ' sem registro; a leitura do ICV considera apenas o que foi apurado.' });
    S.painel({ titulo: 'Painel executivo do valor estratégico', subtitulo: 'Apuração em ' + M.gerado.toLocaleDateString('pt-BR') + ' | ' + M.objetivos.length + ' objetivo(s), ' + caps.length + ' capacidade(s)',
      kpis: [{ v: M.objetivos.length, l: 'Objetivos estratégicos', c: '#1b5e8b' }, { v: med == null ? '-' : pc(med, 0), l: 'ICV médio', c: med == null ? '#9e9e9e' : (med >= MET.LIM.conf && M.objetivos.every(function (O) { return O.status === 'ok' || O.status == null || O.status === 'sem-dados'; }) ? '#2e7d46' : med >= MET.LIM.conf ? '#e8b800' : (med >= MET.LIM.aten ? '#e8b800' : '#c62828')), s: 'média dos objetivos' }, { v: cO.ok || 0, l: 'Objetivos em conformidade', c: '#2e7d46' }, { v: (cO.critico || 0), l: 'Objetivos críticos', c: '#c62828' },
        { v: capsAv.length + '/' + caps.length, l: 'Capacidades avaliadas', c: '#7b4fa0' }, { v: cI.ok, l: 'Indicadores conformes', c: '#2e7d46' }, { v: cI.atencao, l: 'Indicadores em atenção', c: '#e8b800' }, { v: cI.critico, l: 'Indicadores críticos', c: '#c62828' }],
      graficos: [{ img: RPT.img(RPT.gBarras(av.map(function (O) { return O.oe.codigo; }), av.map(function (O) { return Math.round(O.icv * 1000) / 10; }), av.map(function (O) { return CS[O.status] || '#9e9e9e'; }), 'ICV por objetivo (%)', '%', false, 'ICV (%)', KS.map(function (k) { return { t: ROT(k), c: CS[k] }; }))) },
        { img: RPT.img(RPT.gRosca(KS.map(ROT), KS.map(function (k) { return cI[k] || 0; }), KS.map(function (k) { return CS[k]; }), 'Situação dos indicadores')) },
        { img: RPT.img(RPT.gBarras(pior.map(function (x) { return x.C.cap.codigo; }), pior.map(function (x) { return Math.round(x.C.ihc * 1000) / 10; }), pior.map(function (x) { return CS[x.C.status] || '#9e9e9e'; }), 'Capacidades com menor IHC (%)', '%', true, 'IHC (%)', KS.map(function (k) { return { t: ROT(k), c: CS[k] }; }))) },
        { img: RPT.img(RPT.gRosca(KS.map(ROT), KS.map(function (k) { return cO[k] || 0; }), KS.map(function (k) { return CS[k]; }), 'Situação dos objetivos')) }],
      pontos: (function () { try { if (w.ExecPainel) { w.ExecPainel.valor(M, MET, labelObj); var u = w.ExecPainel._ult; if (u && u.L && u.L.length) return u.L.map(function (t) { return { t: t }; }); } } catch (eL) { /* análise é complemento */ } return pontos; })(),
      recs: (function () { try { return (w.ExecPainel && w.ExecPainel._ult && w.ExecPainel._ult.R) || []; } catch (eR) { return []; } })() });
  }

  function montarPdf(M, tocPages, tocEntries) {
    var S = Doc(M, tocPages, tocEntries), doc = S.doc, F = nomeFonte(M), MET = w.MET;
    var dataTxt = M.gerado.toLocaleDateString('pt-BR'), cf = Math.round(MET.LIM.conf * 100), at = Math.round(MET.LIM.aten * 100);
    function sit(st, fem) { return st === 'sem-dados' ? 'não avaliada' : (fem ? MET.ROTULO_F : MET.ROTULO)[st].toLowerCase(); }
    // ---- capa ----
    capaPdf(S, 'Relatório de desempenho baseado em capacidades', 'Data de apuração: ' + dataTxt);
    // ---- sumário ----
    S.nova();
    var n0 = S.page;
    drawToc(S, tocEntries, tocPages);
    while (S.page - n0 + 1 < tocPages) { S.nova(); }
    S.heads = []; S.cnt = [0, 0, 0, 0, 0];
    // ---- 1 identificação ----
    S.nova(); S.y = MT;
    S.titulo(1, 'Painel executivo');
    try { painelValor(S, M, MET, F); } catch (ePv) { /* painel é complemento: não impede o relatório */ }
    S.nova(); S.titulo(1, 'Identificação e escopo');
    S.titulo(2, 'Critérios de avaliação');
    S.para('Este relatório apresenta o desempenho apurado em ' + dataTxt + ', conforme o Valor Estratégico Baseado em Capacidades (VEB-C), que relaciona objetivos estratégicos, capacidades, dimensões (fatores determinantes) e indicadores, e utiliza o Índice de Habilitação da Capacidade (IHC) e o Índice de Captura de Valor (ICV).');
    S.titulo(2, 'Cadeia de formação do valor estratégico');
    S.para('O valor estratégico da organização decorre do desdobramento indicador → capacidade → objetivo estratégico. Os indicadores representam as entregas dos processos e das iniciativas que habilitam as capacidades; as capacidades habilitadas geram os resultados (captura de valor) que buscam atingir o objetivo estratégico e, assim, o valor estratégico da organização.');
    S.titulo(2, 'Organização do relatório');
    S.para('O relatório está organizado por objetivo estratégico, seguido das capacidades que o integram, das dimensões e dos indicadores. Cada indicador é apresentado com sua situação, o grau de risco, a série de registros, o gráfico de evolução (com meta, tendência, média móvel e projeção), o diagnóstico, a análise crítica e o plano de ação.');
    S.titulo(2, 'Situação e grau de risco');
    S.para('O percentual da meta de cada indicador compara o valor apurado com a meta do ciclo vigente no mês do registro. São considerados em conformidade (risco baixo) os indicadores com ' + cf + '% ou mais da meta; em atenção (risco médio) os situados entre ' + at + '% e ' + cf + '%; e críticos (risco alto) os inferiores a ' + at + '%. A situação da capacidade e da dimensão corresponde ao pior estado entre seus indicadores ativos. O IHC é classificado pela mesma escala. O ICV do objetivo estratégico é apurado contra a meta do objetivo no ciclo estratégico (C = IHC ÷ meta) e classificado pela Curva ABC (acima de 95% em conformidade; de 75% a 95% em atenção; abaixo de 75% estado crítico), limitada a Atenção quando, mesmo com a meta atingida, houver itens ou indicadores em atenção ou críticos (evita falso positivo), e complementada pelo desvio em relação à meta segundo o parâmetro Six Sigma (abaixo de 5% risco baixo; de 5% a 25% risco médio; acima de 25% risco alto). A curva ABC classifica os elementos pela participação acumulada no déficit ponderado (classe A até 80%, B até 95% e C acima de 95%), e a análise de dispersão, inspirada no Six Sigma, expressa a distância à meta em desvios-padrão da série.');
    S.titulo(2, 'Limitações dos dados');
    S.para('Foram avaliados ' + M.lim.inds + ' indicador(es) ativo(s), dos quais ' + M.lim.semMeta + ' sem ciclo de meta e ' + M.lim.semDados + ' sem registro de valor válido. ' + M.lim.capsNaoAval + ' capacidade(s) não pôde(ram) ser avaliada(s). A ausência de dados não é tratada como desempenho zero. O ICV não representa valor financeiro nem relação causal; a efetividade estratégica deve ser verificada por evidências próprias.');

    // ---- objetivos ----
    M.objetivos.forEach(function (O) {
      S.titulo(1, 'Objetivo estratégico ' + labelObj(O.oe).replace(' — ', ' – '));
      if (O.oe.descricao) S.para(O.oe.descricao);
      S.para(O.texto);
      var PL = []; try { PL = w.DB.all('SELECT * FROM va_planos WHERE objetivo_id=? ORDER BY id', [O.oe.id]); } catch (e) { PL = []; }
      if (PL.length) {
        S.tabela('Plano de ação do objetivo ' + O.oe.codigo, [{ t: 'Ação', w: 0.3 }, { t: 'Responsável', w: 0.16 }, { t: 'Prazo', w: 0.12 }, { t: 'Como será realizada', w: 0.32 }, { t: 'Situação', w: 0.1 }],
          PL.map(function (p) { var T = w.SisrelHtml.texto; return [T(p.o_que) || p.titulo || '-', p.quem || '-', p.quando_fim ? MET.fmtData(p.quando_fim) : '-', T(p.como) || '-', p.status || 'Planejada']; }), F);
      }
      if (O.caps.length) {
        S.tabela('Capacidades do objetivo ' + O.oe.codigo + ' (IHC, situação e risco)',
          [{ t: 'Capacidade', w: 0.36 }, { t: 'Peso', w: 0.09, al: 'r' }, { t: 'Peso efetivo', w: 0.13, al: 'r' }, { t: 'IHC', w: 0.1, al: 'r' }, { t: 'Situação', w: 0.18 }, { t: 'Risco', w: 0.14 }],
          O.caps.map(function (C) { return [C.cap.codigo + ' – ' + C.cap.nome, pc(C.wc, 0), C.wcEf == null ? '—' : pc(C.wcEf, 0), pc(C.ihc), sit(C.status, true), C.ihc == null ? '—' : MET.RISCO[C.status].toLowerCase()]; }), F);
        var u1 = imgChart(function (id) { return w.OPTCharts.barras(id, O.caps.map(function (C) { return C.cap.codigo; }), O.caps.map(function (C) { return C.ihc; }), { titulo: 'IHC (%) por capacidade', label: 'IHC' }); }, 1000, 420);
        if (u1) S.figura('IHC por capacidade no objetivo ' + O.oe.codigo + ' (cores segundo a escala de situação)', u1, TW * 0.42, F);
        if (O.defEstr.itens.length) S.tabela('Curva ABC das capacidades do objetivo ' + O.oe.codigo,
          [{ t: 'Capacidade', w: 0.62 }, { t: 'Déficit (Wc x (1 - IHC))', w: 0.26, al: 'r' }, { t: 'ABC', w: 0.12 }],
          O.defEstr.itens.map(function (i) { return [i.codigo + ' – ' + i.nome, nz(i.d, 3), i.classe_abc || '']; }), F);
      }
      O.caps.forEach(function (C) {
        S.titulo(2, 'Capacidade ' + C.cap.codigo + ' – ' + C.cap.nome);
        S.para('Peso no objetivo: ' + pc(C.wc, 0) + (C.wcEf != null && Math.abs(C.wcEf - C.wc) > 0.005 ? ' (peso efetivo no ICV: ' + pc(C.wcEf, 0) + ', porque capacidades sem dados foram desconsideradas)' : '') + '. ' + C.texto);
        var inds = []; C.fatores.forEach(function (f) { f.inds.forEach(function (i) { inds.push({ i: i, f: f }); }); });
        if (inds.length) {
          S.tabela('Indicadores da capacidade ' + C.cap.codigo + ' (situação e risco)',
            [{ t: 'Dim.', w: 0.06 }, { t: 'ID', w: 0.1 }, { t: 'Indicador', w: 0.25 }, { t: 'Valor', w: 0.1, al: 'r' }, { t: 'Meta', w: 0.08, al: 'r' }, { t: '% meta', w: 0.08, al: 'r' }, { t: 'Desvio', w: 0.09, al: 'r' }, { t: 'Situação', w: 0.15 }, { t: 'Risco', w: 0.09 }],
            inds.map(function (x) { var I = x.i; return [x.f.codigo || '', I.codigo || '', I.nome, (I.tipo === 'multiplo' || I.tipo === 'composto') ? 'composto' : nz(I.valor), nz(I.meta), pc(I.pct, 0), I.desvio == null ? '—' : nz(I.desvio), sit(I.status, false), MET.RISCO[I.status].toLowerCase()]; }),
            F + ' Desvio = distância à meta (positivo: meta não alcançada).');
          var u2 = imgChart(function (id) { return w.OPTCharts.barras(id, inds.map(function (x) { return x.i.codigo; }), inds.map(function (x) { return x.i.a; }), { titulo: '% da meta dos indicadores', label: '% da meta' }); }, 1000, 400);
          if (u2) S.figura('Percentual da meta dos indicadores da capacidade ' + C.cap.codigo, u2, TW * 0.4, F + ' Legenda: ' + inds.map(function (x) { return x.i.codigo + ' = ' + x.i.nome; }).join('; ') + '.');
        }
        C.fatores.forEach(function (Fa) {
          if (Fa.inds.length) S.novaSe();
          S.titulo(3, 'Dimensão ' + (Fa.codigo || '') + ' – ' + (Fa.nome || '') + (Fa.essencial ? ' (essencial)' : ''));
          Fa.inds.forEach(function (I, ix) {
            if (ix > 0) S.novaSe();
            S.titulo(4, 'Indicador ' + I.nome);
            var fr = I.row;
            S.tabela('Ficha e desempenho do indicador ' + I.codigo,
              [{ t: 'Campo', w: 0.2 }, { t: 'Valor', w: 0.3 }, { t: 'Campo', w: 0.2 }, { t: 'Valor', w: 0.3 }],
              [['Tipo', I.tipo === 'composto' ? 'composto' : (I.tipo === 'multiplo' || I.tipo === 'composto') ? 'múltiplo' : 'simples', 'Polaridade', I.polaridade === 'menor_melhor' ? 'menor é melhor' : 'maior é melhor'],
               ['Item / unidade', (I.tipo === 'multiplo' || I.tipo === 'composto') ? '—' : (fr.item_nome || '—') + ' / ' + (I.unidade || '—'), 'Meta vigente', nz(I.meta)],
               ['Último valor', ((I.tipo === 'multiplo' || I.tipo === 'composto') ? 'composto ' + nz(I.valor) : nz(I.valor)) + (I.mes ? ' (' + MET.fmtMes(I.mes) + ')' : ''), '% da meta', pc(I.pct, 0)],
               ['Situação', sit(I.status, false), 'Grau de risco', MET.RISCO[I.status].toLowerCase()],
               ['Peso (GRH)', I.grh != null ? pc(I.grh, 0) : '—', 'Déficit / ABC', (I.d != null ? nz(I.d, 3) : '—') + (I.abc ? ' / ' + I.abc : '')],
               ['Área responsável', fr.om_responsavel || '—', 'Cadastro', fr.usuario_cadastro || '—'],
               ['Ciclos de metas', I.ciclos.map(function (c) { return MET.fmtMes(String(c.data_inicio).slice(0, 7)) + ' a ' + MET.fmtMes(String(c.data_fim).slice(0, 7)) + ': ' + nz(c.meta); }).join('; ') || '—', '', '']].concat(I.itens.length ? [['Itens', I.itens.map(function (i) { return i.nome + ' (' + (i.pct == null ? 'n/d' : pc(i.pct, 0)) + ')'; }).join('; '), '', '']] : []), F);
            if (I.serie.length && I.serie.length <= 36) S.tabela('Série de registros do indicador ' + I.codigo,
              [{ t: 'Referência', w: 0.28 }, { t: (I.tipo === 'multiplo' || I.tipo === 'composto') ? 'Valor composto' : 'Valor', w: 0.24, al: 'r' }, { t: 'Meta do mês', w: 0.24, al: 'r' }, { t: '% da meta', w: 0.24, al: 'r' }],
              I.serie.map(function (x) { return [MET.fmtMes(x.mes), nz(x.valor), nz(x.meta), pc(x.pct, 0)]; }), F);
            var d = RPT.dadosInd(I);
            if (d.iniciativa) {
              var u4 = imgChart(function (id) { return w.OPTCharts.duasBarras(id, d.meta, d.progresso, { titulo: d.titulo, unidade: d.un }); }, 1000, 440);
              if (u4) S.figura('Meta e progresso do ' + (I.row && I.row.plano_acao_id ? 'plano de ação' : 'projeto') + ' – indicador ' + I.codigo, u4, TW * 0.44, F);
            } else if (d.valores.length) {
              var u3 = imgChart(function (id) { return w.OPTCharts.evolucao(id, d.labels, d.valores, d.metas, { titulo: d.titulo, labelValor: d.labelValor, labelMeta: 'Meta' }); }, 1000, 440);
              if (u3) S.figura('Evolução do indicador ' + I.codigo + ' (valor, meta, tendência, média móvel e projeção)', u3, TW * 0.44, F);
            }
            S.titulo(4, 'Diagnóstico do indicador', { semToc: true, semNum: true });
            S.para(I.texto);
            if (I.curva && I.curva.texto) {
              S.titulo(4, 'Análise das curvas', { semToc: true, semNum: true });
              S.para(I.curva.texto);
              if (I.curva.ok) S.tabela('Estatísticas das curvas do indicador ' + I.codigo, [{ t: 'Medida', w: 0.55 }, { t: 'Resultado', w: 0.45, al: 'r' }], I.curva.linhas, F);
            }
            var AI = w.IniAnalise ? w.IniAnalise.ultimaDoIndicador(I.row) : null;
            if (AI) {
              S.titulo(4, 'Análise crítica da iniciativa (' + MET.fmtData(AI.data) + ')', { semToc: true, semNum: true });
              S.tabela('Análise crítica mais recente da iniciativa vinculada ao indicador ' + I.codigo, [{ t: 'Situação atual', w: 0.5 }, { t: 'Ações para mitigar', w: 0.5 }], [[AI.situacao || '-', AI.acoes || '-']], F);
            }
            if (I.analise) { S.titulo(4, 'Análise crítica', { semToc: true, semNum: true }); String(I.analise).split(/\n+/).map(function (z) { return z.trim(); }).filter(Boolean).forEach(function (z) { S.para(z); }); }
            if (I.acoes && I.acoes.length) {
              S.titulo(4, 'Plano de ação', { semToc: true, semNum: true });
              var T = w.SisrelHtml.texto;
              S.tabela('Plano de ação do indicador ' + I.codigo, [{ t: 'Ação', w: 0.32 }, { t: 'Responsável', w: 0.17 }, { t: 'Prazo', w: 0.13 }, { t: 'Como será realizada', w: 0.38 }],
                I.acoes.map(function (a) { return [T(a.acao_html) || '-', a.responsavel || '-', a.prazo ? MET.fmtData(a.prazo) : '-', T(a.como_html) || '-']; }), F);
            }
          });
        });
      });
    });

    // ---- síntese ----
    S.titulo(1, 'Prioridades');
    var prio = [];
    M.objetivos.forEach(function (O) { O.caps.forEach(function (C) { C.fatores.forEach(function (Fa) { Fa.inds.forEach(function (I) { if ((I.abc === 'A' && I.d > 0.0001) || I.status === 'critico') prio.push([O.oe.codigo, C.cap.codigo, I.nome, pc(I.pct, 0), sit(I.status, false), I.abc || '—']); }); }); }); });
    if (prio.length) { S.para('Indicadores críticos ou de classe A da curva ABC (maior participação no déficit) devem orientar a priorização das intervenções; a combinação crítico e classe A indica prioridade máxima.'); S.tabela('Indicadores prioritários', [{ t: 'Obj.', w: 0.1 }, { t: 'Cap.', w: 0.12 }, { t: 'Indicador', w: 0.4 }, { t: '% meta', w: 0.11, al: 'r' }, { t: 'Situação', w: 0.17 }, { t: 'ABC', w: 0.1 }], prio, F); }
    else S.para('Não há indicadores críticos ou em déficit relevante (classe A) entre os avaliados.');

    // ---- anexos ----
    S.titulo(1, 'Anexo A – Verificação antes da apuração', { semNum: true });
    S.tabela('Verificação dos critérios de cálculo', [{ t: 'Critério', w: 0.5 }, { t: 'Resultado', w: 0.14 }, { t: 'Detalhe', w: 0.36 }],
      M.validacao.map(function (v) { return [v.titulo, v.ok ? 'atendido' : 'pendente', v.ok ? v.detalhe : v.problemas.slice(0, 3).join(' ') + (v.problemas.length > 3 ? ' (+' + (v.problemas.length - 3) + ')' : '')]; }), F);
    S.titulo(1, 'Anexo B – Registro dos pesos (AHP)', { semNum: true });
    if (M.ahp.length) S.tabela('Pesos registrados (consistência e versão dos critérios)', [{ t: 'Data', w: 0.16 }, { t: 'Escopo', w: 0.24 }, { t: 'Pesos', w: 0.4 }, { t: 'RC', w: 0.08, al: 'r' }, { t: 'Versão', w: 0.12 }],
      M.ahp.map(function (a) { var rot = [], pes = []; try { rot = JSON.parse(a.rotulos_json || '[]'); pes = JSON.parse(a.pesos_json || '[]'); } catch (e) {} return [fdata(String(a.criado_em || '').slice(0, 10)), a.escopo, rot.map(function (r, i) { return String(r).split(' — ')[0] + '=' + pc(pes[i], 1); }).join('; '), a.rc != null ? nz(a.rc, 3) : '—', String(a.versao || 'Metodologia 2.0').replace(/SD\u0042C/g, 'Metodologia')]; }), F);
    else S.para('Não há registros de ponderação AHP.');
    S.titulo(1, 'Anexo C – Histórico de alterações', { semNum: true });
    if (M.historico.length) S.tabela('Alterações de pesos', [{ t: 'Data', w: 0.16 }, { t: 'Tipo', w: 0.12 }, { t: 'Descrição', w: 0.72 }], M.historico.map(function (hh) { return [fdata(String(hh.em || '').slice(0, 10)), hh.tipo || '', hh.descricao || '']; }), F);
    else S.para('Não há alterações registradas.');
    RelCfg.pdfFecho(S, PW, ML, TW, tx);
    return S;
  }

  function b64(buf) { var b = new Uint8Array(buf), s = '', i, n = b.length; for (i = 0; i < n; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
  RPT.gerarPdf = function (M) {
    var Ch = w.Chart, oldA = Ch && Ch.defaults.animation, oldD = Ch && Ch.defaults.devicePixelRatio;
    if (Ch) { Ch.defaults.animation = false; Ch.defaults.devicePixelRatio = 1.5; }
    try {
      var S0 = montarPdf(M, 0, []), ent = S0.heads.slice();
      var tocPages = tocPaginas(M, ent);
      var S = montarPdf(M, tocPages, ent);
      RelCfg.pdfTarja(S.doc);
      return S.doc;
    } finally { if (Ch) { Ch.defaults.animation = oldA; Ch.defaults.devicePixelRatio = oldD; } }
  };
  RPT.exportarPdf = function () {
        var oeEl = document.getElementById('rel_oe'), oe = oeEl ? parseInt(oeEl.value, 10) || 0 : 0;
    var av = document.createElement('div'); av.id = 'pdf_aviso'; av.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:99999;display:flex;align-items:center;justify-content:center;color:#fff;font:600 18px system-ui';
    av.textContent = 'Gerando o relatório em PDF…'; document.body.appendChild(av);
    setTimeout(function () {
      try {
        var M = RPT.montar(oe), doc = RPT.gerarPdf(M);
        var nome = 'relatorio-valore-' + new Date().toISOString().slice(0, 10) + '.pdf';
        var buf = doc.output('arraybuffer'), hb = w.__maprisHost;
        if (hb && hb.invocar) hb.invocar('salvar', JSON.stringify({ nome: nome, b64: b64(buf) }));
        else { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf], { type: 'application/pdf' })); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800); }
      } catch (e) { alert('Falha ao gerar o PDF: ' + MsgErro.texto(e)); }
      finally { av.remove(); }
    }, 60);
  };
})(window);

})(window.DB);
