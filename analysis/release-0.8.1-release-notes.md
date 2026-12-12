# CatHorizon 0.8.1

Corrige o formulário de provedores que cortava a seção **Modelos** em janelas
pequenas. O formulário agora rola dentro da janela e mantém os controles
**Testar conexão e detectar modelos**, **Cancelar** e **Salvar Provider** acessíveis.

Os campos, protocolos e credenciais conservam seu comportamento. Seis cenários
de adicionar/editar passaram no navegador com catálogo simulado local. O patch
não anuncia correção das falhas HTTP 502 do relay nem nova inferência remota.
O mesmo ensaio passou no motor compilado. Instalação e reinstalação concluíram
em 100%, com 39 arquivos por fase e configurações/conversas preservadas;
a UI instalada passou 11/11. Resultados em [validação](version-0.8.1-validation.md).
