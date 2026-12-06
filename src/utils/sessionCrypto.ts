import type {
  EobLineItem,
  GfeAssessment,
  InsurancePlanDetails,
  InsuredAppealAssessment,
  LineItem,
  RightsChecklistState,
  UserPath,
} from '../types/bill';

export interface EncryptedSessionBundle {
  format: 'bill-right-encrypted-session-v1' | 'bill-right-encrypted-session-v2';
  algorithm: 'AES-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  saltBase64: string;
  ivBase64: string;
  ciphertextBase64: string;
  exportedAt: string;
}

export interface PlainSessionPayload {
  userPath?: UserPath;
  items: LineItem[];
  eobItems?: EobLineItem[];
  planDetails?: InsurancePlanDetails;
  assessment: GfeAssessment;
  insuredAppeal?: InsuredAppealAssessment;
  checklistState: RightsChecklistState;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(password: string, saltBytes: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  const saltBuffer = new Uint8Array(saltBytes).buffer;

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: 150_000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts the active Bill Right session (Path A & Path B) locally in the browser using Web Crypto AES-GCM.
 * No plaintext PHI, EOB, or GFE data is ever written to disk.
 */
export async function encryptSessionWithPassword(
  payload: PlainSessionPayload,
  password: string
): Promise<EncryptedSessionBundle> {
  if (!password || password.length < 6) {
    throw new Error('Choose a password of at least 6 characters to protect your backup.');
  }

  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt);

  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const cipherBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: new Uint8Array(iv).buffer },
    key,
    plaintext
  );

  return {
    format: 'bill-right-encrypted-session-v2',
    algorithm: 'AES-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: 150_000,
    saltBase64: toBase64(salt),
    ivBase64: toBase64(iv),
    ciphertextBase64: toBase64(new Uint8Array(cipherBuffer)),
    exportedAt: new Date().toISOString(),
  };
}

/**
 * Decrypts a previously exported .billright.enc.json file (v1 or v2) locally in the browser.
 */
export async function decryptSessionWithPassword(
  bundle: EncryptedSessionBundle,
  password: string
): Promise<PlainSessionPayload> {
  if (
    bundle?.format !== 'bill-right-encrypted-session-v1' &&
    bundle?.format !== 'bill-right-encrypted-session-v2'
  ) {
    throw new Error('This file is not a valid Bill Right encrypted backup.');
  }

  const salt = fromBase64(bundle.saltBase64);
  const iv = fromBase64(bundle.ivBase64);
  const ciphertext = fromBase64(bundle.ciphertextBase64);

  const key = await deriveAesKey(password, salt);

  try {
    const plainBuffer = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(iv).buffer },
      key,
      new Uint8Array(ciphertext).buffer
    );
    const decoded = JSON.parse(new TextDecoder().decode(plainBuffer));
    if (!Array.isArray(decoded.items) || !decoded.assessment || !decoded.checklistState) {
      throw new Error('Corrupted session backup structure.');
    }
    return decoded as PlainSessionPayload;
  } catch {
    throw new Error('Incorrect password or corrupted encrypted backup file.');
  }
}
