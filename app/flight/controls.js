import { MathUtils, Quaternion, Vector3 } from "three";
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

// Integrate bank commands separately from the horizon. At the top of a loop
// "up" is down in world space, but the aircraft hasn't rolled at all.
export function attitude(p, input, authority, rate, dt) {
  const { roll, bank, yaw, pull } = input;
  const { clamp, damp } = MathUtils;
  const delta = bank - p.bank;
  const error = Math.atan2(Math.sin(delta), Math.cos(delta));
  p.roll = damp(
    p.roll,
    (roll ? roll * rate : clamp(error * 4, -rate, rate)) * authority,
    8,
    dt,
  );
  p.pitch = damp(p.pitch, pull * authority, 6, dt);
  p.yaw = damp(p.yaw, yaw * authority, 6, dt);
  const dr = p.roll * dt;
  p.bank = (p.bank + dr) % (2 * Math.PI);
  p.q.premultiply(rotation.setFromAxisAngle(vertical, p.yaw * dt));
  p.q.multiply(rotation.setFromAxisAngle(lateral, p.pitch * 0.73 * dt));
  p.q.multiply(rotation.setFromAxisAngle(longitudinal, dr)).normalize();
}
const rotation = new Quaternion();
const vertical = new Vector3(0, 1, 0),
  lateral = new Vector3(1, 0, 0),
  longitudinal = new Vector3(0, 0, 1);
