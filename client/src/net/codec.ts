import { encode, decode } from '@msgpack/msgpack'
import type { Envelope, LegacyEnvelope } from './protocol'

export function encodeMsg<T>(env: Envelope<T> | LegacyEnvelope<T>): Uint8Array {
  return encode(env)
}

export function decodeMsg<T = unknown>(data: ArrayBuffer | ArrayBufferView | Uint8Array): Envelope<T> {
  // @msgpack/msgpack decode() handles Uint8Array and ArrayBuffer correctly.
  // We do not need manual view manipulation which risks Offset errors.
  return decode(data as any) as Envelope<T>
}

// New envelope format for Go server
export function makeEnv<T>(type: string, payload: T, seq?: number): Envelope<T> {
  const env: Envelope<T> = { type, payload }
  if (seq !== undefined) env.seq = seq
  return env
}

// Legacy envelope format (for backward compatibility)
export function makeLegacyEnv<T>(t: number, p: T, seq: number, ack?: number): LegacyEnvelope<T> {
  return { v: 1, t, p, seq, ack }
}
