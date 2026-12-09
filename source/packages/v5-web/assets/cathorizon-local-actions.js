const youtube = "https://www.youtube.com/";
const videoID = /^[\w-]{11}$/;
const playlistID = /^[\w-]{2,100}$/;
const searchCommands = [
  /^(?:pesquise|pesquisar?|busque|buscar?|procure|procurar?)(?: por)? (.+) no youtube[.!]?$/iu,
  /^(?:pesquise|pesquisar?|busque|buscar?|procure|procurar?) no youtube (?:por )?(.+)$/iu,
  /^search (?:for )?(.+) on youtube[.!]?$/iu,
  /^search youtube for (.+)$/iu,
];
const moreCommands = /[;|]|&&|(?:,\s*|\s+(?:e|ou|depois|então|and|or|then)\s+)(?:(?:depois|também|then|also)\s+)?(?:abr[ae]|abrir|open|pesquise|pesquisar?|busque|buscar?|search|mostre|mostrar?|show|reveal|copie|copiar?|copy|execute|run|delete|apague)\b/iu;

function youtubeLink(raw) {
  // WHATWG URL drops an explicit default port and normalizes backslashes and dot segments.
  if (!/^https:\/\/(?:(?:www\.|m\.)?youtube\.com|youtu\.be)(?=\/|[?#]|$)/i.test(raw) ||
      /[\s\\]|%(?:0[\da-f]|1[\da-f]|7f|2e)|\/\.{1,2}(?:\/|[?#]|$)/iu.test(raw)) return null;
  const input = new URL(raw);
  const params = input.searchParams;
  const output = new URL(youtube);
  const list = params.get("list") || "";
  let video;
  if (input.hostname === "youtu.be") {
    video = input.pathname.slice(1);
    output.pathname = "/watch";
  } else if (input.pathname === "/watch") {
    video = params.get("v") || "";
    output.pathname = "/watch";
  } else if (/^\/(?:shorts|live)\/[\w-]{11}$/u.test(input.pathname)) {
    output.pathname = input.pathname;
  } else if (input.pathname === "/playlist" && playlistID.test(list)) {
    output.pathname = "/playlist";
  } else if (input.pathname === "/") {
    return youtube;
  } else {
    return null;
  }
  if (video !== undefined) {
    if (!videoID.test(video)) return null;
    output.searchParams.set("v", video);
  }
  if (playlistID.test(list)) {
    output.searchParams.set("list", list);
    const index = params.get("index") || "";
    if (/^\d{1,6}$/u.test(index)) output.searchParams.set("index", index);
  }
  const start = params.get("t") || "";
  if (output.pathname !== "/playlist" && start && /^(?:\d{1,7}|(?:\d{1,3}h)?(?:\d{1,3}m)?(?:\d{1,5}s)?)$/u.test(start)) {
    output.searchParams.set("t", start);
  }
  return output.href;
}

function localPath(input) {
  const unquoted = input.startsWith('"') && input.endsWith('"') ? input.slice(1, -1) : input;
  if (!/^[A-Za-z]:[\\/]/u.test(unquoted) || /\s(?:--?\S|\/\S)|[<>"|?*;\u202a-\u202e\u2066-\u2069]/u.test(unquoted)) return null;
  const path = unquoted.replaceAll("/", "\\");
  const tail = path.slice(3);
  if (tail.includes(":") || tail.includes("\\\\") || /&&/u.test(tail)) return null;
  if (!tail) return path;
  const parts = tail.replace(/\\$/u, "").split("\\");
  const device = /^(?:CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|CLOCK\$|(?:COM|LPT)[\d¹²³]) *(?:\.|$)/iu;
  const unsafeSuffix = /\.(?:exe|com|cmd|bat|ps1|vbs|vbe|js|jse|ws[fh]|ms[ipt]|scr|lnk|url|hta|cpl|pif|scf|reg|msc|inf|application|appref-ms|settingcontent-ms|search-ms|\{[\da-f-]+\})$/iu;
  for (const part of parts) {
    if (!part || /[. ]$/u.test(part) || device.test(part) || unsafeSuffix.test(part)) return null;
  }
  return path;
}

export function parseLocalAction(text) {
  if (typeof text !== "string" || text.length > 32767 || /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(text)) return null;
  const line = text.trimStart().replace(/^(?:please|por favor),? +/iu, "");
  // The first space after the colon separates command and content. Further spaces are literal.
  const copy = /^(?:(?:copie|copiar?) para a [aá]rea de transfer[eê]ncia|copy to (?:the )?clipboard): ?(.+)$/iu.exec(line);
  if (copy) return copy[1].trim() ? { type: "copy", value: copy[1] } : null;
  const command = line.trimEnd();
  if (/^(?:(?:abr[ae]|abrir) (?:o )?|open (?:the )?)youtube[.!]?$/iu.test(command)) return { type: "url", value: youtube };
  const link = /^(?:abr[ae]|abrir|open) (?:o link |the link )?(https?:\/\/\S+)$/iu.exec(command);
  if (link) {
    const value = youtubeLink(link[1]);
    return value ? { type: "url", value } : null;
  }
  if (moreCommands.test(command)) return null;
  for (const pattern of searchCommands) {
    const query = pattern.exec(command)?.[1].trim();
    if (query && !/^por$/iu.test(query)) {
      const results = new URL("results", youtube);
      results.searchParams.set("search_query", query);
      return { type: "url", value: results.href };
    }
  }
  const folder = /^(?:(?:abr[ae]|abrir) (?:a )?pasta|open (?:the )?folder) (.+)$/iu.exec(command);
  const reveal = /^(?:(?:mostre|mostrar?|revele) no explorer|(?:show|reveal) in (?:file )?explorer) (.+)$/iu.exec(command) ||
    /^(?:mostre|mostrar?|revele) (.+) no explorer$/iu.exec(command) ||
    /^(?:show|reveal) (.+) in (?:file )?explorer$/iu.exec(command);
  if (folder || reveal) {
    const value = localPath((folder || reveal)[1]);
    return value ? { type: folder ? "openPath" : "revealPath", value } : null;
  }
  return null;
}
