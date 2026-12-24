/* painel.js — Painel geral do Valor-E: somente os cartões de cada módulo. */
(function (w) {
  'use strict';
  var h = E.esc;
  function n(sql, p) { try { return DB.one(sql, p).n; } catch (e) { return 0; } }
  function card(ic, titulo, grande, sub, href, cor) {
    return '<a class="pn-card" href="' + href + '" style="border-top-color:' + cor + '"><div class="pn-ic" style="color:' + cor + '"><i class="bi ' + ic + '"></i></div><div class="pn-t">' + titulo + '</div><div class="pn-v">' + grande + '</div><div class="pn-s">' + sub + '</div></a>';
  }
  function html() {
    var P = E.painelDados(''), I = (w.Ind && w.Ind.resumo) ? w.Ind.resumo() : {}, V = (w.Val && w.Val.resumo) ? w.Val.resumo() : {}, C = (w.Cva && w.Cva.resumo) ? w.Cva.resumo() : null;
    I = I || {}; V = V || { capacidades: 0, objetivos: 0, indicadores: 0 };
    var nProc = n('SELECT COUNT(*) AS n FROM processos'), nMacro = n('SELECT COUNT(*) AS n FROM macroprocessos'), nInd = I.total, nDim = n('SELECT COUNT(*) AS n FROM fatores_determinantes');
    var nIni = n('SELECT COUNT(*) AS n FROM iniciativas_estrategicas'), nIndIni = n('SELECT COUNT(DISTINCT processo_id) AS n FROM iniciativa_processos');
    var niv = P.niveis || {}, ext = (niv['Extremo'] || 0) + (niv['Alto'] || 0);
    var o = '<div class="pagina"><div class="d-flex align-items-center mb-3"><h1 class="h4 mb-0 me-auto">Painel de gestão organizacional</h1>' + (w.Org ? Org.seletor() : '') + (w.Exportar ? Exportar.botoes() : '') + '<span class="text-muted small ms-3">' + E.dataBr(E.hoje()) + '</span></div><div class="pn-grid">' +
      card('bi-buildings', 'Organização', h((w.Org && Org.ativa() && Org.ativa().codigo) || '—'), h((w.Org && Org.ativa() && Org.ativa().nome) || 'Cadastre a organização'), '#/identidade', '#0a6fc2') +
      card('bi-bezier2', 'Cadeia de valor', C ? C.macros : 0, C ? h(C.ciclo) + ' — ' + h(C.validade) : 'Cadastre o ciclo da CVA', '#/cva', '#0ea5c6') +
      card('bi-diagram-3', 'Processos', nProc, nMacro + ' macroprocesso(s) na CVA', '#/processos', '#0a6fc2') +
      card('bi-diagram-2', 'Planejamento Estratégico', (w.Mapa && w.Mapa.resumo()) ? w.Mapa.resumo().objetivos : 0, (w.Mapa && w.Mapa.resumo()) ? h(w.Mapa.resumo().nome) : 'Crie o planejamento estratégico (BSC)', '#/estrategia', '#1d4f91') +
      card('bi-kanban', 'Iniciativas', nIni, nIndIni + ' processo(s) impactado(s)', '#/estrategia-tabela', '#0f766e') +
      card('bi-bullseye', 'Valor Estratégico', V.icv == null ? '—' : (V.icv * 100).toFixed(1).replace('.', ',') + '%', V.objetivos + ' objetivo(s) · ' + V.capacidades + ' capacidade(s) · ' + nDim + ' dimensão(ões)' + (V.criticos ? ' · ' + V.criticos + ' objetivo(s) crítico(s)' : '') + (V.atencao ? ' · ' + V.atencao + ' em atenção' : ''), '#/valor', V.criticos ? '#c62828' : (V.atencao ? '#e8b800' : '#10b981')) +
      '</div>';
    var avCopia = w.Pontos ? Pontos.avisoCopia() : '';
    if (avCopia) o += '<div class="alert alert-warning mt-3 mb-0 py-2 small"><i class="bi bi-hdd"></i> ' + h(avCopia) + ' <a href="#/dados">Abrir</a></div>';
    return o + '</div>';
  }
  Modulos.registrar('/', { ativo: 'painel', titulo: 'Painel', html: html });
})(window);
