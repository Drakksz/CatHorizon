const assert = require("node:assert/strict");
const { before, test } = require("node:test");

let parseLocalAction;
before(async () => {
  ({ parseLocalAction } = await import("../../../source/packages/v5-web/assets/cathorizon-local-actions.js"));
});

test("Portuguese and English commands open YouTube and encode searches", () => {
  const home = { type: "url", value: "https://www.youtube.com/" };
  assert.deepEqual(parseLocalAction("Por favor, abra o YouTube!"), home);
  assert.deepEqual(parseLocalAction("Abrir o YouTube"), home);
  assert.deepEqual(parseLocalAction("Open YouTube"), home);
  const search = { type: "url", value: "https://www.youtube.com/results?search_query=C%2B%2B+%26+caf%C3%A9" };
  for (const command of [
    "pesquise C++ & café no YouTube",
    "Busque no YouTube por C++ & café",
    "pesquisar C++ & café no YouTube",
    "Search YouTube for C++ & café",
    "search for C++ & café on YouTube",
  ]) assert.deepEqual(parseLocalAction(command), search, command);
});

test("video links preserve playback context and omit tracking data", () => {
  const watch = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
  for (const command of [
    "abra https://youtu.be/dQw4w9WgXcQ?t=45&si=tracking",
    "open https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=45",
  ]) assert.deepEqual(parseLocalAction(command), { type: "url", value: watch + "&t=45" });
  assert.deepEqual(parseLocalAction("open https://youtube.com/playlist?list=PL9876AB"), {
    type: "url", value: "https://www.youtube.com/playlist?list=PL9876AB",
  });
  assert.deepEqual(parseLocalAction("open https://www.youtube.com/shorts/dQw4w9WgXcQ"), {
    type: "url", value: "https://www.youtube.com/shorts/dQw4w9WgXcQ",
  });
});

test("folder opening, Explorer selection and exact clipboard text have distinct actions", () => {
  const folder = { type: "openPath", value: "C:\\Projetos\\Nova pasta (6)" };
  assert.deepEqual(parseLocalAction('abra a pasta "C:\\Projetos\\Nova pasta (6)"'), folder);
  assert.deepEqual(parseLocalAction("open folder C:/Projetos/Nova pasta (6)"), folder);
  assert.deepEqual(parseLocalAction("abra a pasta D:\\"), { type: "openPath", value: "D:\\" });
  const file = { type: "revealPath", value: "D:\\Áudio\\café.txt" };
  assert.deepEqual(parseLocalAction("mostre no Explorer D:\\Áudio\\café.txt"), file);
  assert.deepEqual(parseLocalAction("show in Explorer D:\\Áudio\\café.txt"), file);
  assert.deepEqual(parseLocalAction("mostrar D:\\Áudio\\café.txt no Explorer"), file);
  assert.deepEqual(parseLocalAction("show D:\\Áudio\\café.txt in File Explorer"), file);
  assert.deepEqual(parseLocalAction("copie para a área de transferência: Olá, você!"), {
    type: "copy", value: "Olá, você!",
  });
  assert.deepEqual(parseLocalAction("copy to clipboard:   search & copy; literally  "), {
    type: "copy", value: "  search & copy; literally  ",
  });
});

test("conversation, negations, multiple actions and empty arguments pass through to the chat", () => {
  for (const command of [
    null, {}, "", "YouTube", "Como posso abrir o YouTube?", "Can you explain how to open YouTube?",
    "Não abra o YouTube", "open YouTube?", "Ele disse: abra o YouTube", "open YouTube and open folder C:\\Data",
    "abra o YouTube\ncopie para a área de transferência: exemplo", "pesquise no YouTube",
    "pesquise no YouTube por", "pesquisar por no YouTube",
    "pesquise gatos no YouTube e depois abra o Explorer", "search YouTube for cats and then open folder C:\\Data",
    "abra a pasta C:\\dados e abra o YouTube", "copie para a área de transferência:", "copy to clipboard:   ",
  ]) assert.equal(parseLocalAction(command), null, JSON.stringify(command));
});

test("only HTTPS YouTube video, playlist or home destinations are accepted", () => {
  for (const target of [
    "http://youtube.com/watch?v=dQw4w9WgXcQ", "httpſ://youtube.com/", "https://youtube.com.example.org/", "https://youtube.com@evil.test/",
    "https://evil.test@youtube.com/", "https://@youtube.com/", "https://youtube.com:443/",
    "https://youtube.com:8080/", "https://youtube.com./", "https://youtube.com\\@evil.test/",
    "https://www.youtube.com/redirect?q=https%3A%2F%2Fevil.test", "https://youtu.be/redirect",
    "https://www.youtube.com/watch?v=bad", "https://www.youtube.com/watch?v=dQw4w9WgXcQ%0A",
    "https://youtu.be/dQw4w9WgXcQ/elsewhere", "https://www.youtube.com/signin", "file:///C:/Data",
  ]) assert.equal(parseLocalAction("open " + target), null, target);
});

test("Windows paths reject shell syntax, devices, shortcuts and non-local namespaces", () => {
  for (const name of [
    "..\\foo", "\\\\server\\share", "\\\\?\\C:\\data", "C:relative", "C:\\report.txt:stream",
    "C:\\tools\\program.EXE", "C:\\files\\shortcut.lnk", "C:\\files\\site.url", "C:\\a\\..\\b",
    "C:\\dir\\NUL.txt", "C:\\dir\\NUL .txt", "C:\\dir\\COM1", "C:\\dir\\LPT¹.txt", "C:\\bad.\\file", "K:\\folder",
    'C:\\data" --exec', "C:\\data; calc", "C:\\data && calc", "C:\\foo --arg",
  ]) assert.equal(parseLocalAction("abra a pasta " + name), null, name);
});
