import {
  detectNetworkSwitch,
  formatNetworkSwitchMessage,
  isNetworkSwitch,
} from './networkDetection';

describe('networkDetection', () => {
  describe('isNetworkSwitch', () => {
    it('returns true when chain ids differ', () => {
      expect(isNetworkSwitch(1, 5)).toBe(true);
      expect(isNetworkSwitch(1, '0x5')).toBe(true);
    });

    it('returns false when chain ids are the same', () => {
      expect(isNetworkSwitch(1, 1)).toBe(false);
    });

    it('returns false when either chain id is missing', () => {
      expect(isNetworkSwitch(null, 1)).toBe(false);
      expect(isNetworkSwitch(1, null)).toBe(false);
    });
  });

  describe('detectNetworkSwitch', () => {
    it('detects switch from hex chainChanged payload', () => {
      const result = detectNetworkSwitch(1, '0x5');

      expect(result.switched).toBe(true);
      expect(result.previousChainId).toBe(1);
      expect(result.nextChainId).toBe(5);
    });

    it('detects no switch for same network', () => {
      const result = detectNetworkSwitch(137, '0x89');

      expect(result.switched).toBe(false);
      expect(result.previousChainId).toBe(137);
      expect(result.nextChainId).toBe(137);
    });
  });

  describe('formatNetworkSwitchMessage', () => {
    it('formats human-readable network switch message', () => {
      const message = formatNetworkSwitchMessage(1, 5, (id) =>
        id === 1 ? 'mainnet' : 'goerli'
      );

      expect(message).toBe('Network switched from mainnet to goerli.');
    });
  });
});
