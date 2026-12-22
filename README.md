# Claude Code mods

A small marketplace of Claude Code mods. It has two plugins: **cost-stats** (the session's spend and stats) and
[**git-status**](#git-status) (the project's git status).

## cost-stats

A side pane for Claude Code that keeps the session's spend and statistics in view: what the session has cost so far,
how full the context is, how much of your rate limits is gone, what Claude and its helpers have been doing, and what
you have spent over all sessions. At the bottom of the pane lives the **guild**: Claude and every helper it brings in
(subagents, teammates, side sessions) drawn as fantasy heroes. They go on quests, gain ranks as they work, and wear
better armor as their ranks grow.

The pane speaks English by default, and Russian or Uzbek at the press of a button. The guild can change its theme too:
fantasy, [Star Wars, cyberpunk or steampunk](#themes-fantasy-star-wars-cyberpunk-or-steampunk), each growing in [chapters](#chapters-a-theme-that-grows).

**Contents**

- [Install](#install)
- [Updating](#updating)
- [The row above the prompt and `/spend`](#the-row-above-the-prompt-and-spend)
- [The pane, section by section](#the-pane-section-by-section)
  - [Spend](#spend) · [Context](#context) · [Tips](#tips) · [Limits](#limits) · [Activity](#activity) · [Skills](#skills) · [All time](#all-time)
- [The guild](#the-guild)
  - [Who is in it](#who-is-in-it)
  - [Actions and ranks](#actions-and-ranks)
  - [Hero states](#hero-states)
  - [What the heroes say](#what-the-heroes-say)
  - [Your title](#your-title)
  - [Mana: when the context runs low](#mana-when-the-context-runs-low)
  - [Envoys: sessions of their own](#envoys-sessions-of-their-own)
  - [In the terminal](#in-the-terminal)
  - [Themes: fantasy, Star Wars, cyberpunk or steampunk](#themes-fantasy-star-wars-cyberpunk-or-steampunk)
  - [Chapters: a theme that grows](#chapters-a-theme-that-grows)
- [Alarms](#alarms)
  - [What raises an alarm](#what-raises-an-alarm) · [How it shows](#how-it-shows) · [Sound, mascot, notifications](#sound-mascot-notifications) · [A rehearsal: `/spend demo`](#a-rehearsal-spend-demo)
- [Languages](#languages)
- [What is kept between sessions](#what-is-kept-between-sessions)

## Install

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

## Updating

When a newer version of cost-stats is published, the pane offers it: an **⟳ Update to X.Y.Z** button appears at the
top left of the pane, on the row of the **EN / RU / UZ** switch. The pictures here show 0.8.0 with 0.9.0 published.

<p align="center">
  <img src="docs/images/update.png" width="400" alt="The top of the pane: a blue Update to 0.9.0 button on the left, the EN RU UZ segmented control on the right, the Spend card below">
</p>

**When it shows.** The pane compares two versions: the one it runs, from its own `.claude-plugin/plugin.json`, and
the published one, from the same file on the `main` branch of this repository. It looks them up when the session
starts and once an hour after. The button shows only when the published version is newer (they compare as semantic
versions, so `0.10.0` is newer than `0.9.0`). If either version cannot be learnt (no network, GitHub answers with an
error, the file holds no version), the pane shows no button and says nothing. That one file read from GitHub is the
only thing the pane fetches; it sends nothing.

**What pressing it does.** It runs Claude Code's own command on your machine, the same as typing it in a shell:

```bash
claude plugin update cost-stats@my-claude-mods
```

So the update goes through the same marketplace, scope and checks as one you run yourself. The pane uses this command
because the `/plugin` command is not open to mods.

**What you see then.** The button gives way to the update's state, in the pane's language:

<p align="center">
  <img src="docs/images/update-states.png" width="820" alt="Three panes: Updating…; Updated to 0.9.0 with Run /reload-plugins or restart the session; Update failed with the reason and the command to run by hand">
</p>

- **⟳ Updating…** while the command runs. It cannot be pressed again meanwhile.
- **✓ Updated to X.Y.Z**, and under it *"Run /reload-plugins or restart the session"*: the new version is installed,
  and the session runs it once plugins reload (`/reload-plugins`) or the session restarts. From then on there is no
  button, until a still newer version is published.
- **⚠ Update failed**, the reason on one line, and the command to run by hand, *"Run: claude plugin update
  cost-stats@my-claude-mods"*. Press **⚠ Update failed** to try again. A command that answers "already at the latest
  version" while a newer one is published counts as failed too, with that answer as the reason.

## The row above the prompt and `/spend`

A one-line row sits above the prompt box:

```
💰 Hide spend   $6.84 · context 48%
```

- **💰 Hide spend / Show spend** is a button: it hides the pane or brings it back.
- Next to it: the session's cost so far and how full the context is, in amber from 50% and in red from 80%.

The row steps aside while Claude Code shows one of its surveys there. The plugin also posts the same two figures as
its status, `💰 $6.84 · context 48%`.

**`/spend`** does what the button does: it shows the pane if it is hidden and hides it if it is shown.
`/spend lang en|ru|uz` switches the language (see [Languages](#languages)).
`/spend theme fantasy|starwars|cyberpunk|steampunk` changes the guild's theme (see [Themes](#themes-fantasy-star-wars-cyberpunk-or-steampunk)).
`/spend tips reset` brings back the tips you hid (see [Tips](#tips)).
`/spend order reset` puts the cards back in their first order (see [Reordering the cards](#the-pane-section-by-section)).
`/spend sound on|off`, `/spend mascot on|off`, `/spend notify on|off` and `/spend demo` set up the
[alarms](#alarms); the first three are also switches at the bottom of the pane (**🔊 Sound**, **🐾 Mascot**,
**🔔 Alerts**, dim and struck through while off). Anything else after `/spend` prints the usage.

The pane opens by itself when a session starts. If you hide it (with the button, `/spend`, or the pane's own ✕), it
stays hidden in later sessions too, until you show it again.

## The pane, section by section

<img src="docs/images/pane-overview.png" width="300" align="right" alt="The whole pane: language switch, Spend, Context, Limits, Activity, Skills, All time and the guild">

The pane is a column of cards, top to bottom: the **EN / RU / UZ** language switch (with an
[Update button](#updating) on its left when a newer version is published), **Context**, **Limits**, **Skills**,
**Tips**, **Spend**, **Activity**, **All time**, a footnote, and the **Guild** at the bottom. The cards can be put
in another order (see below).

**The look.** In the desktop app the pane is drawn after Apple's settings lists: each card is a soft gray panel with
no colored frame, its title in small gray words above it beside a tile of one of Apple's system colors (🧠 indigo,
⏳ orange, 📜 purple, 💡 yellow, 💰 green, ⚡ blue, 🏛 gray). Big figures are in the text's own color; color is kept
for what it says: the context's ring, the bars and the dots. The languages are a segmented control. The terminal keeps
its rounded frames in each card's color, emoji titles and bars of block characters.

**Folding a card.** Until you press a title, only **Context** and **Limits** are open; the other cards start folded.
A press on a card's title (▾ 💰 Spend in the terminal, Spend ⌄ in the app) folds the card to that one line, with the few
figures that matter most beside the title; another press (▸) opens it again. Which cards are folded or opened is kept
across sessions: every chat after opens the pane the same way.

| Card | Its line when folded |
|---|---|
| Context | how full it is · the cache's 🔥 / 🪵 / 🧊 |
| Limits | each window with its share used |
| Skills | ● on · ◐ by hand · ○ off, counted, and the most used skill with its count |
| Tips | the title of the tip it shows |
| Spend | the session's cost · today's |
| Activity | the session's time · 🔧 tool calls |
| All time | everything spent |

**Reordering the cards.** **⇅ Order** among the switches at the bottom of the pane puts **↑** and **↓** at the right
end of every card's title (in place of a folded card's figures while it is on). A press moves the card one place up or
down, past a card that is not shown at the moment (Limits, before any limit is known). Press **⇅ Order** again to put
the arrows away. The order is kept across sessions, like the folded cards. **Reset order**, shown beside the switch
once the order differs, or `/spend order reset`, puts the cards back as they first were.

The guild stays at the bottom of the pane while the cards above it scroll. It takes at most half of the pane's height,
so the cards always keep room to show.

Money reads in dollars to the cent (`$6.84`). From $100 up it is whole dollars (`$221`), and a cost above zero but
under half a cent reads `<$0.01`. Token counts read as `915`, `96.4k` or `1.2M`.

Bars and figures that show how full something is take a color by level, everywhere in the pane:

| Level | Color |
|---|---|
| under 50% | green |
| 50% to 79% | orange (amber in the terminal) |
| 80% and over | red |

### Spend

The cost of the session, as Claude Code itself works it out for the session from each model's **list prices**.
It is an estimate, not a bill: what you actually pay depends on your plan (a subscription is a flat fee) and your
account's terms. The footnote under the cards says so, and adds *"One model has no known price."* when the session
used a model Claude Code has no price for, so the figure may run low.

| Row | What it is |
|---|---|
| **big figure** | The session's cost so far. |
| **Last request** | What your last prompt cost: the session's cost when Claude finished answering it, minus its cost when you sent it. Shown after the first answer. |
| **Average per turn** | The session's cost divided by Claude's turns (your prompts that Claude has answered). |
| **Today** | What all your sessions have spent today, by your computer's calendar date. It starts from zero at midnight. |

"Today" and "All time" only count spend that happens while the plugin runs. When you resume a session, or start the
plugin in one that already has a cost, the cost it already had is not counted again. After `/clear`, Claude Code
starts the session's cost from zero, and the plugin counts on from the new figure.

### Context

How full Claude's context window is, as Claude Code reports it.

| Row | What it is |
|---|---|
| **big figure** | The share of the context window in use, e.g. `48%`, with `96.4k / 200k` (tokens in use / the window's size). In the app an activity ring beside it fills with the share used; in the terminal a bar is under it. Until Claude's first reply there is no figure yet: *"No data until the first reply"*. |
| **Prompt cache** | 🔥 **warm** (with how long it stays warm, e.g. `5m`) while Claude Code's prompt cache still holds the conversation, so the next request reads it cheaply. 🧊 **cold** once it has expired, and the next request writes it again at full price. |
| **tokens this session** | The tokens used by every turn of the session, Claude's and its helpers', in four counts: **In** (input), **Out** (output), **Cache rd** (input read from the prompt cache) and **Cache wr** (input written to the prompt cache). |

The ring takes the context level's color (green, orange, red); in the terminal the card's frame does.

Under the figure is a row of buttons for what you can do about the context:

| Button | What it does |
|---|---|
| **🗜 Compact** | Compacts the conversation, as `/compact` does. Pressed while Claude is answering, it waits and compacts as soon as the turn ends (a toast says so). It is drawn as the main button once the context reaches warn. |
| **🎯 Compact with focus** | Compacts with what you typed in the prompt box as the summary's focus, as `/compact <text>` does, e.g. *keep the plan and the open tasks*. The box is emptied. With an empty box it only says what to do. |
| **⏹ Stop** | Stops Claude's current answer. Shown only while Claude is answering. |
| **🧹 New conversation** | Starts over, as `/clear` does. It cannot be undone, so the first press only asks *Sure? Press again*; a second press within 5 seconds clears, otherwise the button goes back to how it was. |

### Tips

What to do about what the other cards show. Each tip comes from Claude Code's documentation
([code.claude.com/docs](https://code.claude.com/docs/en/best-practices)) or a lesson of
[Anthropic Academy](https://academy.claude.com/courses/claude-code-101), and links to it: **📖 Docs** opens the page,
**🎓 Lesson** the lesson. The rules run in the pane on the figures it already has: nothing is fetched, no tokens are
spent.

The card shows one tip at a time. **‹** and **›** at the right end of its title turn to the tip before or after, with
where you are beside them (`2/9`); past the last comes the first again. First come the tips that fit the session now,
the weightiest first:

| Tip | When it shows | Links to |
|---|---|---|
| Drop the dead ends first | the context is 80% full or more | Checkpointing · *Steering long sessions* |
| The prompt cache is about to expire | under 2 minutes of the cache left | Prompt caching |
| New task or same one? (`/clear` or `/compact` with a focus) | the context is 50–79% full | Context window · *Context management* |
| Limit at N% (the windows are shared by all models) | a rate limit is half used or more | Costs |
| The cache went cold | the cache expired with 30% or more of the context in use | Prompt caching · *Context management* |
| The last request cost $X: plan first | a request cost $0.50 or more and 3 times the average before it | Plan mode · *Explore → plan → code → commit* |
| N edits in one turn | 15 or more Edit / Write calls in Claude's last turn | Plan before editing · *Verification skills* |
| N file reads in the main conversation | 25 or more Read / Grep / Glob calls of Claude's own | Subagents · *Subagents* |
| Opus for small changes | on an Opus model, $0.30 or more a turn, 2 edits or fewer in the last one | Model configuration |
| The conversation starts at N% context | the context was 15% full or more after the first reply | Context window · *The CLAUDE.md file* |
| N MCP tool calls | 20 or more calls of MCP tools | MCP · *MCP* |
| A long session | 40 turns or more, or 2 hours | Best practices · *Steering long sessions* |
| Skills are waiting | skills are installed, none used in 10 turns | Skills · *Introduction to agent skills* |
| New to Claude Code? | your first three sessions | Best practices · *Claude Code 101* |

After them come the tips **worth knowing**, one the card opens on when nothing in the session calls for a tip, a
different one each session: a CLAUDE.md that Claude follows, giving Claude a way to check itself, permission modes,
hooks, plugins.

- **✕** beside a tip hides it for good, in later sessions too. **Show hidden tips (N)** at the bottom of the card, or
  `/spend tips reset`, brings every hidden tip back.
- **‹ ›** go through all of them, the tips that fit and the ones worth knowing alike, whenever there is more than one.
- The counts the tips weigh (reads, edits, MCP calls, the context at the start) start over with a new conversation
  (`/clear`).

### Limits

Your rate-limit windows, shown only when Claude Code reports them (when you sign in with a Claude subscription).
Each window has its share used, a bar, and the day and hour it resets (in your local time, e.g.
`resets 22.12.2026 10:00`).

| Row | Window |
|---|---|
| **5 h** | The 5-hour usage window. |
| **7 days** | The weekly window. |
| **Fable · 7 days** | The week's limit for Fable alone, where your plan has one. This row tells what is **left** (`left 55.7%`), and its bar is what is left too; its colour and alarms still go by what is used. |
| **budget** | A spend limit, where your account has one. |

Claude Code reports the 5-hour and 7-day windows itself. The Fable week is not among them, so the pane asks your
account's usage (`api.anthropic.com/api/oauth/usage`, what `/usage` reads) with the session's own sign-in, which stays
with Claude Code: when the session starts and as a turn ends, at most once in five minutes. With an API key, without a
network, or on a plan without a Fable limit the row is simply not there. It warns at 80% and 90% like the other windows.

### Activity

| Row | What it is |
|---|---|
| **big figure** | How long the session has been open. It moves on every 15 seconds. |
| **Claude worked** | The time Claude spent answering: the sum of all of its turns. |
| **Messages / turns** | Prompts you sent / turns Claude finished. |
| **Tool calls** | Every tool call in the session, Claude's and its helpers'. |
| **›** rows | The three tools called most, with their counts. An MCP tool shows by its own name, without the `mcp__server__` prefix. |

### Skills

Every skill the session can reach, grouped by where it comes from, each with what it can do now and two buttons.

| Group | What is in it |
|---|---|
| Project | this project's `.claude/skills` |
| Global | your own `~/.claude/skills` |
| claude.ai | the skills synced from your claude.ai account |
| Plugins | the enabled plugins' skills, a group for each plugin; closed until you open it |
| Other used | skills used this session that none of the groups above holds, such as Claude Code's own |

A press on a group's title opens or closes it. **↻** looks the skills up again; the card also does that at the start
of a session and after `/clear`.

| Mark | Meaning |
|---|---|
| ● on | Claude sees the skill and may use it |
| ◐ by hand | only you run it, with `/name` (`disable-model-invocation`, or turned so in `/skills`) |
| ○ off | neither Claude nor you can run it; its name is struck through |

- **▶** runs the skill now, as if you typed `/name`. An off skill has none.
- **on / off** turns the skill off, or on again. The card writes this into the project's
  `.claude/settings.local.json`, the file `/skills` writes too, and changes nothing else there:
  - a skill of the project's, yours or claude.ai's gets `"skillOverrides": { "<name>": "off" }`;
  - a plugin's skill gets the rule `"Skill(<plugin>:<skill>)"` under `permissions.deny`, since `skillOverrides` does
    not reach plugin skills. Claude still sees such a skill listed, but its calls are refused.

  Turning it on again takes the entry out. Claude Code picks the change up by itself within a second or two: no
  restart and no `/reload-skills`. A skill turned off in another settings file (the project's `.claude/settings.json`,
  your `~/.claude/settings.json`, your organization's) shows a dim switch: change it where it was set.

A skill that has run shows two counts beside it: **session / all time**, how many times it ran in this session and
in all sessions. With none run yet, the card reads *"None used this session"*.

#### 🔍 Find skills for this project

**🔍 Find skills for this project**, at the top of the card, looks through the plugins of the marketplaces Claude
Code knows (the ones `/plugin` lists, such as the official `claude-plugins-official`) for those that fit the project
you are in, and lists them in a **For this project** group:

1. The card reads what the project is made of: the names of the files and folders at its top and one level down
   (`node_modules`, `.git`, build output and the like are skipped), how many files there are of each kind, and the
   head of each manifest (`package.json` dependencies, `pyproject.toml`, `requirements.txt`, `go.mod`, `Cargo.toml`,
   `Gemfile`, `composer.json`, `pom.xml`, `build.gradle`, `Package.swift`, `pubspec.yaml`, `docker-compose.yml`,
   `schema.prisma` and so on). Only these names, counts and heads go to the model, never a whole file.
2. It reads the marketplaces' catalogs from Claude Code's own folder (`~/.claude/plugins`), less the plugins this
   project already has: installed for you, installed for this project, or turned on in its settings.
3. Haiku gets the catalog and what the project is made of, names the stack and picks up to 8 plugins, each with a
   line on why it fits, in the pane's language. The card shows only plugins the catalogs really hold.

The search costs a few cents, most of it the catalogs: with Anthropic's two marketplaces added, some 440 plugins
make about 23,000 tokens of Haiku. It counts in the session's spend like any other request, and a second search
within a few minutes reads the catalog from the prompt cache for a tenth of that.

| Mark | Meaning |
|---|---|
| ◇ | a pick; the line under it says why it fits |
| **+** | installs the plugin for this project alone, as `claude plugin install <name>@<marketplace> --scope local` in a terminal: it goes into the project's `.claude/settings.local.json`, which git does not share |
| ✓ | installed from the card in this session |
| **⟳ Turn them on now: /reload-plugins** | shows after an install, and brings the new plugin's skills into the session |

A plugin that installs by running a command of its marketplace needs your yes, which the card never gives for you:
the card names the command to run in a terminal instead. **🔍 Search again** looks again, for instance after you add
a marketplace. The results last for the session.

#### Third-party packs

Under the search, **Third-party packs** lists strong sets of skills from outside the marketplaces Claude Code knows at
first, picked by hand. Each row has the pack's rating, its GitHub stars, and, once you have run its skills, your
runs **this session / all time**; under it, how often it is worth reaching for, what it is for, and a link to GitHub.
The packs come best first: by rating, then by stars.

| Pack | Rating | Stars on 18.12.2026 | How often | What it is for | How it installs |
|---|---|---|---|---|---|
| [mattpocock/skills](https://github.com/mattpocock/skills) | ★5 | 351.6k | per task | skills of a strong engineer; `grill-me` interviews you on a task before the code | plugin `mattpocock-skills@claude-plugins-official` |
| [superpowers](https://github.com/obra/superpowers) | ★5 | 340.2k | per task | a factory for big existing projects: brainstorm, plan, TDD, review | plugin `superpowers@claude-plugins-official` |
| [ponytail](https://github.com/dietrichgebert/ponytail) | ★4.5 | 215.8k | every day | the lazy senior dev: less code, YAGNI, no filler | plugin `ponytail@ponytail` |
| [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | ★4 | 165.2k | per task | design sense for UI: styles, palettes, layouts | plugin `ui-ux-pro-max@ui-ux-pro-max-skill` |
| [Spec Kit](https://github.com/github/spec-kit) | ★4 | 156.1k | per project | GitHub's spec-driven development | command: `uv tool install specify-cli && specify init --here --integration claude` |
| [Vercel agent skills](https://github.com/vercel-labs/agent-skills) | ★4 | 36.1k | per task | React, Next.js and the web | command: `npx skills add vercel-labs/agent-skills` |
| [GSD Core](https://github.com/open-gsd/gsd-core) | ★4 | 12.4k | per project | light spec-driven development and context engineering | plugin `gsd-core@gsd-core` |
| [Trail of Bits](https://github.com/trailofbits/skills) | ★4 | 9.0k | now and then | security research and audits, 48 plugins | marketplace `trailofbits` |
| [AI Factory](https://github.com/lee-to/ai-factory) | ★4 | 1.2k | per project | a factory for new projects: context, specs and workflows set up for you | command: `npm install -g ai-factory && ai-factory init` |
| [BMAD Method](https://github.com/bmad-code-org/BMAD-METHOD) | ★3.5 | 57.0k | per project | a heavy agile process with roles | command: `npx bmad-method install -m method -t claude-code` |
| [wshobson/agents](https://github.com/wshobson/agents) | ★3.5 | 43.9k | now and then | agents and workflows for many stacks, 94 plugins | marketplace `claude-code-workflows` |
| [claude-skills](https://github.com/alirezarezvani/claude-skills) | ★3 | 31.4k | now and then | 400+ skills across engineering, product and business | marketplace `claude-code-skills` |
| [VoltAgent subagents](https://github.com/VoltAgent/awesome-claude-code-subagents) | ★3 | 27.4k | now and then | 100+ subagents in 10 plugins | marketplace `voltagent-subagents` |

| Mark | Meaning |
|---|---|
| ✓ | the project has it: its plugin installed for you or for this project, its marketplace known, or its skills found |
| ◇ **+** | not here yet; **+** brings it in, as below |

What **+** does depends on the pack:

- **a plugin**: adds its marketplace when Claude Code does not know it yet, as
  `claude plugin marketplace add <owner/repo> --scope local`, then installs the plugin as
  `claude plugin install <plugin>@<marketplace> --scope local`. Both go into the project's
  `.claude/settings.local.json`, which git does not share. **⟳ Turn them on now: /reload-plugins** then brings its
  skills into the session. A plugin that wants your yes is left to you, as with 🔍.
- **a marketplace of many plugins** (Trail of Bits, wshobson, claude-skills, VoltAgent): only adds the marketplace,
  for this project alone. **🔍 Find skills for this project** then picks from its plugins the ones that fit.
- **not a plugin** (AI Factory, Spec Kit, Vercel, BMAD): runs nothing. The command to run in a terminal shows under
  the pack and in a toast.

The rating is the card's own; the stars are a snapshot of the day above, so nothing is fetched. A pack's runs are
those of its skills: `superpowers:…` for superpowers, `aif-…` for AI Factory, and for a marketplace the skills of its
plugins the project has. **More:** at the foot of the group links to lists of yet more: awesome-claude-code,
awesome-claude-skills and skills.sh.

### All time

Totals over every session the plugin has seen, kept between sessions.

| Row | What it is |
|---|---|
| **Spent** | All the spend counted, at list prices. |
| **Sessions today / all** | Sessions started today / in all. A `/clear` (or the **New conversation** button) starts a new one. |
| **Turns in all** | Claude's turns in all sessions. |
| **Tool calls in all** | Tool calls in all sessions, helpers' included. |
| **Output tokens in all** | Output tokens in all sessions, helpers' included. |

<br clear="right">

## The guild

The guild is the pane's bottom card: Claude and every helper working in the session, each as a little pixel figure
with depth, lit from the top left on a stand of its own, with a name, a rank, a health bar, a count of actions and a line of what it is doing.

<p align="center">
  <img src="docs/images/guild.png" width="400" alt="The guild: Claude at work, a legend and a knight on quests, a resting teammate, a veteran back with its result, a fallen recruit">
</p>

Reading one hero, top row then bottom row:

- **Sprite**: the hero's kind, dressed for its rank; its pose and its eyes show its state.
- **Name**: Claude, or the helper's name or task description. A helper's name is bold while it works and dim once it
  rests or is done; Claude's is always bold.
- **· rank**: recruit, squire, knight, veteran, master or legend (envoys show *envoy* instead).
- **Health bar**: the context the hero still has free. It is full when the context is empty and shrinks as it
  fills, and it takes the level colors: green while under half of the context is used, amber from 50%, red from 80%.
- **⚡166**: the hero's actions so far (see [Actions and ranks](#actions-and-ranks)).
- **2m 14s**: how long the hero has been at its current task, shown while it works.
- **● line**: the dot's color is the hero's state; the words say what it is doing or how it is.

The card's header counts the guild: **3 on a quest** (⚔ 3 on a quest in the terminal) is how many heroes are working now (Claude included), and
**🏆 1** is how many helpers have finished their task.

### Who is in it

| Hero | Who it is | Sprite | Terminal |
|---|---|---|---|
| **Claude** | The main conversation, always first. | wizard in the house orange, with a star-topped staff | 🧙 |
| **Subagents** | Helpers Claude starts with the Agent tool. The kind is picked by the subagent's type: | | |
| | `Explore` | scout in a green hood, with a spyglass | 🔭 |
| | `Plan` | navigator in a tricorn, with a map | 🧭 |
| | `general-purpose` | robot | 🤖 |
| | `claude` | knight with a sword | 🛡 |
| | any other type | one of rogue, bard, monk or dragon, picked from the type's name, so the same type always wears the same one | 🥷 🎻 🧘 🐉 |
| **Teammates** | Agents of an agent team. | green alien with antennae | 👾 |
| **Envoys** | Sessions of their own, started from this one in the Claude desktop app. See [Envoys](#envoys-sessions-of-their-own). | bard | 🎻 |

Claude is always first. Then come the helpers at work, then the rest, each group in the order it started. Up to eight
heroes are shown, Claude included (fewer when the pane is short); the others are counted in a last line,
`+2 in reserve`.

A helper that has finished, failed or been stopped stays on the card for 90 seconds, then leaves it. A resting
(idle) helper, such as a teammate waiting for work, stays.

### Actions and ranks

**An action is one tool call.** Every time a hero calls a tool (reads a file, runs a command, searches, edits…),
its ⚡ count goes up by one. Claude's count is its own calls in the main conversation; each helper counts only its
own calls. The counts belong to the session; a helper's count is kept in the plugin's memory, so it starts over if
the plugin is reloaded.

Each hero earns a rank by its actions. Every rank keeps what the ranks below it gave and adds one piece to the sprite,
and the stand under the hero is made of something finer:

| Rank | From | What it adds to the sprite | Stand | Terminal mark |
|---|---|---|---|---|
| **recruit** | 0 actions | Just the hero. | stone | |
| **squire** | 10 | A leather belt with a gold buckle. | wood | |
| **knight** | 30 | Steel pauldrons on the shoulders. | steel | |
| **veteran** | 75 | A crimson cape behind the hero (the dragon's cape is gold, so it does not melt into its red scales). | crimson | |
| **master** | 150 | A soft blue aura behind the hero, slowly breathing. | blue | ✦ |
| **legend** | 300 | Gold: the pauldrons turn gold, the aura burns gold, and a pulsing gold line traces the hero's outline. | gold | 👑 |

<p align="center">
  <img src="docs/images/ranks.png" width="660" alt="Six hero kinds by six ranks: each rank adds a belt, pauldrons, a cape, an aura, then gold">
</p>

The terminal has no sprites, so there a master shows `· master ✦` and a legend `· legend 👑` next to the name.

Envoys have no rank: their work happens in their own session, where this one cannot count it. They show
`· envoy` and always wear the plain bard.

### Hero states

Every hero is in one of seven states. The state sets the sprite's pose and look, the dot's color, and (in the terminal) the
icon and the little race track under the name.

| State | When | Sprite | Dot | Terminal |
|---|---|---|---|---|
| **at the start** (pending) | A helper has been started and has not begun yet. | looks up and sways | amber | ⌛ |
| **at work** (running) | Claude while it answers your prompt; a helper while it works on its task; an envoy while its session works. | leaps, glances about and blinks, with golden sparks | orange | spinner, a streak running along the track |
| **waiting** | A helper waiting on something before it can go on. | looks up and sways | amber | ⏳ |
| **resting** (idle) | Claude between your prompts; a teammate with nothing to do. | eyes shut, breathes slowly; Claude shows a blue `Z` | blue | 💤 |
| **finished** (completed) | A helper that has done its task; an envoy that is back. | throws up a free hand and smiles with its eyes, under a gold star | green | 🏆, a full green track |
| **fell** (failed) | A helper whose task failed. | gray and tilted, its eyes crossed, a red ✕ | red | 💥, a track broken by ╳ |
| **stopped** (killed) | A helper that was stopped. | gray and tilted, its eyes crossed, a red ✕ | red | ☠, a track broken by ╳ |

A hero with lamps or a visor for eyes, as the robot, does not blink: they flicker at work, burn low at rest and go out
when it falls.

The sprites move by themselves (SVG animation). The card itself redraws every 400 ms while anyone works, and goes
still a moment after everyone stops.

### What the heroes say

Each hero's second row is a line about it.

**While a hero works and is using a tool**, the line says what the tool is doing:

| Tool | Line |
|---|---|
| Bash | `⌨` the command's description, or the command |
| Read | `📖` the file's name |
| Edit, Write, NotebookEdit | `✏️` the file's name |
| Grep | `🔎` the pattern |
| Glob | `🗂` the pattern |
| WebSearch | `🦅 sends a raven:` the query |
| WebFetch | `🌐` the URL |
| Agent (Task) | `📯 hires for the guild:` the task's description |
| starting a side session | `📜 sends an envoy:` its title |
| any other tool | `🛠` the tool's name (an MCP tool without its `mcp__server__` prefix) |

**Claude, between tools**, is thinking: *💭 thinking…*, *📜 leafing through the grimoire…*, *🔮 gazing into the
crystal ball…*, *🧪 brewing a potion…* or *✨ weaving a spell…*.

**Claude, waiting for you**, speaks to you by [your title](#your-title): *"Awaiting your move, baron"*, *"Staff at
the ready. Command me, count"*, *"Resting by the campfire. Call me, sir"*, and so on.

**A helper between tools** shows its own label, when it has one that says more than its name. Otherwise it speaks
**in its kind's manner**:

| Kind | At work | Finished |
|---|---|---|
| scout | sniffing around · prowling the back alleys | back with a map |
| navigator | charting a course · reading the stars | course charted |
| robot | computing… beep · turning its gears | task complete, beep-boop |
| knight | in the thick of battle · storming the wall | carried the day |
| alien | studying earthlings · catching a signal | contact established |
| rogue | sneaking about | loot in the sack |
| bard | composing a ballad | the ballad is sung |
| monk | meditating | enlightened |
| dragon | stoking the flames | treasure under its wing |

In the other states every kind shares the lines: at the start *saddling a horse* or *sharpening a sword*; waiting
*waiting at the gates*; resting *at the tavern 🍺* or *polishing armor*; fell *fell in battle* or *tripped over a
bug*; stopped *recalled from the campaign* or *sent home*.

**Which line is picked** is not random: it comes from a seed, so the same line stays on screen while the pane redraws.
A helper's seed is its id and state, so each helper keeps one line per state and gets a new one when its state
changes. Claude's seed is the moment of your last prompt, so its line changes with each prompt. The seed picks the same
place in every language's list, so switching the language keeps the same thought on screen in other words.

### Your title

Claude addresses you by a title that rises with **the session's spend**:

| Title | From the session's spend | Promotion banner |
|---|---|---|
| **sir** | $0 | |
| **baron** | $1 | 🎺 You are made a baron! |
| **count** | $5 | 🎺 You are raised to the rank of count! |
| **duke** | $15 | 🎺 Henceforth you are a duke! |
| **your majesty** | $40 | 👑 Long live the king! Your move, your majesty |

<p align="center">
  <img src="docs/images/title-promo.png" width="400" alt="Spend at $42.18 and Claude's line: Long live the king! Your move, your majesty">
</p>

**The promotion is announced once.** When a turn takes the spend past a threshold, Claude's waiting line becomes the
banner for that title instead of its usual line. It stays there until your next prompt; from then on Claude just uses
the new title. A session that starts (or resumes) with a cost already past a threshold gets that title quietly, with
no banner: only a title earned while you watch is celebrated.

The title follows the session, not all time: a new session starts again as *sir*.

### Mana: when the context runs low

A hero's mana is its context. When **80% or more** of a hero's context window is in use:

- its health bar turns red;
- **Claude, waiting for you**, asks for room instead of its usual line: *"Time to /compact, baron: my mana runs dry"*,
  *"My head is swimming, baron. The scroll is nearly full"* or *"A couple more spells, baron, and I am spent"*;
- **Claude, thinking**, is *💭 wringing out the last drops of mana…*;
- **a resting helper** is *spent, mana at zero*.

<p align="center">
  <img src="docs/images/context-mana.png" width="400" alt="Context at 86%, its ring red, Claude asking to /compact, a teammate spent with mana at zero">
</p>

Claude's context is the session's (the same figure as the Context card). A helper's is its own context window. Envoys
show no health bar: their context lives in their own session.

### Envoys: sessions of their own

In the Claude desktop app, Claude can start a **side session**: a session of its own, with its own transcript, that
works next to this one and reports back. The guild shows each such session as an **envoy** (a bard), named by the
session's title.

<p align="center">
  <img src="docs/images/envoy.png" width="400" alt="Two envoys: one on its errand carrying a dispatch, one back with a dispatch">
</p>

An envoy's life:

1. **Sent out.** When Claude starts a side session, its line reads *📜 sends an envoy: …* while it does. Once the app
   answers that the session has started, the envoy joins the guild **at work**: *on a far journey*, *carrying a
   dispatch* or *toiling in a session of its own*, with a timer since it left. A session Claude only *proposed* (a card
   you have not pressed yet) sends no one.
2. **Back with news.** When the side session ends a turn, the app tells this session so, and the envoy comes back
   **finished** with a gold star: *back with a dispatch* or *at the gates with news*. A session you started yourself
   from a proposal card joins the guild at this point, the first time this session hears of it. After 90 seconds a
   returned envoy leaves the card.
3. **Out again.** When Claude sends the envoy's session a message, the envoy goes back out, at work again, its timer
   starting over, and it rejoins the card if it had left.

Only the app's own note brings an envoy back: Claude quoting that note, or a tool's output containing it, does not.

An envoy's own actions and context stay in its own session, so it shows no ⚡ count, no rank and no health bar here;
open that session to see its own pane. Envoys are remembered while the plugin runs: a plugin reload forgets them.

### In the terminal

The terminal has no pixel sprites. There each hero is an emoji (see [Who is in it](#who-is-in-it)) with its rank and
mark, its ⚡ count and timer and a state icon on the right, and under it a little race track: a streak running along it
while the hero works, a full green line at the finish, a line broken by ╳ for a fall, dots while it waits. Bars are
drawn with block characters.

### Themes: fantasy, Star Wars, cyberpunk or steampunk

The guild is a fantasy one until you pick another theme. In **Star Wars** it becomes a **squadron**, with sprites,
ranks, titles and lines of its own, in all three languages; the mascot by the prompt becomes a little Jedi whose
lightsaber turns from blue to red as the context fills. In **Cyberpunk** it becomes a **syndicate** under the neon, and
the mascot a runner in a visor with a blade of light that does the same. In **Steampunk** it becomes a **manufactory** of
brass and steam, and the mascot an inventor in a top hat whose lamp changes color the same way.

<p align="center">
  <img src="docs/images/star-wars.png" width="640" alt="The ten Star Wars sprites, each in the six ranks">
</p>

<p align="center">
  <img src="docs/images/cyberpunk.png" width="640" alt="The ten cyberpunk sprites, each in the six ranks">
</p>

<p align="center">
  <img src="docs/images/steampunk.png" width="640" alt="The ten steampunk sprites, each in the six ranks">
</p>

To switch:

- press **Fantasy**, **Star Wars**, **Cyberpunk** or **Steampunk** beside **🎭 Theme** at the bottom of the pane, or
- type `/spend theme starwars`, `/spend theme cyberpunk`, `/spend theme steampunk` or `/spend theme fantasy`.

The choice is kept: later sessions open in the theme you picked last.

| Hero | Fantasy | Star Wars | In the terminal | Cyberpunk | In the terminal | Steampunk | In the terminal |
|---|---|---|---|---|---|---|---|
| Claude | wizard | Jedi master in an orange robe | 🧘 | netrunner in an orange jacket | 😎 | inventor in an orange coat | 🎩 |
| `Explore` | scout | astromech droid | 📡 | drone | 🛸 | clockwork owl | 🦉 |
| `Plan` | navigator | pilot | 🚀 | fixer with a map of light | 💼 | airship captain with a chart | 🧭 |
| `general-purpose` | robot | protocol droid | 🤖 | android | 🤖 | boiler automaton | 🤖 |
| `claude` | knight | trooper | 🪖 | street samurai | 🥷 | guard in a diving helmet | 🤿 |
| Teammates | alien | small green elder | 👽 | stray AI | 👻 | spirit of ether in a flask | 🔮 |
| Envoys | bard | princess with the plans | 👸 | courier with a chip | 🛵 | air courier with a letter | 📯 |
| Any other type | rogue, bard, monk or dragon | bounty hunter, princess, furry co-pilot or dark lord | 🎯 👸 🐻 🌑 | hacker, courier, street surgeon or corporate mech | 💻 🛵 💉 🦾 | gentleman thief, air courier, alchemist or locomotive golem | 🔑 📯 🧪 🚂 |

| | Star Wars | Cyberpunk | Steampunk |
|---|---|---|---|
| Ranks | youngling · padawan · knight · guardian · master · chosen one | rookie · runner · operative · chromed · ace · legend | apprentice · stoker · mechanic · engineer · inventor · luminary |
| Titles | captain · commander · general · senator · my Emperor | choom · client · fixer · director · boss of the city | traveler · patron · magnate · minister · sovereign of steam |
| Mana | the Force | the neurolink's charge | steam |

Ranks and titles come at the same counts and sums in every theme. The theme changes only the guild, the mascot, the
context alarms' words and the [sounds](#sound-mascot-notifications); the cards look the same in all of them.

### Chapters: a theme that grows

Each theme has five chapters and moves through them with the work done while you wear it, across sessions. A tool call,
Claude's or a helper's, earns **1** point of experience, and a finished turn of Claude's **5**. Money earns none. Every
theme counts its own points and starts from the first chapter.

| Chapter | From | Fantasy | Star Wars | Cyberpunk | Steampunk |
|---|---|---|---|---|---|
| 1 | 0 | 🛡 Roadside tavern | 🌌 A distant outpost | 🌃 Neon basement | 🔧 A workshop in the attic |
| 2 | 100 | 🏰 A castle of our own | 🪐 The hidden base | 📡 A channel of our own | 🏭 A factory of our own |
| 3 | 500 | 🤴 The royal court | 🚀 The fleet | 🏙 Skyscraper rooftop | 🎈 The airship |
| 4 | 1500 | 🔮 The tower of mages | 🏛 The council of masters | 🧠 The corporate core | 🔭 The Academy of Sciences |
| 5 | 5000 | 🐲 The age of legends | 🌟 Balance of the Force | 👑 The city is ours | 🕰 The clockwork city |

A new chapter brings:

- **a new home**: its name stands beside the guild's, with a sign of its own in the terminal;
- **new lines** for Claude, waiting and thinking, on top of the ones it had;
- **a new piece of attire** for the mascot: a trimmed hem, a belt, a cape, and last a shining staff, hilt or cane.

It opens with confetti, a cheering mascot, a toast with its name and, if sounds are on, a sound of the theme's own. The line under
**🎭 Theme** at the bottom of the pane shows the chapter and the points to the next one, as in *Chapter 2 · A castle of
our own 240/500*. A chapter once opened is never lost.

## Alarms

Some moments need your eye even while you look elsewhere: the context about to be compacted, a rate limit about to
run out, the prompt cache gone cold. The pane marks each with a small fantasy animation, and the worst of them also
reach you outside the pane.

<p align="center">
  <img src="docs/images/alerts.png" width="600" alt="A red banner, Mana nearly gone: 95%, with a Compact button; the context ring at 30, 60, 86 and 95%, green, orange, red; four limit bars from green to red; the cache flame, embers and frost; the wizard mascot dozing, casting, sweating, panicking and cheering">
</p>

### What raises an alarm

The context and each rate-limit window have four levels:

| | calm | notice | warn | critical |
|---|---|---|---|---|
| Context | under 50% | from 50% | from 80% | from 92% |
| Rate limit (5 h, 7 days, …) | under 50% | from 50% | from 80% | from 90% |

A level is announced once, when it is reached. It falls back only when the figure drops 5 points below its threshold,
so a figure that wobbles around 80% does not raise the alarm again and again.

Besides the levels, a few moments play once:

- **The mana comes back.** The context drops by 20 points or more from 50% or above (a compaction or `/clear`): the
  ring winds back down before your eyes.
- **The cache goes cold.** The prompt cache expires: the flame frosts over. In the cache's last minute the flame dies
  down to embers and the row says *cooling*.
- **A costly request.** A turn costs $0.50 or more and at least three times the average turn before it: coins spill
  over the Spend card.
- **A new title, a new rank, a fall.** Confetti and a crown when you earn a [title](#your-title), a golden ring and ⬆
  when a hero's [rank](#actions-and-ranks) grows, and a hero that topples and rises as a ghost when it fails or is
  stopped.

### How it shows

| | Context | Rate limit |
|---|---|---|
| **notice** | the ring turns orange | the limit's bar turns orange |
| **warn** | a red banner at the top of the pane with a **Compact** button; a toast | a red banner with the reset time; a toast |
| **critical** | the ring pulses red; a line on Claude Code's bar; a system notification | the bar is red; a line on Claude Code's bar; a system notification, and one more when the window resets |

- **The ring** stands beside the figure in the Context card, its arc the share used: green, orange from 50%, red
  from 80%. At warn it breathes, at critical it pulses.
- **The bar** under each limit row is the share used (for Fable, what is left), in the same colors.
- **The banner** names the worst alarm of the moment with a pulsing rune. Its **Compact** button compacts the
  conversation, as `/compact` does: at once, or, while Claude is answering, as soon as the turn ends.
- **The bar line** stays up while a level is critical and goes when it falls; every critical alarm shares the one
  line, as in `⚠ Mana 95% · /compact   ⚠ 5 h limit 93% · resets 18.12.2026 18:00`. A notification you have not read yet goes
  with it.
- **The reset note** is a notification set for the moment a critical limit window resets, shown when you come back.

In the terminal the pane draws no pictures: the banner is a line of text with ⚠, and the cache row shows 🔥, 🪵 or 🧊.
Toasts, the bar line and notifications work there too.

### Sound, mascot, notifications

- **The mascot** is a small pixel wizard that floats above the prompt, at its right, in the desktop app and the
  terminal. It dozes while nothing happens, casts while Claude works, blinking and glancing aside, sweats at warn,
  panics with a red ! at critical, and cheers at good news. It needs room above the prompt (7 rows by 16 columns) and holds still if you ask your
  system for reduced motion or the window is in the background. In the terminal it shows while the pane is hidden:
  the docked pane covers the place it stands in. `/spend mascot off` sends it away, `/spend mascot on`
  calls it back. It is on by default.
- **Sounds** are short cues, up to a second and a half: one at warn, an alarm at critical, and others for a level-up,
  a title, a new chapter, coins, frost, a fall and the mana coming back. Each [theme](#themes-fantasy-star-wars-cyberpunk-or-steampunk) has its own set, all
  synthesized for this plugin: 8-bit chimes, a harp and a horn in Fantasy; droid chirps, a klaxon and a humming blade
  in Star Wars; glitches, saw synths and a deep bass in Cyberpunk; clockwork, bells and a steam whistle in Steampunk. At most one sound plays every 30 seconds, unless a
  more urgent one follows (the alarm at critical right after the bell at warn). They are **off** by default:
  `/spend sound on` or the **🔊 Sound** switch turns them on. The theme then says a short hello, and again whenever
  you pick a theme.
- **System notifications** come at critical only. `/spend notify off` stops them; the pane, the toasts and the bar
  line stay. They are on by default.

### A rehearsal: `/spend demo`

`/spend demo` plays every alarm in about 30 seconds on made-up figures: the context climbing to 95%, the 5-hour limit
to 93%, the cache going cold, a costly request, a level-up, a new title, a new chapter (it earns no experience), and a compaction. Then the pane goes back to
the real figures. The rehearsal schedules no reset note, since its limit is not real.

## Languages

The pane speaks **English** by default, and also **Russian** and **Uzbek**. Everything it shows switches: the cards,
the row above the prompt, the `/spend` command's description and replies, the pane's title (Spend / Расходы /
Xarajatlar), and the guild's words, titles and ranks.

<p align="center">
  <img src="docs/images/languages.png" width="820" alt="The same pane in English, Russian and Uzbek, side by side">
</p>

To switch:

- press **EN**, **RU** or **UZ** at the top right of the pane (the language in use is bold), or
- type `/spend lang en`, `/spend lang ru` or `/spend lang uz` (any case). Anything else after `lang` prints the usage.

The choice is kept: later sessions open in the language you picked last.

| | English | Русский | Oʻzbekcha |
|---|---|---|---|
| Titles | sir · baron · count · duke · your majesty | сударь · барон · граф · герцог · ваше величество | janob · baron · graf · gersog · oliy hazratlari |
| Ranks | recruit · squire · knight · veteran · master · legend | новобранец · оруженосец · рыцарь · ветеран · мастер · легенда | yangi askar · navkar · ritsar · faxriy · usta · afsona |
| Envoy | envoy | гонец | chopar |

## What is kept between sessions

The plugin keeps a few things in its own local storage in Claude Code:

- the all-time totals (spend, sessions, turns, tool calls, output tokens) and each day's totals;
- how many times each skill has run in all sessions;
- whether you want the pane shown;
- the language and the guild's theme you picked;
- the experience earned in each theme, which opens its chapters;
- whether sounds, the mascot and alarm notifications are on;
- which cards are folded, and the order of the cards;
- the tips you hid.

The one file it writes is the project's `.claude/settings.local.json`, and only when you press a skill's on / off
switch in the Skills card (see [Skills](#skills)). A plugin installed with **+** in that card, or a third-party
pack's marketplace added there, is written there too, by `claude plugin install --scope local` and
`claude plugin marketplace add --scope local`.

Everything else (this session's figures, the guild, actions, ranks, your title) belongs to the session and starts
over in the next one.

## git-status

A side pane for Claude Code that keeps the project's git status in view while Claude works: the branch and its
upstream, the changed files with their diffs a press away, the local branches and what is not pushed yet, and
warnings when something needs a look, such as work going straight into `main`. Its buttons fetch, pull, push, merge
into main, switch, make and delete branches, stage, stash and commit. The pane speaks English by default,
and Russian or Uzbek at the press of a button.

### Install git-status

At the prompt of a Claude Code terminal session:

```
/plugin install git-status --marketplace ahrik/claude
```

or from a shell:

```bash
claude plugin install git-status --marketplace ahrik/claude
```

On an older Claude Code, add the marketplace first (`/plugin marketplace add ahrik/claude`), then install
`git-status@my-claude-mods`. In the Claude desktop app: **+** next to the prompt box, **Plugins**, **Add plugin**.

### `/git-status`

- `/git-status` shows or hides the pane. Closing the pane with its own close mark hides it in later sessions too.
- `/git-status refresh` reads git again now. The ↻ button at the pane's top does the same.
- `/git-status lang en|ru|uz` switches the language, as the EN / RU / UZ control does.

### When the pane reads git

When the session starts; a moment after each call of Bash, Edit, Write, MultiEdit or NotebookEdit (a run of calls
reads once); at the end of every turn; and every 20 seconds while the pane is wanted, for changes made outside the
session. Those reads run `git status`, `for-each-ref`, `log`, `rev-list`, `stash list` and `diff` with optional
locks off. Only the buttons below change the repository, and only when you press them.

### The pane, card by card

**Warnings** shows up only when there is something to say, worst first:

| | Warning | When |
|---|---|---|
| ⛔ | Work goes straight into `main` | You are on `main`, `master` or `develop` and have uncommitted changes or commits ahead of upstream |
| ⛔ | Files in conflict | `git status` lists unmerged paths |
| ⛔ | A merge / rebase / cherry-pick / revert / bisect is in progress | Git's marker for it is in the `.git` folder |
| ⚠ | HEAD is detached | No branch is checked out |
| ⚠ | The branch tracks `origin/main` | A feature branch's upstream is a protected branch, so a plain `git push` would go there |
| ⚠ | Upstream is gone | The branch's upstream was deleted on the remote |
| ⚠ | Commits to pull | The upstream has commits the branch does not |
| ℹ | Uncommitted changes | The working tree is not clean |
| ℹ | Commits on a branch with no upstream | The branch has commits but has never been pushed |

**Branch**: the current branch in large type (or the detached commit), its upstream with ↑ commits to push and
↓ commits to pull, the last commit, the main branch (the remote's default, else `main`, `master` or `develop`) and
how many stashes there are.

**Changes**: how many files are in each area (conflicts, staged, not staged, untracked), then the files themselves,
each with git's one-letter code (M, A, D, R …). A press on a file opens its diff against `HEAD` under it (a new
file's whole text), cut at 80 lines; a second press closes it. An open diff follows the file as it changes and closes
when the file is clean again.

**Branches**: the local branches, the current one first, then the most recently changed. Each shows ↑ / ↓ against its
upstream (∅ when it has none) and, on the right, whether it is merged into the main branch or how many of its commits
the main branch does not have yet. Under them, the commits of the current branch that are not pushed (with no
upstream: not in the main branch).

### Buttons

Each button runs git itself, in the repository's top folder, with no model turn. Push, merge, delete and stash pop
first show what they will do, with **Confirm** and **Cancel**; the others run at once. After every action the pane
reads git again and says how it went: a ✓ line that fades after 15 seconds, or a ✗ line with git's own error that
stays until the next action.

| Where | Button | Runs |
|---|---|---|
| Branch | **Fetch** | `git fetch --prune` |
| Branch | **Pull ↓n** (with an upstream) | `git pull --ff-only`: never a merge commit behind your back |
| Branch | **Push ↑n** · asks | `git push`; with no upstream, or one under another name (a branch tracking `main`), `git push -u <remote> <branch>`, so it pushes to its own name and tracks that |
| Branch | **Merge into main** (when the branch has commits main lacks) · asks | `git switch main`, then `git merge --no-ff -m "Merge branch '<branch>'" <branch>`; you stay on main. Needs a clean tree |
| Changes | **+** / **−** beside a file | `git add -- <file>` / `git restore --staged -- <file>` (before the first commit, `git rm --cached`) |
| Changes | **Stage all** / **Unstage all** beside an area | the same, for every file of the area |
| Changes | **Stash** · **Stash pop** (asks) | `git stash push --include-untracked` · `git stash pop` |
| Changes | the commit field (when something is staged), Enter | `git commit -m "<message>"` |
| Branches | a press on another branch | `git switch <branch>` |
| Branches | **✕** beside a branch merged into main and not ahead of its upstream · asks | `git branch -d <branch>`: git itself refuses a branch that is not merged |
| Branches | the new branch field, Enter | `git switch -c <name> --no-track origin/main` (from the remote's main, with no upstream; a name git would refuse is refused before anything runs) |

Network steps (fetch, pull, push) may take up to two minutes; the others 30 seconds. Git never prompts in the pane:
a push that needs a password fails with git's message, so use SSH keys or a credential helper.

### What git-status keeps

Only whether you want the pane shown and the language you picked, in the plugin's local storage in Claude Code.
What you typed in the commit and new branch fields stays for the session. Everything else is read from git each time.
