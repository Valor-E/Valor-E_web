# Valor-E — publicação no GitHub Pages

Este repositório publica o Valor-E (Release 11/2026, versão 26_11.9) como aplicativo web instalável (PWA).
Os dados ficam no navegador de quem usa; nada é enviado a servidores.

## Como publicar

1. Crie um repositório no GitHub e envie **todo o conteúdo desta pasta** para a raiz da branch `main`.
2. Em **Settings → Pages**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)` e salve.
3. Em cerca de um minuto o endereço `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/` estará no ar.
4. Compartilhe esse endereço. A página `instalar.html` mostra, em português, como instalar no Mac, no Windows, no Linux e no iPhone.

## Observações

- Não altere os arquivos do aplicativo: eles são verificados por assinatura de integridade.
- Ao publicar uma nova versão, substitua todos os arquivos (inclusive `sw.js`) para que os aparelhos atualizem.
- Não envie ao repositório a chave privada de assinatura.
