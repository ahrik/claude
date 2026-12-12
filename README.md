# Claude Code mods

## cost-stats

A side pane for Claude Code that keeps the session's spend and statistics in view (labels are in Russian).

- **Расходы** — estimated cost of the session, the last request, the average per turn, today and all time (estimate from list prices, not a bill).
- **Контекст** — how full the context window is, and whether the prompt cache is warm.
- **Токены** — input, output, cache reads and writes.
- **Активность** — session length, time Claude spent working, messages, turns and the most used tools.
- **Скиллы** — skills used this session and in all sessions.
- **Лимиты** — the 5-hour and 7-day rate-limit windows, on a subscription.
- **Экипаж** — Claude and every subagent or teammate, game-style: who is running and what each one is doing.

A row above the prompt shows the cost and a button that shows or hides the pane; `/spend` does the same.

### Install

At the prompt of a Claude Code terminal session:

```
/plugin install cost-stats --marketplace ahrik/claude
```

Answer `y` to add the marketplace, then pick a scope (user is first).

From a shell:

```bash
claude plugin install cost-stats --marketplace ahrik/claude
```

In the Claude desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `ahrik/claude`, then **Add plugin**.

Needs a recent Claude Code: the mod is a hooks module, which older versions do not load.
