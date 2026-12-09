import { memo as _$memo } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { CliRenderEvents, RGBA, TextAttributes } from "@opentui/core";
import { Keymap } from "../context/keymap";
import { useTheme } from "../context/theme";
import { entries, filter, flatMap, groupBy, pipe } from "remeda";
import { batch, createEffect, createMemo, createSignal, For, Show, on, onCleanup, onMount } from "solid-js";
import { createStore } from "solid-js/store";
import { useRenderer, useTerminalDimensions } from "@opentui/solid";
import * as fuzzysort from "fuzzysort";
import { isDeepEqual } from "remeda";
import { DIALOG_INSET, DIALOG_LIST_INSET, DialogBleed, DialogFooter, DialogHeader, DialogLayout, dialogWidth, useDialog } from "./dialog";
import { Locale } from "../util/locale";
import { getScrollAcceleration } from "../util/scroll";
import { useConfig, useCursorStyle, useNewDesigns } from "../config";
import { moveSelection, reconcileSelection } from "./select-controller";
export function dialogSelectContentWidth(dialogWidth) {
  // Scroll padding, row padding, the gutter, title padding, and the separating gap.
  return dialogWidth - DIALOG_LIST_INSET * 2 - 4;
}
export function DialogSelect(props) {
  const dialog = useDialog();
  const theme = useTheme().surface("dialog");
  const config = useConfig().data;
  const cursorStyle = useCursorStyle();
  const newDesigns = useNewDesigns();
  const scrollAcceleration = createMemo(() => getScrollAcceleration(config));
  const renderer = useRenderer();
  const [store, setStore] = createStore({
    selected: 0,
    filter: ""
  });
  let selection;
  let resetSelection = false;
  let pendingScroll;
  function scrollAfterLayout(center, value) {
    if (pendingScroll) renderer.off(CliRenderEvents.FRAME, pendingScroll);
    pendingScroll = () => {
      pendingScroll = undefined;
      if (!isDeepEqual(selected()?.value, value)) return;
      scrollToSelection(center);
    };
    renderer.once(CliRenderEvents.FRAME, pendingScroll);
    renderer.requestRender();
  }
  createEffect(on([() => props.focusTarget ?? props.current, () => props.focusTarget === undefined ? undefined : flat()], ([current]) => {
    if (props.search || props.focusCurrent === false) return;
    if (props.focusTarget !== undefined && (props.preserveSelection || store.filter.length > 0)) return;
    if (current !== undefined) {
      const currentIndex = flat().findIndex(opt => isDeepEqual(opt.value, current));
      if (currentIndex >= 0) {
        setStore("selected", currentIndex);
        selection = flat()[currentIndex];
        scrollAfterLayout(true, current);
      }
    }
  }));
  let input;
  const actions = createMemo(() => props.actions ?? []);
  const shownActions = createMemo(() => actions().filter(item => !item.hidden));
  const shortcuts = Keymap.useShortcuts();
  const actionLabels = createMemo(() => {
    const labels = new Map();
    for (const action of shownActions()) {
      const label = shortcuts.all(action.command);
      if (label) labels.set(action.command, label);
    }
    return labels;
  });
  const visibleActions = createMemo(() => [...shownActions().map(item => ({
    ...item,
    label: actionLabels().get(item.command) ?? ""
  })).filter(item => item.label), ...(props.footerHints ?? [])]);
  const filtered = createMemo(() => {
    if (props.search) return props.search(store.filter).filter(x => x.disabled !== true);
    if (props.skipFilter || props.renderFilter === false) return props.options.filter(x => x.disabled !== true);
    const needle = store.filter.toLowerCase();
    const options = pipe(props.options, filter(x => x.disabled !== true));
    if (!needle) return options;

    // prioritize title matches (weight: 2) over category and supplemental search text matches (weight: 1).
    // users typically search by the item name, and not its category.
    const result = fuzzysort.go(needle, options, {
      keys: ["title", "category", "searchText"],
      scoreFn: r => r[0].score * 2 + r[1].score + r[2].score,
      threshold: props.filterThreshold
    }).map(x => x.obj);
    return result;
  });
  const flatten = createMemo(() => props.search !== undefined || props.flat && store.filter.length > 0);
  const grouped = createMemo(() => {
    if (flatten()) return filtered().length ? [["", filtered()]] : [];
    const result = pipe(filtered(), groupBy(x => x.category ?? ""),
    // mapValues((x) => x.sort((a, b) => a.title.localeCompare(b.title))),
    entries());
    return result;
  });
  const flat = createMemo(() => {
    return pipe(grouped(), flatMap(([_, options]) => options));
  });
  const rows = createMemo(() => {
    const headers = grouped().reduce((acc, [category], i) => {
      if (!category) return acc;
      return acc + (i > 0 ? 2 : 1);
    }, 0);
    return flat().reduce((acc, option) => acc + 1 + (option.details?.length ?? 0), headers);
  });
  const dimensions = useTerminalDimensions();
  const limit = createMemo(() => Math.floor(dimensions().height / 2) - 6);
  // Under new designs an overflowing list gives its last row to a "…" indicator.
  const overflows = createMemo(() => newDesigns() && rows() > limit());
  // Computed once here so per-row details do not each call useTerminalDimensions(),
  // which registers one renderer resize listener per mounted row.
  const detailsWidth = createMemo(() => dialogSelectContentWidth(Math.min(dialogWidth(dialog.size), dimensions().width)));
  const [moreBelow, setMoreBelow] = createSignal(false);
  // At the bottom of the list the "…" row hands its row back to the list, so the dialog keeps its height.
  const ellipsis = () => overflows() && moreBelow();
  const height = createMemo(() => Math.min(rows(), limit()) - (ellipsis() ? 1 : 0));
  function updateMoreBelow() {
    if (!scroll || scroll.isDestroyed) return;
    setMoreBelow(scroll.scrollTop + scroll.viewport.height < scroll.scrollHeight);
  }
  const selected = createMemo(() => flat()[store.selected]);
  const detailView = () => {
    const detail = selected()?.detail;
    return typeof detail === "function" ? detail : undefined;
  };
  const detailText = () => {
    const detail = selected()?.detail;
    return typeof detail === "string" ? detail : undefined;
  };
  createEffect(on(() => props.options, () => {
    if (props.search) return;
    if (!props.preserveSelection && ((props.focusTarget ?? props.current) === undefined || props.focusCurrent === false)) {
      const count = flat().length;
      if (count === 0) return;
      const next = reconcileSelection(store.selected, count);
      if (next !== store.selected) setStore("selected", next);
      return;
    }
    if (resetSelection && store.filter.length > 0) {
      const option = flat()[0];
      if (!option) return;
      setStore("selected", 0);
      selection = option;
      return;
    }
    if (!selection) {
      if (props.focusCurrent !== false && (props.focusTarget ?? props.current) !== undefined) {
        const index = flat().findIndex(option => isDeepEqual(option.value, props.focusTarget ?? props.current));
        if (index >= 0) {
          setStore("selected", index);
          selection = flat()[index];
          return;
        }
      }
      const option = selected();
      if (!option) return;
      selection = option;
      return;
    }
    const previous = selection;
    const index = flat().findIndex(option => isDeepEqual(option.value, previous.value));
    if (index >= 0) {
      const option = flat()[index];
      const moved = index !== store.selected || option.category !== previous.category;
      setStore("selected", index);
      selection = option;
      if (!moved) return;
      if (!props.preserveSelection && ((props.focusTarget ?? props.current) === undefined || props.focusCurrent === false || store.filter.length > 0)) return;
      scrollAfterLayout(false, option.value);
      return;
    }
    const next = reconcileSelection(store.selected, flat().length);
    if (flat().length === 0) return;
    setStore("selected", next);
    selection = flat()[next];
  }));
  createEffect(on([flat, () => store.filter, () => props.focusCurrent === false ? undefined : props.focusTarget ?? props.current], ([options, query, current], previous) => {
    if (!props.search) return;
    const queryChanged = previous !== undefined && query !== previous[1];
    const currentChanged = current !== undefined && (previous === undefined || !isDeepEqual(current, previous[2]));
    selection = intent();
    const intended = selection;
    const index = intended ? options.findIndex(option => isDeepEqual(option.value, intended.value)) : -1;
    const next = index >= 0 ? index : reconcileSelection(store.selected, options.length);
    const option = options[next];
    if (!option) return;
    setStore("selected", next);
    selection = option;
    scrollAfterLayout(queryChanged || currentChanged, option.value);
    function intent() {
      if (queryChanged && query) return options[0];
      if ((queryChanged || currentChanged) && current !== undefined) return {
        value: current
      };
      if (queryChanged) return options[reconcileSelection(store.selected, options.length)];
      return selection;
    }
  }));
  onCleanup(() => {
    if (!pendingScroll) return;
    renderer.off(CliRenderEvents.FRAME, pendingScroll);
    pendingScroll = undefined;
  });
  createEffect(on([() => store.filter, () => props.focusTarget ?? props.current], ([filter, current]) => {
    if (props.search) return;
    if (filter.length > 0) resetSelection = true;
    if (filter.length > 0) {
      const option = flat()[0];
      if (!option) return;
      moveTo(0, true, false);
      scrollAfterLayout(true, option.value);
      return;
    }
    if (current === undefined || props.focusCurrent === false) return;
    const currentIndex = flat().findIndex(opt => isDeepEqual(opt.value, current));
    if (currentIndex < 0) return;
    moveTo(currentIndex, true);
    scrollAfterLayout(true, current);
  }));
  function move(direction) {
    if (props.locked) return;
    if (flat().length === 0) return;
    moveTo(moveSelection(store.selected, {
      count: flat().length,
      delta: direction,
      policy: "wrap"
    }), true);
  }
  function moveSection(direction) {
    if (props.locked) return;
    const sections = grouped().filter(([_, options]) => options.length > 0);
    if (sections.length === 0) return;
    const current = sections.findIndex(([category]) => category === selected()?.category);
    const section = sections[(current + direction + sections.length) % sections.length];
    moveTo(flat().indexOf(section[1][0]), true);
  }
  function moveTo(next, center = false, preserve = true) {
    setStore("selected", next);
    const option = selected();
    if (option) {
      selection = option;
      resetSelection = !preserve;
    }
    if (option) props.onMove?.(option);
    scrollToSelection(center);
  }
  function scrollToSelection(center) {
    if (!scroll) return;
    let remaining = store.selected;
    let index = 0;
    // Locate the row by position because a unique renderable ID cannot currently be ensured.
    for (const [category, options] of grouped()) {
      if (category) index++;
      if (remaining < options.length) {
        index += remaining;
        break;
      }
      index += options.length;
      remaining -= options.length;
    }
    const target = scroll.getChildren()[index];
    if (!target) return;
    const y = target.y - scroll.y;
    if (center) {
      const centerOffset = Math.floor(scroll.height / 2);
      scroll.scrollBy(y - centerOffset);
    } else {
      if (y >= scroll.height) {
        scroll.scrollBy(y - scroll.height + 1);
      }
      if (y < 0) {
        scroll.scrollBy(y);
        if (isDeepEqual(flat()[0].value, selected()?.value)) {
          scroll.scrollTo(0);
        }
      }
    }
  }
  function submit() {
    if (props.locked) return;
    const option = selected();
    if (!option) return;
    option.onSelect?.(dialog);
    props.onSelect?.(option);
  }
  Keymap.createLayer(() => {
    const visible = shownActions();
    return {
      mode: "modal",
      commands: [{
        id: "dialog.select.prev",
        title: "Previous item",
        group: "Dialog",
        run() {
          move(-1);
        }
      }, {
        id: "dialog.select.next",
        title: "Next item",
        group: "Dialog",
        run() {
          move(1);
        }
      }, {
        id: "dialog.select.page_up",
        title: "Page up",
        group: "Dialog",
        run() {
          move(-10);
        }
      }, {
        id: "dialog.select.page_down",
        title: "Page down",
        group: "Dialog",
        run() {
          move(10);
        }
      }, {
        id: "dialog.select.home",
        title: "First item",
        group: "Dialog",
        run() {
          if (props.locked) return;
          moveTo(0);
        }
      }, {
        id: "dialog.select.end",
        title: "Last item",
        group: "Dialog",
        run() {
          if (props.locked) return;
          moveTo(flat().length - 1);
        }
      }, {
        id: "dialog.select.submit",
        title: "Select item",
        group: "Dialog",
        run: submit
      }, ...visible.map(item => ({
        id: item.command,
        // Resolved without a selection so moving through the list does not rebuild the layer.
        title: typeof item.title === "function" ? item.title(undefined) : item.title,
        group: "Dialog",
        bind: item.bind,
        run: () => trigger(item)
      })), ...(props.bindings ?? []), ...(props.onCancel ? [{
        bind: "escape",
        title: "Back",
        group: "Dialog",
        run: () => {
          if (renderer.getSelection()) {
            renderer.clearSelection();
            return;
          }
          props.onCancel?.();
        }
      }] : []), ...(props.sectionNavigation ? [{
        bind: "alt+up",
        title: "Previous section",
        group: "Dialog",
        run: () => moveSection(-1)
      }, {
        bind: "alt+down",
        title: "Next section",
        group: "Dialog",
        run: () => moveSection(1)
      }] : [])]
    };
  });
  let scroll;
  const ref = {
    get filter() {
      return store.filter;
    },
    get filtered() {
      return filtered();
    },
    get selected() {
      return selected();
    },
    setFilter(value) {
      if (input) {
        input.value = value;
        return;
      }
      if (value === store.filter) return;
      batch(() => {
        setStore("filter", value);
        props.onFilter?.(value);
      });
    },
    moveTo(value) {
      const index = flat().findIndex(option => isDeepEqual(option.value, value));
      if (index >= 0) moveTo(index, true);
    }
  };
  onMount(() => props.ref?.(ref));
  const footerActions = createMemo(() => visibleActions().map(item => {
    if (!isActionItem(item)) return {
      side: item.side,
      group: item.group ?? "secondary",
      action: {
        title: item.title,
        key: item.label
      }
    };
    return {
      side: item.side,
      group: item.group ?? (item.selection === "none" ? "secondary" : "primary"),
      action: {
        title: actionTitle(item),
        key: item.label,
        disabled: isActionDisabled(item),
        onTrigger: () => trigger(item)
      }
    };
  }));
  const footerGroup = match => footerActions().filter(match).map(item => item.action);
  function trigger(item) {
    if (props.locked || !item || isActionDisabled(item)) return;
    if (item.selection === "none") {
      item.onTrigger();
      return;
    }
    const option = selected();
    if (!option) return;
    item.onTrigger(option);
  }
  function actionTitle(item) {
    return typeof item.title === "function" ? item.title(selected()) : item.title;
  }
  function isActionItem(item) {
    return "onTrigger" in item;
  }
  function isActionDisabled(item) {
    const option = selected();
    if (item.selection !== "none" && !option) return true;
    return typeof item.disabled === "function" ? item.disabled(option) : item.disabled;
  }
  const searchInTitle = () => newDesigns() && props.searchInTitle === true && props.renderFilter !== false;
  const searchCursorColor = () => newDesigns() ? theme.text.base : theme.text.formfield.focused;
  const searchInput = () => (() => {
    var _el$ = _$createElement("input");
    _$use(r => {
      input = r;
      input.traits = {
        status: "FILTER"
      };
      setTimeout(() => {
        if (!input) return;
        if (r.isDestroyed) return;
        r.focus();
      }, 1);
    }, _el$);
    _$setProp(_el$, "flexGrow", 1);
    _$setProp(_el$, "onInput", e => {
      if (props.locked) return;
      batch(() => {
        setStore("filter", e);
        props.onFilter?.(e);
      });
    });
    _$effect(_p$ => {
      var _v$ = theme.background.formfield.focused,
        _v$2 = searchCursorColor(),
        _v$3 = cursorStyle(),
        _v$4 = newDesigns() ? theme.text.formfield.base : theme.text.formfield.focused,
        _v$5 = (searchInTitle() ? props.titlePlaceholder : undefined) ?? props.placeholder ?? "Search",
        _v$6 = theme.text.muted;
      _v$ !== _p$.e && (_p$.e = _$setProp(_el$, "focusedBackgroundColor", _v$, _p$.e));
      _v$2 !== _p$.t && (_p$.t = _$setProp(_el$, "cursorColor", _v$2, _p$.t));
      _v$3 !== _p$.a && (_p$.a = _$setProp(_el$, "cursorStyle", _v$3, _p$.a));
      _v$4 !== _p$.o && (_p$.o = _$setProp(_el$, "focusedTextColor", _v$4, _p$.o));
      _v$5 !== _p$.i && (_p$.i = _$setProp(_el$, "placeholder", _v$5, _p$.i));
      _v$6 !== _p$.n && (_p$.n = _$setProp(_el$, "placeholderColor", _v$6, _p$.n));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined,
      n: undefined
    });
    return _el$;
  })();
  return _$createComponent(DialogLayout, {
    get footerGap() {
      return props.footerGap;
    },
    get header() {
      return (// Rows reserve a gutter, so the header and footer line up with the list's inset rather than the layout's.
        (() => {
          var _el$7 = _$createElement("box");
          _$setProp(_el$7, "paddingLeft", DIALOG_LIST_INSET - DIALOG_INSET);
          _$setProp(_el$7, "paddingRight", DIALOG_LIST_INSET - DIALOG_INSET);
          _$insert(_el$7, _$createComponent(Show, {
            get when() {
              return searchInTitle();
            },
            get fallback() {
              return [_$createComponent(DialogHeader, {
                get title() {
                  return props.title;
                },
                get titleView() {
                  return props.titleView;
                },
                get description() {
                  return props.description;
                },
                get onClose() {
                  return props.onCancel;
                }
              }), _$createComponent(Show, {
                get when() {
                  return props.renderFilter !== false;
                },
                get children() {
                  var _el$8 = _$createElement("box");
                  _$setProp(_el$8, "paddingTop", 1);
                  _$insert(_el$8, searchInput);
                  return _el$8;
                }
              })];
            },
            get children() {
              return _$createComponent(DialogHeader, {
                get titleView() {
                  return searchInput();
                },
                gap: 2,
                get onClose() {
                  return props.onCancel;
                }
              });
            }
          }));
          return _el$7;
        })()
      );
    },
    get footer() {
      return {
        inset: DIALOG_LIST_INSET - DIALOG_INSET,
        actions: {
          secondary: footerGroup(item => item.group === "secondary"),
          primary: footerGroup(item => item.group === "primary")
        },
        get children() {
          return props.footer;
        }
      };
    },
    get legacyFooter() {
      return _$createComponent(Show, {
        get when() {
          return props.footer || visibleActions().length;
        },
        get fallback() {
          return (() => {
            var _el$9 = _$createElement("box");
            _$setProp(_el$9, "flexShrink", 0);
            return _el$9;
          })();
        },
        get children() {
          return _$createComponent(DialogFooter, {
            inset: DIALOG_LIST_INSET - DIALOG_INSET,
            get actions() {
              return {
                secondary: footerGroup(item => item.side !== "right"),
                primary: footerGroup(item => item.side === "right")
              };
            },
            get children() {
              return props.footer;
            }
          });
        }
      });
    },
    get children() {
      return _$createComponent(DialogBleed, {
        get children() {
          return _$createComponent(Show, {
            get when() {
              return grouped().length > 0;
            },
            get fallback() {
              return _$createComponent(Show, {
                get when() {
                  return _$memo(() => props.renderFilter !== false)() && store.filter.length > 0;
                },
                get fallback() {
                  return props.emptyView ?? (() => {
                    var _el$0 = _$createElement("box"),
                      _el$1 = _$createElement("text");
                    _$insertNode(_el$0, _el$1);
                    _$setProp(_el$0, "paddingLeft", DIALOG_LIST_INSET);
                    _$setProp(_el$0, "paddingRight", DIALOG_LIST_INSET);
                    _$insertNode(_el$1, _$createTextNode(`No items available`));
                    _$effect(_$p => _$setProp(_el$1, "fg", theme.text.muted, _$p));
                    return _el$0;
                  })();
                },
                get children() {
                  return props.noMatchView ?? (() => {
                    var _el$11 = _$createElement("box"),
                      _el$12 = _$createElement("text");
                    _$insertNode(_el$11, _el$12);
                    _$setProp(_el$11, "paddingLeft", DIALOG_LIST_INSET);
                    _$setProp(_el$11, "paddingRight", DIALOG_LIST_INSET);
                    _$insertNode(_el$12, _$createTextNode(`No results found`));
                    _$effect(_$p => _$setProp(_el$12, "fg", theme.text.muted, _$p));
                    return _el$11;
                  })();
                }
              });
            },
            get children() {
              return [(() => {
                var _el$2 = _$createElement("scrollbox");
                _$use(r => {
                  scroll = r;
                  r.verticalScrollBar.on("change", updateMoreBelow);
                  r.content.on("resize", updateMoreBelow);
                  r.viewport.on("resize", updateMoreBelow);
                }, _el$2);
                _$setProp(_el$2, "scrollbarOptions", {
                  visible: false
                });
                _$insert(_el$2, _$createComponent(For, {
                  get each() {
                    return grouped();
                  },
                  children: ([category, options], index) => [_$createComponent(Show, {
                    when: category,
                    get children() {
                      return _$createComponent(DialogSelectCategory, {
                        title: category,
                        get first() {
                          return index() === 0;
                        }
                      });
                    }
                  }), _$createComponent(For, {
                    each: options,
                    children: option => {
                      const active = createMemo(() => !props.locked && isDeepEqual(option.value, selected()?.value));
                      const current = createMemo(() => isDeepEqual(option.value, props.current));
                      return (() => {
                        var _el$14 = _$createElement("box");
                        _$setProp(_el$14, "flexDirection", "column");
                        _$setProp(_el$14, "position", "relative");
                        _$setProp(_el$14, "onMouseMove", () => {
                          if (props.locked) return;
                          const index = flat().findIndex(x => isDeepEqual(x.value, option.value));
                          if (index === -1 || index === store.selected) return;
                          moveTo(index);
                        });
                        _$setProp(_el$14, "onMouseUp", () => {
                          if (props.locked) return;
                          option.onSelect?.(dialog);
                          props.onSelect?.(option);
                        });
                        _$setProp(_el$14, "onMouseDown", () => {
                          if (props.locked) return;
                          const index = flat().findIndex(x => isDeepEqual(x.value, option.value));
                          if (index === -1) return;
                          moveTo(index);
                        });
                        _$insert(_el$14, _$createComponent(DialogSelectRow, {
                          get title() {
                            return option.title;
                          },
                          get titleView() {
                            return option.titleView;
                          },
                          get footer() {
                            return _$memo(() => !!flatten())() ? option.searchFooter ?? option.category ?? option.footer : option.footer;
                          },
                          get footerColor() {
                            return option.footerColor;
                          },
                          get footerOverhang() {
                            return option.footerOverhang;
                          },
                          get titleWidth() {
                            return option.titleWidth;
                          },
                          get truncateTitle() {
                            return option.truncateTitle;
                          },
                          get description() {
                            return _$memo(() => option.description !== category)() ? option.description : undefined;
                          },
                          get active() {
                            return active();
                          },
                          get current() {
                            return current();
                          },
                          get activeBackground() {
                            return option.bg;
                          },
                          get activeColor() {
                            return option.fg;
                          },
                          get gutter() {
                            return option.gutter;
                          },
                          get margin() {
                            return option.margin;
                          }
                        }), null);
                        _$insert(_el$14, _$createComponent(DialogSelectDetails, {
                          get details() {
                            return option.details;
                          },
                          get width() {
                            return detailsWidth();
                          }
                        }), null);
                        return _el$14;
                      })();
                    }
                  })]
                }));
                _$effect(_p$ => {
                  var _v$7 = newDesigns() ? 0 : 1,
                    _v$8 = newDesigns() ? 0 : 1,
                    _v$9 = scrollAcceleration(),
                    _v$0 = height();
                  _v$7 !== _p$.e && (_p$.e = _$setProp(_el$2, "paddingLeft", _v$7, _p$.e));
                  _v$8 !== _p$.t && (_p$.t = _$setProp(_el$2, "paddingRight", _v$8, _p$.t));
                  _v$9 !== _p$.a && (_p$.a = _$setProp(_el$2, "scrollAcceleration", _v$9, _p$.a));
                  _v$0 !== _p$.o && (_p$.o = _$setProp(_el$2, "maxHeight", _v$0, _p$.o));
                  return _p$;
                }, {
                  e: undefined,
                  t: undefined,
                  a: undefined,
                  o: undefined
                });
                return _el$2;
              })(), _$createComponent(Show, {
                get when() {
                  return ellipsis();
                },
                get children() {
                  var _el$3 = _$createElement("box"),
                    _el$4 = _$createElement("text");
                  _$insertNode(_el$3, _el$4);
                  _$setProp(_el$3, "paddingLeft", DIALOG_LIST_INSET);
                  _$setProp(_el$3, "flexShrink", 0);
                  _$insertNode(_el$4, _$createTextNode(`…`));
                  _$effect(_$p => _$setProp(_el$4, "fg", theme.text.muted, _$p));
                  return _el$3;
                }
              }), _$createComponent(Show, {
                get when() {
                  return _$memo(() => !!newDesigns())() && flat().some(option => option.detail !== undefined);
                },
                get children() {
                  var _el$6 = _$createElement("box");
                  _$setProp(_el$6, "paddingTop", 1);
                  _$setProp(_el$6, "paddingLeft", DIALOG_LIST_INSET);
                  _$setProp(_el$6, "paddingRight", DIALOG_LIST_INSET);
                  _$setProp(_el$6, "flexShrink", 0);
                  _$insert(_el$6, _$createComponent(Show, {
                    get when() {
                      return detailView();
                    },
                    keyed: true,
                    get fallback() {
                      return (() => {
                        var _el$15 = _$createElement("text");
                        _$setProp(_el$15, "wrapMode", "word");
                        _$insert(_el$15, () => detailText() || " ");
                        _$effect(_$p => _$setProp(_el$15, "fg", theme.surface("dialog.footer").text.muted, _$p));
                        return _el$15;
                      })();
                    },
                    children: render => render()
                  }));
                  return _el$6;
                }
              })];
            }
          });
        }
      });
    }
  });
}

/**
 * Trailing value of a row that can be changed, under the "new-designs" experiment. The selected row shows how:
 * `‹ dark ›` cycles with ←/→, `opencode ↵` opens a picker. Other rows pad the value to the same width so it does
 * not shift as the selection moves. Pass it with `footerOverhang: 2` so the value itself ends where plain footers do.
 */
export function DialogSelectChoice(props) {
  const theme = useTheme().surface("dialog");
  const text = () => {
    if (!props.active) return `  ${props.value}  `;
    return props.open ? `  ${props.value} ↵` : `‹ ${props.value} ›`;
  };
  return (() => {
    var _el$16 = _$createElement("span");
    _$insert(_el$16, text);
    _$effect(_$p => _$setProp(_el$16, "style", {
      fg: props.active ? theme.text.action.primary.focused : theme.text.muted
    }, _$p));
    return _el$16;
  })();
}
function DialogSelectCategory(props) {
  const theme = useTheme().surface("dialog");
  const newDesigns = useNewDesigns();
  return (() => {
    var _el$17 = _$createElement("box"),
      _el$18 = _$createElement("text");
    _$insertNode(_el$17, _el$18);
    _$insert(_el$18, () => props.title);
    _$effect(_p$ => {
      var _v$1 = props.first ? 0 : 1,
        _v$10 = DIALOG_LIST_INSET - (newDesigns() ? 0 : 1),
        _v$11 = newDesigns() ? theme.text.muted : theme.hue.accent[200],
        _v$12 = TextAttributes.BOLD;
      _v$1 !== _p$.e && (_p$.e = _$setProp(_el$17, "paddingTop", _v$1, _p$.e));
      _v$10 !== _p$.t && (_p$.t = _$setProp(_el$17, "paddingLeft", _v$10, _p$.t));
      _v$11 !== _p$.a && (_p$.a = _$setProp(_el$18, "fg", _v$11, _p$.a));
      _v$12 !== _p$.o && (_p$.o = _$setProp(_el$18, "attributes", _v$12, _p$.o));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined
    });
    return _el$17;
  })();
}
function DialogSelectRow(props) {
  const theme = useTheme().surface("dialog");
  const newDesigns = useNewDesigns();
  const text = createMemo(() => {
    if (props.active) return props.activeColor ?? theme.text.action.primary.focused;
    if (props.current && !newDesigns()) return theme.text.formfield.selected;
    return theme.text.base;
  });
  // Secondary text (description and footer).
  const secondary = () => {
    if (!newDesigns()) return props.active ? text() : theme.text.muted;
    return props.active ? theme.text.action.secondary.focused : theme.text.muted;
  };
  const row = () => // A marker or gutter takes its cell plus the row gap out of the left padding,
  // so titles line up with unmarked rows: scroll pad (1) + marker (1) + gap (1).
  (() => {
    var _el$19 = _$createElement("box"),
      _el$23 = _$createElement("text");
    _$insertNode(_el$19, _el$23);
    _$setProp(_el$19, "flexDirection", "row");
    _$setProp(_el$19, "gap", 1);
    _$insert(_el$19, _$createComponent(Show, {
      get when() {
        return _$memo(() => !!!props.current)() && props.margin;
      },
      get children() {
        var _el$20 = _$createElement("box");
        _$setProp(_el$20, "position", "absolute");
        _$setProp(_el$20, "left", DIALOG_LIST_INSET - 3);
        _$setProp(_el$20, "flexShrink", 0);
        _$insert(_el$20, () => props.margin);
        return _el$20;
      }
    }), _el$23);
    _$insert(_el$19, _$createComponent(Show, {
      get when() {
        return _$memo(() => !!props.current)() && !props.gutter;
      },
      get children() {
        var _el$21 = _$createElement("text");
        _$setProp(_el$21, "flexShrink", 0);
        _$insert(_el$21, () => newDesigns() ? "▪" : "●");
        _$effect(_$p => _$setProp(_el$21, "fg", newDesigns() ? theme.text.formfield.selected : text(), _$p));
        return _el$21;
      }
    }), _el$23);
    _$insert(_el$19, _$createComponent(Show, {
      get when() {
        return props.gutter;
      },
      get children() {
        var _el$22 = _$createElement("box");
        _$setProp(_el$22, "flexShrink", 0);
        _$insert(_el$22, () => props.gutter?.(text()));
        return _el$22;
      }
    }), _el$23);
    _$setProp(_el$23, "flexGrow", 1);
    _$setProp(_el$23, "overflow", "hidden");
    _$setProp(_el$23, "wrapMode", "none");
    _$setProp(_el$23, "paddingLeft", 3);
    _$insert(_el$23, () => props.titleView ?? (props.truncateTitle === false ? props.title : props.truncateTitle === "left" ? Locale.truncateLeft(props.title, props.titleWidth ?? 61) : Locale.truncate(props.title, props.titleWidth ?? 61)), null);
    _$insert(_el$23, _$createComponent(Show, {
      get when() {
        return props.description;
      },
      get children() {
        var _el$24 = _$createElement("span");
        _$insert(_el$24, () => " " + props.description);
        _$effect(_$p => _$setProp(_el$24, "style", {
          fg: secondary()
        }, _$p));
        return _el$24;
      }
    }), null);
    _$insert(_el$19, _$createComponent(Show, {
      get when() {
        return props.footer;
      },
      get children() {
        var _el$25 = _$createElement("box"),
          _el$26 = _$createElement("text");
        _$insertNode(_el$25, _el$26);
        _$setProp(_el$25, "flexShrink", 0);
        _$insert(_el$26, () => props.footer);
        _$effect(_p$ => {
          var _v$13 = props.footerOverhang ? -props.footerOverhang : undefined,
            _v$14 = props.active || !props.footerColor ? secondary() : props.footerColor;
          _v$13 !== _p$.e && (_p$.e = _$setProp(_el$25, "marginRight", _v$13, _p$.e));
          _v$14 !== _p$.t && (_p$.t = _$setProp(_el$26, "fg", _v$14, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$25;
      }
    }), null);
    _$effect(_p$ => {
      var _v$15 = newDesigns() ? 1 : undefined,
        _v$16 = props.current || props.gutter ? DIALOG_LIST_INSET - 3 : DIALOG_LIST_INSET - 1,
        _v$17 = DIALOG_LIST_INSET - (newDesigns() ? 0 : 1),
        _v$18 = props.active ? props.activeBackground ?? theme.background.action.primary.focused : RGBA.fromInts(0, 0, 0, 0),
        _v$19 = text(),
        _v$20 = props.active && !newDesigns() ? TextAttributes.BOLD : undefined;
      _v$15 !== _p$.e && (_p$.e = _$setProp(_el$19, "flexGrow", _v$15, _p$.e));
      _v$16 !== _p$.t && (_p$.t = _$setProp(_el$19, "paddingLeft", _v$16, _p$.t));
      _v$17 !== _p$.a && (_p$.a = _$setProp(_el$19, "paddingRight", _v$17, _p$.a));
      _v$18 !== _p$.o && (_p$.o = _$setProp(_el$19, "backgroundColor", _v$18, _p$.o));
      _v$19 !== _p$.i && (_p$.i = _$setProp(_el$23, "fg", _v$19, _p$.i));
      _v$20 !== _p$.n && (_p$.n = _$setProp(_el$23, "attributes", _v$20, _p$.n));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined,
      n: undefined
    });
    return _el$19;
  })();
  return _$createComponent(Show, {
    get when() {
      return newDesigns();
    },
    get fallback() {
      return row();
    },
    get children() {
      var _el$27 = _$createElement("box"),
        _el$28 = _$createElement("text");
      _$insertNode(_el$27, _el$28);
      _$setProp(_el$27, "flexDirection", "row");
      _$setProp(_el$28, "width", 1);
      _$setProp(_el$28, "flexShrink", 0);
      _$insert(_el$28, () => props.active ? "┃" : " ");
      _$insert(_el$27, row, null);
      _$effect(_$p => _$setProp(_el$28, "fg", theme.text.formfield.focused, _$p));
      return _el$27;
    }
  });
}
function DialogSelectDetails(props) {
  const theme = useTheme().surface("dialog");
  const newDesigns = useNewDesigns();
  return _$createComponent(For, {
    get each() {
      return props.details;
    },
    children: detail => (() => {
      var _el$29 = _$createElement("box"),
        _el$30 = _$createElement("text");
      _$insertNode(_el$29, _el$30);
      _$setProp(_el$30, "wrapMode", "none");
      _$insert(_el$30, () => Locale.truncateMiddle(detail, Math.max(1, props.width)));
      _$effect(_p$ => {
        var _v$21 = DIALOG_LIST_INSET - (newDesigns() ? 0 : 1),
          _v$22 = DIALOG_LIST_INSET - (newDesigns() ? 0 : 1),
          _v$23 = theme.text.muted;
        _v$21 !== _p$.e && (_p$.e = _$setProp(_el$29, "paddingLeft", _v$21, _p$.e));
        _v$22 !== _p$.t && (_p$.t = _$setProp(_el$29, "paddingRight", _v$22, _p$.t));
        _v$23 !== _p$.a && (_p$.a = _$setProp(_el$30, "fg", _v$23, _p$.a));
        return _p$;
      }, {
        e: undefined,
        t: undefined,
        a: undefined
      });
      return _el$29;
    })()
  });
}