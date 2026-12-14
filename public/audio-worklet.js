const frameLength = Math.round(sampleRate / 40 / 128) * 128;

class SpeechCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.samples = new Float32Array(frameLength);
    this.offset = 0;
    this.port.onmessage = ({ data }) => {
      if (data === 'flush') {
        this.send();
        this.port.postMessage({ flushed: true });
      }
    };
  }

  send() {
    if (!this.offset) return;
    const samples = this.offset === this.samples.length ? this.samples : this.samples.slice(0, this.offset);
    this.port.postMessage({ samples }, [samples.buffer]);
    this.samples = new Float32Array(frameLength);
    this.offset = 0;
  }

  process(inputs) {
    const [channel] = inputs[0] ?? [];
    if (!channel) return true;
    for (const sample of channel) {
      this.samples[this.offset++] = sample;
      if (this.offset === this.samples.length) this.send();
    }
    return true;
  }
}

registerProcessor('speech-capture', SpeechCapture);
