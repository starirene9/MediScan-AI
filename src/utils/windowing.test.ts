import { describe, expect, it } from "vitest";
import { windowGray } from "./windowing";

describe("windowGray", () => {
  it("treats width 1 as a threshold at center - 0.5", () => {
    expect(windowGray(127, 1, 128, false)).toBe(0);
    expect(windowGray(127.5, 1, 128, false)).toBe(0);
    expect(windowGray(128, 1, 128, false)).toBe(255);
    expect(windowGray(99.5, 1, 100, false)).toBe(0);
    expect(windowGray(99.6, 1, 100, false)).toBe(255);
  });

  it("is the identity for width 256 and center 128", () => {
    for (const value of [0, 1, 64, 127, 128, 200, 254, 255]) {
      expect(windowGray(value, 256, 128, false)).toBe(value);
    }
  });

  it("maps 12-bit values with width 4096 and center 2048", () => {
    expect(windowGray(0, 4096, 2048, false)).toBe(0);
    expect(windowGray(8, 4096, 2048, false)).toBe(0);
    expect(windowGray(9, 4096, 2048, false)).toBe(1);
    expect(windowGray(1024, 4096, 2048, false)).toBe(64);
    expect(windowGray(2047, 4096, 2048, false)).toBe(127);
    expect(windowGray(2048, 4096, 2048, false)).toBe(128);
    expect(windowGray(3071, 4096, 2048, false)).toBe(191);
    expect(windowGray(4095, 4096, 2048, false)).toBe(255);
  });

  it("clamps results outside the window to 0 and 255", () => {
    expect(windowGray(-50, 256, 128, false)).toBe(0);
    expect(windowGray(400, 256, 128, false)).toBe(255);
    expect(windowGray(0, 128, 128, false)).toBe(0);
    expect(windowGray(63, 128, 128, false)).toBe(0);
    expect(windowGray(64, 128, 128, false)).toBe(0);
    expect(windowGray(100, 128, 128, false)).toBe(72);
    expect(windowGray(191, 128, 128, false)).toBe(255);
    expect(windowGray(192, 128, 128, false)).toBe(255);
    expect(windowGray(255, 128, 128, false)).toBe(255);
  });

  it("inverts after clamping and rounding", () => {
    expect(windowGray(127, 1, 128, true)).toBe(255);
    expect(windowGray(128, 1, 128, true)).toBe(0);
    expect(windowGray(0, 256, 128, true)).toBe(255);
    expect(windowGray(200, 256, 128, true)).toBe(55);
    expect(windowGray(255, 256, 128, true)).toBe(0);
    expect(windowGray(0, 4096, 2048, true)).toBe(255);
    expect(windowGray(2048, 4096, 2048, true)).toBe(127);
    expect(windowGray(4095, 4096, 2048, true)).toBe(0);
    expect(windowGray(-50, 256, 128, true)).toBe(255);
    expect(windowGray(400, 256, 128, true)).toBe(0);
    expect(windowGray(0, 128, 128, true)).toBe(255);
    expect(windowGray(100, 128, 128, true)).toBe(183);
    expect(windowGray(255, 128, 128, true)).toBe(0);
  });
});
