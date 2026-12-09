import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeLocalAcoustics,
  encodeFloat32ToWav,
} from '../lib/pronunciationApi.ts';

test('encodeFloat32ToWav writes valid 16kHz 16-bit mono RIFF WAVE header and payload', () => {
  const samples = new Float32Array(1600); // 0.1s at 16kHz
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] = Math.sin((2 * Math.PI * 220 * i) / 16000) * 0.5;
  }

  const wav = encodeFloat32ToWav(samples, 16000);
  assert.equal(wav.byteLength, 44 + samples.length * 2);

  const ascii = (start: number, len: number) =>
    String.fromCharCode(...wav.slice(start, start + len));
  assert.equal(ascii(0, 4), 'RIFF');
  assert.equal(ascii(8, 4), 'WAVE');
  assert.equal(ascii(12, 4), 'fmt ');
  assert.equal(ascii(36, 4), 'data');

  const view = new DataView(wav.buffer);
  assert.equal(view.getUint16(20, true), 1); // PCM
  assert.equal(view.getUint16(22, true), 1); // mono
  assert.equal(view.getUint32(24, true), 16000); // 16kHz
  assert.equal(view.getUint16(34, true), 16); // 16-bit
});

test('analyzeLocalAcoustics scores clear voiced speech higher than silence', () => {
  const sr = 16000;
  const silent = new Float32Array(sr); // 1.0s silence
  const silentRes = analyzeLocalAcoustics(silent, sr, 0.8);
  assert.equal(silentRes.provider, 'local-acoustics');
  assert.ok(silentRes.overallScore < 50);

  // 0.8s voiced 180Hz sine matching 0.8s reference
  const voiced = new Float32Array(Math.floor(sr * 0.8));
  for (let i = 0; i < voiced.length; i += 1) {
    voiced[i] = Math.sin((2 * Math.PI * 180 * i) / sr) * 0.4;
  }
  const voicedRes = analyzeLocalAcoustics(voiced, sr, 0.8);
  assert.ok(voicedRes.overallScore >= 85);
  assert.ok((voicedRes.acousticMetrics?.voicedRatio ?? 0) >= 80);
});
