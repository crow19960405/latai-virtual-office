import fs from 'node:fs';

const HEX = /^#[0-9A-Fa-f]{6}$/;

export function loadTeam(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const team = JSON.parse(raw);
  if (!Array.isArray(team.zones) || !Array.isArray(team.members)) {
    throw new Error('team.json must include zones and members');
  }
  const zoneNames = new Set();
  for (const zone of team.zones) {
    if (!zone.id || !zone.name || !zone.kind || !zone.rect) {
      throw new Error(`Invalid zone: ${zone.name || zone.id || '(unknown)'}`);
    }
    if (zoneNames.has(zone.name)) throw new Error(`Duplicate zone ${zone.name}`);
    zoneNames.add(zone.name);
    if (zone.accent && !HEX.test(zone.accent)) {
      throw new Error(`Invalid accent for ${zone.name}`);
    }
  }
  const names = new Set();
  for (const member of team.members) {
    if (!member.name || !member.department || !member.color || !member.desk) {
      throw new Error(`Invalid member: ${member.name || '(unknown)'}`);
    }
    if (names.has(member.name)) throw new Error(`Duplicate member ${member.name}`);
    names.add(member.name);
    if (!zoneNames.has(member.department)) {
      throw new Error(`Unknown department for ${member.name}: ${member.department}`);
    }
    if (!HEX.test(member.color)) throw new Error(`Invalid color for ${member.name}`);
  }
  return team;
}
