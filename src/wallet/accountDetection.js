import { formatWalletAddress, normalizeWalletAddress } from './walletUtils';

export function isAccountSwitch(previousAddress, nextAddress) {
  const previous = previousAddress
    ? normalizeWalletAddress(previousAddress)
    : null;
  const next = nextAddress ? normalizeWalletAddress(nextAddress) : null;

  if (!previous || !next) {
    return false;
  }

  return previous !== next;
}

export function detectAccountSwitch(previousAddress, nextAddress) {
  const previous = previousAddress
    ? normalizeWalletAddress(previousAddress)
    : null;
  const next = nextAddress ? normalizeWalletAddress(nextAddress) : null;

  return {
    switched: isAccountSwitch(previous, next),
    previousAddress: previous,
    nextAddress: next,
  };
}

export function formatAccountSwitchMessage(
  previousAddress,
  nextAddress,
  formatAddress = formatWalletAddress
) {
  const previousLabel = previousAddress
    ? formatAddress(previousAddress)
    : 'Unknown';
  const nextLabel = nextAddress ? formatAddress(nextAddress) : 'Unknown';

  return `Account switched from ${previousLabel} to ${nextLabel}.`;
}
