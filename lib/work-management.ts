import type {WorkItem,WorkPerson} from './work-planning';
export function completionDay(t:WorkItem){return t.completed_at?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t.completed_at)):null;}
export function taskTone(t:WorkItem,today:string){
 if(t.state==='done'){const day=completionDay(t);return day&&t.due_date?(day>t.due_date?'late':'ontime'):'neutral';}
 if(t.due_date&&t.due_date<today)return 'late';
 if(/khẩn|gấp/i.test(t.info.priority||''))return 'urgent';
 return 'neutral';
}
export function workStats(rows:WorkItem[],today:string){
 const unique=[...new Map(rows.map(t=>[t.id,t])).values()];
 const done=unique.filter(t=>t.state==='done');const assessed=done.filter(t=>t.due_date&&t.completed_at);
 const ontime=assessed.filter(t=>completionDay(t)!<=t.due_date!).length;
 return {total:unique.length,done:done.length,planned:unique.filter(t=>t.state==='planned').length,active:unique.filter(t=>!['done','planned'].includes(t.state)).length,late:unique.filter(t=>t.state!=='done'&&t.due_date&&t.due_date<today).length,ontime,assessed:assessed.length,rate:assessed.length?Math.round(ontime/assessed.length*100):null};
}
export function personTone(p:WorkPerson){const title=(p.position_short||p.name).toUpperCase();if(/^PCVP\b/.test(title))return 'pcvp';if(/^CVP\b/.test(title))return 'cvp';if(/^(PB\b|PTB\b|PHÓ BAN)/.test(title))return 'deputy';if(/^(TB\b|TRƯỞNG BAN)/.test(title))return 'chief';return 'normal';}
export function personTasks(rows:WorkItem[],id:string){return rows.filter(t=>t.owner_id===id||t.lead_id===id||t.helpers.includes(id));}

export function personOrder(p:WorkPerson){const rank=personTone(p);return ({cvp:0,pcvp:1,chief:2,deputy:3} as Record<string,number>)[rank]??(p.level==='manager'?4:5);}
