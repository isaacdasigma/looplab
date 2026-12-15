/* LoopLab WAV encoder: audio buffer to 16-bit PCM stereo WAV bytes. */
(function () {
  'use strict';
  const LL = (window.LL = window.LL || {});

  function encode(buffer) {
    const channels = Math.min(2, buffer.numberOfChannels || 1);
    const length = buffer.length;
    const sampleRate = buffer.sampleRate;
    const useChannels = 2;
    const bytesPerSample = 2;
    const dataSize = length * useChannels * bytesPerSample;
    const out = new ArrayBuffer(44 + dataSize);
    const view = new DataView(out);
    const writeStr = function (offset, str) {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);              // PCM
    view.setUint16(22, useChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * useChannels * bytesPerSample, true);
    view.setUint16(32, useChannels * bytesPerSample, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    const L = buffer.getChannelData(0);
    const R = channels > 1 ? buffer.getChannelData(1) : L;
    let offset = 44;
    for (let i = 0; i < length; i++) {
      let l = L[i]; if (l > 1) l = 1; else if (l < -1) l = -1;
      let r = R[i]; if (r > 1) r = 1; else if (r < -1) r = -1;
      view.setInt16(offset, l < 0 ? Math.round(l * 32768) : Math.round(l * 32767), true);
      view.setInt16(offset + 2, r < 0 ? Math.round(r * 32768) : Math.round(r * 32767), true);
      offset += 4;
    }
    return new Uint8Array(out);
  }

  LL.Wav = { encode: encode };
})();
