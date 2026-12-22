import { createSignal } from 'solid-js'

export interface NameRequest {
  readonly title: string
  readonly initial?: string
  readonly confirmText?: string
  readonly placeholder?: string
}

export interface ConfirmRequest {
  readonly title: string
  readonly message: string
  readonly confirmText?: string
  readonly danger?: boolean
}

export interface CompressRequest {
  readonly title: string
  readonly message: string
  readonly count?: number
  readonly limit?: number
  readonly size?: number
  readonly width?: number
  readonly height?: number
}

export type CompressDecision = 'compress' | 'original' | 'abort'

interface PendingName {
  readonly request: NameRequest
  readonly settle: (value: string | null) => void
}

interface PendingConfirm {
  readonly request: ConfirmRequest
  readonly settle: (value: boolean) => void
}

interface PendingCompress {
  readonly request: CompressRequest
  readonly settle: (value: CompressDecision) => void
}

const [nameState, setNameState] = createSignal<PendingName | null>(null)
const [confirmState, setConfirmState] = createSignal<PendingConfirm | null>(null)
const [compressState, setCompressState] = createSignal<PendingCompress | null>(null)

export const dialogs = {
  get name(): NameRequest | null {
    return nameState()?.request ?? null
  },
  get confirm(): ConfirmRequest | null {
    return confirmState()?.request ?? null
  },
  get compress(): CompressRequest | null {
    return compressState()?.request ?? null
  }
}

export function askName(request: NameRequest): Promise<string | null> {
  nameState()?.settle(null)
  return new Promise((resolve) => setNameState({ request, settle: resolve }))
}

export function resolveName(value: string | null): void {
  nameState()?.settle(value)
  setNameState(null)
}

export function askConfirm(request: ConfirmRequest): Promise<boolean> {
  confirmState()?.settle(false)
  return new Promise((resolve) => setConfirmState({ request, settle: resolve }))
}

export function resolveConfirm(value: boolean): void {
  confirmState()?.settle(value)
  setConfirmState(null)
}

export function askCompress(request: CompressRequest): Promise<CompressDecision> {
  compressState()?.settle('abort')
  return new Promise((resolve) => setCompressState({ request, settle: resolve }))
}

export function resolveCompress(value: CompressDecision): void {
  compressState()?.settle(value)
  setCompressState(null)
}
