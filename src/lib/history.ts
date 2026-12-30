import type { HistoryTurn, VivaReport } from './types';

export interface Attempt { id: string; date: string; name: string; subject: string; report: VivaReport; turns: HistoryTurn[] }
const KEY = 'vr-history';

export function loadAttempts(): Attempt[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}
export function storeAttempts(list: Attempt[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 30))); } catch { /* storage full or blocked */ }
}

const esc = (v: unknown) => String(v).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);

export function exportAttempt(a: Attempt): void {
  const list = (title: string, items: string[]) => `<h3>${title}</h3><ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
  const html = `<!doctype html><meta charset="utf-8"><title>Viva report</title><body style="font:15px/1.6 system-ui;max-width:700px;margin:auto;padding:24px">
<h1>Viva report: ${esc(a.subject)}</h1><p>${esc(a.name || 'Student')} | ${esc(a.date)} | ${esc(a.report.overallScore)}/10</p><p>${esc(a.report.summary)}</p>
${list('Strong topics', a.report.strongTopics)}${list('Weak topics', a.report.weakTopics)}${list('Revise', a.report.revisions)}
<h2>Questions and answers</h2>${a.turns.map((t, i) => `<h3>${i + 1}. ${esc(t.question)}</h3><p><b>Your answer:</b> ${esc(t.answer)}</p><p><b>Score:</b> ${esc(t.score)}/10<br><b>Right:</b> ${esc(t.right)}<br><b>Missed:</b> ${esc(t.missed)}<br><b>Tip:</b> ${esc(t.tip)}${t.stats ? `<br><b>Speaking:</b> ${esc(t.stats)}` : ''}${t.model ? `<br><b>Model answer:</b> ${esc(t.model)}` : ''}</p>`).join('')}`;
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `viva-${a.subject.replace(/\W+/g, '-')}.html`;
  link.click();
  URL.revokeObjectURL(url);
}
