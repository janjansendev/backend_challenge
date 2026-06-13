import {
  EIP1193_USER_REJECTED,
  WALLET_ERROR_CODES,
  WALLET_STORAGE_KEY,
} from './constants';
import {
  attachWalletListeners,
  connectWallet,
  disconnectWallet,
  fetchAccounts,
  handleAccountsChanged,
  handleChainChanged,
  processAccountChangeEvent,
  processNetworkSwitchEvent,
  restoreWalletConnection,
} from './walletService';
import { WalletError, loadPersistedWalletState } from './walletUtils';

const VALID_ADDRESS = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
const SECOND_ADDRESS = '0x8ba1f109551bD432803012645Ac136ddd64DBA72';

function createMockEthereum(overrides = {}) {
  const listeners = {};

  return {
    isMetaMask: true,
    request: jest.fn(),
    on: jest.fn((event, handler) => {
      listeners[event] = handler;
    }),
    removeListener: jest.fn((event) => {
      delete listeners[event];
    }),
    emit: (event, ...args) => listeners[event]?.(...args),
    ...overrides,
  };
}

describe('walletService', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    delete window.ethereum;
  });

  describe('connectWallet', () => {
    it('connects successfully and persists state', async () => {
      const ethereum = createMockEthereum();
      ethereum.request.mockImplementation(({ method }) => {
        if (method === 'eth_requestAccounts') {
          return Promise.resolve([VALID_ADDRESS]);
        }
        if (method === 'eth_chainId') {
          return Promise.resolve('0x1');
        }
        return Promise.resolve([]);
      });

      const state = await connectWallet({ ethereum });

      expect(state.address).toBe(VALID_ADDRESS);
      expect(state.chainId).toBe(1);

      const persisted = loadPersistedWalletState(WALLET_STORAGE_KEY);
      expect(persisted.address).toBe(VALID_ADDRESS);
      expect(persisted.chainId).toBe(1);
    });

    it('throws NOT_INSTALLED when MetaMask is missing', async () => {
      await expect(connectWallet({ ethereum: null })).rejects.toMatchObject({
        code: WALLET_ERROR_CODES.NOT_INSTALLED,
      });
    });

    it('connects using any EIP-1193 provider passed in', async () => {
      const ethereum = createMockEthereum({ isMetaMask: false });
      ethereum.request.mockImplementation(({ method }) => {
        if (method === 'eth_requestAccounts') {
          return Promise.resolve([VALID_ADDRESS]);
        }
        if (method === 'eth_chainId') {
          return Promise.resolve('0x1');
        }
        return Promise.resolve([]);
      });

      const state = await connectWallet({ ethereum });
      expect(state.address).toBe(VALID_ADDRESS);
    });

    it('handles user rejection (error code 4001)', async () => {
      const ethereum = createMockEthereum();
      ethereum.request.mockRejectedValue({ code: EIP1193_USER_REJECTED });

      await expect(connectWallet({ ethereum })).rejects.toMatchObject({
        code: WALLET_ERROR_CODES.USER_REJECTED,
      });
    });

    it('throws INVALID_ADDRESS for malformed account response', async () => {
      const ethereum = createMockEthereum();
      ethereum.request.mockImplementation(({ method }) => {
        if (method === 'eth_requestAccounts') {
          return Promise.resolve(['not-valid']);
        }
        return Promise.resolve([]);
      });

      await expect(connectWallet({ ethereum })).rejects.toMatchObject({
        code: WALLET_ERROR_CODES.INVALID_ADDRESS,
      });
    });

    it('throws NO_ACCOUNTS when MetaMask returns empty array', async () => {
      const ethereum = createMockEthereum();
      ethereum.request.mockImplementation(({ method }) => {
        if (method === 'eth_requestAccounts') {
          return Promise.resolve([]);
        }
        return Promise.resolve([]);
      });

      await expect(connectWallet({ ethereum })).rejects.toMatchObject({
        code: WALLET_ERROR_CODES.NO_ACCOUNTS,
      });
    });

    it('supports multiple connection attempts after rejection', async () => {
      const ethereum = createMockEthereum();
      let attempt = 0;

      ethereum.request.mockImplementation(({ method }) => {
        if (method === 'eth_requestAccounts') {
          attempt += 1;
          if (attempt === 1) {
            return Promise.reject({ code: EIP1193_USER_REJECTED });
          }
          return Promise.resolve([VALID_ADDRESS]);
        }
        if (method === 'eth_chainId') {
          return Promise.resolve('0x5');
        }
        return Promise.resolve([]);
      });

      await expect(connectWallet({ ethereum })).rejects.toMatchObject({
        code: WALLET_ERROR_CODES.USER_REJECTED,
      });

      const state = await connectWallet({ ethereum });
      expect(state.address).toBe(VALID_ADDRESS);
      expect(state.chainId).toBe(5);
    });
  });

  describe('restoreWalletConnection', () => {
    it('restores connection from authorized accounts without prompting', async () => {
      const ethereum = createMockEthereum();
      ethereum.request.mockImplementation(({ method }) => {
        if (method === 'eth_accounts') {
          return Promise.resolve([VALID_ADDRESS]);
        }
        if (method === 'eth_chainId') {
          return Promise.resolve('0x1');
        }
        return Promise.resolve([]);
      });

      const state = await restoreWalletConnection({ ethereum });

      expect(state.address).toBe(VALID_ADDRESS);
      expect(ethereum.request).toHaveBeenCalledWith({ method: 'eth_accounts' });
      expect(ethereum.request).not.toHaveBeenCalledWith({
        method: 'eth_requestAccounts',
      });
    });

    it('clears persistence when no authorized accounts exist', async () => {
      window.localStorage.setItem(
        WALLET_STORAGE_KEY,
        JSON.stringify({ address: VALID_ADDRESS, chainId: 1 })
      );

      const ethereum = createMockEthereum();
      ethereum.request.mockResolvedValue([]);

      const state = await restoreWalletConnection({ ethereum });

      expect(state).toBeNull();
      expect(window.localStorage.getItem(WALLET_STORAGE_KEY)).toBeNull();
    });

    it('persists connection state across page refresh simulation', async () => {
      const ethereum = createMockEthereum();
      ethereum.request.mockImplementation(({ method }) => {
        if (method === 'eth_requestAccounts') {
          return Promise.resolve([VALID_ADDRESS]);
        }
        if (method === 'eth_accounts') {
          return Promise.resolve([VALID_ADDRESS]);
        }
        if (method === 'eth_chainId') {
          return Promise.resolve('0x1');
        }
        return Promise.resolve([]);
      });

      await connectWallet({ ethereum });

      const restored = await restoreWalletConnection({ ethereum });
      expect(restored.address).toBe(VALID_ADDRESS);
      expect(restored.chainId).toBe(1);
    });
    it('does not restore after manual disconnect', async () => {
      const ethereum = createMockEthereum();
      ethereum.request.mockImplementation(({ method }) => {
        if (method === 'eth_accounts') {
          return Promise.resolve([VALID_ADDRESS]);
        }
        if (method === 'eth_chainId') {
          return Promise.resolve('0x1');
        }
        return Promise.resolve([]);
      });

      await disconnectWallet();
      const state = await restoreWalletConnection({ ethereum });

      expect(state).toBeNull();
    });
  });

  describe('disconnectWallet', () => {
    it('clears persisted wallet state and sets manual disconnect flag', async () => {
      const ethereum = createMockEthereum();
      ethereum.request.mockImplementation(({ method }) => {
        if (method === 'eth_requestAccounts') {
          return Promise.resolve([VALID_ADDRESS]);
        }
        if (method === 'eth_chainId') {
          return Promise.resolve('0x1');
        }
        if (method === 'wallet_revokePermissions') {
          return Promise.resolve(null);
        }
        return Promise.resolve([]);
      });

      window.ethereum = ethereum;

      await connectWallet({ ethereum });
      await disconnectWallet();

      expect(window.localStorage.getItem(WALLET_STORAGE_KEY)).toBeNull();
      expect(window.sessionStorage.getItem('yootribe_wallet_manual_disconnect')).toBe('true');
    });
  });

  describe('handleAccountsChanged', () => {
    it('updates state when account changes', async () => {
      const result = await handleAccountsChanged(
        [SECOND_ADDRESS],
        WALLET_STORAGE_KEY,
        null,
        { address: VALID_ADDRESS, chainId: 1 }
      );

      expect(result.disconnected).toBe(false);
      expect(result.state.address).toBe(SECOND_ADDRESS);
      expect(result.accountSwitch.switched).toBe(true);
      expect(result.accountSwitch.previousAddress).toBe(VALID_ADDRESS);
      expect(result.accountSwitch.nextAddress).toBe(SECOND_ADDRESS);
    });

    it('refreshes chain id when provider is supplied', async () => {
      const ethereum = createMockEthereum();
      ethereum.request.mockResolvedValue('0xa');

      const result = await handleAccountsChanged(
        [VALID_ADDRESS],
        WALLET_STORAGE_KEY,
        ethereum
      );

      expect(result.state.chainId).toBe(10);
    });

    it('disconnects when accounts array is empty', async () => {
      window.localStorage.setItem(
        WALLET_STORAGE_KEY,
        JSON.stringify({ address: VALID_ADDRESS, chainId: 1 })
      );

      const result = await handleAccountsChanged([]);

      expect(result.disconnected).toBe(true);
      expect(result.state).toBeNull();
      expect(window.localStorage.getItem(WALLET_STORAGE_KEY)).toBeNull();
    });

    it('disconnects and returns error for invalid account address', async () => {
      const result = await handleAccountsChanged(['invalid-address']);

      expect(result.disconnected).toBe(true);
      expect(result.error).toBeInstanceOf(WalletError);
      expect(result.error.code).toBe(WALLET_ERROR_CODES.INVALID_ADDRESS);
    });
  });

  describe('handleChainChanged', () => {
    it('updates chain id and persists state on network switch', async () => {
      const currentState = {
        address: VALID_ADDRESS,
        chainId: 1,
      };

      const result = await handleChainChanged('0x5', currentState);

      expect(result.chainId).toBe(5);
      expect(result.state.chainId).toBe(5);
      expect(result.state.address).toBe(VALID_ADDRESS);
      expect(result.networkSwitch.switched).toBe(true);
      expect(result.networkSwitch.previousChainId).toBe(1);
      expect(result.networkSwitch.nextChainId).toBe(5);

      const persisted = loadPersistedWalletState(WALLET_STORAGE_KEY);
      expect(persisted.chainId).toBe(5);
    });

    it('reports no switch when chain id is unchanged', async () => {
      const result = await handleChainChanged('0x1', {
        address: VALID_ADDRESS,
        chainId: 1,
      });

      expect(result.networkSwitch.switched).toBe(false);
    });
  });

  describe('processAccountChangeEvent', () => {
    it('processes accountsChanged event payload from MetaMask', async () => {
      const result = await processAccountChangeEvent(
        [SECOND_ADDRESS],
        { address: VALID_ADDRESS, chainId: 1 }
      );

      expect(result.accountSwitch.switched).toBe(true);
      expect(result.accountSwitch.nextAddress).toBe(SECOND_ADDRESS);
      expect(result.state.address).toBe(SECOND_ADDRESS);
    });
  });

  describe('processNetworkSwitchEvent', () => {
    it('processes chainChanged event payload from MetaMask', async () => {
      const result = await processNetworkSwitchEvent('0xa', {
        address: VALID_ADDRESS,
        chainId: 1,
      });

      expect(result.networkSwitch.switched).toBe(true);
      expect(result.networkSwitch.nextChainId).toBe(10);
      expect(result.state.chainId).toBe(10);
    });
  });

  describe('attachWalletListeners', () => {
    it('registers accountsChanged and chainChanged listeners', () => {
      const ethereum = createMockEthereum();
      const onAccountsChanged = jest.fn();
      const onChainChanged = jest.fn();

      const cleanup = attachWalletListeners(ethereum, {
        onAccountsChanged,
        onChainChanged,
      });

      expect(ethereum.on).toHaveBeenCalledWith(
        'accountsChanged',
        expect.any(Function)
      );
      expect(ethereum.on).toHaveBeenCalledWith(
        'chainChanged',
        expect.any(Function)
      );

      ethereum.emit('accountsChanged', [VALID_ADDRESS]);
      ethereum.emit('chainChanged', '0xa');

      expect(onAccountsChanged).toHaveBeenCalledWith([VALID_ADDRESS]);
      expect(onChainChanged).toHaveBeenCalledWith('0xa');

      cleanup();
      expect(ethereum.removeListener).toHaveBeenCalled();
    });
  });

  describe('fetchAccounts', () => {
    it('uses eth_accounts when requestAccess is false', async () => {
      const ethereum = createMockEthereum();
      ethereum.request.mockResolvedValue([VALID_ADDRESS]);

      await fetchAccounts(ethereum, false);

      expect(ethereum.request).toHaveBeenCalledWith({ method: 'eth_accounts' });
    });

    it('uses eth_requestAccounts when requestAccess is true', async () => {
      const ethereum = createMockEthereum();
      ethereum.request.mockResolvedValue([VALID_ADDRESS]);

      await fetchAccounts(ethereum, true);

      expect(ethereum.request).toHaveBeenCalledWith({
        method: 'eth_requestAccounts',
      });
    });
  });
});
