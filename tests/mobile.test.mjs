import test from "node:test";
import assert from "node:assert/strict";
import { arrange, swipeInput } from "../app/flight/mobile.js";
import { flightInput } from "../app/flight/controls.js";
test("swipes pitch up and turn right, then stop without holding a stick", () => {
  const swipe = swipeInput();
  swipe.move(120, -120, 390);
  const input = flightInput(() => 0, ...swipe.take(0.01));
  assert.equal(input.pull, 1);
  assert.ok(input.yaw < 0);
  for (let i = 0; i < 40; i++) swipe.take(0.01);
  assert.deepEqual(swipe.take(0.01), [0, 0]);
  swipe.move(-30, 20, 390);
  assert.deepEqual(swipe.take(0.01), [-1, -1]);
  swipe.reset();
  assert.deepEqual(swipe.take(0.01), [0, 0]);
});
test("phone keys fit on screen without overlap", () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [568, 320],
    [768, 1024],
  ]) {
    const { size, points, orientation } = arrange(w, h);
    assert.equal(orientation, w > h ? "landscape" : "portrait");
    const list = Object.values(points);
    for (const [i, [x, y]] of list.entries()) {
      assert.ok(Math.min(x, w - x, y, h - y) >= size / 2);
      for (const [a, b] of list.slice(i + 1))
        assert.ok(Math.hypot(x - a, y - b) > size);
    }
  }
});
test("saved keys scale and overlapping layouts fall back", () => {
  assert.deepEqual(
    arrange(800, 400, { gun: [0.75, 0.5] }).points.gun,
    [600, 200],
  );
  assert.deepEqual(
    arrange(800, 400, { gun: [0.75, 0.5], flare: [0.75, 0.5] }),
    arrange(800, 400),
  );
});
