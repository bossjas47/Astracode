const radians = Math.PI / 180;
function smooth(value){
  const fraction=Math.min(1,Math.max(0,value));
  return fraction*fraction*(3-2*fraction);
}

export function daylight(altitude){
  return {
    sun:.53*smooth((altitude+1)/3)+.47*smooth((altitude-2)/12),
    warmth:smooth((14-altitude)/10)*smooth((altitude+7)/6),
    blue:smooth(-altitude/6),
    lights:smooth((2-altitude)/8)
  };
}

export function windowLevel(seed,lights){
  return smooth((lights-seed*.92)/.08);
}
export function sunAt(minute, date = new Date()) {
  const local = new Date(date.getTime() + 7*3600000);
  const year = local.getUTCFullYear();
  const day = (Date.UTC(year,local.getUTCMonth(),local.getUTCDate())-Date.UTC(year,0,0))/86400000;
  const phase = 2*Math.PI/365 * (day-1 + (minute/60-12)/24);
  const equation = 229.18 * (.000075+.001868*Math.cos(phase)-.032077*Math.sin(phase)-.014615*Math.cos(2*phase)-.040849*Math.sin(2*phase));
  const declination = .006918-.399912*Math.cos(phase)+.070257*Math.sin(phase)-.006758*Math.cos(2*phase)+.000907*Math.sin(2*phase)-.002697*Math.cos(3*phase)+.00148*Math.sin(3*phase);
  const hour = ((minute + equation + 4*100.535 - 420)/4 - 180) * radians;
  const latitude = 13.755*radians;
  const east = -Math.cos(declination)*Math.sin(hour);
  const up = Math.sin(latitude)*Math.sin(declination)+Math.cos(latitude)*Math.cos(declination)*Math.cos(hour);
  const north = Math.sin(declination)*Math.cos(latitude)-Math.cos(declination)*Math.sin(latitude)*Math.cos(hour);
  return { vector:[east,up,-north], altitude:Math.asin(up)/radians, night:up < -.065 };
}
