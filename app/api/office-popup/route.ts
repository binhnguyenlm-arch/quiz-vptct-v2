import {NextRequest,NextResponse} from 'next/server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const errors:Record<string,string>={FORBIDDEN:'Bạn không có quyền xem cuộc trao đổi này.',INVALID:'Nội dung chưa hợp lệ.',RATE_LIMIT:'Bạn gửi quá nhanh. Vui lòng chờ một phút.'};
function reply(data:unknown,status=200){return NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});}
async function db(path:string,body?:unknown,token?:string){
 const base=process.env.SUPABASE_URL?.replace(/\/$/,''),key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!base||!key)throw Error('Chưa cấu hình kết nối dữ liệu.');
 const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{apikey:key,Authorization:'Bearer '+(token||key),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(15000)});
 const d=await r.json();if(!r.ok)throw Error(errors[d.message]||'Chưa kết nối được popup. Kiểm tra đã chạy SQL 032.');return d;
}
async function identity(req:NextRequest){
 const token=req.cookies.get('learning_session')?.value;if(!token)return null;
 const u=await db('/auth/v1/user',undefined,token);
 const people=await db('/rest/v1/learning_people?id=eq.'+encodeURIComponent(u.id)+'&active=eq.true&deleted_at=is.null&select=id');return people[0]||null;
}
export async function GET(req:NextRequest){
 try{const me=await identity(req);if(!me)return reply({error:'Vui lòng đăng nhập.'},401);
 const q=req.nextUrl.searchParams,op=q.get('op')||'inbox';if(!['inbox','messages'].includes(op))return reply({error:'Thao tác không hợp lệ.'},400);
 return reply(await db('/rest/v1/rpc/office_popup_action',{p:{actor:me.id,op,room:q.get('room'),before:q.get('before')}}));
 }catch(e){return reply({error:(e as Error).message},400);}
}
export async function POST(req:NextRequest){
 if(req.headers.get('origin')!==req.nextUrl.origin)return reply({error:'Yêu cầu không hợp lệ.'},403);
 try{const me=await identity(req);if(!me)return reply({error:'Vui lòng đăng nhập.'},401);
 const raw=await req.text();if(raw.length>10000)return reply({error:'Nội dung quá dài.'},413);
 const p=JSON.parse(raw);if(!p||Array.isArray(p)||!['send','read','read_notifications'].includes(p.op))return reply({error:'Thao tác không hợp lệ.'},400);
 // Only explicitly listed text fields reach the database; no files or caller-supplied identity.
 return reply(await db('/rest/v1/rpc/office_popup_action',{p:{op:p.op,room:p.room,body:p.body,client_id:p.client_id,upto:p.upto,actor:me.id}}));
 }catch(e){return reply({error:(e as Error).message},400);}
}
