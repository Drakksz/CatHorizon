import { parseLocalAction } from "../cathorizon-local-actions.js";

const successTitle = {
  url: "YouTube aberto",
  openPath: "Pasta aberta",
  revealPath: "Item selecionado no Explorer",
  copy: "Texto copiado",
};

function draftText(state) {
  if (state.mode.current() !== "normal" || state.context.items().length) return null;
  const parts = state.current();
  if (!parts.length || parts.some(part => part.type !== "text")) return null;
  return parts.map(part => part.content).join("");
}

async function perform(action, browser) {
  const native = browser.__CATHORIZON_NATIVE__;
  switch (action.type) {
    case "url": {
      if (native?.openExternal) {
        await native.openExternal(action.value);
        return true;
      }
      // A blank tab lets us detect a blocked popup and detach its opener before navigation.
      const tab = browser.open("about:blank", "_blank");
      if (!tab) return false;
      try {
        tab.opener = null;
        tab.location.replace(action.value);
      } catch (error) {
        tab.close();
        throw error;
      }
      return true;
    }
    case "openPath":
      if (!native?.openDirectory) throw new Error("Abra o CatHorizon para desktop para abrir uma pasta.");
      await native.openDirectory(action.value);
      return true;
    case "revealPath":
      if (!native?.revealPath) throw new Error("Abra o CatHorizon para desktop para selecionar o item no Explorer.");
      await native.revealPath(action.value);
      return true;
    case "copy":
      if (!browser.navigator?.clipboard?.writeText) throw new Error("A área de transferência está indisponível.");
      await browser.navigator.clipboard.writeText(action.value);
      return true;
    default:
      throw new Error("Ação local desconhecida.");
  }
}

export function createLocalComposerActions(state, notify, queue, browser = globalThis) {
  const pending = new Set();
  const queueIsChanging = () => queue?.editing() || queue?.undoing();

  function matches() {
    const text = draftText(state);
    return text !== null && parseLocalAction(text) !== null;
  }

  function submit() {
    const text = draftText(state);
    if (text === null) return false;
    const action = parseLocalAction(text);
    if (!action) return false;
    if (pending.has(text)) return true;
    if (queueIsChanging()) {
      notify({
        variant: "error",
        title: "A fila está em edição",
        description: "Conclua ou cancele a alteração da fila e envie o comando novamente.",
      });
      return true;
    }

    const submittedParts = state.current();
    pending.add(text);
    async function execute() {
      try {
        const opened = await perform(action, browser);
        if (!opened) {
          notify({
            variant: "error",
            title: "O navegador bloqueou a abertura do YouTube",
            description: "Permita a abertura de uma nova aba ou use esta aba.",
            actions: [{ label: "Abrir YouTube nesta aba", onClick: () => browser.location.assign(action.value) }],
          });
          return;
        }
        if (state.current() === submittedParts && draftText(state) === text && !queueIsChanging()) state.reset();
        notify({ variant: "success", title: successTitle[action.type] });
      } catch (error) {
        notify({
          variant: "error",
          title: "Falha na ação local",
          description: error instanceof Error ? error.message : String(error),
        });
      } finally {
        pending.delete(text);
      }
    }
    // Begin now, while a web submit or clipboard write still carries its user activation.
    void execute();
    return true;
  }

  return { matches, submit };
}
