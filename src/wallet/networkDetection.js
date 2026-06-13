import { parseChainId } from './walletUtils';

export function isNetworkSwitch(previousChainId, nextChainId) {
  const previous = parseChainId(previousChainId);
  const next = parseChainId(nextChainId);

  if (previous == null || next == null) {
    return false;
  }

  return previous !== next;
}

export function detectNetworkSwitch(previousChainId, nextChainIdOrHex) {
  const nextChainId = parseChainId(nextChainIdOrHex);
  const previous = previousChainId == null ? null : Number(previousChainId);
  const next = nextChainId == null ? null : Number(nextChainId);

  const switched = isNetworkSwitch(previous, next);

  return {
    switched,
    previousChainId: previous,
    nextChainId: next,
  };
}

export function formatNetworkSwitchMessage(
  previousChainId,
  nextChainId,
  resolveNetworkName = (id) => (id == null ? 'Unknown' : `Chain ${id}`)
) {
  const previousName = resolveNetworkName(previousChainId);
  const nextName = resolveNetworkName(nextChainId);

  return `Network switched from ${previousName} to ${nextName}.`;
}
