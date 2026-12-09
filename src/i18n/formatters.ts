// Dates, heures et listes de noms affichées à l'utilisateur, en français. Les mots viennent du
// catalogue (`t`) ; ces fonctions ne font que la mise en forme.
import { t } from './t'

const TIME: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' }

/** Date courte d'un commentaire : « 3 déc. 14:05 ». */
export function formatCommentDate(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', ...TIME })
}

/** Date d'une version : « 3 décembre 2026 à 14:05 ». */
export function formatVersionDate(iso: string): string {
  const date = new Date(iso)
  const day = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
  return t('history.dateAt', { day, time: date.toLocaleTimeString('fr-FR', TIME) })
}

/** Jour de l'historique à partir d'une clé `AAAA-MM-JJ` : « jeudi 3 décembre 2026 ». */
export function formatHistoryDay(key: string): string {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/** Heure : « 14:05 ». */
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('fr-FR', TIME)
}

/** Plage horaire : « 14:05 – 14:30 », ou une seule heure si elles sont égales. */
export function formatTimeRange(start: string, end: string): string {
  const from = formatTime(start)
  const to = formatTime(end)
  return from === to ? to : `${from} – ${to}`
}

/** Auteurs d'un groupe de versions : « Léa », « Léa et Marc », « Léa, Marc et 2 autres ». */
export function formatAuthors(names: readonly string[]): string {
  const unique = [...new Set(names)]
  if (unique.length <= 1) return unique.join('')
  if (unique.length === 2) return t('history.authorsTwo', { first: unique[0], second: unique[1] })
  return t('history.authorsMore', { names: unique.slice(0, 2).join(', '), count: unique.length - 2 })
}

/** Infobulle d'une épingle de commentaire. */
export function commentTooltip(
  author: string,
  body: string,
  replies: number,
  resolved: boolean,
  orphaned: boolean,
): string {
  const notes = [
    replies > 0 ? t('comments.tooltipReplies', { count: replies }) : '',
    resolved ? t('comments.tooltipResolved') : '',
    orphaned ? t('comments.tooltipOrphaned') : '',
  ].filter(Boolean)
  return `${author} : ${body}${notes.length > 0 ? `\n(${notes.join(' · ')})` : ''}`
}
