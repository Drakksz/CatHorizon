# WARP: conexão e transporte reais

O cliente Cloudflare já estava instalado, com assinatura Authenticode válida
de `Cloudflare, Inc.`, versão `2026.1.150.0` e serviço em execução. O estado
inicial era `Disconnected`, com motivo de desconexão manual e modo `Warp`.

Após o pedido para funcionar automaticamente, o teste reutilizou o registro
existente e executou `mode proxy`, `proxy port 40000` e `connect`; os três
comandos terminaram com exit 0. O status confirmou `Connected`, a porta local
`127.0.0.1:40000` aceitou conexão, e uma consulta HTTPS ao trace oficial
Cloudflare, pelo proxy SOCKS5, retornou HTTP 200 e `warp=on`.

Uma consulta adicional pelo proxy HTTP CONNECT usado pelo motor V5 também
retornou HTTP 200 e `warp=on`, conforme `warp-http-proxy-validation.json`.

O WARP permaneceu conectado em modo proxy ao fim do teste. O registro não foi
apagado nem substituído. Não houve reinstalação do cliente ou chamada de
modelo de IA. O endereço IP do trace não foi incluído no relatório.

Os comandos, o hash do cliente e os resultados estão em
`warp-real-validation.json`. Essa execução comprova conexão e transporte
na instalação existente. O fluxo de instalação automática do MSI quando o
cliente está ausente depende da revisão do instalador; não foi testado
desinstalando o WARP deste computador.
