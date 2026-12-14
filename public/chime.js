let context;

export function prepareChime() {
  try {
    context ??= new AudioContext();
    if (context.state !== 'running') void context.resume().catch(() => {});
  } catch {
    // The full-screen alert still works when audio output is unavailable.
  }
}

export function playChime() {
  if (context?.state !== 'running') return;
  const start = context.currentTime;
  const notes = [880, 1174.66, 1567.98];

  notes.forEach((frequency, index) => {
    const time = start + index * .062;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    envelope.gain.setValueAtTime(.001, time);
    envelope.gain.exponentialRampToValueAtTime(.17, time + .009);
    envelope.gain.exponentialRampToValueAtTime(.001, time + .26);
    oscillator.connect(envelope).connect(context.destination);
    oscillator.start(time);
    oscillator.stop(time + .27);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
  });
}
