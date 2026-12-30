let audio: HTMLAudioElement | null = null;
let ticket = 0;
// reuse audio on Repeat, so it does not spend the daily quota again
const cache = new Map<string, string>();

export function stopUrdu(): void {
  ticket++;
  audio?.pause();
  audio = null;
}

// Gemini returns raw 24 kHz 16 bit mono PCM, so add a WAV header before playing it
function toWav(base64: string): Blob {
  const pcm = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const head = new DataView(new ArrayBuffer(44));
  const text = (at: number, v: string) => [...v].forEach((c, i) => head.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); head.setUint32(4, 36 + pcm.length, true); text(8, 'WAVEfmt ');
  head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 1, true);
  head.setUint32(24, 24000, true); head.setUint32(28, 48000, true); head.setUint16(32, 2, true); head.setUint16(34, 16, true);
  text(36, 'data'); head.setUint32(40, pcm.length, true);
  return new Blob([head.buffer, pcm], { type: 'audio/wav' });
}

export async function speakUrdu(line: string, girl: boolean, rate: number, on: { start: () => void; progress: (part: number) => void; end: () => void; fail: (reason: string) => void }): Promise<void> {
  stopUrdu();
  const mine = ticket;
  try {
    const voice = girl ? 'Kore' : 'Puck';
    let sound = cache.get(voice + line);
    if (!sound) {
      const res = await fetch('/api/examiner', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'tts', text: line, voice }) });
      const data = await res.json();
      if (!res.ok || !data.audio) throw new Error(/quota|429/i.test(data.error) ? 'free daily or minute limit reached. Read the question and continue.' : data.error || 'no audio returned');
      sound = data.audio as string;
      cache.set(voice + line, sound);
    }
    if (mine !== ticket) return;
    const url = URL.createObjectURL(toWav(sound));
    const player = new Audio(url);
    audio = player;
    player.playbackRate = rate;
    player.onplay = on.start;
    player.ontimeupdate = () => on.progress(player.currentTime / player.duration);
    player.onpause = player.onended = () => { on.end(); URL.revokeObjectURL(url); };
    await player.play();
  } catch (error) {
    if (mine === ticket) on.fail((error as Error).message);
  }
}
