// A review belongs to one editor and one draft. Attempts are opaque identities
// supplied by the driver, never values from the server or the message text.
export const idle = Object.freeze({ phase: 'idle' });
const disposed = Object.freeze({ phase: 'disposed' });

export function isReview(state) {
  return state.phase === 'ready' || state.phase === 'countdown';
}

export function transition(state, event) {
  if (state === disposed) return state;
  if (event.type === 'dispose') return disposed;
  if (event.type === 'reset') return idle;
  if (event.type === 'start') {
    return state === idle
      ? { phase: 'loading', attempt: event.attempt, draft: event.draft }
      : state;
  }
  if (event.type === 'pause') {
    return state.phase === 'countdown' ? { ...state, phase: 'ready', seconds: 0 } : state;
  }
  if (event.type === 'send') {
    if (!isReview(state) && state.phase !== 'reformulating' && state.phase !== 'loading') return state;
    return { phase: 'sending', attempt: event.attempt, draft: state.draft,
      detail: state.detail, reviewed: isReview(state) };
  }
  if (state === idle || state.attempt !== event.attempt) return state;
  switch (event.type) {
    case 'loaded':
      return state.phase === 'loading' ? { ...state, phase: 'reformulating', detail: event.mode } : state;
    case 'proposal':
      if (state.phase !== 'reformulating') return state;
      return { ...state, phase: event.automatic ? 'countdown' : 'ready',
        detail: event.detail, seconds: event.automatic ? 5 : 0 };
    case 'tick':
      return state.phase === 'countdown' && state.seconds > 1
        ? { ...state, seconds: state.seconds - 1 } : state;
    case 'failed':
      if (state.phase === 'sending' && state.reviewed) {
        return { phase: 'ready', draft: state.draft, detail: state.detail, seconds: 0 };
      }
      return isReview(state) ? state : idle;
    case 'sent':
      return state.phase === 'sending' ? idle : state;
    default:
      return state;
  }
}
