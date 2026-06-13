import {
  EIP1193_USER_REJECTED,
  WALLET_ERROR_CODES,
  WALLET_STORAGE_KEY,
} from './constants';
import {
  WalletError,
  clearPersistedWalletState,
  formatWalletAddress,
  getMetaMaskProvider,
  isManuallyDisconnected,
  isMetaMaskInstalled,
  loadPersistedWalletState,
  mapProviderError,
  markWalletManuallyDisconnected,
  normalizeWalletAddress,
  parseChainId,
  persistWalletState,
  validateWalletAddress,
} from './walletUtils';

const VALID_ADDRESS = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
const VALID_ADDRESS_LOWER = VALID_ADDRESS.toLowerCase();
const SECOND_ADDRESS = '0x8ba1f109551bD432803012645Ac136ddd64DBA72';

describe('walletUtils', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    delete window.ethereum;
  });

  describe('validateWalletAddress', () => {
    it('returns true for valid Ethereum addresses', () => {
      expect(validateWalletAddress(VALID_ADDRESS)).toBe(true);
      expect(validateWalletAddress(VALID_ADDRESS_LOWER)).toBe(true);
    });

    it('returns false for invalid addresses', () => {
      expect(validateWalletAddress('not-an-address')).toBe(false);
      expect(validateWalletAddress('0x123')).toBe(false);
      expect(validateWalletAddress('')).toBe(false);
      expect(validateWalletAddress(null)).toBe(false);
    });
  });

  describe('normalizeWalletAddress', () => {
    it('returns checksummed address for valid input', () => {
      expect(normalizeWalletAddress(VALID_ADDRESS_LOWER)).toBe(VALID_ADDRESS);
    });

    it('throws WalletError for invalid address', () => {
      expect(() => normalizeWalletAddress('invalid')).toThrow(WalletError);

      try {
        normalizeWalletAddress('invalid');
      } catch (error) {
        expect(error.code).toBe(WALLET_ERROR_CODES.INVALID_ADDRESS);
      }
    });
  });

  describe('formatWalletAddress', () => {
    it('formats address in short form by default', () => {
      expect(formatWalletAddress(VALID_ADDRESS)).toBe('0xd8dA...6045');
    });

    it('returns full checksummed address when short is false', () => {
      expect(formatWalletAddress(VALID_ADDRESS, false)).toBe(VALID_ADDRESS);
    });
  });

  describe('isMetaMaskInstalled', () => {
    it('returns false when window.ethereum is missing', () => {
      expect(isMetaMaskInstalled()).toBe(false);
    });

    it('returns true when MetaMask provider is available', () => {
      window.ethereum = { isMetaMask: true };
      expect(isMetaMaskInstalled()).toBe(true);
    });

    it('returns true when MetaMask is in providers array', () => {
      window.ethereum = {
        providers: [
          { isMetaMask: false },
          { isMetaMask: true, request: jest.fn() },
        ],
      };
      expect(isMetaMaskInstalled()).toBe(true);
      expect(getMetaMaskProvider().isMetaMask).toBe(true);
    });

    it('returns true for generic EIP-1193 provider', () => {
      window.ethereum = { isMetaMask: false, request: jest.fn() };
      expect(isMetaMaskInstalled()).toBe(true);
    });
  });

  describe('manual disconnect flag', () => {
    it('tracks manual disconnect in session storage', () => {
      expect(isManuallyDisconnected()).toBe(false);
      markWalletManuallyDisconnected();
      expect(isManuallyDisconnected()).toBe(true);
    });
  });

  describe('mapProviderError', () => {
    it('maps user rejection error code 4001', () => {
      const error = mapProviderError({ code: EIP1193_USER_REJECTED });
      expect(error.code).toBe(WALLET_ERROR_CODES.USER_REJECTED);
    });

    it('maps ACTION_REJECTED code', () => {
      const error = mapProviderError({ code: 'ACTION_REJECTED' });
      expect(error.code).toBe(WALLET_ERROR_CODES.USER_REJECTED);
    });

    it('maps unknown errors to UNKNOWN code', () => {
      const error = mapProviderError(new Error('Something broke'));
      expect(error.code).toBe(WALLET_ERROR_CODES.UNKNOWN);
      expect(error.message).toBe('Something broke');
    });
  });

  describe('persistence helpers', () => {
    it('persists and loads valid wallet state', () => {
      persistWalletState(WALLET_STORAGE_KEY, {
        address: VALID_ADDRESS,
        chainId: 1,
      });

      const loaded = loadPersistedWalletState(WALLET_STORAGE_KEY);
      expect(loaded.address).toBe(VALID_ADDRESS);
      expect(loaded.chainId).toBe(1);
    });

    it('returns null for invalid persisted address', () => {
      window.localStorage.setItem(
        WALLET_STORAGE_KEY,
        JSON.stringify({ address: 'bad-address', chainId: 1 })
      );

      expect(loadPersistedWalletState(WALLET_STORAGE_KEY)).toBeNull();
    });

    it('clears persisted wallet state', () => {
      persistWalletState(WALLET_STORAGE_KEY, {
        address: VALID_ADDRESS,
        chainId: 1,
      });

      clearPersistedWalletState(WALLET_STORAGE_KEY);
      expect(window.localStorage.getItem(WALLET_STORAGE_KEY)).toBeNull();
    });
  });

  describe('parseChainId', () => {
    it('parses hex and decimal chain ids', () => {
      expect(parseChainId('0x1')).toBe(1);
      expect(parseChainId('5')).toBe(5);
      expect(parseChainId(137)).toBe(137);
    });
  });
});
