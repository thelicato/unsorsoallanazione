const modelUrl = new URL('./models/italian.tar.gz', import.meta.url);
const audioWorkletUrl = new URL('./audio-worklet.js', import.meta.url);
let pendingModel;

export class ListeningError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

export function loadModel() {
  pendingModel ??= (async () => {
    const available = await fetch(modelUrl, { method: 'HEAD' });
    if (!available.ok) throw new ListeningError('missing-model');
    await import('./vosk.js');
    const model = new globalThis.Vosk.Model(modelUrl.href, -2);

    try {
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new ListeningError('model-error')), 45000);
        const settle = (callback) => (value) => {
          clearTimeout(timeout);
          callback(value);
        };
        const fail = settle(() => reject(new ListeningError('model-error')));
        model.on('load', ({ result }) => result ? settle(resolve)() : fail());
        model.on('error', fail);
      });
      return model;
    } catch (error) {
      model.terminate();
      throw error;
    }
  })().catch((error) => {
    pendingModel = undefined;
    throw error;
  });
  return pendingModel;
}

function requestAudio(source) {
  if (source === 'microphone') {
    if (!navigator.mediaDevices?.getUserMedia) throw new ListeningError('missing-microphone-api');
    return navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false },
      video: false,
    });
  }

  if (!navigator.mediaDevices?.getDisplayMedia) throw new ListeningError('missing-device-api');
  return navigator.mediaDevices.getDisplayMedia({
    video: true,
    audio: true,
    systemAudio: 'include',
    selfBrowserSurface: 'exclude',
    preferCurrentTab: false,
  });
}

function getLevel(samples) {
  const sum = samples.reduce((total, sample) => total + sample * sample, 0);
  return Math.min(1, Math.sqrt(sum / samples.length) * 7);
}

export async function listen(source, { signal, onStage, onLevel, onResult, onEnd }) {
  let stream;
  let context;
  let capture;
  let recognizer;
  let finishResult;
  let finishCapture;
  let pendingChunks = 0;
  let closing = false;

  function stopTracks() {
    stream?.getTracks().forEach((track) => track.stop());
  }

  function flush() {
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, 600);
      finishCapture = () => {
        clearTimeout(timer);
        resolve();
      };
      capture.port.postMessage('flush');
    });
  }

  async function close(finalize) {
    if (closing) return;
    closing = true;
    stopTracks();
    if (finalize && recognizer) {
      await flush();
      capture.port.close();
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, 1800);
        finishResult = () => {
          clearTimeout(timer);
          resolve();
        };
        recognizer.retrieveFinalResult();
      });
    }
    capture?.port.close();
    capture?.disconnect();
    recognizer?.remove();
    if (context && context.state !== 'closed') await context.close();
  }

  signal.addEventListener('abort', () => { void close(false); }, { once: true });
  try {
    stream = await requestAudio(source);
    if (signal.aborted) {
      stopTracks();
      signal.throwIfAborted();
    }
    const [audio] = stream.getAudioTracks();
    if (!audio) throw new ListeningError('missing-audio-track');
    for (const track of stream.getTracks()) {
      track.addEventListener('ended', onEnd, { once: true, signal });
    }
    onStage('loading-model');
    const audioStream = new MediaStream([audio]);
    let input;
    try {
      context = new AudioContext({ sampleRate: 16000, latencyHint: 'interactive' });
      input = context.createMediaStreamSource(audioStream);
    } catch {
      if (context) await context.close();
      signal.throwIfAborted();
      context = new AudioContext({ latencyHint: 'interactive' });
      input = context.createMediaStreamSource(audioStream);
    }
    const [model] = await Promise.all([
      loadModel(),
      context.audioWorklet.addModule(audioWorkletUrl),
      context.resume(),
    ]);
    signal.throwIfAborted();
    if (audio.readyState === 'ended') throw new ListeningError('source-ended');

    recognizer = new model.KaldiRecognizer(context.sampleRate);
    recognizer.on('partialresult', ({ result }) => {
      if (pendingChunks > 0) pendingChunks -= 1;
      if (!closing) onResult(result.partial, false);
    });
    recognizer.on('result', ({ result }) => {
      if (!signal.aborted) onResult(result.text, true);
      if (pendingChunks > 0) {
        pendingChunks -= 1;
      } else {
        finishResult?.();
      }
    });
    recognizer.on('error', () => onEnd(new ListeningError('model-error')));
    capture = new AudioWorkletNode(context, 'speech-capture', {
      channelCount: 1,
      channelCountMode: 'explicit',
    });
    capture.onprocessorerror = () => onEnd(new ListeningError('processing-error'));
    capture.port.onmessage = ({ data }) => {
      if (data.flushed) {
        finishCapture?.();
      } else {
        pendingChunks += 1;
        recognizer.acceptWaveformFloat(data.samples, context.sampleRate);
        if (!closing) onLevel(getLevel(data.samples));
      }
    };
    input.connect(capture).connect(context.destination);
    return () => close(true);
  } catch (error) {
    await close(false);
    throw error;
  }
}
