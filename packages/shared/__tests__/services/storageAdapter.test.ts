describe('durableStorageAdapter', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  it('skips requiring react-native-mmkv and falls back to AsyncStorage when NitroModules is absent (Expo Go)', async () => {
    const getItem = jest.fn(async () => 'cached-value');
    const setItem = jest.fn(async () => undefined);
    const removeItem = jest.fn(async () => undefined);
    const mmkvFactory = jest.fn(() => {
      throw new Error('NitroModules should not be required when absent');
    });

    jest.doMock('@react-native-async-storage/async-storage', () => ({
      __esModule: true,
      default: { getItem, setItem, removeItem },
    }));
    jest.doMock('react-native', () => ({
      Platform: { OS: 'android' },
      TurboModuleRegistry: { get: jest.fn(() => null) },
    }));
    jest.doMock('react-native-mmkv', () => {
      mmkvFactory();
      return { createMMKV: jest.fn() };
    });

    const { durableStorageAdapter } = require('@/services/storageAdapter');

    expect(durableStorageAdapter.isMmkvActive()).toBe(false);
    expect(mmkvFactory).not.toHaveBeenCalled();

    await expect(durableStorageAdapter.getItem('k')).resolves.toBe('cached-value');
    await durableStorageAdapter.setItem('k', 'v');
    await durableStorageAdapter.removeItem('k');

    expect(getItem).toHaveBeenCalledWith('k');
    expect(setItem).toHaveBeenCalledWith('k', 'v');
    expect(removeItem).toHaveBeenCalledWith('k');
  });
});
