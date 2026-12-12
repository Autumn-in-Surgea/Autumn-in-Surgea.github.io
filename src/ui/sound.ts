let context: AudioContext | null = null;
// Two short resonances for wooden pieces, longer consonant notes for
// economical actions. No audio files, looping tracks or network access.
type Voice = [delay: number, hz: number, endHz: number, duration: number, amplitude: number];
const voices: Record<"click"|"move"|"attack"|"turn"|"research", Voice[]> = {
  click: [[0,620,455,.076,.046],[.004,1210,905,.054,.019]],
  move: [[0,485,726,.09,.043],[.06,690,746,.12,.024]],
  attack: [[0,188,76,.16,.078],[.011,320,103,.073,.042]],
  turn: [[0,392,392,.31,.047],[.067,523,523,.38,.039],[.128,784,784,.47,.03]],
  research: [[0,659,659,.23,.039],[.054,988,988,.28,.027],[.12,1319,1319,.32,.019]],
};

export function playSound(type: keyof typeof voices) {
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume().catch(() => {});
    const now = context.currentTime;
    for (const [delay,hz,endHz,duration,level] of voices[type]) {
      const oscillator = context.createOscillator(), envelope = context.createGain();
      const t = now + delay;
      oscillator.type = type === "attack" || type === "click" ? "triangle" : "sine";
      oscillator.frequency.setValueAtTime(hz,t);
      oscillator.frequency.exponentialRampToValueAtTime(endHz,t+duration*.6);
      envelope.gain.setValueAtTime(0,t);
      envelope.gain.linearRampToValueAtTime(level,t+.004);
      envelope.gain.exponentialRampToValueAtTime(.0001,t+duration);
      oscillator.connect(envelope).connect(context.destination);
      oscillator.start(t);
      oscillator.stop(t+duration);
    }
  } catch { /* Optional on devices that restrict audio. */ }
}
