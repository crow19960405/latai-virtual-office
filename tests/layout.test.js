import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadTeam } from '../server/team.js';

const root = path.resolve(import.meta.dirname, '..');
const team = loadTeam(path.join(root, 'config', 'team.json'));

const EXPECTED = [
  ['執行長', '總經理室', '#F59E0B'],
  ['社群行銷主管', '行銷統籌部', '#EF4444'],
  ['推廣策略規劃專員', '策略調研部', '#3B82F6'],
  ['市場及競業同行調查專員', '策略調研部', '#06B6D4'],
  ['爆點分析專員', '策略調研部', '#6366F1'],
  ['內容構思專員', '內容產製部', '#8B5CF6'],
  ['圖片製作專員', '內容產製部', '#EC4899'],
  ['影片製作專員', '內容產製部', '#F97316'],
  ['發文專員', '營運互動部', '#10B981'],
  ['社群海巡與互動專員', '營運互動部', '#14B8A6'],
  ['私域轉換與數據主管', '私域與數據技術部', '#0284C7'],
  ['LINE OA 留存與裂變專員', '私域與數據技術部', '#22C55E'],
  ['數據與演算法覆盤專員', '私域與數據技術部', '#0EA5E9'],
  ['網頁與追蹤技術專員', '私域與數據技術部', '#A855F7'],
];

test('roster lists the 14 current assistants', () => {
  assert.deepEqual(
    team.members.map((member) => [member.name, member.department, member.color]),
    EXPECTED,
  );
});

test('department zones cover the floor once', () => {
  const area = team.zones.reduce((sum, zone) => sum + zone.rect.w * zone.rect.d, 0);
  assert.ok(Math.abs(area - 24 * 18) < 0.02);
  assert.ok(team.zones.some((zone) => zone.name === '總經理室' && zone.kind === 'executive'));
  assert.ok(team.zones.some((zone) => zone.name === '休息區' && zone.kind === 'break'));
});

test('every desk sits inside its department', () => {
  for (const member of team.members) {
    const zone = team.zones.find((item) => item.name === member.department);
    const { x, z, w, d } = zone.rect;
    assert.ok(member.desk.x > x + 0.4 && member.desk.x < x + w - 0.4, member.name);
    assert.ok(member.desk.z > z + 0.4 && member.desk.z < z + d - 0.4, member.name);
  }
});

test('desks keep a clear gap', () => {
  for (let i = 0; i < team.members.length; i += 1) {
    for (let j = i + 1; j < team.members.length; j += 1) {
      const a = team.members[i].desk;
      const b = team.members[j].desk;
      const distance = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(distance >= 1.8, `${team.members[i].name} / ${team.members[j].name}`);
    }
  }
});

test('私域與數據技術部 has four seats and a northern manager desk', () => {
  const people = team.members.filter((member) => member.department === '私域與數據技術部');
  assert.equal(people.length, 4);
  const manager = people.find((member) => member.role === 'manager');
  assert.equal(manager.name, '私域轉換與數據主管');
  assert.equal(manager.color, '#0284C7');
  for (const other of people) {
    if (other === manager) continue;
    assert.equal(other.role, undefined);
    assert.ok(manager.desk.z + 1.5 < other.desk.z, other.name);
  }
  const lounge = team.zones.find((zone) => zone.kind === 'break');
  for (const spot of lounge.loungeSpots) {
    const { x, z, w, d } = lounge.rect;
    assert.ok(spot.x > x + 0.3 && spot.x < x + w - 0.3);
    assert.ok(spot.z > z + 0.3 && spot.z < z + d - 0.3);
  }
});

test('frontend does not embed secrets or html injection sinks', () => {
  const files = [
    'public/index.html',
    'public/login.html',
    'public/js/main.js',
    'public/js/office.js',
    'public/login-assets/login.js',
    'public/css/app.css',
  ];
  const blob = files.map((file) => fs.readFileSync(path.join(root, file), 'utf8')).join('\n');
  assert.equal(blob.includes('APP_PASSWORD'), false);
  assert.equal(blob.includes('WRITE_API_KEY'), false);
  assert.equal(blob.includes('innerHTML'), false);
  assert.match(fs.readFileSync(path.join(root, 'public/js/main.js'), 'utf8'), /textContent/);
  const example = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
  assert.match(example, /APP_PASSWORD=/);
  assert.match(example, /WRITE_API_KEY=/);
  assert.doesNotMatch(example, /local-preview|sk-|AKIA/);
});
