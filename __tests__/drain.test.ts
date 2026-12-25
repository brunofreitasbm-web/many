import { beforeEach, describe, expect, it, vi } from "vitest";

const { getJobCounts, close, createDMWorker } = vi.hoisted(() => {
  const close = vi.fn();
  return { getJobCounts: vi.fn(), close, createDMWorker: vi.fn(() => ({ close })) };
});

vi.mock("../lib/queue/client", () => ({ getDMQueue: () => ({ getJobCounts }) }));
vi.mock("../lib/queue/dm-worker", () => ({ createDMWorker }));

import { drainQueue } from "../lib/queue/drain";

const counts = (waiting = 0, active = 0, delayed = 0) => ({
  waiting,
  active,
  delayed,
  prioritized: 0,
});

beforeEach(() => vi.clearAllMocks());

describe("drainQueue", () => {
  it("does not start a worker when the queue is empty", async () => {
    getJobCounts.mockResolvedValue(counts());
    await drainQueue({ tickMs: 1 });
    expect(createDMWorker).not.toHaveBeenCalled();
  });

  it("works until nothing is waiting or active, then closes", async () => {
    getJobCounts
      .mockResolvedValueOnce(counts(2))
      .mockResolvedValueOnce(counts(1, 1))
      .mockResolvedValue(counts(0, 0, 3));
    await drainQueue({ tickMs: 1 });
    expect(getJobCounts).toHaveBeenCalledTimes(4);
    expect(close).toHaveBeenCalledOnce();
  });

  it("closes when the time budget runs out", async () => {
    getJobCounts.mockResolvedValue(counts(5));
    await drainQueue({ tickMs: 1, budgetMs: 20 });
    expect(close).toHaveBeenCalledOnce();
  });
});
