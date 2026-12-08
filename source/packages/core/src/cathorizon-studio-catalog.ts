export * as CatHorizonStudioCatalog from "./cathorizon-studio-catalog.js"

import { spawn } from "node:child_process"
import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { GambiarraExtensions } from "./gambiarra-extensions.js"

export type CatalogKind = "skill" | "mcp"

export type CatalogSkillEntry = {
  id: string
  kind: "skill"
  slug: string
  name: string
  category: string
  description: string
  tags: string[]
  content: string
}

export type CatalogMcpEntry = {
  id: string
  kind: "mcp"
  name: string
  repo: string
  category: string
  description: string
  tags: string[]
  command: string[]
  environment: Record<string, string>
  notes: string
}

export type CatalogEntry = CatalogSkillEntry | CatalogMcpEntry

export type CatalogItemStatus = {
  id: string
  kind: CatalogKind
  name: string
  slug?: string
  repo?: string
  category: string
  description: string
  tags: string[]
  installed: boolean
  enabled?: boolean
  status: string
  command?: string[]
  environment?: Record<string, string>
  preservedSecrets?: string[]
  notes?: string
}

export type InstallJobResult = {
  id: string
  name: string
  kind: CatalogKind
  ok: boolean
  message: string
}

export type InstallJob = {
  id: string
  running: boolean
  cancelled: boolean
  total: number
  done: number
  current: string
  startedAt: string
  finishedAt?: string
  results: InstallJobResult[]
}

const SECRET_KEY_RE = /TOKEN|KEY|SECRET|PASSWORD/i
const PLACEHOLDER_RE = /<[^>]+>/

function skill(
  slug: string,
  name: string,
  category: string,
  description: string,
  tags: string[],
  steps: string[],
): CatalogSkillEntry {
  const body = [
    `# ${name}`,
    "",
    description,
    "",
    "## Diretrizes",
    ...steps.map((s) => `- ${s}`),
  ].join("\n")
  return {
    id: `skill:${slug}`,
    kind: "skill",
    slug,
    name,
    category,
    description,
    tags,
    content: body,
  }
}

export const CURATED_SKILLS: readonly CatalogSkillEntry[] = [
  skill("cpp-core", "C++ Core (C++20/MSVC)", "Desenvolvimento", "Padrões modernos de C++20/23: RAII, ownership explícito, CMake e MSVC x64.", ["cpp", "raii", "cmake"], [
    "Prefira RAII (`std::unique_ptr`, wrappers de `HANDLE`) em vez de gerenciamento manual de memória ou recursos.",
    "Use headers explícitos, `std::span`/`std::string_view` e evite conversões implícitas estreitas.",
    "Separe lógica matemática/parsing em módulos testáveis independentemente de APIs de plataforma.",
    "Valide tamanhos, ponteiros nulos, limites de buffers e códigos de retorno Win32/HRESULT.",
  ]),
  skill("rust-systems", "Rust Systems", "Desenvolvimento", "Rust idiomático e seguro: ownership, anyhow/thiserror, FFI seguro e Cargo workspaces.", ["rust", "systems", "cargo"], [
    "Evite `unwrap()` em fluxos de produção; propague contexto com `anyhow::Context` ou enums `thiserror`.",
    "Isole blocos `unsafe` com invariantes documentadas e testes unitários de fronteira.",
    "Use escrita atômica (`tempfile` + `persist`) e valide caminhos contra symlinks/traversal.",
    "Execute `cargo test` e `cargo clippy` antes de concluir entregas.",
  ]),
  skill("typescript-strict", "TypeScript Strict & Effect", "Desenvolvimento", "Tipagem estrita, uniões discriminadas, validação de schema e runtime Bun/Node.", ["typescript", "bun", "effect"], [
    "Nunca use `any` sem validação imediata em fronteiras externas (JSON, HTTP, IPC).",
    "Prefira schemas declarativos e parsers puros para payloads externos.",
    "Trate cancelamentos (`AbortSignal`), timeouts e fechamento de recursos com `try/finally`.",
    "Mantenha módulos pequenos com contratos de entrada/saída explícitos.",
  ]),
  skill("csharp-dotnet", "C# & .NET Moderno", "Desenvolvimento", "Records, pattern matching, Span<T>, async/await com CancellationToken e DI limpa.", ["csharp", "dotnet"], [
    "Propague `CancellationToken` em toda cadeia assíncrona de I/O.",
    "Use `record`/`readonly struct` para DTOs imutáveis e `Span<T>` em parsing quente.",
    "Garanta `using` / `await using` para streams, sockets e handles nativos.",
  ]),
  skill("python-engineering", "Python Engineering", "Desenvolvimento", "Python 3.11+ tipado: pathlib, dataclasses, subprocess seguro sem shell=True e pytest.", ["python", "pytest"], [
    "Use `pathlib.Path`, type hints completos e `encoding='utf-8'` explícito em toda leitura/escrita.",
    "Passe listas de argumentos a `subprocess.run(..., shell=False)` e defina `timeout`.",
    "Use `tempfile` no diretório alvo + `os.replace` para gravações atômicas.",
  ]),
  skill("go-services", "Go Services", "Desenvolvimento", "Concorrência limpa com context, erros encapsulados (%w) e serviços HTTP resilientes.", ["go", "http", "concurrency"], [
    "Sempre propague `context.Context` e respeite cancelamento em goroutines e clientes HTTP.",
    "Defina `ReadHeaderTimeout`, `IdleTimeout` e limites de corpo (`http.MaxBytesReader`).",
    "Verifique vazamento de goroutines e rode `go test -race ./...`.",
  ]),
  skill("sql-optimization", "SQL & SQLite Optimization", "Desenvolvimento", "Índices compostos, EXPLAIN QUERY PLAN, WAL mode e migrações reversíveis.", ["sql", "sqlite", "postgres"], [
    "Inspecione `EXPLAIN QUERY PLAN` antes de criar ou remover índices.",
    "Use sempre queries parametrizadas; nunca concatene entrada de usuário em SQL.",
    "Prefira transações curtas e modo WAL com `busy_timeout` em SQLite local.",
  ]),
  skill("windows-internals", "Windows Internals & Desktop", "Desenvolvimento", "Win32, handles, processos sem console, WebView2, caminhos longos e instaladores.", ["windows", "win32", "webview2"], [
    "Passe `windowsHide: true` / `CREATE_NO_WINDOW` em processos auxiliares para não piscar janelas CMD.",
    "Valide symlinks e junctions antes de gravar ou remover arquivos no perfil do usuário.",
    "Preserve variáveis de ambiente alheias e trate arquivos bloqueados (`EBUSY`/error 32) com reversão segura.",
  ]),
  skill("git-workflow", "Git Workflow & Hygiene", "Desenvolvimento", "Commits atômicos, bisect, worktrees e diffs limpos sem artefatos locais.", ["git", "workflow"], [
    "Revise `git diff --check` e `git status` antes de qualquer commit ou release.",
    "Nunca inclua segredos, caches, perfis locais ou `node_modules` em commits.",
    "Use `git bisect` para isolar regressões com script determinístico.",
  ]),
  skill("api-contract-design", "API Contract Design", "Desenvolvimento", "Design de APIs HTTP/SSE/JSON-RPC: códigos de status exatos, erros claros e idempotência.", ["api", "http", "sse"], [
    "Valide modelo, autenticação e parâmetros antes de abrir respostas streaming (SSE).",
    "Retorne erros estruturados (`{ ok: false, error }`) com códigos HTTP semânticos (400/401/404/413).",
    "Documente limites de tamanho, timeouts e cabeçalhos obrigatórios.",
  ]),
  skill("simplify-code", "Safe Code Refactor", "Desenvolvimento", "Refatoração incremental preservando comportamento externo com verificação antes e depois.", ["refactor", "clean-code"], [
    "Execute testes relevantes antes de iniciar a extração ou consolidação.",
    "Faça mudanças estruturais pequenas sem misturar novos recursos no mesmo passo.",
    "Remova abstrações mortas apenas após provar ausência de chamadores dinâmicos.",
  ]),
  skill("architecture-diagram", "Architecture Diagrams", "Desenvolvimento", "Diagramas claros de fluxo, sequência e fronteiras de módulo em Mermaid ou SVG.", ["architecture", "mermaid", "svg"], [
    "Mapeie componentes reais verificados no código — nunca invente módulos inexistentes.",
    "Destaque fronteiras de processo, protocolos (IPC, HTTP, stdio) e donos de estado persistido.",
    "Mantenha cada diagrama focado em uma única pergunta arquitetural.",
  ]),
  skill("codebase-inspection", "Codebase Inspection", "Desenvolvimento", "Mapeamento rápido de repositórios desconhecidos: entrypoints, rotas, build e testes.", ["exploration", "codebase"], [
    "Comece pelos manifestos (`package.json`, `Cargo.toml`, `README`, `AGENTS.md`) e entrypoints reais.",
    "Rastreie o fluxo completo: inicialização -> estado -> saída -> desligamento.",
    "Anote caminhos exatos com arquivo e linha para evitar releituras redundantes.",
  ]),
  skill("spike-prototype", "Spike Prototype", "Desenvolvimento", "Experimentos descartáveis com hipótese clara, critério de sucesso e descarte limpo.", ["prototype", "spike"], [
    "Defina a única incerteza técnica que o experimento precisa provar ou refutar.",
    "Isole o spike em pasta temporária fora dos artefatos de produção.",
    "Registre medições objetivas e remova código temporário antes da entrega final.",
  ]),
  skill("mcp-authoring", "MCP Server Authoring", "Desenvolvimento", "Criação de servidores MCP confiáveis via stdio/HTTP com schemas estritos e timeouts.", ["mcp", "jsonrpc", "tools"], [
    "Implemente `initialize`, `notifications/initialized` e `tools/list` conforme especificação MCP.",
    "Escreva logs diagnósticos apenas em `stderr`; mantenha `stdout` exclusivo para JSON-RPC.",
    "Mascarar variáveis de ambiente sensíveis (`TOKEN`, `KEY`, `SECRET`, `PASSWORD`) em diagnósticos.",
  ]),
  skill("skill-authoring", "Skill Authoring", "Desenvolvimento", "Estruturação de arquivos SKILL.md objetivos, com frontmatter YAML e escopo verificável.", ["skills", "markdown"], [
    "Inclua frontmatter YAML válido com `name` e `description` claros.",
    "Descreva quando acionar a skill, passos concretos e critérios objetivos de conclusão.",
    "Evite texto prolixo; priorize regras acionáveis e verificações práticas.",
  ]),
  skill("systematic-debugging", "Systematic Debugging", "Debugging & QA", "Depuração em 4 fases: reproduzir, isolar causa raiz, corrigir na camada certa e provar regressão.", ["debugging", "root-cause"], [
    "Reproduza a falha de forma determinística antes de editar código.",
    "Formule hipóteses ranqueadas por evidência e elimine uma variável por vez.",
    "Adicione teste de regressão que falha sem a correção e passa com ela.",
  ]),
  skill("test-driven-development", "Test-Driven Development", "Debugging & QA", "Ciclo RED-GREEN-REFACTOR com fixtures isoladas e foco em invariantes reais.", ["tdd", "testing"], [
    "Escreva primeiro um teste que capture exatamente o requisito ou defeito.",
    "Use diretórios temporários isolados e nunca mutile o perfil real do usuário em testes.",
    "Cubra caminhos de erro, entradas malformadas e limites de tamanho.",
  ]),
  skill("node-inspect-debugger", "Node/Bun Inspect Debugger", "Debugging & QA", "Uso de --inspect, breakpoints, heap snapshots e perfis de CPU em Node.js e Bun.", ["nodejs", "bun", "profiler"], [
    "Capture dois heap snapshots separados por uma ação repetida para confirmar vazamentos reais.",
    "Inspecione timers, listeners e canvases não descartados ao detectar crescimento de memória.",
    "Desabilite portas de debug em builds finais de produção.",
  ]),
  skill("python-debugpy", "Python Debugpy & PDB", "Debugging & QA", "Depuração interativa de scripts Python com pdb, faulthandler e debugpy.", ["python", "debugpy"], [
    "Ative `faulthandler` para diagnosticar travamentos de threads ou deadlocks.",
    "Isole exceções em fixtures mínimas antes de ajustar código de infraestrutura.",
  ]),
  skill("playwright-qa", "Playwright & WebView2 QA", "Debugging & QA", "Verificação visual e funcional via Playwright/CDP: zero pageerror, seletores estáveis e screenshots.", ["playwright", "qa", "webview2"], [
    "Registre todos os `pageerror` e erros de rede; qualquer exceção não tratada reprova o teste.",
    "Aguarde estados reais da UI e respostas HTTP em vez de sleeps cegos.",
    "Capture screenshots antes/depois em mudanças visuais e confirme ausência de sobreposição.",
  ]),
  skill("requesting-code-review", "Code Review Checklist", "Debugging & QA", "Revisão independente focada em bugs sutis, segurança, vazamentos e cobertura de testes.", ["review", "quality"], [
    "Revise primeiro fronteiras de entrada, validação de caminhos, permissões e tratamento de erro.",
    "Verifique se o diff permanece restrito ao escopo solicitado sem regressões colaterais.",
    "Reporte achados com arquivo, linha, impacto concreto e correção recomendada.",
  ]),
  skill("performance-profiling", "Performance Profiling", "Debugging & QA", "Medição rigorosa de latência, TTFT, CPU e RAM com baseline comparável.", ["performance", "benchmark"], [
    "Meça antes e depois no mesmo ambiente, registrando `n`, cache frio/quente e limites da amostra.",
    "Elimine trabalho desnecessário em loops de animação quando a janela está oculta ou sem foco.",
    "Nunca declare ganho de desempenho sem números reproduzíveis.",
  ]),
  skill("defensive-code-audit", "Defensive Code Audit", "Debugging & QA", "Auditoria defensiva de path traversal, command injection, XSS, CSP e exposição de segredos.", ["security", "defensive", "audit"], [
    "Prefira `textContent` / criação segura de nós DOM em vez de `innerHTML` com dados externos.",
    "Bloqueie symlinks, traversal (`..`) e entradas zip-slip em operações de disco e arquivos compactados.",
    "Nunca grave ou registre tokens, chaves de API ou cabeçalhos `Authorization` em logs.",
  ]),
  skill("supply-chain-review", "Supply-Chain Review", "Debugging & QA", "Revisão de dependências, lockfiles congelados, scripts de build e integridade SHA-256.", ["supply-chain", "sha256", "lockfile"], [
    "Use `--frozen-lockfile --ignore-scripts` em ambientes de build reproduzíveis.",
    "Inspecione `preinstall`/`postinstall`, MSBuild `PreBuildEvent`/`PostBuildEvent` e comandos CMake.",
    "Verifique hashes SHA-256 de artefatos baixados antes de extrair ou executar.",
  ]),
  skill("ghidra-analysis", "Ghidra Static Analysis", "Engenharia Reversa", "Fluxo estruturado no Ghidra: recuperação de tipos, assinaturas, xrefs e notas auditáveis.", ["ghidra", "re", "static"], [
    "Registre sempre versão/build do alvo e se cada endereço é file offset, RVA ou VA.",
    "Recupere estruturas e enums a partir de xrefs, strings e padrões de acesso em vez de suposições.",
    "Documente áreas ainda desconhecidas separadamente dos fatos verificados.",
  ]),
  skill("ida-pro-workflow", "IDA Pro Workflow", "Engenharia Reversa", "Análise estática com IDA: RTTI, vtables, estruturas C e exportação limpa de achados.", ["ida", "re", "vtables"], [
    "Valide índices de vtable e convenções de chamada (x64 fastcall/MSVC) diretamente no disassembly.",
    "Nomeie funções e campos com base em evidências de strings, imports e fluxos chamadores.",
  ]),
  skill("radare2-rizin", "Radare2 / Rizin Triage", "Engenharia Reversa", "Triagem rápida em linha de comando: seções, imports, strings, xrefs e comparação binária.", ["radare2", "rizin", "re"], [
    "Liste seções, entropia e imports antes de aprofundar em funções específicas.",
    "Use comandos somente leitura para gerar relatórios reproduzíveis de artefatos.",
  ]),
  skill("assembly-x64", "x86-64 Assembly Reading", "Engenharia Reversa", "Leitura fluente de assembly x64 (MSVC/Clang/GCC): registradores, stack frames, SSE e jump tables.", ["x64", "assembly", "re"], [
    "Acompanhe registradores voláteis (RCX, RDX, R8, R9 / XMM0–3 no Windows x64) e shadow space.",
    "Identifique inlining, tail calls, tabelas de salto e operações vetoriais SSE/AVX.",
  ]),
  skill("pe-binary-triage", "PE Binary Triage", "Engenharia Reversa", "Inspeção defensiva de binários PE: headers, seções, entropia, packers e assinatura Authenticode.", ["pe", "windows", "triage"], [
    "Confira cabeçalho MZ/PE, diretório de segurança (Authenticode) e seções executáveis de alta entropia.",
    "Extraia strings ASCII/UTF-16LE e revise combinações suspeitas de APIs sem executar o binário.",
  ]),
  skill("protocol-analysis", "Protocol Analysis", "Engenharia Reversa", "Análise defensiva de protocolos HTTP/WS/binários via Wireshark e capturas locais.", ["protocol", "wireshark", "network"], [
    "Documente framing, endianness, campos de tamanho, versionamento e tratamento de erros.",
    "Sanitize tokens, cookies e credenciais antes de compartilhar capturas ou relatórios.",
  ]),
  skill("save-format-analysis", "Save Format Analysis", "Engenharia Reversa", "Documentação segura de formatos de save/config: versão, checksums, backup e round-trip.", ["saves", "binary", "checksum"], [
    "Crie sempre backup do arquivo original antes de testar qualquer mutação.",
    "Identifique magic bytes, versão, tamanhos e algoritmo de checksum antes de editar campos.",
    "Distinga leitura bem-sucedida de validade semântica verificada pelo aplicativo.",
  ]),
  skill("ui-design-systems", "UI Design Systems", "Design & Mídia", "Tipografia, tokens semânticos dark/light, vidro fosco legível e hierarquia limpa.", ["ui", "css", "design"], [
    "Reaproveite tokens existentes (`--v2-background-*`, `--v2-text-*`, `--v2-border-*`) para coerência visual.",
    "Mantenha contraste legível sobre fundos animados ou wallpapers usando camadas translúcidas com blur.",
    "Garanta que painéis e modais nunca cubram controles essenciais sem opção clara de fechar (`Esc`).",
  ]),
  skill("design-md-spec", "DESIGN.md Specification", "Design & Mídia", "Documentação portátil de tokens de cor, tipografia, espaçamento e estados interativos.", ["design-tokens", "spec"], [
    "Defina superfície base, camadas elevadas, bordas, acento e cores semânticas de estado.",
    "Especifique variantes de movimento reduzido e responsividade em larguras compactas.",
  ]),
  skill("canvas-shaders-p5", "Canvas 2D & Motion Guards", "Design & Mídia", "Animações Canvas 2D suaves com controle de FPS, atlas de sprites e pausa automática ao perder foco.", ["canvas", "animation", "performance"], [
    "Pause imediatamente `requestAnimationFrame` em `document.hidden`, `window.blur` e `prefers-reduced-motion`.",
    "Zere `canvas.width = canvas.height = 0` ao desativar o efeito para liberar memória de GPU/RAM.",
    "Revogue `URL.createObjectURL` ao trocar imagens ou destruir componentes.",
  ]),
  skill("ascii-generative-art", "Procedural ASCII Art", "Design & Mídia", "Campos procedurais de caracteres com rampas ASCII/Braille/Blocos/Katakana e cache de atlas.", ["ascii", "generative", "canvas"], [
    "Pré-renderize glifos em um atlas offscreen e redesenhe apenas células alteradas por frame.",
    "Mantenha a área central de leitura calma para preservar legibilidade do chat.",
  ]),
  skill("infographic-layouts", "Data & KPI Layouts", "Design & Mídia", "Cards de métricas, heatmaps diários e barras comparativas claras em espaço compacto.", ["dataviz", "ui", "kpi"], [
    "Use `font-variant-numeric: tabular-nums` em contadores, tempos e percentuais.",
    "Forneça tooltips informativos e fallback amigável quando ainda não houver dados.",
  ]),
  skill("accessibility-a11y", "Accessibility (A11y)", "Design & Mídia", "HTML semântico, ARIA, foco por teclado, alvos clicáveis e suporte a reduced-motion.", ["a11y", "aria", "ux"], [
    "Use `<button type='button'>`, `role='dialog'`, `aria-label` e fechamento consistente por `Escape`.",
    "Respeite `@media (prefers-reduced-motion: reduce)` em todas as animações.",
  ]),
  skill("docs-technical-writing", "Technical Writing", "Produtividade & Docs", "Documentação clara, direta e verificável para READMEs, guias de uso e notas de release.", ["docs", "writing"], [
    "Escreva frases curtas e ativas, removendo jargão vazio e promessas não comprovadas.",
    "Preserve exatamente comandos, caminhos, versões, números e limites das evidências.",
  ]),
  skill("document-action-items", "Document to Action Items", "Produtividade & Docs", "Extração de tarefas, responsáveis, dependências e riscos a partir de especificações.", ["planning", "tasks"], [
    "Separe decisões fechadas, itens acionáveis com dono claro e perguntas ainda em aberto.",
    "Referencie a origem exata de cada obrigação ou requisito.",
  ]),
  skill("pdf-docx-workflows", "PDF, DOCX & XLSX Workflows", "Produtividade & Docs", "Geração, leitura e validação programática de documentos PDF, Word e planilhas.", ["pdf", "docx", "xlsx"], [
    "Valide codificação UTF-8, quebra de páginas e integridade do arquivo gerado após exportação.",
    "Evite incluir metadados pessoais ou caminhos locais sensíveis em documentos públicos.",
  ]),
  skill("obsidian-knowledge-base", "Markdown Knowledge Base", "Produtividade & Docs", "Organização de notas técnicas em Markdown interligado com índice e metadados limpos.", ["markdown", "notes", "obsidian"], [
    "Mantenha notas atômicas com título claro, contexto, decisão e links relativos.",
    "Evite duplicar dados voláteis; aponte para a fonte canônica.",
  ]),
  skill("github-cli-ops", "GitHub CLI Operations", "Produtividade & Docs", "Fluxos seguros com gh CLI: PRs, issues, releases versionadas e conferência de hashes.", ["github", "gh", "release"], [
    "Confirme status do branch, diff e ausência de segredos antes de publicar commits ou releases.",
    "Após subir assets de release, confira nomes e SHA-256 contra os arquivos locais.",
  ]),
  skill("arxiv-research-digest", "Research Digest & Citations", "Produtividade & Docs", "Síntese técnica de artigos científicos com citações verificáveis e limites metodológicos.", ["research", "arxiv", "citations"], [
    "Distinga resultados empíricos reportados de hipóteses ou trabalhos futuros.",
    "Inclua título, autores, ano e identificador verificável para cada referência.",
  ]),
  skill("weekly-engineering-review", "Weekly Engineering Review", "Produtividade & Docs", "Revisão semanal objetiva: entregas concluídas, pendências, dívidas técnicas e próximos passos.", ["review", "engineering"], [
    "Agrupe entregas por impacto real com links para commits, relatórios e testes.",
    "Destaque riscos abertos e defina no máximo três prioridades claras para o próximo ciclo.",
  ]),
]

export const CURATED_MCPS: readonly CatalogMcpEntry[] = [
  {
    id: "mcp:filesystem-mcp",
    kind: "mcp",
    name: "filesystem-mcp",
    repo: "modelcontextprotocol/servers",
    category: "Core & Dev",
    description: "Acesso controlado a diretórios locais via MCP oficial de referência.",
    tags: ["files", "local", "official"],
    command: ["npx", "-y", "@modelcontextprotocol/server-filesystem@latest", "<DIRETORIO_PERMITIDO>"],
    environment: {},
    notes: "Substitua <DIRETORIO_PERMITIDO> pelo caminho da pasta de trabalho desejada. Requer Node.js 18+.",
  },
  {
    id: "mcp:memory-mcp",
    kind: "mcp",
    name: "memory-mcp",
    repo: "modelcontextprotocol/servers",
    category: "Core & Dev",
    description: "Grafo de memória persistente local entre sessões usando o servidor MCP oficial.",
    tags: ["memory", "knowledge-graph", "official"],
    command: ["npx", "-y", "@modelcontextprotocol/server-memory@latest"],
    environment: {},
    notes: "Pronto para uso imediato com Node.js 18+ sem credenciais externas.",
  },
  {
    id: "mcp:github-mcp",
    kind: "mcp",
    name: "github-mcp",
    repo: "github/github-mcp-server",
    category: "Core & Dev",
    description: "Integração oficial com repositórios, issues, pull requests e releases do GitHub.",
    tags: ["github", "git", "prs"],
    command: ["docker", "run", "-i", "--rm", "-e", "GITHUB_PERSONAL_ACCESS_TOKEN", "ghcr.io/github/github-mcp-server"],
    environment: { GITHUB_PERSONAL_ACCESS_TOKEN: "" },
    notes: "Requer Docker e um Personal Access Token configurado em GITHUB_PERSONAL_ACCESS_TOKEN.",
  },
  {
    id: "mcp:ghidra-mcp",
    kind: "mcp",
    name: "ghidra-mcp",
    repo: "LaurieWired/GhidraMCP",
    category: "Engenharia Reversa",
    description: "Ponte MCP para análise estática, decompilação e renomeação de símbolos no Ghidra.",
    tags: ["ghidra", "re", "decompiler"],
    command: ["uvx", "--from", "git+https://github.com/LaurieWired/GhidraMCP", "ghidra-mcp", "--ghidra-server", "http://127.0.0.1:8080/"],
    environment: {},
    notes: "Requer uv/uvx e o plugin GhidraMCP ativo na sessão local do Ghidra.",
  },
  {
    id: "mcp:radare2-mcp",
    kind: "mcp",
    name: "radare2-mcp",
    repo: "radareorg/radare2-mcp",
    category: "Engenharia Reversa",
    description: "Servidor MCP oficial do radare2 para desmontagem, funções, strings e xrefs.",
    tags: ["radare2", "re", "disassembly"],
    command: ["r2pm", "-r", "r2mcp"],
    environment: {},
    notes: "Requer radare2 e o pacote r2mcp instalado via r2pm.",
  },
  {
    id: "mcp:wireshark-mcp",
    kind: "mcp",
    name: "wireshark-mcp",
    repo: "bx33661/Wireshark-MCP",
    category: "Engenharia Reversa",
    description: "Inspeção defensiva de capturas .pcap/.pcapng e filtros de protocolo via tshark.",
    tags: ["wireshark", "pcap", "network"],
    command: ["uvx", "wireshark-mcp"],
    environment: {},
    notes: "Requer Wireshark/tshark no PATH e uvx.",
  },
  {
    id: "mcp:virustotal-mcp",
    kind: "mcp",
    name: "virustotal-mcp",
    repo: "VirusTotal/virustotal-mcp",
    category: "Segurança Defensiva",
    description: "Consulta defensiva de hashes SHA-256, domínios e relatórios de ameaças no VirusTotal.",
    tags: ["virustotal", "defensive", "threat-intel"],
    command: ["uvx", "vt-mcp==0.9.9"],
    environment: { VTAI_TOKEN: "" },
    notes: "Requer uvx e chave pessoal do VirusTotal em VTAI_TOKEN.",
  },
  {
    id: "mcp:semgrep-mcp",
    kind: "mcp",
    name: "semgrep-mcp",
    repo: "semgrep/mcp",
    category: "Segurança Defensiva",
    description: "Análise estática SAST com Semgrep para detectar bugs de segurança no código-fonte.",
    tags: ["sast", "semgrep", "defensive"],
    command: ["uvx", "semgrep-mcp"],
    environment: {},
    notes: "Requer uvx. Executa regras SAST defensivas localmente no workspace.",
  },
  {
    id: "mcp:codeql-mcp",
    kind: "mcp",
    name: "codeql-mcp",
    repo: "JordyZomer/codeql-mcp",
    category: "Segurança Defensiva",
    description: "Consultas CodeQL em bancos de código para auditoria estática de fluxo de dados.",
    tags: ["sast", "codeql", "defensive"],
    command: ["uv", "--directory", "<DIRETORIO_CODEQL_MCP>", "run", "mcp", "run", "server.py"],
    environment: {},
    notes: "Substitua <DIRETORIO_CODEQL_MCP> pela pasta local clonada do servidor CodeQL MCP.",
  },
  {
    id: "mcp:kubernetes-mcp",
    kind: "mcp",
    name: "kubernetes-mcp",
    repo: "containers/kubernetes-mcp-server",
    category: "Cloud & Infra",
    description: "Inspeção e diagnóstico de clusters Kubernetes usando seu kubeconfig local.",
    tags: ["k8s", "kubernetes", "cloud"],
    command: ["npx", "-y", "kubernetes-mcp-server@latest"],
    environment: {},
    notes: "Usa o contexto do ~/.kube/config local. Requer Node.js 18+.",
  },
  {
    id: "mcp:aws-mcp",
    kind: "mcp",
    name: "aws-mcp",
    repo: "awslabs/mcp",
    category: "Cloud & Infra",
    description: "Proxy MCP oficial da AWS Labs para documentação e serviços AWS configurados.",
    tags: ["aws", "cloud", "infra"],
    command: ["uvx", "mcp-proxy-for-aws@latest", "https://aws-mcp.us-east-1.api.aws/mcp"],
    environment: {},
    notes: "Usa credenciais AWS padrão configuradas localmente (AWS CLI / perfil).",
  },
  {
    id: "mcp:azure-mcp",
    kind: "mcp",
    name: "azure-mcp",
    repo: "microsoft/mcp",
    category: "Cloud & Infra",
    description: "Servidor MCP oficial da Microsoft para recursos e diagnósticos Azure.",
    tags: ["azure", "cloud", "microsoft"],
    command: ["npx", "-y", "@azure/mcp@latest", "server", "start"],
    environment: {},
    notes: "Usa Azure CLI (az login) / DefaultAzureCredential. Requer Node.js LTS.",
  },
  {
    id: "mcp:gcp-mcp",
    kind: "mcp",
    name: "gcp-mcp",
    repo: "googleapis/gcloud-mcp",
    category: "Cloud & Infra",
    description: "Servidor MCP oficial do Google Cloud para operações com gcloud CLI.",
    tags: ["gcp", "cloud", "google"],
    command: ["npx", "-y", "@google-cloud/gcloud-mcp"],
    environment: {},
    notes: "Requer gcloud CLI autenticado localmente e Node.js LTS.",
  },
  {
    id: "mcp:qemu-mcp",
    kind: "mcp",
    name: "qemu-mcp",
    repo: "cnitlrt/qemu-kernel-mcp",
    category: "Engenharia Reversa",
    description: "Controle de máquinas virtuais QEMU e depuração de firmware/kernel em laboratório isolado.",
    tags: ["qemu", "vm", "debugging"],
    command: ["uv", "--directory", "<DIRETORIO_QEMU_MCP>", "run", "qemu-kernel-mcp"],
    environment: {},
    notes: "Substitua <DIRETORIO_QEMU_MCP> pelo diretório local do servidor QEMU MCP.",
  },
]

const ALL_ENTRIES: readonly CatalogEntry[] = [...CURATED_SKILLS, ...CURATED_MCPS]
const ENTRY_BY_ID = new Map<string, CatalogEntry>(ALL_ENTRIES.map((e) => [e.id, e]))

export function maskSecretEnvironment(env?: Record<string, string>): {
  environment: Record<string, string>
  preservedSecrets: string[]
} {
  const masked: Record<string, string> = {}
  const preservedSecrets: string[] = []
  if (!env) return { environment: masked, preservedSecrets }
  for (const [k, v] of Object.entries(env)) {
    if (SECRET_KEY_RE.test(k)) {
      if (v) preservedSecrets.push(k)
      masked[k] = ""
    } else {
      masked[k] = v
    }
  }
  return { environment: masked, preservedSecrets }
}

export function listCatalog(): {
  ok: true
  items: CatalogItemStatus[]
  counts: { total: number; skills: number; mcps: number; installed: number }
  configPath: string
  skillsDir: string
} {
  const ext = GambiarraExtensions.getAll()
  const installedSkillSlugs = new Set<string>()
  for (const s of ext.skills) {
    installedSkillSlugs.add(s.slug.toLowerCase())
    installedSkillSlugs.add(s.name.toLowerCase())
  }
  const installedMcps = new Map(ext.mcps.map((m) => [m.name.toLowerCase(), m]))

  const items: CatalogItemStatus[] = []
  let installedCount = 0

  for (const entry of ALL_ENTRIES) {
    if (entry.kind === "skill") {
      const installed =
        installedSkillSlugs.has(entry.slug.toLowerCase()) ||
        installedSkillSlugs.has(entry.name.toLowerCase())
      if (installed) installedCount++
      items.push({
        id: entry.id,
        kind: "skill",
        slug: entry.slug,
        name: entry.name,
        category: entry.category,
        description: entry.description,
        tags: [...entry.tags],
        installed,
        status: installed ? "Instalada no CatHorizon" : "Pronta (100% offline)",
      })
    } else {
      const configured = installedMcps.get(entry.name.toLowerCase())
      const installed = Boolean(configured)
      if (installed) installedCount++
      const enabled = installed ? !configured!.disabled : false
      const rawEnv =
        configured && configured.type === "local" && configured.environment
          ? configured.environment
          : entry.environment
      const { environment, preservedSecrets } = maskSecretEnvironment(rawEnv)
      const command =
        configured && configured.type === "local" ? [...configured.command] : [...entry.command]
      items.push({
        id: entry.id,
        kind: "mcp",
        name: entry.name,
        repo: entry.repo,
        category: entry.category,
        description: entry.description,
        tags: [...entry.tags],
        installed,
        enabled,
        status: installed
          ? enabled
            ? "Configurado · ativo"
            : "Configurado · desativado"
          : "Template MCP pronto",
        command,
        environment,
        preservedSecrets,
        notes: entry.notes,
      })
    }
  }

  return {
    ok: true,
    items,
    counts: {
      total: items.length,
      skills: CURATED_SKILLS.length,
      mcps: CURATED_MCPS.length,
      installed: installedCount,
    },
    configPath: ext.configPath,
    skillsDir: ext.skillsDir,
  }
}

export function getCatalogEntry(id: string): CatalogEntry | undefined {
  return ENTRY_BY_ID.get(id)
}

export function exportPublicCatalogJson(): {
  schema: number
  product: string
  skills: number
  mcps: number
  entries: Array<Omit<CatalogSkillEntry, "content"> | CatalogMcpEntry>
} {
  return {
    schema: 1,
    product: "CatHorizon Curated Dev Catalog",
    skills: CURATED_SKILLS.length,
    mcps: CURATED_MCPS.length,
    entries: ALL_ENTRIES.map((e) => {
      if (e.kind === "skill") {
        const { content: _omitted, ...meta } = e
        return meta
      }
      return e
    }),
  }
}

let activeJob: InstallJob | null = null
let cancelRequested = false

function cloneJob(job: InstallJob | null): InstallJob | null {
  return job ? (JSON.parse(JSON.stringify(job)) as InstallJob) : null
}

export function getInstallJob(): InstallJob | null {
  return cloneJob(activeJob)
}

export function cancelInstallJob(): { ok: true; message: string; job: InstallJob | null } {
  cancelRequested = true
  return { ok: true, message: "Cancelamento solicitado.", job: cloneJob(activeJob) }
}

export type McpOverrideInput = {
  command?: string[]
  environment?: Record<string, string>
  disabled?: boolean
}

function installSingleEntry(entry: CatalogEntry, override?: McpOverrideInput): InstallJobResult {
  if (entry.kind === "skill") {
    GambiarraExtensions.saveSkill({
      slug: entry.slug,
      name: entry.name,
      description: entry.description,
      content: entry.content,
    })
    return {
      id: entry.id,
      name: entry.name,
      kind: "skill",
      ok: true,
      message: `Skill "${entry.name}" instalada em ${GambiarraExtensions.skillsDirPath()}.`,
    }
  }

  const existing = GambiarraExtensions.listMcps().find(
    (m) => m.name.toLowerCase() === entry.name.toLowerCase() && m.type === "local",
  )
  const command =
    Array.isArray(override?.command) && override.command.length > 0
      ? override.command.map((s) => String(s).trim()).filter(Boolean)
      : [...entry.command]
  if (command.length === 0) {
    throw new Error("Comando MCP obrigatório.")
  }
  const hasPlaceholders = command.some((arg) => PLACEHOLDER_RE.test(arg))
  const mergedEnv: Record<string, string> = {
    ...(existing && existing.type === "local" ? existing.environment : undefined),
    ...entry.environment,
  }
  if (override?.environment) {
    for (const [k, v] of Object.entries(override.environment)) {
      if (v || !(k in mergedEnv)) mergedEnv[k] = v
    }
  }
  // If unresolved placeholders remain and caller did not explicitly enable it, save disabled so config stays safe
  const disabled = override?.disabled !== undefined ? Boolean(override.disabled) : hasPlaceholders
  GambiarraExtensions.saveMcp({
    name: entry.name,
    type: "local",
    command,
    environment: Object.keys(mergedEnv).length > 0 ? mergedEnv : undefined,
    disabled,
  })
  return {
    id: entry.id,
    name: entry.name,
    kind: "mcp",
    ok: true,
    message: hasPlaceholders
      ? `Template "${entry.name}" salvo desativado — substitua os placeholders <...> antes de ativar.`
      : `MCP "${entry.name}" salvo em Extensões.`,
  }
}

export function startInstallJob(
  ids: string[],
  overrides?: Record<string, McpOverrideInput>,
): { ok: true; job: InstallJob } {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 100) {
    throw new Error("Selecione entre 1 e 100 itens válidos do catálogo.")
  }
  const uniqueIds = Array.from(new Set(ids.filter((id): id is string => typeof id === "string")))
  if (uniqueIds.length === 0) {
    throw new Error("Nenhum item válido selecionado.")
  }
  const entries = uniqueIds.map((id) => {
    const found = ENTRY_BY_ID.get(id)
    if (!found) throw new Error(`Item não encontrado no catálogo curado: ${id}`)
    return found
  })
  if (activeJob && activeJob.running) {
    throw new Error("Já existe uma instalação do catálogo em andamento.")
  }

  cancelRequested = false
  const job: InstallJob = {
    id: crypto.randomUUID(),
    running: true,
    cancelled: false,
    total: entries.length,
    done: 0,
    current: entries[0]!.name,
    startedAt: new Date().toISOString(),
    results: [],
  }
  activeJob = job

  const runQueue = async () => {
    for (const entry of entries) {
      if (cancelRequested) break
      job.current = entry.name
      try {
        const res = installSingleEntry(entry, overrides?.[entry.id])
        job.results.push(res)
      } catch (error) {
        job.results.push({
          id: entry.id,
          name: entry.name,
          kind: entry.kind,
          ok: false,
          message: error instanceof Error ? error.message : String(error),
        })
      }
      job.done++
      // Yield between steps so polling clients observe live progress & cancel signals
      await new Promise((r) => setTimeout(r, 10))
    }
    job.running = false
    job.current = ""
    job.cancelled = cancelRequested
    job.finishedAt = new Date().toISOString()
  }

  void runQueue()
  return { ok: true, job: cloneJob(job)! }
}

function resolveExecutable(bin: string): { file: string; prefixArgs: string[] } | undefined {
  const trimmed = bin.trim()
  if (!trimmed || trimmed.includes("\0")) return undefined
  const isPathLike = trimmed.includes("/") || trimmed.includes("\\")
  const pathDirs = (process.env.PATH || "").split(path.delimiter).filter(Boolean)
  const exts = process.platform === "win32" ? [".exe", ".cmd", ".bat", ""] : [""]

  const candidates: string[] = []
  if (isPathLike) {
    const abs = path.resolve(trimmed)
    candidates.push(abs)
    if (process.platform === "win32" && !path.extname(abs)) {
      for (const ext of [".exe", ".cmd", ".bat"]) candidates.push(abs + ext)
    }
  } else {
    for (const dir of pathDirs) {
      for (const ext of exts) {
        candidates.push(path.join(dir, trimmed.endsWith(ext) ? trimmed : trimmed + ext))
      }
    }
  }

  for (const candidate of candidates) {
    try {
      const st = fs.statSync(candidate)
      if (!st.isFile()) continue
      if (process.platform === "win32" && /\.(cmd|bat)$/i.test(candidate)) {
        const stem = path.basename(candidate, path.extname(candidate)).toLowerCase()
        if (stem === "npx" || stem === "npm") {
          const nodeExe = resolveExecutable("node")?.file
          const cliJs = path.join(
            path.dirname(candidate),
            "node_modules",
            "npm",
            "bin",
            stem === "npx" ? "npx-cli.js" : "npm-cli.js",
          )
          if (nodeExe && fs.existsSync(cliJs)) {
            return { file: nodeExe, prefixArgs: [cliJs] }
          }
        }
        return undefined
      }
      return { file: candidate, prefixArgs: [] }
    } catch {
      continue
    }
  }
  return undefined
}

export async function testMcpHandshake(input: {
  id?: string
  name?: string
  command?: string[]
  environment?: Record<string, string>
  timeoutMs?: number
}): Promise<{
  ok: boolean
  message: string
  serverInfo?: Record<string, unknown>
  tools?: number
  maskedEnv: Record<string, string>
  preservedSecrets: string[]
}> {
  let command: string[] = []
  let env: Record<string, string> = {}

  const lookupName =
    input.name?.trim() ||
    (input.id ? ENTRY_BY_ID.get(input.id)?.name : undefined) ||
    ""

  if (Array.isArray(input.command) && input.command.length > 0) {
    command = input.command.map((s) => String(s).trim()).filter(Boolean)
    env = input.environment ? { ...input.environment } : {}
  } else if (lookupName) {
    const installed = GambiarraExtensions.listMcps().find(
      (m) => m.name.toLowerCase() === lookupName.toLowerCase(),
    )
    if (!installed) {
      return {
        ok: false,
        message: "Configure e salve o MCP antes de testar o handshake.",
        maskedEnv: {},
        preservedSecrets: [],
      }
    }
    if (installed.type !== "local") {
      return {
        ok: false,
        message: "O teste stdio atende apenas servidores MCP locais.",
        maskedEnv: {},
        preservedSecrets: [],
      }
    }
    command = [...installed.command]
    env = { ...(installed.environment ?? {}) }
  }

  const { environment: maskedEnv, preservedSecrets } = maskSecretEnvironment(env)

  if (command.length === 0) {
    return { ok: false, message: "Comando MCP ausente.", maskedEnv, preservedSecrets }
  }
  if (command.some((arg) => PLACEHOLDER_RE.test(arg))) {
    return {
      ok: false,
      message: "Preencha todos os valores entre < > no comando antes de testar.",
      maskedEnv,
      preservedSecrets,
    }
  }

  const resolved = resolveExecutable(command[0]!)
  if (!resolved) {
    return {
      ok: false,
      message: `Executável nativo não encontrado para "${command[0]}". Use caminho executável direto ou node/bun/uvx.`,
      maskedEnv,
      preservedSecrets,
    }
  }

  const timeoutMs = Math.max(1000, Math.min(15_000, Number(input.timeoutMs) || 8000))

  return new Promise((resolve) => {
    let settled = false
    let buffer = ""
    let serverInfo: Record<string, unknown> | undefined
    let initialized = false

    const child = spawn(resolved.file, [...resolved.prefixArgs, ...command.slice(1)], {
      stdio: ["pipe", "pipe", "ignore"],
      env: { ...process.env, ...env },
      windowsHide: true,
      shell: false,
    })

    const finish = (result: { ok: boolean; message: string; tools?: number }) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try {
        child.stdin?.end()
      } catch {
        /* ignore */
      }
      try {
        child.kill("SIGKILL")
      } catch {
        /* ignore */
      }
      resolve({
        ...result,
        ...(serverInfo ? { serverInfo } : {}),
        maskedEnv,
        preservedSecrets,
      })
    }

    const timer = setTimeout(() => {
      finish({ ok: false, message: `MCP não completou handshake em ${Math.round(timeoutMs / 1000)}s.` })
    }, timeoutMs)

    const sendRpc = (payload: Record<string, unknown>) => {
      try {
        child.stdin?.write(`${JSON.stringify(payload)}\n`)
      } catch {
        finish({ ok: false, message: "Falha ao enviar handshake JSON-RPC para o servidor MCP." })
      }
    }

    child.on("error", (err) => {
      finish({ ok: false, message: `Falha ao iniciar processo MCP: ${err.message}` })
    })

    child.on("exit", (code) => {
      if (!settled) {
        finish({ ok: false, message: `Servidor encerrou antes de concluir o handshake (código ${code ?? "null"}).` })
      }
    })

    child.stdout?.on("data", (chunk: Buffer) => {
      if (settled) return
      buffer += chunk.toString("utf8")
      if (buffer.length > 2 * 1024 * 1024) {
        finish({ ok: false, message: "Saída stdout do servidor MCP excedeu limite." })
        return
      }
      let idx: number
      while ((idx = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, idx).trim()
        buffer = buffer.slice(idx + 1)
        if (!line) continue
        let msg: Record<string, unknown>
        try {
          msg = JSON.parse(line) as Record<string, unknown>
        } catch {
          continue
        }
        if (msg.id === 1 && !initialized) {
          if ("error" in msg && msg.error) {
            finish({ ok: false, message: "Servidor MCP rejeitou initialize." })
            return
          }
          const res = msg.result as Record<string, unknown> | undefined
          if (!res || typeof res !== "object") {
            finish({ ok: false, message: "Resposta initialize do MCP inválida." })
            return
          }
          initialized = true
          if (res.serverInfo && typeof res.serverInfo === "object") {
            serverInfo = res.serverInfo as Record<string, unknown>
          }
          sendRpc({ jsonrpc: "2.0", method: "notifications/initialized" })
          const caps = res.capabilities as Record<string, unknown> | undefined
          if (caps && "tools" in caps) {
            sendRpc({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} })
          } else {
            finish({ ok: true, message: "Handshake MCP confirmado (0 ferramentas anunciadas).", tools: 0 })
          }
        } else if (msg.id === 2) {
          if ("error" in msg && msg.error) {
            finish({ ok: true, message: "Handshake MCP confirmado (tools/list indisponível).", tools: 0 })
            return
          }
          const res = msg.result as { tools?: unknown[] } | undefined
          const count = Array.isArray(res?.tools) ? res.tools.length : 0
          finish({
            ok: true,
            message: `Handshake MCP confirmado · ${count} ferramenta(s) anunciada(s).`,
            tools: count,
          })
        }
      }
    })

    sendRpc({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "CatHorizon Studio", version: "0.2.0" },
      },
    })
  })
}
