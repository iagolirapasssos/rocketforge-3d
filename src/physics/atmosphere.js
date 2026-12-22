/**
 * International Standard Atmosphere (ISA): temperature, pressure, density and speed of sound.
 */
export function getISA(altitude) {
  const h = Math.max(0, altitude);
  const T = h < 11000 ? 288.15 - 0.0065 * h : 216.65;
  const P = h < 11000 ? 101325 * Math.pow(T / 288.15, 5.25588) : 22632.1 * Math.exp(-0.0001577 * (h - 11000));
  const rho = P / (287.05 * T);
  const speedOfSound = Math.sqrt(1.4 * 287.05 * T);
  return { T, P, rho, speedOfSound };
}
