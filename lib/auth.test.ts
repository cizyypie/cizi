import { describe, expect, it } from "vitest";
import { isPasswordMatch, signSessionToken, verifySessionToken } from "./auth";

describe("personal passcode auth", () => {
  it("signs and verifies a session token deterministically", async () => {
    const token = await signSessionToken("my-secret-pass");
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(await verifySessionToken(token, "my-secret-pass")).toBe(true);
    expect(await verifySessionToken(token, "wrong-pass")).toBe(false);
    expect(await verifySessionToken("bad-token", "my-secret-pass")).toBe(false);
    expect(await verifySessionToken(undefined, "my-secret-pass")).toBe(false);
  });

  it("compares passwords in constant time", () => {
    expect(isPasswordMatch("abc123", "abc123")).toBe(true);
    expect(isPasswordMatch("abc123", "abc124")).toBe(false);
    expect(isPasswordMatch("abc", "abcd")).toBe(false);
  });
});
