import { effect as _$effect } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { mergeProps as _$mergeProps } from "@opentui/solid";
import { memo as _$memo } from "@opentui/solid";
import { createMemo, createSignal, For, Match, Show, Switch } from "solid-js";
import { RGBA } from "@opentui/core";
import { useRenderer } from "@opentui/solid";
import { createSyntaxStyleMemo, useTheme, useThemes } from "../../context/theme";
import { reasoningSummary } from "../../context/thinking";
import { SplitBorder } from "../../ui/border";
import { Locale } from "../../util/locale";
import { EntryAnchor, GroupAnchor, visitEntries } from "./anchor-view";
import { groupID } from "./anchors";
import { instructionPaths } from "./grouping/session";
import { summarizeActivity } from "./activity-summary";
import { InlineToolRow, reasoningContent, toolDisplay } from "./message-parts";
import { use } from "./render-context";
import { resolvePart } from "./rows";
import { generateThinkingSyntax } from "./thinking-syntax";
export function SessionGroupView(props) {
  return _$createComponent(Group, _$mergeProps(props, {
    get node() {
      return props.row;
    },
    level: 0,
    get completed() {
      return props.row.completed;
    },
    get pending() {
      return _$memo(() => !!(props.row.kind === "exploration" || props.row.kind === "activity"))() ? props.row.pending : [];
    }
  }));
}
function Group(props) {
  // Keep kind-specific hover/title state isolated during reconciliation.
  return _$createComponent(Show, {
    get when() {
      return props.node.kind;
    },
    keyed: true,
    children: kind => _$createComponent(Switch, {
      get fallback() {
        return _$createComponent(GroupContent, props);
      },
      get children() {
        return [_$createComponent(Match, {
          when: kind === "activity",
          get children() {
            return _$createComponent(ActivityGroup, props);
          }
        }), _$createComponent(Match, {
          when: kind === "instructions",
          get children() {
            return _$createComponent(InstructionsGroup, props);
          }
        })];
      }
    })
  });
}
function GroupContent(props) {
  const ctx = use();
  const theme = useTheme();
  const disclosure = useDisclosure(props);
  const id = disclosure.id;
  const expanded = disclosure.expanded;
  const [hover, setHover] = createSignal(false);
  const entries = createMemo(() => descendants(props.node));
  const refs = createMemo(() => entries().flatMap(entry => entry.type === "part" && !isPending(entry, props.pending) ? [entry.ref] : []));
  const thoughts = createMemo(() => props.node.kind !== "reasoning" ? [] : refs().flatMap(ref => {
    const message = props.message(ref.messageID);
    if (message?.type !== "assistant") return [];
    const part = resolvePart(message, ref.partID);
    if (part?.type !== "reasoning" || !reasoningContent(part)) return [];
    return [{
      message,
      part
    }];
  }));
  const tools = createMemo(() => props.node.kind !== "exploration" ? [] : refs().flatMap(ref => {
    const message = props.message(ref.messageID);
    if (message?.type !== "assistant") return [];
    const part = resolvePart(message, ref.partID);
    return part?.type === "tool" ? [part] : [];
  }));
  const latest = createMemo(previous => {
    const item = thoughts().at(-1);
    if (!item) return previous;
    const title = reasoningSummary(reasoningContent(item.part)).title;
    if (title) return title;
    if (item.part.time?.completed !== undefined || item.message.time.completed !== undefined) return null;
    return previous;
  }, null);
  const duration = createMemo(() => thoughts().reduce((total, item) => {
    const start = item.part.time?.created;
    const end = item.part.time?.completed;
    return total + (start === undefined || end === undefined ? 0 : Math.max(0, end - start));
  }, 0));
  const grouped = () => props.node.kind === "reasoning" ? ctx.thinkingMode() === "hide" : ctx.groupExploration();
  const completed = () => props.node.kind === "reasoning" ? props.completed : props.completed || tools().length > 0 && tools().every(part => part.time.completed !== undefined);
  const label = createMemo(() => {
    const counts = tools().reduce((result, part) => {
      const tool = toolDisplay(part.name);
      const name = tool === "grep" || tool === "glob" || tool === "websearch" ? "search" : tool === "webfetch" ? "fetch" : tool;
      result[name] = (result[name] ?? 0) + 1;
      return result;
    }, {});
    const names = Object.entries(counts).map(([name, count]) => `${count} ${count === 1 ? name : name === "search" || name === "fetch" ? `${name}es` : `${name}s`}`);
    return `${completed() ? "Explored" : "Exploring"}: ${names.join(", ")}`;
  });
  const toggle = () => disclosure.toggle();
  const children = mode => _$createComponent(Children, _$mergeProps(props, {
    get nodes() {
      return props.node.children;
    },
    mode: mode
  }));
  return _$createComponent(GroupAnchor, {
    get groupID() {
      return id();
    },
    get active() {
      return _$memo(() => !!grouped())() && (props.node.kind === "reasoning" ? thoughts().length > 0 : tools().length > 0);
    },
    get children() {
      return [_$createComponent(Show, {
        get when() {
          return props.node.kind === "reasoning";
        },
        get fallback() {
          return _$createComponent(Show, {
            get when() {
              return grouped();
            },
            get fallback() {
              return children("normal");
            },
            get children() {
              return [_$createComponent(Show, {
                get when() {
                  return tools().length > 0;
                },
                get children() {
                  return _$createComponent(InlineToolRow, {
                    get icon() {
                      return completed() ? "→" : "✱";
                    },
                    get color() {
                      return _$memo(() => !!hover())() ? theme.text.base : theme.text.muted;
                    },
                    get complete() {
                      return completed();
                    },
                    get pending() {
                      return label();
                    },
                    get spinner() {
                      return !completed();
                    },
                    onMouseOver: () => setHover(true),
                    onMouseOut: () => setHover(false),
                    onMouseUp: toggle,
                    get children() {
                      return label();
                    }
                  });
                }
              }), _$createComponent(Show, {
                get when() {
                  return _$memo(() => !!expanded())() && tools().length > 0;
                },
                get children() {
                  return children("tool");
                }
              }), _$createComponent(Show, {
                get when() {
                  return !props.imagesOutside;
                },
                get children() {
                  return props.images(tools());
                }
              })];
            }
          });
        },
        get children() {
          return _$createComponent(Show, {
            get when() {
              return thoughts().length > 0;
            },
            get children() {
              return _$createComponent(Show, {
                get when() {
                  return grouped();
                },
                get fallback() {
                  return children("normal");
                },
                get children() {
                  return [_$createComponent(InlineToolRow, {
                    get icon() {
                      return expanded() ? "-" : "+";
                    },
                    get color() {
                      return _$memo(() => !!!props.completed)() ? theme.text.base : _$memo(() => !!(hover() || expanded()))() ? theme.text.feedback.warning.base : RGBA.fromValues(theme.text.feedback.warning.base.r, theme.text.feedback.warning.base.g, theme.text.feedback.warning.base.b, 0.6);
                    },
                    get complete() {
                      return props.completed;
                    },
                    get pending() {
                      return _$memo(() => !!latest())() ? `Thinking: ${latest()}` : "Thinking";
                    },
                    get spinner() {
                      return !props.completed;
                    },
                    onMouseOver: () => setHover(true),
                    onMouseOut: () => setHover(false),
                    onMouseUp: toggle,
                    get children() {
                      return [_$memo(() => _$memo(() => !!props.completed)() ? "Thought" : _$memo(() => !!latest())() ? `Thinking: ${latest()}` : "Thinking"), _$createComponent(Show, {
                        get when() {
                          return _$memo(() => !!(props.completed && !expanded()))() && latest();
                        },
                        get children() {
                          return [": ", _$memo(() => latest())];
                        }
                      }), _$createComponent(Show, {
                        get when() {
                          return _$memo(() => !!props.completed)() && thoughts().length > 1;
                        },
                        get children() {
                          return [" \xB7 ", _$memo(() => thoughts().length), " steps"];
                        }
                      }), _$createComponent(Show, {
                        get when() {
                          return _$memo(() => !!props.completed)() && duration();
                        },
                        get children() {
                          return [" \xB7 ", _$memo(() => Locale.duration(duration()))];
                        }
                      })];
                    }
                  }), _$createComponent(Show, {
                    get when() {
                      return expanded();
                    },
                    get children() {
                      var _el$ = _$createElement("box");
                      _$setProp(_el$, "paddingLeft", 3);
                      _$insert(_el$, () => children("thought"));
                      return _el$;
                    }
                  })];
                }
              });
            }
          });
        }
      }), _$createComponent(PendingEntries, _$mergeProps(props, {
        get entries() {
          return entries();
        }
      }))];
    }
  });
}

/** Low verbosity: one summary for a run of tools, thoughts and instruction loads. */
function ActivityGroup(props) {
  const theme = useTheme();
  const disclosure = useDisclosure(props);
  const [hover, setHover] = createSignal(false);
  const entries = createMemo(() => descendants(props.node));
  const summary = createMemo(() => summarizeActivity(props.node, props.message, props.pending, props.completed));
  return _$createComponent(GroupAnchor, {
    get groupID() {
      return disclosure.id();
    },
    get active() {
      return summary().label !== "";
    },
    get children() {
      return [_$createComponent(Show, {
        get when() {
          return summary().label;
        },
        get children() {
          return [_$createComponent(InlineToolRow, {
            get icon() {
              return disclosure.expanded() ? "−" : "+";
            },
            get color() {
              return _$memo(() => !!hover())() ? theme.text.base : theme.text.muted;
            },
            complete: true,
            get pending() {
              return summary().label;
            },
            get spinner() {
              return _$memo(() => !!!disclosure.expanded())() && summary().active;
            },
            onMouseOver: () => setHover(true),
            onMouseOut: () => setHover(false),
            onMouseUp: event => disclosure.toggle(event.currentTarget),
            get children() {
              return summary().label;
            }
          }), _$createComponent(Show, {
            get when() {
              return disclosure.expanded();
            },
            get children() {
              var _el$2 = _$createElement("box");
              _$setProp(_el$2, "flexDirection", "column");
              _$setProp(_el$2, "gap", 1);
              _$setProp(_el$2, "marginTop", 1);
              _$insert(_el$2, _$createComponent(Children, _$mergeProps(props, {
                get nodes() {
                  return props.node.children;
                },
                mode: "normal"
              })));
              return _el$2;
            }
          })];
        }
      }), _$createComponent(PendingEntries, _$mergeProps(props, {
        get entries() {
          return entries();
        }
      }))];
    }
  });
}

/** Consecutive instruction loads, summarized by the number of distinct files. */
function InstructionsGroup(props) {
  const theme = useTheme();
  const disclosure = useDisclosure(props);
  const [hover, setHover] = createSignal(false);
  const files = createMemo(() => new Set(descendants(props.node).flatMap(entry => entry.type === "message" ? instructionPaths(props.message(entry.messageID)) : [])).size);
  return _$createComponent(GroupAnchor, {
    get groupID() {
      return disclosure.id();
    },
    get active() {
      return files() > 0;
    },
    get children() {
      return [_$createComponent(InlineToolRow, {
        icon: "\u25C8",
        get color() {
          return _$memo(() => !!hover())() ? theme.text.base : theme.text.muted;
        },
        complete: true,
        pending: "",
        onMouseOver: () => setHover(true),
        onMouseOut: () => setHover(false),
        onMouseUp: () => disclosure.toggle(),
        get children() {
          return ["Instructions: ", _$memo(() => files()), " ", _$memo(() => files() === 1 ? "file" : "files")];
        }
      }), _$createComponent(Show, {
        get when() {
          return disclosure.expanded();
        },
        get children() {
          return _$createComponent(Children, _$mergeProps(props, {
            get nodes() {
              return props.node.children;
            },
            mode: "normal"
          }));
        }
      })];
    }
  });
}
function useDisclosure(props) {
  const ctx = use();
  const renderer = useRenderer();
  const id = createMemo(() => groupID(props.node, props.level));
  const expanded = () => {
    const key = id();
    return key ? ctx.groupExpanded(key, props.node.kind) : false;
  };
  return {
    id,
    expanded,
    toggle(anchor) {
      if (renderer.getSelection()?.getSelectedText()) return;
      const key = id();
      if (key) ctx.setGroupExpanded(key, !expanded(), anchor);
    }
  };
}
function descendants(node) {
  const result = [];
  visitEntries(node.children, entry => result.push(entry));
  return result;
}

/** Permission-blocked tools stay visible below the root group, even when collapsed. */
function PendingEntries(props) {
  return _$createComponent(Show, {
    get when() {
      return !props.pendingOutside;
    },
    get children() {
      return _$createComponent(For, {
        get each() {
          return props.pending;
        },
        children: ref => {
          const leaf = createMemo(() => props.entries.find(entry => entry.type === "part" && entry.ref.messageID === ref.messageID && entry.ref.partID === ref.partID));
          return _$createComponent(Show, {
            get when() {
              return leaf();
            },
            children: item => _$createComponent(EntryAnchor, {
              get entry() {
                return item();
              },
              get children() {
                return props.entry(item());
              }
            })
          });
        }
      });
    }
  });
}
function Children(props) {
  return _$createComponent(For, {
    get each() {
      return props.nodes;
    },
    children: (node, index) => {
      return _$createComponent(Switch, {
        get children() {
          return [_$createComponent(Match, {
            get when() {
              return node.type === "group" ? node : undefined;
            },
            children: node => _$createComponent(Group, _$mergeProps(props, {
              get node() {
                return node();
              },
              get level() {
                return props.level + 1;
              },
              pendingOutside: true,
              get imagesOutside() {
                return props.imagesOutside || props.mode === "tool";
              },
              get completed() {
                return props.completed || props.nodes.slice(index() + 1).some(next => next.type === "group" || !isPending(next.entry, props.pending)) || node().kind === "reasoning" && reasoningCompleted(node().children, props.message);
              }
            }))
          }), _$createComponent(Match, {
            get when() {
              return node.type === "entry" ? node : undefined;
            },
            children: node => _$createComponent(Show, {
              get when() {
                return !isPending(node().entry, props.pending);
              },
              get children() {
                return _$createComponent(Show, {
                  get when() {
                    return props.mode === "thought";
                  },
                  get fallback() {
                    return _$createComponent(EntryAnchor, {
                      get entry() {
                        return node().entry;
                      },
                      get children() {
                        return props.entry(node().entry, props.mode === "tool" ? false : undefined);
                      }
                    });
                  },
                  get children() {
                    return _$createComponent(ThoughtEntry, {
                      get entry() {
                        return node().entry;
                      },
                      get message() {
                        return props.message;
                      }
                    });
                  }
                });
              }
            })
          })];
        }
      });
    }
  });
}
function ThoughtEntry(props) {
  const ctx = use();
  const theme = useTheme();
  const {
    currentSyntax: syntax
  } = useThemes();
  const renderer = useRenderer();
  const thinkingSyntax = createSyntaxStyleMemo(() => generateThinkingSyntax(syntax(), theme.text.muted, renderer.nativeScene));
  const message = createMemo(() => {
    if (props.entry.type !== "part") return;
    const item = props.message(props.entry.ref.messageID);
    return item?.type === "assistant" ? item : undefined;
  });
  const part = createMemo(() => {
    const item = message();
    if (!item || props.entry.type !== "part") return;
    const part = resolvePart(item, props.entry.ref.partID);
    return part?.type === "reasoning" ? part : undefined;
  });
  const content = createMemo(() => {
    const item = part();
    return item ? reasoningContent(item) : "";
  });
  return _$createComponent(Show, {
    get when() {
      return content();
    },
    get children() {
      return _$createComponent(EntryAnchor, {
        get entry() {
          return props.entry;
        },
        marginTop: 1,
        get children() {
          var _el$3 = _$createElement("box"),
            _el$4 = _$createElement("code");
          _$insertNode(_el$3, _el$4);
          _$setProp(_el$3, "border", ["left"]);
          _$setProp(_el$3, "paddingLeft", 1);
          _$setProp(_el$4, "filetype", "markdown");
          _$setProp(_el$4, "drawUnstyledText", false);
          _$effect(_p$ => {
            var _v$ = SplitBorder.customBorderChars,
              _v$2 = theme.decrease(theme.background.raised.base),
              _v$3 = part()?.time?.completed === undefined && message()?.time.completed === undefined,
              _v$4 = thinkingSyntax(),
              _v$5 = content(),
              _v$6 = ctx.markdownMode() === "rendered",
              _v$7 = theme.text.muted;
            _v$ !== _p$.e && (_p$.e = _$setProp(_el$3, "customBorderChars", _v$, _p$.e));
            _v$2 !== _p$.t && (_p$.t = _$setProp(_el$3, "borderColor", _v$2, _p$.t));
            _v$3 !== _p$.a && (_p$.a = _$setProp(_el$4, "streaming", _v$3, _p$.a));
            _v$4 !== _p$.o && (_p$.o = _$setProp(_el$4, "syntaxStyle", _v$4, _p$.o));
            _v$5 !== _p$.i && (_p$.i = _$setProp(_el$4, "content", _v$5, _p$.i));
            _v$6 !== _p$.n && (_p$.n = _$setProp(_el$4, "conceal", _v$6, _p$.n));
            _v$7 !== _p$.s && (_p$.s = _$setProp(_el$4, "fg", _v$7, _p$.s));
            return _p$;
          }, {
            e: undefined,
            t: undefined,
            a: undefined,
            o: undefined,
            i: undefined,
            n: undefined,
            s: undefined
          });
          return _el$3;
        }
      });
    }
  });
}
function isPending(entry, pending) {
  return entry.type === "part" && pending.some(ref => ref.messageID === entry.ref.messageID && ref.partID === entry.ref.partID);
}
function reasoningCompleted(nodes, message) {
  return nodes.every(node => {
    if (node.type === "group") return reasoningCompleted(node.children, message);
    if (node.entry.type !== "part") return false;
    const item = message(node.entry.ref.messageID);
    if (item?.type !== "assistant") return false;
    const part = resolvePart(item, node.entry.ref.partID);
    return part?.type === "reasoning" && part.time?.completed !== undefined;
  });
}