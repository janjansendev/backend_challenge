import {
  detectAccountSwitch,
  formatAccountSwitchMessage,
  isAccountSwitch,
} from './accountDetection';

const ADDRESS_A = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
const ADDRESS_B = '0x8ba1f109551bD432803012645Ac136ddd64DBA72';

describe('accountDetection', () => {
  describe('isAccountSwitch', () => {
    it('returns true when addresses differ', () => {
      expect(isAccountSwitch(ADDRESS_A, ADDRESS_B)).toBe(true);
    });

    it('returns false when addresses match', () => {
      expect(isAccountSwitch(ADDRESS_A, ADDRESS_A)).toBe(false);
    });

    it('returns false when previous or next address is missing', () => {
      expect(isAccountSwitch(null, ADDRESS_B)).toBe(false);
      expect(isAccountSwitch(ADDRESS_A, null)).toBe(false);
    });
  });

  describe('detectAccountSwitch', () => {
    it('detects a switch between two accounts', () => {
      const result = detectAccountSwitch(ADDRESS_A, ADDRESS_B);

      expect(result.switched).toBe(true);
      expect(result.previousAddress).toBe(ADDRESS_A);
      expect(result.nextAddress).toBe(ADDRESS_B);
    });

    it('reports no switch for the same account', () => {
      const result = detectAccountSwitch(ADDRESS_A, ADDRESS_A);

      expect(result.switched).toBe(false);
    });
  });

  describe('formatAccountSwitchMessage', () => {
    it('formats a readable switch message', () => {
      const message = formatAccountSwitchMessage(
        ADDRESS_A,
        ADDRESS_B,
        (address) => address.slice(0, 6)
      );

      expect(message).toBe('Account switched from 0xd8dA to 0x8ba1.');
    });
  });
});
