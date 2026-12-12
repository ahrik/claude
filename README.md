# Claude Code mods

## cost-stats

A side pane for Claude Code that keeps the session's spend and statistics in view (labels are in Russian).

- **Расходы** — estimated cost of the session, the last request, the average per turn, today and all time (estimate from list prices, not a bill).
- **Контекст** — how full the context window is, and whether the prompt cache is warm.
- **Токены** — input, output, cache reads and writes.
- **Активность** — session length, time Claude spent working, messages, turns and the most used tools.
- **Скиллы** — skills used this session and in all sessions.
- **Лимиты** — the 5-hour and 7-day rate-limit windows, on a subscription.
- **Гильдия** — Claude and every subagent or teammate as a fantasy guild: who is on a quest and what each one is doing. Claude addresses you by a title that rises with the session's spend (сударь → барон → граф → герцог → ваше величество, announced once), each hero earns a rank by its actions (новобранец → … → легенда) and its pixel sprite grows with it (a belt, pauldrons, a cape, an aura, then a legend's golden glow; in the terminal ✦ and 👑 mark a master and a legend), and the status lines speak in each hero's own manner, of mana when the context runs low. A session started from this one in the desktop app (its own session, not a subagent) joins as an envoy (гонец): on its quest while it works, back with news once it ends a turn, out again when sent a message; its own actions and context stay in its session.

A row above the prompt shows the cost and a button that shows or hides the pane; `/spend` does the same.

### Install

At the prompt of a Claude Code terminal session:

```
/plugin install cost-stats --marketplace ahrik/claude
```

Answer `y` to add the marketplace, then pick a scope (user is first). From Claude Code 2.1.339 on, the marketplace is added without asking.

From a shell:

```bash
claude plugin install cost-stats --marketplace ahrik/claude
```

The `--marketplace` option needs Claude Code 2.1.275 or later for `/plugin install` and 2.1.292 or later for `claude plugin install`. On an older version, add the marketplace first, then install the plugin by its marketplace name, `my-claude-mods`:

```
/plugin marketplace add ahrik/claude
/plugin install cost-stats@my-claude-mods
```

or from a shell:

```bash
claude plugin marketplace add ahrik/claude
claude plugin install cost-stats@my-claude-mods
```

In the Claude desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `ahrik/claude`, then **Add plugin**.

Needs a recent Claude Code: the mod is a hooks module, which older versions do not load.
