import type { GeometryScriptParamValue } from '@fabrics/core'
import type { GeometryScriptCompileOutput } from '@fabrics/geometry-script'

export type GeometryScriptWorkerRequest = {
  id: number
  code: string
  params?: Record<string, GeometryScriptParamValue>
  inputs?: Record<string, unknown>
}

export type GeometryScriptWorkerResponse =
  | { id: number; ok: true; output: GeometryScriptCompileOutput }
  | { id: number; ok: false; error: string }
