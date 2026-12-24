/* diagrama.js — visualização/edição do diagrama BPMN gerado */
(function () {
  'use strict';
  /* sufixo aleatório do identificador, a partir do gerador criptográfico do navegador */
  function uidAlea() { var a = new Uint32Array(1); (window.crypto || window.msCrypto).getRandomValues(a); return (a[0] % 1296).toString(36); }

  var esc = Common.esc;
  Common.pagina('diagrama', function () {
    var ID = Common.id(), p = API.buscar(ID);
    if (!p) { Common.ir('#/processos'); return; }
    if (!p.bpmn_xml) { Common.ir('#/folha?id=' + ID); return; }
    var NOME = p.nome, XML = p.bpmn_xml, slug = NOME.replace(/[^A-Za-z0-9À-ÿ_-]+/g, '_');
    var ativ = JSON.parse(p.atividades_json || '[]') || [], op = JSON.parse(p.opcoes_json || '{}') || {};
    var hashOk = !p.bpmn_hash || String(p.bpmn_hash).indexOf('n1:') <= 0 || p.bpmn_hash === API.hash(ativ, op);
    var desat = p.bpmn_origem === 'gerado' && !hashOk, desatEdit = p.bpmn_origem === 'editado' && !hashOk;
    document.title = 'Diagrama — ' + NOME;
    document.getElementById('fraiz').innerHTML =
      '<div class="diag-wrap"><div class="ftopbar no-print">'
      + '<a class="marca" href="#/folha?id=' + esc(ID) + '"><i class="bi bi-arrow-left-circle"></i> Folha de dados</a>'
      + '<div class="titulo"><i class="bi bi-diagram-3"></i> ' + esc(NOME) + '</div><span class="status-salvo" id="st">Pronto</span>'
      + '<div class="btn-group btn-group-sm"><button class="btn btn-outline-light" id="bZi" title="Aumentar"><i class="bi bi-zoom-in"></i></button><button class="btn btn-outline-light" id="bZo" title="Diminuir"><i class="bi bi-zoom-out"></i></button><button class="btn btn-outline-light" id="bFit" title="Ajustar à tela"><i class="bi bi-arrows-fullscreen"></i></button></div>'
      + '<button class="btn btn-outline-light btn-sm" id="bAnx" title="Selecione uma atividade no diagrama e clique aqui (ou use o botão direito sobre ela)"><i class="bi bi-paperclip"></i> Anexar ao selecionado</button>'
      + '<div class="btn-group btn-group-sm"><button class="btn btn-outline-light dropdown-toggle" data-bs-toggle="dropdown"><i class="bi bi-box-arrow-up"></i> Exportar</button><ul class="dropdown-menu dropdown-menu-end">'
      + '<li><a class="dropdown-item" href="#" id="eBpmn">BPMN 2.0 (.bpmn)</a></li><li><a class="dropdown-item" href="#" id="eSvg">Imagem vetorial (.svg)</a></li><li><a class="dropdown-item" href="#" id="ePng">Imagem (.png)</a></li><li><a class="dropdown-item" href="#" id="ePdf">PDF</a></li></ul></div>'
      + '<button class="btn btn-outline-light btn-sm" id="bImp" title="Lê um arquivo BPMN 2.0 (.bpmn/.xml), preenche o item 4 da folha e mantém o desenho original do diagrama"><i class="bi bi-box-arrow-in-down"></i> Importar .bpmn</button><input type="file" id="fImp" accept=".bpmn,.xml,application/xml,text/xml" hidden>'
      + '<button class="btn btn-outline-light btn-sm" id="bReg" title="Descarta alterações manuais e refaz a partir do item 4"><i class="bi bi-arrow-repeat"></i> Regenerar da folha</button>'
      + '<button class="btn btn-warning btn-sm fw-semibold" id="bSalvar"><i class="bi bi-save"></i> Salvar diagrama</button></div>'
      + ((desat || desatEdit) ? '<div class="aviso-bar no-print"><i class="bi bi-exclamation-triangle"></i> O item 4 da folha foi alterado depois que este diagrama foi gerado. ' + (desatEdit ? 'Este diagrama tem edições manuais — regenerar as descartará.' : '') + ' <a href="#" id="aReg">Regenerar agora</a></div>' : '')
      + '<div id="bpmn-canvas"></div></div>';

    var $ = function (s) { return document.querySelector(s); };
    var m = null, st = function (t) { $('#st').textContent = t; };
    function ajustar() { try { var c = m.get('canvas'); c.zoom('fit-viewport'); } catch (e) { console.warn(e); } }
    function zoomD(f) { var c = m.get('canvas'); c.zoom(c.zoom() * f); }

    // ---------------- bandeiras de risco ----------------
    function nomeElem(id) { var e = m && m._diagram && m._diagram.elements && m._diagram.elements[id]; return e ? (e.name || '') : ''; }
    function atualizarFlags() {
      var mapa = {}; E.flagsDoProcesso(ID).forEach(function (f) {
        var t = f.riscos.map(function (r) { return (r.codigo ? r.codigo + ' — ' : '') + r.nome; }).join('\n');
        if (m._diagram.elements[f.elemento]) mapa[f.elemento] = { n: f.riscos.length, titulo: (f.riscos.length ? f.riscos.length + ' risco(s):\n' + t : 'Sem riscos ainda') + '\n(clique para abrir)' };
      });
      m._diagram.setFlags(mapa);
    }
    function avisoOrfas(orf) {
      var b = $('#avOrf'); if (b) b.remove();
      if (!orf || !orf.length) return;
      var d = document.createElement('div'); d.id = 'avOrf'; d.className = 'aviso-bar no-print';
      d.innerHTML = '<i class="bi bi-flag"></i> ' + orf.length + ' bandeira(s) apontam para atividades que não existem neste diagrama. Os riscos continuam no módulo de riscos. <a href="#" id="aOrf">Remover essas bandeiras (mantendo os riscos)</a>';
      $('#bpmn-canvas').parentNode.insertBefore(d, $('#bpmn-canvas'));
      $('#aOrf').onclick = function (e) { e.preventDefault(); orf.forEach(function (f) { E.flagExcluir(f.id, 'manter'); }); d.remove(); atualizarFlags(); };
    }
    function modalRisco(elId) {
      var nome = nomeElem(elId), fid = E.flagDoElemento(ID, elId, nome); atualizarFlags();
      var F = E.flagCarregar(fid), edit = 0, M, box = document.createElement('div');
      box.className = 'modal fade'; box.tabIndex = -1;
      box.innerHTML = '<div class="modal-dialog modal-lg modal-dialog-scrollable"><div class="modal-content"><div class="modal-header"><h6 class="modal-title"><i class="bi bi-flag-fill text-danger"></i> Riscos da atividade: <b id="mrNome"></b></h6><button class="btn-close" data-bs-dismiss="modal"></button></div>'
        + '<div class="modal-body"><div id="mrLista" class="mb-3"></div><div class="cartao mb-0"><h2 id="mrTit" style="font-size:13px"></h2><div class="corpo"><div class="row g-2">'
        + '<div class="col-md-2 campo"><label>Código</label><input class="form-control" id="mrCod" maxlength="20"></div>'
        + '<div class="col-md-6 campo"><label>Nome do risco *</label><input class="form-control" id="mrNomeR" maxlength="500" placeholder="Evento de risco"></div>'
        + '<div class="col-md-4 campo"><label>Categoria</label><select class="form-select" id="mrCat"></select></div></div>'
        + '<div class="text-danger small mt-2" id="mrErro"></div></div></div></div>'
        + '<div class="modal-footer"><button class="btn btn-outline-danger btn-sm me-auto" id="mrDelFlag"><i class="bi bi-trash"></i> Remover bandeira</button><button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Fechar</button><button class="btn btn-success btn-sm" id="mrSalvar"><i class="bi bi-plus-lg"></i> Salvar risco</button></div></div></div>';
      document.body.appendChild(box);
      var q = function (s) { return box.querySelector(s); };
      q('#mrNome').textContent = F.tarefa || nome || elId;
      q('#mrCat').innerHTML = '<option value="">— selecione —</option>' + E.CATEGORIAS.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
      function formNovo() { edit = 0; q('#mrTit').textContent = 'Novo risco nesta atividade'; q('#mrCod').value = E.proximoCodigoRisco(); q('#mrNomeR').value = ''; q('#mrCat').value = ''; q('#mrSalvar').innerHTML = '<i class="bi bi-plus-lg"></i> Salvar risco'; q('#mrErro').textContent = ''; }
      function lista() {
        var rs = E.flagsDoProcesso(ID).filter(function (f) { return f.id === fid; })[0].riscos;
        q('#mrLista').innerHTML = rs.length ? '<table class="tabela"><thead><tr><th>Código</th><th>Risco</th><th>Categoria</th><th>Nível</th><th></th></tr></thead><tbody>' + rs.map(function (r) {
          var nv = r.nivel_res || r.nivel_medio; return '<tr><td><b>' + esc(r.codigo || '') + '</b></td><td>' + esc(r.nome) + '</td><td>' + esc(r.categoria || '—') + '</td><td>' + (nv ? '<span class="nv ' + esc(nv.replace(/ /g, '-')) + '">' + esc(nv) + '</span>' : '<span class="nv nd">—</span>') + '</td>'
            + '<td class="text-end text-nowrap"><button class="btn btn-sm btn-outline-secondary" data-ed="' + esc(r.id) + '" title="Editar código, nome e categoria"><i class="bi bi-pencil"></i></button> <a class="btn btn-sm btn-outline-success" href="#/risco?id=' + esc(r.id) + '" data-bs-dismiss="modal" title="Abrir no módulo de riscos (causas, controles, planos)"><i class="bi bi-box-arrow-up-right"></i></a> <button class="btn btn-sm btn-outline-danger" data-ex="' + esc(r.id) + '" title="Excluir o risco"><i class="bi bi-trash"></i></button></td></tr>';
        }).join('') + '</tbody></table>' : '<div class="ajuda">Nenhum risco nesta atividade ainda. Preencha o formulário abaixo.</div>';
        Array.prototype.forEach.call(q('#mrLista').querySelectorAll('[data-ed]'), function (b) { b.onclick = function () {
          var id = +b.getAttribute('data-ed'), r = rs.filter(function (x) { return x.id === id; })[0]; edit = id; q('#mrTit').textContent = 'Editar risco ' + (r.codigo || ''); q('#mrCod').value = r.codigo || ''; q('#mrNomeR').value = r.nome; q('#mrCat').value = r.categoria || ''; q('#mrSalvar').innerHTML = '<i class="bi bi-check-lg"></i> Salvar alterações'; q('#mrNomeR').focus(); }; });
        Array.prototype.forEach.call(q('#mrLista').querySelectorAll('[data-ex]'), function (b) { b.onclick = function () { if (!confirm('Excluir este risco? Ele também será excluído do módulo de riscos (com causas, controles e planos).')) return; E.riscoExcluir(+b.getAttribute('data-ex')); formNovo(); lista(); atualizarFlags(); }; });
      }
      q('#mrSalvar').onclick = function () {
        try {
          var d = { codigo: q('#mrCod').value, nome: q('#mrNomeR').value, categoria: q('#mrCat').value };
          if (edit) E.riscoEditarBasico(edit, d); else E.flagRiscoAdicionar(fid, d);
          formNovo(); lista(); atualizarFlags(); q('#mrNomeR').focus();
        } catch (e) { q('#mrErro').textContent = MsgErro.texto(e); }
      };
      q('#mrNomeR').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); q('#mrSalvar').click(); } });
      q('#mrDelFlag').onclick = function () {
        var n = E.flagsDoProcesso(ID).filter(function (f) { return f.id === fid; })[0].riscos.length;
        if (!confirm(n ? 'Remover a bandeira e os ' + n + ' risco(s) dela? Os riscos também serão excluídos do módulo de riscos.' : 'Remover a bandeira desta atividade?')) return;
        E.flagExcluir(fid, 'riscos'); M.hide();
      };
      M = new bootstrap.Modal(box); box.addEventListener('hidden.bs.modal', function () { M.dispose(); box.remove(); atualizarFlags(); });
      formNovo(); lista(); M.show(); box.addEventListener('shown.bs.modal', function () { q('#mrNomeR').focus(); });
    }
    function salvarD() {
      st('Salvando…');
      return Promise.all([m.saveXML({ format: true }), m.saveSVG()]).then(function (r) {
        var res = API.acao('salvar_bpmn', { id: ID, xml: r[0].xml, svg: r[1].svg });
        if (res.ok) { var orf = E.flagsSincronizar(ID); atualizarFlags(); st('Diagrama salvo ✓' + (orf.length ? ' — ' + orf.length + ' bandeira(s) sem atividade correspondente' : '')); avisoOrfas(orf); } else { st('Erro ao salvar'); alert(res.erro); }
      });
    }
    function regenerar() {
      if (!confirm('Regenerar o diagrama a partir do item 4? Edições manuais feitas no diagrama serão descartadas.')) return;
      var r = API.acao('gerar', { id: ID });
      if (r.ok) Common.recarregar(); else alert(r.erro);
    }
    // Converte o SVG do diagrama em canvas. Funciona nos navegadores embutidos (WKWebView/WebView2/WebKitGTK):
    // usa data URI (blob de SVG falha em alguns WebKit), fixa fontes e dimensões e tenta um segundo caminho se o primeiro falhar.
    function svgParaCanvas(svg, cb, falha) {
      svg = String(svg).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
      var d = new DOMParser().parseFromString(svg, 'image/svg+xml'), raiz = d.documentElement;
      if (!raiz || d.getElementsByTagName('parsererror').length) { alert('Falha ao renderizar a imagem: o diagrama contém caracteres inválidos.'); return; }
      var vb = (raiz.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number), lw = parseFloat(raiz.getAttribute('width')) || vb[2] || 1000, lh = parseFloat(raiz.getAttribute('height')) || vb[3] || 600;
      if (!(lw > 0) || isNaN(lw)) lw = 1000; if (!(lh > 0) || isNaN(lh)) lh = 600;
      raiz.setAttribute('width', lw); raiz.setAttribute('height', lh);
      if (!raiz.getAttribute('xmlns')) raiz.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      if (!raiz.getAttribute('xmlns:xlink')) raiz.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
      try {
        var bg = d.createElementNS('http://www.w3.org/2000/svg', 'rect');
        bg.setAttribute('x', '0'); bg.setAttribute('y', '0'); bg.setAttribute('width', '100%'); bg.setAttribute('height', '100%');
        bg.setAttribute('fill', '#ffffff');
        if (raiz.firstChild) raiz.insertBefore(bg, raiz.firstChild); else raiz.appendChild(bg);
      } catch (e) {}
      raiz.setAttribute('style', 'background:#ffffff;font-family:Arial,Helvetica,sans-serif');
      raiz.setAttribute('font-family', 'Arial, Helvetica, sans-serif');
      try {
        var fos = raiz.querySelectorAll('foreignObject');
        for (var fi = fos.length - 1; fi >= 0; fi--) fos[fi].parentNode.removeChild(fos[fi]);
      } catch (e) {}
      var txt = new XMLSerializer().serializeToString(raiz), motivo = '';
      if (txt.indexOf('<?xml') !== 0) txt = '<?xml version="1.0" encoding="UTF-8"?>' + txt;
      var utf8 = unescape(encodeURIComponent(txt)), tentativas = [
        function () { return 'data:image/svg+xml;base64,' + btoa(utf8); },
        function () { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(txt); },
        function () { return URL.createObjectURL(new Blob([txt], { type: 'image/svg+xml;charset=utf-8' })); }
      ];
      var esc_ = Math.min(2, 4096 / lw, 4096 / lh, Math.sqrt(12000000 / Math.max(1, lw * lh))); if (!(esc_ > 0) || isNaN(esc_)) esc_ = 1;
      function fim(i, e) {
        if (e) motivo = MsgErro.texto(e);
        if (i >= tentativas.length) { if (falha) falha(motivo); else alert('Falha ao renderizar a imagem' + (motivo ? ' (' + motivo + ')' : '') + '. Use a exportação em SVG (.svg) ou BPMN.'); return; }
        tentar(i);
      }
      function tentar(i) {
        var img = new Image(), u = tentativas[i](), feito = false;
        function desenhar() {
          if (feito) return; feito = true;
          try {
            var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(lw * esc_)); c.height = Math.max(1, Math.round(lh * esc_));
            var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
            c.toDataURL('image/png'); // falha (SecurityError) se o canvas ficou marcado
            if (u.indexOf('blob:') === 0) URL.revokeObjectURL(u);
            cb(c);
          } catch (e) { fim(i + 1, e); }
        }
        img.onload = function () { if (img.decode) { img.decode().then(desenhar, desenhar); } else desenhar(); };
        img.onerror = function () { if (u.indexOf('blob:') === 0) URL.revokeObjectURL(u); fim(i + 1, 'imagem não carregada'); };
        img.src = u;
      }
      tentar(0);
    }
    function canvasBlob(c, cb) {
      if (c.toBlob) { try { c.toBlob(function (b) { if (b) cb(b); else cb(dataUrlBlob(c.toDataURL('image/png'))); }, 'image/png'); return; } catch (e) { } }
      cb(dataUrlBlob(c.toDataURL('image/png')));
    }
    function dataUrlBlob(u) { var p = u.split(','), bin = atob(p[1]), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: 'image/png' }); }
    $('#bAnx').onclick = function () {
      var sid = m && m._diagram && m._diagram.selectedIds && m._diagram.selectedIds[0], its = sid ? menuFolha(sid) : null;
      its = (its || []).filter(function (x) { return /^ax\d$/.test(x.id); });
      if (!its.length) { st('Selecione antes uma atividade (clique nela) para anexar.'); alert('Clique primeiro numa atividade do diagrama e depois em “Anexar ao selecionado”. Também é possível clicar nela com o botão direito.'); return; }
      var rc = this.getBoundingClientRect();
      popLista({ x: rc.left, y: rc.bottom + 4 }, 'Anexar a «' + nomeElem(sid) + '»', its.map(function (x) { return [x.id, x.icone + ' ' + x.label.replace(/^Anexar /, '').replace('…', '')]; }), function (idx) { its.filter(function (x) { return x.id === idx; })[0].acao({ x: rc.left, y: rc.bottom + 40 }); });
    };
    $('#bZi').onclick = function () { zoomD(1.2); }; $('#bZo').onclick = function () { zoomD(1 / 1.2); }; $('#bFit').onclick = ajustar;
    $('#bImp').onclick = function () { $('#fImp').click(); };
    $('#fImp').onchange = function () {
      var f = this.files[0]; this.value = ''; if (!f) return;
      if (!confirm('Importar «' + f.name + '»: as atividades do item 4 serão substituídas pelas do arquivo e o desenho original do diagrama é mantido (posições e linhas) quando o arquivo o traz; sem ele, o diagrama é redesenhado no formato do Valor-E. Bandeiras de risco ligadas às atividades antigas ficarão sem vínculo. Continuar?')) return;
      var r = new FileReader(); r.onload = function () {
        var res; try { res = API.acao('importar_bpmn', { id: ID, xml: String(r.result) }); } catch (e) { res = { ok: false, erro: MsgErro.texto(e) }; }
        if (!res.ok) { alert('Não foi possível importar o arquivo: ' + res.erro); return; }
        try { sessionStorage.setItem('diagImp' + ID, JSON.stringify({ n: res.n, raias: res.raias, avisos: (res.avisos || []).slice(0, 14) })); } catch (e) { /* sem armazenamento */ }
        Common.recarregar();
      }; r.readAsText(f);
    };
    (function () {   // resultado da última importação (a página é recarregada depois de importar)
      var raw = null; try { raw = sessionStorage.getItem('diagImp' + ID); sessionStorage.removeItem('diagImp' + ID); } catch (e) { raw = null; }
      if (!raw) return; var o; try { o = JSON.parse(raw); } catch (e) { return; }
      setTimeout(function () { st('Importado: ' + o.n + ' elemento(s) em ' + o.raias + ' raia(s) — item 4 preenchido ✓'); if (o.avisos && o.avisos.length) alert('Pontos de atenção da importação:\n- ' + o.avisos.join('\n- ')); }, 400);
    })();
    $('#bSalvar').onclick = salvarD; $('#bReg').onclick = regenerar;
    if ($('#aReg')) $('#aReg').onclick = function (e) { e.preventDefault(); regenerar(); };
    $('#eBpmn').onclick = function (e) { e.preventDefault(); m.saveXML({ format: true }).then(function (x) { Common.baixar(slug + '.bpmn', x.xml, 'application/xml'); st('Exportado (.bpmn) ✓'); }); };
    $('#eSvg').onclick = function (e) { e.preventDefault(); atualizarFlags(); m.saveSVG().then(function (s) { Common.baixar(slug + '.svg', s.svg, 'image/svg+xml'); st('Exportado (.svg) ✓'); }); };
    $('#ePng').onclick = function (e) { e.preventDefault(); atualizarFlags(); m.saveSVG().then(function (s) { svgParaCanvas(s.svg, function (c) { canvasBlob(c, function (b) { Common.baixar(slug + '.png', b); st('Exportado (.png) ✓'); }); }, function (mot) { Common.baixar(slug + '.svg', s.svg, 'image/svg+xml'); st('Não foi possível gerar o PNG neste ambiente' + (mot ? ' (' + mot + ')' : '') + '; o diagrama foi salvo em SVG.'); alert('Não foi possível gerar o PNG neste ambiente' + (mot ? ' (' + mot + ')' : '') + '.\nO diagrama foi salvo em SVG (imagem vetorial), que abre em qualquer programa.'); }); }); };
    $('#ePdf').onclick = function (e) {
      e.preventDefault();
      atualizarFlags();
      m.saveSVG().then(function (s) { svgParaCanvas(s.svg, function (c) {
        var cf = window.RelCfg ? RelCfg.get() : {}, hc = cf.militar ? 100 + 14 * RelCfg.linhasCab(cf).length : 0;
        var d = new window.jspdf.jsPDF({ orientation: c.width > c.height + hc ? 'landscape' : 'portrait', unit: 'px', format: [c.width, c.height + hc], compress: true });
        if (hc) RelCfg.pdfCabLivre(d, 12, 0, c.width, 'helvetica', function (t) { return String(t); });
        d.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, hc, c.width, c.height, undefined, 'FAST'); Common.baixar(slug + '.pdf', d.output('blob')); st('Exportado (PDF) ✓');
      }); });
    };
    document.addEventListener('keydown', function (e) { if (!document.getElementById('st')) return; if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); salvarD(); } });
    window.addEventListener('resize', function () { if (m && document.getElementById('bpmn-canvas')) ajustar(); });

    m = new BpmnJS({ container: '#bpmn-canvas' });
    window.__m = m;
    // ---- menu do botão direito ligado ao item 4: inserir antes/depois, renomear, excluir (folha e diagrama ficam sempre iguais) ----
    function dadosFolha() {
      var q = API.buscar(ID); if (!q) return null;
      return { p: q, ativ: JSON.parse(q.atividades_json || '[]') || [], op: JSON.parse(q.opcoes_json || '{}') || {}, folha: JSON.parse(q.folha_json || '{}') || {} };
    }
    // mantém o cursor/visão perto da última tarefa inserida (a página é recarregada após cada alteração)
    var focoAtual = '';
    function guardarFoco(d, ativ) {
      try {
        var antes = {}; (d.ativ || []).forEach(function (x) { antes[x.uid] = true; });
        var nova = ''; (ativ || []).forEach(function (x) { if (!antes[x.uid]) nova = x.uid; });
        var cont = document.getElementById('bpmn-canvas');
        var sc = [], depth = 0, el = cont;
        while (el) { if (el.scrollLeft || el.scrollTop) sc.push([depth, el.scrollLeft, el.scrollTop]); el = el.parentElement; depth++; }
        if (cont) Array.prototype.forEach.call(cont.querySelectorAll('div'), function (d, k) { if (d.scrollLeft || d.scrollTop) sc.push([1000 + k, d.scrollLeft, d.scrollTop]); });
        var se = document.scrollingElement; sc.push([-1, se ? se.scrollLeft : 0, se ? se.scrollTop : 0]);
        sessionStorage.setItem('diagFoco' + ID, JSON.stringify({ uid: nova || focoAtual || '', sc: sc }));
        focoAtual = '';
      } catch (e) { /* sem armazenamento: segue sem foco */ }
    }
    function restaurarFoco() {
      var raw = null; try { raw = sessionStorage.getItem('diagFoco' + ID); sessionStorage.removeItem('diagFoco' + ID); } catch (e) { raw = null; }
      if (!raw) return; var f; try { f = JSON.parse(raw); } catch (e) { return; }
      var cont = document.getElementById('bpmn-canvas'); if (!cont) return;
      var alvo = f.uid && /^[A-Za-z0-9]+$/.test(f.uid) ? cont.querySelector('[data-element-id$="_' + f.uid + '"]') : null;
      if (alvo && alvo.scrollIntoView) { try { alvo.scrollIntoView({ block: 'center', inline: 'center' }); } catch (e) { alvo.scrollIntoView(); } }
      else {   // sem elemento novo (ex.: exclusão): devolve a rolagem exatamente onde estava
        (f.sc || []).forEach(function (r) {
          var e2 = cont, k; if (r[0] < 0) e2 = document.scrollingElement; else if (r[0] >= 1000) e2 = cont.querySelectorAll('div')[r[0] - 1000]; else for (k = 0; k < r[0] && e2; k++) e2 = e2.parentElement;
          if (e2) { e2.scrollLeft = r[1]; e2.scrollTop = r[2]; }
        });
      }
    }
    function aplicarItem7(d, ativ, msg) {
      guardarFoco(d, ativ);
      var r = API.acao('gerar', { id: ID, nome: d.p.nome, folha: d.folha, atividades: API.renumerar(ativ), opcoes: d.op });
      if (!r.ok) { alert('Não foi possível atualizar: ' + r.erro); return; }
      st(msg); Common.recarregar();
    }
    function confirmaRefazer() {
      return !(p.bpmn_origem === 'editado') || confirm('A alteração atualiza o item 4 e refaz o diagrama. Ajustes manuais de posição serão descartados. Continuar?');
    }
    function uidDe(eid) { var mm = /^(?:Activity|Gateway|Event)_(.+)$/.exec(eid || ''); return mm ? mm[1] : null; }
    function popTipos(pos, titulo, cb) {
      var old = document.getElementById('dg-tipos'); if (old) old.remove();
      var bx = document.createElement('div'); bx.id = 'dg-tipos';
      bx.style.cssText = 'position:fixed;z-index:3000;background:#fff;border:1px solid #cfd8e3;border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.25);max-height:70vh;overflow:auto;width:290px;padding:6px 0;font-size:13px';
      var t = document.createElement('div'); t.style.cssText = 'padding:4px 12px 6px;font-weight:700;color:#0b2447;border-bottom:1px solid #e9ecef'; t.textContent = titulo; bx.appendChild(t);
      BPMN_GRUPOS.forEach(function (g) {
        if (g.g === 'Artefatos') return;
        var gh = document.createElement('div'); gh.style.cssText = 'padding:6px 12px 2px;font-size:11px;color:#6c757d;text-transform:uppercase'; gh.textContent = g.g; bx.appendChild(gh);
        g.itens.forEach(function (i) {
          var it = document.createElement('div'); it.style.cssText = 'display:flex;align-items:center;gap:8px;padding:4px 12px;cursor:pointer';
          var ic = document.createElement('span'); ic.innerHTML = BPMN_ICON(i[0]); /* html-seguro: ícone SVG literal da tabela interna */
          var tx = document.createElement('span'); tx.textContent = i[1]; it.appendChild(ic); it.appendChild(tx);
          it.addEventListener('mouseenter', function () { it.style.background = '#f1f5fb'; }); it.addEventListener('mouseleave', function () { it.style.background = ''; });
          it.addEventListener('click', function () { bx.remove(); cb(i[0]); });
          bx.appendChild(it);
        });
      });
      document.body.appendChild(bx);
      bx.style.left = Math.max(8, Math.min(pos.x, window.innerWidth - 300)) + 'px'; bx.style.top = Math.max(8, Math.min(pos.y, window.innerHeight - bx.offsetHeight - 8)) + 'px';
      setTimeout(function () { document.addEventListener('mousedown', function f(e) { if (!bx.contains(e.target)) { bx.remove(); document.removeEventListener('mousedown', f); } }); }, 0);
    }
    function popLista(pos, titulo, itens, cb) {
      var old = document.getElementById('dg-tipos'); if (old) old.remove();
      var bx = document.createElement('div'); bx.id = 'dg-tipos';
      bx.style.cssText = 'position:fixed;z-index:3000;background:#fff;border:1px solid #cfd8e3;border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.25);max-height:70vh;overflow:auto;width:300px;padding:6px 0;font-size:13px';
      var t = document.createElement('div'); t.style.cssText = 'padding:4px 12px 6px;font-weight:700;color:#0b2447;border-bottom:1px solid #e9ecef'; t.textContent = titulo; bx.appendChild(t);
      itens.forEach(function (i) {
        var it = document.createElement('div'); it.style.cssText = 'padding:5px 12px;cursor:pointer'; it.textContent = i[1];
        it.addEventListener('mouseenter', function () { it.style.background = '#f1f5fb'; }); it.addEventListener('mouseleave', function () { it.style.background = ''; });
        it.addEventListener('click', function () { bx.remove(); cb(i[0]); });
        bx.appendChild(it);
      });
      document.body.appendChild(bx);
      bx.style.left = Math.max(8, Math.min(pos.x, window.innerWidth - 310)) + 'px'; bx.style.top = Math.max(8, Math.min(pos.y, window.innerHeight - bx.offsetHeight - 8)) + 'px';
      setTimeout(function () { document.addEventListener('mousedown', function f(e) { if (!bx.contains(e.target)) { bx.remove(); document.removeEventListener('mousedown', f); } }); }, 0);
    }
    // caixa de texto própria (o prompt() do navegador não funciona em todas as janelas nativas)
    function pedirTexto(rot, atual, cb) {
      var ov = document.createElement('div'), bx = document.createElement('div'), lb = document.createElement('label'), inp = document.createElement('input'), lin = document.createElement('div'), bc = document.createElement('button'), bo = document.createElement('button');
      ov.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;background:rgba(0,0,0,.35);z-index:3000;display:flex;align-items:center;justify-content:center';
      bx.style.cssText = 'background:#fff;border-radius:10px;padding:16px;width:420px;max-width:92vw;box-shadow:0 10px 40px rgba(0,0,0,.3)';
      lb.textContent = rot; lb.style.cssText = 'display:block;font-weight:600;margin-bottom:8px';
      inp.type = 'text'; inp.className = 'form-control'; inp.value = atual || '';
      lin.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:12px';
      bc.type = 'button'; bc.className = 'btn btn-outline-secondary btn-sm'; bc.textContent = 'Cancelar';
      bo.type = 'button'; bo.className = 'btn btn-primary btn-sm'; bo.textContent = 'OK';
      lin.appendChild(bc); lin.appendChild(bo); bx.appendChild(lb); bx.appendChild(inp); bx.appendChild(lin); ov.appendChild(bx); document.body.appendChild(ov);
      function fim(ok) { var v = inp.value; ov.remove(); if (ok) cb(v); }
      bc.addEventListener('click', function () { fim(false); }); bo.addEventListener('click', function () { fim(true); });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); fim(true); } else if (e.key === 'Escape') fim(false); });
      setTimeout(function () { inp.focus(); inp.select(); }, 30);
    }
    function anexar(uid, pos, kind, rot) {
      pedirTexto(rot + ' — nome:', '', function (n) { if (String(n).trim() === '') return; anexar2(uid, pos, kind, rot, n); });
    }
    function anexar2(uid, pos, kind, rot, n) {
      focoAtual = uid;
      var fim = function (dir, ev) {
        if (!confirmaRefazer()) return;
        var d = dadosFolha(); if (!d) return; var r = d.ativ.filter(function (x) { return x.uid === uid; })[0]; if (!r) return;
        if (!Array.isArray(r.anexos)) r.anexos = [];
        var a = { kind: kind, direcao: dir || 'saida', nome: String(n).trim().slice(0, 200), alvo: '' }; if (ev) a.evtipo = ev;
        r.anexos.push(a); aplicarItem7(d, d.ativ, 'Anexo incluído no item 4 ✓');
      };
      if (kind === 'evento') popLista(pos, 'Tipo de evento', [['intermediario', 'Evento intermediário'], ['mensagem', 'Evento de mensagem'], ['fim', 'Evento de fim']], function (ev) { fim('saida', ev); });
      else if (kind === 'subprocesso' || kind === 'anotacao' || kind === 'normativo') fim('saida');
      else popLista(pos, rot + ' — sentido', [['entrada', 'Entrada (a atividade recebe/usa)'], ['saida', 'Saída (a atividade produz/envia)']], function (dir) { fim(dir); });
    }
    function destino(uid, pos, ramo, rot, via) {
      var d = dadosFolha(); if (!d) return;
      var itens = API.renumerar(d.ativ).filter(function (x) { return x.uid !== uid; }).map(function (x) { return [x.uid, x.ordem + ' · ' + (x.atividade || x.descricao || BPMN_ROTULO[x.tipo] || '(sem nome)')]; });
      if (!itens.length) { alert('Não há outra atividade para indicar.'); return; }
      popLista(pos, rot + ' — para onde segue?', itens, function (alvo) {
        if (!confirmaRefazer()) return;
        var d2 = dadosFolha(); if (!d2) return; var r = d2.ativ.filter(function (x) { return x.uid === uid; })[0]; if (!r) return;
        if (!r.seq || typeof r.seq !== 'object') r.seq = {};
        if (!r.seq[ramo] || typeof r.seq[ramo] !== 'object') r.seq[ramo] = { via: 'fluxo', nome: '' };
        r.seq[ramo].alvo = alvo; r.seq[ramo].via = via || r.seq[ramo].via || 'fluxo';
        aplicarItem7(d2, d2.ativ, rot + ' definido no item 4 ✓');
      });
    }
    function inserir(uid, depois, tipo) {
      if (/^auto_fim_/.test(uid)) { uid = uid.slice(9); depois = true; }   // fim automático de um ramo: insere ao final do ramo
      if (!confirmaRefazer()) return;
      var d = dadosFolha(); if (!d) return;
      var refRow = d.ativ.filter(function (x) { return x.uid === uid; })[0];
      var ord = API.renumerar(d.ativ), k = ord.map(function (r) { return r.uid; }).indexOf(uid), pos;
      if (uid === 'auto_ini') pos = 0; else if (uid === 'auto_fim') pos = ord.length; else pos = k < 0 ? ord.length : (depois ? k + 1 : k);
      var nv = { uid: 'u' + Date.now().toString(36) + uidAlea(), tipo: tipo, ordem: 0, entrada: '', atividade: BPMN_ROTULO[tipo] || 'Nova atividade', descricao: '', saida: '', responsavel: (ord[Math.max(0, Math.min(ord.length - 1, k < 0 ? 0 : k))] || {}).responsavel || '', seq: {}, anexos: [] };
      if (refRow && refRow.ramo) {   // a tarefa inserida continua no mesmo ramo (SIM/NÃO) — nunca cruza com o outro
        nv.ramo = { gw: refRow.ramo.gw, lado: refRow.ramo.lado };
        if (!depois) ord.forEach(function (g) { ['sim', 'nao'].forEach(function (l) { if (g.seq && g.seq[l] && g.seq[l].alvo === uid) g.seq[l].alvo = nv.uid; }); });
      }
      /* ligações explícitas (diagrama importado ou com destino escolhido): o elemento novo entra NO MEIO do fluxo, sem deixar ninguém sem conexão */
      if (refRow && !(refRow.seq && refRow.seq.modo === 'divergente')) {
        var px = refRow.seq && refRow.seq.proxima;
        if (depois && px && (px.alvo || px.sem)) {
          nv.seq = { proxima: { alvo: px.alvo || '', via: px.via || 'fluxo', nome: px.nome || '' } }; if (px.sem) nv.seq.proxima.sem = true;
          refRow.seq.proxima = { alvo: nv.uid, via: 'fluxo', nome: '' };
        }
      }
      if (!depois && refRow) ord.forEach(function (g) {
        if (!g.seq || g === refRow) return;
        if (g.seq.proxima && g.seq.proxima.alvo === uid) g.seq.proxima.alvo = nv.uid;
        ['sim', 'nao'].forEach(function (l) { if (g.seq[l] && g.seq[l].alvo === uid) g.seq[l].alvo = nv.uid; });
        (Array.isArray(g.seq.ramos) ? g.seq.ramos : []).forEach(function (rm) { if (rm && rm.alvo === uid) rm.alvo = nv.uid; });
      });
      ord.splice(pos, 0, nv);
      ord.forEach(function (r, i) { r.ordem = i + 1; });
      aplicarItem7(d, ord, 'Elemento inserido no item 4 ✓');
    }
    function criarRamo(uid, lado) {
      if (!confirmaRefazer()) return;
      var d = dadosFolha(); if (!d) return; var gw = d.ativ.filter(function (x) { return x.uid === uid; })[0]; if (!gw) return;
      var ord = API.renumerar(d.ativ), k = ord.indexOf(gw);
      ord.forEach(function (x, i) { if (x.ramo && x.ramo.gw === uid && i > k) k = i; });
      var nv = { uid: 'u' + Date.now().toString(36) + uidAlea(), tipo: 'bpmn:Task', ordem: 0, entrada: '', atividade: 'Nova atividade', descricao: '', saida: '', responsavel: gw.responsavel || '', seq: {}, anexos: [], ramo: { gw: uid, lado: lado } };
      ord.splice(k + 1, 0, nv); ord.forEach(function (x, i) { x.ordem = i + 1; });
      if (!gw.seq || typeof gw.seq !== 'object') gw.seq = {};
      if (!gw.seq.modo) gw.seq.modo = 'divergente';
      gw.seq[lado] = { alvo: nv.uid, via: 'fluxo', nome: (gw.seq[lado] && gw.seq[lado].nome) || '', extras: (gw.seq[lado] && gw.seq[lado].extras) || [] };
      aplicarItem7(d, ord, 'Tarefa do ' + (lado === 'sim' ? 'SIM' : 'NÃO') + ' criada e item 4 atualizado ✓');
    }
    /* ---- gateways (regras BPMN 2.0): ramos, condição, fluxo padrão, separação/junção ---- */
    function ehGw(r) { return !!r && BPMN_CAT(r.tipo) === 'gateway'; }
    function gwDivergente(r) { return !r.seq || r.seq.modo !== 'convergente'; }
    function ramosGw(gw) { if (!gw.seq || typeof gw.seq !== 'object') gw.seq = {}; if (!Array.isArray(gw.seq.ramos)) gw.seq.ramos = []; return gw.seq.ramos; }
    function novoRamoGw(uid) {
      if (!confirmaRefazer()) return;
      var d = dadosFolha(); if (!d) return; var gw = d.ativ.filter(function (x) { return x.uid === uid; })[0]; if (!gw) return;
      var evt = gw.tipo === 'bpmn:EventBasedGateway', tipo = evt ? 'bpmn:MessageEvent' : 'bpmn:Task';
      var ord = API.renumerar(d.ativ), k = ord.indexOf(gw), rs = ramosGw(gw);
      rs.forEach(function (rm) { var j = ord.map(function (x) { return x.uid; }).indexOf(rm.alvo); if (j > k) k = j; });
      var nv = { uid: 'u' + Date.now().toString(36) + uidAlea(), tipo: tipo, ordem: 0, entrada: '', atividade: BPMN_ROTULO[tipo] || 'Nova atividade', descricao: '', saida: '', responsavel: gw.responsavel || '', seq: {}, anexos: [] };
      ord.splice(k + 1, 0, nv); ord.forEach(function (x, i) { x.ordem = i + 1; });
      gw.seq.modo = 'divergente'; rs.push({ alvo: nv.uid, rotulo: '', via: 'fluxo', nome: '' });
      aplicarItem7(d, ord, 'Ramo adicionado ao gateway ✓');
    }
    function ramoDe(uid, pos, titulo, cb) {
      var d = dadosFolha(); if (!d) return; var gw = d.ativ.filter(function (x) { return x.uid === uid; })[0]; if (!gw) return;
      var nomes = {}; API.renumerar(d.ativ).forEach(function (x) { nomes[x.uid] = x.ordem + ' · ' + (x.atividade || x.descricao || BPMN_ROTULO[x.tipo] || '(sem nome)'); });
      var itens = ramosGw(gw).filter(function (rm) { return rm.alvo && nomes[rm.alvo]; }).map(function (rm) { return [rm.alvo, nomes[rm.alvo] + (rm.padrao ? ' (padrão)' : (rm.rotulo ? ' [' + rm.rotulo + ']' : ''))]; });
      if (!itens.length) { alert('O gateway ainda não tem ramos com destino. Use «Adicionar ramo».'); return; }
      popLista(pos, titulo, itens, cb);
    }
    function condicaoRamo(uid, alvo) {
      var d0 = dadosFolha(); if (!d0) return; var g0 = d0.ativ.filter(function (x) { return x.uid === uid; })[0]; if (!g0) return;
      var rm0 = ramosGw(g0).filter(function (x) { return x.alvo === alvo; })[0]; if (!rm0) return;
      pedirTexto('Condição do ramo (ex.: Valor acima de R$ 10 mil):', rm0.rotulo || '', function (n) {
        if (!confirmaRefazer()) return; var d = dadosFolha(); if (!d) return; var g = d.ativ.filter(function (x) { return x.uid === uid; })[0]; var rm = ramosGw(g).filter(function (x) { return x.alvo === alvo; })[0]; if (!rm) return;
        rm.rotulo = String(n).slice(0, 120); if (rm.rotulo) rm.padrao = false; aplicarItem7(d, d.ativ, 'Condição definida ✓');
      });
    }
    function padraoRamo(uid, alvo) {
      if (!confirmaRefazer()) return; var d = dadosFolha(); if (!d) return; var g = d.ativ.filter(function (x) { return x.uid === uid; })[0]; if (!g) return;
      ramosGw(g).forEach(function (rm) { rm.padrao = (rm.alvo === alvo); if (rm.padrao) rm.rotulo = ''; });
      aplicarItem7(d, d.ativ, 'Fluxo padrão definido ✓');
    }
    function funcaoGw(uid) {
      if (!confirmaRefazer()) return; var d = dadosFolha(); if (!d) return; var g = d.ativ.filter(function (x) { return x.uid === uid; })[0]; if (!g || g.tipo === 'bpmn:EventBasedGateway') return;
      if (!g.seq || typeof g.seq !== 'object') g.seq = {};
      if (gwDivergente(g)) { g.seq = { modo: 'convergente', proxima: { alvo: '', via: 'fluxo', nome: '' } }; } else { g.seq = { modo: 'divergente' }; }
      aplicarItem7(d, d.ativ, gwDivergente(g) ? 'Gateway transformado em separação ✓' : 'Gateway transformado em junção ✓');
    }
    function renomear(uid) {
      var d0 = dadosFolha(); if (!d0) return; var r0 = d0.ativ.filter(function (x) { return x.uid === uid; })[0]; if (!r0) return;
      pedirTexto('Nome da atividade (item 4):', r0.atividade || r0.descricao || '', function (n) { renomear2(uid, n); });
    }
    function renomear2(uid, n) {
      focoAtual = uid;
      var d = dadosFolha(); if (!d) return; var r = d.ativ.filter(function (x) { return x.uid === uid; })[0]; if (!r) return;
      if (!confirmaRefazer()) return; r.atividade = String(n).slice(0, 300); aplicarItem7(d, d.ativ, 'Nome atualizado no item 4 ✓');
    }
    function excluir7(uid) {
      var d = dadosFolha(); if (!d) return; var r = d.ativ.filter(function (x) { return x.uid === uid; })[0]; if (!r) return;
      if (!confirm('Excluir "' + (r.atividade || r.descricao || BPMN_ROTULO[r.tipo] || 'elemento') + '" do item 4 e do diagrama? A numeração será refeita.')) return;
      if (!confirmaRefazer()) return;
      var antes = API.renumerar(d.ativ.slice()), kx = antes.indexOf(r), nxt = null, rkey = function (z) { return z.ramo ? z.ramo.gw + '|' + z.ramo.lado : ''; };
      for (var q = kx + 1; q < antes.length; q++) if (rkey(antes[q]) === rkey(r)) { nxt = antes[q]; break; }
      var rest = d.ativ.filter(function (x) { return x.uid !== uid; }), sai = {}; sai[uid] = true;
      for (var ch = true; ch;) { ch = false; rest = rest.filter(function (x) { if (x.ramo && sai[x.ramo.gw]) { sai[x.uid] = true; ch = true; return false; } return true; }); }   // excluir uma decisão leva junto os seus ramos
      rest.forEach(function (g) { ['sim', 'nao'].forEach(function (l) { if (g.seq && g.seq[l] && g.seq[l].alvo === uid) g.seq[l].alvo = nxt && !sai[nxt.uid] ? nxt.uid : ''; }); });
      (function limpa(o) { if (!o || typeof o !== 'object') return; Object.keys(o).forEach(function (k) { if (o[k] === uid && (k === 'alvo' || k === 'assoc')) o[k] = ''; else limpa(o[k]); }); })(rest);
      aplicarItem7(d, rest, 'Elemento excluído ✓');
    }
    /* ---- raias: inserir, renomear, excluir (vazia) e mover atividade de raia ---- */
    function nomesRaias() {
      var d = dadosFolha(); if (!d) return []; var l = [];
      (d.op.raias || []).concat(d.ativ.map(function (x) { return String(x.responsavel || '').trim(); })).forEach(function (n) { n = String(n || '').trim(); if (n && l.indexOf(n) < 0) l.push(n); });
      return l;
    }
    function nomeDaRaia(eid) {
      var mm = new RegExp('<(?:\\w+:)?lane\\b[^>]*?\\bid="' + eid + '"[^>]*?\\bname="([^"]*)"').exec(XML || '') || new RegExp('<(?:\\w+:)?lane\\b[^>]*?\\bname="([^"]*)"[^>]*?\\bid="' + eid + '"').exec(XML || ''); if (!mm) return '';
      return mm[1].replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    }
    function novaRaia() { pedirTexto('Nome da nova raia (responsável / área):', '', function (n) { if (String(n).trim()) novaRaia2(n); }); }
    function novaRaia2(n) {
      if (!confirmaRefazer()) return; var d = dadosFolha(); if (!d) return; n = String(n).trim().slice(0, 120);
      d.op.raias = Array.isArray(d.op.raias) ? d.op.raias : []; if (d.op.raias.indexOf(n) < 0 && nomesRaias().indexOf(n) < 0) d.op.raias.push(n);
      aplicarItem7(d, d.ativ, 'Raia «' + n + '» incluída ✓');
    }
    function renomearRaia(velho) { pedirTexto('Novo nome da raia:', velho, function (n) { if (String(n).trim() && n.trim() !== velho) renomearRaia2(velho, n); }); }
    function renomearRaia2(velho, n) {
      if (!confirmaRefazer()) return; var d = dadosFolha(); if (!d) return; n = n.trim().slice(0, 120);
      var vz = (velho === 'Sem responsável');
      d.ativ.forEach(function (x) { var rr = String(x.responsavel || '').trim(); if (rr === velho || (vz && rr === '')) x.responsavel = n; });
      var rs0 = (d.op.raias || []).map(function (x) { return x === velho ? n : x; });
      d.op.raias = rs0.filter(function (x, i) { return rs0.indexOf(x) === i; }); d.op.raias_ordem = true;
      aplicarItem7(d, d.ativ, 'Raia renomeada ✓');
    }
    function excluirRaia(nome) {
      var d = dadosFolha(); if (!d) return;
      if (d.ativ.some(function (x) { return String(x.responsavel || '').trim() === nome; })) { alert('A raia «' + nome + '» tem atividades. Mova as atividades para outra raia antes de excluí-la.'); return; }
      if (!confirmaRefazer()) return; d.op.raias = (d.op.raias || []).filter(function (x) { return x !== nome; });
      aplicarItem7(d, d.ativ, 'Raia excluída ✓');
    }
    function moverRaia(uid, pos) {
      var itens = nomesRaias().map(function (n) { return [n, n]; }).concat([['__nova__', '＋ Nova raia…']]);
      popLista(pos, 'Mover para a raia', itens, function (n0) {
        if (n0 === '__nova__') { pedirTexto('Nome da nova raia (responsável / área):', '', function (nn) { if (String(nn).trim()) mover2(String(nn).trim().slice(0, 120)); }); } else mover2(n0);
      });
      function mover2(n) {
        if (!confirmaRefazer()) return; var d = dadosFolha(); if (!d) return; var r = d.ativ.filter(function (x) { return x.uid === uid; })[0]; if (!r) return;
        r.responsavel = n; aplicarItem7(d, d.ativ, 'Atividade movida para a raia «' + n + '» ✓');
      }
    }
    function menuRaia(eid) {
      var it = [{ id: 'raia_nova', label: 'Inserir raia…', icone: '☰', acao: function () { novaRaia(); } }], nm = /^Lane_\d+$/.test(eid || '') ? nomeDaRaia(eid) : '';
      if (nm) {
        it.push({ id: 'edit', label: 'Renomear raia «' + nm + '»… (duplo clique)', icone: '✎', acao: function () { renomearRaia(nm); } });
        if (nm !== 'Sem responsável') it.push({ id: 'raia_exc', label: 'Excluir raia «' + nm + '»', icone: '✕', acao: function () { excluirRaia(nm); } });
      }
      return it;
    }
    // excluir um anexo (artefato) ou processo externo direto no diagrama — o item 4 não tem mais campo de anexos
    function linhasOrd(d) { return API.renumerar(d.ativ.slice()); }
    function excluirAnexo(uid, k) {
      var d0 = dadosFolha(); if (!d0) return;
      /* o que originou este desenho: anexo do item 4, retorno por mensagem/documento de uma conexão, evento de ramo ou linha de artefato */
      var o = null, aid = 'Art_' + uid + '_' + k;
      try { o = (Bpmn.gerar(d0.p.nome, API.renumerar(d0.ativ.slice()), API.opcoesBpmn(d0.op)).artOrigem || {})[aid] || null; } catch (e) { o = null; }
      if (!o) { alert('Este elemento não é um anexo removível pelo diagrama.'); return; }
      if (!confirm(o.t === 'conexao' ? (o.volta ? 'Excluir este anexo? O retorno indicado na conexão será removido.' : 'Excluir este anexo? A conexão passa a seguir apenas pelo fluxo.') : 'Excluir este anexo?')) return; if (!confirmaRefazer()) return;
      var d = dadosFolha(); if (!d) return;
      var row = function (u) { return d.ativ.filter(function (x) { return x.uid === u; })[0]; }, r = row(o.uid), rest = d.ativ;
      if (o.t === 'linha') rest = d.ativ.filter(function (x) { return x.uid !== o.uid; });
      else if (!r) return;
      else if (o.t === 'anexo') { if (!Array.isArray(r.anexos) || !r.anexos[o.k]) return; r.anexos.splice(o.k, 1); }
      else if (o.t === 'extra') { var lg = r.seq && r.seq[o.lado]; if (!lg || !Array.isArray(lg.extras)) return; lg.extras.splice(o.k, 1); }
      else if (o.t === 'conexao') {
        var cx = o.c === 'ramos' ? (r.seq && r.seq.ramos && r.seq.ramos[o.k]) : (r.seq && r.seq[o.c]); if (!cx || typeof cx !== 'object') return;
        if (o.volta) cx.alvo = ''; cx.via = 'fluxo'; cx.nome = '';
      } else return;
      focoAtual = uid; aplicarItem7(d, rest, 'Anexo excluído ✓');
    }
    function excluirExterno(n) {
      var d = dadosFolha(); if (!d) return; var nomes = [];
      linhasOrd(d).forEach(function (r) { (r.anexos || []).forEach(function (a) { if (a && a.kind === 'processo' && String(a.nome || '').trim() !== '' && nomes.indexOf(String(a.nome).trim()) < 0) nomes.push(String(a.nome).trim()); }); });
      var nm = nomes[n - 1]; if (!nm) return;
      if (!confirm('Excluir o processo externo «' + nm + '»?')) return; if (!confirmaRefazer()) return;
      d.ativ.forEach(function (r) { if (Array.isArray(r.anexos)) r.anexos = r.anexos.filter(function (a) { return !(a && a.kind === 'processo' && String(a.nome || '').trim() === nm); }); });
      aplicarItem7(d, d.ativ, 'Processo externo excluído ✓');
    }
    function menuFolha(eid) {
      var ma = /^Art_([A-Za-z0-9]+)_(\d+)$/.exec(eid || '');
      if (ma) return [{ id: 'delete', label: 'Excluir este anexo', icone: '✕', acao: function () { excluirAnexo(ma[1], parseInt(ma[2], 10)); } }];
      var mx = /^(?:Participant_X|Ext_)(\d+)$/.exec(eid || '');
      if (mx) return [{ id: 'delete', label: 'Excluir este processo externo', icone: '✕', acao: function () { excluirExterno(parseInt(mx[1], 10)); } }];
      if (/^(Assoc_\d+|Flow_\d+|MsgFlow_E\d+)$/.test(eid || '')) return [{ id: 'delete', label: 'Excluir', icone: '✕', acao: function () { alert('As conexões são geradas a partir do item 4. Para remover um anexo, selecione o próprio anexo (documento, sistema, evento…) e use Excluir; para mudar o fluxo, use o botão direito na atividade ou na decisão.'); } }];
      if (/^(Lane_\d+|Participant_1|Collaboration_1)$/.test(eid || '')) return menuRaia(eid);
      var uid = uidDe(eid); if (!uid) return null;
      var auto = (uid === 'auto_ini' || uid === 'auto_fim' || /^auto_fim_/.test(uid));
      if (!auto && !ativ.some(function (x) { return x.uid === uid; })) return null;
      var it = [];
      if (uid !== 'auto_ini') it.push({ id: 'antes', label: 'Inserir antes…', icone: '↥', acao: function (pos) { popTipos(pos, 'Inserir ANTES — escolha o elemento', function (t) { inserir(uid, false, t); }); } });
      var row0 = ativ.filter(function (x) { return x.uid === uid; })[0], gwDiv = !!row0 && ehGw(row0) && gwDivergente(row0);
      if (uid !== 'auto_fim' && !/^auto_fim_/.test(uid) && !gwDiv) it.push({ id: 'depois', label: 'Inserir depois…', icone: '↧', acao: function (pos) { popTipos(pos, 'Inserir DEPOIS — escolha o elemento', function (t) { inserir(uid, true, t); }); } });
      var row = ativ.filter(function (x) { return x.uid === uid; })[0];
      if (row && row.tipo === 'bpmn:ExclusiveGateway') {
        it.push({ id: 'separator0', label: '', icone: '', acao: null });
        var sq0 = row.seq || {}, divG = sq0.modo !== 'convergente';
        if (divG) {
          if (!(sq0.sim && sq0.sim.alvo)) it.push({ id: 'sim_novo', label: 'SIM: criar uma tarefa nova', icone: '→', acao: function () { criarRamo(uid, 'sim'); } });
          if (!(sq0.nao && sq0.nao.alvo && (sq0.nao.via || 'fluxo') === 'fluxo')) it.push({ id: 'nao_novo', label: 'NÃO: segue por fluxo e criar uma atividade à frente', icone: '↗', acao: function () { criarRamo(uid, 'nao'); } });
          it.push({ id: 'nao_msg', label: 'NÃO: retorno por mensagem…', icone: '✉', acao: function (pos) { destino(uid, pos, 'nao', 'Retorno por mensagem', 'mensagem'); } });
          it.push({ id: 'nao_doc', label: 'NÃO: retorno por documento…', icone: '📄', acao: function (pos) { destino(uid, pos, 'nao', 'Retorno por documento', 'dados'); } });
        }
      } else if (row && ehGw(row)) {
        it.push({ id: 'separator0', label: '', icone: '', acao: null });
        var evG = row.tipo === 'bpmn:EventBasedGateway', paG = row.tipo === 'bpmn:ParallelGateway', diG = gwDivergente(row);
        if (diG) {
          it.push({ id: 'gw_ramo', label: evG ? 'Adicionar ramo (evento de captura)' : 'Adicionar ramo', icone: '⑂', acao: function () { novoRamoGw(uid); } });
          if (!paG && !evG) {
            it.push({ id: 'gw_cond', label: 'Definir condição de um ramo…', icone: '⚖', acao: function (pos) { ramoDe(uid, pos, 'Condição de qual ramo?', function (alvo) { condicaoRamo(uid, alvo); }); } });
            it.push({ id: 'gw_padrao', label: 'Definir fluxo padrão…', icone: '★', acao: function (pos) { ramoDe(uid, pos, 'Qual ramo é o padrão?', function (alvo) { padraoRamo(uid, alvo); }); } });
          }
        }
        if (!evG) it.push({ id: 'gw_funcao', label: diG ? 'Transformar em junção' : 'Transformar em separação', icone: '⇄', acao: function () { funcaoGw(uid); } });
      } else if (row) {
        it.push({ id: 'separator0', label: '', icone: '', acao: null });
        it.push({ id: 'ax1', label: 'Anexar documento…', icone: '📄', acao: function (pos) { anexar(uid, pos, 'dados', 'Documento'); } });
        it.push({ id: 'ax2', label: 'Anexar dados / sistema…', icone: '🗄', acao: function (pos) { anexar(uid, pos, 'sistema', 'Dados / sistema'); } });
        it.push({ id: 'ax3', label: 'Anexar evento…', icone: '◉', acao: function (pos) { anexar(uid, pos, 'evento', 'Evento'); } });
        it.push({ id: 'ax6', label: 'Anexar mensagem…', icone: '✉', acao: function (pos) { anexar(uid, pos, 'mensagem', 'Mensagem'); } });
        it.push({ id: 'ax7', label: 'Anexar anotação…', icone: '✎', acao: function (pos) { anexar(uid, pos, 'anotacao', 'Anotação'); } });
        it.push({ id: 'ax8', label: 'Anexar normativo…', icone: '§', acao: function (pos) { anexar(uid, pos, 'normativo', 'Normativo'); } });
        it.push({ id: 'ax5', label: 'Anexar processo externo…', icone: '⇄', acao: function (pos) { anexar(uid, pos, 'processo', 'Processo externo'); } });
        if (row.tipo === 'bpmn:Task' || /Task$/.test(row.tipo || '')) it.push({ id: 'ax4', label: 'Anexar subprocesso…', icone: '▣', acao: function (pos) { anexar(uid, pos, 'subprocesso', 'Subprocesso'); } });
      }
      if (!auto) { it.push({ id: 'raia_mov', label: 'Mover para outra raia…', icone: '☰', acao: function (pos) { moverRaia(uid, pos); } }); it.push({ id: 'separator1', label: '', icone: '', acao: null }); it.push({ id: 'edit', label: 'Renomear (item 4)', icone: '✎', acao: function () { renomear(uid); } }); it.push({ id: 'delete', label: 'Excluir (item 4)', icone: '✕', acao: function () { excluir7(uid); } }); }
      return it;
    }
    try { m._diagram.menuFolha = menuFolha; } catch (e) { console.warn(e); }
    m.on('flag.drop', function (e) { modalRisco(e.elementId); });
    m.on('flag.click', function (e) { modalRisco(e.elementId); });
    m.on('flag.invalid', function () { st('Solte a bandeira sobre uma atividade, evento ou decisão do diagrama.'); });
    return Promise.resolve(m.importXML(XML)).then(function () { setTimeout(ajustar, 50); setTimeout(restaurarFoco, 250); atualizarFlags(); avisoOrfas(E.flagsSincronizar(ID)); atualizarFlags(); st('Diagrama carregado ✓'); })
      .catch(function (e) { st('Erro ao carregar: ' + MsgErro.texto(e)); alert('Não foi possível abrir o diagrama: ' + MsgErro.texto(e)); });
  });
})();
