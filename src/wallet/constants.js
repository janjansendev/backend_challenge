export const WALLET_STORAGE_KEY = 'yootribe_metamask_wallet';
export const WALLET_DISCONNECTED_KEY = 'yootribe_wallet_manual_disconnect';

export const WALLET_STATUS = {
  DISCONNECTED: 'disconnected',
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  ERROR: 'error',
};

export const WALLET_ERROR_CODES = {
  NOT_INSTALLED: 'NOT_INSTALLED',
  USER_REJECTED: 'USER_REJECTED',
  INVALID_ADDRESS: 'INVALID_ADDRESS',
  NO_ACCOUNTS: 'NO_ACCOUNTS',
  UNSUPPORTED_CHAIN: 'UNSUPPORTED_CHAIN',
  NETWORK_SWITCH_FAILED: 'NETWORK_SWITCH_FAILED',
  UNKNOWN: 'UNKNOWN',
};

export const WALLET_ERROR_MESSAGES = {
  [WALLET_ERROR_CODES.NOT_INSTALLED]:
    'MetaMask extension is not installed. Please install MetaMask to connect your wallet.',
  [WALLET_ERROR_CODES.USER_REJECTED]:
    'Connection request was rejected. Please approve the request in MetaMask to continue.',
  [WALLET_ERROR_CODES.INVALID_ADDRESS]:
    'The wallet address received is not a valid Ethereum address.',
  [WALLET_ERROR_CODES.NO_ACCOUNTS]:
    'No accounts were returned from MetaMask.',
  [WALLET_ERROR_CODES.UNSUPPORTED_CHAIN]:
    'This network is not supported for switching.',
  [WALLET_ERROR_CODES.NETWORK_SWITCH_FAILED]:
    'Failed to switch network in MetaMask.',
  [WALLET_ERROR_CODES.UNKNOWN]:
    'An unexpected error occurred while connecting to MetaMask.',
};

/** MetaMask / EIP-1193 error code for user rejection */
export const EIP1193_USER_REJECTED = 4001;
