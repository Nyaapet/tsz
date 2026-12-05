import assert from "node:assert/strict";
import test from "node:test";
import { ApiDeploymentBusyError } from "./api-contract.mjs";
import {
  DEFAULT_COMPATIBLE_TIMEOUT_MS,
  waitForApiContract,
  waitForCompatibleApiContract
} from "./wait-api-contract.mjs";

const SHA = "a".repeat(40);

test("waits through unavailable API and resolves when the expected SHA is active", async () => {
  const calls = [];
  let now = 0;
  const result = await waitForApiContract({
    expectedSha: SHA,
    check: async () => {
      calls.push(calls.length);
      if (calls.length === 1) throw new Error("deployment_in_progress");
      return SHA;
    },
    sleep: async () => {
      now += 20;
    },
    timeoutMs: 100,
    intervalMs: 20,
    now: () => now
  });
  assert.equal(result, SHA);
  assert.equal(calls.length, 2);
});

test("does not accept a different deployed API SHA", async () => {
  let now = 0;
  await assert.rejects(
    waitForApiContract({
      expectedSha: SHA,
      check: async () => "b".repeat(40),
      sleep: async () => {
        now += 20;
      },
      timeoutMs: 20,
      intervalMs: 20,
      now: () => now
    }),
    /did not reach/
  );
});

test("returns the current deployed API SHA after compatibility verification", async () => {
  const currentSha = "b".repeat(40);
  const calls = [];
  let now = 0;
  const result = await waitForCompatibleApiContract({
    check: async () => {
      calls.push(calls.length);
      if (calls.length === 1) throw new Error("deployment_in_progress");
      return currentSha;
    },
    sleep: async () => {
      now += 20;
    },
    timeoutMs: 100,
    intervalMs: 20,
    now: () => now
  });
  assert.equal(result, currentSha);
  assert.equal(calls.length, 2);
});

test("post-upload verification waits for the lock and returns the newly verified API SHA", async () => {
  const currentSha = "b".repeat(40);
  const delays = [];
  let checks = 0;
  let now = 0;
  const result = await waitForCompatibleApiContract({
    retryOnDeploymentBusyOnly: true,
    check: async () => {
      if (++checks === 1) throw new ApiDeploymentBusyError("release lock busy");
      return currentSha;
    },
    sleep: async (ms) => {
      delays.push(ms);
      now += ms;
    },
    timeoutMs: 100,
    intervalMs: 20,
    now: () => now
  });
  assert.equal(result, currentSha);
  assert.equal(checks, 2);
  assert.deepEqual(delays, [20]);
});

test("post-upload verification stops when the release lock stays busy past the deadline", async () => {
  const delays = [];
  let now = 0;
  await assert.rejects(
    waitForCompatibleApiContract({
      retryOnDeploymentBusyOnly: true,
      check: async () => {
        throw new ApiDeploymentBusyError("release lock busy");
      },
      sleep: async (ms) => {
        delays.push(ms);
        now += ms;
      },
      timeoutMs: 25,
      intervalMs: 20,
      now: () => now
    }),
    /deployed API did not become compatible: release lock busy/
  );
  assert.deepEqual(delays, [20, 5]);
});

test("post-upload verification does not start another check at the deadline", async () => {
  let now = 0;
  let checks = 0;
  await assert.rejects(
    waitForCompatibleApiContract({
      retryOnDeploymentBusyOnly: true,
      check: async () => {
        if (++checks === 1)
          throw new ApiDeploymentBusyError("release lock busy");
        return SHA;
      },
      sleep: async (ms) => {
        now += ms;
      },
      timeoutMs: 5,
      intervalMs: 20,
      now: () => now
    }),
    /deployed API did not become compatible/
  );
  assert.equal(checks, 1);
});

test("post-upload verification rejects a valid SHA returned after the deadline", async () => {
  let now = 0;
  const deadlines = [];
  await assert.rejects(
    waitForCompatibleApiContract({
      retryOnDeploymentBusyOnly: true,
      check: async (deadline) => {
        deadlines.push(deadline);
        now = 6;
        return SHA;
      },
      timeoutMs: 5,
      now: () => now
    }),
    /verification deadline exceeded/
  );
  assert.deepEqual(deadlines, [5]);
});

test("post-upload verification stops immediately on a contract mismatch", async () => {
  const mismatch = new Error("web API contract differs");
  let checks = 0;
  await assert.rejects(
    waitForCompatibleApiContract({
      retryOnDeploymentBusyOnly: true,
      check: async () => {
        if (++checks === 1) throw mismatch;
        return SHA;
      },
      sleep: async () => {},
      timeoutMs: 100
    }),
    (error) => error === mismatch
  );
  assert.equal(checks, 1);
});

test("matches the backend deployment recovery window", () => {
  assert.equal(DEFAULT_COMPATIBLE_TIMEOUT_MS, 120 * 60 * 1000);
});

test("keeps waiting through backend recovery beyond the old 15-minute timeout", async () => {
  const currentSha = "b".repeat(40);
  const calls = [];
  let now = 0;
  const recoveryInterval = 15 * 60 * 1000;
  const result = await waitForCompatibleApiContract({
    check: async () => {
      calls.push(calls.length);
      if (calls.length < 3) throw new Error("deployment_in_progress");
      return currentSha;
    },
    sleep: async () => {
      now += recoveryInterval;
    },
    intervalMs: recoveryInterval,
    now: () => now
  });
  assert.equal(result, currentSha);
  assert.equal(calls.length, 3);
});
