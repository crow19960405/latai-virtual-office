export const STATUS_IDS = ['working', 'waiting', 'error', 'done', 'idle'];

export const STATUS_LABELS = {
  working: '工作中',
  waiting: '等我決定',
  error: '出錯',
  done: '完成',
  idle: '閒置',
};

export function effectiveStatus(record, now, timeoutMs) {
  if (
    record.status === 'working' &&
    typeof record.updatedAt === 'number' &&
    now - record.updatedAt > timeoutMs
  ) {
    return 'idle';
  }
  return record.status;
}

export function createStore(team, now) {
  const records = new Map();
  let live = false;
  const started = now();
  for (const member of team.members) {
    records.set(member.name, {
      status: 'idle',
      description: '尚未回報',
      updatedAt: started,
    });
  }

  function view(currentNow = now()) {
    return team.members.map((member) => {
      const record = records.get(member.name);
      return {
        name: member.name,
        department: member.department,
        color: member.color,
        role: member.role === 'manager' ? 'manager' : 'member',
        desk: member.desk,
        status: effectiveStatus(record, currentNow, team.timeoutMs),
        storedStatus: record.status,
        description: record.description,
        updatedAt: record.updatedAt,
      };
    });
  }

  return {
    get live() {
      return live;
    },
    update(name, status, description, currentNow = now()) {
      const record = records.get(name);
      if (!record) return null;
      record.status = status;
      record.description = description;
      record.updatedAt = currentNow;
      live = true;
      return view(currentNow).find((member) => member.name === name);
    },
    snapshot(currentNow = now()) {
      return view(currentNow);
    },
  };
}
