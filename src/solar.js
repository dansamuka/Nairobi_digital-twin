// Sun position over Nairobi (NOAA approximation), for a typical September day.
import * as THREE from 'three';

const LAT = -1.286389;
const LON = 36.817223;
const BASE_DATE = { year: 2026, month: 9, day: 5 };

function degToRad(v) { return v * Math.PI / 180; }
function radToDeg(v) { return v * 180 / Math.PI; }

export function solarPosition(localHour) {
  const date = new Date(Date.UTC(BASE_DATE.year, BASE_DATE.month - 1, BASE_DATE.day, 0, 0, 0));
  const start = new Date(Date.UTC(BASE_DATE.year, 0, 0));
  const day = Math.floor((date - start) / 86400000);
  const gamma = (2 * Math.PI / 365) * (day - 1 + (localHour - 12) / 24);
  const eqtime = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma) - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
  const decl = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma) - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma) - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
  const timezone = 3;
  const timeOffset = eqtime + 4 * LON - 60 * timezone;
  const tst = localHour * 60 + timeOffset;
  const ha = degToRad(tst / 4 - 180);
  const lat = degToRad(LAT);
  const cosZenith = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha);
  const zenith = Math.acos(THREE.MathUtils.clamp(cosZenith, -1, 1));
  const elevation = Math.PI / 2 - zenith;
  let az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat));
  az += Math.PI;
  return { azimuth: az, elevation, elevationDeg: radToDeg(elevation) };
}
