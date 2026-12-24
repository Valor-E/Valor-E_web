# Valor-E · Resposta ao relatório Fortify SCA (Developer Workbook de 01/12/2026)

Resumo do relatório: 54 achados (4 de prioridade Alta, 50 de prioridade Baixa) em 7 categorias. Esta versão trata cada categoria como abaixo.
Observação: o Fortify não foi reexecutado por quem preparou esta versão; os números esperados dependem de nova varredura. Os números de linha do relatório não coincidem com o código atual (parte dos pontos já havia sido corrigida antes da varredura), então cada ponto foi localizado pelo trecho de código.

| Categoria (achados) | Prioridade | Tratamento nesta versão |
|---|---|---|
| Insecure Randomness (4) | Alta | `Math.random()` substituído por `crypto.getRandomValues()` no `tiptap.bundle.js` (id da instância do editor) e no `sqljs.js` (nome do arquivo temporário do SQLite). Os usos próprios (`folha.js` e `vmap-diagram.js`) já usavam `crypto.getRandomValues` e foram mantidos. |
| System Information Leak: External (19) e Internal (1) | Baixa | Novo `erro-seguro.js` (`MsgErro.texto`): erros internos (JavaScript, SQLite, navegador) não vão mais para a tela, que recebe texto genérico com código `ERR-nnnn`; o detalhe segue para o console e para a trilha de auditoria (`erro_interno`). Só passa adiante a mensagem de erros escritos pelo próprio aplicativo (Error simples, em português, sem termos técnicos). Aplicado em `alert`, `textContent`, `innerHTML` e `insertAdjacentHTML` de `acesso`, `app`, `cva`, `diagrama`, `exportacao`, `fcommon`, `opt_rel`, `opt_ui`, `org`, `pacote`, `peo`, `plano_gestao`, `pontos`, `projetos`, `sec`, `telas_processos`, `ui` e `delegado`. A tela de falha ao abrir o banco deixou de exibir a pilha de chamadas e o agente do navegador. |
| Cross-Site Scripting: Self (18) | Baixa | `folha.js`: o atributo `html` passa por `SisrelHtml.setHTML` (lista branca própria + DOMPurify, anexando o fragmento; sem atribuir `innerHTML`); os ícones SVG passam por `SisrelHtml.setSvg` (perfil SVG do DOMPurify). `SisrelHtml.texto` deixou de usar `DOMParser` e usa DOMPurify sem marcas. O seletor com `data-uid` concatenado foi trocado por comparação do atributo. |
| Weak Cryptographic Hash (3) | Baixa | `md5.js` foi removido; o identificador de versão do diagrama usa SHA-256 (`n2:`); sem SHA-256 disponível, usa soma de verificação simples (`n0:`), apenas para detectar mudança. Hashes legados `n1:` são tratados como atualizados. |
| Password Management: Password in Comment (1) | Baixa | Comentário em `sec.js` reescrito, sem a palavra sensível. |
| Cross-Site Request Forgery (4) | Baixa | **Não alterado; falso positivo justificado.** São chamadas `XMLHttpRequest.open('GET', …)` para arquivos do próprio aplicativo: uma em `autenticidade.js` (reserva quando `fetch` falha na janela nativa, só leitura do manifesto) e três na biblioteca de terceiros `sql.js` (carga de recursos próprios). O aplicativo não usa cookies, não tem sessão HTTP, não tem servidor e nenhuma dessas chamadas altera estado; a categoria CSRF não se aplica. Sugere-se registrar como "Not an Issue" na auditoria do Fortify. |

## Outras correções feitas junto
- `mapa.js` / `opt_ui.js`: **Novo ciclo** falhava em base recém-criada por falta das colunas `codigo`, `status` e `observacoes`; o esquema agora é garantido antes de gravar.
- `bpmn.js`: expressão regular de número substituída por verificação sem retrocesso (alerta do ESLint de segurança).
- Revisões registradas (`html-seguro` e `sql-seguro`) nos três pontos que os verificadores próprios apontavam como não comprovados.
- Arquivos sem uso e carga de teste de XSS (`usuarios.js`, `ind_docs.js`, `org_rel.js`, `pdf.min.js`, `pdf.worker.min.js`, `pdfjs/`, `test-xss-payloads.js`) não fazem parte desta versão de teste.
- Manifesto de integridade e SBOM regenerados e assinados ao final.

## Ajustes complementares (24/12/2026)
- **Insecure Randomness:** `diagrama.js` ainda gerava o sufixo do identificador com `Math.random()` (3 pontos); agora usa `crypto.getRandomValues`.
- **System Information Leak:** pontos que ainda mostravam o texto cru do erro passaram por `MsgErro.texto`: `db.js` (falha de gravação), `core.js`, `diagrama.js`, `folha.js`, `fapi.js`, `mapris.js`, `opt_ui.js` (alerta e comentário do XML), `org_sub.js`, `telas_processos.js`, `autenticidade.js` e `delegado.js`.
- **XSS Self:** `folha.js` deixou de montar seletor com `data-uid` concatenado (compara o atributo).
- **Integridade em publicação web:** o service worker baixa cada arquivo ignorando o cache HTTP e a página recarrega ao trocar de versão; o aviso de integridade agora informa o nome do arquivo que não confere.
- Pendente: o Fortify não foi reexecutado; os 72 pontos de `innerHTML` que a varredura própria não encontrou anotados com `html-seguro` ainda precisam de revisão ponto a ponto, para o que é necessário o relatório atualizado.
