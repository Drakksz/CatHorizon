import { createComponent as _$createComponent } from "@opentui/solid";
import { Slug } from "@opencode/core/util/slug";
import { useNewDesigns } from "../config";
import { DialogPrompt } from "../ui/dialog-prompt";
export function DialogWorktreeName(props) {
  const newDesigns = useNewDesigns();
  return _$createComponent(DialogPrompt, {
    title: "Name worktree",
    placeholder: "Worktree name",
    onConfirm: value => props.onConfirm(slugify(value) || Slug.create()),
    get actions() {
      return [{
        title: newDesigns() ? "generate name" : "generate one",
        command: "dialog.worktree.generate",
        commandTitle: "Generate worktree name",
        onTrigger: prompt => prompt.setValue(Slug.create())
      }];
    }
  });
}
DialogWorktreeName.show = dialog => new Promise(resolve => {
  dialog.replace(() => _$createComponent(DialogWorktreeName, {
    onConfirm: resolve
  }), () => resolve(null));
});
function slugify(input) {
  return input.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").replace(/-+$/, "");
}