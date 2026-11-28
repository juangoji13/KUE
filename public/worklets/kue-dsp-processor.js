class KueDspProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._frameCount = 0;
  }

  process(inputs, outputs) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || input.length === 0 || !output || output.length === 0) {
      return true;
    }

    let peak = 0;
    let sumSq = 0;
    let sampleCount = 0;

    for (let ch = 0; ch < output.length; ch++) {
      const inCh = input[ch] || input[0];
      const outCh = output[ch];
      for (let i = 0; i < outCh.length; i++) {
        // Soft-clipping master limiter (prevents harsh digital clipping)
        const s = inCh ? inCh[i] : 0;
        const limited = Math.tanh(s * 0.95);
        outCh[i] = limited;

        const abs = Math.abs(limited);
        if (abs > peak) peak = abs;
        sumSq += limited * limited;
        sampleCount++;
      }
    }

    this._frameCount++;
    if (this._frameCount % 3 === 0 && sampleCount > 0) {
      const rms = Math.sqrt(sumSq / sampleCount);
      this.port.postMessage({ peak, rms, clipping: peak >= 0.94 });
    }

    return true;
  }
}

registerProcessor('kue-dsp-processor', KueDspProcessor);
