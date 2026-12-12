import { describe, expect, it, vi } from 'vitest';
import { startServer } from '../../src/startup.ts';

describe('server startup', () => {
  it('waits for the database connection before listening', async () => {
    let resolveConnection!: () => void;
    const connection = new Promise<void>((resolve) => {
      resolveConnection = resolve;
    });
    const connectDatabase = vi.fn(() => connection);
    const listen = vi.fn();

    const startup = startServer({ connectDatabase, listen });

    expect(connectDatabase).toHaveBeenCalledOnce();
    expect(listen).not.toHaveBeenCalled();

    resolveConnection();
    await startup;

    expect(listen).toHaveBeenCalledOnce();
  });

  it('does not listen when the database connection fails', async () => {
    const connectionError = new Error('database unavailable');
    const connectDatabase = vi.fn().mockRejectedValue(connectionError);
    const listen = vi.fn();

    await expect(startServer({ connectDatabase, listen })).rejects.toBe(
      connectionError,
    );
    expect(listen).not.toHaveBeenCalled();
  });
});
