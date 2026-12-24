/* imprimir.js — pré-visualização de impressão da Folha de Dados (port de imprimir.php) */
(function () {
  'use strict';
  var h = Common.esc, nl = Common.nl2br;
  /** Campos digitados no editor (HTML) viram texto simples de uma linha. */
  function txt1(v) { v = String(v == null ? '' : v); try { return window.SisrelHtml ? window.SisrelHtml.texto(window.SisrelHtml.seguro(v)).replace(/\s*\n+\s*/g, ' ') : v.replace(/<[^>]*>/g, ''); } catch (e) { return v; } }
  function lista(l) { l = (l || []).filter(function (x) { return String(x === null || x === undefined ? '' : x).trim() !== ''; }); return l.length ? '<ul>' + l.map(function (x) { return '<li>' + h(x) + '</li>'; }).join('') + '</ul>' : ''; }
  /** Texto da folha: HTML do editor rico (saneado) ou texto simples legado. */
  function rico(v) {
    v = String(v === null || v === undefined ? '' : v); if (!v.trim()) return '';
    if (!/<\s*\/?\s*[a-z][^>]*>/i.test(v)) return nl(v);
    var t = document.createElement('div'); t.innerHTML = window.SisrelHtml ? window.SisrelHtml.seguro(v) : '';
    Array.prototype.forEach.call(t.querySelectorAll('img'), function (e) { e.remove(); });
    Array.prototype.forEach.call(t.querySelectorAll('input[type=checkbox]'), function (e) { var s = document.createElement('span'); s.textContent = e.hasAttribute('checked') ? '☑' : '☐'; e.parentNode.replaceChild(s, e); });
    return t.innerHTML;
  }
  function cheio(v) { return String(v === null || v === undefined ? '' : v).trim() !== ''; }
  function tabela(cols, rows, num) {
    var o = '<table><thead><tr>' + (num ? '<th>Item</th>' : '') + cols.map(function (c) { return '<th>' + h(c[1]) + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows = (rows || []).filter(function (r) { return cols.some(function (c) { return cheio(r && r[c[0]]); }); });
    if (!rows.length) return '';
    rows.forEach(function (r, i) { o += '<tr>' + (num ? '<td>' + (i + 1) + '</td>' : '') + cols.map(function (c) { return '<td>' + nl(r[c[0]]) + '</td>'; }).join('') + '</tr>'; });
    return o + '</tbody></table>';
  }
  function seqTxt(r, rot) {
    var s = r.seq || {}, o = [];
    function f(x, pre) {
      if (!x || typeof x !== 'object') return '';
      var a = x.alvo || '', via = x.via || 'fluxo';
      return pre + (a !== '' ? (rot[a] !== undefined ? rot[a] : '?') : 'seguinte') + (via !== 'fluxo' ? ' (' + (via === 'dados' ? 'documento' : 'mensagem') + (x.nome ? ': ' + x.nome : '') + ')' : '');
    }
    [['sim', 'SIM → '], ['nao', 'NÃO → '], ['proxima', '→ ']].forEach(function (k) { if (s[k[0]] && Object.keys(s[k[0]]).length) o.push(f(s[k[0]], k[1])); });
    [['sim', 'SIM'], ['nao', 'NÃO']].forEach(function (k) {
      ((s[k[0]] && s[k[0]].extras) || []).forEach(function (x) {
        if (!x) return;
        o.push(k[1] + ' + ' + (x.kind === 'processo' ? (x.direcao === 'entrada' ? 'recebe de ' : 'envia a ') + 'processo «' + (x.processo || '?') + '»' : 'evento') + (x.nome ? ': ' + x.nome : ''));
      });
    });
    (s.ramos || []).forEach(function (rm) { o.push(f(rm, (rm.rotulo || '') !== '' ? rm.rotulo + ' → ' : '→ ')); });
    return o.map(h).join('<br>');
  }
  /* remove títulos/seções sem conteúdo (itens não preenchidos não saem na impressão) */
  function limpaVazios(raiz) {
    Array.prototype.forEach.call(raiz.querySelectorAll('table'), function (tb) { if (!Array.prototype.some.call(tb.querySelectorAll('td'), function (c) { return c.textContent.trim(); })) tb.remove(); });
    Array.prototype.forEach.call(raiz.querySelectorAll('p.v, div.v'), function (p) { if (!p.textContent.trim() || p.textContent.trim() === '—') p.remove(); });
    function vazioApos(t, ate) {
      var n = t.nextElementSibling;
      while (n && !n.matches(ate)) {
        if (n.querySelector('svg,img')) return false;
        var tds = n.matches('table') ? n : (n.querySelector ? n.querySelector('table') : null);
        if (tds) { if (Array.prototype.some.call(tds.querySelectorAll('td'), function (c) { return c.textContent.trim(); })) return false; }
        else if (n.textContent.trim()) return false;
        n = n.nextElementSibling;
      }
      return true;
    }
    Array.prototype.forEach.call(raiz.querySelectorAll('h3'), function (t) { if (vazioApos(t, 'h2,h3,.pag-diag,.rodape')) t.remove(); });
    Array.prototype.forEach.call(raiz.querySelectorAll('h2'), function (t) {
      if (t.parentNode.classList.contains('pag-diag')) { if (!document.getElementById('diag') || !document.getElementById('diag').textContent.trim() && !document.getElementById('diag').querySelector('svg')) { if (!document.getElementById('tmp')) t.parentNode.remove(); } return; }
      if (vazioApos(t, 'h2,.pag-diag,.rodape')) t.remove();
    });
  }
  // ---------- PDF direto (jsPDF): garante a página do diagrama em paisagem em qualquer sistema ----------
  function textoDe(n) {
    var o = '';
    (function rec(x) {
      Array.prototype.forEach.call(x.childNodes, function (c) {
        if (c.nodeType === 3) { o += c.nodeValue.replace(/\s+/g, ' '); return; }
        if (c.nodeType !== 1) return;
        var t = c.tagName;
        if (t === 'BR') { o += '\n'; return; }
        if (t === 'LI') { if (o && o.slice(-1) !== '\n') o += '\n'; o += '• '; rec(c); return; }
        var blk = /^(P|DIV|UL|OL|H\d|BLOCKQUOTE)$/.test(t);
        if (blk && o && o.slice(-1) !== '\n') o += '\n';
        rec(c);
        if (blk && o.slice(-1) !== '\n') o += '\n';
      });
    })(n);
    return o.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '').replace(/[\u2192]/g, '->').replace(/[\u2610\u2611]/g, '[ ]');
  }
  function svgParaCanvas(svgTxt, cb) {
    /* html-seguro: SVG gerado pelo bpmn-js (saveSVG), usado só para rasterizar; rótulos saem como texto */
    var div = document.createElement('div'); div.innerHTML = svgTxt; var sv = div.querySelector('svg');
    var vb = (sv.getAttribute('viewBox') || '').split(/[\s,]+/).map(parseFloat), W = parseFloat(sv.getAttribute('width')) || vb[2] || 1000, H = parseFloat(sv.getAttribute('height')) || vb[3] || 600;
    if (!sv.getAttribute('xmlns')) sv.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    sv.setAttribute('width', W); sv.setAttribute('height', H);
    var esc = 2, img = new Image();
    img.onload = function () { var c = document.createElement('canvas'); c.width = Math.round(W * esc); c.height = Math.round(H * esc); var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); cb(c); };
    img.onerror = function () { cb(null); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(sv));
  }
  function gerarPdf(nomeArq) {
    var doc = document.querySelector('.fimp .doc'); if (!doc) return;
    if (!nomeArq) nomeArq = 'folha-' + document.title.replace(/^Folha de Dados — /, '').replace(/[^A-Za-z0-9_-]+/g, '_') + '.pdf';
    var jp = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait', compress: true });
    var PW = 595.28, PH = 841.89, M = 42, TW = PW - 2 * M, y = M, titulo = document.title.replace(/^Folha de Dados — /, '');
    function nova(orient) { jp.addPage('a4', orient || 'portrait'); y = M; }
    function larg() { return jp.internal.pageSize.getWidth(); }
    function alt() { return jp.internal.pageSize.getHeight(); }
    function garante(hh) { if (y + hh > alt() - M - 6) nova(jp.internal.pageSize.getWidth() > jp.internal.pageSize.getHeight() ? 'landscape' : 'portrait'); }
    function par(txt, tam, estilo, cor, indent, centro) {
      jp.setFont('helvetica', estilo || 'normal'); jp.setFontSize(tam); jp.setTextColor(cor || 0);
      var lh = tam * 1.28, ls = jp.splitTextToSize(String(txt), larg() - 2 * M - (indent || 0));
      ls.forEach(function (l) { garante(lh); jp.text(l, centro ? larg() / 2 : M + (indent || 0), y + tam, centro ? { align: 'center' } : undefined); y += lh; });
    }
    function tabela(tb) {
      var linhas = Array.prototype.map.call(tb.querySelectorAll('tr'), function (tr) { return { cab: !!tr.querySelector('th'), cel: Array.prototype.map.call(tr.children, function (c) { return textoDe(c); }) }; });
      if (!linhas.length) return;
      var nc = Math.max.apply(null, linhas.map(function (l) { return l.cel.length; })), mx = [];
      for (var c = 0; c < nc; c++) mx[c] = Math.max(6, Math.min(60, Math.max.apply(null, linhas.map(function (l) { return Math.sqrt(String(l.cel[c] || '').length + 1) * 4 + 4; }))));
      var soma = mx.reduce(function (a, b) { return a + b; }, 0), ws = mx.map(function (v) { return Math.max(34, TW * v / soma); }), sw = ws.reduce(function (a, b) { return a + b; }, 0); ws = ws.map(function (v) { return v * TW / sw; });
      var cab = linhas.filter(function (l) { return l.cab; })[0];
      function desenha(l, isCab) {
        jp.setFont('helvetica', isCab ? 'bold' : 'normal'); jp.setFontSize(8.6);
        var cels = ws.map(function (w, i) { return jp.splitTextToSize(String(l.cel[i] || ''), w - 8); }), nl = Math.max.apply(null, cels.map(function (a) { return a.length; })), rh = nl * 11 + 6;
        if (y + rh > alt() - M - 6) { nova('portrait'); if (!isCab && cab) desenha(cab, true); }
        var x = M; ws.forEach(function (w, i) {
          if (isCab) { jp.setFillColor(232, 235, 238); jp.rect(x, y, w, rh, 'F'); }
          jp.setDrawColor(150); jp.rect(x, y, w, rh); jp.setTextColor(0); jp.setFont('helvetica', isCab ? 'bold' : 'normal'); jp.setFontSize(8.6);
          cels[i].forEach(function (t, k) { jp.text(t, x + 4, y + 10 + k * 11); }); x += w;
        }); y += rh;
      }
      linhas.forEach(function (l) { desenha(l, l.cab); }); y += 8;
    }
    // rodapé do documento: quadro com os dados de elaboração e aprovação
    function quadroAssinaturas(n, ypos) {
      var itens = Array.prototype.map.call(n.querySelectorAll('span'), function (e) { var t = (e.textContent || '').replace(/\s+/g, ' ').trim(), i = t.indexOf(':'); return i < 0 ? { r: t, v: '' } : { r: t.slice(0, i).trim(), v: t.slice(i + 1).trim() }; });
      if (!itens.length) return 0;
      /* padrão ABNT: signatários um abaixo do outro, linha centralizada de ~7 cm, nome/cargo e papel (Times 12) */
      var cx = larg() / 2, y0 = ypos + 4, y = y0 + 34;
      jp.setTextColor(0); jp.setDrawColor(0); jp.setLineWidth(0.6);
      itens.forEach(function (it) {
        jp.line(cx - 100, y, cx + 100, y); jp.setFont('times', 'normal'); jp.setFontSize(12);
        var yy = y + 14; jp.splitTextToSize(it.v || '—', larg() - 2 * M).slice(0, 2).forEach(function (l) { jp.text(l, cx, yy, { align: 'center' }); yy += 14; });
        jp.text(it.r, cx, yy, { align: 'center' }); y = yy + 40;
      });
      return y - ypos - 20;
    }
    if (window.RelCfg) y = RelCfg.pdfCabLivre(jp, y, M, PW - M, 'helvetica', function (t) { return String(t); });
    var fila = [], diagEl = null;
    Array.prototype.forEach.call(doc.children, function (n) {
      var t = n.tagName, c = n.className || '';
      if (/pag-diag/.test(c)) { diagEl = n; fila.push({ k: 'diag', n: n }); return; }
      if (/rc-cabmil/.test(c)) return;   /* o cabeçalho da organização já é desenhado por pdfCabLivre: evita o cabeçalho em duplicidade */
      if (/rodape/.test(c)) { fila.push({ k: 'rod', n: n }); return; }
      fila.push({ k: t, n: n, c: c });
    });
    var pend = fila.slice();
    function passo() {
      while (pend.length) {
        var it = pend.shift(), n = it.n;
        if (it.k === 'H1') { par(n.textContent, /sub/.test(it.c) ? 13 : 15, 'bold', 0, 0, true); y += /sub/.test(it.c) ? 8 : 2; }
        else if (it.k === 'H2') { garante(40); y += 8; par(n.textContent, 11, 'bold', 0); y += 3; }
        else if (it.k === 'H3') { garante(30); y += 4; par(n.textContent, 10, 'bold', 0); y += 2; }
        else if (it.k === 'TABLE') tabela(n);
        else if (it.k === 'rod') { garante(190); y += 6; y += quadroAssinaturas(n, y) + 6; }
        else if (it.k === 'diag') {
          var sv = n.querySelector('svg'); nova('landscape'); par('6. DIAGRAMA DO PROCESSO (FLUXO BPMN)', 11, 'bold', 0); y += 4;
          if (!sv) { par('Diagrama não disponível.', 10, 'normal', 90); continue; }
          svgParaCanvas(new XMLSerializer().serializeToString(sv), function (cv) {
            if (cv) {
              var aw = larg() - 2 * M, ah = alt() - y - M - 10, r = Math.min(aw / cv.width, ah / cv.height), iw = cv.width * r, ih = cv.height * r;
              jp.addImage(cv.toDataURL('image/jpeg', 0.93), 'JPEG', M + (aw - iw) / 2, y, iw, ih, undefined, 'FAST');
            } else { par('Não foi possível desenhar o diagrama.', 10, 'normal', 90); }
            nova('portrait'); passo();
          });
          return;
        }
        else if (n.textContent.trim()) { par(textoDe(n), 9.8, 'normal', 0); y += 4; }
      }
      // fecha: remove página em branco final, numera e salva
      var np = jp.getNumberOfPages(); if (np > 1 && y <= M + 1) { jp.deletePage(np); np--; }
      for (var i = 1; i <= np; i++) {
        jp.setPage(i); var W = jp.internal.pageSize.getWidth(), Hh = jp.internal.pageSize.getHeight();
        jp.setFont('helvetica', 'normal'); jp.setFontSize(7.5); jp.setTextColor(120);
        jp.text('Valor-E · Folha de Dados — ' + titulo, M, Hh - 20); jp.text('Página ' + i + ' de ' + np, W - M, Hh - 20, { align: 'right' });
      }
      Common.baixar(nomeArq, jp.output('blob'));
    }
    passo();
  }
  window.__folhaPdf = gerarPdf;

  Common.pagina('imprimir', function () {
    var id = Common.id(), p = API.buscar(id);
    if (!p) { Common.ir('#/cenarios'); return; }
    var d = API.dados(p), F = d.folha, A = d.atividades.slice().sort(function (a, b) { return (parseFloat(a.ordem) || 0) - (parseFloat(b.ordem) || 0); });
    document.title = 'Folha de Dados — ' + p.nome;
    var rot = {}; A.forEach(function (r) { var t = String(r.atividade || r.descricao || ''); rot[r.uid || ''] = (r.ordem === undefined || r.ordem === null ? '' : r.ordem) + ' ' + (Array.from(t).length > 40 ? Array.from(t).slice(0, 39).join('') + '…' : t); });
    var tipos = {}; Object.keys(Bpmn.tipos).forEach(function (k) { tipos[k] = Bpmn.tipos[k][4]; });
    var KA = { dados: 'Documento', sistema: 'Sistema', mensagem: 'Mensagem', subprocesso: 'Subprocesso', processo: 'Processo externo', anotacao: 'Anotação', normativo: 'Normativo' };
    var x = '<div class="fimp"><div class="barra"><a class="btn btn-sm btn-outline-light" href="#/folha?id=' + id + '">← Voltar</a><b style="flex:1">Pré-visualização de impressão</b><button class="btn btn-sm btn-light" data-on-click="window.__folhaPdf()"><i class="bi bi-filetype-pdf"></i> Baixar PDF (diagrama em paisagem)</button><button class="btn btn-sm btn-warning" data-on-click="window.print()"><i class="bi bi-printer"></i> Imprimir</button></div><div class="doc">';
    x += (window.RelCfg ? RelCfg.cabecalhoHtml() : '') + '<h1>Folha de Dados do Processo</h1><h1 class="sub">' + h(p.nome) + '</h1>';
    var pc = E.processoCarregar(id) || {}, macro = pc.macro_id ? (DB.one('SELECT nome FROM macroprocessos WHERE id = ?', [pc.macro_id]) || {}).nome : '';
    function par2(rot, v) { return cheio(v) ? '<tr><td style="width:30%"><b>' + h(rot) + '</b></td><td>' + rico(v) + '</td></tr>' : ''; }
    function quadro(l) { var t = l.join(''); return t ? '<table><tbody>' + t + '</tbody></table>' : ''; }
    x += '<h2>1. IDENTIFICAÇÃO E GOVERNANÇA</h2>' + quadro([par2('Código / ID', F.codigo), par2('Versão e data', F.versao_data), par2('Macroprocesso', macro), par2('Área responsável', pc.om_responsavel), par2('Dono do processo', F.dono), par2('Analista de processos', F.analista)]);
    x += '<h2>2. ESCOPO E OBJETIVO</h2>' + quadro([par2('Objetivo', F.objetivo), par2('Evento de início', F.escopo_inicio), par2('Evento de fim', F.escopo_fim), par2('Escopo (limites)', F.escopo)]);
    x += '<h2>3. ENTRADAS E SAÍDAS</h2>' + quadro([par2('Fornecedores', F.sipoc_fornecedores), par2('Entradas', F.sipoc_entradas), par2('Saídas', F.sipoc_saidas), par2('Clientes', F.sipoc_clientes)]);
    x += '<h2>4. DETALHAMENTO DAS ATIVIDADES</h2><table><thead><tr><th>ID</th><th>Nome da tarefa / gateway</th><th>Tipo BPMN</th><th>Responsável (raia)</th><th>Descrição</th><th>Sistema</th></tr></thead><tbody>';
    A.forEach(function (r) {
      if (!r.tipo && !r.descricao && !r.atividade) return;
      x += '<tr><td>' + h(r.ordem === undefined || r.ordem === null ? '' : r.ordem) + '</td><td>' + (r.atividade ? '<b>' + h(r.atividade) + '</b>' : '') + '</td><td>' + h(tipos[r.tipo || ''] || '') + '</td><td>' + h(r.responsavel) + '</td><td>' + nl(r.descricao);
      var sq = seqTxt(r, rot); if (sq) x += '<br><small><i>' + sq + '</i></small>';
      (r.anexos || []).forEach(function (a) { x += '<br><small><i>' + h(KA[a.kind || ''] || '') + ': ' + h(a.nome) + '</i></small>'; });
      x += '</td><td>' + h(r.sistema || '') + '</td></tr>';
    });
    x += '</tbody></table>';
    x += '<h2>5. INDICADORES DE DESEMPENHO (KPIs) E SLAs</h2>' + quadro([par2('Tempo médio de execução', F.lead_time), par2('Indicadores', F.kpis)]) + (function () {
      try {
        var L = window.IndCtx ? window.IndCtx.linhas({ processo: p.id }) : []; if (!L.length) return '';
        return '<h3>Indicadores cadastrados do processo</h3><table><thead><tr><th>Indicador</th><th>Meta</th><th>Ciclo de medição</th><th>Último valor</th><th>Situação</th><th>Responsável</th></tr></thead><tbody>' +
          L.map(function (z) { return '<tr><td>' + h((z.codigo ? z.codigo + ' — ' : '') + z.nome) + '</td><td>' + h(z.meta == null ? '—' : String(Math.round(z.meta * 100) / 100)) + (z.unidade ? ' ' + h(z.unidade) : '') + '</td><td>' + h(z.ciclo + ' · ' + z.periodicidade) + '</td><td>' + h(z.valor == null ? '—' : String(Math.round(z.valor * 100) / 100)) + (z.mes ? ' (' + h(z.mes) + ')' : '') + '</td><td>' + h(z.situacao) + '</td><td>' + h(z.responsavel || '—') + '</td></tr>'; }).join('') + '</tbody></table>';
      } catch (e) { return ''; }
    })() + (function () {
      try {
        var R = window.IndCtx ? window.IndCtx.riscosDe({ processo: p.id }) : []; if (!R.length) return '';
        return '<h3>Riscos do processo</h3><table><thead><tr><th>Código</th><th>Risco</th><th>Criticidade</th><th>Status</th><th>Responsável</th></tr></thead><tbody>' +
          R.map(function (r) { return '<tr><td>' + h(r.codigo || '') + '</td><td>' + h(r.nome) + '</td><td>' + h((r.nivel_res || r.nivel_medio || 'Não avaliado') + (r.nivel_res ? ' (residual)' : '')) + '</td><td>' + h(r.status || '') + '</td><td>' + h(r.responsavel || '—') + '</td></tr>'; }).join('') + '</tbody></table>';
      } catch (e) { return ''; }
    })();
    x += '<div class="pag-diag"><h2>6. DIAGRAMA DO PROCESSO (FLUXO BPMN)</h2><div class="diag" id="diag">' + (p.bpmn_xml ? '<span class="text-muted">Carregando diagrama…</span>' : '') + '</div></div>';
    x += '<div class="rodape"><span>Analista de processos: ' + h(txt1(F.analista)) + '</span><span>Dono do processo: ' + h(txt1(F.dono)) + '</span></div></div></div>';
    if (p.bpmn_xml) x += '<div id="tmp" style="position:absolute;left:-9999px;top:0;width:1600px;height:900px"></div>';
    /* html-seguro: rico(): texto saneado por SisrelHtml.seguro (lista branca); nl() escapa */
    document.getElementById('fraiz').innerHTML = x;
    limpaVazios(document.getElementById('fraiz'));
    if (!p.bpmn_xml) return;
    try {
      var m = new BpmnJS({ container: '#tmp' });
      return Promise.resolve(m.importXML(p.bpmn_xml)).then(function () {
        try {
          if (m._diagram && m._diagram.setFlags && window.E && E.flagsDoProcesso) {
            var mapaF = {};
            E.flagsDoProcesso(id).forEach(function (f) {
              if (m._diagram.elements && m._diagram.elements[f.elemento]) {
                var tt = (f.riscos || []).map(function (r) { return (r.codigo ? r.codigo + ' — ' : '') + r.nome; }).join('\n');
                mapaF[f.elemento] = { n: (f.riscos || []).length, titulo: ((f.riscos || []).length ? (f.riscos.length + ' risco(s)') : 'Bandeira') + (tt ? '\n' + tt : '') };
              }
            });
            m._diagram.setFlags(mapaF);
          }
        } catch (eFlag) {}
        return m.saveSVG();
      }).then(function (s) {
        /* html-seguro: SVG gerado pelo bpmn-js (saveSVG); rótulos serializados como texto; a CSP bloqueia script embutido */
        document.getElementById('diag').innerHTML = s.svg.replace(/^<\?xml[^>]*\?>/, ''); document.getElementById('tmp').remove();
      }).catch(function (e) { document.getElementById('diag').textContent = 'Não foi possível desenhar o diagrama.'; });
    } catch (e) { document.getElementById('diag').textContent = 'Não foi possível desenhar o diagrama.'; }
  });
})();
