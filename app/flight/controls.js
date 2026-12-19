import { MathUtils } from "three";
const { clamp } = MathUtils;
export function flightInput(key, aimX, aimY) {
  const turn = key("left") - key("right") - aimX;
  const hard = key("hardLeft") - key("hardRight");
  return {
    roll: key("rollLeft") - key("rollRight"),
    bank: hard ? hard * 1.39 : clamp(turn, -1, 1) * 0.73,
    yaw: hard ? hard * 1.13 : clamp(turn, -1, 1) * 0.63,
    pull: clamp(key("up") - key("down") + aimY, -1, 1),
  };
}
export function mouseAxis(offset) {
  const magnitude = clamp((Math.abs(offset) - 0.045) / 0.62, 0, 1);
  return Math.sign(offset) * magnitude ** 1.3;
}
