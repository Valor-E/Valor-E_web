/* bpmnimp.js — lê um arquivo BPMN 2.0 e o converte nas linhas do item de atividades da Folha de Dados.
 * O diagrama é então REDESENHADO no formato do Valor-E (raias, sequência, SIM/NÃO), com os mesmos recursos de um diagrama criado pela folha.
 * Entrada: texto XML. Saída: { nome, linhas, raias, avisos }. Não executa nada do arquivo: só lê elementos e atributos. */
(function (w) {
  'use strict';
  var TAREFAS = { task: 'Task', userTask: 'UserTask', manualTask: 'ManualTask', serviceTask: 'ServiceTask', scriptTask: 'ScriptTask', businessRuleTask: 'BusinessRuleTask', sendTask: 'SendTask', receiveTask: 'ReceiveTask', subProcess: 'SubProcess', callActivity: 'CallActivity', adHocSubProcess: 'AdHocSubProcess', transaction: 'Transaction' };
  var GATEWAYS = { exclusiveGateway: 'ExclusiveGateway', parallelGateway: 'ParallelGateway', inclusiveGateway: 'InclusiveGateway', eventBasedGateway: 'EventBasedGateway', complexGateway: 'ComplexGateway' };
  var EVENTOS = { startEvent: 1, endEvent: 1, intermediateCatchEvent: 1, intermediateThrowEvent: 1 };
  var DEF = { messageEventDefinition: 'message', timerEventDefinition: 'timer', conditionalEventDefinition: 'conditional', signalEventDefinition: 'signal', linkEventDefinition: 'link', escalationEventDefinition: 'escalation', errorEventDefinition: 'error', cancelEventDefinition: 'cancel', compensateEventDefinition: 'compensation', terminateEventDefinition: 'terminate' };

  function ln(e) { return e.localName || String(e.nodeName).replace(/^.*:/, ''); }
  function filhos(e, nome) { var r = []; for (var c = e.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && (!nome || ln(c) === nome)) r.push(c); return r; }
  function desc(e, nome) { var r = []; (function p(x) { for (var c = x.firstChild; c; c = c.nextSibling) if (c.nodeType === 1) { if (ln(c) === nome) r.push(c); p(c); } })(e); return r; }
  function txt(s) { return String(s || '').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, ''); }
  function doc(e) { var d = filhos(e, 'documentation')[0]; return d ? String(d.textContent || '').replace(/^\s+|\s+$/g, '') : ''; }

  /** Padroniza os identificadores do arquivo importado para o esquema do Valor-E (Activity_/Gateway_/Event_<uid>, Flow_n, Lane_n),
   *  de modo que o diagrama importado se comporte como um diagrama criado no Valor-E (menu de contexto, inserções, anexos, bandeiras). */
  function padronizar(d, nos, raias) {
    var mapa = {}, usados = {}, raiz = d.documentElement, todos = [];
    (function p(x) { todos.push(x); for (var c = x.firstChild; c; c = c.nextSibling) if (c.nodeType === 1) p(c); })(raiz);
    todos.forEach(function (e) { var i = e.getAttribute && e.getAttribute('id'); if (i) usados[i] = 1; });
    function pôr(velho, novo) { if (!velho || mapa[velho] || usados[novo]) return; mapa[velho] = novo; usados[novo] = 1; }
    nos.forEach(function (n) { if (n.uid) pôr(n.id, (n.cat === 'evento' ? 'Event_' : (n.cat === 'gateway' ? 'Gateway_' : 'Activity_')) + n.uid); });
    var k = 0; desc(raiz, 'sequenceFlow').forEach(function (f) { var id = f.getAttribute('id'); if (!id) return; do { k++; } while (usados['Flow_' + k]); pôr(id, 'Flow_' + k); });
    var vistas = {}; desc(raiz, 'lane').forEach(function (l) { var id = l.getAttribute('id'), ix = raias.indexOf(txt(l.getAttribute('name'))); if (id && ix >= 0 && !vistas[ix]) { vistas[ix] = 1; pôr(id, 'Lane_' + (ix + 1)); } });
    var pa = desc(raiz, 'participant'), co = desc(raiz, 'collaboration');
    if (pa.length === 1) pôr(pa[0].getAttribute('id'), 'Participant_1');
    if (co.length === 1) pôr(co[0].getAttribute('id'), 'Collaboration_1');
    var ATR = ['id', 'sourceRef', 'targetRef', 'bpmnElement', 'default', 'attachedToRef', 'processRef'], TXT = { incoming: 1, outgoing: 1, flowNodeRef: 1, sourceRef: 1, targetRef: 1 };
    todos.forEach(function (e) {
      ATR.forEach(function (a) { var v = e.getAttribute(a); if (v && mapa[v]) e.setAttribute(a, mapa[v]); });
      if (TXT[ln(e)] && !e.firstElementChild) { var t = txt(e.textContent); if (mapa[t]) e.textContent = mapa[t]; }
    });
    return new XMLSerializer().serializeToString(d);
  }

  function ler(xml) {
    var avisos = [];
    xml = String(xml || '');
    if (!/<(\w+:)?definitions\b/.test(xml)) throw new Error('O arquivo não parece ser um diagrama BPMN 2.0 (elemento definitions não encontrado).');
    var d = new DOMParser().parseFromString(xml, 'application/xml');
    if (!d.documentElement || d.getElementsByTagName('parsererror').length) throw new Error('O arquivo não é um XML válido.');
    var procs = desc(d.documentElement, 'process').filter(function (p) { return !p.parentNode || ln(p.parentNode) === 'definitions'; });
    if (!procs.length) throw new Error('O arquivo não tem um processo BPMN (elemento process).');
    // processo principal = o que tem mais elementos de fluxo
    function nFluxo(p) { return filhos(p).filter(function (c) { var n = ln(c); return TAREFAS[n] || GATEWAYS[n] || EVENTOS[n]; }).length; }
    procs.sort(function (a, b) { return nFluxo(b) - nFluxo(a); });
    var proc = procs[0], nomeProc = txt(proc.getAttribute('name'));
    if (procs.length > 1) avisos.push('O arquivo tem ' + procs.length + ' processos (participantes); foi importado o principal («' + (nomeProc || proc.getAttribute('id') || '?') + '»). Os demais foram ignorados.');
    if (!nomeProc) { var part = desc(d.documentElement, 'participant').filter(function (x) { return x.getAttribute('processRef') === proc.getAttribute('id'); })[0]; if (part) nomeProc = txt(part.getAttribute('name')); }

    // ---- nós ----
    var nos = [], porId = {}, ign = 0;
    filhos(proc).forEach(function (c) {
      var n = ln(c), id = c.getAttribute('id'); if (!id) return;
      var tipo = null, cat = null;
      if (TAREFAS[n]) { tipo = 'bpmn:' + TAREFAS[n]; cat = 'tarefa'; }
      else if (GATEWAYS[n]) { tipo = 'bpmn:' + GATEWAYS[n]; cat = 'gateway'; }
      else if (EVENTOS[n]) {
        cat = 'evento';
        var def = null; filhos(c).forEach(function (x) { var k = ln(x); if (DEF[k]) def = DEF[k]; });
        if (n === 'startEvent') tipo = def && w.Bpmn.tipos['bpmn:StartEvent_' + def] ? 'bpmn:StartEvent_' + def : 'bpmn:StartEvent';
        else if (n === 'endEvent') tipo = def && w.Bpmn.tipos['bpmn:EndEvent_' + def] ? 'bpmn:EndEvent_' + def : 'bpmn:EndEvent';
        else if (n === 'intermediateCatchEvent') tipo = def === 'message' ? 'bpmn:MessageEvent' : (def === 'timer' ? 'bpmn:TimerEvent' : (def && w.Bpmn.tipos['bpmn:IntermediateCatchEvent_' + def] ? 'bpmn:IntermediateCatchEvent_' + def : 'bpmn:MessageEvent'));
        else tipo = def && w.Bpmn.tipos['bpmn:IntermediateThrowEvent_' + def] ? 'bpmn:IntermediateThrowEvent_' + def : 'bpmn:IntermediateThrowEvent';
      } else { if (n === 'boundaryEvent') avisos.push('Evento de borda «' + (txt(c.getAttribute('name')) || id) + '» não é suportado no formulário — ignorado.'); return; }
      if (!w.Bpmn.tipos[tipo]) tipo = cat === 'gateway' ? 'bpmn:ExclusiveGateway' : (cat === 'evento' ? 'bpmn:IntermediateThrowEvent' : 'bpmn:Task');
      var no = { id: id, tipo: tipo, cat: cat, nome: txt(c.getAttribute('name')), doc: doc(c), saem: [], entram: [], lane: '', uid: '', def: c.getAttribute('default') || '' };
      nos.push(no); porId[id] = no;
    });
    if (!nos.length) return { nome: nomeProc, linhas: [], raias: [], avisos: avisos };

    // ---- diagrama original (BPMNDI): posições dos elementos ----
    var bnd = {}, nBnd = 0;
    desc(d.documentElement, 'BPMNShape').forEach(function (sh) {
      var be = sh.getAttribute('bpmnElement'), b = filhos(sh, 'Bounds')[0]; if (!be || !b) return;
      var x = parseFloat(b.getAttribute('x')), y = parseFloat(b.getAttribute('y')), wd = parseFloat(b.getAttribute('width')), ht = parseFloat(b.getAttribute('height'));
      if (isFinite(x) && isFinite(y) && isFinite(wd) && isFinite(ht)) bnd[be] = { x: x, y: y, w: wd, h: ht };
    });
    nos.forEach(function (n) { if (bnd[n.id]) { n.b = bnd[n.id]; nBnd++; } });
    var temDI = nBnd >= Math.max(2, Math.ceil(nos.length * 0.6));

    // ---- fluxos ----
    filhos(proc, 'sequenceFlow').forEach(function (f) {
      var a = porId[f.getAttribute('sourceRef')], b = porId[f.getAttribute('targetRef')];
      if (!a || !b) { ign++; return; }
      var fl = { id: f.getAttribute('id') || '', a: a, b: b, nome: txt(f.getAttribute('name')) };
      a.saem.push(fl); b.entram.push(fl);
    });
    if (ign) avisos.push(ign + ' conexão(ões) ligada(s) a elementos não importados foram ignoradas.');

    // ---- raias ----
    var raias = [];
    desc(proc, 'lane').forEach(function (l) {
      var nm = txt(l.getAttribute('name')); if (nm === '' && !filhos(l, 'flowNodeRef').length) return;
      if (nm === '') nm = 'Raia ' + (raias.length + 1);
      if (raias.indexOf(nm) < 0) raias.push(nm);
      filhos(l, 'flowNodeRef').forEach(function (r) { var n = porId[txt(r.textContent)]; if (n && !n.lane) n.lane = nm; });
    });
    if (temDI) {   // ferramentas que não listam flowNodeRef: a raia é a que contém o centro do elemento
      var lb = []; desc(proc, 'lane').forEach(function (l) { var nm = txt(l.getAttribute('name')), b = bnd[l.getAttribute('id')]; if (b && nm) lb.push({ nm: nm, b: b }); });
      nos.forEach(function (n) { if (n.lane || !n.b) return; var cx = n.b.x + n.b.w / 2, cy = n.b.y + n.b.h / 2; lb.forEach(function (l) { if (cx >= l.b.x && cx <= l.b.x + l.b.w && cy >= l.b.y && cy <= l.b.y + l.b.h) n.lane = l.nm; }); });
      lb.sort(function (a, b) { return a.b.y - b.b.y; }); var ordem = []; lb.forEach(function (l) { if (ordem.indexOf(l.nm) < 0) ordem.push(l.nm); });
      if (ordem.length && ordem.length >= raias.length) raias = ordem;
    }
    var semRaia = nos.filter(function (n) { return !n.lane; });
    if (raias.length && semRaia.length) { avisos.push(semRaia.length + ' elemento(s) sem raia no arquivo foram colocados na raia «' + raias[0] + '».'); semRaia.forEach(function (n) { n.lane = raias[0]; }); }
    if (!raias.length) {
      var pn = nomeProc || 'Raia 1'; raias.push(pn); nos.forEach(function (n) { n.lane = pn; });
    }

    // ---- ordem (topológica, sem os retornos) ----
    var visit = {}, pilha = {}, pos = [];
    function dfs(n) {
      visit[n.id] = 1; pilha[n.id] = 1;
      for (var i = n.saem.length - 1; i >= 0; i--) { var t = n.saem[i].b; if (!visit[t.id]) dfs(t); }
      pilha[n.id] = 0; pos.push(n);
    }
    var iniciais = nos.filter(function (n) { return n.tipo.indexOf('bpmn:StartEvent') === 0; });
    if (!iniciais.length) iniciais = nos.filter(function (n) { return !n.entram.length; });
    iniciais.slice().reverse().forEach(function (n) { if (!visit[n.id]) dfs(n); });
    var ordenados = pos.reverse();
    if (temDI) {   // ordem de leitura = da esquerda para a direita (e de cima para baixo), como no desenho original
      ordenados = nos.slice().sort(function (a, b) { var ax = a.b ? a.b.x + a.b.w / 2 : 1e9, bx = b.b ? b.b.x + b.b.w / 2 : 1e9; if (Math.abs(ax - bx) > 20) return ax - bx; return (a.b ? a.b.y : 0) - (b.b ? b.b.y : 0); });
      ordenados.forEach(function (n) { visit[n.id] = 1; });
    }
    nos.forEach(function (n) { if (!visit[n.id]) { ordenados.push(n); avisos.push('«' + (n.nome || n.id) + '» não está ligado ao início do processo — colocado no fim da lista.'); } });
    ordenados.forEach(function (n, i) { n.i = i; n.uid = w.API.novoUid(); });

    // ---- linhas ----
    var SIM = /^(sim|s|yes|y|true|aprovad|ok|conforme|procede|deferid)/i, NAO = /^(n[aã]o|n|no|false|reprovad|indeferid|n[aã]o conforme)/i;
    var linhas = ordenados.map(function (n, i) {
      var seq = {}, saem = n.saem.slice();
      var avanca = saem.filter(function (f) { return f.b.i > n.i; });
      function alvoDe(f) { return { alvo: f.b.uid, via: 'fluxo', nome: '' }; }
      if (n.cat === 'gateway') {
        var entradas = n.entram.length;
        if (saem.length >= 2 && n.tipo === 'bpmn:ExclusiveGateway') {
          var sim = null, nao = null;
          saem.forEach(function (f) { if (!sim && f.nome && SIM.test(f.nome)) sim = f; else if (!nao && f.nome && NAO.test(f.nome)) nao = f; });
          if (!sim) sim = saem.filter(function (f) { return f !== nao; })[0];
          if (!nao) nao = saem.filter(function (f) { return f !== sim; })[0];
          seq.modo = 'divergente'; seq.sim = alvoDe(sim); seq.nao = alvoDe(nao); seq.sim.extras = []; seq.nao.extras = [];
          if (saem.length > 2) avisos.push('A decisão «' + (n.nome || n.id) + '» tem ' + saem.length + ' saídas; o formulário mantém duas (SIM e NÃO). As demais foram descartadas — use um gateway paralelo/inclusivo se precisar de mais ramos.');
          if (sim.b.i <= n.i) { avisos.push('Decisão «' + (n.nome || n.id) + '»: o ramo SIM volta a uma atividade anterior — ajustado para o fluxo à frente quando possível.'); }
        } else if (saem.length >= 2) {
          seq.modo = 'divergente'; seq.ramos = saem.map(function (f) { return { alvo: f.b.uid, rotulo: f.nome, via: 'fluxo', nome: '', padrao: !!(n.def && f.id === n.def) }; });
        } else {
          seq.modo = 'convergente'; if (!saem.length) seq.proxima = { alvo: '', via: 'fluxo', nome: '', sem: true }; else if (saem[0].b.i !== n.i + 1) seq.proxima = alvoDe(saem[0]);
        }
        if (entradas >= 2 && saem.length >= 2) avisos.push('O gateway «' + (n.nome || n.id) + '» reúne e divide caminhos ao mesmo tempo; foi tratado como divisão.');
      } else if (n.tipo.indexOf('bpmn:EndEvent') !== 0) {
        if (saem.length) { if (saem[0].b.i !== n.i + 1) seq.proxima = alvoDe(saem[0]); } else seq.proxima = { alvo: '', via: 'fluxo', nome: '', sem: true };
        if (saem.length > 1) avisos.push('«' + (n.nome || n.id) + '» tem ' + saem.length + ' saídas sem gateway; foi mantida só a primeira. Insira um gateway no diagrama para dividir o fluxo.');
      }
      if (avanca.length !== saem.length && n.cat !== 'gateway' && saem.length) avisos.push('«' + (n.nome || n.id) + '» volta a uma etapa anterior: o retorno aparece como mensagem, sem linha de conexão (padrão do Valor-E).');
      return { uid: n.uid, tipo: n.tipo, ordem: i + 1, entrada: '', atividade: n.nome, descricao: n.doc, saida: '', responsavel: n.lane, sistema: '', seq: seq, anexos: [] };
    });

    // ---- anexos: objetos de dados, repositórios e anotações associados ----
    var arte = {};
    ['dataObjectReference', 'dataStoreReference', 'textAnnotation'].forEach(function (k) {
      desc(proc, k).forEach(function (e) { var id = e.getAttribute('id'); if (id) arte[id] = { k: k, nome: k === 'textAnnotation' ? txt((filhos(e, 'text')[0] || {}).textContent) : txt(e.getAttribute('name')) }; });
    });
    var linhaDe = {}; nos.forEach(function (n, k) { linhaDe[n.id] = linhas[n.i]; });
    function anexa(id, a, dir) { var l = linhaDe[id], x = arte[a]; if (!l || !x) return; var kind = x.k === 'dataStoreReference' ? 'sistema' : (x.k === 'textAnnotation' ? 'anotacao' : 'dados'); l.anexos.push({ kind: kind, direcao: dir, nome: x.nome || (kind === 'sistema' ? 'Sistema' : (kind === 'anotacao' ? 'Anotação' : 'Documento')), alvo: '' }); }
    desc(proc, 'dataInputAssociation').forEach(function (e) { var pai = e.parentNode, s = filhos(e, 'sourceRef')[0]; if (pai && s) anexa(pai.getAttribute('id'), txt(s.textContent), 'entrada'); });
    desc(proc, 'dataOutputAssociation').forEach(function (e) { var pai = e.parentNode, t = filhos(e, 'targetRef')[0]; if (pai && t) anexa(pai.getAttribute('id'), txt(t.textContent), 'saida'); });
    desc(proc, 'association').forEach(function (e) { var a = e.getAttribute('sourceRef'), b = e.getAttribute('targetRef'); if (arte[b] && linhaDe[a]) anexa(a, b, 'saida'); else if (arte[a] && linhaDe[b]) anexa(b, a, 'saida'); });
    var nMsg = desc(d.documentElement, 'messageFlow').length;
    if (nMsg) avisos.push(nMsg + ' fluxo(s) de mensagem entre participantes não foram importados (use "Anexar processo externo" no diagrama).');

    return { nome: nomeProc, linhas: linhas, raias: raias, temDI: temDI, xml: temDI ? padronizar(d, nos, raias).replace(/<!DOCTYPE[^>]*>/gi, '').replace(/<!ENTITY[^>]*>/gi, '') : '', avisos: avisos.filter(function (t, k, a) { return a.indexOf(t) === k; }) };
  }
  w.BpmnImp = { ler: ler };
})(window);
