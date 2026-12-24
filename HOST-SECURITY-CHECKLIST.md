# Checklist de segurança do host Valor-E (Go + WebView2)

## Whitelist de operações (__maprisHost.invocar)
- carregar — ler base
- gravar — persistir base
- chave — chave de sistema (DPAPI/keychain)
- info — informação do host
- salvar — guardar ficheiro {nome, b64}

## Build
- contextIsolation / isolamento máximo do WebView2
- Sem Node no renderer
- Validar path e extensão em `salvar`
- Limite de tamanho de escrita
- SBOM do binário e dependências Go

## App (JS)
- Rejeita operações fora da whitelist
- Valida extensão e nome em salvar
- Auditoria de gravar/salvar

## Mitigações no lado da app (JS)
- Whitelist HOST_OPS
- Validação de nome/extensão/tamanho em `salvar`
- Limite de tamanho em `gravar`
- Substituição de `invocar` por wrapper que rejeita ops fora da lista
- Tentativa de Object.freeze na ponte

## Limite
Sem o código-fonte Go não é possível garantir contextIsolation nativo nem impedir que o binário expose outras APIs se forem injetadas antes do JS. O checklist de *build* do host continua obrigatório.
