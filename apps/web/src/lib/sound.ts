/** Small sounds, made when they are needed. There are no sound files. */
let context: AudioContext | undefined;
let silent = localStorage.getItem('silent') === 'yes';

export const isSilent = () => silent;
export function setSilent(value: boolean) {
  silent = value;
  localStorage.setItem('silent', value ? 'yes' : 'no');
}

const NOTES = {
  jump: [[300, 620, 0.13, 0]],
  coin: [
    [880, 880, 0.07, 0],
    [1320, 1320, 0.16, 0.07],
  ],
  spring: [[180, 900, 0.25, 0]],
  dead: [[340, 70, 0.35, 0]],
  won: [
    [523, 523, 0.14, 0],
    [659, 659, 0.14, 0.12],
    [784, 784, 0.14, 0.24],
    [1047, 1047, 0.4, 0.36],
  ],
} as const;

export function sound(name: keyof typeof NOTES) {
  if (silent) return;
  try {
    context ??= new AudioContext();
    // Browsers only allow sound after somebody touched the page.
    if (context.state === 'suspended') context.resume();
    for (const [from, to, long, wait] of NOTES[name]) {
      const start = context.currentTime + wait;
      const tone = context.createOscillator();
      const volume = context.createGain();
      tone.type = 'triangle';
      tone.frequency.setValueAtTime(from, start);
      tone.frequency.exponentialRampToValueAtTime(to, start + long);
      volume.gain.setValueAtTime(0.16, start);
      volume.gain.exponentialRampToValueAtTime(0.001, start + long);
      tone.connect(volume).connect(context.destination);
      tone.start(start);
      tone.stop(start + long);
    }
  } catch {
    // Without sound it is still a game.
  }
}
