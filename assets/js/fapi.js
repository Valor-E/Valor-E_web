/* fapi.js — regras da Folha de dados dentro do AXIA: o 'processo' do Folha é um processo de origem 'folha'. */
(function (w) {
  'use strict';
  var API = w.API = {};

  /** Modelo da Folha de Dados do Processo (BPMN): 1 Identificação · 2 Escopo e objetivo · 3 SIPOC · 4 Atividades · 5 Regras e exceções · 6 KPIs e SLAs · 7 Diagrama. */
  API.folhaPadrao = function () {
    return {
      codigo: '', versao_data: '', dono: '', analista: '',
      objetivo: '', escopo_inicio: '', escopo_fim: '', escopo: '',
      sipoc_fornecedores: '', sipoc_entradas: '', sipoc_saidas: '', sipoc_clientes: '',
      lead_time: '', kpis: ''
    };
  };
  var TXT = function (v) { return (v === null || v === undefined) ? '' : String(v); };
  var SEMTAG = function (v) { return TXT(v).replace(/<\/(p|li|div|h\d)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\n{2,}/g, '\n').replace(/^\s+|\s+$/g, ''); };
  function juntaCol(lista, ch) { return (Array.isArray(lista) ? lista : []).map(function (x) { return x && typeof x === 'object' ? SEMTAG(x[ch]) : ''; }).filter(function (t) { return t !== ''; }).join('\n'); }
  /** Encaixa uma folha de qualquer versão/origem (campos a mais ou a menos) no modelo atual, sem perder o que já está preenchido.
   *  Aceita os nomes antigos (fornecedores/clientes em tabela, indicadores, gestor…) e chaves alternativas em português ou inglês. */
  API.migrarFolha = function (f) {
    f = (f && typeof f === 'object' && !Array.isArray(f)) ? f : {};
    var d = API.folhaPadrao(), k, o = {};
    Object.keys(f).forEach(function (c) { o[c] = f[c]; });
    var ALIAS = { codigo: ['id', 'codigo_id', 'cod', 'code'], versao_data: ['versao', 'versao_e_data', 'version'], dono: ['process_owner', 'dono_do_processo', 'owner', 'gestor_do_processo'], analista: ['analista_de_processos', 'analyst'],
      objetivo: ['objective', 'finalidade'], escopo_inicio: ['evento_inicio', 'evento_de_inicio', 'start_event', 'inicio'], escopo_fim: ['evento_fim', 'evento_de_fim', 'end_event', 'fim'], escopo: ['limites', 'escopo_limites', 'scope'],
      sipoc_fornecedores: ['fornecedores_txt', 'suppliers'], sipoc_entradas: ['entradas', 'inputs'], sipoc_saidas: ['saidas', 'outputs'], sipoc_clientes: ['clientes_txt', 'customers'],
      lead_time: ['tempo_medio', 'tempo_medio_de_execucao', 'sla'], kpis: ['indicadores_txt', 'indicadores_kpi'] };
    for (k in d) {
      var v = o[k];
      if (typeof v !== 'string' || v === '') { v = ''; (ALIAS[k] || []).forEach(function (a) { if (v === '' && typeof o[a] === 'string' && o[a] !== '') v = o[a]; }); }
      d[k] = TXT(v);
    }
    // modelo anterior (13 seções): reaproveita o que tem equivalente no modelo novo
    if (d.dono === '' && Array.isArray(o.gestor) && o.gestor.length) d.dono = TXT(o.gestor[0]);
    if (d.analista === '' && typeof o.elaboracao === 'string') d.analista = SEMTAG(o.elaboracao);
    if (d.versao_data === '' && Array.isArray(o.alteracoes) && o.alteracoes.length) { var ult = o.alteracoes[o.alteracoes.length - 1]; if (ult && ult.versao && !/^Versão 00\.?$/.test(ult.versao)) d.versao_data = TXT(ult.versao); }
    if (d.sipoc_fornecedores === '') d.sipoc_fornecedores = juntaCol(o.fornecedores, 'area');
    if (d.sipoc_entradas === '' && Array.isArray(o.fornecedores)) d.sipoc_entradas = juntaCol(o.fornecedores, 'entradas');
    if (d.sipoc_clientes === '') d.sipoc_clientes = juntaCol(o.clientes, 'area');
    if (d.sipoc_saidas === '' && Array.isArray(o.clientes)) d.sipoc_saidas = juntaCol(o.clientes, 'saidas');
    if (d.escopo === '' && typeof o.campo_aplicacao === 'string') d.escopo = o.campo_aplicacao;
    if (d.kpis === '' && Array.isArray(o.indicadores)) d.kpis = o.indicadores.map(function (x) { return x && typeof x === 'object' ? [SEMTAG(x.indicador), SEMTAG(x.formula)].filter(function (t) { return t; }).join(' — ') : ''; }).filter(function (t) { return t; }).join('\n');
    // o que não tem lugar no modelo novo é preservado no próprio JSON (aparece na exportação), mas não é exibido
    for (k in o) if (!(k in d)) d[k] = o[k];
    return d;
  };
  /** Opções do gerador: o Início é automático se faltar; o Fim nunca (o usuário o insere no mapeamento). */
  API.opcoesBpmn = function (op) {
    op = op || {};
    return { auto_inicio_fim: op.auto_inicio_fim === undefined || op.auto_inicio_fim === null ? true : op.auto_inicio_fim, raias: Array.isArray(op.raias) ? op.raias : [], raias_ordem: op.raias_ordem === true };
  };
  API.novoUid = function () {
    var s = '';
    try { var a = new Uint8Array(8); (window.crypto || window.msCrypto).getRandomValues(a); for (var i = 0; i < a.length; i++) s += a[i].toString(36); } catch (e) { s = Date.now().toString(36) + Math.floor(Math.random() * 1e9).toString(36); }
    return 'r' + s.slice(0, 10);
  };
  function jp(s, d) { try { var v = JSON.parse(s); return (v === null || v === undefined || v === '' || v === 0) ? d : v; } catch (e) { return d; } }
  // arrays vazios vindos do PHP ([]) no lugar de objetos vazios ({}) — normaliza para objeto
  function normAtiv(a) {
    if (!Array.isArray(a)) return [];
    a.forEach(function (r) { if (r && typeof r === 'object') { if (!r.seq || Array.isArray(r.seq) || typeof r.seq !== 'object') r.seq = {}; if (!Array.isArray(r.anexos)) r.anexos = []; } });
    return a;
  }
  /** Ordena pelo nº de ordem e renumera 1..n (usado ao inserir/excluir atividades, na folha e no diagrama). */
  API.renumerar = function (ativ) {
    var o = ativ.map(function (r, i) { var n = parseFloat(r.ordem); return { r: r, i: i, n: isFinite(n) ? n : 1e9 }; });
    o.sort(function (a, b) { return a.n - b.n || a.i - b.i; });
    var out = o.map(function (x, k) { x.r.ordem = k + 1; return x.r; });
    return out;
  };
  API.hash = function (ativ, op) {
    var payload = JSON.stringify([ativ, op]);
    try {
      if (window.SEC && SEC.sha256s) return 'n2:' + SEC.sha256s(payload);
    } catch (e) {}
    /* sem SHA-256 disponível: soma de verificação simples (somente para detectar mudança; não é função criptográfica) */
    var h1 = 0, h2 = 0;
    for (var i = 0; i < payload.length; i++) { var c = payload.charCodeAt(i); h1 = (h1 * 31 + c) | 0; h2 = (h2 * 131 + c) | 0; }
    return 'n0:' + (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16) + ':' + payload.length;
  };
  // hash de versões antigas (PHP) não é recalculável aqui: considera-se atualizado
  function desatualizado(p) {
    if (!p.bpmn_xml || !p.bpmn_hash || !/^n[012]:/.test(String(p.bpmn_hash))) return false;
    return p.bpmn_hash !== API.hash(jp(p.atividades_json, []), jp(p.opcoes_json, {}));
  }
  API.buscar = function (id) { return DB.one("SELECT * FROM processos WHERE id = ?", [id]); };
  API.dados = function (p) {
    var folha = API.migrarFolha(jp(p.folha_json, {}));
    var ativ = normAtiv(jp(p.atividades_json, [])), op = Object.assign({ auto_inicio_fim: true }, jp(p.opcoes_json, {}));
    return { id: p.id, nome: p.nome, folha: folha, atividades: ativ, opcoes: op, temDiagrama: !!p.bpmn_xml };
  };
  API.listar = function () {
    return DB.all('SELECT id,nome,atividades_json,bpmn_xml,bpmn_origem,atualizado_em FROM processos ORDER BY atualizado_em DESC, id DESC').map(function (r) {
      var a = jp(r.atividades_json, []);
      r.n = (Array.isArray(a) ? a : []).filter(function (x) { return x && (x.tipo || x.atividade || x.descricao); }).length;
      return r;
    });
  };
  API.slug = function (n) { return String(n).replace(/[^A-Za-z0-9_-]+/g, '_') || 'processo'; };

  function salvarDados(id, b) {
    var folha = (b.folha && typeof b.folha === 'object') ? b.folha : {}, ativ = Array.isArray(b.atividades) ? b.atividades : [];
    var op = (b.opcoes && typeof b.opcoes === 'object') ? b.opcoes : {}, nome = String(b.nome || '').replace(/^\s+|\s+$/g, '');
    if (nome !== '' && DB.one('SELECT 1 AS x FROM processos WHERE nome = ? COLLATE NOCASE AND id != ?', [nome, id])) throw new Error('Já existe um processo com este nome.');
    DB.tx(function () {
      var sql = 'UPDATE processos SET folha_json=?, atividades_json=?, opcoes_json=?, atualizado_em=CURRENT_TIMESTAMP' + (nome !== '' ? ', nome=?' : '') + ' WHERE id=?';
      var par = [JSON.stringify(folha), JSON.stringify(ativ), JSON.stringify(op)];
      if (nome !== '') par.push(nome);
      par.push(id);
      DB.run(sql, par);
      if (nome !== '') DB.run('UPDATE riscos SET ambiente = ? WHERE processo_id = ?', [nome, id]); // o ambiente dos riscos acompanha o nome
    });
  }
  function gravarDiagrama(id, nome, ativ, op) {
    var r = Bpmn.gerar(nome, ativ, API.opcoesBpmn(op));
    DB.run("UPDATE processos SET bpmn_xml=?, bpmn_svg=NULL, bpmn_origem='gerado', bpmn_hash=? WHERE id=?", [r.xml, API.hash(ativ, op), id]);
    return r;
  }

  // todas as ações devolvem {ok:true,...} ou {ok:false,erro}
  API.acao = function (a, body) {
    body = body || {};
    var id = parseInt(body.id, 10) || 0, p, r;
    try {
      switch (a) {
        case 'salvar':
          p = API.buscar(id); if (!p) return { ok: false, erro: 'Processo não encontrado' };
          salvarDados(id, body); p = API.buscar(id);
          return { ok: true, atualizado_em: p.atualizado_em, desatualizado: desatualizado(p) };
        case 'gerar': {
          p = API.buscar(id); if (!p) return { ok: false, erro: 'Processo não encontrado' };
          if (body.atividades !== undefined) { salvarDados(id, body); p = API.buscar(id); }
          var at0 = normAtiv(jp(p.atividades_json, [])), op0 = jp(p.opcoes_json, {});
          if (!at0.some(function (x) { return x && (x.tipo || x.atividade || x.descricao); })) {
            /* diagrama novo: nasce só com a primeira raia e o evento de Início (o Fim e o resto são inseridos no mapeamento) */
            var raia0 = (Array.isArray(op0.raias) && String(op0.raias[0] || '').trim()) || String(p.om_responsavel || '').trim().slice(0, 120) || 'Raia 1';
            at0 = [{ uid: API.novoUid(), tipo: 'bpmn:StartEvent', ordem: 1, entrada: '', atividade: 'Início', descricao: '', saida: '', responsavel: raia0, sistema: '', seq: {}, anexos: [] }];
            op0.raias = [raia0]; op0.raias_ordem = true;
            DB.run('UPDATE processos SET atividades_json=?, opcoes_json=? WHERE id=?', [JSON.stringify(at0), JSON.stringify(op0), id]);
          }
          r = gravarDiagrama(id, p.nome, at0, op0);
          return { ok: true, avisos: r.avisos, estat: r.estat };
        }
        case 'salvar_bpmn':
          if (!API.buscar(id)) return { ok: false, erro: 'Processo não encontrado' };
          if (!body.xml || String(body.xml).indexOf('<') < 0) return { ok: false, erro: 'XML vazio' };
          DB.run("UPDATE processos SET bpmn_xml=?, bpmn_svg=?, bpmn_origem='editado', atualizado_em=CURRENT_TIMESTAMP WHERE id=?", [String(body.xml), String(body.svg || ''), id]);
          return { ok: true };
        case 'exportar_json':
          p = API.buscar(id); if (!p) return { ok: false, erro: 'Processo não encontrado' };
          return { ok: true, nome: API.slug(p.nome) + '.folha.json', tipo: 'application/json', texto: JSON.stringify({ formato: 'folha-bpmn', versao: 1, nome: p.nome, folha: jp(p.folha_json, {}), atividades: jp(p.atividades_json, []), opcoes: jp(p.opcoes_json, {}), bpmn_xml: p.bpmn_xml }, null, 4) };
        case 'exportar_xml':
          p = API.buscar(id); if (!p) return { ok: false, erro: 'Processo não encontrado' };
          return { ok: true, nome: API.slug(p.nome) + '.folha.xml', tipo: 'application/xml', texto: FolhaXml.paraXml({ nome: p.nome, folha: jp(p.folha_json, {}), atividades: jp(p.atividades_json, []), opcoes: jp(p.opcoes_json, {}) }) };
        case 'importar_xml':
        case 'importar_folha': {
          var o = a === 'importar_xml' ? FolhaXml.deXml(String(body.xml || '')) : (body.dados || {});
          var folha = API.migrarFolha(o.folha);
          o.atividades = normAtiv(Array.isArray(o.atividades) ? o.atividades : []); o.opcoes = (o.opcoes && typeof o.opcoes === 'object' && !Array.isArray(o.opcoes)) ? o.opcoes : {};
          var nm = String(o.nome || 'Processo importado').replace(/^\s+|\s+$/g, '').slice(0, 500) || 'Processo importado', avisos = [], novo;
          var ja = DB.one('SELECT id FROM processos WHERE nome = ? COLLATE NOCASE ORDER BY id LIMIT 1', [nm]);
          if (ja) {   // já existe: atualiza a Folha de dados e o diagrama (bandeiras e riscos vinculados são mantidos)
            novo = ja.id;
            DB.run("UPDATE processos SET folha_json=?, atividades_json=?, opcoes_json=?, atualizado_em=CURRENT_TIMESTAMP WHERE id=?", [JSON.stringify(folha), JSON.stringify(o.atividades), JSON.stringify(o.opcoes), novo]);
          } else {
            DB.run("INSERT INTO processos (nome, folha_json, atividades_json, opcoes_json) VALUES (?,?,?,?)", [nm, JSON.stringify(folha), JSON.stringify(o.atividades), JSON.stringify(o.opcoes)]);
            novo = DB.lastId();
          }
          if (o.area) DB.run('UPDATE processos SET om_responsavel=? WHERE id=?', [String(o.area).slice(0, 300), novo]);
          if (o.atividades.length) avisos = gravarDiagrama(novo, nm, normAtiv(o.atividades), o.opcoes).avisos;
          if (ja) avisos.unshift('Processo já existente: dados atualizados.');
          return { ok: true, id: novo, avisos: avisos };
        }
        case 'importar_bpmn': {
          p = API.buscar(id); if (!p) return { ok: false, erro: 'Processo não encontrado' };
          var im = BpmnImp.ler(String(body.xml || ''));
          if (!im.linhas.length) return { ok: false, erro: 'O arquivo não tem atividades, eventos ou decisões que possam ser importados.' };
          var opI = jp(p.opcoes_json, {}); opI.raias = im.raias; opI.raias_ordem = true; opI.auto_inicio_fim = true;
          DB.run('UPDATE processos SET atividades_json=?, opcoes_json=?, atualizado_em=CURRENT_TIMESTAMP WHERE id=?', [JSON.stringify(im.linhas), JSON.stringify(opI), id]);
          if (im.temDI && im.xml) {   // mantém o desenho ORIGINAL (posições, raias, setas); a folha é preenchida a partir dele
            DB.run("UPDATE processos SET bpmn_xml=?, bpmn_svg=NULL, bpmn_origem='editado', bpmn_hash=? WHERE id=?", [im.xml, API.hash(im.linhas, opI), id]);
            return { ok: true, avisos: im.avisos, n: im.linhas.length, raias: im.raias.length, original: true };
          }
          var gi = gravarDiagrama(id, p.nome, im.linhas, opI);
          return { ok: true, avisos: im.avisos.concat(gi.avisos), n: im.linhas.length, raias: im.raias.length };
        }
        default: return { ok: false, erro: 'Ação desconhecida' };
      }
    } catch (e) { return { ok: false, erro: e.message || String(e) }; }
  };
  API.call = function (a, body) { return Promise.resolve(API.acao(a, body)); };
})(window);
