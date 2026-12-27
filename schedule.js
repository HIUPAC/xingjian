// 所有时刻都从出发日零点起算，跨过午夜也不归零。
export function schedule(start, stops) {
  let cursor = Math.round(start);
  return stops.map((stop, index) => {
    const arrival = cursor + (index === 0 ? 0 : Math.round(stop.walk));
    const offset = arrival - Math.round(stop.appointment ?? arrival);
    const wait = Math.max(0, -offset);
    const late = Math.max(0, offset);
    const begin = arrival + wait;
    const end = begin + Math.round(stop.stay);
    cursor = end;
    return { ...stop, arrival, begin, end, wait, late };
  });
}

export function formatTime(minutes) {
  const days = Math.floor(minutes / 1440);
  const prefix = days === 0 ? '' : days === 1 ? '次日 ' : `+${days}天 `;
  const hh = String(Math.floor(minutes / 60) % 24).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return `${prefix}${hh}:${mm}`;
}

export function parsePlaces(text) {
  return text
    .split(/[,，;；、\r\n]|[-=]>|[→⇒⟶➜➔➡]\uFE0F?/u)
    .map(name => name.trim())
    .filter(Boolean)
    .map(name => name === '苏博' ? '苏州博物馆本馆' : name);
}
