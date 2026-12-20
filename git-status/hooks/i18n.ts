import type { ChangeArea, Lang, WarningKind } from '../types'

/**
 * Every word the pane and `/git-status` show, in each language the pane speaks. English is the
 * default; the person picks another with the EN / RU / UZ control or `/git-status lang ru`.
 * `{n}` is a count, `{b}` a branch, `{x}` anything else.
 */

export const LANGS = ['en', 'ru', 'uz'] as const satisfies readonly Lang[]
export const DEFAULT_LANG: Lang = 'en'
export const LANG_KEY = 'lang'

export const isLang = (v: unknown): v is Lang => typeof v === 'string' && (LANGS as readonly string[]).includes(v)
export const asLang = (v: unknown): Lang => (isLang(v) ? v : DEFAULT_LANG)

export type Dict = {
  name: string
  title: string
  command: string
  paneShown: string
  paneHidden: string
  langSet: string
  usage: string
  refreshed: string
  refresh: string
  notRepo: string
  notRepoHint: string
  reading: string
  failed: string
  updated: string
  justNow: string
  /** Ago: seconds, minutes, hours, days, as suffixes. */
  ago: { s: string; m: string; h: string; d: string }

  // the branch card
  branch: string
  detached: string
  upstream: string
  noUpstream: string
  inSync: string
  ahead: string
  behind: string
  lastCommit: string
  stashes: string
  mainIs: string

  // the changes card
  changes: string
  clean: string
  area: Record<ChangeArea, string>
  more: string
  showDiff: string
  hideDiff: string
  diffCut: string
  noDiff: string

  // the branches card
  branches: string
  current: string
  merged: string
  notMerged: string
  gone: string
  unpushed: string
  notInMain: string
  noUnpushed: string
  moreBranches: string

  // the warnings card
  warnings: string
  warning: Record<WarningKind, string>
}

const en: Dict = {
  name: 'English',
  title: 'Git',
  command: 'Show or hide the git status pane; lang en|ru|uz; refresh',
  paneShown: 'Git pane shown.',
  paneHidden: 'Git pane hidden.',
  langSet: 'The git pane speaks English now.',
  usage: 'Usage: /git-status [lang en|ru|uz | refresh]',
  refreshed: 'Git status read again.',
  refresh: 'Refresh',
  notRepo: 'Not a git repository',
  notRepoHint: 'The session runs in a folder git does not track.',
  reading: 'Reading git…',
  failed: 'Git failed: {x}',
  updated: 'Updated {x}',
  justNow: 'just now',
  ago: { s: 's ago', m: 'm ago', h: 'h ago', d: 'd ago' },

  branch: 'Branch',
  detached: 'Detached HEAD',
  upstream: 'Upstream',
  noUpstream: 'none',
  inSync: 'in sync',
  ahead: '{n} to push',
  behind: '{n} to pull',
  lastCommit: 'Last commit',
  stashes: 'Stashes',
  mainIs: 'Main branch',

  changes: 'Changes',
  clean: 'Working tree clean',
  area: { staged: 'Staged', unstaged: 'Not staged', untracked: 'Untracked', conflict: 'Conflicts' },
  more: '+{n} more',
  showDiff: 'Show the diff of',
  hideDiff: 'Hide the diff of',
  diffCut: 'Cut at {n} lines',
  noDiff: 'No textual diff',

  branches: 'Branches',
  current: 'current',
  merged: 'merged',
  notMerged: '{n} not in {b}',
  gone: 'upstream gone',
  unpushed: 'Not pushed',
  notInMain: 'Not in {b}',
  noUnpushed: 'Everything is pushed',
  moreBranches: '+{n} more branches',

  warnings: 'Warnings',
  warning: {
    onProtected: 'Work goes straight into {x}: make a branch first',
    dirty: '{n} uncommitted changes',
    tracksMain: 'The branch tracks {x}: a push would go there',
    conflicts: '{n} files in conflict',
    detached: 'HEAD is detached at {x}',
    behind: '{n} commits to pull from upstream',
    operation: 'A {x} is in progress',
    goneUpstream: 'Upstream {x} is gone from the remote',
    noUpstream: '{n} commits on a branch with no upstream yet',
  },
}

const ru: Dict = {
  name: 'Русский',
  title: 'Git',
  command: 'Показать или скрыть панель git; lang en|ru|uz; refresh',
  paneShown: 'Панель git показана.',
  paneHidden: 'Панель git скрыта.',
  langSet: 'Панель git теперь говорит по-русски.',
  usage: 'Использование: /git-status [lang en|ru|uz | refresh]',
  refreshed: 'Статус git прочитан заново.',
  refresh: 'Обновить',
  notRepo: 'Не git-репозиторий',
  notRepoHint: 'Сессия идёт в папке, которую git не отслеживает.',
  reading: 'Читаю git…',
  failed: 'Ошибка git: {x}',
  updated: 'Обновлено {x}',
  justNow: 'только что',
  ago: { s: ' с назад', m: ' мин назад', h: ' ч назад', d: ' дн назад' },

  branch: 'Ветка',
  detached: 'HEAD отсоединён',
  upstream: 'Upstream',
  noUpstream: 'нет',
  inSync: 'совпадает',
  ahead: 'к push: {n}',
  behind: 'к pull: {n}',
  lastCommit: 'Последний коммит',
  stashes: 'Stash',
  mainIs: 'Основная ветка',

  changes: 'Изменения',
  clean: 'Рабочее дерево чистое',
  area: { staged: 'В индексе', unstaged: 'Не в индексе', untracked: 'Неотслеживаемые', conflict: 'Конфликты' },
  more: 'ещё {n}',
  showDiff: 'Показать diff файла',
  hideDiff: 'Скрыть diff файла',
  diffCut: 'Обрезано на {n} строках',
  noDiff: 'Текстового diff нет',

  branches: 'Ветки',
  current: 'текущая',
  merged: 'смержена',
  notMerged: '{n} нет в {b}',
  gone: 'upstream удалён',
  unpushed: 'Не запушено',
  notInMain: 'Нет в {b}',
  noUnpushed: 'Всё запушено',
  moreBranches: 'ещё веток: {n}',

  warnings: 'Предупреждения',
  warning: {
    onProtected: 'Работа идёт прямо в {x}: сначала заведите ветку',
    dirty: 'Незакоммиченных изменений: {n}',
    tracksMain: 'Ветка отслеживает {x}: push уйдёт туда',
    conflicts: 'Файлов в конфликте: {n}',
    detached: 'HEAD отсоединён на {x}',
    behind: 'Коммитов к pull из upstream: {n}',
    operation: 'Идёт {x}',
    goneUpstream: 'Upstream {x} удалён на сервере',
    noUpstream: 'Коммитов в ветке без upstream: {n}',
  },
}

const uz: Dict = {
  name: 'Oʻzbekcha',
  title: 'Git',
  command: 'Git panelini koʻrsatish yoki yashirish; lang en|ru|uz; refresh',
  paneShown: 'Git paneli koʻrsatildi.',
  paneHidden: 'Git paneli yashirildi.',
  langSet: 'Git paneli endi oʻzbekcha gapiradi.',
  usage: 'Foydalanish: /git-status [lang en|ru|uz | refresh]',
  refreshed: 'Git holati qayta oʻqildi.',
  refresh: 'Yangilash',
  notRepo: 'Git repozitoriy emas',
  notRepoHint: 'Sessiya git kuzatmaydigan papkada ishlayapti.',
  reading: 'Git oʻqilmoqda…',
  failed: 'Git xatosi: {x}',
  updated: 'Yangilandi: {x}',
  justNow: 'hozirgina',
  ago: { s: ' s oldin', m: ' daq oldin', h: ' soat oldin', d: ' kun oldin' },

  branch: 'Tarmoq',
  detached: 'HEAD ajratilgan',
  upstream: 'Upstream',
  noUpstream: 'yoʻq',
  inSync: 'mos',
  ahead: '{n} ta push uchun',
  behind: '{n} ta pull uchun',
  lastCommit: 'Oxirgi commit',
  stashes: 'Stash',
  mainIs: 'Asosiy tarmoq',

  changes: 'Oʻzgarishlar',
  clean: 'Ishchi daraxt toza',
  area: { staged: 'Indeksda', unstaged: 'Indeksda emas', untracked: 'Kuzatilmagan', conflict: 'Ziddiyatlar' },
  more: 'yana {n}',
  showDiff: 'Fayl diffini koʻrsatish',
  hideDiff: 'Fayl diffini yashirish',
  diffCut: '{n} qatorda kesildi',
  noDiff: 'Matnli diff yoʻq',

  branches: 'Tarmoqlar',
  current: 'joriy',
  merged: 'birlashtirilgan',
  notMerged: '{b} da {n} ta yoʻq',
  gone: 'upstream oʻchirilgan',
  unpushed: 'Push qilinmagan',
  notInMain: '{b} da yoʻq',
  noUnpushed: 'Hammasi push qilingan',
  moreBranches: 'yana {n} ta tarmoq',

  warnings: 'Ogohlantirishlar',
  warning: {
    onProtected: 'Ish toʻgʻridan-toʻgʻri {x} ga ketmoqda: avval tarmoq oching',
    dirty: 'Commit qilinmagan oʻzgarishlar: {n}',
    tracksMain: 'Tarmoq {x} ni kuzatadi: push oʻsha yerga ketadi',
    conflicts: 'Ziddiyatdagi fayllar: {n}',
    detached: 'HEAD {x} da ajratilgan',
    behind: 'Upstreamdan pull uchun commitlar: {n}',
    operation: '{x} davom etmoqda',
    goneUpstream: 'Upstream {x} serverda oʻchirilgan',
    noUpstream: 'Upstreamsiz tarmoqdagi commitlar: {n}',
  },
}

export const DICTS: Record<Lang, Dict> = { en, ru, uz }

/** Puts values into a line's `{k}` places. */
export const fill = (text: string, vars: Record<string, string | number | undefined>) =>
  text.replace(/\{(\w+)\}/g, (all, k: string) => (vars[k] !== undefined ? String(vars[k]) : all))

/** How long ago, short. */
export function agoText(d: Dict, ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 5) return d.justNow
  if (s < 60) return `${s}${d.ago.s}`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}${d.ago.m}`
  const h = Math.floor(m / 60)
  if (h < 48) return `${h}${d.ago.h}`
  return `${Math.floor(h / 24)}${d.ago.d}`
}
