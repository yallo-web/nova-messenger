import { CHUNK_SIZE_BYTES, computeTransferEta, validateFileTransferSize } from '../utils/novaCore';
import { ActiveTransfer } from '../types/nova';

export interface CompletedUploadResult {
  fileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  downloadUrl: string;
}

const controllers = new Map<string, AbortController>();
const pausedFlags = new Map<string, boolean>();
const cancelledFlags = new Map<string, boolean>();

export async function computeClientSha256(file: File): Promise<string> {
  // For files up to 50 MB, compute exact browser SHA-256 pre-check; larger files are verified on server stream assembly
  if (file.size > 50 * 1024 * 1024) {
    return '';
  }
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function startChunkedUpload(
  chatId: string,
  file: File,
  onProgress: (transfer: ActiveTransfer) => void,
  existingUploadId?: string
): Promise<CompletedUploadResult | null> {
  const sizeCheck = validateFileTransferSize(file.size);
  if (!sizeCheck.ok) {
    throw new Error('Размер файла превышает лимит 2 ГБ (2 147 483 648 байт) или файл пустой.');
  }

  let uploadId = existingUploadId || '';
  let uploadedChunksSet = new Set<number>();
  let totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_SIZE_BYTES));

  const state: ActiveTransfer = {
    uploadId: uploadId || 'pending',
    chatId,
    file,
    fileName: file.name,
    sizeBytes: file.size,
    mimeType: file.type || 'application/octet-stream',
    uploadedBytes: 0,
    uploadedChunks: 0,
    totalChunks,
    speedBps: 0,
    eta: '...',
    sha256: '',
    state: 'hashing',
  };
  onProgress({ ...state });

  const expectedSha256 = await computeClientSha256(file);
  state.sha256 = expectedSha256;

  if (!uploadId) {
    const initRes = await fetch('/api/files/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        expectedSha256: expectedSha256 || undefined,
      }),
    });
    if (!initRes.ok) {
      const errBody = await initRes.json().catch(() => ({}));
      throw new Error(errBody.error || 'Не удалось инициализировать передачу файла');
    }
    const initData = (await initRes.json()) as {
      uploadId: string;
      totalChunks: number;
    };
    uploadId = initData.uploadId;
    totalChunks = initData.totalChunks;
  } else {
    const statusRes = await fetch(`/api/files/status/${uploadId}`);
    if (statusRes.ok) {
      const statusData = (await statusRes.json()) as { uploadedChunks: number[]; totalChunks: number };
      uploadedChunksSet = new Set(statusData.uploadedChunks || []);
      totalChunks = statusData.totalChunks;
    }
  }

  state.uploadId = uploadId;
  state.totalChunks = totalChunks;
  state.state = 'uploading';
  pausedFlags.set(uploadId, false);
  cancelledFlags.set(uploadId, false);
  onProgress({ ...state });

  const startedAt = Date.now();
  let bytesSentThisRun = 0;

  for (let idx = 0; idx < totalChunks; idx++) {
    if (cancelledFlags.get(uploadId)) {
      await fetch(`/api/files/upload/${uploadId}`, { method: 'DELETE' }).catch(() => {});
      state.state = 'cancelled';
      onProgress({ ...state });
      return null;
    }

    while (pausedFlags.get(uploadId)) {
      state.state = 'paused';
      onProgress({ ...state });
      await new Promise((r) => setTimeout(r, 250));
      if (cancelledFlags.get(uploadId)) {
        await fetch(`/api/files/upload/${uploadId}`, { method: 'DELETE' }).catch(() => {});
        state.state = 'cancelled';
        onProgress({ ...state });
        return null;
      }
    }

    if (uploadedChunksSet.has(idx)) {
      state.uploadedChunks += 1;
      state.uploadedBytes = Math.min(file.size, state.uploadedChunks * CHUNK_SIZE_BYTES);
      continue;
    }

    state.state = 'uploading';
    const start = idx * CHUNK_SIZE_BYTES;
    const end = Math.min(file.size, start + CHUNK_SIZE_BYTES);
    const slice = file.slice(start, end);
    const ctrl = new AbortController();
    controllers.set(uploadId, ctrl);

    const res = await fetch(`/api/files/chunk/${uploadId}/${idx}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: slice,
      signal: ctrl.signal,
    });

    if (!res.ok) {
      throw new Error(`Ошибка передачи фрагмента ${idx + 1}/${totalChunks}`);
    }

    uploadedChunksSet.add(idx);
    bytesSentThisRun += end - start;
    const elapsedSec = Math.max(0.1, (Date.now() - startedAt) / 1000);
    const speedBps = bytesSentThisRun / elapsedSec;

    state.uploadedChunks = uploadedChunksSet.size;
    state.uploadedBytes = Math.min(file.size, state.uploadedChunks * CHUNK_SIZE_BYTES);
    state.speedBps = speedBps;
    state.eta = computeTransferEta(state.uploadedBytes, file.size, speedBps);
    onProgress({ ...state });
  }

  const completeRes = await fetch(`/api/files/complete/${uploadId}`, { method: 'POST' });
  if (!completeRes.ok) {
    const errBody = await completeRes.json().catch(() => ({}));
    throw new Error(errBody.error || 'Ошибка сборки файла на сервере');
  }
  const result = (await completeRes.json()) as CompletedUploadResult;
  state.sha256 = result.sha256;
  state.uploadedBytes = file.size;
  state.state = 'completed';
  state.eta = '0 с';
  onProgress({ ...state });

  return result;
}

export function pauseUpload(uploadId: string): void {
  pausedFlags.set(uploadId, true);
}

export function resumeUpload(uploadId: string): void {
  pausedFlags.set(uploadId, false);
}

export function cancelUpload(uploadId: string): void {
  cancelledFlags.set(uploadId, true);
  controllers.get(uploadId)?.abort();
}
