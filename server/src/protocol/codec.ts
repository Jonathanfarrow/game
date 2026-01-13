import { encode, decode } from '@msgpack/msgpack'
import type { Envelope } from './messages'

export function encodeMsg<T>(env: Envelope<T>): Uint8Array {
  return encode(env)
}

export function decodeMsg<T = unknown>(data: ArrayBufferView | ArrayBuffer): Envelope<T> {
  // @msgpack/msgpack accepts ArrayBuffer or TypedArray
  return decode(data as any) as Envelope<T>
}

export function makeEnv<T>(t: number, p: T, seq: number, ack?: number): Envelope<T> {
  return { v: 1, t, p, seq, ack }
}


