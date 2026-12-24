/* folhaimp.js — importação tolerante da Folha de Dados.
 * Lê XML/JSON exportados pelo Valor-E (de qualquer versão, com campos a mais ou a menos), o Word (.docx) do modelo de folha de dados
 * e arquivos BPMN 2.0 (.bpmn). O que tem lugar no formulário vai para o campo certo; o que não tem é ignorado (ou preservado no JSON). Tudo local. */
(function (w) {
  'use strict';
  function norm(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/^\s+|\s+$/g, ''); }
  function semModelo(v) { v = String(v || '').replace(/^\s+|\s+$/g, ''); return (/^\[.*\]$/.test(v) || v === '—' || v === '-') ? '' : v; }

  // rótulo (normalizado) → campo da folha
  var ROT = [
    [/^nome do processo/, 'nome'], [/^(codigo|id)\b/, 'codigo'], [/^versao/, 'versao_data'], [/^(macroprocesso|macro processo|area)/, 'area'],
    [/^dono do processo|^process owner|^gestor do processo/, 'dono'], [/^analista/, 'analista'],
    [/^objetivo/, 'objetivo'], [/^evento de inicio|^start event|^inicio\b/, 'escopo_inicio'], [/^evento de fim|^end event|^fim\b/, 'escopo_fim'], [/^escopo|^limites|^campo de aplicacao/, 'escopo'],
    [/^fornecedores|^suppliers/, 'sipoc_fornecedores'], [/^entradas|^inputs/, 'sipoc_entradas'], [/^saidas|^outputs/, 'sipoc_saidas'], [/^clientes|^customers/, 'sipoc_clientes'],
    [/^tempo medio|^lead time|^sla/, 'lead_time'], [/^indicadores|^kpis?/, 'kpis']
  ];
  function campoDe(rot) { var n = norm(rot); for (var i = 0; i < ROT.length; i++) if (ROT[i][0].test(n)) return ROT[i][1]; return null; }

  // texto do tipo BPMN → tipo interno
  function tipoDe(t) {
    var n = norm(t); if (!n) return 'bpmn:Task';
    var achou = null;
    Object.keys(w.BPMN_ROTULO || {}).forEach(function (k) { if (norm(w.BPMN_ROTULO[k]) === n) achou = k; });
    if (achou) return achou;
    if (/gateway|decisao|porta/.test(n)) return /paralelo|parallel/.test(n) ? 'bpmn:ParallelGateway' : (/inclusiv/.test(n) ? 'bpmn:InclusiveGateway' : (/evento/.test(n) ? 'bpmn:EventBasedGateway' : 'bpmn:ExclusiveGateway'));
    if (/evento|event/.test(n)) return /inicio|start/.test(n) ? 'bpmn:StartEvent' : (/fim|end/.test(n) ? 'bpmn:EndEvent' : (/mensagem|message/.test(n) ? 'bpmn:MessageEvent' : (/tempo|timer/.test(n) ? 'bpmn:TimerEvent' : 'bpmn:IntermediateThrowEvent')));
    if (/^inicio$|^start$/.test(n)) return 'bpmn:StartEvent'; if (/^fim$|^end$/.test(n)) return 'bpmn:EndEvent';
    if (/usuario|user/.test(n)) return 'bpmn:UserTask'; if (/manual/.test(n)) return 'bpmn:ManualTask'; if (/servico|service/.test(n)) return 'bpmn:ServiceTask';
    if (/envio|send/.test(n)) return 'bpmn:SendTask'; if (/recebimento|receive/.test(n)) return 'bpmn:ReceiveTask'; if (/script/.test(n)) return 'bpmn:ScriptTask';
    if (/regra|rule/.test(n)) return 'bpmn:BusinessRuleTask'; if (/subprocesso|sub process/.test(n)) return 'bpmn:SubProcess';
    return 'bpmn:Task';
  }

  // ---------- Word (.docx) ----------
  function textoCelula(tc) {
    var ps = tc.getElementsByTagNameNS('*', 'p'), o = [];
    for (var i = 0; i < ps.length; i++) {
      var ts = ps[i].getElementsByTagNameNS('*', 't'), l = '';
      for (var k = 0; k < ts.length; k++) l += ts[k].textContent;
      if (l !== '' || ps.length === 1) o.push(l);
    }
    return o.join('\n').replace(/^\s+|\s+$/g, '');
  }
  /** Lê uma entrada de um .zip (docx) sem biblioteca: diretório central + DecompressionStream('deflate-raw'). */
  function lerZip(buf, nome) {
    var u = new Uint8Array(buf), dv = new DataView(buf), i, fim = -1;
    for (i = u.length - 22; i >= Math.max(0, u.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { fim = i; break; }
    if (fim < 0) return Promise.reject(new Error('O arquivo não é um .docx válido.'));
    var n = dv.getUint16(fim + 10, true), p = dv.getUint32(fim + 16, true);
    for (i = 0; i < n; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      var met = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      var nm = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl));
      if (nm === nome) {
        var lnl = dv.getUint16(off + 26, true), lel = dv.getUint16(off + 28, true), ini = off + 30 + lnl + lel, dados = u.subarray(ini, ini + csz);
        if (met === 0) return Promise.resolve(new TextDecoder().decode(dados));
        if (met !== 8 || typeof DecompressionStream === 'undefined') return Promise.reject(new Error('Este ambiente não consegue abrir o .docx. Exporte a folha em XML.'));
        var ds = new DecompressionStream('deflate-raw'), wr = ds.writable.getWriter(); wr.write(dados); wr.close();
        return new Response(ds.readable).arrayBuffer().then(function (ab) { return new TextDecoder().decode(ab); });
      }
      p += 46 + nl + el + cl;
    }
    return Promise.resolve(null);
  }
  function lerDocx(buf) {
    return lerZip(buf, 'word/document.xml').then(function (xml) {
      if (xml === null) throw new Error('O arquivo não é um documento Word válido.');
      return xml;
    }).then(function (xml) {
      var d = new DOMParser().parseFromString(xml, 'application/xml');
      if (d.getElementsByTagName('parsererror').length) throw new Error('Não foi possível ler o conteúdo do documento Word.');
      var tabelas = d.getElementsByTagNameNS('*', 'tbl'), folha = {}, ativ = [], raias = [], nome = '', area = '', n = 0;
      function cab(tr) { var tcs = tr.getElementsByTagNameNS('*', 'tc'), o = []; for (var i = 0; i < tcs.length; i++) o.push(textoCelula(tcs[i])); return o; }
      for (var t = 0; t < tabelas.length; t++) {
        var tb = tabelas[t], trs = []; for (var c = tb.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && (c.localName || '') === 'tr') trs.push(c);
        if (!trs.length) continue;
        var h0 = cab(trs[0]), h0n = h0.map(norm);
        var iNome = -1, iTipo = -1, iResp = -1, iDesc = -1, iSis = -1, iId = -1;
        h0n.forEach(function (x, k) {
          if (/^id\b/.test(x)) iId = k; else if (/^nome|^tarefa|^atividade/.test(x)) iNome = k; else if (/^tipo/.test(x)) iTipo = k; else if (/^responsavel|^raia|^lane/.test(x)) iResp = k;
          else if (/^descricao|^regra/.test(x)) iDesc = k; else if (/^sistema/.test(x)) iSis = k;
        });
        if (iNome >= 0 && (iTipo >= 0 || iResp >= 0)) {   // tabela de atividades
          for (var r = 1; r < trs.length; r++) {
            var cs = cab(trs[r]), g = function (k) { return k >= 0 ? semModelo(cs[k]) : ''; };
            if (!g(iNome) && !g(iDesc)) continue;
            var resp = g(iResp); if (resp && raias.indexOf(resp) < 0) raias.push(resp);
            ativ.push({ uid: w.API.novoUid(), tipo: tipoDe(g(iTipo)), ordem: ++n, entrada: '', atividade: g(iNome), descricao: g(iDesc), saida: '', responsavel: resp, sistema: g(iSis).replace(/^—$/, ''), seq: {}, anexos: [], _id: g(iId) });
          }
          continue;
        }
        trs.forEach(function (tr) {   // tabelas de 2 colunas: rótulo | valor
          var cs = cab(tr); if (cs.length < 2) return;
          var k = campoDe(cs[0]); if (!k) return;
          var v = semModelo(cs.slice(1).join('\n')); if (!v) return;
          if (k === 'nome') nome = nome || v; else if (k === 'area') area = area || v; else if (!folha[k]) folha[k] = v;
        });
      }
      // gateways exclusivos: o SIM segue para a linha seguinte; o NÃO é definido no diagrama
      ativ.forEach(function (a, i) { if (a.tipo === 'bpmn:ExclusiveGateway' && ativ[i + 1]) a.seq = { modo: 'divergente', sim: { alvo: ativ[i + 1].uid, via: 'fluxo', nome: '', extras: [] }, nao: { alvo: '', via: 'fluxo', nome: '', extras: [] } }; delete a._id; });
      var avisos = [];
      if (!Object.keys(folha).length && !ativ.length && !nome) avisos.push('Nenhum campo do modelo de folha de dados foi encontrado no documento.');
      if (ativ.some(function (a) { return a.tipo === 'bpmn:ExclusiveGateway'; })) avisos.push('Decisões: o caminho SIM foi ligado à linha seguinte; defina o NÃO no diagrama.');
      return { nome: nome, area: area, folha: folha, atividades: ativ, opcoes: { raias: raias, raias_ordem: raias.length > 0, auto_inicio_fim: true }, avisos: avisos };
    });
  }

  // ---------- JSON ----------
  function lerJson(txt) {
    var o; try { o = JSON.parse(txt); } catch (e) { throw new Error('O arquivo não é um JSON válido.'); }
    if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('JSON não reconhecido como Folha de Dados.');
    var temEstrutura = o.folha || o.atividades || o.opcoes;
    if (temEstrutura) return { nome: o.nome || '', folha: o.folha || {}, atividades: Array.isArray(o.atividades) ? o.atividades : [], opcoes: o.opcoes || {}, avisos: [] };
    var f = {}, nome = o.nome || o.name || ''; Object.keys(o).forEach(function (k) { if (typeof o[k] === 'string' || Array.isArray(o[k])) f[k] = o[k]; });
    return { nome: nome, folha: f, atividades: [], opcoes: {}, avisos: ['O JSON não tem a estrutura da folha; os campos reconhecidos foram aproveitados.'] };
  }

  /** Lê um File e devolve Promise<{nome, area, folha, atividades, opcoes, avisos}>. */
  function lerArquivo(arq) {
    var ext = (String(arq.name || '').split('.').pop() || '').toLowerCase();
    function texto() { return new Promise(function (ok, no) { var fr = new FileReader(); fr.onload = function () { ok(String(fr.result)); }; fr.onerror = function () { no(new Error('Não foi possível ler o arquivo.')); }; fr.readAsText(arq); }); }
    if (ext === 'docx') return new Promise(function (ok, no) { var fr = new FileReader(); fr.onload = function () { lerDocx(fr.result).then(ok, no); }; fr.onerror = function () { no(new Error('Não foi possível ler o arquivo.')); }; fr.readAsArrayBuffer(arq); });
    if (ext === 'json') return texto().then(lerJson);
    return texto().then(function (t) {
      if (/<(\w+:)?definitions\b/.test(t)) {   // BPMN 2.0: cria o processo com as atividades do diagrama
        var im = w.BpmnImp.ler(t);
        var nome = im.nome || String(arq.name || '').replace(/\.[^.]+$/, '') || 'Processo importado';
        return { nome: nome, folha: {}, atividades: im.linhas, opcoes: { raias: im.raias, raias_ordem: true, auto_inicio_fim: true }, avisos: im.avisos };
      }
      var o = w.FolhaXml.deXml(t);
      return { nome: o.nome, folha: o.folha, atividades: o.atividades, opcoes: o.opcoes, avisos: [] };
    });
  }
  /** Reconhece, pelo conteúdo, uma Folha de Dados (XML/JSON do Valor-E) ou um diagrama BPMN 2.0. */
  function ehFolha(txt) {
    var t = String(txt || '').replace(/^\uFEFF/, '').replace(/^\s+/, '');
    if (t.charAt(0) === '<') return /<(\w+:)?definitions\b/.test(t.slice(0, 20000)) || /<folhaDeDados\b/.test(t.slice(0, 2000));
    return /"formato"\s*:\s*"folha-bpmn"/.test(t.slice(0, 2000));
  }
  /** Importação genérica (Exportar/importar tudo, Riscos): cria o processo a partir da folha ou do BPMN e abre a folha. */
  function importarGenerico(arq) {
    return lerArquivo(arq).then(function (dados) {
      var r = w.API.acao('importar_folha', { dados: dados });
      if (!r.ok) throw new Error(r.erro || 'Não foi possível importar a folha.');
      var av = (dados.avisos || []).concat(r.avisos || []);
      if (av.length) w.alert('Importado com avisos:\n- ' + av.slice(0, 12).join('\n- '));
      return r.id;
    });
  }
  w.FolhaImp = { lerArquivo: lerArquivo, tipoDe: tipoDe, campoDe: campoDe, ehFolha: ehFolha, importarGenerico: importarGenerico };
})(window);
