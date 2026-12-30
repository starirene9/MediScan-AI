import { afterEach, expect, it, vi } from "vitest";
import { fetchStudies, deleteStudy } from "./apiClient";
import { store } from "../store/store";
import { fetchStudiesData } from "../features/studies/studies-slice";
import { fetchDashboardStats } from "../features/dashboard/dashboard-stats-slice";
import { fetchStudyTrends } from "../features/dashboard/study-trends-slice";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const ok = () => new Response("[]");
const stuck = (_: string, init: RequestInit) =>
  new Promise<Response>((_, reject) => {
    init.signal?.addEventListener("abort", () =>
      reject(new DOMException("Aborted", "AbortError")),
    );
  });

it.each([1, 2, 3, 4, 5])(
  "ends all three loading states after two stalled reads, run %i",
  async () => {
    vi.useFakeTimers();
    const mock = vi.fn(stuck);
    vi.stubGlobal("fetch", mock);
    const tasks = [
      store.dispatch(fetchStudiesData()),
      store.dispatch(fetchDashboardStats()),
      store.dispatch(fetchStudyTrends()),
    ];
    await vi.advanceTimersByTimeAsync(10350);
    await Promise.all(tasks);
    expect(mock).toHaveBeenCalledTimes(6);
    for (const state of Object.values(store.getState())) {
      expect(state.loading).toBe(false);
      expect(state.error).toBe("read_timeout");
    }
    expect(vi.getTimerCount()).toBe(0);
  },
);
it.each(["network", "timeout", "503"])(
  "recovers after a transient %s",
  async (kind) => {
    vi.useFakeTimers();
    const mock = vi.fn().mockImplementation(ok);
    if (kind === "network")
      mock.mockRejectedValueOnce(new TypeError("offline"));
    else if (kind === "timeout") mock.mockImplementationOnce(stuck);
    else mock.mockResolvedValueOnce(new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", mock);
    const pending = fetchStudies();
    await vi.advanceTimersByTimeAsync(5350);
    expect(await pending).toEqual([]);
    expect(mock).toHaveBeenCalledTimes(2);
  },
);
it("does not retry client errors or mutations", async () => {
  const mock = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", mock);
  await expect(fetchStudies()).rejects.toThrow();
  await expect(deleteStudy("example")).rejects.toThrow();
  expect(mock).toHaveBeenCalledTimes(2);
});
it("clears the failure when a user retries", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockImplementation(ok),
  );
  await store.dispatch(fetchStudiesData());
  expect(store.getState().studies.error).toBe("read_failed");
  await store.dispatch(fetchStudiesData());
  expect(store.getState().studies).toMatchObject({
    loading: false,
    error: null,
  });
});
it("ignores stale failure after another page has loaded", async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockImplementationOnce(stuck)
      .mockImplementationOnce(ok)
      .mockImplementationOnce(stuck),
  );
  const first = store.dispatch(fetchStudiesData());
  await store.dispatch(fetchStudiesData());
  await vi.advanceTimersByTimeAsync(10350);
  await first;
  expect(store.getState().studies).toMatchObject({
    loading: false,
    error: null,
  });
});

it("preserves Retry-After without retrying a rate-limited write", async () => {
  const mock = vi.fn(async () => new Response("{}", {
    status: 429, headers: { "Retry-After": "299" },
  }));
  vi.stubGlobal("fetch", mock);
  await expect(deleteStudy("demo")).rejects.toMatchObject({ status: 429, retryAfter: 299 });
  expect(mock).toHaveBeenCalledTimes(1);
});
