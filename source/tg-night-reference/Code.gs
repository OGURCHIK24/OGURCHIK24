'use strict';

var TG = {};

TG.columns = {
  Messages: 'chat_id chat_title sender sender_name message_timestamp_utc text reply_tp_message direction',
  Tasks: 'task_id title assignee status due_at chat_id source_ref created_at_utc updated_at_utc last_evidence_utc context revision kind event_start event_end event_confirmed end_confirmed location acceptance_state',
  Events: 'event_key task_id source_ref message_timestamp_utc chat_id sender event_type evidence patch_json apply_state recorded_at_utc',
  Runs: 'run_id started_at_utc finished_at_utc window_start_utc window_end_utc status summary',
  'Уточнения': 'conflict_id task_id Вид|Поле и назначение|Значение реестра|Значение буфера|Значение Calendar/Jira|Что происходит сейчас|Решение пользователя|Состояние|Обнаружено (UTC)|Уведомлено (UTC)',
  'Связи': 'task_id source_spreadsheet_id source_revision source_updated_at_utc source_last_evidence_utc source_chat_id source_ref source_snapshot_json master_revision master_snapshot_json field_origins_json manual_overrides_json jira_key jira_snapshot_json calendar_id calendar_event_id calendar_snapshot_json conflicts_json end_origin deadline_precision event_time_precision last_checked_at_utc last_synced_at_utc sync_state last_error source_coverage_note created_at_utc updated_at_utc',
  'Журнал': 'run_id record_type operation_id task_id target action field_keys before_json after_json basis started_at_utc finished_at_utc state error summary'
};
TG.columns['Реестр'] = 'ID|Название|Сфера|Тип|Исполнитель|Статус|Дедлайн|Начало работ|Событие подтверждено|Начало события|Окончание события|Конец подтверждён|Место|Описание|Ручная заметка|Что уточнить|Просрочено|Jira|Calendar|Состояние синхронизации';
TG.columns['Уточнения'] = TG.columns['Уточнения'].replace('conflict_id task_id Вид', 'conflict_id|task_id|Вид');
TG.columns['Настройки'] = 'Раздел|Параметр|Значение|Тип|Редактирование|Описание';
Object.keys(TG.columns).forEach(key => {
  const columns = TG.columns[key];
  TG.columns[key] = columns.split(columns.includes('|') ? '|' : ' ');
});

TG.ids = {
  source: 'REPLACE_SOURCE_SPREADSHEET_ID',
  buffer: 'REPLACE_BUFFER_SPREADSHEET_ID',
  registry: 'REPLACE_REGISTRY_SPREADSHEET_ID',
  sheets: {Messages:-1,State:-1,Diagnostics:-1,Tasks:-1,Events:-1,Runs:-1,Guide:-1,
    'Реестр':-1,'Уточнения':-1,'Настройки':-1,'Связи':-1,'Журнал':-1}
};
TG.policy = 'TG_SCHEDULED_V1_2026-11-19';
TG.statuses = ['OPEN','IN_PROGRESS','BLOCKED','NEEDS_REVIEW','DONE','CANCELLED'];
TG.acceptance = ['CONFIRMED','CONDITIONAL','PENDING','UNCLEAR'];
TG.scopes = ['Клуб','Учёба','Личное'];
TG.closed = status => status === 'DONE' || status === 'CANCELLED';
TG.blank = value => value === '' || value == null;
TG.iso = value => new Date(value).toISOString();
TG.utc = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(value) && Number.isFinite(Date.parse(value));
TG.day = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && TG.iso(value).slice(0,10) === value;
TG.date = value => TG.day(value) || typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.test(value) && TG.day(value.slice(0,10)) && Number.isFinite(Date.parse(value));
TG.localDay = value => TG.iso(Date.parse(value) + 10800000).slice(0,10);
TG.closeOfDay = value => String(value).slice(0,10) + 'T23:59:59+03:00';
TG.json = function(value, fallback) {
  if (TG.blank(value)) return fallback;
  try { return JSON.parse(value); } catch (_) { throw Error('INVALID_JSON'); }
};
TG.record = (tab, row) => Object.fromEntries(TG.columns[tab].map((k,i) => [k,row[i] ?? '']));
TG.row = (tab, row) => TG.columns[tab].map(k => row[k] ?? '');
TG.header = function(tab, actual) {
  if (JSON.stringify(TG.columns[tab]) !== JSON.stringify(actual)) throw Error('INCOMPATIBLE_HEADER_' + tab);
};
TG.canonical = function(value) {
  if (Array.isArray(value)) return '[' + value.map(TG.canonical).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + TG.canonical(value[k])).join(',') + '}';
  return JSON.stringify(value);
};
TG.equal = (a,b) => TG.blank(a) && TG.blank(b) || TG.canonical(a) === TG.canonical(b);
TG.hash = (value, env) => env.hash(JSON.stringify(value));
TG.sourceRef = (row, env) => TG.hash([TG.ids.source,'Messages',String(row[0]),row[4],row[2] || '',row[5] || '',row[6] || '',row[7] || ''],env);
TG.eventKey = (id, ref, type, env) => TG.hash([id,ref,type],env);
TG.idValid = value => typeof value === 'string' && /^T-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
TG.refValid = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
TG.parseContext = function(text) {
  const lines = String(text ?? '').split(/\r?\n/).filter(line => line.startsWith('TASK_CONTEXT_V1='));
  if (!lines.length) return {};
  if (lines.length !== 1) throw Error('DUPLICATE_TASK_CONTEXT');
  const value = TG.json(lines[0].slice('TASK_CONTEXT_V1='.length));
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('INVALID_TASK_CONTEXT');
  const checked = {};
  if (TG.scopes.includes(value.scope)) checked.scope = value.scope;
  if (typeof value.jira_required === 'boolean') checked.jira_required = value.jira_required;
  if (TG.date(value.not_before_at)) checked.not_before_at = value.not_before_at;
  if (TG.day(value.planning_target_date)) checked.planning_target_date = value.planning_target_date;
  if (typeof value.planning_basis === 'string') checked.planning_basis = value.planning_basis;
  return checked;
};
TG.withContext = function(text, meta) {
  const prose = String(text || '').split(/\r?\n/).filter(line => !line.startsWith('TASK_CONTEXT_V1=')).join('\n').trim();
  return [prose,'TASK_CONTEXT_V1=' + JSON.stringify(meta)].filter(Boolean).join('\n');
};
TG.validateTask = function(task, isNew) {
  if (!TG.idValid(task.task_id) || typeof task.title !== 'string' || !task.title.trim() ||
    !['TASK','EVENT'].includes(task.kind) || !TG.statuses.includes(task.status) || !TG.acceptance.includes(task.acceptance_state) ||
    !Number.isInteger(task.revision) || task.revision < 1 || !String(task.chat_id).trim() || !TG.refValid(task.source_ref)) throw Error('INVALID_TASK_IDENTITY');
  for (const key of ['created_at_utc','updated_at_utc','last_evidence_utc']) {
    if (!TG.utc(task[key])) throw Error('INVALID_' + key);
  }
  for (const key of ['due_at','event_start','event_end']) {
    if (!TG.blank(task[key]) && !TG.date(task[key])) throw Error('INVALID_' + key);
  }
  for (const key of ['event_confirmed','end_confirmed']) {
    if (!TG.blank(task[key]) && typeof task[key] !== 'boolean') throw Error('INVALID_' + key);
  }
  for (const key of ['assignee','context','location']) {
    if (!TG.blank(task[key]) && typeof task[key] !== 'string') throw Error('INVALID_' + key);
  }
  if (task.kind === 'EVENT' && !TG.blank(task.event_start) && !TG.blank(task.event_end) &&
      (TG.day(task.event_start) !== TG.day(task.event_end) || Date.parse(task.event_end) <= Date.parse(task.event_start))) throw Error('INVALID_EVENT_INTERVAL');
  if (task.end_confirmed === true && !task.event_end) throw Error('CONFIRMED_END_WITHOUT_TIME');
  const meta = TG.parseContext(task.context);
  if (isNew && task.kind === 'EVENT' && !Object.hasOwn(meta,'jira_required')) throw Error('MISSING_EVENT_ROUTE');
  return task;
};

'use strict';

TG.roleNames = ['tasks','calendar','updates','audit','merge','conflict'];
TG.roleFields = ['title','assignee','status','scope','acceptance_state','due_at','not_before_at','event_start','event_end','event_confirmed','end_confirmed','location','context','result','condition'];
TG.roleClearable = ['assignee','due_at','not_before_at','event_start','event_end','event_confirmed','end_confirmed','location','context','result','condition'];

TG.roleSchema = function() {
  const nullableString = {type:['string','null']};
  const enumNullable = values => ({type:['string','null'],enum:values.concat([null])});
  const refs = {type:'array',items:{type:'string',pattern:'^[0-9a-f]{64}$'},minItems:1,maxItems:100};
  const properties = {
    action:{type:'string',enum:['NEW','UPDATE','DROP','DEFER']},target_id:nullableString,
    kind:{type:'string',enum:['TASK','EVENT']},evidence:refs,title:nullableString,assignee:nullableString,
    status:enumNullable(TG.statuses),scope:enumNullable(TG.scopes),acceptance_state:enumNullable(TG.acceptance),
    due_at:nullableString,not_before_at:nullableString,event_start:nullableString,event_end:nullableString,
    event_confirmed:{type:['boolean','null']},end_confirmed:{type:['boolean','null']},
    location:nullableString,context:nullableString,
    clear_fields:{type:'array',items:{type:'string',enum:TG.roleClearable},maxItems:TG.roleClearable.length},
    result:nullableString,condition:nullableString,rationale:{type:'string',minLength:1}
  };
  return {type:'object',additionalProperties:false,required:['items','defects','exclusions'],properties:{
    items:{type:'array',maxItems:100,items:{type:'object',additionalProperties:false,required:Object.keys(properties),properties:properties}},
    defects:{type:'array',maxItems:100,items:{type:'object',additionalProperties:false,required:['code','role','evidence','detail'],properties:{code:{type:'string',minLength:1},role:{type:'string',enum:TG.roleNames},evidence:refs,detail:{type:'string',minLength:1}}}},
    exclusions:{type:'array',maxItems:100,items:{type:'object',additionalProperties:false,required:['code','count'],properties:{code:{type:'string',minLength:1},count:{type:'integer',minimum:0}}}}
  }};
};

/* Local validation does not rely on the model/server enforcing JSON Schema. */
TG.validateRoleOutput = function(role, output, input) {
  const fail = detail => { throw Error('ROLE_OUTPUT_INVALID_' + role + ': ' + detail); };
  const object = value => value && typeof value === 'object' && !Array.isArray(value);
  const exact = (value, keys) => object(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value,key));
  const visible = new Set();
  const currentEvidence = new Set();
  const existing = new Map();
  const list = value => Array.isArray(value) ? value : value ? [value] : [];
  list(input.primary).concat(list(input.context)).forEach(message => {
    if (message && TG.refValid(message.ref)) { visible.add(message.ref); currentEvidence.add(message.ref); }
  });
  list(input.existing).forEach(record => {
    if (!record) return;
    if (TG.idValid(record.task_id)) existing.set(record.task_id,record);
    if (TG.refValid(record.source_ref)) visible.add(record.source_ref);
    list(record.evidence).forEach(ref => { if (TG.refValid(ref)) visible.add(ref); });
  });
  const evidence = refs => Array.isArray(refs) && refs.length > 0 && refs.length <= 100 && refs.every(ref => TG.refValid(ref) && visible.has(ref)) && new Set(refs).size === refs.length;
  if (!exact(output,['items','defects','exclusions'])) fail('root shape');
  for (const key of ['items','defects','exclusions']) if (!Array.isArray(output[key]) || output[key].length > 100) fail(key + ' array/cap');
  const itemKeys = Object.keys(TG.roleSchema().properties.items.items.properties);
  output.items.forEach((item,index) => {
    const label = 'item ' + index;
    if (!exact(item,itemKeys)) fail(label + ' shape');
    if (!['NEW','UPDATE','DROP','DEFER'].includes(item.action) || !['TASK','EVENT'].includes(item.kind)) fail(label + ' action/kind');
    if (!evidence(item.evidence)) fail(label + ' unknown/missing evidence');
    if (['NEW','UPDATE'].includes(item.action) && !item.evidence.some(ref => currentEvidence.has(ref))) fail(label + ' missing current message evidence');
    if (item.action === 'NEW' ? item.target_id !== null : item.target_id !== null && !existing.has(item.target_id)) fail(label + ' target');
    if (['UPDATE','DROP'].includes(item.action) && !existing.has(item.target_id)) fail(label + ' requires existing target');
    if (item.target_id && existing.get(item.target_id).kind && existing.get(item.target_id).kind !== item.kind) fail(label + ' changed kind');
    if (item.action === 'NEW' && (typeof item.title !== 'string' || !item.title.trim())) fail(label + ' missing title');
    TG.roleFields.forEach(key => {
      const value = item[key];
      if (value === null) return;
      if (['event_confirmed','end_confirmed'].includes(key)) { if (typeof value !== 'boolean') fail(label + ' ' + key); }
      else if (typeof value !== 'string' || value.length > 30000) fail(label + ' ' + key);
    });
    for (const pair of [['status',TG.statuses],['scope',TG.scopes],['acceptance_state',TG.acceptance]]) {
      if (item[pair[0]] !== null && !pair[1].includes(item[pair[0]])) fail(label + ' enum ' + pair[0]);
    }
    for (const key of ['due_at','not_before_at','event_start','event_end']) if (item[key] !== null && !TG.date(item[key])) fail(label + ' date ' + key);
    if (!Array.isArray(item.clear_fields) || item.clear_fields.length > TG.roleClearable.length || new Set(item.clear_fields).size !== item.clear_fields.length || !item.clear_fields.every(key => TG.roleClearable.includes(key) && item[key] === null)) fail(label + ' clears');
    if (item.action === 'NEW' && item.clear_fields.length) fail(label + ' new clears');
    if (typeof item.rationale !== 'string' || !item.rationale.trim() || item.rationale.length > 30000) fail(label + ' rationale');
    const base = item.target_id ? existing.get(item.target_id) : {};
    const value = key => item.clear_fields.includes(key) ? null : item[key] === null ? base[key] : item[key];
    if (item.action === 'NEW' || item.action === 'UPDATE') {
      if (value('end_confirmed') === true && !value('event_end')) fail(label + ' confirmed end missing');
      if (value('event_confirmed') === true && !value('event_start')) fail(label + ' confirmed start missing');
      if (value('event_start') && value('event_end') && (TG.day(value('event_start')) !== TG.day(value('event_end')) || Date.parse(value('event_end')) <= Date.parse(value('event_start')))) fail(label + ' event interval');
      if (item.action === 'UPDATE' && !TG.roleFields.some(key => item[key] !== null) && !item.clear_fields.length) fail(label + ' empty update');
    }
  });
  output.defects.forEach(defect => {
    if (!exact(defect,['code','role','evidence','detail']) || typeof defect.code !== 'string' || !defect.code.trim() || !TG.roleNames.includes(defect.role) || !evidence(defect.evidence) || typeof defect.detail !== 'string' || !defect.detail.trim() || defect.detail.length > 30000) fail('defect');
  });
  output.exclusions.forEach(exclusion => {
    if (!exact(exclusion,['code','count']) || typeof exclusion.code !== 'string' || !exclusion.code.trim() || !Number.isInteger(exclusion.count) || exclusion.count < 0) fail('exclusion');
  });
  return output;
};


'use strict';

TG.makeMessage = function(row, env) {
  if (!TG.utc(row[4]) || TG.blank(row[0])) throw Error('BAD_MESSAGE_KEY');
  return {
    ref: TG.sourceRef(row,env), timestamp: row[4], chat_id: String(row[0]), chat_title: String(row[1] ?? ''),
    sender: String(row[2] ?? ''), sender_name: String(row[3] ?? ''), text: String(row[5] ?? ''),
    reply: String(row[6] ?? ''), direction: /^(outgoing|outcome)$/.test(String(row[7])) ? 'outgoing' : 'incoming'
  };
};
TG.prepareSnapshot = function(rows, bounds, env) {
  const unique = new Map();
  let invalid = 0, duplicates = 0, outside = 0;
  const start = Date.parse(bounds.start), end = Date.parse(bounds.end);
  for (const row of rows) {
    if (row.every(TG.blank)) continue;
    if (!TG.utc(row[4]) || TG.blank(row[0])) { invalid++; continue; }
    const at = Date.parse(row[4]);
    if (at < start || at > end) { outside++; continue; }
    const m = TG.makeMessage(row,env);
    if (unique.has(m.ref)) duplicates++;
    else unique.set(m.ref,m);
  }
  const messages = [...unique.values()].sort((a,b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  return {messages, invalid, duplicates, outside, digest:TG.hash(messages.map(m => m.ref).sort(),env)};
};

TG.tokens = function(text) {
  const tokens = String(text || '').toLowerCase().replace(/ё/g,'е').match(/[\p{L}\p{N}][\p{L}\p{N}-]{2,}/gu) || [];
  return [...new Set(tokens.filter(x => !TG.stopWords.has(x)).map(x => x.length > 7 && /^[а-я]+$/.test(x) ? x.slice(0,6) : x))];
};
TG.stopWords = new Set('это или для что чтобы будет были только есть если просто сейчас ещё уже меня тебе этого потом потому как там этот вот они его она про тоже может когда тогда можно очень у нас это мы все не да таки надо будет the and then this have are'.split(' '));
TG.makeIndex = function(entries, getText) {
  const lookup = new Map();
  entries.forEach((entry,i) => {
    for (const token of TG.tokens(getText(entry))) {
      if (!lookup.has(token)) lookup.set(token,[]);
      lookup.get(token).push(i);
    }
  });
  return lookup;
};
TG.rank = function(index, text, total) {
  const ranks = new Map();
  for (const word of TG.tokens(text)) {
    const hits = index.get(word) || [];
    for (const hit of hits) ranks.set(hit,(ranks.get(hit) || 0) + Math.log(1 + total / hits.length));
  }
  return ranks;
};

TG.planBlocks = function(messages, tasks, env, options = {}) {
  const chats = new Map();
  for (const m of messages) {
    if (!chats.has(m.chat_id)) chats.set(m.chat_id,[]);
    chats.get(m.chat_id).push(m);
  }
  const taskIndex = TG.makeIndex(tasks,t => [t.title,t.assignee,t.context,t.event_start,t.due_at].join(' '));
  const msgIndex = TG.makeIndex(messages,m => [m.text,m.reply,m.chat_title].join(' '));
  const refsByChat = new Map();
  const blocks = [];
  const maxPrimary = options.maxPrimary || 32;
  const maxPrimaryChars = options.maxPrimaryChars || 12000;
  let blockNumber = 0;
  for (const [chatId, chat] of chats) {
    const chunks = [];
    let chunk = [], length = 0;
    for (const m of chat) {
      const size = m.text.length + m.reply.length + 120;
      if (chunk.length && (chunk.length >= maxPrimary || length + size > maxPrimaryChars ||
          Date.parse(m.timestamp) - Date.parse(chunk.at(-1).timestamp) > 8 * 3600000)) {
        chunks.push(chunk); chunk = []; length = 0;
      }
      chunk.push(m);
      length += size;
    }
    if (chunk.length) chunks.push(chunk);
    let previous = [];
    chunks.forEach((primary,i) => {
      const keywords = primary.map(m=>m.text+' '+m.reply).join(' ');
      const evidenceIds = new Set(primary.map(m => m.ref));
      const context = new Map();
      const add = m => { if (m && !evidenceIds.has(m.ref)) context.set(m.ref,m); };
      previous.slice(-10).forEach(add);
      (chunks[i+1] || []).slice(0,8).forEach(add);
      for (const m of primary.filter(m => m.reply)) {
        const replyText = m.reply.toLowerCase().trim();
        chat.filter(earlier => earlier.text.length >= 12 && earlier.timestamp <= m.timestamp &&
          (replyText.includes(earlier.text.toLowerCase().trim().slice(0,100)) ||
            earlier.text.toLowerCase().includes(replyText.slice(0,100)))).slice(-3).forEach(add);
      }
      const related = [...TG.rank(msgIndex,keywords,messages.length)].sort((a,b)=>b[1]-a[1]);
      related.filter(([n,score]) => messages[n].chat_id !== chatId && score >= 2.5).slice(0,8).forEach(([n])=>add(messages[n]));
      const taskScores = TG.rank(taskIndex,keywords,tasks.length);
      const ranked = tasks.map((t,n)=>[t,(taskScores.get(n)||0)+(String(t.chat_id)===chatId?12:0)])
        .filter(([,score])=>score>0).sort((a,b)=>b[1]-a[1]).slice(0,12).map(([t])=>t.task_id);
      blocks.push({number:++blockNumber,primary:primary.map(m=>m.ref),context:[...context.keys()],existing:ranked});
      previous = primary;
    });
    refsByChat.set(chatId,chat.map(m=>m.ref));
  }
  const checked = new Set(blocks.flatMap(b=>b.existing));
  // Every retained obligation gets a probe, including quiet chats and closed history.
  for (const t of tasks) {
    if (checked.has(t.task_id)) continue;
    const relevance = [...TG.rank(msgIndex,[t.title,t.assignee,t.event_start].join(' '),messages.length)].sort((a,b)=>b[1]-a[1]);
    const context = [...new Set([...(refsByChat.get(String(t.chat_id)) || []).slice(-8),...relevance.slice(0,8).map(([n])=>messages[n].ref)])];
    let block = blocks.at(-1);
    if (!block || block.primary.length || block.existing.length >= 4 || new Set([...block.context,...context]).size > 24) {
      block = {number:++blockNumber,primary:[],context:[],existing:[]};
      blocks.push(block);
    }
    block.existing.push(t.task_id);
    block.context = [...new Set([...block.context,...context])];
  }
  return blocks;
};

TG.applyPatch = function(event, io) {
  const patch = typeof event.patch_json === 'string' ? TG.json(event.patch_json) : event.patch_json;
  if (!patch || patch.schema_version !== 2 || !Number.isInteger(patch.base_revision) || !patch.changes ||
    Object.keys(patch.changes).some(key=>!TG.columns.Tasks.includes(key))) throw Error('INVALID_PENDING_PATCH');
  const current = io.getTask(event.task_id);
  if (event.event_type === 'CREATE' && patch.base_revision === 0 && patch.before === null) {
    TG.validateTask(patch.changes,true);
    if (patch.changes.task_id !== event.task_id || patch.changes.revision !== 1) throw Error('INVALID_CREATE_PATCH');
    if (!current) io.writeTask(event.task_id,patch.changes,true);
    else if (!TG.columns.Tasks.every(k=>TG.equal(current[k],patch.changes[k]))) return io.markEvent(event.event_key,'CONFLICT');
  } else {
    const allowed = new Set(['title','assignee','status','due_at','updated_at_utc','last_evidence_utc','context','revision','event_start','event_end','event_confirmed','end_confirmed','location','acceptance_state']);
    if (!patch.before || Object.keys(patch.changes).some(k=>!allowed.has(k)) ||
        patch.before.revision !== patch.base_revision || patch.changes.revision !== patch.base_revision + 1) throw Error('INVALID_UPDATE_PATCH');
    if (!current) return io.markEvent(event.event_key,'CONFLICT');
    const afterMatches = Object.keys(patch.changes).every(k=>TG.equal(current[k],patch.changes[k]));
    if (!afterMatches) {
      const beforeMatches = current.revision === patch.base_revision && Object.keys(patch.changes).every(k =>
        Object.hasOwn(patch.before,k) && TG.equal(current[k],patch.before[k]));
      if (!beforeMatches) return io.markEvent(event.event_key,'CONFLICT');
      TG.validateTask({...current,...patch.changes},false);
      io.writeTask(event.task_id,patch.changes,false);
    }
  }
  const readback = io.getTask(event.task_id);
  if (!readback || !Object.keys(patch.changes).every(k=>TG.equal(readback[k],patch.changes[k]))) throw Error('TASK_READBACK_MISMATCH');
  return io.markEvent(event.event_key,'APPLIED');
};

TG.mutable = ['title','assignee','status','due_at','event_start','event_end','event_confirmed','end_confirmed','location','acceptance_state'];
TG.clearable = ['assignee','due_at','event_start','event_end','event_confirmed','end_confirmed','location'];
TG.safeNarrative = function(item) {
  return [item.context,item.result,item.condition ? 'Условие: ' + item.condition : null].filter(Boolean)
    .join('\n').split(/\r?\n/).filter(x=>!x.startsWith('TASK_CONTEXT_V1=')).join('\n').slice(0,3500);
};
TG.makeIntent = function(item, messages, io, env, run) {
  if (!['NEW','UPDATE'].includes(item.action)) return null;
  const refs = [...new Set(item.evidence || [])];
  const historical = new Set(Object.values(run.tasks || {}).map(t=>t.source_ref));
  const evidence = refs.filter(ref=>messages[ref]).map(ref=>messages[ref]);
  if (!evidence.length || refs.some(ref=>!messages[ref] && !historical.has(ref))) throw Error('MISSING_EVIDENCE');
  evidence.sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp)||a.ref.localeCompare(b.ref));
  const main = evidence[0];
  let current = null, changes = {}, before = null, eventType, id;
  const now = env.now();
  if (item.action === 'NEW') {
    if (TG.closed(item.status) || item.acceptance_state === 'UNCLEAR' ||
      item.kind === 'EVENT' && (!item.event_start || !['CONFIRMED','CONDITIONAL'].includes(item.acceptance_state))) return null;
    if (item.kind==='EVENT') {
      const end=item.event_end ? Date.parse(TG.day(item.event_end)?item.event_end+'T00:00:00+03:00':item.event_end)
        : TG.day(item.event_start) ? Date.parse(item.event_start+'T00:00:00+03:00')+86400000
        : Date.parse(item.event_start)+120*60000;
      if (end<=Date.parse(now)) return null;
    }
    const anchored = io.createAnchor(item.kind, evidence.map(m=>m.ref), item.title, item.event_start || '',item.due_at || '');
    if (anchored) return null;
    id = 'T-' + env.uuid();
    const meta = {scope:item.scope || 'Личное'};
    if (item.kind === 'EVENT') meta.jira_required = false;
    if (item.not_before_at) meta.not_before_at = item.not_before_at;
    changes = {...TG.record('Tasks',[]),task_id:id, title:item.title, kind:item.kind, status:item.status || 'OPEN',
      chat_id:main.chat_id,source_ref:main.ref,created_at_utc:now,updated_at_utc:now,last_evidence_utc:main.timestamp,
      acceptance_state:item.acceptance_state,context:TG.withContext(TG.safeNarrative(item),meta),revision:1};
    for (const field of TG.mutable) if (item[field] != null) changes[field] = item[field];
    TG.validateTask(changes,true);
    eventType = 'CREATE';
  } else {
    id = item.target_id;
    current = io.getTask(id);
    if (!current || current.kind !== item.kind) throw Error('UPDATE_TARGET_MISSING');
    if (Date.parse(main.timestamp) < Date.parse(current.last_evidence_utc)) return null;
    const viewed = run.tasks?.[id];
    if (viewed && viewed.revision !== current.revision) {
      if (!run.written?.[id] || run.written[id] !== current.revision) throw Error('STALE_AGENT_REVISION');
    }
    for (const key of TG.mutable) if (item[key] != null && !TG.equal(item[key],current[key])) changes[key] = item[key];
    for (const key of item.clear_fields || []) if (TG.clearable.includes(key) && !TG.blank(current[key])) changes[key] = '';
    if (item.kind === 'EVENT' && Object.hasOwn(changes,'event_start') && TG.blank(changes.event_start) && !TG.closed(changes.status)) throw Error('CLEAR_ACTIVE_EVENT_START');
    if (item.kind === 'EVENT' && changes.event_end === '') changes.end_confirmed = false;
    const oldMeta = TG.parseContext(current.context);
    const meta = {...oldMeta};
    if (item.not_before_at != null) meta.not_before_at = item.not_before_at;
    if ((item.clear_fields || []).includes('not_before_at')) delete meta.not_before_at;
    // Existing route and scope stay attached to the same obligation.
    const narrative = TG.safeNarrative(item);
    const prior = String(current.context || '').split(/\r?\n/).filter(x=>!x.startsWith('TASK_CONTEXT_V1=')).join('\n').trim();
    if (narrative && narrative !== prior && !prior.includes(narrative)) changes.context = TG.withContext([prior,narrative].filter(Boolean).join('\n').slice(-4800),meta);
    else if (!TG.equal(meta,oldMeta)) changes.context = TG.withContext(prior,meta);
    if (!Object.keys(changes).length) return null;
    eventType = changes.status && TG.closed(current.status) && !TG.closed(changes.status) ? 'REOPEN' :
      changes.status ? 'STATUS_CHANGE' : 'UPDATE';
    changes.updated_at_utc = now;
    changes.last_evidence_utc = main.timestamp;
    changes.revision = current.revision + 1;
    before = Object.fromEntries(Object.keys(changes).map(k=>[k,current[k] ?? '']));
    TG.validateTask({...current,...changes},false);
  }
  const eventKey = TG.eventKey(id,main.ref,eventType,env);
  const patch = {schema_version:2,base_revision:current?.revision || 0,before,changes,meta:{
    policy_version:TG.policy,basis_kind:'TELEGRAM',run_id:run.id,observed_window_start_utc:run.start,
    observed_window_end_utc:run.end,coverage_status:run.coverage,evidence_refs:refs,
    end_origin:item.kind === 'EVENT' ? item.event_end ? item.end_confirmed === true ? 'CONFIRMED' : 'APPROXIMATE' : null : null
  }};
  return {event_key:eventKey,task_id:id,source_ref:main.ref,message_timestamp_utc:main.timestamp,
    chat_id:main.chat_id,sender:main.sender,event_type:eventType,evidence:(item.rationale || '').slice(0,700),
    patch_json:JSON.stringify(patch),apply_state:'PENDING',recorded_at_utc:now};
};

TG.commitIntent = function(intent, io) {
  let old = io.getEvent(intent.event_key);
  if (!old) {
    io.appendEvent(intent);
    old = io.getEvent(intent.event_key);
    if (!old || !TG.columns.Events.every(k=>TG.equal(old[k],intent[k]))) throw Error('PENDING_READBACK_MISMATCH');
  }
  if (old.apply_state !== 'PENDING') return old.apply_state;
  return TG.applyPatch(old,io);
};

'use strict';

TG.candidateGroups = function(run, candidateBlocks) {
  const list = [];
  for (const block of candidateBlocks) {
    for (const role of ['tasks','calendar','updates','audit']) {
      for (const item of block.results[role]?.items || []) {
        if (['NEW','UPDATE'].includes(item.action)) list.push({item,block});
      }
    }
  }
  const unique = new Map(list.map(z=>[TG.canonical(z.item),z]));
  const candidates = [...unique.values()];
  const parent = candidates.map((_,i)=>i);
  const find = i => {
    while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; }
    return i;
  };
  const terms = candidates.map(z=>new Set(TG.tokens([z.item.title,z.item.result,z.item.location].join(' '))));
  const prior = new Map();
  candidates.forEach((entry,i)=>{
    const item = entry.item;
    for (const k of [item.target_id,...item.evidence].filter(Boolean)) {
      if (prior.has(k)) parent[find(i)] = find(prior.get(k));
      else prior.set(k,i);
    }
  });
  const inverted = new Map();
  terms.forEach((tokens,i)=>tokens.forEach(token=>{
    if (!inverted.has(token)) inverted.set(token,[]);
    inverted.get(token).push(i);
  }));
  terms.forEach((tokens,i)=>{
    const counts = new Map();
    for (const term of tokens) for (const j of inverted.get(term)) {
      if (j >= i || candidates[i].item.kind !== candidates[j].item.kind) continue;
      counts.set(j,(counts.get(j)||0)+1);
    }
    for (const [j,shared] of counts) {
      const both = Math.min(tokens.size,terms[j].size);
      if (shared >= 2 && shared / Math.max(1,both) >= .44) parent[find(i)] = find(j);
    }
  });
  const groups = new Map();
  candidates.forEach((z,i)=>{
    const key = find(i);
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(z);
  });
  return [...groups.values()].map(g=>({
    items:g.map(z=>z.item),
    existing:[...new Set(g.flatMap(z=>[...z.block.existing,z.item.target_id]).filter(Boolean))].slice(0,48),
    refs:[...new Set(g.flatMap(z=>z.item.evidence))].filter(ref=>run.messages[ref]),
    context:[...new Set(g.flatMap(z=>[...z.block.primary,...z.block.context]))].filter(ref=>run.messages[ref]).slice(0,36),
    phase:'merge', attempts:0
  }));
};
TG.safeError = error => {
  const value = String(error?.message || '').split(/[\n\r]/)[0];
  return /^[A-Z0-9_+ ./:-]{1,130}$/.test(value) ? value : 'UNCLASSIFIED_ERROR';
};
TG.collectorCoverage = function(state, diagnostics, end) {
  const poll = state.last_successful_poll_utc;
  const lag = TG.utc(poll) ? Math.max(0,Date.parse(end)-Date.parse(poll)) : null;
  const codes = diagnostics.filter(row=>row[1]==='ERROR' && Date.parse(row[0]) > Date.parse(end)-48*3600000).map(row=>row[2]);
  return {status:lag == null || lag > 15*60000 || state.collector_status !== 'ON' || !!state.last_error ? 'SOURCE_LIMITED' : 'AVAILABLE_WINDOW_READ',
    poll:poll || null,lag_ms:lag,codes:[...new Set(codes)]};
};

'use strict';

/* Single-writer caller must hold its script lock for this entire function.
 * IO: load/save, journal/pending, conflict; jira.find/get/create/update/transition;
 * calendar.get/create/update. All mutators must throw on non-success. save and
 * journal must read back their persisted values before returning. Remote getters
 * return normalized flat objects; updates accept only changed fields.
 */
TG.syncMerge = function(target, current, baseline, desired, overrides, conflicts) {
  const patch = {};
  Object.keys(desired).forEach(function(field) {
    const key = target + '.' + field;
    if (Object.prototype.hasOwnProperty.call(overrides,key)) {
      if (!TG.equal(current[field],overrides[key])) overrides[key] = current[field] == null ? '' : current[field];
      if (!TG.equal(current[field],desired[field])) conflicts.push({target:target,field:field,current:current[field],desired:desired[field]});
      return;
    }
    const changed = baseline && Object.hasOwn(baseline,field) ? !TG.equal(current[field],baseline[field]) : !TG.blank(current[field]);
    if (changed && !TG.equal(current[field],desired[field])) {
      overrides[key] = current[field] == null ? '' : current[field];
      conflicts.push({target:target,field:field,current:current[field],desired:desired[field]});
    } else if (!TG.equal(current[field],desired[field])) patch[field] = desired[field];
  });
  return patch;
};

TG.planSync = function(task, config) {
  TG.validateTask(task,false);
  const meta = TG.parseContext(task.context), closed = TG.closed(task.status);
  const prose = String(task.context || '').split(/\r?\n/).filter(s=>!/^\s*TASK_REGISTRY_ID=/.test(s)).join('\n');
  const description = [prose,'TASK_REGISTRY_ID=' + task.task_id].filter(Boolean).join('\n');
  const labels = {OPEN:'К выполнению',IN_PROGRESS:'В работе',DONE:'Решено',CANCELLED:'Отменено',BLOCKED:'Заблокировано',NEEDS_REVIEW:'Требует уточнения'};
  const registry = {'ID':task.task_id,'Название':task.title,'Сфера':meta.scope || 'Личное', 'Тип':task.kind==='EVENT'?'Событие':'Задача',
    'Исполнитель':task.assignee || '', 'Статус':labels[task.status],'Дедлайн':task.due_at || '',
    'Начало работ':meta.not_before_at || '', 'Событие подтверждено':task.event_confirmed === true,
    'Начало события':task.event_start || '', 'Окончание события':task.event_end || '',
    'Конец подтверждён':task.end_confirmed === true,'Место':task.location || '', 'Описание':task.context || ''};
  const deadline=task.due_at ? TG.day(task.due_at) ? task.due_at : TG.localDay(task.due_at) : '';
  const threshold=meta.not_before_at ? TG.day(meta.not_before_at) ? meta.not_before_at : TG.localDay(meta.not_before_at) : '';
  const firstPlan=TG.localDay(task.created_at_utc);
  const jira = {summary:task.title,description:description,duedate:deadline,
    start:threshold || (deadline ? (firstPlan<=deadline?firstPlan:deadline) : ''),assignee:task.assignee || '',status:config.status_map[task.status] == null ? '' : String(config.status_map[task.status])};
  if (!jira.status) throw Error('UNMAPPED_JIRA_STATUS_' + task.status);
  let calendar = null;
  let endOrigin = '';
  const tentative = config.allow_tentative_calendar_events === true && task.acceptance_state === 'CONDITIONAL';
  if (task.kind === 'EVENT' && (task.event_confirmed === true || tentative) && task.event_start) {
    const start = TG.day(task.event_start) ? task.event_start : TG.iso(task.event_start);
    let end = task.event_end ? (TG.day(task.event_end) ? task.event_end : TG.iso(task.event_end)) : '';
    endOrigin = end ? (task.end_confirmed === true ? 'CONFIRMED_EXPLICIT' : 'APPROXIMATE_EXPLICIT') : (TG.day(start) ? 'ALL_DAY_EXCLUSIVE_NEXT_DAY' : 'DEFAULT_120_MINUTES');
    if (!end) end = TG.day(start) ? TG.iso(Date.parse(start) + 86400000).slice(0,10) : TG.iso(Date.parse(start) + 120 * 60000);
    const calendarDescription = description + (task.end_confirmed === true ? '' : '\nОкончание: ' + (task.event_end ? 'указано приблизительно' : TG.day(start) ? 'весь день; дата окончания техническая' : 'техническое +120 минут, не подтверждено'));
    calendar = {summary:tentative ? 'Предварительно: '+task.title : task.title,description:calendarDescription,location:task.location || '',start:start,end:end,status:task.status==='CANCELLED' ? 'cancelled' : 'confirmed'};
  }
  return {registry:registry,jira:jira,calendar:calendar,endOrigin:endOrigin,jiraCreate:!closed && (task.kind === 'TASK' || meta.jira_required !== false),calendarCreate:!!calendar && !closed};
};

TG.snapshotFields = function(value, fallback) {
  const parsed=TG.json(value,fallback);
  return parsed?.agentic_fields || parsed?.fields || parsed;
};
TG.updateSnapshot = function(value,fields) {
  const previous=TG.json(value,null);
  if (previous?.fields) return JSON.stringify({...previous,agentic_fields:fields});
  return JSON.stringify(fields);
};
TG.legacyRegistryFields = function(value) {
  const fields=TG.snapshotFields(value,null);
  if (!fields || !Object.hasOwn(fields,'task_id')) return fields;
  const keys={'ID':'task_id','Название':'title','Сфера':'scope','Тип':'kind','Исполнитель':'assignee','Статус':'status','Дедлайн':'due_at',
    'Начало работ':'work_start','Событие подтверждено':'event_confirmed','Начало события':'event_start',
    'Окончание события':'event_end','Конец подтверждён':'end_confirmed','Место':'location','Описание':'description'};
  return Object.fromEntries(Object.entries(keys).filter(([,k])=>Object.hasOwn(fields,k)).map(([label,k])=>[label,fields[k]]));
};
TG.legacyRemoteFields = function(value,target,config) {
  const parsed=TG.json(value,null);
  if (parsed?.agentic_fields) return parsed.agentic_fields;
  if (!parsed?.fields) return parsed;
  const fields=parsed.fields;
  if (target==='jira') {
    const custom=Object.values(fields.customFields || {});
    const field=id=>custom.find(f=>f.id===id)?.value || '';
    return {...fields,status:String(fields.status?.id || fields.status || ''),assignee:field(config.jira_assignee_field),start:field(config.jira_start_field)};
  }
  const time=at=>TG.day(at)?at:TG.date(at)?TG.iso(at):/^\d{4}-\d{2}-\d{2}T00:00:00$/.test(at || '')?at.slice(0,10):'';
  return {...fields,start:time(fields.start),end:time(fields.end)};
};
TG.changedProposal = function(desired, previous) {
  if (!previous) return desired;
  return Object.fromEntries(Object.entries(desired).filter(([k,v])=>!TG.equal(v,previous[k])));
};
TG.observeManual = function(target,current,baseline,desired,overrides) {
  if (!baseline) return;
  for (const k of Object.keys(desired)) {
    const key=target+'.'+k;
    if (!TG.equal(current[k],desired[k]) && Object.hasOwn(baseline,k) && !TG.equal(current[k],baseline[k])) {
      overrides[key]=current[k] == null ? '' : current[k];
    }
  }
};
TG.verifyJiraOwnership = function(jira,taskId) {
  const marker='TASK_REGISTRY_ID='+taskId;
  const markers=String(jira?.description || '').split(/\r?\n/).map(line=>line.trim()).filter(line=>/^TASK_REGISTRY_ID=T-[0-9a-f-]+$/i.test(line));
  const labels=(jira?.labels || []).filter(label=>/^tg-task-[0-9a-f-]{36}$/i.test(label));
  const hasMarker=markers.length===1 && markers[0]===marker;
  const hasLabel=labels.length===1 && labels[0]==='tg-task-'+taskId.slice(2).toLowerCase();
  if (markers.length && !hasMarker || labels.length && !hasLabel || !hasMarker && !hasLabel) throw Error('JIRA_OWNERSHIP_MISMATCH');
};

TG.syncOne = function(task, io, env) {
  const config = env.config || io.config, plan = TG.planSync(task,config), state = io.load(task.task_id);
  const link = state.link || {task_id:task.task_id}, registry = Object.assign({},state.registry || {});
  const conflicts = [], overrides = TG.json(link.manual_overrides_json,{});
  const priorSource=TG.snapshotFields(link.source_snapshot_json,null);
  let priorPlan=null;
  if (priorSource?.task_id===task.task_id) {
    try { priorPlan=TG.planSync({...TG.record('Tasks',[]),...priorSource},config); } catch (_) { priorPlan=null; }
  }
  const runId = 'R-'+env.uuid(), now = env.now();
  if (plan.calendarCreate) {
    const end=plan.calendar.end;
    if (Date.parse(TG.day(end)?end+'T00:00:00+03:00':end)<=Date.parse(now)) plan.calendarCreate=false;
  }
  let writes = 0;
  function persist() {
    link.manual_overrides_json = JSON.stringify(overrides);
    const legacyConflicts=TG.json(link.conflicts_json,null);
    link.conflicts_json = JSON.stringify(Array.isArray(legacyConflicts) || legacyConflicts===null
      ? conflicts : {...legacyConflicts,agentic_current:conflicts});
    link.last_checked_at_utc = env.now(); link.updated_at_utc = env.now();
    io.save(task.task_id,{link:link,registry:registry});
  }
  function journal(target,action,stateName,after,error) {
    const operation = {run_id:runId,record_type:'OP',operation_id:env.hash(task.task_id + ':' + target + ':' + action + ':' + task.revision),task_id:task.task_id,
      target:target,action:action,field_keys:Object.keys(after || {}).join(','),after_json:JSON.stringify(after || {}),basis:TG.policy,
      started_at_utc:now,finished_at_utc:stateName === 'INTENT' ? '' : env.now(),state:stateName,error:error || ''};
    io.journal(operation); return operation;
  }
  function createJira() {
    if (task.kind==='EVENT' && TG.parseContext(task.context).jira_required===false) return null;
    const matches = io.jira.find(task.task_id);
    if (matches.length > 1) throw Error('DUPLICATE_JIRA_MARKER');
    if (matches.length === 1) { link.jira_key = matches[0].key; persist(); return io.jira.get(link.jira_key); }
    const pending = io.pending(task.task_id,'jira');
    if (pending) throw Error('JIRA_UNKNOWN_OUTCOME_REVIEW');
    if (!plan.jiraCreate) return null;
    // An INTENT is deliberately considered ambiguous even if the process dies
    // before POST. Jira search is eventually consistent: absence never retries POST.
    journal('jira','create','INTENT',plan.jira); link.sync_state = 'JIRA_CREATE_INTENT'; persist();
    let created;
    try { created = io.jira.create(task.task_id,plan.jira); }
    catch (e) {
      const knownRejected=/^JIRA_HTTP_(400|401|403|404|422|429)$/.test(String(e.message || e));
      journal('jira','create',knownRejected?'REJECTED':'UNKNOWN_OUTCOME',plan.jira,String(e.message || e));
      if (knownRejected) throw e;
      throw Error('JIRA_UNKNOWN_OUTCOME_REVIEW');
    }
    if (!created || !created.key) throw Error('JIRA_UNKNOWN_OUTCOME_REVIEW');
    link.jira_key = created.key; persist();
    const actual = io.jira.get(created.key);
    link.jira_snapshot_json = TG.updateSnapshot(link.jira_snapshot_json,actual); persist();
    journal('jira','create','DONE',plan.jira); writes++; return actual;
  }
  try {
    if (link.source_revision && Number(link.source_revision) > task.revision) throw Error('SOURCE_REVISION_REGRESSION');
    if (Number(link.source_revision) === task.revision && priorSource?.task_id===task.task_id &&
      TG.columns.Tasks.some(k=>!TG.equal(priorSource[k],task[k]))) throw Error('SOURCE_REVISION_REUSED');
    const registryProposal=TG.changedProposal(plan.registry,priorPlan?.registry);
    if (registry['Сфера']) delete registryProposal['Сфера'];
    Object.assign(registry,TG.syncMerge('registry',registry,TG.legacyRegistryFields(link.master_snapshot_json),registryProposal,overrides,conflicts));
    link.sync_state = 'RUNNING'; persist();
    let jiraError=null;
    try {
    const initialJira = !link.jira_key;
    let jira = link.jira_key ? io.jira.get(link.jira_key) : createJira();
    if (jira) {
      TG.verifyJiraOwnership(jira,task.task_id);
      // A newly created object is owned by this operation. Recovered legacy
      // records without a snapshot are merged conservatively.
      let baseline = TG.legacyRemoteFields(link.jira_snapshot_json,'jira',config);
      if (initialJira && !baseline && io.pending(task.task_id,'jira') === null) baseline = plan.jira;
      const proposal=TG.changedProposal(plan.jira,priorPlan?.jira);
      delete proposal.description;
      TG.observeManual('jira',jira,baseline,plan.jira,overrides);
      const patch = TG.syncMerge('jira',jira,baseline,proposal,overrides,conflicts);
      const status = patch.status; delete patch.status;
      if (Object.keys(patch).length) { journal('jira','update','INTENT',patch); io.jira.update(link.jira_key,patch,jira); writes++; }
      if (status) { journal('jira','transition','INTENT',{status:status}); io.jira.transition(link.jira_key,status,jira); writes++; }
      const actual = io.jira.get(link.jira_key);
      TG.verifyJiraOwnership(actual,task.task_id);
      Object.keys(patch).concat(status ? ['status'] : []).forEach(function(k) { if (!TG.equal(actual[k],k === 'status' ? status : patch[k])) throw Error('JIRA_READBACK_' + k); });
      link.jira_snapshot_json = TG.updateSnapshot(link.jira_snapshot_json,actual);
      registry.Jira = config.jira_origin + '/browse/' + link.jira_key;
      if (!Object.hasOwn(overrides,'registry.Название')) registry['Название']=actual.summary;
      if (!Object.hasOwn(overrides,'registry.Исполнитель')) registry['Исполнитель']=actual.assignee;
      const workingStatus=Object.entries(config.status_map).find(([key,id])=>String(id)===actual.status && ['OPEN','IN_PROGRESS','DONE'].includes(key))?.[0];
      if (!Object.hasOwn(overrides,'registry.Статус') && workingStatus) {
        const labels={OPEN:'К выполнению',IN_PROGRESS:'В работе',DONE:'Решено'};
        registry['Статус']=task.status==='CANCELLED' && workingStatus==='DONE' ? 'Отменено' : labels[workingStatus];
      }
      if (!Object.hasOwn(overrides,'registry.Дедлайн')) {
        const original=task.due_at || '';
        registry['Дедлайн']=actual.duedate && original && !TG.day(original)
          ? actual.duedate+original.slice(10) : actual.duedate;
      }
      persist();
    }
    } catch(error) { jiraError=error; }
    if (link.calendar_id && link.calendar_id !== config.calendar_id) throw Error('LINKED_CALENDAR_NOT_APPROVED');
    if (link.calendar_event_id || plan.calendarCreate) {
      link.end_origin = plan.endOrigin;
      let eventId = link.calendar_event_id || ('tg' + env.hash('tg-obligations-calendar-v1:' + config.calendar_id + ':' + task.task_id));
      // 'g'/'t' are within Google's base32hex alphabet; SHA256 hex is valid.
      const wasLinked = !!link.calendar_event_id;
      let actual = io.calendar.get(eventId);
      if (!actual && !wasLinked && io.calendar.find) {
        const matches=io.calendar.find(task.task_id);
        if (matches.length>1) throw Error('DUPLICATE_CALENDAR_MARKER');
        if (matches.length===1) { eventId=matches[0].id; actual=matches[0]; }
      }
      const desired = plan.calendar || (task.status==='CANCELLED' ? {status:'cancelled'} : null);
      if (actual && actual.task_id !== task.task_id) throw Error('CALENDAR_OWNERSHIP_MISMATCH');
      if (!actual && wasLinked && !io.pending(task.task_id,'calendar')) throw Error('CALENDAR_LINK_MISSING_REVIEW');
      if (!actual && wasLinked && !plan.calendarCreate) throw Error('CALENDAR_PENDING_CREATE_REVIEW');
      if (!actual && desired && plan.calendarCreate) {
        link.calendar_id = config.calendar_id; link.calendar_event_id = eventId; persist();
        journal('calendar','create','INTENT',desired);
        try { io.calendar.create(eventId,task.task_id,desired); writes++; }
        catch (e) { actual = io.calendar.get(eventId); if (!actual) throw e; }
        actual = io.calendar.get(eventId);
        if (!actual || actual.task_id !== task.task_id) throw Error('CALENDAR_CREATE_READBACK');
        Object.keys(desired).forEach(function(k) { if (!TG.equal(actual[k],desired[k])) throw Error('CALENDAR_CREATE_MISMATCH_' + k); });
        journal('calendar','create','DONE',desired); link.calendar_snapshot_json = TG.updateSnapshot(link.calendar_snapshot_json,actual);
      } else if (actual && desired) {
        const proposal=TG.changedProposal(desired,priorPlan?.calendar);
        // Existing descriptions can carry user notes outside the managed marker.
        delete proposal.description;
        const baseline=TG.legacyRemoteFields(link.calendar_snapshot_json,'calendar',config);
        TG.observeManual('calendar',actual,baseline,desired,overrides);
        const patch = TG.syncMerge('calendar',actual,baseline,proposal,overrides,conflicts);
        const start=patch.start || actual.start,end=patch.end || actual.end;
        if ((patch.start || patch.end) && (TG.day(start)!==TG.day(end) || Date.parse(start)>=Date.parse(end))) {
          conflicts.push({target:'calendar',field:'interval',current:[actual.start,actual.end],desired:[desired.start,desired.end]});
          delete patch.start;
          delete patch.end;
        }
        if (Object.keys(patch).length) {
          journal('calendar','update','INTENT',patch); io.calendar.update(eventId,patch,actual.etag); writes++;
          actual = io.calendar.get(eventId);
          Object.keys(patch).forEach(function(k) { if (!TG.equal(actual[k],patch[k])) throw Error('CALENDAR_READBACK_' + k); });
        }
        link.calendar_snapshot_json = TG.updateSnapshot(link.calendar_snapshot_json,actual);
      } else if (actual) conflicts.push({target:'calendar',field:'interval',current:actual.start,desired:'REVIEW_UNCONFIRMED_EVENT'});
      if (actual) {
        link.calendar_id = config.calendar_id; link.calendar_event_id = eventId; registry.Calendar = actual.htmlLink || '';
        if (!Object.hasOwn(overrides,'registry.Начало события') && actual.start) registry['Начало события']=actual.start;
        if (!Object.hasOwn(overrides,'registry.Окончание события') && actual.end) registry['Окончание события']=actual.end;
        if (!Object.hasOwn(overrides,'registry.Место')) registry['Место']=actual.location;
      }
      persist();
    }
    if (jiraError) throw jiraError;
    conflicts.forEach(function(c) { io.conflict(Object.assign({task_id:task.task_id,detected_at:now},c)); });
    link.source_revision = task.revision; link.source_snapshot_json = TG.updateSnapshot(link.source_snapshot_json,task);
    link.source_spreadsheet_id = TG.ids.buffer; link.source_updated_at_utc = task.updated_at_utc;
    link.source_last_evidence_utc = task.last_evidence_utc; link.source_chat_id = task.chat_id; link.source_ref = task.source_ref;
    const stateName=conflicts.length ? 'CONFLICT' : 'SYNCED';
    link.sync_state = conflicts.length ? 'Есть конфликт' : 'Синхронизировано';
    registry['Состояние синхронизации'] = link.sync_state;
    link.master_snapshot_json = TG.updateSnapshot(link.master_snapshot_json,registry);
    const businessFields=Object.keys(plan.registry).filter(key=>key!=='ID');
    link.master_revision = Number(link.master_revision || 0) + (businessFields.some(key=>!TG.equal(registry[key],state.registry?.[key])) ? 1 : 0);
    link.last_error = ''; link.last_synced_at_utc = env.now();
    link.deadline_precision=task.due_at?(TG.day(task.due_at)?'DATE':'DATETIME'):'NONE';
    link.event_time_precision=task.event_start?(TG.day(task.event_start)?'DATE':'DATETIME'):'NONE';
    link.created_at_utc=link.created_at_utc || now;
    persist();
    return {task_id:task.task_id,state:stateName,writes:writes,conflicts:conflicts.length,retry:false};
  } catch (e) {
    link.sync_state = /UNKNOWN_OUTCOME|REVIEW|MISMATCH|REGRESSION|REUSED|DUPLICATE|HTTP_40[0134]|TRANSITION_UNAVAILABLE/.test(String(e.message)) ? 'REVIEW' : 'RETRY';
    link.last_error = String(e.message || e); persist();
    return {task_id:task.task_id,state:link.sync_state,error:link.last_error,writes:writes,retry:link.sync_state === 'RETRY'};
  }
};

'use strict';

/* Explicit production adapter; no requests occur until an IO method is called.
 * env.config or config: jira_origin (https origin), jira_project (PROJECT),
 * jira_type (10003), jira_start_field (customfield_REPLACE),
 * jira_assignee_field (customfield_REPLACE), status_map ({OPEN:'REPLACE_JIRA_ID',...}),
 * calendar_id, jira_headers (Authorization from Script Properties).
 * OAuth scopes: spreadsheets, calendar.events, script.external_request.
 */
TG.syncIO = function(config, env) {
  if (!/^https:\/\/[a-z0-9.-]+$/i.test(config.jira_origin) || !/^[A-Z][A-Z0-9_]*$/.test(config.jira_project)) throw Error('INVALID_JIRA_CONFIGURATION');
  if (!config.calendar_id || !config.jira_type) throw Error('MISSING_SYNC_CONFIGURATION');
  const id = TG.ids.registry;
  const observed = {};
  function rows(tab) { return TG.sheets.rows(id,tab); }
  function find(tab,field,value) {
    const found = rows(tab).filter(r => String(r.data[field]) === String(value));
    if (found.length > 1) throw Error('DUPLICATE_' + tab + '_' + field);
    return found[0] || null;
  }
  function upsert(tab,field,value,data) {
    const existing = find(tab,field,value), fields = {};
    Object.keys(data).forEach(function(k) { if (!existing || !TG.equal(existing.data[k],data[k])) fields[k] = data[k]; });
    const observationKey = tab + ':' + value;
    const previous = observed[observationKey];
    // Recheck human-editable cells immediately before changing them. A script
    // lock serializes scripts, but cannot lock the spreadsheet editor.
    if (tab === 'Реестр' && previous && existing && Object.keys(fields).some(k => !TG.equal(previous[k],existing.data[k]))) throw Error('REGISTRY_CONCURRENT_EDIT_REVIEW');
    if (existing && Object.keys(fields).length) TG.sheets.change(id,[{tab:tab,row:existing.row,fields:fields}]);
    else if (!existing) TG.sheets.append(id,tab,data);
    const check = find(tab,field,value);
    if (!check || Object.keys(data).some(k => !TG.equal(check.data[k],data[k]))) throw Error('SHEET_READBACK_' + tab);
    observed[observationKey] = Object.assign({},check.data);
  }
  function http(url,method,body,isJira,missing,additionalHeaders) {
    const headers = Object.assign({'Accept':'application/json'},isJira ? config.jira_headers || {} : {Authorization:'Bearer ' + ScriptApp.getOAuthToken()},additionalHeaders);
    const options = {method:method,headers:headers,muteHttpExceptions:true};
    if (body !== undefined) { options.contentType = 'application/json'; options.payload = JSON.stringify(body); }
    const result = TG.request(url,options);
    if (missing && result.status === 404) return null;
    if (result.status < 200 || result.status > 299) throw Error((isJira ? 'JIRA' : 'CALENDAR') + '_HTTP_' + result.status);
    if (result.body === '' || result.body == null) return {};
    return typeof result.body === 'string' ? JSON.parse(result.body) : result.body;
  }
  const jiraBase = config.jira_origin + '/rest/api/3';
  function issueUrl(key) {
    if (!new RegExp('^' + config.jira_project + '-[0-9]+$').test(key)) throw Error('JIRA_KEY_OUTSIDE_PROJECT');
    return jiraBase + '/issue/' + encodeURIComponent(key);
  }
  function flatten(node) {
    if (!node) return '';
    if (typeof node === 'string') return node;
    if (node.type === 'text') return node.text || '';
    if (node.type === 'hardBreak') return '\n';
    return (node.content || []).map(flatten).join(node.type === 'doc' ? '\n' : '');
  }
  function adf(text) { return {type:'doc',version:1,content:String(text || '').split('\n').map(line => ({type:'paragraph',content:line ? [{type:'text',text:line}] : []}))}; }
  function issue(raw) {
    const f = raw.fields;
    if (!f || (f.project && f.project.key !== config.jira_project)) throw Error('JIRA_PROJECT_MISMATCH');
    return {key:raw.key,summary:f.summary || '',description:flatten(f.description),duedate:f.duedate || '',labels:f.labels || [],
      start:f[config.jira_start_field] || '',assignee:f[config.jira_assignee_field] || '',status:String(f.status.id)};
  }
  function issueFields(data) {
    const f = {};
    ['summary','duedate'].forEach(k => { if (Object.hasOwn(data,k)) f[k] = data[k] || null; });
    if (Object.hasOwn(data,'description')) f.description = adf(data.description);
    if (Object.hasOwn(data,'start')) f[config.jira_start_field] = data.start || null;
    if (Object.hasOwn(data,'assignee')) f[config.jira_assignee_field] = data.assignee || null;
    return f;
  }
  const calBase = 'https://www.googleapis.com/calendar/v3/calendars/' + encodeURIComponent(config.calendar_id) + '/events';
  function calUrl(eventId) { if (!/^[a-v0-9]{5,1024}$/.test(eventId) && !/^[A-Za-z0-9_@.-]+$/.test(eventId)) throw Error('INVALID_EVENT_ID'); return calBase + '/' + encodeURIComponent(eventId); }
  function calendar(raw) {
    if (!raw) return null;
    const desc=String(raw.description || '');
    const markers = [...desc.matchAll(/^\s*TASK_REGISTRY_ID=(T-[0-9a-f-]{36})(?:\s|$)/gim)].map(match=>match[1]);
    const owner = raw.extendedProperties && raw.extendedProperties.private && raw.extendedProperties.private.task_registry_id;
    if (markers.length > 1 || owner && markers.length && markers[0] !== owner) throw Error('CALENDAR_OWNERSHIP_MISMATCH');
    const marker=markers[0];
    const legacyOwned=marker && (desc.split(/\r?\n/).some(line=>line.trim()==='TASK_REGISTRY_ID='+marker) || desc.includes('TASK_REGISTRY_BEGIN '+marker));
    return {id:raw.id || '',task_id:owner || (legacyOwned ? marker : ''),
      etag:raw.etag || '',
      summary:raw.summary || '',description:raw.description || '',location:raw.location || '',
      start:raw.start && (raw.start.date || TG.iso(raw.start.dateTime)) || '',end:raw.end && (raw.end.date || TG.iso(raw.end.dateTime)) || '',status:raw.status,htmlLink:raw.htmlLink || ''};
  }
  function calFields(data) {
    const body = {};
    ['summary','description','location','status'].forEach(k => { if (Object.hasOwn(data,k)) body[k] = data[k]; });
    ['start','end'].forEach(k => { if (Object.hasOwn(data,k)) body[k] = TG.day(data[k]) ? {date:data[k]} : {dateTime:data[k]}; });
    return body;
  }
  const io = {config:config,
    load:function(taskId) { const l = find('Связи','task_id',taskId), r = find('Реестр','ID',taskId); if (r) observed['Реестр:' + taskId] = Object.assign({},r.data); return {link:l && l.data,registry:r && r.data}; },
    save:function(taskId,state) { upsert('Связи','task_id',taskId,state.link); upsert('Реестр','ID',taskId,state.registry); },
    journal:function(operation) {
      // Append-only log; duplicate attempts remain auditable. Read back exact
      // intent before any provider call, including on a Sheets lost response.
      TG.sheets.append(id,'Журнал',operation);
      if (!rows('Журнал').some(r => r.data.operation_id === operation.operation_id && r.data.state === operation.state && r.data.run_id === operation.run_id)) throw Error('JOURNAL_READBACK');
    },
    pending:function(taskId,target) {
      const log = rows('Журнал').filter(r => r.data.task_id === taskId && r.data.target === target && r.data.action === 'create').sort((a,b) => a.row - b.row);
      return log.length && !['DONE','REJECTED'].includes(log[log.length - 1].data.state) ? log[log.length - 1].data : null;
    },
    conflict:function(c) {
      const key = env.hash(c.task_id + ':' + c.target + ':' + c.field);
      const existing = find('Уточнения','conflict_id',key);
      const record = {conflict_id:key,task_id:c.task_id,'Вид':'MANUAL_OVERRIDE','Поле и назначение':c.target + '.' + c.field,
        'Значение реестра':c.target === 'registry' ? String(c.current == null ? '' : c.current) : '',
        'Значение буфера':String(c.desired == null ? '' : c.desired),'Значение Calendar/Jira':c.target !== 'registry' ? JSON.stringify(c.current == null ? '' : c.current) : '',
        'Что происходит сейчас':'Ручное значение сохранено; автоматическая перезапись запрещена.','Состояние':'OPEN','Обнаружено (UTC)':existing ? existing.data['Обнаружено (UTC)'] : c.detected_at};
      // Preserve user resolution, notes and notification time.
      upsert('Уточнения','conflict_id',key,record);
    },
    jira:{
      get:function(key) { return issue(http(issueUrl(key),'get',undefined,true)); },
      find:function(taskId) {
        if (!TG.idValid(taskId)) throw Error('INVALID_TASK_ID');
        const label = 'tg-task-' + taskId.slice(2).toLowerCase(), marker = 'TASK_REGISTRY_ID=' + taskId;
        const jql = 'project = ' + config.jira_project + ' AND (labels = "' + label + '" OR text ~ "\\"' + marker + '\\"")';
        let token, matches = [], pages = 0;
        do {
          if (++pages > 100) throw Error('JIRA_SEARCH_LIMIT');
          const payload = {jql:jql,maxResults:100,fields:['summary','description','labels','project','status','duedate',config.jira_start_field,config.jira_assignee_field]};
          if (token) payload.nextPageToken = token;
          const result = http(jiraBase + '/search/jql','post',payload,true);
          (result.issues || []).forEach(function(raw) {
            const parsed = issue(raw);
            const exact = parsed.description.split(/\r?\n/).some(line => line.trim() === marker) || parsed.labels.includes(label);
            if (exact) { TG.verifyJiraOwnership(parsed,taskId); matches.push(parsed); }
          });
          token = result.nextPageToken;
        } while (token);
        return matches;
      },
      create:function(taskId,data) {
        const fields = issueFields(data); fields.project = {key:config.jira_project}; fields.issuetype = {id:String(config.jira_type)};
        fields.labels = ['tg-task-' + taskId.slice(2).toLowerCase()];
        return http(jiraBase + '/issue','post',{fields:fields},true);
      },
      update:function(key,patch,expected) {
        const current=issue(http(issueUrl(key),'get',undefined,true));
        if (Object.keys(patch).some(k=>!TG.equal(current[k],expected[k]))) throw Error('JIRA_CONCURRENT_EDIT_REVIEW');
        http(issueUrl(key),'put',{fields:issueFields(patch)},true);
      },
      transition:function(key,status,expected) {
        const available = http(issueUrl(key) + '/transitions','get',undefined,true).transitions || [];
        const matches = available.filter(t => String(t.to.id) === String(status));
        if (matches.length !== 1) throw Error('JIRA_TRANSITION_UNAVAILABLE');
        if (issue(http(issueUrl(key),'get',undefined,true)).status!==expected.status) throw Error('JIRA_CONCURRENT_EDIT_REVIEW');
        http(issueUrl(key) + '/transitions','post',{transition:{id:matches[0].id}},true);
      }
    },
    calendar:{
      get:function(eventId) { return calendar(http(calUrl(eventId),'get',undefined,false,true)); },
      find:function(taskId) {
        if (!TG.idValid(taskId)) throw Error('INVALID_TASK_ID');
        const found=new Map();
        for (const [filter,value] of [['privateExtendedProperty','task_registry_id='+taskId],['q',taskId]]) {
          let pageToken, pages=0;
          do {
            if (++pages>10) throw Error('CALENDAR_SEARCH_LIMIT');
            const query=TG.query({[filter]:value,maxResults:100,showDeleted:false,...(pageToken?{pageToken}:{})});
            const page=http(calBase+'?'+query,'get',undefined,false);
            for (const item of page.items || []) {
              const event=calendar(item);
              if (event.task_id===taskId) found.set(event.id,event);
            }
            pageToken=page.nextPageToken;
          } while (pageToken);
        }
        return [...found.values()];
      },
      create:function(eventId,taskId,data) {
        const body = calFields(data); body.id = eventId; body.extendedProperties = {private:{task_registry_id:taskId,policy:TG.policy}};
        body.reminders={useDefault:false,overrides:[]};
        return calendar(http(calBase + '?sendUpdates=none','post',body,false));
      },
      update:function(eventId,patch,etag) {
        if (!etag) throw Error('CALENDAR_ETAG_MISSING_REVIEW');
        http(calUrl(eventId) + '?sendUpdates=none','patch',calFields(patch),false,false,{'If-Match':etag});
      }
    }
  };
  return io;
};

'use strict';

TG.env = function() {
  return {now:()=>new Date().toISOString(),uuid:()=>Utilities.getUuid(),
    hash:text=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,text,Utilities.Charset.UTF_8)
      .map(byte=>(byte & 255).toString(16).padStart(2,'0')).join('')};
};
TG.request = function(url, options = {}) {
  if (!/^https:\/\/(sheets.googleapis.com|www.googleapis.com|example.atlassian.net)(?:\/|$)/.test(url)) throw Error('UNAPPROVED_API_ORIGIN');
  const {json,...rest} = options;
  const params = {...rest,method:String(rest.method || 'get').toLowerCase(),followRedirects:false,muteHttpExceptions:true};
  if (json !== undefined) { params.contentType = 'application/json'; params.payload = JSON.stringify(json); }
  const response = UrlFetchApp.fetch(url,params);
  let body = null;
  const raw = response.getContentText();
  if (raw) {
    try { body = JSON.parse(raw); } catch (_) { body = null; }
  }
  return {status:response.getResponseCode(),body,headers:response.getAllHeaders()};
};
TG.query = (params) => Object.entries(params).map(([k,v])=>encodeURIComponent(k)+'='+encodeURIComponent(v)).join('&');
TG.google = function(url, options = {}) {
  return TG.request(url,{...options,headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken(),...(options.headers || {})}});
};
TG.ok = function(response, code) {
  if (response.status < 200 || response.status >= 300) throw Error(code+'_HTTP_'+response.status);
  return response.body;
};
TG.a1Tab = tab => "'" + tab.replace(/'/g,"''") + "'";
TG.sheetRoot = id => 'https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(id);
TG.sheetMeta = function(id) {
  const params = TG.query({fields:'spreadsheetId,properties(timeZone),sheets(properties(sheetId,title,gridProperties),tables)'});
  return TG.ok(TG.google(TG.sheetRoot(id)+'?'+params),'SHEETS_META');
};
TG.sheets = {
  read(id,tab,a1) {
    const values = TG.ok(TG.google(TG.sheetRoot(id)+'/values/'+encodeURIComponent(TG.a1Tab(tab)+'!'+a1)+
      '?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER'),'SHEETS_READ');
    return values.values || [];
  },
  rows(id,tab) {
    const columns = TG.columns[tab];
    const last = (columns.length > 26 ? 'A' : '') + String.fromCharCode(65+(columns.length-1)%26);
    const entries = this.read(id,tab,'A:'+last);
    TG.header(tab,entries[0]);
    return entries.slice(1).flatMap((row,i)=>row[0] ? [{row:i+2,data:TG.record(tab,row)}] : []);
  },
  change(id,operations) {
    const requests = [];
    for (const op of operations) {
      for (const [field,value] of Object.entries(op.fields)) {
        const position = TG.columns[op.tab].indexOf(field);
        if (position < 0 || !Number.isInteger(op.row) || op.row < 2) throw Error('UNAPPROVED_SHEET_CELL');
        const entered = TG.blank(value) ? {} : {userEnteredValue:TG.cellValue(value)};
        requests.push({updateCells:{start:{sheetId:TG.ids.sheets[op.tab],rowIndex:op.row-1,columnIndex:position},rows:[{values:[entered]}],fields:'userEnteredValue'}});
      }
    }
    if (requests.length) TG.ok(TG.google(TG.sheetRoot(id)+':batchUpdate',{method:'post',json:{requests}}),'SHEETS_UPDATE');
  },
  append(id,tab,data) {
    const values = TG.row(tab,data).map(value=>TG.blank(value) ? {} : {userEnteredValue:TG.cellValue(value)});
    const request = {appendCells:{sheetId:TG.ids.sheets[tab],rows:[{values}],fields:'userEnteredValue'}};
    return TG.ok(TG.google(TG.sheetRoot(id)+':batchUpdate',{method:'post',json:{requests:[request]}}),'SHEETS_APPEND');
  }
};
TG.cellValue = function(value) {
  if (typeof value === 'boolean') return {boolValue:value};
  if (typeof value === 'number' && Number.isFinite(value)) return {numberValue:value};
  if (typeof value === 'string') return {stringValue:value};
  throw Error('INVALID_SHEET_CELL_TYPE');
};

TG.ensureSchemas = function() {
  const expected = {source:['Messages','State','Diagnostics'],buffer:['Tasks','Events','Runs','Guide'],
    registry:['Реестр','Уточнения','Настройки','Связи','Журнал']};
  for (const [type,tabs] of Object.entries(expected)) {
    const id = TG.ids[type], metadata = TG.sheetMeta(id);
    if (metadata.spreadsheetId !== id) throw Error('SPREADSHEET_ID_MISMATCH');
    for (const tab of tabs) {
      if (!metadata.sheets.some(s=>s.properties.title===tab && s.properties.sheetId===TG.ids.sheets[tab])) throw Error('SHEET_ID_MISMATCH');
      if (TG.columns[tab]) TG.header(tab,TG.sheets.read(id,tab,'1:1')[0]);
    }
  }
  const guide = Object.fromEntries(TG.sheets.read(TG.ids.buffer,'Guide','A19:B24'));
  if (guide.contract_version !== 'TG_TASKS_V2' || guide.migration_status !== 'READY') throw Error('BUFFER_CONTRACT_NOT_READY');
};
TG.capture = function(start,end,env) {
  const id = TG.ids.source;
  const read = () => {
    const sheet = TG.sheetMeta(id).sheets.find(s=>s.properties.title==='Messages' && s.properties.sheetId===TG.ids.sheets.Messages);
    if (!sheet) throw Error('SOURCE_SHEET_NOT_FOUND');
    TG.header('Messages',TG.sheets.read(id,'Messages','A1:H1')[0]);
    const count = sheet.properties.gridProperties.rowCount;
    const rows = [];
    for (let at=2;at<=count;at+=250) rows.push(...TG.sheets.read(id,'Messages','A'+at+':H'+Math.min(count,at+249)));
    return TG.prepareSnapshot(rows,{start,end},env);
  };
  const before = read(), after = read();
  if (before.digest !== after.digest || before.invalid !== after.invalid || before.duplicates !== after.duplicates) throw Error('SOURCE_MOVED_RETRY');
  const collector = Object.fromEntries(TG.sheets.read(id,'State','A2:B40').filter(row=>row[0]));
  const diagnostics = TG.sheets.read(id,'Diagnostics','A2:C');
  return {...after,collector:TG.collectorCoverage(collector,diagnostics,end)};
};

TG.bufferIO = function() {
  const id = TG.ids.buffer;
  let events, tasks;
  const index = tab => {
    const map = new Map();
    for (const entry of TG.sheets.rows(id,tab)) {
      const key = entry.data[TG.columns[tab][0]];
      if (map.has(key)) throw Error('DUPLICATE_KEY_'+tab);
      map.set(key,entry);
    }
    return map;
  };
  const taskIndex = () => tasks || (tasks=index('Tasks'));
  const eventIndex = () => events || (events=index('Events'));
  const fresh = (tab,key) => {
    const entry = (tab==='Tasks'?taskIndex():eventIndex()).get(key);
    if (!entry) return null;
    const values = TG.sheets.read(id,tab,'A'+entry.row+':'+(tab==='Tasks'?'S':'K')+entry.row)[0];
    if (!values || values[0] !== key) throw Error('ROW_MOVED_RETRY');
    return TG.record(tab,values);
  };
  return {
    getTask:key=>fresh('Tasks',key), getEvent:key=>fresh('Events',key),
    writeTask(key,fields,create) {
      if (create) { tasks=null; TG.sheets.append(id,'Tasks',fields); }
      else TG.sheets.change(id,[{tab:'Tasks',row:taskIndex().get(key).row,fields}]);
    },
    appendEvent(event) { events=null; TG.sheets.append(id,'Events',event); },
    markEvent(key,state) {
      const event = eventIndex().get(key);
      TG.sheets.change(id,[{tab:'Events',row:event.row,fields:{apply_state:state}}]);
      if (fresh('Events',key).apply_state !== state) throw Error('EVENT_READBACK_MISMATCH');
      return state;
    },
    allTasks:()=>[...taskIndex().values()].map(e=>e.data),
    pending:()=>[...eventIndex().values()].map(e=>e.data).filter(e=>e.apply_state==='PENDING'),
    createAnchor(kind,refs,title,eventStart,due) {
      const ids = new Set(refs);
      const normalized = v=>String(v || '').toLowerCase().replace(/[\p{P}\p{Z}\s]+/gu,' ').trim();
      const candidates = [...taskIndex().values()].map(e=>e.data).filter(t=>t.kind===kind && normalized(t.title)===normalized(title) &&
        TG.equal(t.event_start,eventStart) && TG.equal(t.due_at,due));
      if (candidates.some(t=>ids.has(t.source_ref))) return true;
      const relevant = new Set(candidates.map(t=>t.task_id));
      return [...eventIndex().values()].some(e=>relevant.has(e.data.task_id) && e.data.event_type==='CREATE' &&
        e.data.apply_state!=='CONFLICT' && (ids.has(e.data.source_ref) || e.data.patch_json && refs.some(ref=>e.data.patch_json.includes(ref))));
    }
  };
};

TG.privateState = function(properties) {
  const folderId = properties.getProperty('STATE_FOLDER_ID');
  if (!folderId) throw Error('STATE_FOLDER_ID_REQUIRED');
  const folder = DriveApp.getFolderById(folderId);
  function open(name) {
    const candidates = folder.getFilesByName(name);
    if (!candidates.hasNext()) return null;
    const file = candidates.next();
    if (candidates.hasNext()) throw Error('MULTIPLE_STATE_FILES');
    return file;
  }
  function get(name, fallback) {
    const file = open(name);
    return file ? TG.json(file.getBlob().getDataAsString('UTF-8')) : fallback;
  }
  function set(name,value) {
    const raw=JSON.stringify(value);
    if (Utilities.newBlob(raw).getBytes().length > 9*1024*1024) throw Error('STATE_FILE_TOO_LARGE');
    const file = open(name);
    if (file) file.setContent(raw);
    else folder.createFile(name,raw,'application/json');
  }
  const cache=CacheService.getScriptCache();
  return {
    control:()=>get('night-control.json',{version:1,runs:[],last_capture:'',alerts:{},sync_cursor:0}),
    saveControl:state=>set('night-control.json',state),loadRun:id=>get('night-'+id+'.json',null),
    saveRun:run=>set('night-'+run.id+'.json',run),
    getCache:key=>{ const value=cache.get(key); return value ? TG.json(value) : null; },
    putCache:(key,value)=>{ const raw=JSON.stringify(value); if (raw.length < 17000) cache.put(key,raw,21600); }
  };
};
TG.safeTasks = function(taskRows) {
  const invalid = [], valid = [];
  for (const task of taskRows) {
    try { TG.validateTask(task,false); valid.push(task); }
    catch(error) { invalid.push({id:task.task_id,error:TG.safeError(error)}); }
  }
  return {valid,invalid};
};
TG.alert = function(control,code,key,now) {
  const old = control.alerts[code];
  if (old && old.key === key) return;
  control.alerts[code]={key,at:now};
  console.warn(JSON.stringify({code,at:now}));
};
TG.config = function(properties,env) {
  const settings = Object.fromEntries(TG.sheets.rows(TG.ids.registry,'Настройки').map(e=>[e.data['Параметр'],e.data['Значение']]));
  const jiraOrigin='https://example.atlassian.net';
  const calendar='calendar@example.invalid';
  if (settings.jira_site !== jiraOrigin || settings.calendar_id !== calendar || settings.jira_project_key !== 'PROJECT' ||
    String(settings.jira_task_type_id)!=='REPLACE_JIRA_ID' || settings.jira_start_date_field!=='customfield_REPLACE' ||
    settings.jira_responsible_text_field!=='customfield_REPLACE') throw Error('DESTINATION_SETTINGS_CHANGED');
  const email=properties.getProperty('JIRA_EMAIL'), token=properties.getProperty('JIRA_API_TOKEN');
  return {jira_origin:jiraOrigin,jira_project:'PROJECT',jira_type:'REPLACE_JIRA_ID',jira_start_field:'customfield_REPLACE',
    jira_assignee_field:'customfield_REPLACE',calendar_id:calendar,buffer_id:TG.ids.buffer,registry_id:TG.ids.registry,
    status_map:{OPEN:'REPLACE_JIRA_ID',IN_PROGRESS:'REPLACE_JIRA_ID',DONE:'REPLACE_JIRA_ID',BLOCKED:'REPLACE_JIRA_ID',NEEDS_REVIEW:'REPLACE_JIRA_ID',CANCELLED:'REPLACE_JIRA_ID'},
    jira_headers:email && token ? {Authorization:'Basic '+Utilities.base64Encode(email+':'+token)} : null,
    google_token:ScriptApp.getOAuthToken(),default_event_duration_minutes:120,allow_tentative_calendar_events:settings.allow_tentative_calendar_events===true};
};

'use strict';

TG.night = {
  protocol: 'TG_NIGHT_V1',
  stage: {CALENDAR:'EVENT', TASKS:'TASK', AUDIT:'', AUDIT_CAL:'EVENT'},
  jobHeaders: ['job_id','stage','run_id','state','primary_count','input_token','input_json','result_note'],
  resultHeaders: ['job_id','stage','input_token','result_json'],
  fields:['title','assignee','scope','status','acceptance_state','due_at','not_before_at','event_start',
    'event_end','event_confirmed','end_confirmed','location','context','result','condition']
};

TG.nightInput = function(run, blocks, stage, candidates = []) {
  const primary=[...new Set(blocks.flatMap(b=>b.primary))];
  const must=[...new Set(candidates.flatMap(item=>item.evidence || []))].filter(ref=>run.messages[ref]&&!primary.includes(ref));
  const optional=[...new Set(blocks.flatMap(b=>b.context))].filter(ref=>!primary.includes(ref)&&!must.includes(ref));
  const messageSize=ref=>run.messages[ref].text.length+run.messages[ref].reply.length+150;
  let bytes=[...primary,...must].reduce((n,r)=>n+messageSize(r),0);
  const context=must.slice();
  for (const r of optional) {
    if (context.length>=40) break;
    if (bytes+messageSize(r)>20000) continue;
    context.push(r);
    bytes+=messageSize(r);
  }
  const scope=TG.night.stage[stage];
  const targetIds=[...new Set([...candidates.map(x=>x.target_id).filter(Boolean),...blocks.flatMap(b=>b.existing)])]
    .filter(id=>run.tasks[id] && (!scope || run.tasks[id].kind===scope)).slice(0,stage==='AUDIT'?38:20);
  const refs=Object.fromEntries([...primary,...context].map((ref,i)=>['m'+(i+1),ref]));
  const targets=Object.fromEntries(targetIds.map((id,i)=>['t'+(i+1),id]));
  const alias=Object.fromEntries([...Object.entries(refs),...Object.entries(targets)].map(([local,id])=>[id,local]));
  const pack = r => {
    const m=run.messages[r];
    return [alias[r],m.timestamp,m.chat_id,m.chat_title,m.direction,m.sender_name || m.sender,m.text,m.reply];
  };
  const existing=targetIds.map(id=>{
    const t=run.tasks[id];
    return {id:alias[id],title:t.title,kind:t.kind,status:t.status,assignee:t.assignee,due_at:t.due_at,acceptance_state:t.acceptance_state,
      scope:TG.parseContext(t.context).scope || null,event_start:t.event_start,event_end:t.event_end,
      event_confirmed:t.event_confirmed,end_confirmed:t.end_confirmed,location:t.location,
      last_evidence_utc:t.last_evidence_utc,context:String(t.context || '').slice(0,stage==='AUDIT'?550:350)};
  });
  const view=candidates.flatMap(item=>{
    const evidence=item.evidence.map(ref=>alias[ref]).filter(Boolean);
    if (!evidence.length || item.target_id && !alias[item.target_id]) return [];
    const compact={action:item.action,kind:item.kind,evidence,rationale:item.rationale};
    if (item.target_id) compact.target=alias[item.target_id];
    if (item.clear_fields?.length) compact.clear_fields=item.clear_fields;
    for (const k of TG.night.fields) if (!TG.blank(item[k])) compact[k]=item[k];
    return [compact];
  });
  const payload={protocol:TG.night.protocol,end_utc:run.end,primary:primary.map(pack),context:context.map(pack),existing};
  if (stage.startsWith('AUDIT')) payload.candidates=view;
  return {payload,refs,targets,primary:primary.map(r=>alias[r]),baseTargets:targetIds};
};

TG.nightJob = function(run,blocks,stage,env,candidates = []) {
  const input=TG.nightInput(run,blocks,stage,candidates);
  const canonical=JSON.stringify(input.payload);
  if (canonical.length>45000) throw Error('JOB_CELL_TOO_LARGE');
  const blockIds=blocks.map(b=>b.number);
  const id=run.id+'.'+stage+'.'+blockIds.join('-');
  return {id,stage,blockIds,token:TG.hash([id,canonical],env),input,
    primaryCount:input.primary.length,state:'READY',published:false};
};

TG.nightNewRun = function(snap,start,end,tasks,env) {
  const run={id:'R-'+env.uuid(),start,end,created:env.now(),collector:snap.collector,
    coverage:snap.collector.status,source:{digest:snap.digest,rows:snap.messages.length,duplicates:snap.duplicates,invalid:snap.invalid},
    tasks:Object.fromEntries(tasks.map(t=>[t.task_id,t])),written:{},
    messages:Object.fromEntries(snap.messages.map(m=>[m.ref,m])),blocks:[],jobs:{},notes:[],ops:[]};
  if (snap.invalid) run.coverage='SOURCE_LIMITED';
  const planned=TG.planBlocks(snap.messages,tasks,env,{maxPrimary:28,maxPrimaryChars:10500});
  for (const b of planned) {
    run.blocks.push({...b,results:{},audit:''});
    for (const stage of ['CALENDAR','TASKS']) {
      const job=TG.nightJob(run,[b],stage,env);
      run.jobs[job.id]=job;
    }
  }
  return run;
};

TG.nightNormalize = function(run,job,raw) {
  if (typeof raw!=='string' || raw.length>45000) throw Error('RESULT_BAD_SIZE');
  const value=TG.json(raw,null);
  const keys=['seen','seen_targets','items','review'];
  if (!value || Array.isArray(value) || Object.keys(value).length!==keys.length ||
      keys.some(key=>!Array.isArray(value[key]))) throw Error('RESULT_BAD_SHAPE');
  const equalSet=(marked,expected)=>marked.length===expected.length && new Set(marked).size===marked.length && expected.every(id=>marked.includes(id));
  if (!equalSet(value.seen,job.input.primary) || !equalSet(value.seen_targets,Object.keys(job.input.targets))) throw Error('RESULT_COVERAGE_MISMATCH');
  if (value.items.length>35 || value.review.length>20) throw Error('RESULT_TOO_MANY_ITEMS');
  const refs=job.input.refs,targets=job.input.targets;
  const asRefs=evidence=>{
    if (!Array.isArray(evidence) || !evidence.length || evidence.some(ref=>typeof ref!=='string'||!Object.hasOwn(refs,ref))) throw Error('RESULT_UNKNOWN_EVIDENCE');
    return evidence.map(ref=>refs[ref]);
  };
  const scope=TG.night.stage[job.stage];
  const allowed=new Set(['action','kind','target','evidence','clear_fields','rationale',...TG.night.fields]);
  const checked=value.items.map(x=>{
    if (!x || typeof x!=='object' || Array.isArray(x) || Object.keys(x).some(k=>!allowed.has(k)) ||
      !['NEW','UPDATE','DEFER'].includes(x.action) || !['TASK','EVENT'].includes(x.kind) || scope && x.kind!==scope ||
      x.target && !Object.hasOwn(targets,x.target) ||
      typeof x.rationale!=='string' || !x.rationale.trim() || x.rationale.length>700) throw Error('RESULT_BAD_ITEM');
    if (x.action==='NEW' && x.kind==='EVENT' && (!x.event_start || !['CONFIRMED','CONDITIONAL'].includes(x.acceptance_state) ||
      x.event_confirmed!==(x.acceptance_state==='CONFIRMED'))) throw Error('RESULT_EVENT_CONFIRMATION');
    if (x.action==='NEW' && x.kind==='TASK' && !['CONFIRMED','CONDITIONAL','PENDING'].includes(x.acceptance_state)) throw Error('RESULT_TASK_ACCEPTANCE');
    if (x.kind==='TASK' && ['event_start','event_end','event_confirmed','end_confirmed','location'].some(k=>!TG.blank(x[k]))) throw Error('RESULT_TASK_HAS_EVENT_FIELDS');
    if (['title','assignee','location','context','result','condition'].some(k=>typeof x[k]==='string' && x[k].length>(k==='context'?3500:500))) throw Error('RESULT_FIELD_TOO_LONG');
    const out={action:x.action,kind:x.kind,target_id:targets[x.target] || null,evidence:asRefs(x.evidence),
      rationale:x.rationale,clear_fields:x.clear_fields ?? []};
    for (const k of TG.night.fields) out[k]=x[k] ?? null;
    return out;
  });
  const review=value.review.map(r=>{
    if (!r || typeof r!=='object' || Object.keys(r).length!==3 ||
      typeof r.code!=='string' || !/^[A-Z0-9_]{1,45}$/.test(r.code) || typeof r.detail!=='string'||!r.detail.trim() ||
      r.detail.length>700) throw Error('RESULT_BAD_REVIEW');
    return {code:r.code,detail:r.detail,evidence:asRefs(r.evidence)};
  });
  const lookup=Object.values(targets).map(id=>run.tasks[id]);
  const visible=Object.values(refs).map(ref=>run.messages[ref]);
  TG.validateRoleOutput(job.stage.startsWith('AUDIT')?'audit':scope==='EVENT'?'calendar':'tasks',
    {items:checked,defects:[],exclusions:[]},{primary:visible,existing:lookup});
  return {items:checked,review};
};

TG.nightNote = function(run,code,ref) {
  const entry={code,ref:ref || ''};
  if (!run.notes.some(x=>TG.equal(x,entry))) run.notes.push(entry);
};

TG.nightIngest = function(run,row) {
  const job=run.jobs[row[0]];
  if (!job || job.stage!==row[1] || job.token!==row[2]) throw Error('RESULT_JOB_TOKEN_MISMATCH');
  // Unknown-response replay must work after an input row has been compacted.
  if (job.output && job.raw===row[3]) return 'REPLAY';
  if (!job.input) return 'LATE_DUPLICATE';
  const result=TG.nightNormalize(run,job,row[3]);
  if (job.output) {
    if (TG.equal(job.output,result)) return 'REPLAY';
    TG.nightNote(run,'DIVERGENT_JOB_RESULTS',job.id);
    if (!job.sealed) job.state='REVIEW';
    return 'CONFLICT';
  }
  job.raw=row[3];
  job.output=result;
  job.state='ACCEPTED';
  for (const b of run.blocks.filter(x=>job.blockIds.includes(x.number))) {
    b.results[job.stage]=job.id;
  }
  return 'ACCEPTED';
};

TG.nightAuditJobs = function(run,env,calendarFallback=false) {
  const pending=run.blocks.filter(b=>!b.audit &&
    ['CALENDAR','TASKS'].every(stage=>run.jobs[b.results[stage]]?.state==='ACCEPTED'));
  const byNumber=new Map(pending.map(b=>[b.number,b]));
  const keysByBlock=new Map(pending.map(b=>[b.number,new Set()]));
  const groups=TG.candidateGroups(run,pending.map(b=>({...b,results:{
    tasks:run.jobs[b.results.TASKS].output, calendar:run.jobs[b.results.CALENDAR].output
  }})));
  const groupByItem=new Map(groups.flatMap((g,index)=>g.items.map(x=>[TG.canonical(x),index])));
  for (const b of pending) {
    const keys=keysByBlock.get(b.number);
    for (const stage of ['CALENDAR','TASKS']) for (const x of run.jobs[b.results[stage]].output.items) {
      const i=groupByItem.get(TG.canonical(x));
      if (i!==undefined) keys.add(i);
    }
  }
  const processed=new Set();
  for (const seed of pending) {
    if (processed.has(seed.number)) continue;
    const group=[seed];
    const keys=new Set(keysByBlock.get(seed.number));
    // Related blocks share candidate identities across chats. Keep packets bounded.
    for (const p of pending) {
      if (p.number===seed.number || processed.has(p.number) || group.length>=3 ||
          group.reduce((n,b)=>n+b.primary.length,0)+p.primary.length>68) continue;
      if ([...keysByBlock.get(p.number)].some(key=>keys.has(key))) {
        group.push(p);
        keysByBlock.get(p.number).forEach(key=>keys.add(key));
      }
    }
    const items=[...new Map(group.flatMap(b=>['CALENDAR','TASKS'].flatMap(stage=>run.jobs[b.results[stage]].output.items))
      .map(x=>[TG.canonical(x),x])).values()];
    let job;
    try { job=TG.nightJob(run,group,'AUDIT',env,items); }
    catch(error) {
      if (group.length===1) { TG.nightNote(run,TG.safeError(error),String(seed.number)); continue; }
      const own=['CALENDAR','TASKS'].flatMap(stage=>run.jobs[seed.results[stage]].output.items);
      job=TG.nightJob(run,[seed],'AUDIT',env,own);
    }
    run.jobs[job.id]=job;
    for (const id of job.blockIds) {
      const b=byNumber.get(id);
      b.audit=job.id;
      run.jobs[b.results.CALENDAR].sealed=true;
      run.jobs[b.results.TASKS].sealed=true;
      processed.add(id);
    }
  }
  if (calendarFallback) for (const b of run.blocks) {
    const result=run.jobs[b.results.CALENDAR];
    if (b.audit || b.calendarAudit || result?.state!=='ACCEPTED') continue;
    try {
      const job=TG.nightJob(run,[b],'AUDIT_CAL',env,result.output.items);
      b.calendarAudit=job.id;
      run.jobs[job.id]=job;
      result.sealed=true;
    } catch(error) { TG.nightNote(run,TG.safeError(error),String(b.number)); }
  }
};

TG.nightDuplicateRisk = function(item,tasks) {
  if (item.action!=='NEW') return false;
  const words=TG.tokens(item.title);
  const when=item.kind==='EVENT'?item.event_start:item.due_at;
  return tasks.some(t=>{
    if (t.kind!==item.kind || TG.closed(t.status)) return false;
    const previous=t.kind==='EVENT'?t.event_start:t.due_at;
    if (when && previous && String(when).slice(0,10)!==String(previous).slice(0,10)) return false;
    const target=new Set(TG.tokens(t.title));
    const overlap=words.filter(w=>target.has(w)).length;
    return t.title.trim().toLowerCase()===String(item.title).trim().toLowerCase() ||
      overlap>=2 && overlap/Math.max(words.length,target.size)>=.68;
  });
};

TG.nightAdvance = function(run,env,io,shadow,save) {
  const planned=Object.values(run.jobs).filter(j=>j.stage.startsWith('AUDIT') && j.state==='ACCEPTED' && !j.sealed);
  for (const job of planned) {
    job.sealed=true;
    for (const item of job.output.items) {
      if (item.action==='DEFER') TG.nightNote(run,'AUDIT_DEFER',job.id);
      else run.ops.push({job:job.id,state:'PLAN',item});
    }
    for (const review of job.output.review) TG.nightNote(run,review.code,job.id);
  }
  if (planned.length) save(run);
  const runnable=run.ops.filter(o=>['PLAN','PENDING'].includes(o.state)).slice(0,8);
  // Model aliases already validated. Buffer mutations use only the single writer.
  for (const op of runnable) {
    try {
      if (op.state==='PLAN') {
        if (op.item.action==='NEW' && (io.createAnchor(op.item.kind,op.item.evidence,op.item.title,op.item.event_start || '',op.item.due_at || '') ||
          run.ops.some(prev=>prev!==op && prev.state==='SHADOW' && prev.item?.action==='NEW' && prev.item.kind===op.item.kind &&
            prev.item.title===op.item.title && TG.equal(prev.item.event_start,op.item.event_start) && TG.equal(prev.item.due_at,op.item.due_at) &&
            prev.item.evidence.some(ref=>op.item.evidence.includes(ref))))) {
          op.state='NO_CHANGE';
          save(run);
          continue;
        }
        const prior=io.allTasks().concat(run.ops.filter(o=>o.state==='SHADOW' && o.intent?.event_type==='CREATE')
          .map(o=>TG.json(o.intent.patch_json).changes));
        if (TG.nightDuplicateRisk(op.item,prior)) {
          op.state='REVIEW';
          TG.nightNote(run,'POSSIBLE_DUPLICATE',op.job);
        } else {
          op.intent=TG.makeIntent(op.item,run.messages,io,env,run);
          op.state=op.intent ? shadow?'SHADOW':'PENDING' : 'NO_CHANGE';
        }
        save(run);
      }
      if (op.state==='PENDING') {
        op.state=TG.commitIntent(op.intent,io);
        if (op.state==='APPLIED') run.written[op.intent.task_id]=io.getTask(op.intent.task_id).revision;
        else TG.nightNote(run,'BUFFER_CONFLICT',op.job);
        save(run);
      }
    } catch(error) {
      const code=TG.safeError(error);
      TG.nightNote(run,code,op.job);
      op.failures=(op.failures || 0)+1;
      if (op.failures>=4 || /^(INVALID_|STALE_AGENT_|UPDATE_TARGET_|MISSING_EVIDENCE|CLEAR_)/.test(code)) op.state='REVIEW';
      save(run);
    }
  }
  const closed=run.blocks.every(b=>b.audit && run.jobs[b.audit]?.sealed) &&
    !run.ops.some(o=>['PLAN','PENDING'].includes(o.state));
  if (closed) run.finished=env.now();
  return run;
};

TG.nightSummary = function(run) {
  const stages={};
  for (const s of Object.keys(TG.night.stage)) {
    const jobs=Object.values(run.jobs).filter(j=>j.stage===s);
    stages[s]={ready:jobs.filter(j=>j.state==='READY').length,accepted:jobs.filter(j=>j.state==='ACCEPTED').length,
      review:jobs.filter(j=>j.state==='REVIEW').length,primary_checked:jobs.filter(j=>j.state==='ACCEPTED').reduce((n,j)=>n+j.primaryCount,0)};
  }
  const operationCounts=Object.fromEntries([...new Set(run.ops.map(o=>o.state))]
    .map(state=>[state,run.ops.filter(o=>o.state===state).length]));
  const preview=run.ops.filter(op=>op.item).slice(0,24).map(op=>{
    const fields=op.intent ? TG.json(op.intent.patch_json).changes : op.item;
    return {kind:op.item.kind,action:op.item.action,state:op.state,target:op.item.target_id || '',
      title:fields.title || '',start:fields.event_start || '',end:fields.event_end || '',
      end_confirmed:fields.end_confirmed ?? null,location:fields.location || ''};
  });
  return {run_id:run.id,start_utc:run.start,end_utc:run.end,finished_at:run.finished || '',
    status:!run.finished?'IN_PROGRESS':run.coverage==='AVAILABLE_WINDOW_READ'&&!run.notes.length?'DONE':'PARTIAL',
    source:run.source,collector:run.collector,stages,operation_counts:operationCounts,preview,
    ops:run.ops.slice(0,45).map(o=>({kind:o.item?.kind || o.kind,
      action:o.item?.action || o.action,state:o.state,event_key:o.intent?.event_key || o.event_key || ''})),
    notes:run.notes.slice(-40)};
};

'use strict';

TG.nightQueue = function(properties) {
  const id=properties.getProperty('QUEUE_SPREADSHEET_ID');
  if (!id) throw Error('QUEUE_SPREADSHEET_ID_REQUIRED');
  if ([TG.ids.source,TG.ids.buffer,TG.ids.registry].includes(id)) throw Error('QUEUE_MUST_BE_SEPARATE');
  const book=SpreadsheetApp.openById(id);
  const sheets={jobs:book.getSheetByName('Jobs'),results:book.getSheetByName('Results'),control:book.getSheetByName('Control')};
  if (Object.values(sheets).some(x=>!x)) throw Error('QUEUE_TABS_MISSING');
  const mode=properties.getProperty('MODE');
  if (sheets.control.getRange('B2').getValue()!==mode) throw Error('QUEUE_MODE_MISMATCH');
  for (const [tab,headers] of [[sheets.jobs,TG.night.jobHeaders],[sheets.results,TG.night.resultHeaders]]) {
    if (!TG.equal(tab.getRange(1,1,1,headers.length).getValues()[0],headers)) throw Error('QUEUE_HEADER_MISMATCH');
  }
  function batch(requests) {
    if (requests.length) TG.ok(TG.google(TG.sheetRoot(id)+':batchUpdate',{method:'post',json:{requests}}),'QUEUE_WRITE');
  }
  const cell=value=>TG.blank(value)?{}:{userEnteredValue:TG.cellValue(value)};
  const row=values=>({values:values.map(cell)});
  function set(tab,r,c,values) {
    return {updateCells:{start:{sheetId:tab.getSheetId(),rowIndex:r-1,columnIndex:c-1},rows:[row(values)],fields:'userEnteredValue'}};
  }
  return {
    results(cursor) {
      const count=Math.min(160,Math.max(0,sheets.results.getLastRow()-cursor));
      if (!count) return [];
      const range=sheets.results.getRange(cursor+1,1,count,4), formulas=range.getFormulas();
      return range.getValues().map((data,i)=>({row:cursor+1+i,data,formula:formulas[i].some(Boolean)}));
    },
    publish(run) {
      const tab=sheets.jobs,n=tab.getLastRow();
      const index=new Map();
      if (n>1) tab.getRange(2,1,n-1,8).getValues().forEach((values,i)=>{
        const key=values[0];
        if (!key || !String(key).startsWith(run.id+'.')) return;
        if (index.has(key)) throw Error('DUPLICATE_QUEUE_JOB_ID');
        index.set(key,{row:i+2,values});
      });
      const requests=[],newRows=[];
      for (const job of Object.values(run.jobs)) {
        const stored=index.get(job.id);
        const state=job.purged?'CLOSED':job.state;
        const data=[job.id,job.stage,run.id,state,job.primaryCount,job.token,
          job.input && job.state==='READY'?JSON.stringify(job.input.payload):'',job.state==='REVIEW'?'REVIEW':''];
        if (stored) {
          if (stored.values[5]!==job.token) throw Error('QUEUE_INPUT_TOKEN_CHANGED');
          if (!TG.equal(stored.values,data)) requests.push(set(tab,stored.row,1,data));
        } else newRows.push(row(data));
      }
      while (newRows.length) requests.push({appendCells:{sheetId:tab.getSheetId(),rows:newRows.splice(0,12),fields:'userEnteredValue'}});
      for (let i=0;i<requests.length;i+=16) batch(requests.slice(i,i+16));
    },
    retire(run) {
      const tab=sheets.results;
      const rows=Object.values(run.jobs).filter(job=>job.receipt_row);
      if (!rows.length) return;
      const top=Math.min(...rows.map(job=>job.receipt_row)), bottom=Math.max(...rows.map(job=>job.receipt_row));
      if (bottom-top>1500) return;
      const values=tab.getRange(top,1,bottom-top+1,4).getValues();
      const requests=rows.flatMap(job=>{
        const row=values[job.receipt_row-top];
        return row[0]===job.id && row[2]===job.token && row[3] ?
          [set(tab,job.receipt_row,4,[''])] : [];
      });
      for (let i=0;i<requests.length;i+=120) batch(requests.slice(i,i+120));
    },
    dashboard(state,summaries) {
      const last=Math.max(2,sheets.jobs.getLastRow());
      const states=last>1?sheets.jobs.getRange(2,4,last-1,1).getValues():[];
      const oldest=states.findIndex(r=>r[0]==='READY');
      const first=oldest<0?Math.max(2,last-80):oldest+2;
      let report=JSON.stringify(summaries);
      if (report.length>44000) report=JSON.stringify(summaries.map(r=>({...r,preview:r.preview?.slice(0,5),ops:[]})));
      const rows=[
        ['protocol',TG.night.protocol],['mode',mode],['job_scan_first',first],['job_scan_last',last],
        ['results_sheet_id',sheets.results.getSheetId()],['last_worker_utc',state.last_tick || ''],
        ['last_snapshot_day_msk',state.last_day || ''],['active_runs',state.runs.filter(x=>!x.closed).length],
        ['alerts_json',JSON.stringify(state.alerts || {})],['summaries_json',report]
      ];
      const request={updateCells:{start:{sheetId:sheets.control.getSheetId(),rowIndex:0,columnIndex:0},rows:rows.map(row),fields:'userEnteredValue'}};
      batch([request]);
    }
  };
};

TG.nightCurrentDay = function(instant) {
  const day=TG.localDay(instant),start=day+'T02:00:00+03:00';
  return Date.parse(instant)>=Date.parse(start)?day:TG.localDay(TG.iso(Date.parse(start)-86400000));
};

TG.nightCompact = function(run) {
  if (!run.finished || run.compacted) return;
  const reviewRefs=new Set([
    ...Object.values(run.jobs).flatMap(j=>(j.output?.review || []).flatMap(d=>d.evidence)),
    ...run.ops.filter(op=>['REVIEW','CONFLICT'].includes(op.state)).flatMap(op=>op.item?.evidence || [])
  ]);
  run.review_messages=Object.fromEntries([...reviewRefs].filter(ref=>run.messages[ref]).slice(0,120).map(ref=>[ref,run.messages[ref]]));
  run.final=TG.nightSummary(run);
  run.tasks={}; run.messages={}; run.blocks=[];
  for (const job of Object.values(run.jobs)) {
    delete job.input; delete job.raw; delete job.output;
    job.purged=true;
  }
  run.ops=run.final.ops;
  run.compacted=true;
};

TG.nightRecovery = function(io,env,state) {
  const pending=io.pending();
  for (let n=0;n<Math.min(pending.length,8);n++) {
    const p=(state.recovery_cursor || 0)%pending.length;
    state.recovery_cursor=p+1;
    const item=pending[p];
    try {
      if (TG.eventKey(item.task_id,item.source_ref,item.event_type,env)!==item.event_key) throw Error('PENDING_EVENT_KEY_MISMATCH');
      TG.applyPatch(item,io);
    } catch(error) {
      TG.alert(state,'PENDING_BUFFER_REVIEW',TG.safeError(error),env.now());
    }
  }
};

TG.nightSync = function(io,config,env,state) {
  const tasks=TG.safeTasks(io.allTasks()).valid;
  const adapter=TG.syncIO(config,env);
  state.sync_counts=state.sync_counts || {};
  for (let n=0;n<Math.min(2,tasks.length);n++) {
    const i=(state.sync_cursor || 0)%tasks.length;
    state.sync_cursor=i+1;
    try {
      const result=TG.syncOne(tasks[i],adapter,env);
      state.sync_counts[result.state]=(state.sync_counts[result.state] || 0)+1;
      if (['RETRY','REVIEW'].includes(result.state)) TG.alert(state,'SYNC_'+result.state,result.error || result.state,env.now());
    } catch(error) {
      TG.alert(state,'SYNC_ERROR',TG.safeError(error),env.now());
    }
  }
};

TG.nightJournalRun = function(run,status) {
  const id=TG.ids.buffer;
  const existing=TG.sheets.rows(id,'Runs').find(row=>row.data.run_id===run.id);
  const json=JSON.stringify(run.final || TG.nightSummary(run));
  const fields={run_id:run.id,started_at_utc:run.created,finished_at_utc:run.finished || '',
    window_start_utc:run.start,window_end_utc:run.end,status,summary:json};
  if (existing) TG.sheets.change(id,[{tab:'Runs',row:existing.row,fields}]);
  else TG.sheets.append(id,'Runs',fields);
};

TG.nightRunTick = function({store,queue,env,io,mode,capture,config,continueWork}) {
  const state=store.control(), now=env.now(), day=TG.nightCurrentDay(now);
  const shadow=mode==='SHADOW';
  if (state.night_mode && state.night_mode!==mode) throw Error('STATE_FOLDER_MODE_MISMATCH');
  state.night_mode=mode;
  state.result_cursor=state.result_cursor || 1;
  state.alerts=state.alerts || {};
  state.runs=state.runs || [];
  if (state.last_day && Date.parse(day)-Date.parse(state.last_day)>86400000) TG.alert(state,'MISSED_SNAPSHOT',day,now);
  if (!state.capture && state.last_day!==day) {
    const start=TG.iso(Date.parse(now)-48*3600000);
    state.capture={day,start,end:now,id:'',retry_at:0};
    if (state.last_capture && state.last_capture<start) TG.alert(state,'SOURCE_RETENTION_GAP',start,now);
    store.saveControl(state);
  }
  if (state.capture && Date.parse(now)>=state.capture.retry_at) {
    const shot=state.capture;
    if (!shot.id && Date.parse(now)-Date.parse(shot.end)>6*3600000) {
      TG.alert(state,'SOURCE_CAPTURE_EXPIRED',shot.end,now);
      shot.start=TG.iso(Date.parse(now)-48*3600000); shot.end=now; shot.expired=true;
    }
    try {
      let run=shot.id && store.loadRun(shot.id);
      if (!run) {
        const snap=capture(shot.start,shot.end,env);
        const tasks=TG.safeTasks(io.allTasks());
        run=TG.nightNewRun(snap,shot.start,shot.end,tasks.valid,env);
        if (shot.expired || Date.parse(now)-Date.parse(shot.end)>15*60000) {
          run.coverage='SOURCE_LIMITED';
          TG.nightNote(run,'DELAYED_CAPTURE','');
        }
        if (tasks.invalid.length) TG.nightNote(run,'LEGACY_INVALID_ROWS',String(tasks.invalid.length));
        shot.id=run.id;
        store.saveControl(state);
        store.saveRun(run);
      }
      queue.publish(run);
      if (!shadow) TG.nightJournalRun(run,'RUNNING');
      if (!state.runs.some(x=>x.id===run.id)) state.runs.push({id:run.id,day:shot.day,closed:false});
      state.last_day=shot.day; state.last_capture=run.end; state.capture=null;
      delete state.alerts.SNAPSHOT_FAILED;
      store.saveControl(state);
    } catch(error) {
      if (state.capture) state.capture.retry_at=Date.parse(now)+10*60000;
      TG.alert(state,'SNAPSHOT_FAILED',TG.safeError(error),now);
      store.saveControl(state);
    }
  }

  const active=state.runs.filter(x=>!x.closed);
  const map=new Map();
  const getRun=id=>{
    if (!map.has(id)) map.set(id,store.loadRun(id));
    return map.get(id);
  };
  const changed=new Map();
  let cursor=state.result_cursor;
  for (const {row,data,formula} of queue.results(cursor)) {
    if (!continueWork()) break;
    try {
      if (formula || data.length!==4 || data.some(x=>typeof x!=='string')) throw Error('RESULT_NOT_RAW_STRING');
      const runId=data[0].split('.')[0];
      if (!active.some(x=>x.id===runId)) { cursor=row; continue; }
      const run=getRun(runId);
      if (!run) throw Error('MISSING_RUN_STATE');
      if (TG.nightIngest(run,data)==='ACCEPTED') run.jobs[data[0]].receipt_row=row;
      changed.set(run.id,run);
    } catch(error) {
      TG.alert(state,'REJECTED_ANALYSIS_RESULT',TG.safeError(error),now);
    }
    cursor=row;
  }
  for (const run of changed.values()) store.saveRun(run);
  state.result_cursor=cursor;
  store.saveControl(state);

  for (const entry of active) {
    if (!continueWork()) break;
    const run=getRun(entry.id);
    if (!run) { TG.alert(state,'MISSING_RUN_STATE',entry.id,now); continue; }
    const auditGate=Date.parse(entry.day+'T04:30:00+03:00');
    const extracted=run.blocks.every(b=>b.results.CALENDAR && b.results.TASKS);
    if (!run.finished && (Date.parse(now)>=auditGate || extracted)) {
      TG.nightAuditJobs(run,env,Date.parse(now)>=Date.parse(entry.day+'T04:45:00+03:00'));
      store.saveRun(run);
      TG.nightAdvance(run,env,io,shadow,value=>store.saveRun(value));
    }
    if (run.finished) {
      TG.nightCompact(run);
      store.saveRun(run);
      if (!shadow) TG.nightJournalRun(run,run.final.status);
    }
    queue.publish(run);
    if (run.finished) {
      queue.retire?.(run);
      entry.closed=true;
    }
    if (!entry.closed && Date.parse(now)>Date.parse(entry.day+'T06:10:00+03:00')) {
      TG.alert(state,'ANALYSIS_BACKLOG','OPEN_AFTER_0610',now);
      if (!shadow && !entry.partial_logged) {
        TG.nightJournalRun(run,'PARTIAL');
        entry.partial_logged=true;
      }
    }
  }
  if (!shadow && continueWork()) TG.nightRecovery(io,env,state);
  if (!shadow && config && continueWork()) TG.nightSync(io,config,env,state);
  state.last_tick=env.now();
  store.saveControl(state);
  const summaries=state.runs.slice(-4).map(x=>getRun(x.id)).filter(Boolean).map(r=>r.final || TG.nightSummary(r));
  queue.dashboard(state,summaries);
  return summaries;
};

// Run in a private standalone Apps Script project after configuring MODE and STATE_FOLDER_ID.
function createNightQueue() {
  const p=PropertiesService.getScriptProperties();
  const mode=p.getProperty('MODE');
  if (!['SHADOW','LIVE'].includes(mode) || mode==='LIVE' && p.getProperty('CUTOVER_CONFIRMED')!=='YES') throw Error('MODE_DISABLED');
  const lock=LockService.getScriptLock();
  if (!lock.tryLock(1000)) throw Error('WORKER_BUSY');
  try {
    if (p.getProperty('QUEUE_SPREADSHEET_ID')) throw Error('QUEUE_ALREADY_CONFIGURED');
    const book=SpreadsheetApp.create('TG Night '+mode+' Queue');
    const jobs=book.getSheets()[0]; jobs.setName('Jobs');
    const results=book.insertSheet('Results'), control=book.insertSheet('Control');
    jobs.getRange(1,1,1,8).setValues([TG.night.jobHeaders]); jobs.setFrozenRows(1);
    results.getRange(1,1,1,4).setValues([TG.night.resultHeaders]); results.setFrozenRows(1);
    control.getRange(1,1,5,2).setValues([
      ['protocol',TG.night.protocol],['mode',mode],['job_scan_first',2],['job_scan_last',2],['results_sheet_id',results.getSheetId()]
    ]);
    SpreadsheetApp.flush();
    p.setProperty('QUEUE_SPREADSHEET_ID',book.getId());
    const data={queue_id:book.getId(),results_sheet_id:results.getSheetId(),url:book.getUrl()};
    console.log(JSON.stringify(data));
    return data;
  } finally { lock.releaseLock(); }
}

function verifyNightShadow() {
  const p=PropertiesService.getScriptProperties();
  if (p.getProperty('MODE')!=='SHADOW') throw Error('SHADOW_MODE_REQUIRED');
  TG.ensureSchemas();
  TG.privateState(p).control();
  TG.nightQueue(p);
  return {state:'SHADOW_READY',calendar_write:false,jira_write:false};
}

function installNightShadowTimer() {
  verifyNightShadow();
  if (!ScriptApp.getProjectTriggers().some(x=>x.getHandlerFunction()==='nightTick')) {
    ScriptApp.newTrigger('nightTick').timeBased().everyMinutes(5).create();
  }
}

function nightTick() {
  const lock=LockService.getScriptLock();
  if (!lock.tryLock(1000)) return {state:'BUSY'};
  try {
    const limit=Date.now()+175000,p=PropertiesService.getScriptProperties(),mode=p.getProperty('MODE');
    if (mode!=='SHADOW' && (mode!=='LIVE'||p.getProperty('CUTOVER_CONFIRMED')!=='YES')) return {state:'DISABLED'};
    const env=TG.env(),store=TG.privateState(p),queue=TG.nightQueue(p),io=TG.bufferIO();
    const delivery=p.getProperty('DELIVERY') || 'APPS_SCRIPT';
    if (!['APPS_SCRIPT','EXISTING_SYNC'].includes(delivery)) throw Error('UNKNOWN_DELIVERY_MODE');
    const config=mode==='LIVE' && delivery==='APPS_SCRIPT'?TG.config(p,env):null;
    if (config && !config.jira_headers) throw Error('JIRA_CREDENTIALS_REQUIRED');
    if (!CacheService.getScriptCache().get('night_schema_ok')) {
      TG.ensureSchemas();
      CacheService.getScriptCache().put('night_schema_ok','yes',900);
    }
    return TG.nightRunTick({mode,env,store,queue,io,config,capture:TG.capture,continueWork:()=>Date.now()<limit});
  } finally { lock.releaseLock(); }
}
