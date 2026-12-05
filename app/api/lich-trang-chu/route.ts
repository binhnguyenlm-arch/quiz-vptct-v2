import {NextResponse} from 'next/server';
export const dynamic='force-dynamic';
export async function GET(){try{
 const base=process.env.SUPABASE_URL?.replace(/\/$/,''),key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!base||!key)throw Error();
 const r=await fetch(base+'/rest/v1/rpc/work_home_week',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:'{}',cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error();const d=await r.json();if(!d.from||!d.to||!Array.isArray(d.rows))throw Error();
 return NextResponse.json({from:d.from,to:d.to,rows:d.rows.map((x:Record<string,unknown>)=>({id:x.id,date:x.date,time:x.time,title:x.title,place:x.place,person:x.person,field:x.field,color:x.color,party:x.party,host:x.host,command:x.command,execution:x.execution,due_date:x.due_date,deadline_note:x.deadline_note,result:x.result,state:x.state,quality:x.quality}))},{headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({error:'Chưa tải được lịch tuần. Vui lòng thử lại.'},{status:503});}}
