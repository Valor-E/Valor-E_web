/* excelencia.js — Autoavaliação da excelência da gestão: oito dimensões (liderança, estratégias e planos, clientes, sociedade,
   informações e conhecimento, pessoas, processos e resultados), com nível de maturidade e evidência por prática,
   pontuação por dimensão e relatório (tela, impressão e PDF). */
(function (w) {
  'use strict';
  var h = w.E.esc;
  var NIVEIS = [['0', 'Não existe'], ['25', 'Planejada'], ['50', 'Implantada'], ['75', 'Medida'], ['100', 'Aprimorada']];
  var DIM = [
    { id: 'L', nome: 'Liderança', cor: '#1f6fb2', pr: [
      ['L1', 'Valores, princípios e padrões de conduta estão definidos e divulgados à força de trabalho.', '#/identidade', 'Identidade'],
      ['L2', 'O sistema de governança define papéis, responsabilidades e alçadas de decisão.', '#/identidade', 'Identidade e organograma'],
      ['L3', 'A direção analisa criticamente o desempenho em intervalos regulares e decide ações.', '#/valor', 'Valor Estratégico e Indicadores'],
      ['L4', 'A direção promove a cultura de excelência e se comunica de forma clara com as pessoas.', '', ''],
      ['L5', 'Riscos, integridade e conformidade são geridos de forma sistemática.', '#/riscos', 'Riscos']] },
    { id: 'E', nome: 'Estratégias e planos', cor: '#0e8a6a', pr: [
      ['E1', 'O ambiente interno e externo é analisado (forças, fraquezas, oportunidades e ameaças).', '#/identidade', 'Identidade (SWOT)'],
      ['E2', 'As estratégias são formuladas e desdobradas em objetivos, metas e indicadores.', '#/estrategia', 'Planejamento Estratégico'],
      ['E3', 'As iniciativas estratégicas têm indicadores, responsáveis, metas e prazos definidos.', '#/estrategia-tabela', 'Desdobramento estratégico'],
      ['E4', 'A execução é acompanhada e as estratégias são ajustadas quando necessário.', '#/indicadores', 'Indicadores das iniciativas'],
      ['E5', 'As capacidades necessárias à estratégia são identificadas e desenvolvidas.', '#/valor', 'Valor Estratégico']] },
    { id: 'C', nome: 'Clientes', cor: '#c2570a', pr: [
      ['C1', 'Clientes, segmentos e suas necessidades estão identificados.', '#/processos', 'Folha de dados (clientes do processo)'],
      ['C2', 'Há canais de comunicação e relacionamento com os clientes.', '', ''],
      ['C3', 'A satisfação é medida e as reclamações são tratadas e analisadas.', '#/indicadores', 'Indicadores'],
      ['C4', 'Os requisitos de produtos e serviços são definidos e verificados.', '#/processos', 'Folha de dados']] },
    { id: 'S', nome: 'Sociedade', cor: '#7a4fb5', pr: [
      ['S1', 'Os impactos sociais e ambientais das atividades são identificados e controlados.', '#/processos', 'Folha de dados (controles ambientais)'],
      ['S2', 'A conformidade com leis e normas aplicáveis é assegurada.', '#/processos', 'Folha de dados (documentos de referência)'],
      ['S3', 'A organização se relaciona com a comunidade e apoia o desenvolvimento sustentável.', '', ''],
      ['S4', 'A prestação de contas e a transparência são praticadas com as partes interessadas.', '#/identidade', 'Identidade (partes interessadas)']] },
    { id: 'I', nome: 'Informações e conhecimento', cor: '#2d7f9d', pr: [
      ['I1', 'As informações necessárias à decisão estão identificadas, disponíveis e confiáveis.', '#/indicadores', 'Indicadores'],
      ['I2', 'A segurança, a integridade e a disponibilidade das informações são asseguradas.', '#/seguranca', 'Segurança'],
      ['I3', 'O conhecimento da organização é registrado, compartilhado e preservado.', '#/processos', 'Folha de dados (registros)'],
      ['I4', 'O desempenho é comparado com referenciais internos e externos.', '', '']] },
    { id: 'P', nome: 'Pessoas', cor: '#b0306b', pr: [
      ['P1', 'As competências requeridas por função e processo estão definidas.', '#/processos', 'Folha de dados (competências)'],
      ['P2', 'Há capacitação e desenvolvimento alinhados às necessidades da estratégia.', '', ''],
      ['P3', 'Saúde, segurança e qualidade de vida das pessoas são promovidas.', '', ''],
      ['P4', 'Engajamento, avaliação e reconhecimento das pessoas são praticados.', '', '']] },
    { id: 'R', nome: 'Processos', cor: '#5b6f1d', pr: [
      ['R1', 'Os processos estão mapeados, documentados e ligados à cadeia de valor.', '#/cva', 'CVA e Processos'],
      ['R2', 'Cada processo tem requisitos, responsáveis, entradas, saídas e indicadores.', '#/processos', 'Folha de dados'],
      ['R3', 'Fornecedores e parceiros são selecionados e avaliados.', '#/processos', 'Folha de dados (fornecedores)'],
      ['R4', 'Os processos são controlados, melhorados e inovados continuamente.', '#/processos', 'Folha de dados (controle de alterações)'],
      ['R5', 'A gestão das iniciativas e a continuidade das operações estão estruturadas.', '#/estrategia-tabela', 'Planejamento e Riscos']] },
    { id: 'T', nome: 'Resultados', cor: '#a8780a', pr: [
      ['T1', 'Resultados econômico-financeiros são apurados e acompanhados.', '#/indicadores', 'Indicadores'],
      ['T2', 'Resultados relativos a clientes e mercado são apurados e acompanhados.', '#/indicadores', 'Indicadores'],
      ['T3', 'Resultados relativos às pessoas são apurados e acompanhados.', '#/indicadores', 'Indicadores'],
      ['T4', 'Resultados dos processos são apurados, com séries históricas e metas.', '#/indicadores', 'Indicadores'],
      ['T5', 'Resultados relativos à sociedade e ao meio ambiente são apurados.', '#/indicadores', 'Indicadores'],
      ['T6', 'O alcance dos objetivos estratégicos é demonstrado com tendência e comparação.', '#/valor', 'Valor Estratégico']] }
  ];
  DB.migracao('excelencia-001', function () {
    DB.db.run("CREATE TABLE IF NOT EXISTS exc_aval (chave TEXT PRIMARY KEY, nivel INTEGER DEFAULT 0, evidencia TEXT DEFAULT '')");
  });
  function dados() { var o = {}; DB.all('SELECT chave, nivel, evidencia FROM exc_aval').forEach(function (r) { o[r.chave] = { nivel: r.nivel || 0, evidencia: r.evidencia || '' }; }); return o; }
  function pontos(D, d) { var s = 0; d.pr.forEach(function (p) { s += (D[p[0]] ? D[p[0]].nivel : 0); }); return Math.round(s / d.pr.length); }
  function faixa(n) { return n >= 90 ? 'Referência' : (n >= 70 ? 'Avançado' : (n >= 45 ? 'Em consolidação' : (n >= 20 ? 'Inicial' : 'A estruturar'))); }
  function salvar(chave, campo, valor) {
    var a = DB.one('SELECT chave FROM exc_aval WHERE chave = ?', [chave]);
    if (!a) DB.run("INSERT INTO exc_aval (chave, nivel, evidencia) VALUES (?, 0, '')", [chave]);
    if (campo === 'nivel') DB.run('UPDATE exc_aval SET nivel = ? WHERE chave = ?', [parseInt(valor, 10) || 0, chave]);
    else DB.run('UPDATE exc_aval SET evidencia = ? WHERE chave = ?', [String(valor || '').slice(0, 1500), chave]);
    if (DB.persistir) DB.persistir();
  }
  function tela() {
    var D = dados(), tot = 0, o = '<div class="pagina excel-host"><div class="d-flex flex-wrap align-items-center mb-2"><h1 class="h4 mb-0 me-auto"><i class="bi bi-award"></i> Autoavaliação da excelência da gestão</h1>' +
      '<button type="button" class="btn btn-sm btn-primary no-print" data-on-click="Excelencia.pdf()"><i class="bi bi-file-earmark-pdf"></i> Gerar relatório (PDF)</button> <button type="button" class="btn btn-sm btn-outline-secondary no-print ms-1" data-on-click="window.print()"><i class="bi bi-printer"></i> Imprimir</button></div>' +
      (w.RelCfg ? w.RelCfg.tarjaHtml() : '') +
      '<p class="ajuda">Para cada prática, indique o nível de maturidade e registre a evidência (documento, indicador, projeto ou registro). A pontuação por dimensão é a média das práticas; cada dimensão aponta onde o Valor-E já dá suporte à evidência.</p>';
    o += '<div class="cartao"><h2>Resumo por dimensão</h2><div class="corpo">';
    DIM.forEach(function (d) { var n = pontos(D, d); tot += n; o += '<div style="display:flex;align-items:center;gap:10px;margin:6px 0"><div style="width:220px"><b>' + h(d.nome) + '</b></div><div style="flex:1;background:#e9eef5;border-radius:6px;height:16px;overflow:hidden"><div style="width:' + n + '%;height:100%;background:' + d.cor + '"></div></div><div style="width:150px;text-align:right"><b>' + n + '</b> / 100 · ' + faixa(n) + '</div></div>'; });
    var g = Math.round(tot / DIM.length);
    o += '<div style="margin-top:10px;padding-top:8px;border-top:1px solid #dde3ea"><b>Pontuação geral: ' + g + ' / 100 — ' + faixa(g) + '</b></div></div></div>';
    DIM.forEach(function (d, i) {
      o += '<div class="cartao"><h2 style="border-left:6px solid ' + d.cor + ';padding-left:8px">' + (i + 1) + '. ' + h(d.nome) + ' <small class="muted">(' + pontos(D, d) + ' / 100)</small></h2><div class="corpo">';
      d.pr.forEach(function (p) {
        var v = D[p[0]] || { nivel: 0, evidencia: '' };
        o += '<div class="row g-2 align-items-start mb-2 excel-pr"><div class="col-lg-5"><b>' + h(p[0]) + '</b> — ' + h(p[1]) + (p[2] ? '<div class="small"><a class="no-print" href="' + h(p[2]) + '"><i class="bi bi-box-arrow-up-right"></i> ' + h(p[3]) + '</a></div>' : '') + '</div>' +
          '<div class="col-lg-3"><select class="form-select form-select-sm" data-on-change="Excelencia.nivel(this.dataset.k,this.value)" data-k="' + h(p[0]) + '">' + NIVEIS.map(function (n) { return '<option value="' + n[0] + '"' + (String(v.nivel) === n[0] ? ' selected' : '') + '>' + n[1] + '</option>'; }).join('') + '</select></div>' +
          '<div class="col-lg-4"><textarea class="form-control form-control-sm" rows="2" maxlength="1500" placeholder="Evidência (documento, indicador, projeto…)" data-on-change="Excelencia.evid(this.dataset.k,this.value)" data-k="' + h(p[0]) + '">' + h(v.evidencia) + '</textarea></div></div>';
      });
      o += '</div></div>';
    });
    return o + (w.RelCfg ? w.RelCfg.fechoHtml() : '') + '</div>';
  }
  w.Excelencia = {
    nivel: function (k, v) { salvar(k, 'nivel', v); Nav.ir(location.hash); },
    evid: function (k, v) { salvar(k, 'evidencia', v); },
    pdf: function () {
      var D = dados();
      w.RPT.exportarGenerico({ titulo: 'Autoavaliação da excelência da gestão', periodo: 'Emitido em ' + w.E.dataBr(w.E.hoje()) }, function (S, F) {
        var tot = 0, res = DIM.map(function (d) { var n = pontos(D, d); tot += n; return [d.nome, String(n), faixa(n)]; });
        var g = Math.round(tot / DIM.length);
        S.titulo(1, 'Resumo');
        S.tabela('Pontuação por dimensão (0 a 100)', [{ t: 'Dimensão', w: 0.5 }, { t: 'Pontos', w: 0.2 }, { t: 'Situação', w: 0.3 }], res.concat([['GERAL', String(g), faixa(g)]]), F);
        DIM.forEach(function (d, i) {
          S.titulo(1, (i + 2) + '. ' + d.nome);
          S.tabela(d.nome, [{ t: 'Prática', w: 0.44 }, { t: 'Nível', w: 0.14 }, { t: 'Evidência', w: 0.42 }], d.pr.map(function (p) {
            var v = D[p[0]] || { nivel: 0, evidencia: '' }, nm = NIVEIS.filter(function (n) { return n[0] === String(v.nivel); })[0];
            return [p[0] + ' — ' + p[1], nm ? nm[1] : '—', v.evidencia || '—'];
          }), F);
        });
      }, 'autoavaliacao-excelencia');
    }
  };
  (function reg() { if (!w.Modulos) return setTimeout(reg, 15); w.Modulos.registrar('/excelencia', { ativo: '', titulo: 'Excelência da gestão', html: tela }); })();
})(window);
