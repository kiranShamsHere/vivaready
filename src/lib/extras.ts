export function speakingStats(text: string, delayMs: number, micMs: number): string {
  const words = text.split(/\s+/).filter(Boolean).length;
  const fillers = text.match(/\b(um+|uh+|like|basically|actually|you know)\b/gi)?.length ?? 0;
  const parts = [`${words} words`, `${fillers} filler words`];
  if (delayMs > 0) parts.push(`started after ${Math.round(delayMs / 1000)}s`);
  if (micMs > 3000) parts.push(`about ${Math.round(words / (micMs / 60000))} words per minute`);
  return parts.join(', ');
}

