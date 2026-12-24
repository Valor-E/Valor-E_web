/* folha_tpl.js — HTML da tela de edição da Folha de Dados do Processo (BPMN): 6 seções
 * 1 Identificação e governança · 2 Escopo e objetivo · 3 Entradas e saídas · 4 Detalhamento das atividades
 * 5 Indicadores (KPIs) e SLAs · 6 Diagrama do processo */
(function (w) {
  'use strict';
  var esc = Common.esc;
  function sec(n, titulo, corpo, extra) { return '<section class="secao" id="s' + n + '"><h2>' + n + '. ' + esc(titulo) + (extra || '') + '</h2><div class="corpo">' + corpo + '</div></section>'; }
  var NAV = { 1: 'Identificação e governança', 2: 'Escopo e objetivo', 3: 'Entradas e saídas', 4: 'Detalhamento das atividades', 5: 'Indicadores (KPIs) e SLAs', 6: 'Diagrama do processo' };
  /** Botão único do diagrama: «Criar diagrama BPMN» enquanto não existe; «Editar diagrama BPMN» depois. */
  function rotDiag(d) { return d.temDiagrama ? 'Editar diagrama BPMN' : 'Criar diagrama BPMN'; }
  function btnDiag(d, cls) {
    return '<button type="button" class="btn ' + (cls || 'btn-warning btn-sm') + ' fw-semibold" data-on-click="Folha.criarDiagrama()" title="' + (d.temDiagrama ? 'Abre o diagrama para editar' : 'Cria o diagrama com a primeira raia e o evento de Início') + '"><i class="bi bi-diagram-3"></i> <span class="rot-diag">' + rotDiag(d) + '</span></button>';
  }
  function campo(rot, id, f, ph, col) {
    return '<div class="' + (col || 'col-md-6') + '"><label class="form-label fw-semibold small mb-1" for="' + id + '">' + esc(rot) + '</label><input type="text" class="form-control" id="' + id + '" data-fs="' + f + '" placeholder="' + esc(ph || '') + '"></div>';
  }
  function rico(rot, f, ph, linhas) {
    return '<div class="mb-3"><label class="form-label fw-semibold small mb-1">' + esc(rot) + '</label><textarea class="form-control" rows="' + (linhas || 3) + '" data-f="' + f + '" placeholder="' + esc(ph || '') + '"></textarea></div>';
  }
  w.FOLHA_HTML = function (d) {
    var id = d.id, h = '';
    h += '<div class="ftopbar no-print">'
      + '<a class="marca" href="#/processos" title="Voltar à lista de processos"><i class="bi bi-arrow-left-circle"></i> Processos</a>'
      + '<div class="titulo"><input class="titulo-in" id="nome" value="' + esc(d.nome) + '" title="Nome do processo"></div>'
      + '<span class="status-salvo" id="status">Salvo</span>'
      + '<a class="btn btn-outline-light btn-sm" href="#" id="bXml" title="Exportar a folha de dados em XML"><i class="bi bi-filetype-xml"></i> Exportar XML</a>'
      + '<a class="btn btn-outline-light btn-sm" href="#/indicador-form?id=0&processo=' + id + '" id="bInd" title="Cadastrar indicador deste processo"><i class="bi bi-graph-up-arrow"></i> Indicador</a>'
      + '<a class="btn btn-outline-light btn-sm" href="#/painelrisco?processo=' + id + '" id="bRisc" title="Painel, lista, alertas, planos e relatório dos riscos deste processo"><i class="bi bi-exclamation-triangle"></i> Riscos</a>'
      + '<a class="btn btn-outline-light btn-sm" href="#/impfolha?id=' + id + '" id="bImp"><i class="bi bi-printer"></i> Imprimir folha</a>'
      + '<button class="btn btn-light btn-sm" data-on-click="Folha.salvar(true)"><i class="bi bi-save"></i> Salvar</button>'
      + btnDiag(d) + '</div>';
    h += '<div class="folha-wrap"><nav class="nav-secoes no-print" id="nav">';
    Object.keys(NAV).forEach(function (n) { h += '<a href="#s' + n + '">' + n + '. ' + esc(NAV[n]) + '</a>'; });
    h += '</nav><main class="folha-main">';

    h += sec(1, 'Identificação e governança',
      '<div class="row g-3">'
      + '<div class="col-12"><label class="form-label fw-semibold small mb-1" for="nome2">Nome do processo</label><input type="text" class="form-control" id="nome2"></div>'
      + campo('Código / ID', 'fCodigo', 'codigo', 'Ex.: FIN-004')
      + campo('Versão e data', 'fVersao', 'versao_data', 'Ex.: v1.0 – 07/12/2026')
      + '<div class="col-md-6"><label class="form-label fw-semibold small mb-1" for="macroSel">Macroprocesso</label><select class="form-select" id="macroSel"></select><div class="form-text">Escolha na cadeia de valor (módulo CVA). <a href="#/cva">Abrir CVA</a></div></div>'
      + '<div class="col-md-6"><label class="form-label fw-semibold small mb-1" for="areaIn">Área responsável</label><input type="text" class="form-control" id="areaIn" placeholder="Ex.: Financeiro / Contas a Pagar"></div>'
      + campo('Dono do processo', 'fDono', 'dono', 'Cargo / nome do responsável pelo resultado')
      + campo('Analista de processos', 'fAnalista', 'analista', 'Nome do responsável pelo mapeamento')
      + '</div>');

    h += sec(2, 'Escopo e objetivo',
      rico('Objetivo', 'objetivo', 'Para que este processo existe?')
      + '<div class="row g-3"><div class="col-md-6">' + rico('Evento de início', 'escopo_inicio', 'O que dispara o processo?', 2) + '</div>'
      + '<div class="col-md-6">' + rico('Evento de fim', 'escopo_fim', 'Qual é o resultado final?', 2) + '</div></div>'
      + rico('Escopo (limites)', 'escopo', 'Onde começa, onde termina e o que NÃO faz parte deste fluxo.'));

    h += sec(3, 'Entradas e saídas',
      '<div class="row g-3"><div class="col-md-6">' + rico('Fornecedores', 'sipoc_fornecedores', 'Quem fornece os insumos?', 2) + '</div>'
      + '<div class="col-md-6">' + rico('Entradas', 'sipoc_entradas', 'Documentos, formulários ou dados necessários.', 2) + '</div>'
      + '<div class="col-md-6">' + rico('Saídas', 'sipoc_saidas', 'Entregas geradas pelo fluxo.', 2) + '</div>'
      + '<div class="col-md-6">' + rico('Clientes', 'sipoc_clientes', 'Quem recebe o resultado?', 2) + '</div></div>');

    h += '<section class="secao" id="s4"><h2>4. Detalhamento das atividades <span class="chip">tarefas, eventos e decisões</span> '
      + '<span class="ms-2 no-print" style="vertical-align:middle">' + btnDiag(d) + ' <button type="button" class="btn btn-outline-secondary btn-sm" data-on-click="Folha.importarBpmn()" title="Lê um arquivo BPMN 2.0 (.bpmn/.xml) e preenche as atividades; o desenho original do diagrama é mantido quando o arquivo o traz"><i class="bi bi-box-arrow-in-down"></i> Importar diagrama (.bpmn)</button></span></h2><div class="corpo">'
      + '<input type="file" id="fBpmn" accept=".bpmn,.xml,application/xml,text/xml" hidden>'
      + '<p class="text-muted small mb-2">Cada elemento do diagrama é uma linha desta tabela: <b>ID</b>, <b>nome</b>, <b>tipo BPMN</b>, <b>responsável (cada responsável é uma raia)</b>, <b>descrição</b> e <b>sistema</b>. Ao criar o diagrama, ele nasce só com a primeira raia e o evento de <b>Início</b>; o restante — inclusive o evento de <b>Fim</b> — é inserido por você ao mapear o processo (botão direito sobre o elemento), e esta lista é preenchida automaticamente. Também é possível <b>importar um diagrama .bpmn</b>.</p>'
      + '<label class="form-check ms-2 small mb-2 d-none"><input type="checkbox" class="form-check-input" id="autoIF"> Inserir Início automaticamente se faltar</label>'
      + '<div class="s7-grid"><aside class="s7-lista"><div id="s7Lista"></div></aside><div class="s7-form" id="s7Form"></div></div>'
      + '<datalist id="dlResp"></datalist></div></section>';

    h += sec(5, 'Indicadores de desempenho (KPIs) e SLAs',
      '<div class="row g-3">' + campo('Tempo médio de execução', 'fLead', 'lead_time', 'Ex.: até 3 dias úteis', 'col-12') + '</div>'
      + '<div class="mt-3">' + rico('Indicadores (KPIs)', 'kpis', 'Ex.: taxa de devolução por erro de preenchimento (%); custo médio por transação.') + '</div>'
      + '<div class="mt-3" id="indAuto"><div class="fw-semibold small mb-1">Indicadores do processo (cadastrados pelo botão <b>Indicador</b>)</div>' + (function () { try { return w.IndCtx ? w.IndCtx.tabelaHtml({ processo: id }) : ''; } catch (e) { return ''; } })() + '</div>'
      + '<div class="mt-3" id="riscAuto"><div class="fw-semibold small mb-1">Riscos do processo (inseridos pelas bandeiras do diagrama) <a class="no-print small ms-2" href="#/painelrisco?processo=' + id + '">Painel de riscos</a></div>' + (function () { try { return w.IndCtx ? w.IndCtx.riscosHtml({ processo: id }) : ''; } catch (e) { return ''; } })() + '</div>');

    h += sec(6, 'Diagrama do processo (fluxo BPMN)',
      '<p class="mb-2">O diagrama é criado e editado no formulário BPMN e preenche o item 4 automaticamente. <span id="stDiag"></span></p>'
      + '<div class="d-flex gap-2 flex-wrap no-print">' + btnDiag(d, 'btn-warning') + ' <a class="btn btn-outline-secondary ' + (d.temDiagrama ? '' : 'disabled') + '" id="btnVer" href="#/diagrama?id=' + id + '"><i class="bi bi-eye"></i> Ver diagrama</a></div>'
      + '<div class="mt-3" id="prevDiag"></div>');
    return h + '</main></div>';
  };
})(window);
