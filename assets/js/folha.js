/* folha.js — Folha de Dados do Processo (6 seções) + construtor do item 4 (atividades, eventos e decisões) */
(function () {
  'use strict';
  Common.pagina('folha', function () {
  var p = API.buscar(Common.id());
  if (!p) { Common.ir('#/processos'); return; }
  var D = API.dados(p), F = D.folha, A = D.atividades;
  document.title = D.nome + ' — Folha';
  /* html-seguro: FOLHA_HTML escapa d.nome; o resto são literais e ids inteiros */
  document.getElementById('fraiz').innerHTML = window.FOLHA_HTML(D);
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var el = function (tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'class') e.className = String(attrs[k] == null ? '' : attrs[k]);
      /* Fortify XSS:self — preferir textContent; html só via sanitizador SisrelHtml */
      else if (k === 'html') {
        var html = attrs[k] == null ? '' : String(attrs[k]);
        if (window.SisrelHtml && SisrelHtml.setHTML) SisrelHtml.setHTML(e, html);
        else e.textContent = html.replace(/<[^>]*>/g, '');
      }
      /* Ícones BPMN (SVG estático de icones.js) — sanitizador descarta SVG; usar htmlIcon */
      else if (k === 'htmlIcon') {
        if (window.SisrelHtml && SisrelHtml.setSvg) SisrelHtml.setSvg(e, attrs[k] == null ? '' : String(attrs[k]));
      }
      else if (k === 'text') e.textContent = attrs[k] == null ? '' : String(attrs[k]);
      else if (k.slice(0, 2) === 'on') {
        if (typeof attrs[k] === 'function') e.addEventListener(k.slice(2), attrs[k]);
      }
      else if (attrs[k] !== null && attrs[k] !== undefined) {
        var kn = String(k).toLowerCase(), val = String(attrs[k]);
        if (kn.indexOf('on') === 0) return;
        if ((kn === 'href' || kn === 'src' || kn === 'xlink:href') && /^\s*javascript:/i.test(val)) return;
        e.setAttribute(k, val);
      }
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  };
  var uid = function () {
    try {
      var a = new Uint8Array(8);
      (window.crypto || window.msCrypto).getRandomValues(a);
      var s = '';
      for (var i = 0; i < a.length; i++) s += a[i].toString(36);
      return 'r' + s.slice(0, 10);
    } catch (e) {
      return 'r' + Date.now().toString(36) + Math.floor(performance.now()).toString(36);
    }
  };

  // ---------------- salvar ----------------
  var sujo = false, timer = null, salvando = false;
  function marcar() {
    sujo = true; $('#status').textContent = 'Alterações não salvas…';
    clearTimeout(timer); timer = setTimeout(function () { salvar(false); }, 1800);
  }
  function payload() { return { id: D.id, nome: $('#nome').value.trim() || D.nome, folha: F, atividades: A, opcoes: D.opcoes }; }
  function salvar(manual) {
    if (!document.getElementById('status')) { clearTimeout(timer); return Promise.resolve(); }   // a tela já foi fechada (a saída já gravou o que estava pendente)
    if (salvando) { clearTimeout(timer); timer = setTimeout(function () { salvar(manual); }, 600); return Promise.resolve(); }
    salvando = true; $('#status').textContent = 'Salvando…';
    return API.call('salvar', payload())
      .then(function (r) {
        salvando = false;
        if (!r.ok) { $('#status').textContent = 'Erro ao salvar'; alert('Erro ao salvar: ' + r.erro); return; }
        sujo = false; $('#status').textContent = 'Salvo ✓';
        atualizarStatusDiag(r.desatualizado);
      }).catch(function (e) { salvando = false; $('#status').textContent = 'Erro ao salvar'; });
  }
  window.Folha = window.Folha || {}; window.Folha.salvar = salvar;
  (function () {
    var ms = document.getElementById('macroSel'); if (!ms) return;
    var c = E.processoCarregar(D.id) || {};
    /* html-seguro: macrosAgrupados escapa nome e rótulo; id é inteiro da chave primária */
    ms.innerHTML = '<option value="">— sem macroprocesso —</option>' + window.macrosAgrupados(c.macro_id);
    ms.addEventListener('change', function () { E.processoMacro(D.id, ms.value); $('#status').textContent = 'Salvo ✓'; });
  })();
  window.addEventListener('pagehide', function () { if (sujo && document.getElementById('nome')) salvar(false); });
  $('#bXml').addEventListener('click', function (e) { e.preventDefault(); salvar(false).then(function () { var r = API.acao('exportar_xml', { id: D.id }); if (r.ok) Common.baixar(r.nome, r.texto, r.tipo); else alert(r.erro); }); });
  Common.antes = function () { return sujo ? salvar(false) : null; };
  document.addEventListener('keydown', function (e) { if (!document.getElementById('nome')) return; if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); salvar(true); } });
  $('#nome').addEventListener('input', marcar);

  function atualizarStatusDiag(desat) {
    var s = $('#stDiag');
    if (!D.temDiagrama) s.innerHTML = '<span class="badge text-bg-secondary">ainda não gerado</span>';
    else if (desat) s.innerHTML = '<span class="badge text-bg-warning">desatualizado em relação ao item 4</span>';
    else s.innerHTML = '<span class="badge text-bg-success">atualizado</span>';
  }
  atualizarStatusDiag(false);

  // ---------------- campos simples ----------------
  /** Campos de texto da folha com editor rico (TipTap): negrito, listas, cores, recuos, links. */
  function paraHtml(v) {
    v = v == null ? '' : String(v);
    if (/<\/?(p|ul|ol|li|br|div|strong|em|b|i|span|h\d)\b/i.test(v)) return v;
    return v.split(/\r?\n/).map(function (l) { return l.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }).filter(function (l, i, a) { return l !== '' || a.length === 1; }).map(function (l) { return '<p>' + l + '</p>'; }).join('');
  }
  function editorRico(ta, chave) {
    var host = document.createElement('div'); host.className = 'folha-rico';
    ta.parentNode.insertBefore(host, ta); ta.style.display = 'none';
    window.SisrelEditor.criar(host, {
      barra: 'simples', minAltura: 84, placeholder: ta.getAttribute('placeholder') || '',
      dados: paraHtml(F[chave]),
      aoMudar: function (html) { F[chave] = html; marcar(); }
    });
  }
  document.querySelectorAll('[data-f]').forEach(function (i) {
    if (window.SisrelEditor) { editorRico(i, i.dataset.f); return; }
    i.value = F[i.dataset.f] || '';
    i.addEventListener('input', function () { F[i.dataset.f] = i.value; marcar(); });
  });

  document.querySelectorAll('[data-fs]').forEach(function (i) {
    i.value = F[i.dataset.fs] || '';
    i.addEventListener('input', function () { F[i.dataset.fs] = i.value; marcar(); });
  });
  /* nome do processo (seção 1) acompanha o campo do cabeçalho */
  (function () {
    var n2 = $('#nome2'); if (!n2) return; n2.value = D.nome;
    n2.addEventListener('input', function () { $('#nome').value = n2.value; marcar(); });
    $('#nome').addEventListener('input', function () { n2.value = $('#nome').value; });
  })();
  /* área responsável (cadastro do processo) */
  (function () {
    var ai = $('#areaIn'); if (!ai) return;
    ai.value = (E.processoCarregar(D.id) || {}).om_responsavel || '';
    ai.addEventListener('change', function () { E.processoArea(D.id, ai.value); $('#status').textContent = 'Salvo ✓'; });
  })();

  // ---------------- nav lateral ----------------
  var links = [].slice.call(document.querySelectorAll('#nav a'));
  function spy() {
    var atual = null;
    document.querySelectorAll('.secao').forEach(function (s) { if (s.getBoundingClientRect().top < 120) atual = s.id; });
    links.forEach(function (a) { a.classList.toggle('ativo', a.getAttribute('href') === '#' + atual); });
  }
  links.forEach(function (a) {
    a.addEventListener('click', function (e) { // não altera o endereço (#): o roteador do app sairia da Folha
      e.preventDefault(); var alvo = document.getElementById((a.getAttribute('href') || '').slice(1));
      if (alvo) { var y = alvo.getBoundingClientRect().top + window.pageYOffset - 112; window.scrollTo({ top: y, behavior: 'smooth' }); }
    });
  });
  window.addEventListener('scroll', spy); spy();

  // =====================================================================
  //   ITEM 7 — formulário de atividades (lista + painel de edição)
  // =====================================================================
  if (typeof D.opcoes.auto_inicio_fim === 'undefined') D.opcoes.auto_inicio_fim = true;
  $('#autoIF').checked = !!D.opcoes.auto_inicio_fim;
  $('#autoIF').addEventListener('change', function () { D.opcoes.auto_inicio_fim = this.checked; marcar(); });

  function maxOrdem() { var max = 0; A.forEach(function (r) { var n = parseFloat(r.ordem); if (isFinite(n) && n > max) max = n; }); return Math.floor(max); }
  function novaLinha() { return { uid: uid(), tipo: '', ordem: maxOrdem() + 1, entrada: '', atividade: '', descricao: '', saida: '', responsavel: (A[A.length - 1] || {}).responsavel || '', sistema: '', seq: {}, anexos: [] }; }
  A.forEach(function (r) { if (!r.uid) r.uid = uid(); r.seq = r.seq || {}; r.anexos = r.anexos || []; });
  var sel = A.length ? A[0].uid : null;

  function porUid(u) { return A.filter(function (r) { return r.uid === u; })[0]; }
  function ordenadas() { return A.slice().sort(function (a, b) { return (parseFloat(a.ordem) || 0) - (parseFloat(b.ordem) || 0); }); }
  function ordNum(r) { var n = parseFloat(r.ordem); return isFinite(n) ? n : 0; }
  function resumo(r, n) { var d = (r.atividade || r.descricao || '').replace(/\s+/g, ' ').trim(); if (d.length > n) d = d.slice(0, n - 1) + '…'; return d; }
  function rotuloAtiv(r) { return (r.ordem !== '' && r.ordem !== null ? r.ordem + ' · ' : '') + (resumo(r, 38) || '(' + (BPMN_ROTULO[r.tipo] || 'sem descrição') + ')'); }

  // opções de destino. modo: 'frente' (somente nº maior que o da atividade atual) | 'todas'
  function fillOpts(sel_, atual, origem, autoTxt, modo) {
    sel_.innerHTML = '';
    sel_.appendChild(el('option', { value: '', text: autoTxt }));
    ordenadas().forEach(function (r) {
      if (r.uid === origem.uid || BPMN_CAT(r.tipo) === 'artefato') return;
      if (modo === 'frente' && !(ordNum(r) > ordNum(origem))) return;
      var o = el('option', { value: r.uid, text: rotuloAtiv(r) }); if (r.uid === atual) o.selected = true; sel_.appendChild(o);
    });
    sel_.value = atual || '';
  }
  function selAlvo(obj, chave, origem, autoTxt, modo, onchg) {
    var s_ = el('select', { title: 'Destino' });
    var refaz = function () { fillOpts(s_, obj[chave], origem, autoTxt, typeof modo === 'function' ? modo() : modo); };
    refaz(); s_.addEventListener('focus', refaz); s_.addEventListener('mousedown', refaz);
    s_.addEventListener('change', function () { obj[chave] = s_.value; marcar(); if (onchg) onchg(); });
    return s_;
  }
  function grupo(rotulo, conteudo, dica) {
    var g = el('div', { class: 'fgrp' }, [el('label', { text: rotulo }), conteudo]); if (dica) g.appendChild(el('div', { class: 'dica', text: dica })); return g;
  }
  function campoLinha(r, chave, ph) {
    var inp = el('input', { type: 'text', placeholder: ph || '' }); inp.value = r[chave] || '';
    inp.addEventListener('input', function () { r[chave] = inp.value; marcar(); atualizaItemLista(r); });
    return inp;
  }
  function campoTexto(r, chave, linhas, ph) {
    var ta = el('textarea', { rows: linhas, placeholder: ph || '' }); ta.value = r[chave] || '';
    ta.addEventListener('input', function () { r[chave] = ta.value; marcar(); if (chave === 'descricao' || chave === 'atividade') atualizaItemLista(r); });
    return ta;
  }

  // eventos adicionais e interações com outros processos de um ramo (SIM / NÃO) do gateway
  function painelExtras(ramo, rot) {
    if (!Array.isArray(ramo.extras)) ramo.extras = [];
    var box = el('div', { class: 'extras' });
    ramo.extras.forEach(function (x, i) {
      var k = el('select', {}, [el('option', { value: 'evento', text: 'Evento adicional' }), el('option', { value: 'processo', text: 'Interação com outro processo' })]); k.value = x.kind || 'evento';
      var ev = el('select', {}, [el('option', { value: 'intermediario', text: 'Evento intermediário' }), el('option', { value: 'mensagem', text: 'Evento de mensagem' }), el('option', { value: 'fim', text: 'Evento de fim' })]); ev.value = x.evtipo || 'intermediario';
      var pr = el('input', { type: 'text', placeholder: 'Nome do outro processo (ex.: Processo de Compras)' }); pr.value = x.processo || '';
      var dr = el('select', {}, [el('option', { value: 'saida', text: 'Envia para o processo' }), el('option', { value: 'entrada', text: 'Recebe do processo' })]); dr.value = x.direcao || 'saida';
      var nm = el('input', { type: 'text', placeholder: 'Nome do evento / da mensagem' }); nm.value = x.nome || '';
      function vis() { var p = k.value === 'processo'; ev.style.display = p ? 'none' : ''; pr.style.display = p ? '' : 'none'; dr.style.display = p ? '' : 'none'; }
      x.kind = k.value; vis();
      k.addEventListener('change', function () { x.kind = k.value; vis(); marcar(); });
      ev.addEventListener('change', function () { x.evtipo = ev.value; marcar(); });
      pr.addEventListener('input', function () { x.processo = pr.value; marcar(); });
      dr.addEventListener('change', function () { x.direcao = dr.value; marcar(); });
      nm.addEventListener('input', function () { x.nome = nm.value; marcar(); });
      [k, ev, pr, dr, nm].forEach(function (c) { c.style.flex = '1 1 200px'; c.style.minWidth = '0'; });
      box.appendChild(el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;align-items:center' }, [k, ev, pr, dr, nm, el('button', { type: 'button', class: 'btn btn-outline-danger btn-sm', title: 'Remover', html: '<i class="bi bi-trash"></i>', onclick: function () { ramo.extras.splice(i, 1); marcar(); renderForm(); } })]));
    });
    box.appendChild(el('button', { type: 'button', class: 'btn btn-outline-success btn-sm', style: 'margin-top:6px', html: '<i class="bi bi-plus-lg"></i> Mais eventos / interação com outro processo (' + rot + ')', onclick: function () { ramo.extras.push({ kind: 'evento', evtipo: 'intermediario', nome: '', processo: '', direcao: 'saida' }); marcar(); renderForm(); } }));
    box.appendChild(el('div', { class: 'dica', text: 'Um processo externo é desenhado em uma raia separada, afastada do fluxo normal, ligada por linha de mensagem.' }));
    return box;
  }

  // ----- ramos independentes do gateway (SIM / NÃO) -----
  function criarRamo(gw, lado) {
    var n = novaLinha(); n.tipo = 'bpmn:Task'; n.atividade = 'Nova atividade'; n.responsavel = gw.responsavel || ''; n.ramo = { gw: gw.uid, lado: lado };
    var ref = ordNum(gw); A.forEach(function (x) { if (x.ramo && x.ramo.gw === gw.uid && ordNum(x) > ref) ref = ordNum(x); });
    n.ordem = ref + 0.5; A.push(n); A.splice.apply(A, [0, A.length].concat(API.renumerar(A)));
    if (!gw.seq[lado] || typeof gw.seq[lado] !== 'object') gw.seq[lado] = { alvo: '', via: 'fluxo', nome: '' };
    gw.seq[lado].alvo = n.uid; gw.seq[lado].via = 'fluxo';
    marcar(); sel = n.uid; renderLista(); renderForm();
    salvar(false).then(function () { if (D.temDiagrama) return API.call('gerar', payload()).then(function () { atualizarStatusDiag(false); }); });
  }
  function selRamo(gw, lado, txtNovo) {
    var obj = gw.seq[lado], s_ = el('select', { title: 'Destino do ' + (lado === 'sim' ? 'SIM' : 'NÃO') });
    function refaz() {
      s_.innerHTML = ''; s_.appendChild(el('option', { value: '', text: '— selecione —' })); s_.appendChild(el('option', { value: '__novo__', text: txtNovo }));
      ordenadas().forEach(function (x) {
        if (x.uid === gw.uid) return;
        var dele = x.ramo && x.ramo.gw === gw.uid && x.ramo.lado === lado;
        if (!dele && x.uid !== obj.alvo) return;
        var o = el('option', { value: x.uid, text: rotuloAtiv(x) }); if (x.uid === obj.alvo) o.selected = true; s_.appendChild(o);
      });
      s_.value = obj.alvo || '';
    }
    refaz();
    s_.addEventListener('change', function () { if (s_.value === '__novo__') { criarRamo(gw, lado); return; } obj.alvo = s_.value; marcar(); });
    return s_;
  }

  // ----- painel "Sequência" (coluna 6) -----
  function painelSeq(r) {
    var cat = BPMN_CAT(r.tipo), s_ = r.seq, box = el('div', { class: 'painel-seq' });
    box.appendChild(el('h4', { html: '<i class="bi bi-signpost-split"></i> Sequência / conexões' }));
    if (!r.tipo) { box.appendChild(el('div', { class: 'dica', text: 'Escolha o tipo de elemento para definir a sequência.' })); return box; }
    if (/^bpmn:EndEvent/.test(r.tipo)) { box.appendChild(el('div', { class: 'dica', text: 'Evento de fim: o fluxo termina aqui.' })); return box; }
    if (cat === 'artefato') {
      var o = { assoc: s_.assoc || '' };
      box.appendChild(grupo('Associar à atividade', selAlvo(o, 'assoc', r, '(solto — sem ligação)', 'todas', function () { s_.assoc = o.assoc; }), 'O artefato é desenhado acima da atividade escolhida.'));
      return box;
    }
    if (cat === 'gateway') {
      if (!s_.modo) s_.modo = 'divergente';
      var modo = el('select', {}, [el('option', { value: 'divergente', text: 'Divergência — decisão / separação de caminhos' }), el('option', { value: 'convergente', text: 'Junção — reúne caminhos e segue em frente' })]);
      if (r.tipo === 'bpmn:EventBasedGateway') { s_.modo = 'divergente'; modo.value = 'divergente'; modo.disabled = true; }
      modo.value = s_.modo; modo.addEventListener('change', function () { s_.modo = modo.value; marcar(); renderForm(); });
      box.appendChild(grupo('Função do gateway', modo, r.tipo === 'bpmn:EventBasedGateway' ? 'O gateway baseado em evento só separa caminhos: cada ramo deve levar a um evento intermediário de captura (mensagem, tempo, sinal) ou a uma tarefa de recebimento; o primeiro que ocorrer define o caminho.' : (r.tipo === 'bpmn:ParallelGateway' ? 'Paralelo (E): a separação ativa todos os ramos ao mesmo tempo, sem condição; a junção espera todos chegarem. Toda separação deve ser fechada por uma junção paralela.' : (r.tipo === 'bpmn:InclusiveGateway' ? 'Inclusivo (OU): cada ramo tem uma condição e vários podem ser ativados; defina um fluxo padrão para quando nenhuma condição for verdadeira.' : ''))));
      if (s_.modo === 'convergente') {
        if (!s_.proxima) s_.proxima = { alvo: '', via: 'fluxo', nome: '' };
        box.appendChild(grupo('Segue para', selAlvo(s_.proxima, 'alvo', r, '(automático: atividade seguinte)', 'frente')));
      } else if (r.tipo === 'bpmn:ExclusiveGateway') {
        if (!s_.sim) s_.sim = { alvo: '', via: 'fluxo', nome: '' };
        if (!s_.nao) s_.nao = { alvo: '', via: 'mensagem', nome: '' };
        // SIM — sempre uma nova atividade (à frente), por fluxo
        s_.sim.via = 'fluxo';
        var rs = el('div', { class: 'ramo sim' }, [el('div', { class: 'rt', text: 'SIM →' }),
          selRamo(r, 'sim', '＋ Criar uma tarefa nova'),
          el('div', { class: 'dica', text: 'O SIM tem o seu próprio fluxo, independente do NÃO. Ao escolher “Criar uma tarefa nova”, a tarefa nasce ligada ao SIM e o diagrama é atualizado.' }), painelExtras(s_.sim, 'SIM')]);
        box.appendChild(rs);
        // NÃO — retorno por mensagem/documento (sem linha) ou fluxo para nova atividade
        var viaSel = el('select', {}, [el('option', { value: 'mensagem', text: 'Retorna por MENSAGEM (sem linha de conexão)' }), el('option', { value: 'dados', text: 'Retorna por DOCUMENTO (sem linha de conexão)' }), el('option', { value: 'fluxo', text: 'Segue por FLUXO e cria uma atividade à frente (ramo próprio, paralelo ao SIM)' })]);
        viaSel.value = s_.nao.via || 'mensagem';
        var alvoWrap = el('div'), nomeIn = el('input', { type: 'text', placeholder: 'Nome da mensagem / documento (ex.: Devolução para ajustes)' }); nomeIn.value = s_.nao.nome || '';
        nomeIn.addEventListener('input', function () { s_.nao.nome = nomeIn.value; marcar(); });
        var dicaN = el('div', { class: 'dica' });
        function desenhaNao() {
          s_.nao.via = viaSel.value; alvoWrap.innerHTML = '';
          var fluxo = viaSel.value === 'fluxo';
          alvoWrap.appendChild(el('div', { class: 'flbl', style: 'margin-top:6px', text: fluxo ? 'Atividade do ramo NÃO' : 'Atividade de retorno' }));
          alvoWrap.appendChild(fluxo ? selRamo(r, 'nao', '— criar a atividade à frente —') : selAlvo(s_.nao, 'alvo', r, '— escolha a atividade de retorno —', 'todas'));
          nomeIn.style.display = fluxo ? 'none' : '';
          dicaN.className = 'dica alerta'; dicaN.textContent = fluxo ? 'O NÃO tem fluxo próprio, que nunca se cruza com o do SIM: a atividade nasce no mesmo vértice da decisão, em paralelo e acima do SIM (garfo).' : 'Nenhuma linha é desenhada até a atividade de retorno: o vínculo aparece como ' + (viaSel.value === 'dados' ? 'documento' : 'mensagem') + ' ligada à decisão, com o texto "NÃO … retorna à atividade N".';
        }
        viaSel.addEventListener('change', function () { s_.nao.alvo = ''; s_.nao.via = viaSel.value; marcar(); if (viaSel.value === 'fluxo') { criarRamo(r, 'nao'); } else desenhaNao(); });
        desenhaNao();
        box.appendChild(el('div', { class: 'ramo nao' }, [el('div', { class: 'rt', text: 'NÃO →' }), viaSel, alvoWrap, el('div', { style: 'margin-top:6px' }, [nomeIn]), dicaN, painelExtras(s_.nao, 'NÃO')]));
      } else {
        if (!Array.isArray(s_.ramos) || !s_.ramos.length) s_.ramos = [{ alvo: '', rotulo: '', via: 'fluxo', nome: '' }, { alvo: '', rotulo: '', via: 'fluxo', nome: '' }];
        s_.ramos.forEach(function (rm, k) {
          rm.via = 'fluxo';
          var semCond = (r.tipo === 'bpmn:ParallelGateway' || r.tipo === 'bpmn:EventBasedGateway'), cond = (r.tipo === 'bpmn:InclusiveGateway' || r.tipo === 'bpmn:ComplexGateway');
          var rot = el('input', { type: 'text', placeholder: semCond ? 'Sem condição (todos os ramos seguem)' : (cond ? 'Condição do ramo (obrigatória, exceto o padrão)' : 'Rótulo do ramo (opcional)'), style: 'margin-bottom:4px' }); rot.value = semCond ? '' : (rm.rotulo || '');
          if (semCond) { rot.disabled = true; rm.rotulo = ''; rm.padrao = false; }
          rot.addEventListener('input', function () { rm.rotulo = rot.value; marcar(); });
          var padraoCk = cond ? el('label', { class: 'dica', style: 'display:block;margin-bottom:4px' }, [el('input', { type: 'checkbox', style: 'margin-right:4px' }), document.createTextNode('Fluxo padrão (sem condição)')]) : null;
          if (padraoCk) { var ck = padraoCk.firstChild; ck.checked = rm.padrao === true; ck.addEventListener('change', function () { s_.ramos.forEach(function (x) { x.padrao = false; }); rm.padrao = ck.checked; if (ck.checked) rm.rotulo = ''; marcar(); renderForm(); }); if (rm.padrao === true) { rot.disabled = true; rot.value = ''; } }
          var cab = el('div', { class: 'rt d-flex justify-content-between' }, [el('span', { text: 'RAMO ' + (k + 1) }), s_.ramos.length > 2 ? el('button', { class: 'btn-mini del', type: 'button', html: '<i class="bi bi-x-lg"></i>', onclick: function () { s_.ramos.splice(k, 1); marcar(); renderForm(); } }) : null]);
          box.appendChild(el('div', { class: 'ramo' }, [cab, rot, padraoCk, selAlvo(rm, 'alvo', r, '— escolha a atividade —', 'frente')].filter(Boolean)));
        });
        box.appendChild(el('button', { type: 'button', class: 'btn btn-outline-secondary btn-sm', html: '<i class="bi bi-plus"></i> Adicionar ramo', onclick: function () { s_.ramos.push({ alvo: '', rotulo: '', via: 'fluxo', nome: '' }); marcar(); renderForm(); } }));
      }
      return box;
    }
    if (!s_.proxima) s_.proxima = { alvo: '', via: 'fluxo', nome: '' };
    s_.proxima.via = 'fluxo';
    box.appendChild(grupo('Segue para', selAlvo(s_.proxima, 'alvo', r, '(automático: atividade seguinte)', 'todas'), 'Se escolher uma atividade anterior, o retorno é indicado por mensagem, sem linha de conexão.'));
    return box;
  }

  // ----- seletor de tipo (24px) -----
  var pop = $('#tipo-pop'), popCb = null, popBtn = null;
  (function montarPop() {
    BPMN_GRUPOS.forEach(function (g) {
      pop.appendChild(el('div', { class: 'grp', text: g.g }));
      g.itens.forEach(function (i) {
        pop.appendChild(el('div', { class: 'it', 'data-t': i[0], htmlIcon: BPMN_ICON(i[0]) + '<span>' + i[1] + '</span>', onclick: function () { var cb = popCb; fechaPop(); if (cb) cb(i[0]); } }));
      });
    });
  })();
  function abrePop(btn, atual, cb) {
    popCb = cb; popBtn = btn;
    pop.querySelectorAll('.it').forEach(function (i) { i.classList.toggle('sel', i.dataset.t === atual); });
    pop.style.display = 'block'; posPop();
  }
  function posPop() {
    if (!popBtn || !popBtn.isConnected) { fechaPop(); return; }
    var rc = popBtn.getBoundingClientRect();
    var h = pop.offsetHeight, top = rc.bottom + 2;
    if (top + h > window.innerHeight - 8) top = Math.max(8, window.innerHeight - h - 8);
    pop.style.top = top + 'px'; pop.style.left = Math.max(8, Math.min(rc.left, window.innerWidth - 300)) + 'px';
  }
  function fechaPop() { pop.style.display = 'none'; popCb = null; }
  document.addEventListener('mousedown', function (e) { if (pop.style.display === 'block' && !pop.contains(e.target) && !e.target.closest('.tipo-btn')) fechaPop(); });
  window.addEventListener('scroll', function (e) { if (pop.contains(e.target)) return; if (pop.style.display === 'block') posPop(); }, true);

  function respSugestoes() {
    var set = {};
    nomesRaias().forEach(function (t) { set[t] = 1; });
    return Object.keys(set);
  }
  function refDl() { var dl = $('#dlResp'); dl.innerHTML = ''; respSugestoes().forEach(function (t) { dl.appendChild(el('option', { value: t })); }); }

  // ----- lista lateral -----
  function itemLista(r) {
    var it = el('div', { class: 'it7' + (r.uid === sel ? ' sel' : '') + (r.tipo ? '' : ' vz'), 'data-uid': r.uid, onclick: function () { sel = r.uid; renderLista(); renderForm(); } }, [
      el('div', { class: 'n', text: r.ordem === '' ? '–' : String(r.ordem) }),
      el('div', { htmlIcon: r.tipo ? BPMN_ICON(r.tipo) : '<svg width="24" height="24" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="4" width="16" height="16" rx="3" fill="#fff4e5" stroke="#d98a2b" stroke-dasharray="3 2"/></svg>' }),
      el('div', { class: 't' }, [el('b', { text: resumo(r, 40) || (r.tipo ? BPMN_ROTULO[r.tipo] : 'Nova atividade') }), el('small', { text: ((r.tipo ? (BPMN_ROTULO[r.tipo] || '') : '') + ' · ' + (r.responsavel || 'sem raia')) })]),
      el('div', { class: 'mv7', style: 'display:flex;flex-direction:column;gap:2px;margin-left:auto' }, [
        el('button', { type: 'button', class: 'btn-mini mv-up', title: 'Mover para cima (renumera)', html: '<i class="bi bi-chevron-up"></i>', onclick: function (ev) { ev.stopPropagation(); mover(r.uid, -1); } }),
        el('button', { type: 'button', class: 'btn-mini mv-dn', title: 'Mover para baixo (renumera)', html: '<i class="bi bi-chevron-down"></i>', onclick: function (ev) { ev.stopPropagation(); mover(r.uid, 1); } })])
    ]);
    return it;
  }
  function mover(u, d) {
    var o = ordenadas(), i = o.map(function (x) { return x.uid; }).indexOf(u), j = i + d;
    if (i < 0 || j < 0 || j >= o.length) return;
    var t = o[i]; o[i] = o[j]; o[j] = t;
    o.forEach(function (x, k) { x.ordem = k + 1; });
    A.sort(function (a, b) { return ordNum(a) - ordNum(b); });
    sel = u; marcar(); renderLista(); renderForm();
    var e = Array.prototype.filter.call(document.querySelectorAll('#s7Lista [data-uid]'), function (n) { return n.getAttribute('data-uid') === String(u); })[0]; if (e && e.scrollIntoView) e.scrollIntoView({ block: 'nearest' });
  }
  window.Folha.mover = mover;
  function renderLista() {
    var box = $('#s7Lista'); box.innerHTML = '';
    if (!A.length) { box.appendChild(el('div', { class: 'dica', style: 'padding:8px', text: 'Nenhuma atividade ainda.' })); return; }
    ordenadas().forEach(function (r) { box.appendChild(itemLista(r)); });
  }
  function atualizaItemLista(r) {
    var old = Array.prototype.filter.call(document.querySelectorAll('#s7Lista [data-uid]'), function (n) { return n.getAttribute('data-uid') === String(r.uid); })[0]; if (old) old.replaceWith(itemLista(r));
  }

  // ----- anexos inline -----
  var KINDS = [['dados', 'Dados / documento'], ['evento', 'Evento'], ['sistema', 'Sistema (armazenamento)'], ['mensagem', 'Mensagem'], ['subprocesso', 'Subprocesso'], ['processo', 'Processo externo (outro processo)'], ['anotacao', 'Anotação'], ['normativo', 'Normativo']];
  function painelAnexos(r) {
    var box = el('div', { class: 'painel-seq' });
    box.appendChild(el('h4', { html: '<i class="bi bi-paperclip"></i> Anexos (documentos, sistemas, mensagens, subprocessos…)' }));
    if (!r.anexos.length) box.appendChild(el('div', { class: 'dica', text: 'Nenhum anexo.' }));
    r.anexos.forEach(function (a, i) {
      var k = el('select', {}); KINDS.forEach(function (x) { k.appendChild(el('option', { value: x[0], text: x[1] })); }); k.value = a.kind || 'dados';
      var evt = el('select', { title: 'Tipo de evento' }, [el('option', { value: 'intermediario', text: 'Intermediário' }), el('option', { value: 'mensagem', text: 'Mensagem' }), el('option', { value: 'fim', text: 'Fim' })]); evt.value = a.evtipo || 'intermediario'; evt.addEventListener('change', function () { a.evtipo = evt.value; marcar(); });
      var dir = el('select', {}, [el('option', { value: 'saida', text: 'Saída (gera)' }), el('option', { value: 'entrada', text: 'Entrada (usa)' })]); dir.value = a.direcao || 'saida';
      var nm = el('input', { type: 'text', placeholder: 'Nome / identificação' }); nm.value = a.nome || '';
      var alvo = el('select', { title: 'Atividade de origem/destino da mensagem (opcional)' });
      fillOpts(alvo, a.alvo, r, '(sem atividade indicada)', 'todas');
      alvo.addEventListener('mousedown', function () { fillOpts(alvo, a.alvo, r, '(sem atividade indicada)', 'todas'); });
      alvo.addEventListener('change', function () { a.alvo = alvo.value; marcar(); });
      function vis() { var kk = k.value; nm.placeholder = kk === 'processo' ? 'Nome do outro processo' : 'Nome / identificação'; dir.style.visibility = (kk === 'dados' || kk === 'sistema' || kk === 'mensagem' || kk === 'processo') ? 'visible' : 'hidden'; alvo.style.visibility = kk === 'mensagem' ? 'visible' : 'hidden'; evt.style.display = kk === 'evento' ? '' : 'none'; if (kk === 'evento' && !a.evtipo) a.evtipo = evt.value; }
      k.addEventListener('change', function () { a.kind = k.value; vis(); marcar(); });
      dir.addEventListener('change', function () { a.direcao = dir.value; marcar(); });
      nm.addEventListener('input', function () { a.nome = nm.value; marcar(); });
      a.kind = a.kind || 'dados'; vis();
      box.appendChild(el('div', { class: 'anx-it' }, [k, evt, dir, nm, alvo, el('button', { type: 'button', class: 'btn btn-outline-danger btn-sm', title: 'Remover anexo', html: '<i class="bi bi-trash"></i>', onclick: function () { r.anexos.splice(i, 1); marcar(); renderForm(); } })]));
    });
    box.appendChild(el('button', { type: 'button', class: 'btn btn-outline-success btn-sm', html: '<i class="bi bi-plus-lg"></i> Adicionar anexo', onclick: function () { r.anexos.push({ kind: 'dados', direcao: 'saida', nome: '' }); marcar(); renderForm(); } }));
    return box;
  }

  // ----- formulário da atividade selecionada -----
  function renderForm() {
    var f = $('#s7Form'); f.innerHTML = ''; refDl();
    var r = porUid(sel);
    if (!r) { f.appendChild(el('div', { class: 'vazio text-center text-muted', html: '<i class="bi bi-ui-checks" style="font-size:36px"></i><p class="mt-2 mb-3">' + (A.length ? 'Nenhuma atividade selecionada.' : 'Nenhuma atividade ainda. Crie o diagrama para começar o mapeamento.') + '</p>' })); f.lastChild.appendChild(el('button', { class: 'btn btn-warning', html: '<i class="bi bi-diagram-3"></i> ' + (D.temDiagrama ? 'Editar diagrama BPMN' : 'Criar diagrama BPMN'), onclick: function () { window.Folha.criarDiagrama(); } })); return; }
    var btn = el('button', { type: 'button', class: 'tipo-btn' + (r.tipo ? '' : ' vazio-t'), htmlIcon: r.tipo ? BPMN_ICON(r.tipo) + '<span class="rot">' + BPMN_ROTULO[r.tipo] + '</span><i class="bi bi-chevron-down"></i>' : '<span class="rot">Escolher o tipo de elemento…</span><i class="bi bi-chevron-down"></i>' });
    btn.addEventListener('click', function () {
      abrePop(btn, r.tipo, function (t) { var antiga = BPMN_CAT(r.tipo); r.tipo = t; if (antiga !== BPMN_CAT(t)) r.seq = {}; marcar(); renderLista(); renderForm(); });
    });
    var ord = el('input', { type: 'number', step: 'any' }); ord.value = r.ordem;
    ord.addEventListener('input', function () { r.ordem = ord.value === '' ? '' : parseFloat(ord.value); marcar(); });
    ord.addEventListener('change', function () { if (r.ordem !== '') { A.splice.apply(A, [0, A.length].concat(API.renumerar(A))); marcar(); renderLista(); renderForm(); } });
    ord.addEventListener('change', function () { renderLista(); });
    var rp = el('input', { type: 'text', list: 'dlResp', placeholder: 'Quem executa (define a raia)' }); rp.value = r.responsavel || '';
    rp.addEventListener('input', function () { r.responsavel = rp.value; marcar(); atualizaItemLista(r); }); rp.addEventListener('change', function () { refDl(); renderRaias(); });

    var l1 = el('div', { class: 'row g-3' }, [
      el('div', { class: 'col-md-5' }, [grupo('Tipo BPMN', btn)]),
      el('div', { class: 'col-md-2' }, [grupo('ID (nº de ordem)', ord)]),
      el('div', { class: 'col-md-5' }, [grupo('Responsável (raia / lane)', rp, 'Digite um nome novo para criar outra raia.')])]);
    f.appendChild(l1);
    f.appendChild(el('div', { class: 'row g-3' }, [
      el('div', { class: 'col-md-12' }, [grupo('Nome da tarefa / evento / gateway', campoLinha(r, 'atividade', 'Texto que aparece no diagrama — para tarefas, comece com verbo no infinitivo (ex.: Analisar a solicitação)'), 'Em decisões, escreva a pergunta (ex.: Despesa aprovada?).')])]));
    f.appendChild(el('div', { class: 'row g-3' }, [
      el('div', { class: 'col-md-8' }, [grupo('Descrição', campoTexto(r, 'descricao', 3, 'Descreva como a atividade é executada (não aparece no diagrama)'))]),
      el('div', { class: 'col-md-4' }, [grupo('Sistema', campoLinha(r, 'sistema', 'Ex.: Portal RH, ERP Financeiro'))])]));
    /* sequência/conexões (SIM/NÃO) e anexos: definidos no diagrama BPMN (botão direito); não são mais campos do item 7 */

    var idx = ordenadas().map(function (x) { return x.uid; }).indexOf(r.uid);
    var ord_ = ordenadas();
    f.appendChild(el('div', { class: 'd-flex gap-2 flex-wrap justify-content-between mt-2 pt-2', style: 'border-top:1px solid #e3e4e5' }, [
      el('div', { class: 'd-flex gap-2' }, [
        el('button', { class: 'btn btn-outline-secondary btn-sm', type: 'button', html: '<i class="bi bi-chevron-left"></i> Anterior', disabled: idx <= 0 ? 'disabled' : null, onclick: function () { sel = ord_[idx - 1].uid; renderLista(); renderForm(); } }),
        el('button', { class: 'btn btn-outline-secondary btn-sm', type: 'button', html: 'Próxima <i class="bi bi-chevron-right"></i>', disabled: idx >= ord_.length - 1 ? 'disabled' : null, onclick: function () { sel = ord_[idx + 1].uid; renderLista(); renderForm(); } }),]),
      el('div', { class: 'd-flex gap-2' }, [])]));
  }

  function dup(r) {
    var c = JSON.parse(JSON.stringify(r)); c.uid = uid(); c.ordem = ordNum(r) + 0.5; A.push(c); A.splice.apply(A, [0, A.length].concat(API.renumerar(A))); sel = c.uid; marcar(); renderLista(); renderForm();
  }
  function excluir(r) {
    if ((r.atividade || r.descricao || r.entrada || r.saida) && !confirm('Excluir a atividade "' + rotuloAtiv(r) + '"?')) return;
    var o = ordenadas(), i = o.indexOf(r);
    A.splice(A.indexOf(r), 1);
    A.forEach(function (x) { limpaRef(x.seq, r.uid); (x.anexos || []).forEach(function (a) { if (a.alvo === r.uid) a.alvo = ''; }); });
    A.splice.apply(A, [0, A.length].concat(API.renumerar(A)));
    var viz = o[i + 1] || o[i - 1]; sel = viz && viz !== r ? viz.uid : (A[0] && A[0].uid) || null;
    marcar(); renderLista(); renderForm();
  }
  function limpaRef(o, u) { if (!o || typeof o !== 'object') return; Object.keys(o).forEach(function (k) { if (o[k] === u && (k === 'alvo' || k === 'assoc')) o[k] = ''; else limpaRef(o[k], u); }); }
  window.Folha.addLinha = function () { var n = novaLinha(); A.push(n); sel = n.uid; marcar(); renderLista(); renderForm(); var b = $('#s7Form .tipo-btn'); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } };
  window.Folha.ordenar = function () { A.sort(function (a, b) { return ordNum(a) - ordNum(b); }); marcar(); renderLista(); };
  window.Folha.renumerar = function () { window.Folha.ordenar(); A.forEach(function (r, i) { r.ordem = i + 1; }); marcar(); renderLista(); renderForm(); };

  // ---------------- raias (lanes): renomear, incluir e excluir ----------------
  function nomesRaias() {
    var l = [];
    (D.opcoes.raias || []).concat(ordenadas().map(function (x) { return String(x.responsavel || '').trim(); })).forEach(function (n) { n = String(n || '').trim(); if (n && l.indexOf(n) < 0) l.push(n); });
    return l;
  }
  function regerar() {
    /* diagrama gerado pelo item 4: refaz sozinho; diagrama com ajustes manuais só é marcado como desatualizado */
    return salvar(false).then(function () {
      var q = API.buscar(D.id);
      if (D.temDiagrama && q && q.bpmn_origem !== 'editado') return API.call('gerar', payload()).then(function () { atualizarStatusDiag(false); });
      if (D.temDiagrama) atualizarStatusDiag(true);
    });
  }
  function renomearRaia(velho, novo) {
    novo = String(novo || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!novo || novo === velho) { renderRaias(); return; }
    if (nomesRaias().indexOf(novo) >= 0 && !confirm('Já existe uma raia chamada «' + novo + '». Juntar as duas?')) { renderRaias(); return; }
    A.forEach(function (x) { if (String(x.responsavel || '').trim() === velho) x.responsavel = novo; });
    var rs = (D.opcoes.raias || []).map(function (x) { return x === velho ? novo : x; });
    D.opcoes.raias = rs.filter(function (x, i) { return rs.indexOf(x) === i; });
    D.opcoes.raias_ordem = true;
    marcar(); renderRaias(); renderLista(); renderForm(); regerar();
  }
  function novaRaia(nome) {
    nome = String(nome || '').replace(/\s+/g, ' ').trim().slice(0, 120); if (!nome) return;
    if (nomesRaias().indexOf(nome) < 0) { D.opcoes.raias = (D.opcoes.raias || []).concat([nome]); D.opcoes.raias_ordem = true; marcar(); regerar(); }
    renderRaias(); renderForm();
  }
  function excluirRaia(nome) {
    if (A.some(function (x) { return String(x.responsavel || '').trim() === nome; })) { alert('A raia «' + nome + '» tem atividades. Mude o responsável delas antes de excluir a raia.'); return; }
    D.opcoes.raias = (D.opcoes.raias || []).filter(function (x) { return x !== nome; }); marcar(); renderRaias(); regerar();
  }
  function renderRaias() {
    var box = $('#s4Raias'); if (!box) return; box.innerHTML = '';
    var nomes = nomesRaias();
    box.appendChild(el('div', { class: 'fw-semibold small mb-1', html: '<i class="bi bi-layout-three-columns"></i> Raias (lanes) do processo' }));
    if (!nomes.length) box.appendChild(el('div', { class: 'dica', text: 'As raias aparecem aqui quando o diagrama é criado ou quando você informa o responsável de uma atividade. Digite o nome e clique em Incluir para criar a primeira.' }));
    var linha = el('div', { class: 'd-flex flex-wrap gap-2 align-items-center' });
    nomes.forEach(function (n) {
      var inp = el('input', { type: 'text', class: 'form-control form-control-sm', style: 'width:230px', title: 'Edite o nome e tecle Enter para renomear a raia (vale para todas as atividades dela)' }); inp.value = n;
      inp.addEventListener('change', function () { renomearRaia(n, inp.value); });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
      var qtd = A.filter(function (x) { return String(x.responsavel || '').trim() === n; }).length;
      linha.appendChild(el('div', { class: 'input-group input-group-sm', style: 'width:auto' }, [inp, el('span', { class: 'input-group-text', title: 'Atividades nesta raia', text: String(qtd) }), el('button', { type: 'button', class: 'btn btn-outline-danger', title: 'Excluir a raia (só se estiver vazia)', html: '<i class="bi bi-trash"></i>', onclick: function () { excluirRaia(n); } })]));
    });
    var nv = el('input', { type: 'text', class: 'form-control form-control-sm', style: 'width:200px', placeholder: 'Nova raia…' });
    nv.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); novaRaia(nv.value); } });
    linha.appendChild(el('div', { class: 'input-group input-group-sm', style: 'width:auto' }, [nv, el('button', { type: 'button', class: 'btn btn-outline-success', html: '<i class="bi bi-plus-lg"></i> Incluir', onclick: function () { novaRaia(nv.value); } })]));
    box.appendChild(linha);
    box.appendChild(el('div', { class: 'dica', text: 'No diagrama, dê um duplo clique no nome da raia para renomeá-la.' }));
  }
  window.Folha.raias = renderRaias;

  // ---------------- importar diagrama BPMN (preenche o item 4) ----------------
  window.Folha.importarBpmn = function () { var f = $('#fBpmn'); if (f) f.click(); };
  (function () {
    var f = $('#fBpmn'); if (!f) return;
    f.addEventListener('change', function () {
      var arq = f.files[0]; f.value = ''; if (!arq) return;
      var temDados = A.some(function (x) { return x.tipo || x.atividade || x.descricao; });
      if (temDados && !confirm('Importar «' + arq.name + '» substitui as atividades atuais (item 4) e o diagrama (o desenho original é mantido quando o arquivo o traz). Bandeiras de risco ligadas às atividades antigas ficarão sem vínculo. Continuar?')) return;
      var fr = new FileReader();
      fr.onload = function () {
        salvar(false).then(function () {
          var r;
          try { r = API.acao('importar_bpmn', { id: D.id, xml: String(fr.result) }); } catch (e) { r = { ok: false, erro: MsgErro.texto(e) }; }
          if (!r.ok) { alert('Não foi possível importar: ' + r.erro); return; }
          sujo = false;
          if (r.avisos && r.avisos.length) alert('Diagrama importado: ' + r.n + ' elemento(s), ' + r.raias + ' raia(s).\n\nPontos de atenção:\n- ' + r.avisos.slice(0, 12).join('\n- ') + (r.avisos.length > 12 ? '\n… e mais ' + (r.avisos.length - 12) : ''));
          Common.recarregar();
        });
      };
      fr.readAsText(arq);
    });
  })();

  // ---------------- miniatura do diagrama salvo (seção 7) ----------------
  (function () {
    var pv = $('#prevDiag'); if (!pv) return;
    var q = API.buscar(D.id), svg = q && q.bpmn_svg;
    function mostrar(txt) { var uri = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(String(txt))));
      var img = el('img', { alt: 'Diagrama do processo', style: 'max-width:100%;border:1px solid #ccc;border-radius:4px;background:#fff' }); img.src = uri; pv.appendChild(img); }
    function vazio() { pv.appendChild(el('div', { class: 'small text-muted', text: D.temDiagrama ? 'Abra o diagrama para visualizá-lo e editá-lo.' : 'Ainda não há diagrama. Clique em «Criar diagrama BPMN».' })); }
    /* redesenha a partir do XML atual, com as bandeiras dos riscos identificados na edição do diagrama */
    if (q && q.bpmn_xml && window.BpmnJS) {
      try {
        var tmp = document.createElement('div'); tmp.style.cssText = 'position:absolute;left:-9999px;top:0;width:1600px;height:900px'; document.body.appendChild(tmp);
        var m = new window.BpmnJS({ container: tmp });
        Promise.resolve(m.importXML(q.bpmn_xml)).then(function () {
          try {
            if (m._diagram && m._diagram.setFlags && window.E && window.E.flagsDoProcesso) {
              var mapaF = {};
              window.E.flagsDoProcesso(D.id).forEach(function (f) {
                if (m._diagram.elements && m._diagram.elements[f.elemento]) {
                  var rs = f.riscos || [], tt = rs.map(function (r) { return (r.codigo ? r.codigo + ' — ' : '') + r.nome; }).join('\n');
                  mapaF[f.elemento] = { n: rs.length, titulo: (rs.length ? rs.length + ' risco(s)' : 'Bandeira') + (tt ? '\n' + tt : '') };
                }
              });
              m._diagram.setFlags(mapaF);
            }
          } catch (eF) { /* sem bandeiras */ }
          return m.saveSVG();
        }).then(function (r) { mostrar(r.svg); }).catch(function () { if (svg && String(svg).indexOf('<svg') >= 0) { try { mostrar(svg); } catch (e2) { vazio(); } } else vazio(); })
          .then(function () { try { tmp.remove(); } catch (e3) { /* ok */ } });
        return;
      } catch (e) { /* cai no SVG salvo */ }
    }
    if (!svg || String(svg).indexOf('<svg') < 0) { vazio(); return; }
    try { mostrar(svg); } catch (e) { /* sem miniatura */ }
  })();

  // ---------------- criar / abrir o diagrama BPMN (único caminho de criação) ----------------
  window.Folha.criarDiagrama = function () {
    if (D.temDiagrama) { salvar(false).then(function () { Common.ir('#/diagrama?id=' + D.id); }); return; }
    var btns = document.querySelectorAll('[data-on-click="Folha.criarDiagrama()"]'); btns.forEach(function (b) { b.disabled = true; });
    API.call('gerar', payload()).then(function (r) {
      btns.forEach(function (b) { b.disabled = false; });
      if (!r.ok) { alert('Erro: ' + r.erro); return; }
      sujo = false; D.temDiagrama = true; Common.ir('#/diagrama?id=' + D.id);
    }).catch(function () { btns.forEach(function (b) { b.disabled = false; }); alert('Erro ao criar o diagrama. Tente novamente.'); });
  };
  // ---------------- gerar diagrama (uso interno) ----------------
  window.Folha.gerar = function () {
    var btns = document.querySelectorAll('[data-on-click="Folha.gerar()"]'); btns.forEach(function (b) { b.disabled = true; });
    API.call('gerar', payload())
      .then(function (r) {
        btns.forEach(function (b) { b.disabled = false; });
        if (!r.ok) { alert('Erro: ' + r.erro); return; }
        sujo = false; D.temDiagrama = true; $('#status').textContent = 'Salvo ✓'; atualizarStatusDiag(false);
        $('#btnVer').classList.remove('disabled');
        if (r.avisos && r.avisos.length) {
          var ul = $('#avLista'); ul.innerHTML = ''; r.avisos.forEach(function (t) { ul.appendChild(el('li', { text: t })); });
          $('#avAbrir').href = '#/diagrama?id=' + D.id; new bootstrap.Modal($('#mAvisos')).show();
        } else { Common.ir('#/diagrama?id=' + D.id); }
      }).catch(function (e) { btns.forEach(function (b) { b.disabled = false; }); alert('Erro ao gerar o diagrama. Tente novamente.'); });
  };

  renderLista(); renderForm(); renderRaias();
  });
})();
