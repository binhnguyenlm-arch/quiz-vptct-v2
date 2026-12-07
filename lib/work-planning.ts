export type WorkPerson={id:string;name:string;unit_id:string|null;level:string|null;given_name?:string;position_short?:string};
export type WorkCategory={id:string;kind:string;name:string;code:string;color:string;active:boolean;system_key?:string|null};
export type WorkItem={id:string;title:string;field_id:string;category_id:string|null;unit_id:string;owner_id:string;lead_id:string;helpers:string[];work_date:string;due_date:string|null;state:string;accepted:boolean;result:string;version:number;updated_at:string;completed_at:string|null;info:Record<string,string>};
export const workStates:Record<string,string>={planned:'Chưa thực hiện',active:'Đang thực hiện',waiting:'Chờ phối hợp / phê duyệt',reported:'Đã báo hoàn thành',done:'Đã xác nhận hoàn thành'};
export function vietnamDate(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
export function workPeriod(mode:string,date:string){const d=new Date(date+'T12:00:00Z');if(!Number.isFinite(d.getTime()))return {from:'',to:''};if(mode==='month'){d.setUTCDate(1);const from=d.toISOString().slice(0,10);d.setUTCMonth(d.getUTCMonth()+1);d.setUTCDate(0);return {from,to:d.toISOString().slice(0,10)};}d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);const from=d.toISOString().slice(0,10);d.setUTCDate(d.getUTCDate()+6);return {from,to:d.toISOString().slice(0,10)};}
export function workDueLabel(t:WorkItem,today:string){if(t.state==='done')return '';if(!t.due_date)return 'Chưa có hạn cụ thể';if(t.due_date<today)return 'Quá hạn';if(t.due_date<=new Date(Date.parse(today+'T12:00:00Z')+2*86400000).toISOString().slice(0,10))return 'Gần hạn';return '';}

// Keep command personnel in their own column in both the schedule and Word export.
export function workPersonnel(t:WorkItem,people:WorkPerson[]){
 const person=(id:string)=>people.find(p=>p.id===id);
 const name=(id:string)=>person(id)?.name||'Tài khoản không còn hoạt động';
 const assigned=[t.owner_id,t.lead_id,...t.helpers];
 const commands=[...new Set([...(t.info.command_ids||'').split(',').filter(Boolean),...assigned.filter(id=>person(id)?.level==='command')])];
 const commandNames=commands.map(name);
 if(t.info.command&&!commandNames.includes(t.info.command))commandNames.push(t.info.command);
 const execution:string[]=[];
 if(!commands.includes(t.owner_id))execution.push(name(t.owner_id));
 if(t.lead_id!==t.owner_id&&!commands.includes(t.lead_id))execution.push('Chủ trì: '+name(t.lead_id));
 const helpers=t.helpers.filter(id=>!commands.includes(id)&&id!==t.owner_id&&id!==t.lead_id);
 if(helpers.length)execution.push('Phối hợp: '+helpers.map(name).join(', '));
 return {command:commandNames.join('\n')||'—',execution:execution.join('\n')||'—'};
}

export function workDayLabel(date:string){
 const d=new Date(date+'T12:00:00Z');
 if(!Number.isFinite(d.getTime()))return date;
 return ['CN','T.Hai','T.Ba','T.Tư','T.Năm','T.Sáu','T.Bảy'][d.getUTCDay()]+'\n'+date.slice(8,10)+'/'+date.slice(5,7);
}
export function compareWorkTime(a:{time?:string;place?:string;host?:string},b:{time?:string;place?:string;host?:string}){
 const rank=(v:typeof a)=>!v.time?.trim()?2:v.place?.trim()&&v.host?.trim()?0:1;
 return rank(a)-rank(b)||(a.time?.trim()||'99:99').localeCompare(b.time?.trim()||'99:99');
}
export function groupWorkDays(rows:WorkItem[]){
 const groups:{date:string;items:WorkItem[]}[]=[];
 for(const item of [...rows].sort((a,b)=>a.work_date.localeCompare(b.work_date)||compareWorkTime(a.info,b.info)||a.id.localeCompare(b.id))){
  const last=groups.at(-1);if(last?.date===item.work_date)last.items.push(item);else groups.push({date:item.work_date,items:[item]});
 }
 return groups;
}

// Presentation-only groups: original tasks remain separate for edits, counts and export.
export function contentGroups<T>(items:T[],key:(item:T)=>string|null){
 const groups:T[][]=[],known=new Map<string,T[]>();
 for(const item of items){const k=key(item);if(k&&known.has(k))known.get(k)!.push(item);else{const group=[item];groups.push(group);if(k)known.set(k,group);}}
 return groups.flatMap(group=>group.map((item,index)=>({item,first:index===0,count:group.length,group})));
}
