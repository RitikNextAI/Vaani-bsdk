import { Mp3Encoder } from "@breezystack/lamejs";

interface WavInfo {
  channels: number;
  sampleRate: number;
  bitsPerSample: number;
  pcmBytes: Uint8Array;
}

function parseWavBuffer(buffer: ArrayBuffer): WavInfo {
  const view = new DataView(buffer);
  const channels = view.getUint16(22, true) || 1;
  const sampleRate = view.getUint32(24, true) || 24000;
  const bitsPerSample = view.getUint16(34, true) || 16;

  // Locate 'data' chunk dynamically after byte 12 (fallback to offset 44)
  let offset = 12;
  let dataOffset = 44;
  let dataSize = buffer.byteLength - 44;

  while (offset + 8 <= buffer.byteLength) {
    const chunkId = String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3)
    );
    const chunkSize = view.getUint32(offset + 4, true);
    if (chunkId === "data") {
      dataOffset = offset + 8;
      dataSize = Math.min(chunkSize, buffer.byteLength - dataOffset);
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }

  return {
    channels,
    sampleRate,
    bitsPerSample,
    pcmBytes: new Uint8Array(buffer, dataOffset, Math.max(0, dataSize)),
  };
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.includes(",") ? base64.split(",")[1] : base64;
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function createWavObjectUrl(base64: string, mimeType = "audio/wav"): string {
  const bytes = base64ToUint8Array(base64);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mimeType });
  return URL.createObjectURL(blob);
}

export async function convertAudioUrlToMp3Blob(audioUrl: string): Promise<Blob> {
  const response = await fetch(audioUrl);
  const arrayBuffer = await response.arrayBuffer();
  const { channels, sampleRate, pcmBytes } = parseWavBuffer(arrayBuffer);

  // Convert aligned 16-bit LE PCM bytes to Int16Array
  const sampleCount = Math.floor(pcmBytes.byteLength / 2);
  const samples = new Int16Array(sampleCount);
  const dataView = new DataView(
    pcmBytes.buffer,
    pcmBytes.byteOffset,
    sampleCount * 2
  );
  for (let i = 0; i < sampleCount; i += 1) {
    samples[i] = dataView.getInt16(i * 2, true);
  }

  const encoder = new Mp3Encoder(channels === 2 ? 2 : 1, sampleRate, 128);
  const mp3Chunks: BlobPart[] = [];
  const blockSize = 1152;

  if (channels === 2) {
    const left = new Int16Array(Math.floor(samples.length / 2));
    const right = new Int16Array(Math.floor(samples.length / 2));
    for (let i = 0, j = 0; i + 1 < samples.length; i += 2, j += 1) {
      left[j] = samples[i];
      right[j] = samples[i + 1];
    }
    for (let i = 0; i < left.length; i += blockSize) {
      const encoded = encoder.encodeBuffer(
        left.subarray(i, i + blockSize),
        right.subarray(i, i + blockSize)
      );
      if (encoded.length > 0) {
        mp3Chunks.push(new Uint8Array(encoded));
      }
    }
  } else {
    for (let i = 0; i < samples.length; i += blockSize) {
      const encoded = encoder.encodeBuffer(samples.subarray(i, i + blockSize));
      if (encoded.length > 0) {
        mp3Chunks.push(new Uint8Array(encoded));
      }
    }
  }

  const flushed = encoder.flush();
  if (flushed.length > 0) {
    mp3Chunks.push(new Uint8Array(flushed));
  }

  return new Blob(mp3Chunks, { type: "audio/mpeg" });
}

export function triggerBlobDownload(blobOrUrl: Blob | string, filename: string) {
  const url =
    typeof blobOrUrl === "string" ? blobOrUrl : URL.createObjectURL(blobOrUrl);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (typeof blobOrUrl !== "string") {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
