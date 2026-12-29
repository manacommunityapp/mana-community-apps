import { Share } from 'react-native';

const mockShareAsync = jest.fn();
const mockIsAvailableAsync = jest.fn();
const mockFileDelete = jest.fn();
const mockFileCreate = jest.fn();
const mockFileWrite = jest.fn();

jest.mock('expo-sharing', () => ({
  isAvailableAsync: (...args: unknown[]) => mockIsAvailableAsync(...args),
  shareAsync: (...args: unknown[]) => mockShareAsync(...args),
}));

jest.mock('expo-file-system', () => ({
  Paths: { cache: '/tmp/cache' },
  File: jest.fn().mockImplementation((_dir: string, name: string) => ({
    uri: `/tmp/cache/${name}`,
    exists: true,
    delete: mockFileDelete,
    create: mockFileCreate,
    write: mockFileWrite,
  })),
}));

import { shareCsv, sharePdf } from '@/utils/sharePdf';

describe('sharePdf & shareCsv', () => {
  let shareSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    mockIsAvailableAsync.mockResolvedValue(true);
    mockShareAsync.mockResolvedValue(undefined);
    shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    mockFileWrite.mockResolvedValue(undefined);
  });

  afterEach(() => {
    shareSpy.mockRestore();
  });

  it('writes a CSV file in cache and shares it with text/csv mimeType when Sharing is available', async () => {
    await shareCsv('invoice,amount\nINV-1,500', 'maintenance-statement.csv', 'Maintenance statement');

    expect(mockFileDelete).toHaveBeenCalledTimes(1);
    expect(mockFileCreate).toHaveBeenCalledTimes(1);
    expect(mockFileWrite).toHaveBeenCalledWith('invoice,amount\nINV-1,500');
    expect(mockShareAsync).toHaveBeenCalledWith('/tmp/cache/maintenance-statement.csv', {
      mimeType: 'text/csv',
      dialogTitle: 'Maintenance statement',
      UTI: 'public.comma-separated-values-text',
    });
    expect(shareSpy).not.toHaveBeenCalled();
  });

  it('falls back to Share.share text sharing when Sharing is unavailable (e.g. web)', async () => {
    mockIsAvailableAsync.mockResolvedValue(false);
    await shareCsv('invoice,amount\nINV-1,500', 'maintenance-statement.csv', 'Maintenance statement');

    expect(shareSpy).toHaveBeenCalledWith({
      title: 'Maintenance statement',
      message: 'invoice,amount\nINV-1,500',
    });
    expect(mockShareAsync).not.toHaveBeenCalled();
  });

  it('writes PDF bytes and shares with application/pdf mimeType', async () => {
    const buf = new ArrayBuffer(4);
    await sharePdf(buf, 'receipt.pdf', 'Receipt');

    expect(mockFileWrite).toHaveBeenCalledWith(buf);
    expect(mockShareAsync).toHaveBeenCalledWith('/tmp/cache/receipt.pdf', {
      mimeType: 'application/pdf',
      dialogTitle: 'Receipt',
      UTI: 'com.adobe.pdf',
    });
  });

  it('throws on sharePdf when Sharing is unavailable', async () => {
    mockIsAvailableAsync.mockResolvedValue(false);
    await expect(sharePdf(new ArrayBuffer(2), 'r.pdf', 'R')).rejects.toThrow('Sharing is not available');
  });
});
