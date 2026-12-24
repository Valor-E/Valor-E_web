/* exportacao.js — relatórios para a direção: apresentação PowerPoint (.pptx) e pasta de trabalho Excel (.xlsx).
 * Funciona sem internet: as bibliotecas (PptxGenJS e ExcelJS, licença MIT) acompanham o aplicativo e só são carregadas na hora de exportar.
 * Os números vêm das mesmas regras do restante do sistema (MET, Ind, Val, E.painelDados, E.alertasTodos); aqui nada é recalculado por conta própria. */
(function (w) {
  'use strict';
  var Exportar = w.Exportar = w.Exportar || {};
  var COR = { azul: '1D4F91', azulClaro: '0EA5C6', verde: '2E7D32', amarelo: 'F2C200', vermelho: 'C62828', cinza: '6B7280', cinzaClaro: 'F3F4F6', texto: '1F2937' };
  var SIT = { ok: 'Em conformidade', atencao: 'Em atenção', critico: 'Crítico', 'sem-dados': 'Sem dados' };
  var COR_SIT = { ok: COR.verde, atencao: COR.amarelo, critico: COR.vermelho, 'sem-dados': '9CA3AF' };
  function n(sql, p) { try { return DB.one(sql, p).n; } catch (e) { return 0; } }
  function q(sql, p) { try { return DB.all(sql, p || []); } catch (e) { return []; } }
  function pct(v, casas) { return v == null || isNaN(v) ? '—' : (v * 100).toFixed(casas === undefined ? 0 : casas).replace('.', ',') + '%'; }
  function num(v, casas) { return v == null || v === '' || isNaN(v) ? '—' : (+v).toFixed(casas === undefined ? 2 : casas).replace('.', ',').replace(/,00$/, ''); }
  function br(d) { return d ? (w.E && E.dataBr ? E.dataBr(d) : d) : ''; }
  function periodo(a, b) { return a && b ? br(a) + ' a ' + br(b) : a ? 'desde ' + br(a) : b ? 'até ' + br(b) : '—'; }
  function cortar(s, t) { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > t ? s.slice(0, t - 1) + '…' : s; }
  function unidade() { var a = w.Org && Org.ativa(); return { sigla: a ? a.codigo : '', nome: a ? a.nome : '' }; }
  function rotuloUnidade() { var u = unidade(); return (u.sigla && u.nome) ? u.sigla + ' — ' + u.nome : (u.sigla || u.nome || ''); }

  /* ===== carregamento das bibliotecas (uma vez, sob demanda) ===== */
  var carregadas = {};
  function lib(src, teste) {
    if (teste()) return Promise.resolve();
    if (carregadas[src]) return carregadas[src];
    return carregadas[src] = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = src;
      s.onload = function () { teste() ? res() : rej(new Error('Biblioteca carregada, mas não reconhecida: ' + src)); };
      s.onerror = function () { delete carregadas[src]; rej(new Error('Não foi possível carregar ' + src)); };
      document.head.appendChild(s);
    });
  }
  function nome(prefixo, ext) { var u = unidade().sigla; return 'valore-' + prefixo + (u ? '-' + u.replace(/[^A-Za-z0-9_-]+/g, '') : '') + '-' + E.hoje() + '.' + ext; }
  function b64DeBuffer(buf) { var u = new Uint8Array(buf), s = '', k = 0x8000; for (var i = 0; i < u.length; i += k) s += String.fromCharCode.apply(null, u.subarray(i, i + k)); return btoa(s); }

  /* ===== coleta dos dados (estrutura única usada pelos dois formatos) ===== */
  Exportar.dados = function () {
    var D = { gerado_em: new Date(), unidade: rotuloUnidade(), app: 'Valor-E ' + (w.APP_VERSAO || '') };
    var I = (w.Ind && Ind.resumo) ? Ind.resumo() : { total: 0, verde: 0, amarelo: 0, vermelho: 0, semDados: 0 };
    var V = (w.Val && Val.resumo) ? Val.resumo() : { objetivos: 0, capacidades: 0, icv: null };
    var P = E.painelDados(''), AL = E.alertasTodos(''), AC = E.alertasContagem(AL), C = (w.Cva && Cva.resumo) ? Cva.resumo() : null;
    D.resumo = { macros: n('SELECT COUNT(*) AS n FROM macroprocessos'), processos: n('SELECT COUNT(*) AS n FROM processos'), iniciativas: n('SELECT COUNT(*) AS n FROM iniciativas_estrategicas'), procIniciativas: n("SELECT COUNT(*) AS n FROM iniciativas_estrategicas WHERE EXISTS (SELECT 1 FROM iniciativa_processos ip WHERE ip.iniciativa_id = iniciativas_estrategicas.id)"),
      indicadores: I, riscos: P.total, riscosAltos: ((P.niveis || {})['Alto'] || 0) + ((P.niveis || {})['Extremo'] || 0), alertas: AC, objetivos: V.objetivos, capacidades: V.capacidades, icv: V.icv, ciclo: C ? C.ciclo : '', cicloValidade: C ? C.validade : '' };
    // indicadores avaliados pelas mesmas regras da tela de Indicadores
    D.indicadores = q("SELECT i.*, (SELECT GROUP_CONCAT(pr.nome, '; ') FROM ind_processos ip JOIN processos pr ON pr.id = ip.processo_id WHERE ip.indicador_id = i.id) AS processo_nome, (SELECT nome FROM projetos WHERE id = i.projeto_id) AS projeto_nome, (SELECT nome FROM planos_acao WHERE id = i.plano_acao_id) AS plano_nome, (SELECT nome FROM macroprocessos WHERE id = i.macro_id) AS macro_nome FROM indicadores i ORDER BY i.codigo, i.nome").map(function (i) {
      var e = null; try { e = MET.avaliarIndicador(i); } catch (x) {}
      return { id: i.id, codigo: i.codigo || '', nome: i.nome, processo: i.processo_nome || i.projeto_nome || i.plano_nome || i.macro_nome || '', vinculo: i.processo_nome ? 'Processo' : (i.projeto_nome ? 'Projeto' : (i.plano_nome ? 'Plano de ação' : (i.macro_nome ? 'Macroprocesso' : ''))), unidade: i.unidade || '', polaridade: i.polaridade === 'menor_melhor' ? 'Menor é melhor' : 'Maior é melhor', periodicidade: i.periodicidade || '', responsavel: i.responsavel || '', ativo: !e || e.ativo !== false,
        mes: e && e.mes || '', valor: e ? e.valor : null, meta: e ? e.meta : null, pct: e ? e.pct : null, status: e ? e.status : 'sem-dados', serie: e ? e.serie : [], progresso: /^PRJ-PROG-/.test(i.codigo || '') };
    });
    // riscos
    D.matriz = P.matriz_inerente; D.niveis = P.niveis; D.niveisRes = P.niveis_res; D.categorias = P.categorias;
    var alPorRisco = {}; AL.forEach(function (a) { alPorRisco[a.risco_id] = (alPorRisco[a.risco_id] || 0) + 1; });
    D.alertas = AL;
    D.riscos = q('SELECT r.*, p.nome AS processo_nome, j.nome AS projeto_nome, pa.nome AS plano_nome FROM riscos r LEFT JOIN processos p ON p.id = r.processo_id LEFT JOIN projetos j ON j.id = r.projeto_id LEFT JOIN planos_acao pa ON pa.id = r.plano_acao_id ORDER BY r.indice_medio DESC, r.id').map(function (r) {
      return { id: r.id, codigo: r.codigo || '', nome: r.nome, origem: r.projeto_id ? 'Projeto' : (r.plano_acao_id ? 'Plano de ação' : (r.processo_id ? 'Processo' : 'Outro ambiente')), ambiente: r.projeto_nome || r.plano_nome || r.processo_nome || r.ambiente || '', categoria: r.categoria || '', responsavel: r.responsavel || '', status: r.status || '', resposta: r.resposta || '',
        prob: r.prob_media, imp: r.imp_medio, indice: r.indice_medio, nivel: r.nivel_medio || '', indiceRes: r.indice_res, nivelRes: r.nivel_res || '', proxima: r.proxima_revisao || '', alertas: alPorRisco[r.id] || 0 };
    });
    D.fatores = q('SELECT f.*, r.codigo AS rcod, r.nome AS rnome FROM fatores f JOIN riscos r ON r.id = f.risco_id ORDER BY r.id, f.ordem, f.id');
    D.controles = q('SELECT c.*, f.nome AS fnome, r.codigo AS rcod, r.nome AS rnome FROM controles c JOIN fatores f ON f.id = c.fator_id JOIN riscos r ON r.id = f.risco_id ORDER BY r.id, f.ordem, c.ordem, c.id');
    var hoje = E.hoje();
    D.planos = q('SELECT p.*, r.codigo AS rcod, r.nome AS rnome FROM planos p JOIN riscos r ON r.id = p.risco_id ORDER BY r.id, p.prazo').map(function (p) { p.atrasado = !!(p.prazo && p.prazo < hoje && p.status !== 'Concluído' && p.status !== 'Cancelado'); return p; });
    // projetos
    /* iniciativas estratégicas e seus indicadores (situação e % da meta pelo mesmo motor das telas) */
    D.indIni = []; D.iniciativas = q("SELECT i.*, a.nome AS acao_nome, o.nome AS objetivo_nome, o.codigo AS objetivo_cod FROM iniciativas_estrategicas i LEFT JOIN acoes_estrategicas a ON a.id = i.acao_id LEFT JOIN objetivos_estrategicos o ON o.id = a.objetivo_id ORDER BY o.codigo, i.codigo, i.nome").map(function (ini) {
      var pior = null, soma = 0, nn = 0, PES = { ok: 1, atencao: 2, critico: 3 };
      q("SELECT * FROM indicadores WHERE iniciativa_id = ? AND COALESCE(status,'ativo') <> 'inativo' ORDER BY codigo, nome", [ini.id]).forEach(function (ind) {
        var a = null; try { a = window.MET.avaliarIndicador(ind); } catch (e) { a = null; }
        if (a && a.pct != null) { soma += a.pct * 100; nn++; }
        if (a && PES[a.status] && (!pior || PES[a.status] > PES[pior])) pior = a.status;
        D.indIni.push({ icod: ini.codigo || '', inome: ini.nome, codigo: ind.codigo || '', nome: ind.nome, natureza: ind.natureza === 'execucao' ? 'Execução' : 'Resultado', meta: a ? a.meta : null, valor: a ? a.valor : null, pct: a && a.pct != null ? Math.round(a.pct * 1000) / 10 : null, situacao: a && window.MET.ROTULO ? window.MET.ROTULO[a.status] || '' : '', acao: ind.acao_corretiva || '' });
      });
      ini.status = pior ? (window.MET.ROTULO[pior] || pior) : 'Sem dados'; ini.progresso = nn ? Math.round(soma / nn) : 0; ini.inicio = ini.inicio_prev; ini.fim = ini.fim_prev; ini.ninds = D.indIni.filter(function (x) { return x.inome === ini.nome && x.icod === (ini.codigo || ''); }).length;
      return ini;
    });
    D.projetos = D.iniciativas;
    // valor estratégico
    D.objetivos = q('SELECT * FROM objetivos_estrategicos ORDER BY codigo').map(function (o) {
      var r = null; try { r = MET.icvObjetivo(o.id); } catch (x) {}
      return { id: o.id, codigo: o.codigo || '', nome: o.nome, icv: r ? r.icv : null, status: r ? r.status : 'sem-dados', cobertura: r ? r.cobertura : 0,
        caps: r ? r.caps.map(function (c) { return { codigo: c.c.codigo || '', nome: c.c.nome, wc: c.wc, ihc: c.ihc, status: c.res ? c.res.status : 'sem-dados', inds: c.res ? c.res.totalInds : 0 }; }) : [] };
    });
    // processos
    D.processos = q("SELECT p.*, m.nome AS macro_nome, m.tipo AS macro_tipo, (SELECT COUNT(*) FROM riscos r WHERE r.processo_id = p.id) AS nriscos, (SELECT COUNT(*) FROM indicadores i WHERE i.processo_id = p.id) AS ninds FROM processos p LEFT JOIN macroprocessos m ON m.id = p.macro_id ORDER BY m.ordem, m.nome, p.nome");
    // lacunas (as mesmas do Painel)
    D.lacunas = [
      [n('SELECT COUNT(*) AS n FROM processos WHERE macro_id IS NULL'), 'processo(s) sem macroprocesso vinculante'],
      [n('SELECT COUNT(*) AS n FROM processos p WHERE NOT EXISTS (SELECT 1 FROM ind_processos i WHERE i.processo_id = p.id)'), 'processo(s) sem indicador'],
      [n('SELECT COUNT(*) AS n FROM processos p WHERE NOT EXISTS (SELECT 1 FROM riscos r WHERE r.processo_id = p.id)'), 'processo(s) sem risco identificado'],
      [n('SELECT COUNT(*) AS n FROM iniciativas_estrategicas i WHERE NOT EXISTS (SELECT 1 FROM iniciativa_processos ip WHERE ip.iniciativa_id = i.id)'), 'iniciativa(s) sem processo impactado'],
      [n('SELECT COUNT(*) AS n FROM indicadores WHERE id NOT IN (SELECT indicador_id FROM ind_processos)'), 'indicador(es) sem processo vinculado'],
      [n('SELECT COUNT(*) AS n FROM indicadores i WHERE NOT EXISTS (SELECT 1 FROM indicador_fatores x WHERE x.indicador_id = i.id)'), 'indicador(es) não usados em nenhuma dimensão'],
      [n('SELECT COUNT(*) AS n FROM capacidades c WHERE NOT EXISTS (SELECT 1 FROM objetivo_capacidades x WHERE x.capacidade_id = c.id)'), 'capacidade(s) sem objetivo estratégico'],
      [n('SELECT COUNT(*) AS n FROM riscos WHERE processo_id IS NULL AND projeto_id IS NULL'), 'risco(s) sem processo nem projeto']
    ].filter(function (x) { return x[0] > 0; });
    return D;
  };

  /* ===== PowerPoint ===== */
  var Y0 = 1.75;   // início da área de conteúdo (abaixo da faixa e da frase-síntese)
  /* Gráficos como IMAGEM (PNG): os gráficos nativos do PowerPoint não aparecem no Keynote (macOS) nem em alguns visualizadores; a imagem aparece em todos. */
  function tela(wIn, hIn) { var c = document.createElement('canvas'); c.width = Math.round(wIn * 160); c.height = Math.round(hIn * 160); var x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); return { c: c, x: x, W: c.width, H: c.height }; }
  function hx(c) { return String(c).charAt(0) === '#' ? c : '#' + c; }
  function fonte(x, px, neg) { x.font = (neg ? 'bold ' : '') + px + 'px Arial, Helvetica, sans-serif'; }
  function legenda(T, itens, y) { /* itens: [{nome, cor}] centralizada numa linha */
    var x = T.x; fonte(x, 22); var larg = itens.map(function (i) { return x.measureText(i.nome).width + 52; }), tot = larg.reduce(function (a, b) { return a + b; }, 0), px = (T.W - tot) / 2;
    itens.forEach(function (i, k) { x.fillStyle = hx(i.cor); x.fillRect(px, y - 16, 22, 22); x.fillStyle = '#374151'; x.textAlign = 'left'; x.fillText(i.nome, px + 30, y + 2); px += larg[k]; });
  }
  function escala(max) { var passo = max <= 5 ? 1 : max <= 10 ? 2 : Math.pow(10, Math.floor(Math.log(max) / Math.LN10)) * (max / Math.pow(10, Math.floor(Math.log(max) / Math.LN10)) <= 2 ? 0.5 : max / Math.pow(10, Math.floor(Math.log(max) / Math.LN10)) <= 5 ? 1 : 2); var topo = Math.ceil(max / passo) * passo || passo; return { passo: passo, topo: topo }; }
  function pngRosca(wIn, hIn, rotulos, valores, cores) {
    var T = tela(wIn, hIn), x = T.x, tot = valores.reduce(function (a, b) { return a + b; }, 0) || 1, cx = T.W / 2, cy = (T.H - 110) / 2 + 10, R = Math.min(T.W, T.H - 130) / 2 - 10, a0 = -Math.PI / 2;
    valores.forEach(function (v, i) { if (!v) return; var a1 = a0 + v / tot * 2 * Math.PI; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, R, a0, a1); x.closePath(); x.fillStyle = hx(cores[i]); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 4; x.stroke();
      var am = (a0 + a1) / 2; x.fillStyle = '#ffffff'; fonte(x, 34, 1); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(v), cx + Math.cos(am) * R * .78, cy + Math.sin(am) * R * .78); a0 = a1; });
    x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(cx, cy, R * .55, 0, 2 * Math.PI); x.fill(); x.globalCompositeOperation = 'source-over';
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(cx, cy, R * .55, 0, 2 * Math.PI); x.fill();
    x.fillStyle = '#1F2937'; fonte(x, 54, 1); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(tot), cx, cy - 8); fonte(x, 20); x.fillStyle = '#6B7280'; x.fillText('indicadores', cx, cy + 32); x.textBaseline = 'alphabetic';
    var itens = rotulos.map(function (r, i) { return { nome: r, cor: cores[i] }; }), m = Math.ceil(itens.length / 2);
    legenda(T, itens.slice(0, m), T.H - 62); legenda(T, itens.slice(m), T.H - 24);
    return T.c.toDataURL('image/png');
  }
  function pngBarras(wIn, hIn, titulo, cats, series, cores) {
    var T = tela(wIn, hIn), x = T.x, L = 90, Rr = 30, Tp = 90, Bt = 150, w = T.W - L - Rr, h = T.H - Tp - Bt;
    var max = Math.max.apply(null, [1].concat.apply([], series.map(function (s) { return s.valores; }))), es = escala(max);
    x.fillStyle = '#1F2937'; fonte(x, 30, 1); x.textAlign = 'center'; x.fillText(titulo, T.W / 2, 50);
    for (var g = 0; g <= es.topo; g += es.passo) { var yy = Tp + h - g / es.topo * h; x.strokeStyle = '#E5E7EB'; x.lineWidth = 2; x.beginPath(); x.moveTo(L, yy); x.lineTo(L + w, yy); x.stroke(); x.fillStyle = '#6B7280'; fonte(x, 22); x.textAlign = 'right'; x.fillText(String(g), L - 12, yy + 8); }
    var gw = w / cats.length, bw = gw * 0.72 / series.length;
    cats.forEach(function (c, i) { var gx = L + i * gw + gw * 0.14;
      series.forEach(function (s, k) { var v = s.valores[i] || 0, bh = v / es.topo * h, bx = gx + k * bw; x.fillStyle = hx(cores[k]); x.fillRect(bx, Tp + h - bh, bw - 4, bh); x.fillStyle = '#1F2937'; fonte(x, 24, 1); x.textAlign = 'center'; if (v) x.fillText(String(v), bx + (bw - 4) / 2, Tp + h - bh - 10); });
      x.fillStyle = '#374151'; fonte(x, 24); x.textAlign = 'center'; x.fillText(c, L + i * gw + gw / 2, Tp + h + 36); });
    legenda(T, series.map(function (s, k) { return { nome: s.nome, cor: cores[k] }; }), T.H - 36);
    return T.c.toDataURL('image/png');
  }
  function pngLinha(wIn, hIn, cats, series, cores) {
    var T = tela(wIn, hIn), x = T.x, L = 110, Rr = 40, Tp = 50, Bt = 170, w = T.W - L - Rr, h = T.H - Tp - Bt, todos = [];
    series.forEach(function (s) { s.valores.forEach(function (v) { if (v != null && isFinite(v)) todos.push(+v); }); });
    var mn = Math.min.apply(null, todos.concat([0])), mx = Math.max.apply(null, todos.concat([1])); if (mn > 0) mn = 0; var rg = mx - mn || 1, es = escala(rg); var passo = es.passo, topo = mn + Math.ceil(rg / passo) * passo;
    for (var g = mn; g <= topo + 1e-9; g += passo) { var yy = Tp + h - (g - mn) / (topo - mn) * h; x.strokeStyle = '#E5E7EB'; x.lineWidth = 2; x.beginPath(); x.moveTo(L, yy); x.lineTo(L + w, yy); x.stroke(); x.fillStyle = '#6B7280'; fonte(x, 21); x.textAlign = 'right'; x.fillText(String(Math.round(g * 100) / 100), L - 12, yy + 7); }
    var n = cats.length, px = function (i) { return n === 1 ? L + w / 2 : L + 30 + i * (w - 60) / (n - 1); }, py = function (v) { return Tp + h - (v - mn) / (topo - mn) * h; };
    cats.forEach(function (c, i) { x.save(); x.translate(px(i), Tp + h + 18); x.rotate(n > 9 ? -Math.PI / 4 : 0); x.fillStyle = '#374151'; fonte(x, 20); x.textAlign = n > 9 ? 'right' : 'center'; x.fillText(c, 0, 14); x.restore(); });
    series.forEach(function (s, k) {
      x.strokeStyle = hx(cores[k]); x.lineWidth = k ? 4 : 5; if (k) x.setLineDash([14, 8]); var abre = false; x.beginPath();
      s.valores.forEach(function (v, i) { if (v == null) { abre = false; return; } if (!abre) { x.moveTo(px(i), py(v)); abre = true; } else x.lineTo(px(i), py(v)); }); x.stroke(); x.setLineDash([]);
      if (!k) s.valores.forEach(function (v, i) { if (v == null) return; x.fillStyle = hx(cores[k]); x.beginPath(); x.arc(px(i), py(v), 8, 0, 2 * Math.PI); x.fill(); x.fillStyle = '#0B2447'; fonte(x, 20, 1); x.textAlign = 'center'; x.fillText(String(Math.round(v * 100) / 100).replace('.', ','), px(i), py(v) - 16); });
    });
    legenda(T, series.map(function (s, k) { return { nome: s.nome, cor: cores[k] }; }), T.H - 30);
    return T.c.toDataURL('image/png');
  }

  function cabecalho(pptx, s, titulo, msg) {
    s.background = { color: 'FFFFFF' };
    s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 0.85, fill: { color: COR.azul }, line: { color: COR.azul } });
    s.addShape(pptx.ShapeType.rect, { x: 0, y: 0.85, w: 13.33, h: 0.05, fill: { color: COR.azulClaro }, line: { color: COR.azulClaro } });
    s.addText(titulo, { x: 0.5, y: 0.1, w: 12.3, h: 0.65, fontSize: 26, bold: true, color: 'FFFFFF', fontFace: 'Calibri', valign: 'middle' });
    if (msg) s.addText(msg, { x: 0.5, y: 1.0, w: 12.3, h: 0.6, fontSize: 18, bold: true, color: COR.azul, fontFace: 'Calibri', valign: 'middle', fit: 'shrink' });
  }
  function rodape(pptx, s, D, k) {
    s.addShape(pptx.ShapeType.line, { x: 0.5, y: 7.05, w: 12.33, h: 0, line: { color: 'D1D5DB', width: 0.75 } });
    s.addText((D.unidade ? D.unidade + '  ·  ' : '') + 'Valor-E  ·  ' + br(E.hoje()), { x: 0.5, y: 7.1, w: 10, h: 0.3, fontSize: 10, color: COR.cinza, fontFace: 'Calibri' });
    s.addText(String(k), { x: 12.2, y: 7.1, w: 0.63, h: 0.3, fontSize: 10, color: COR.cinza, align: 'right', fontFace: 'Calibri' });
  }
  function cel(t, o) { o = o || {}; return { text: String(t == null ? '' : t), options: { fontSize: o.fs || 11, bold: !!o.b, color: o.cor || COR.texto, fill: o.fill ? { color: o.fill } : undefined, align: o.al || 'left', valign: 'middle', fontFace: 'Calibri' } }; }
  function claro(hex) { var r = parseInt(hex.substr(0, 2), 16), g = parseInt(hex.substr(2, 2), 16), b = parseInt(hex.substr(4, 2), 16); return (r * 299 + g * 587 + b * 114) / 1000 > 150; }
  function txtSobre(hex) { return claro(hex) ? COR.texto : 'FFFFFF'; }
  function tabela(pptx, s, cab, linhas, x, y, wTotal, ws, extra) {
    extra = extra || {};
    var rows = [cab.map(function (c, i) { return cel(c, { b: true, cor: 'FFFFFF', fill: COR.azul, fs: 11, al: i >= (extra.numDe || 99) ? 'right' : 'left' }); })].concat(linhas);
    s.addTable(rows, { x: x, y: y, w: wTotal, colW: ws, rowH: extra.rowH || 0.42, border: { type: 'solid', pt: 0.5, color: 'D1D5DB' }, margin: [0.03, 0.09, 0.03, 0.09] });
  }
  function selo(t, cor) { return { fs: 10, b: true, cor: txtSobre(cor), fill: cor, al: 'center' }; }
  function cartao(pptx, s, x, y, w_, titulo, valor, sub, cor) {
    s.addShape(pptx.ShapeType.rect, { x: x, y: y, w: w_, h: 1.4, fill: { color: 'F9FAFB' }, line: { color: 'D1D5DB', width: 1 } });
    s.addShape(pptx.ShapeType.rect, { x: x, y: y, w: 0.1, h: 1.4, fill: { color: cor }, line: { color: cor } });
    s.addText(titulo, { x: x + 0.28, y: y + 0.08, w: w_ - 0.4, h: 0.3, fontSize: 13, color: COR.cinza, fontFace: 'Calibri' });
    s.addText(String(valor), { x: x + 0.28, y: y + 0.36, w: w_ - 0.4, h: 0.6, fontSize: 32, bold: true, color: cor, fontFace: 'Calibri' });
    s.addText(sub || '', { x: x + 0.28, y: y + 0.96, w: w_ - 0.4, h: 0.4, fontSize: 11, color: COR.texto, fontFace: 'Calibri', valign: 'top', fit: 'shrink' });
  }
  function vazio(s, txt) { s.addText(txt, { x: 0.5, y: Y0 + 0.2, w: 12.3, h: 0.6, fontSize: 18, color: COR.cinza, fontFace: 'Calibri' }); }
  function plural(n_, um, varios) { return n_ + ' ' + (n_ === 1 ? um : varios); }
  function montarPptx(D, pptx) {
    pptx.layout = 'LAYOUT_WIDE'; pptx.title = 'Valor-E — Relatório de gestão'; pptx.company = D.unidade || 'Valor-E'; pptx.author = 'Valor-E';
    var k = 1, R = D.resumo, I = R.indicadores, s;
    var ativos = D.indicadores.filter(function (i) { return i.ativo; }), cont = { ok: 0, atencao: 0, critico: 0, 'sem-dados': 0 };
    ativos.forEach(function (i) { cont[i.status] = (cont[i.status] || 0) + 1; });
    var avaliados = D.riscos.filter(function (r) { return r.nivel; }), semAval = D.riscos.length - avaliados.length;
    var planosAbertos = D.planos.filter(function (x) { return x.status !== 'Concluído' && x.status !== 'Cancelado'; }).length, planosAtras = D.planos.filter(function (x) { return x.atrasado; }).length;
    var comIcv = D.objetivos.filter(function (o) { return o.icv != null; });
    // 1. capa
    s = pptx.addSlide(); s.background = { color: COR.azul };
    s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 0.35, h: 7.5, fill: { color: COR.azulClaro }, line: { color: COR.azulClaro } });
    s.addText('RELATÓRIO DE GESTÃO', { x: 1.0, y: 1.7, w: 11.5, h: 0.5, fontSize: 18, bold: true, color: 'A9C8EE', fontFace: 'Calibri', charSpacing: 4 });
    s.addText(D.unidade || 'Valor-E', { x: 1.0, y: 2.25, w: 11.5, h: 1.5, fontSize: 40, bold: true, color: 'FFFFFF', fontFace: 'Calibri', valign: 'top', fit: 'shrink' });
    s.addText('Cadeia de valor  ·  Estratégia  ·  Processos  ·  Iniciativas  ·  Indicadores  ·  Riscos', { x: 1.0, y: 3.9, w: 11.5, h: 0.5, fontSize: 18, color: 'D6E4F5', fontFace: 'Calibri' });
    s.addShape(pptx.ShapeType.rect, { x: 1.0, y: 5.0, w: 2.2, h: 0.06, fill: { color: COR.azulClaro }, line: { color: COR.azulClaro } });
    s.addText('Emitido em ' + br(E.hoje()) + (R.ciclo ? '\n' + R.ciclo + (R.cicloValidade ? ' — ' + R.cicloValidade : '') : ''), { x: 1.0, y: 5.2, w: 11.5, h: 1.0, fontSize: 16, color: 'FFFFFF', fontFace: 'Calibri', valign: 'top' });
    // 2. resumo executivo
    var pior = ativos.filter(function (i) { return i.pct != null && i.status === 'critico'; }).sort(function (a, b) { return a.pct - b.pct; })[0];
    s = pptx.addSlide(); k++; cabecalho(pptx, s, 'Resumo executivo', R.indicadores.vermelho || R.riscosAltos || planosAtras ? 'Há pontos que pedem decisão' : 'Situação sob controle nos módulos acompanhados');
    var cs = [
      ['Cadeia de valor', R.macros + ' / ' + R.processos, 'macroprocessos / processos', COR.azulClaro],
      ['Iniciativas', R.iniciativas, R.procIniciativas + ' com processo impactado', '0F766E'],
      ['Indicadores', I.total, I.vermelho + ' críticos · ' + I.amarelo + ' em atenção · ' + I.verde + ' em conformidade', '7C3AED'],
      ['Riscos', R.riscos, R.riscosAltos + ' alto(s)/extremo(s) · ' + semAval + ' sem avaliação', 'D97706'],
      ['Valor estratégico (ICV)', R.icv == null ? '—' : pct(R.icv, 1), R.objetivos + ' objetivo(s) · ' + R.capacidades + ' capacidade(s)', COR.azul],
      ['Pendências', D.lacunas.length, D.lacunas.length ? 'tipos de lacuna entre módulos' : 'nenhuma lacuna encontrada', COR.vermelho]];
    cs.forEach(function (c, i) { cartao(pptx, s, 0.5 + (i % 3) * 4.17, Y0 - 0.05 + Math.floor(i / 3) * 1.6, 3.95, c[0], c[1], c[2], c[3]); });
    var pts = [];
    if (pior) pts.push('Indicador mais distante da meta: ' + cortar(pior.nome, 60) + ' (' + pct(pior.pct) + ' da meta).');
    if (I.vermelho) pts.push(plural(I.vermelho, 'indicador crítico', 'indicadores críticos') + ' de ' + I.total + ' com dados avaliáveis.');
    if (R.riscosAltos) pts.push(plural(R.riscosAltos, 'risco em nível alto ou extremo', 'riscos em nível alto ou extremo') + ' (valor inerente).');
    if (semAval) pts.push(plural(semAval, 'risco ainda sem avaliação', 'riscos ainda sem avaliação') + ' de probabilidade e impacto.');
    if (planosAtras) pts.push(plural(planosAtras, 'plano de tratamento atrasado', 'planos de tratamento atrasados') + ', de ' + planosAbertos + ' em aberto.');
    var caps = []; comIcv.forEach(function (o) { o.caps.forEach(function (c) { if (c.ihc != null) caps.push(c); }); }); var vistas = {}; caps = caps.filter(function (c) { var kk = c.codigo + '|' + c.nome; if (vistas[kk]) return false; vistas[kk] = 1; return true; });
    caps.sort(function (a, b) { return a.ihc - b.ihc; });
    if (caps.length && caps[0].status !== 'ok') pts.push('Capacidade com menor desempenho: ' + cortar(caps[0].nome, 50) + ' (IHC ' + pct(caps[0].ihc, 1) + ').');
    if (D.lacunas.length) pts.push('Há ' + D.lacunas.length + ' tipo(s) de lacuna entre módulos a resolver (ver último slide).');
    s.addText('Pontos de atenção', { x: 0.5, y: 5.0, w: 12.3, h: 0.35, fontSize: 15, bold: true, color: COR.azul, fontFace: 'Calibri' });
    s.addText(pts.length ? pts.slice(0, 5).map(function (t) { return { text: t, options: { bullet: true, breakLine: true } }; }) : [{ text: 'Nenhum ponto de atenção identificado.', options: {} }],
      { x: 0.5, y: 5.35, w: 12.3, h: 1.6, fontSize: 14, color: COR.texto, fontFace: 'Calibri', valign: 'top', paraSpaceAfter: 4, fit: 'shrink' });
    rodape(pptx, s, D, k);
    // 3. indicadores
    s = pptx.addSlide(); k++; cabecalho(pptx, s, 'Indicadores', ativos.length ? (cont.critico ? cont.critico + ' de ' + ativos.length + ' indicadores estão em situação crítica' : 'Nenhum indicador em situação crítica') : 'Nenhum indicador cadastrado ainda');
    if (ativos.length) {
      s.addImage({ data: pngRosca(4.4, 5.1, ['Em conformidade', 'Em atenção', 'Crítico', 'Sem dados'], [cont.ok, cont.atencao, cont.critico, cont['sem-dados']], [COR_SIT.ok, COR_SIT.atencao, COR_SIT.critico, COR_SIT['sem-dados']]), x: 0.4, y: Y0, w: 4.4, h: 5.1 });
      var piores = ativos.filter(function (i) { return i.pct != null && i.status !== 'ok'; }).sort(function (a, b) { return a.pct - b.pct; }).slice(0, 9);
      if (piores.length) {
        s.addText('Os que mais pedem atenção', { x: 5.0, y: Y0 - 0.05, w: 7.8, h: 0.35, fontSize: 14, bold: true, color: COR.texto, fontFace: 'Calibri' });
        tabela(pptx, s, ['Indicador', 'Atual', 'Meta', '% meta', 'Situação'], piores.map(function (i) {
          return [cel(cortar((i.codigo ? i.codigo + ' · ' : '') + i.nome.replace(/^Progresso do projeto:\s*/i, 'Projeto: '), 64), { fs: 11 }), cel(num(i.valor), { al: 'right' }), cel(num(i.meta), { al: 'right' }), cel(pct(i.pct), { al: 'right', b: true }), cel(SIT[i.status], selo(null, COR_SIT[i.status]))]; }),
          5.0, Y0 + 0.3, 7.85, [4.0, 0.85, 0.85, 0.9, 1.25], { numDe: 1, rowH: 0.46 });
      } else s.addText('Todos os indicadores com dados estão em conformidade.', { x: 5.0, y: Y0 + 0.3, w: 7.8, h: 0.5, fontSize: 16, color: COR.verde, fontFace: 'Calibri' });
    } else vazio(s, 'Cadastre indicadores e registre valores para acompanhá-los aqui.');
    rodape(pptx, s, D, k);
    // 4. riscos — matriz e níveis
    var nivTop = null, maxN = -1; E.NIVEIS.forEach(function (v) { var c = (D.niveis && D.niveis[v]) || 0; if (c > maxN) { maxN = c; nivTop = v; } });
    s = pptx.addSlide(); k++; cabecalho(pptx, s, 'Riscos — matriz de probabilidade × impacto', D.riscos.length ? avaliados.length + ' de ' + D.riscos.length + ' riscos avaliados' + (R.riscosAltos ? ' · ' + R.riscosAltos + ' em nível alto ou extremo' : '') : 'Nenhum risco cadastrado ainda');
    if (D.riscos.length) {
      var linhasM = [], p, i2;
      for (p = 5; p >= 1; p--) {
        var lin = [cel(String(p), { b: true, al: 'center', fill: 'E5E7EB', fs: 14 })];
        for (i2 = 1; i2 <= 5; i2++) { var mi = E.matrizIndice(p, i2), cnt = (D.matriz && D.matriz[p] && D.matriz[p][i2]) || 0, fh = mi.cor.replace('#', ''); lin.push(cel(cnt || '', { b: true, fs: 22, al: 'center', cor: txtSobre(fh), fill: fh })); }
        linhasM.push(lin);
      }
      s.addText('Probabilidade', { x: 0.45, y: Y0 - 0.05, w: 2.0, h: 0.3, fontSize: 12, bold: true, color: COR.cinza, fontFace: 'Calibri' });
      s.addTable([[cel('', { fill: 'E5E7EB' })].concat([1, 2, 3, 4, 5].map(function (x) { return cel(String(x), { b: true, al: 'center', fill: 'E5E7EB', fs: 14 }); }))].concat(linhasM),
        { x: 0.5, y: Y0 + 0.3, w: 6.0, colW: [0.6, 1.08, 1.08, 1.08, 1.08, 1.08], rowH: 0.7, border: { type: 'solid', pt: 1.5, color: 'FFFFFF' } });
      s.addText('Impacto  →', { x: 1.1, y: Y0 + 4.6, w: 5.4, h: 0.3, fontSize: 12, bold: true, color: COR.cinza, align: 'center', fontFace: 'Calibri' });
      s.addText('Cada célula mostra quantos riscos caem ali (valor inerente, antes dos controles).' + (semAval ? ' ' + plural(semAval, 'risco ainda não foi avaliado', 'riscos ainda não foram avaliados') + ' e não aparece(m) na matriz.' : ''), { x: 0.5, y: Y0 + 4.9, w: 6.0, h: 0.5, fontSize: 10, color: COR.cinza, fontFace: 'Calibri', valign: 'top' });
      var nivs = E.NIVEIS.slice();
      s.addImage({ data: pngBarras(6.0, 5.1, 'Riscos por nível', nivs, [{ nome: 'Inerente', valores: nivs.map(function (v) { return (D.niveis && D.niveis[v]) || 0; }) }, { nome: 'Residual (após controles)', valores: nivs.map(function (v) { return (D.niveisRes && D.niveisRes[v]) || 0; }) }], [COR.azul, COR.azulClaro]), x: 6.9, y: Y0, w: 6.0, h: 5.1 });
    } else vazio(s, 'Cadastre riscos para ver a matriz.');
    rodape(pptx, s, D, k);
    // 5. riscos — principais
    var corN = function (nv) { var c = E.COR_NIVEL[nv]; return c ? c.replace('#', '') : null; };
    s = pptx.addSlide(); k++; cabecalho(pptx, s, 'Riscos — os mais relevantes', ((R.alertas && R.alertas.critico) || 0) + ' alerta(s) crítico(s) · ' + ((R.alertas && R.alertas.atencao) || 0) + ' de atenção · ' + planosAtras + ' plano(s) atrasado(s)');
    var top = D.riscos.filter(function (r) { return r.nivel; }).concat(D.riscos.filter(function (r) { return !r.nivel; })).slice(0, 9);
    if (top.length) tabela(pptx, s, ['Código', 'Risco', 'Origem', 'Inerente', 'Residual', 'Alertas'], top.map(function (r) {
      var ci = corN(r.nivel), cr = corN(r.nivelRes);
      return [cel(r.codigo, { fs: 11 }), cel(cortar(r.nome, 52), { fs: 11 }), cel(r.origem + (r.ambiente ? ': ' + cortar(r.ambiente, 26) : ''), { fs: 10 }),
        cel(r.nivel || 'Não avaliado', ci ? selo(null, ci) : { fs: 10, al: 'center', cor: COR.cinza, fill: 'E5E7EB' }), cel(r.nivelRes || '—', cr ? selo(null, cr) : { fs: 10, al: 'center', cor: COR.cinza }), cel(r.alertas || '', { al: 'center', b: true })]; }),
      0.5, Y0 - 0.05, 12.3, [1.0, 4.9, 3.2, 1.2, 1.2, 0.8], { rowH: 0.46 });
    else vazio(s, 'Nenhum risco cadastrado ainda.');
    if (D.riscos.length > top.length) s.addText('Exibindo ' + top.length + ' de ' + D.riscos.length + ' riscos, do mais grave ao menos grave. A lista completa está na planilha Excel.', { x: 0.5, y: 6.68, w: 12.3, h: 0.3, fontSize: 11, italic: true, color: COR.cinza, fontFace: 'Calibri' });
    rodape(pptx, s, D, k);
    // 6. iniciativas
    var ind0 = D.indIni, nCrit = ind0.filter(function (x) { return x.situacao === 'Crítico'; }).length, nAt = ind0.filter(function (x) { return x.situacao === 'Em atenção' || x.situacao === 'Atenção'; }).length;
    s = pptx.addSlide(); k++; cabecalho(pptx, s, 'Iniciativas estratégicas', D.iniciativas.length ? D.iniciativas.length + ' iniciativa(s) · ' + ind0.length + ' indicador(es): ' + nCrit + ' crítico(s), ' + nAt + ' em atenção' : 'Nenhuma iniciativa cadastrada ainda');
    var pj = D.iniciativas.slice(0, 9);
    if (pj.length) {
      tabela(pptx, s, ['Código', 'Iniciativa', 'Pior situação', 'Período', '% médio da meta'], pj.map(function (j) {
        var cor = j.status === 'Crítico' ? 'C62828' : /aten/i.test(j.status) ? 'B88700' : /conform/i.test(j.status) ? COR.verde : '6B7280';
        return [cel(j.codigo || '', { fs: 11 }), cel(cortar(j.nome, 54), { fs: 11 }), cel(j.status || '', selo(null, cor)), cel(periodo(j.inicio, j.fim), { fs: 10 }), cel(j.ninds ? num(j.progresso, 0) + '%' : '—', { b: true, al: 'right' })]; }),
        0.5, Y0, 12.3, [1.1, 5.6, 1.5, 2.9, 1.2], { numDe: 4, rowH: 0.5 });
      if (D.iniciativas.length > pj.length) s.addText('Exibindo ' + pj.length + ' de ' + D.iniciativas.length + '. A lista completa está na planilha Excel.', { x: 0.5, y: 6.6, w: 12, h: 0.35, fontSize: 11, color: COR.cinza, italic: true, fontFace: 'Calibri' });
    } else vazio(s, 'Defina iniciativas e seus indicadores no Desdobramento estratégico.');
    rodape(pptx, s, D, k);
    // 7. valor estratégico
    s = pptx.addSlide(); k++; cabecalho(pptx, s, 'Valor estratégico', R.icv == null ? 'Ainda sem dados suficientes para calcular o ICV' : 'ICV médio de ' + pct(R.icv, 1) + ' nos objetivos avaliados' + (R.status && R.status !== 'ok' ? ' (há objetivos com itens ou indicadores em atenção ou críticos)' : ''));
    if (comIcv.length) {
      s.addText('ICV por objetivo estratégico', { x: 0.5, y: Y0 - 0.05, w: 7.5, h: 0.35, fontSize: 14, bold: true, color: COR.texto, fontFace: 'Calibri' });
      comIcv.slice(0, 8).forEach(function (o, r) {
        var y = Y0 + 0.4 + r * 0.62, v = Math.max(0, Math.min(1, o.icv)), cor = COR_SIT[o.status] || COR.azul;
        s.addText((o.codigo ? o.codigo + ' · ' : '') + cortar(o.nome, 46), { x: 0.5, y: y, w: 3.9, h: 0.5, fontSize: 11, color: COR.texto, fontFace: 'Calibri', valign: 'middle', fit: 'shrink' });
        s.addShape(pptx.ShapeType.rect, { x: 4.5, y: y + 0.12, w: 2.7, h: 0.26, fill: { color: 'E5E7EB' }, line: { color: 'E5E7EB' } });
        if (v > 0) s.addShape(pptx.ShapeType.rect, { x: 4.5, y: y + 0.12, w: 2.7 * v, h: 0.26, fill: { color: cor }, line: { color: cor } });
        s.addText(pct(o.icv, 1), { x: 7.25, y: y, w: 0.8, h: 0.5, fontSize: 12, bold: true, color: COR.texto, fontFace: 'Calibri', valign: 'middle' });
      });
      s.addText('Capacidades com menor desempenho (IHC)', { x: 8.4, y: Y0 - 0.05, w: 4.5, h: 0.35, fontSize: 14, bold: true, color: COR.texto, fontFace: 'Calibri' });
      if (caps.length) tabela(pptx, s, ['Capacidade', 'IHC', 'Situação'], caps.slice(0, 8).map(function (c) { return [cel(cortar((c.codigo ? c.codigo + ' · ' : '') + c.nome, 30), { fs: 11 }), cel(pct(c.ihc, 1), { al: 'right', b: true }), cel(SIT[c.status], selo(null, COR_SIT[c.status]))]; }), 8.4, Y0 + 0.3, 4.45, [2.15, 0.8, 1.5], { numDe: 1, rowH: 0.46 });
      else s.addText('Nenhuma capacidade avaliada ainda.', { x: 8.4, y: Y0 + 0.4, w: 4.4, h: 0.4, fontSize: 13, color: COR.cinza, fontFace: 'Calibri' });
    } else vazio(s, 'Vincule indicadores às dimensões das capacidades e registre valores para calcular o ICV.');
    rodape(pptx, s, D, k);
    // 8. pendências
    s = pptx.addSlide(); k++; cabecalho(pptx, s, 'Pendências e lacunas', D.lacunas.length ? 'O que falta ligar entre os módulos' : 'Nenhuma lacuna encontrada entre os módulos');
    if (D.lacunas.length) tabela(pptx, s, ['Qtd.', 'O que falta'], D.lacunas.map(function (l) { return [cel(l[0], { b: true, al: 'center', fs: 14 }), cel(l[1], { fs: 14 })]; }), 0.5, Y0, 8.0, [1.1, 6.9], { rowH: 0.5 });
    cartao(pptx, s, 9.0, Y0, 3.85, 'Alertas de risco', D.alertas.length, ((R.alertas && R.alertas.critico) || 0) + ' crítico(s) · ' + ((R.alertas && R.alertas.atencao) || 0) + ' de atenção', 'D97706');
    s.addText('Resolver as lacunas melhora a confiabilidade dos indicadores, do valor estratégico e da gestão de riscos.', { x: 9.0, y: Y0 + 1.7, w: 3.85, h: 1.2, fontSize: 12, color: COR.cinza, italic: true, fontFace: 'Calibri', valign: 'top' });
    rodape(pptx, s, D, k);
    return pptx;
  }
  Exportar.pptx = function () {
    return lib('assets/js/pptxgen.bundle.js', function () { return !!w.PptxGenJS; }).then(function () {
      var D = Exportar.dados(), pptx = new w.PptxGenJS(); montarPptx(D, pptx);
      return pptx.write({ outputType: 'base64' });
    }).then(function (b64) { Mapris.baixarBin(nome('relatorio', 'pptx'), b64, 'application/vnd.openxmlformats-officedocument.presentationml.presentation'); if (w.SEC) SEC.audit('exportar', 'pptx'); return true; });
  };

  /* ===== Excel ===== */
  function planilha(wb, titulo, cab, linhas, o) {
    o = o || {}; var ws = wb.addWorksheet(titulo, { views: [{ state: 'frozen', ySplit: 1, xSplit: o.congelarCol || 0 }] });
    ws.addRow(cab); var hdr = ws.getRow(1);
    hdr.eachCell(function (c) { c.font = { bold: true, color: { argb: 'FFFFFFFF' }, name: 'Calibri', size: 11 }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + COR.azul } }; c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }; });
    hdr.height = 30;
    linhas.forEach(function (l) { ws.addRow(l); });
    var larg = cab.map(function (c) { return Math.min(60, Math.max(10, String(c).length + 2)); });
    linhas.forEach(function (l) { l.forEach(function (v, i) { var t = v == null ? 0 : (v instanceof Date ? 10 : String(v).length); if (t + 2 > larg[i]) larg[i] = Math.min(60, t + 2); }); });
    ws.columns.forEach(function (c, i) { c.width = larg[i]; });
    ws.eachRow(function (r, k) { if (k > 1) r.eachCell(function (c) { c.border = { top: { style: 'thin', color: { argb: 'FFE5E7EB' } }, bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } } }; c.alignment = { vertical: 'top', wrapText: true }; }); });
    if (linhas.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1 + linhas.length, column: cab.length } };
    (o.colorir || []).forEach(function (cc) {   // [coluna(1..), função(valor)→argb|null]
      for (var r = 2; r <= linhas.length + 1; r++) { var c = ws.getRow(r).getCell(cc[0]), argb = cc[1](c.value); if (argb) { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + argb } }; c.font = { bold: true, color: { argb: argb === 'F2C200' || argb === 'FBC02D' ? 'FF1F2937' : 'FFFFFFFF' } }; c.alignment = { horizontal: 'center', vertical: 'top' }; } }
    });
    (o.formatos || []).forEach(function (f) { for (var r = 2; r <= linhas.length + 1; r++) ws.getRow(r).getCell(f[0]).numFmt = f[1]; });
    return ws;
  }
  var corSit = function (v) { var m = { 'Em conformidade': COR.verde, 'Em atenção': COR.amarelo, 'Crítico': COR.vermelho, 'Sem dados': '9CA3AF' }; return m[v] || null; };
  var corNivel = function (v) { var c = E.COR_NIVEL[v]; return c ? c.replace('#', '').toUpperCase() : null; };
  function montarXlsx(D, wb) {
    wb.creator = 'Valor-E'; wb.created = new Date(); var R = D.resumo, I = R.indicadores;
    // Resumo
    var rs = wb.addWorksheet('Resumo'); rs.columns = [{ width: 38 }, { width: 22 }, { width: 60 }];
    rs.addRow(['Valor-E — Relatório de gestão']).font = { bold: true, size: 16, color: { argb: 'FF' + COR.azul } };
    rs.addRow(['Unidade', D.unidade || '(não informada)']); rs.addRow(['Emitido em', br(E.hoje())]); rs.addRow(['Ciclo da cadeia de valor', R.ciclo ? R.ciclo + (R.cicloValidade ? ' — ' + R.cicloValidade : '') : '']); rs.addRow([]);
    var cab = rs.addRow(['Indicador de gestão', 'Valor', 'Detalhe']); cab.eachCell(function (c) { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + COR.azul } }; });
    [['Macroprocessos', R.macros, ''], ['Processos', R.processos, ''], ['Iniciativas estratégicas', R.iniciativas, R.procIniciativas + ' com processo impactado'],
     ['Indicadores avaliáveis', I.total, I.verde + ' em conformidade · ' + I.amarelo + ' em atenção · ' + I.vermelho + ' críticos · ' + I.semDados + ' sem dados'], ['Riscos', R.riscos, R.riscosAltos + ' alto(s) ou extremo(s)'],
     ['Alertas de risco', D.alertas.length, R.alertas ? (R.alertas.critico || 0) + ' crítico(s)' : ''], ['Objetivos estratégicos', R.objetivos, ''], ['Capacidades', R.capacidades, ''], ['ICV médio', R.icv == null ? '—' : R.icv, 'índice de valor das capacidades (0 a 100%)' + (R.status && R.status !== 'ok' ? ' · média não indica conformidade: há objetivos em atenção ou críticos' : '')]].forEach(function (l) { rs.addRow(l); });
    var icvRow = rs.lastRow; if (typeof icvRow.getCell(2).value === 'number') icvRow.getCell(2).numFmt = '0.0%';
    rs.addRow([]); rs.addRow(['Lacunas entre módulos']).font = { bold: true };
    if (D.lacunas.length) D.lacunas.forEach(function (l) { rs.addRow([l[1], l[0]]); }); else rs.addRow(['Nenhuma lacuna encontrada']);
    // Indicadores
    planilha(wb, 'Indicadores', ['Código', 'Indicador', 'Processo', 'Unidade de medida', 'Polaridade', 'Periodicidade', 'Responsável', 'Último mês', 'Valor atual', 'Meta', '% da meta', 'Situação'],
      D.indicadores.filter(function (i) { return i.ativo; }).map(function (i) { return [i.codigo, i.nome, i.processo || '', i.unidade, i.polaridade, i.periodicidade, i.responsavel, i.mes, i.valor, i.meta, i.pct, SIT[i.status]]; }),
      { colorir: [[12, corSit]], formatos: [[11, '0.0%'], [9, '#,##0.##'], [10, '#,##0.##']], congelarCol: 2 });
    // Lançamentos (matriz indicador × mês)
    var meses = {}; D.indicadores.forEach(function (i) { i.serie.forEach(function (x) { meses[x.mes] = 1; }); }); var ms = Object.keys(meses).sort();
    planilha(wb, 'Lançamentos', ['Código', 'Indicador'].concat(ms.map(function (m) { return (MET.fmtMes ? MET.fmtMes(m) : m); })),
      D.indicadores.filter(function (i) { return i.ativo && i.serie.length; }).map(function (i) { var mp = {}; i.serie.forEach(function (x) { mp[x.mes] = x.valor; }); return [i.codigo, i.nome].concat(ms.map(function (m) { return mp[m] === undefined ? null : mp[m]; })); }), { congelarCol: 2 });
    // Riscos
    planilha(wb, 'Riscos', ['Código', 'Risco', 'Origem', 'Processo / projeto / ambiente', 'Categoria', 'Responsável', 'Situação', 'Resposta', 'Probabilidade', 'Impacto', 'Índice inerente', 'Nível inerente', 'Índice residual', 'Nível residual', 'Próxima revisão', 'Alertas'],
      D.riscos.map(function (r) { return [r.codigo, r.nome, r.origem, r.ambiente, r.categoria, r.responsavel, r.status, r.resposta, r.prob, r.imp, r.indice, r.nivel, r.indiceRes, r.nivelRes, br(r.proxima), r.alertas || 0]; }), { colorir: [[12, corNivel], [14, corNivel]], congelarCol: 2 });
    planilha(wb, 'Fatores e controles', ['Risco', 'Fator de risco', 'Probabilidade', 'Impacto', 'Índice', 'Controle', 'Tipo', 'Natureza', 'Eficácia (%)', 'Situação do controle'],
      D.controles.length || D.fatores.length ? D.fatores.map(function (f) { var cs = D.controles.filter(function (c) { return c.fator_id === f.id; }); return cs.length ? cs.map(function (c) { return [f.rcod, f.nome, f.probabilidade, f.impacto, f.indice, c.descricao, c.tipo_controle, c.natureza, c.eficacia, c.status]; }) : [[f.rcod, f.nome, f.probabilidade, f.impacto, f.indice, '(sem controle)', '', '', null, '']]; }).reduce(function (a, b) { return a.concat(b); }, []) : []);
    planilha(wb, 'Planos de tratamento', ['Risco', 'Plano', 'Responsável', 'Prazo', 'Situação', 'Prioridade', 'Atrasado?'],
      D.planos.map(function (p) { return [p.rcod, p.descricao, p.responsavel, br(p.prazo), p.status, p.prioridade, p.atrasado ? 'Sim' : 'Não']; }), { colorir: [[7, function (v) { return v === 'Sim' ? COR.vermelho : null; }]] });
    // Iniciativas e seus indicadores
    planilha(wb, 'Iniciativas', ['Código', 'Iniciativa', 'Pior situação', 'Início previsto', 'Fim previsto', '% médio da meta', 'Objetivo estratégico', 'Ação estratégica'],
      D.iniciativas.map(function (j) { return [j.codigo, j.nome, j.status, br(j.inicio), br(j.fim), j.ninds ? j.progresso : '', j.objetivo_cod ? j.objetivo_cod + ' ' + (j.objetivo_nome || '') : (j.objetivo_nome || ''), j.acao_nome || '']; }));
    planilha(wb, 'Indicadores das iniciativas', ['Iniciativa', 'Indicador', 'Natureza', 'Meta', 'Último valor', '% da meta', 'Situação', 'Ação corretiva'],
      D.indIni.map(function (t) { return [t.icod ? t.icod + ' ' + t.inome : t.inome, (t.codigo ? t.codigo + ' — ' : '') + t.nome, t.natureza, t.meta, t.valor, t.pct, t.situacao, t.acao]; }));
    // Valor estratégico
    var vl = []; D.objetivos.forEach(function (o) { if (!o.caps.length) vl.push([o.codigo, o.nome, o.icv, SIT[o.status], '', null, null, '']); o.caps.forEach(function (c) { vl.push([o.codigo, o.nome, o.icv, SIT[o.status], (c.codigo ? c.codigo + ' ' : '') + c.nome, c.wc, c.ihc, SIT[c.status]]); }); });
    planilha(wb, 'Valor estratégico', ['Objetivo', 'Descrição', 'ICV do objetivo', 'Situação do objetivo', 'Capacidade', 'Peso (Wc)', 'IHC da capacidade', 'Situação da capacidade'], vl, { colorir: [[4, corSit], [8, corSit]], formatos: [[3, '0.0%'], [7, '0.0%'], [6, '0.00']] });
    // Processos
    planilha(wb, 'Processos', ['Macroprocesso', 'Tipo', 'Processo', 'Área responsável', 'Situação', 'Responsável', 'Riscos', 'Indicadores'], D.processos.map(function (p) { return [p.macro_nome || '(sem macroprocesso)', p.macro_tipo || '', p.nome, p.om_responsavel || '', p.status, p.responsavel, p.nriscos, p.ninds]; }));
    return wb;
  }
  Exportar.xlsx = function () {
    return lib('assets/js/exceljs.min.js', function () { return !!w.ExcelJS; }).then(function () {
      var D = Exportar.dados(), wb = new w.ExcelJS.Workbook(); montarXlsx(D, wb);
      return wb.xlsx.writeBuffer();
    }).then(function (buf) { Mapris.baixarBin(nome('relatorio', 'xlsx'), b64DeBuffer(buf), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); if (w.SEC) SEC.audit('exportar', 'xlsx'); return true; });
  };

  /* ===== interface ===== */
  function executar(botao, fn) {
    var t = botao && botao.innerHTML; if (botao) { botao.disabled = true; botao.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Gerando…'; }
    /* html-seguro: restaura o conteúdo original do próprio botão (guardado antes) */
    fn().then(function () { if (botao) { botao.disabled = false; botao.innerHTML = t; } }, function (e) { if (botao) { botao.disabled = false; botao.innerHTML = t; } alert('Não foi possível gerar o arquivo: ' + MsgErro.texto(e)); });
  }
  Exportar.pptxUI = function (b) { executar(b, Exportar.pptx); };
  Exportar.xlsxUI = function (b) { executar(b, Exportar.xlsx); };
  /** Botões para o cabeçalho do Painel. */
  Exportar.botoes = function () {
    return '<div class="dropdown me-3"><button class="btn btn-sm btn-outline-primary dropdown-toggle" data-bs-toggle="dropdown"><i class="bi bi-box-arrow-up-right"></i> Exportar relatório</button><ul class="dropdown-menu dropdown-menu-end">' +
      '<li><button class="dropdown-item" data-on-click="Exportar.pptxUI(this)"><i class="bi bi-file-earmark-slides"></i> Apresentação (PowerPoint .pptx)</button></li>' +
      '<li><button class="dropdown-item" data-on-click="Exportar.xlsxUI(this)"><i class="bi bi-file-earmark-excel"></i> Planilha (Excel .xlsx)</button></li></ul></div>';
  };
  /** Cartão para a tela Exportar / importar. */
  Exportar.cartao = function () {
    return '<div class="cartao mb-3"><h2><i class="bi bi-easel"></i> Relatórios para a direção</h2><div class="corpo">' +
      '<p class="ajuda">Gere uma <b>apresentação PowerPoint</b> (capa, visão geral, indicadores, riscos, iniciativas, valor estratégico e pendências) ou uma <b>planilha Excel</b> com os dados detalhados (indicadores e lançamentos, riscos, controles, planos de tratamento, iniciativas e seus indicadores, valor estratégico e processos). Os números são os mesmos das telas do aplicativo. Funciona sem internet.</p>' +
      '<div class="d-flex flex-wrap gap-2"><button class="btn btn-primary" data-on-click="Exportar.pptxUI(this)"><i class="bi bi-file-earmark-slides"></i> Apresentação (.pptx)</button><button class="btn btn-success" data-on-click="Exportar.xlsxUI(this)"><i class="bi bi-file-earmark-excel"></i> Planilha (.xlsx)</button></div></div></div>';
  };

  /* ===== Slide de um indicador (nome, gráfico com rótulos, situação e itens críticos) ===== */
  Exportar.slideIndicador = function (indId) {
    var ind = DB.one('SELECT * FROM indicadores WHERE id=?', [indId]); if (!ind) return Promise.reject(new Error('Indicador não encontrado.'));
    var e = MET.avaliarIndicador(ind), multi = e.tipo === 'multiplo' || e.tipo === 'composto';
    return lib('assets/js/pptxgen.bundle.js', function () { return !!w.PptxGenJS; }).then(function () {
      var NAVY = '0B2447', BLUE = '1D5FD0', TEAL = '12D3A8', SC = { ok: '2E7D32', atencao: 'F2C200', critico: 'C62828', 'sem-dados': '6B7280' };
      var pptx = new w.PptxGenJS(); pptx.layout = 'LAYOUT_WIDE';
      var s = pptx.addSlide(); s.background = { color: 'FFFFFF' };
      s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 1.0, fill: { color: NAVY }, line: { color: NAVY } });
      s.addShape(pptx.ShapeType.rect, { x: 0, y: 1.0, w: 13.33, h: 0.05, fill: { color: TEAL }, line: { color: TEAL } });
      s.addText((ind.codigo ? ind.codigo + ' · ' : '') + 'Indicador', { x: 0.5, y: 0.08, w: 12.3, h: 0.3, fontSize: 12, color: TEAL, bold: true, fontFace: 'Calibri' });
      s.addText(ind.nome, { x: 0.5, y: 0.34, w: 12.3, h: 0.6, fontSize: 24, bold: true, color: 'FFFFFF', fontFace: 'Calibri', valign: 'middle', fit: 'shrink' });
      /* gráfico idêntico ao da página do indicador: barras Meta/Progresso para projetos e planos; evolução para os demais; ambos com rótulos de valor */
      var ser = e.serie.slice(-18), labels = ser.map(function (x) { return MET.fmtMes(x.mes); }), ini = !!(w.OPTCharts && OPTCharts.ehIniciativa && OPTCharts.ehIniciativa(ind)), imgG = null;
      try {
        if (w.RPT && RPT.imgChart && w.OPTCharts) {
          if (ini) imgG = RPT.imgChart(function (id) { return OPTCharts.duasBarras(id, e.meta, e.valor, { titulo: ind.nome, unidade: ind.unidade === '%' ? '%' : '' }); }, 840, 550);
          else if (ser.length) imgG = RPT.imgChart(function (id) { return OPTCharts.evolucao(id, labels, ser.map(function (x) { return x.valor; }), ser.map(function (x) { return x.meta; }), { titulo: ind.nome + (ind.unidade ? ' (' + ind.unidade + ')' : ''), labelValor: multi ? 'Valor composto' : 'Valor apurado', labelMeta: 'Meta' }); }, 840, 550);
        }
      } catch (er) { imgG = null; }
      if (!imgG && ser.length && !ini) imgG = pngLinha(8.4, 5.5, labels, [{ nome: 'Valor' + (ind.unidade ? ' (' + ind.unidade + ')' : ''), valores: ser.map(function (x) { return x.valor; }) }, { nome: 'Meta', valores: ser.map(function (x) { return x.meta == null ? null : x.meta; }) }], [BLUE, 'C62828']);
      if (imgG) s.addImage({ data: imgG, x: 0.4, y: 1.3, w: 8.4, h: 5.5 });
      else s.addText('Sem registros de valores.', { x: 0.5, y: 3, w: 8, h: 0.6, fontSize: 18, color: '6B7280', fontFace: 'Calibri' });
      var cor = SC[e.status] || SC['sem-dados'], sit = { ok: 'Em conformidade', atencao: 'Em atenção', critico: 'Crítico', 'sem-dados': 'Sem dados' }[e.status] || '—';
      s.addShape(pptx.ShapeType.rect, { x: 9.1, y: 1.3, w: 3.8, h: 1.5, fill: { color: cor }, line: { color: cor } });
      s.addText('SITUAÇÃO DO INDICADOR', { x: 9.25, y: 1.36, w: 3.5, h: 0.3, fontSize: 11, bold: true, color: 'FFFFFF', fontFace: 'Calibri' });
      s.addText(sit, { x: 9.25, y: 1.65, w: 3.5, h: 0.6, fontSize: 26, bold: true, color: 'FFFFFF', fontFace: 'Calibri', valign: 'middle', fit: 'shrink' });
      s.addText((e.pct == null ? '—' : (e.pct * 100).toFixed(1).replace('.', ',') + '% da meta') + (e.mes ? ' · ' + MET.fmtMes(e.mes) : ''), { x: 9.25, y: 2.25, w: 3.5, h: 0.4, fontSize: 13, color: 'FFFFFF', fontFace: 'Calibri' });
      var fv = function (v) { return v == null ? '—' : String(Math.round(v * 100) / 100).replace('.', ',') + (ind.unidade && !multi ? ' ' + ind.unidade : ''); };
      s.addText([{ text: 'Último valor: ', options: { bold: true } }, { text: multi ? 'composto ' + fv(e.valor) : fv(e.valor), options: { breakLine: true } },
        { text: 'Meta vigente: ', options: { bold: true } }, { text: fv(e.meta) + (e.polaridade === 'menor_melhor' ? ' (menor é melhor)' : ' (maior é melhor)') }],
        { x: 9.1, y: 2.9, w: 3.8, h: 0.8, fontSize: 12, color: NAVY, fontFace: 'Calibri', valign: 'top' });
      s.addText(multi ? 'Itens em situação crítica (deflatores)' : 'Itens em situação crítica', { x: 9.1, y: 3.75, w: 3.8, h: 0.35, fontSize: 14, bold: true, color: NAVY, fontFace: 'Calibri' });
      var crit = multi ? e.itens.filter(function (i) { return i.status === 'critico' || i.status === 'atencao'; }) : [];
      if (multi && crit.length) {
        var rows = [[cel('Item', { b: true, cor: 'FFFFFF', fill: NAVY, fs: 11 }), cel('Valor', { b: true, cor: 'FFFFFF', fill: NAVY, fs: 11, al: 'right' }), cel('% meta', { b: true, cor: 'FFFFFF', fill: NAVY, fs: 11, al: 'right' })]].concat(crit.slice(0, 8).map(function (i) { return [cel(cortar(i.nome, 34), { fs: 11 }), cel(fv(i.valor), { fs: 11, al: 'right' }), cel(pct(i.pct, 0), { fs: 11, al: 'right', b: true, cor: 'C62828' })]; }));
        s.addTable(rows, { x: 9.1, y: 4.15, w: 3.8, colW: [2.0, 0.95, 0.85], rowH: 0.34, border: { type: 'solid', pt: 0.5, color: 'D1D5DB' }, margin: [0.02, 0.06, 0.02, 0.06] });
        if (crit.length > 8) s.addText('+ ' + (crit.length - 8) + ' item(ns) crítico(s)', { x: 9.1, y: 4.2 + 0.34 * 9, w: 3.8, h: 0.3, fontSize: 10, color: '6B7280', fontFace: 'Calibri' });
      } else s.addText(multi ? 'Nenhum item em situação crítica.' : (e.status === 'critico' ? (ini ? 'O progresso está em situação crítica em relação à meta.' : 'Indicador simples: o próprio indicador está em estado crítico.') : 'Indicador simples, sem itens. Nenhum item crítico.'), { x: 9.1, y: 4.15, w: 3.8, h: 0.8, fontSize: 12, color: '6B7280', italic: true, fontFace: 'Calibri', valign: 'top' });
      s.addShape(pptx.ShapeType.line, { x: 0.5, y: 7.05, w: 12.33, h: 0, line: { color: 'D1D5DB', width: 0.75 } });
      s.addText((rotuloUnidade() ? rotuloUnidade() + '  ·  ' : '') + 'Valor-E  ·  ' + br(E.hoje()), { x: 0.5, y: 7.1, w: 10, h: 0.3, fontSize: 10, color: '6B7280', fontFace: 'Calibri' });
      return pptx.write({ outputType: 'base64' });
    }).then(function (b64) { Mapris.baixarBin(nome('indicador-' + String(ind.codigo || ind.id).replace(/[^A-Za-z0-9_-]+/g, ''), 'pptx'), b64, 'application/vnd.openxmlformats-officedocument.presentationml.presentation'); return true; });
  };
  Exportar.slideObjetivo = function (oeId) {
    var oe = DB.one('SELECT * FROM objetivos_estrategicos WHERE id=?', [oeId]); if (!oe) return Promise.reject(new Error('Objetivo não encontrado.'));
    var r = MET.icvObjetivo(oeId), defl = r.deflatores || MET.deflatoresObjetivo(oeId);
    return lib('assets/js/pptxgen.bundle.js', function () { return !!w.PptxGenJS; }).then(function () {
      /* slide claro: fundo branco-azulado, cor da situação só como marcador/texto */
      var NAVY = '0B2447', INK = '1F2D3D', MUT = '64748B', LINE = 'E3E8EF', BG = 'F6F8FB';
      var SC = { ok: '2E7D32', atencao: 'F2C200', critico: 'C62828', 'sem-dados': '94A3B8' };
      var ST = { ok: '2E7D32', atencao: 'A67C00', critico: 'C62828', 'sem-dados': '64748B' };
      var TINT = { ok: 'E6F4EA', atencao: 'FFF6D6', critico: 'FDECEA', 'sem-dados': 'EEF2F7' };
      var F = 'Calibri';
      var pptx = new w.PptxGenJS(); pptx.layout = 'LAYOUT_WIDE';
      var s = pptx.addSlide();
      s.background = { color: BG };
      var cor = SC[r.status] || SC['sem-dados'], corT = ST[r.status] || ST['sem-dados'], tint = TINT[r.status] || TINT['sem-dados'];
      var p1 = function (v) { return v == null || isNaN(v) ? '—' : (Math.round(v * 1000) / 10).toString().replace('.', ',') + '%'; };
      s.addShape(pptx.ShapeType.rect, { x: 0.5, y: 0.42, w: 0.09, h: 0.82, fill: { color: cor }, line: { color: cor, width: 0 } });
      s.addText('VALOR ESTRATÉGICO  ·  ICV' + (r.ciclo ? '  ·  ' + (r.ciclo.codigo || r.ciclo.nome) : ''), { x: 0.75, y: 0.36, w: 11.8, h: 0.3, fontSize: 11, bold: true, color: MUT, fontFace: F, charSpacing: 2 });
      s.addText((oe.codigo ? oe.codigo + '  —  ' : '') + (oe.nome || 'Objetivo estratégico'), { x: 0.75, y: 0.68, w: 12.1, h: 0.62, fontSize: 24, bold: true, color: NAVY, fontFace: F, fit: 'shrink', valign: 'middle' });
      s.addShape(pptx.ShapeType.roundRect, { x: 0.5, y: 1.65, w: 5.7, h: 5.15, fill: { color: 'FFFFFF' }, line: { color: LINE, width: 1 }, rectRadius: 0.1 });
      s.addText('ATINGIMENTO DO OBJETIVO', { x: 0.8, y: 1.85, w: 5.1, h: 0.3, fontSize: 11, bold: true, color: MUT, fontFace: F, charSpacing: 1 });
      s.addText(r.icv == null ? '—' : p1(r.icv), { x: 0.8, y: 2.15, w: 3.4, h: 1.3, fontSize: 60, bold: true, color: INK, fontFace: F, valign: 'middle', margin: 0 });
      s.addShape(pptx.ShapeType.roundRect, { x: 0.8, y: 3.5, w: 5.1, h: 0.46, fill: { color: tint }, line: { color: tint, width: 0 }, rectRadius: 0.23 });
      s.addShape(pptx.ShapeType.ellipse, { x: 1.0, y: 3.65, w: 0.16, h: 0.16, fill: { color: cor }, line: { color: cor, width: 0 } });
      s.addText((MET.ROTULO[r.status] || r.status || '—').toUpperCase() + '   ·   RISCO ' + (r.risco || '—').toUpperCase(), { x: 1.25, y: 3.5, w: 4.5, h: 0.46, fontSize: 12, bold: true, color: corT, fontFace: F, valign: 'middle', margin: 0 });
      var BW = 5.1, meta = r.meta != null ? r.meta : 1;
      s.addShape(pptx.ShapeType.roundRect, { x: 0.8, y: 4.32, w: BW, h: 0.16, fill: { color: 'E8EDF3' }, line: { color: 'E8EDF3', width: 0 }, rectRadius: 0.08 });
      if (r.icv != null && r.icv > 0) s.addShape(pptx.ShapeType.roundRect, { x: 0.8, y: 4.32, w: Math.max(0.16, BW * Math.min(1, r.icv)), h: 0.16, fill: { color: cor }, line: { color: cor, width: 0 }, rectRadius: 0.08 });
      var mx = 0.8 + BW * Math.min(1, meta);
      s.addShape(pptx.ShapeType.rect, { x: mx - 0.015, y: 4.22, w: 0.03, h: 0.36, fill: { color: NAVY }, line: { color: NAVY, width: 0 } });
      s.addText('meta ' + p1(meta), { x: Math.min(mx - 0.6, 0.8 + BW - 1.2), y: 4.58, w: 1.2, h: 0.24, fontSize: 9.5, color: MUT, fontFace: F, align: 'center', margin: 0 });
      var dv = r.desvio, dvT = dv == null ? '—' : ((dv > 0 ? '+' : '') + p1(dv));
      var kp = [['Meta do ciclo', p1(meta)], ['Desvio da meta', dvT], ['Capacidades', String(r.caps ? r.caps.length : 0)]];
      kp.forEach(function (k, i) {
        var kx = 0.8 + i * 1.74;
        s.addShape(pptx.ShapeType.roundRect, { x: kx, y: 4.98, w: 1.62, h: 0.78, fill: { color: BG }, line: { color: LINE, width: 0.75 }, rectRadius: 0.06 });
        s.addText(k[1], { x: kx, y: 5.02, w: 1.62, h: 0.42, fontSize: 18, bold: true, color: INK, fontFace: F, align: 'center', valign: 'middle', margin: 0 });
        s.addText(k[0], { x: kx, y: 5.44, w: 1.62, h: 0.26, fontSize: 9.5, color: MUT, fontFace: F, align: 'center', margin: 0 });
      });
      var msg = r.conforme
        ? 'Todos os indicadores e itens sob este objetivo estão em conformidade.'
        : (r.limitadoPorDeflatores
          ? 'Meta atingida, mas o objetivo não está em conformidade: há itens ou indicadores em atenção ou críticos. Situação limitada a Atenção.'
          : 'A situação segue o desempenho (% da meta) dos indicadores; os deflatores ao lado são os que mais pesam.');
      s.addShape(pptx.ShapeType.rect, { x: 0.8, y: 5.98, w: 0.05, h: 0.62, fill: { color: cor }, line: { color: cor, width: 0 } });
      s.addText(msg, { x: 0.98, y: 5.95, w: 4.92, h: 0.68, fontSize: 11.5, color: INK, fontFace: F, valign: 'middle', margin: 0 });
      s.addShape(pptx.ShapeType.roundRect, { x: 6.5, y: 1.65, w: 6.33, h: 5.15, fill: { color: 'FFFFFF' }, line: { color: LINE, width: 1 }, rectRadius: 0.1 });
      s.addText('INDICADORES DEFLATORES', { x: 6.8, y: 1.85, w: 4.2, h: 0.3, fontSize: 11, bold: true, color: MUT, fontFace: F, charSpacing: 1 });
      if (defl.length) s.addText(String(defl.length), { x: 11.8, y: 1.82, w: 0.73, h: 0.32, fontSize: 12, bold: true, color: INK, fontFace: F, align: 'center', valign: 'middle', fill: { color: 'EEF2F7' }, margin: 0 });
      s.addText(defl.length ? 'Itens e indicadores abaixo da meta' : 'Nenhum deflator — situação sob controle', { x: 6.8, y: 2.13, w: 5.7, h: 0.3, fontSize: 12, color: INK, fontFace: F, margin: 0 });
      /* desenha uma fatia de deflatores a partir de y0, na coluna x..x+cw */
      var linhasDefl = function (sl, lista, x, cw, y0) {
        var y = y0, RH = 0.5;
        lista.forEach(function (d) {
          var dc = SC[d.status] || SC['sem-dados'], dt = ST[d.status] || ST['sem-dados'];
          var ehItem = d.tipo === 'item' || d.tipo === 'componente';
          var nomeD = ehItem ? (d.nome || '') : ((d.codigo ? d.codigo + ' — ' : '') + (d.nome || ''));
          var subD = ehItem ? ('Item de ' + (d.indicadorPai || '—')) : [d.capacidade, d.dimensao].filter(Boolean).join(' · ');
          sl.addShape(pptx.ShapeType.line, { x: x, y: y + RH + 0.04, w: cw, h: 0, line: { color: 'EDF1F6', width: 0.75 } });
          sl.addShape(pptx.ShapeType.roundRect, { x: x, y: y + 0.04, w: 0.07, h: 0.42, fill: { color: dc }, line: { color: dc, width: 0 }, rectRadius: 0.03 });
          sl.addText(nomeD, { x: x + 0.2, y: y, w: cw - 2.5, h: 0.28, fontSize: 12, bold: true, color: INK, fontFace: F, valign: 'middle', fit: 'shrink', margin: 0 });
          sl.addText(subD, { x: x + 0.2, y: y + 0.28, w: cw - 2.5, h: 0.2, fontSize: 9, color: MUT, fontFace: F, valign: 'middle', fit: 'shrink', margin: 0 });
          sl.addText((MET.ROTULO[d.status] || d.status || '').toUpperCase(), { x: x + cw - 2.3, y: y + 0.04, w: 1.3, h: 0.42, fontSize: 9.5, bold: true, color: dt, fontFace: F, valign: 'middle', margin: 0 });
          sl.addText(d.pct != null ? p1(d.pct).replace(/,0%$/, '%') : '—', { x: x + cw - 1.0, y: y + 0.04, w: 1.0, h: 0.42, fontSize: 14, bold: true, color: INK, fontFace: F, align: 'right', valign: 'middle', margin: 0 });
          y += RH + 0.1;
        });
      };
      var P1 = 6, PN = 7, total = 1 + (defl.length > P1 ? Math.ceil((defl.length - P1) / PN) : 0);
      if (defl.length) {
        linhasDefl(s, defl.slice(0, P1), 6.8, 5.73, 2.6);
        if (defl.length > P1) s.addText('continua no próximo slide  ›', { x: 6.8, y: 6.42, w: 5.73, h: 0.28, fontSize: 10.5, color: MUT, fontFace: F, align: 'right', margin: 0 });
        for (var pg = 0; pg * PN + P1 < defl.length; pg++) {
          var s2 = pptx.addSlide(); s2.background = { color: BG };
          s2.addShape(pptx.ShapeType.rect, { x: 0.5, y: 0.42, w: 0.09, h: 0.82, fill: { color: cor }, line: { color: cor, width: 0 } });
          s2.addText('VALOR ESTRATÉGICO  ·  ICV  ·  DEFLATORES (continuação ' + (pg + 2) + '/' + total + ')', { x: 0.75, y: 0.36, w: 11.8, h: 0.3, fontSize: 11, bold: true, color: MUT, fontFace: F, charSpacing: 2 });
          s2.addText((oe.codigo ? oe.codigo + '  —  ' : '') + (oe.nome || 'Objetivo estratégico'), { x: 0.75, y: 0.68, w: 12.1, h: 0.62, fontSize: 24, bold: true, color: NAVY, fontFace: F, fit: 'shrink', valign: 'middle' });
          s2.addShape(pptx.ShapeType.roundRect, { x: 0.5, y: 1.65, w: 12.33, h: 5.15, fill: { color: 'FFFFFF' }, line: { color: LINE, width: 1 }, rectRadius: 0.1 });
          s2.addText('INDICADORES DEFLATORES', { x: 0.8, y: 1.85, w: 6, h: 0.3, fontSize: 11, bold: true, color: MUT, fontFace: F, charSpacing: 1 });
          linhasDefl(s2, defl.slice(P1 + pg * PN, P1 + (pg + 1) * PN), 0.8, 11.73, 2.3);
          s2.addText('Valor-E  ·  slide ' + (pg + 2) + ' de ' + total, { x: 0.5, y: 7.05, w: 12.3, h: 0.25, fontSize: 9.5, color: '94A3B8', fontFace: F, margin: 0 });
        }
      } else {
        s.addShape(pptx.ShapeType.ellipse, { x: 9.0, y: 3.2, w: 1.3, h: 1.3, fill: { color: TINT.ok }, line: { color: TINT.ok, width: 0 } });
        s.addText('✓', { x: 9.0, y: 3.2, w: 1.3, h: 1.3, fontSize: 44, bold: true, color: SC.ok, fontFace: F, align: 'center', valign: 'middle', margin: 0 });
        s.addText('Nenhum indicador em atenção ou crítico sob este objetivo.', { x: 6.8, y: 4.75, w: 5.73, h: 0.5, fontSize: 14, color: INK, fontFace: F, align: 'center' });
      }
      s.addText('Valor-E  ·  ' + (w.E && E.hoje ? E.hoje() : new Date().toISOString().slice(0, 10)), { x: 0.5, y: 7.05, w: 12.3, h: 0.25, fontSize: 9.5, color: '94A3B8', fontFace: F, margin: 0 });
      return pptx.write({ outputType: 'base64' });
    }).then(function (b64) {
      Mapris.baixarBin(nome('objetivo-' + String(oe.codigo || oe.id).replace(/[^A-Za-z0-9_-]+/g, ''), 'pptx'), b64, 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
      return true;
    });
  };

})(window);
