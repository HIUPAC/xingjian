import test from 'node:test';
import assert from 'node:assert/strict';
import { formatTime, parsePlaces, schedule } from '../schedule.js';

const stops = [
  { name: '拙政园', stay: 60, walk: 0, appointment: null },
  { name: '苏州博物馆本馆', stay: 60, walk: 10, appointment: 620 },
  { name: '平江路', stay: 60, walk: 20, appointment: null },
];

test('原计划：提前 10 分钟到馆，等到预约时间才开始参观', () => {
  const rows = schedule(540, stops);
  assert.deepEqual(rows[1], {
    ...stops[1], arrival: 610, begin: 620, end: 680, wait: 10, late: 0,
  });
  assert.equal(rows[2].arrival, 700);
  assert.equal(stops[1].arrival, undefined);
});

test('晚出发半小时：迟到 20 分钟，后续行程顺延', () => {
  const rows = schedule(570, stops);
  assert.deepEqual(rows[1], {
    ...stops[1], arrival: 640, begin: 640, end: 700, wait: 0, late: 20,
  });
  assert.equal(rows[2].arrival, 720);
});

test('缩短游园：10:00 离园，后两站恢复原计划', () => {
  const adjusted = schedule(570, [{ ...stops[0], stay: 30 }, ...stops.slice(1)]);
  assert.equal(adjusted[0].end, 600);
  assert.deepEqual(adjusted.slice(1), schedule(540, stops).slice(1));
});

test('空行程、首站忽略步行、零点预约和准时到达', () => {
  assert.deepEqual(schedule(0, []), []);
  const first = { ...stops[0], walk: 30, appointment: 0 };
  const [row] = schedule(0, [first]);
  assert.deepEqual(row, { ...first, arrival: 0, begin: 0, end: 60, wait: 0, late: 0 });
  assert.equal(schedule(10, [first])[0].late, 10);
});

test('跨日按累计分钟计算，格式区分当天、次日和更晚', () => {
  const [first, second] = schedule(1380, stops);
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(1439), '23:59');
  assert.equal(formatTime(first.end), '次日 00:00');
  assert.equal(formatTime(second.arrival), '次日 00:10');
  assert.equal(formatTime(2885), '+2天 00:05');
});

test('拆分清单保留重复地点，只展开完整的“苏博”简称', () => {
  assert.deepEqual(parsePlaces(' 拙政园、苏博，\r\n 平江路 → 苏博西馆 ; 拙政园 '),
    ['拙政园', '苏州博物馆本馆', '平江路', '苏博西馆', '拙政园']);
  assert.deepEqual(parsePlaces('甲,乙；丙->丁➡️戊\n己'), ['甲', '乙', '丙', '丁', '戊', '己']);
  assert.deepEqual(parsePlaces(' \n 、;'), []);
});
