/** Local compatibility status. CatHorizon execution does not require a remote account or entitlement. */
export type PrereleaseGateState = "disabled"
export interface PrereleaseStatusPayload {
  enforced: false
  channel: "stable"
  state: PrereleaseGateState
  authorized: true
  matchedRoles: string[]
  requiredRoles: string[]
  reason: string
  code: "local_execution"
}

export function isPrereleaseEnforced(): false {
  return false
}

export function isPrereleaseExecutionAllowed(): true {
  return true
}

export function getPrereleaseStatus(): PrereleaseStatusPayload {
  return {
    enforced: false,
    channel: "stable",
    state: "disabled",
    authorized: true,
    matchedRoles: [],
    requiredRoles: [],
    reason: "Execução local CatHorizon; nenhuma autorização remota foi solicitada ou emitida.",
    code: "local_execution",
  }
}

export async function verifyPrereleaseEntitlement(): Promise<PrereleaseStatusPayload> {
  return getPrereleaseStatus()
}

export function startPrereleaseWatchdog(): void {
  // No remote entitlement checks, host timers or process termination in the local product.
}
