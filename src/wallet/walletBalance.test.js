import { BigNumber } from '@ethersproject/bignumber';

import {
  fetchWalletBalance,
  formatNativeBalance,
  getNativeCurrencySymbol,
} from './walletBalance';

const VALID_ADDRESS = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';

describe('walletBalance', () => {
  describe('getNativeCurrencySymbol', () => {
    it('returns ETH by default', () => {
      expect(getNativeCurrencySymbol(1)).toBe('ETH');
    });

    it('returns chain-specific native symbols', () => {
      expect(getNativeCurrencySymbol(56)).toBe('BNB');
      expect(getNativeCurrencySymbol(137)).toBe('MATIC');
      expect(getNativeCurrencySymbol(43114)).toBe('AVAX');
    });

    it('prefers network nativeCurrency when provided', () => {
      expect(
        getNativeCurrencySymbol(56, {
          nativeCurrency: { symbol: 'tBNB' },
        })
      ).toBe('tBNB');
    });
  });

  describe('formatNativeBalance', () => {
    it('formats wei to a readable native balance', () => {
      const oneEth = BigNumber.from('1000000000000000000');
      expect(formatNativeBalance(oneEth)).toBe('1');
    });

    it('returns zero for empty balance', () => {
      expect(formatNativeBalance(BigNumber.from(0))).toBe('0');
    });

    it('returns null for missing balance', () => {
      expect(formatNativeBalance(null)).toBeNull();
    });
  });

  describe('fetchWalletBalance', () => {
    it('requests balance from the provider', async () => {
      const ethereum = {
        request: jest.fn(({ method }) => {
          if (method === 'eth_chainId') {
            return Promise.resolve('0x1');
          }

          if (method === 'eth_getBalance') {
            return Promise.resolve('0xde0b6b3a7640000');
          }

          return Promise.reject(new Error(`Unexpected method ${method}`));
        }),
      };

      const balance = await fetchWalletBalance(ethereum, VALID_ADDRESS);

      expect(ethereum.request).toHaveBeenCalledWith({
        method: 'eth_getBalance',
        params: [VALID_ADDRESS.toLowerCase(), 'latest'],
      });
      expect(balance?.toString()).toBe('1000000000000000000');
    });

    it('returns zero balance when account has no funds', async () => {
      const ethereum = {
        request: jest.fn(({ method }) => {
          if (method === 'eth_chainId') {
            return Promise.resolve('0x1');
          }

          if (method === 'eth_getBalance') {
            return Promise.resolve('0x0');
          }

          return Promise.reject(new Error(`Unexpected method ${method}`));
        }),
      };

      const balance = await fetchWalletBalance(ethereum, VALID_ADDRESS);

      expect(balance?.toString()).toBe('0');
    });

    it('returns null when provider or address is missing', async () => {
      expect(await fetchWalletBalance(null, VALID_ADDRESS)).toBeNull();
      expect(await fetchWalletBalance({ request: jest.fn() }, null)).toBeNull();
    });
  });
});
