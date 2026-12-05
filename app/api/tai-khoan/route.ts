import {NextRequest,NextResponse} from 'next/server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
function json(data:unknown,status=200){return NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});}
export async function POST(req:NextRequest){
 if(req.headers.get('origin')!==req.nextUrl.origin)return json({error:'Yêu cầu không hợp lệ.'},403);
 const token=req.cookies.get('learning_session')?.value;if(!token)return json({error:'Vui lòng đăng nhập lại.'},401);
 const base=process.env.SUPABASE_URL?.replace(/\/$/,''),key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!base||!key)return json({error:'Chưa cấu hình tài khoản.'},503);
 const call=(path:string,method='GET',body?:unknown,bearer=token)=>fetch(base+path,{method,headers:{apikey:key,Authorization:'Bearer '+bearer,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(15000)});
 try{
 const raw=await req.text();if(raw.length>1500)return json({error:'Nội dung quá dài.'},413);
 const p=JSON.parse(raw);
 if(p?.op!=='changePassword'||typeof p.currentPassword!=='string'||!p.currentPassword||p.currentPassword.length>128||typeof p.newPassword!=='string'||typeof p.confirmPassword!=='string')return json({error:'Vui lòng nhập đầy đủ mật khẩu.'},400);
 const auth=await call('/auth/v1/user');if(!auth.ok)return json({error:'Phiên đăng nhập đã hết hạn.'},401);const u=await auth.json();
 const record=await call('/rest/v1/learning_people?id=eq.'+encodeURIComponent(u.id)+'&active=eq.true&deleted_at=is.null&select=id,username,role','GET',undefined,key);
 if(!record.ok)throw Error('Chưa kiểm tra được tài khoản.');const me=(await record.json())[0];if(!me)return json({error:'Tài khoản không còn hoạt động.'},403);
 if(me.role==='member'?!/^[0-9]{6}$/.test(p.newPassword):p.newPassword.length<10||p.newPassword.length>128)return json({error:me.role==='member'?'Mật khẩu mới phải gồm đúng 6 chữ số.':'Mật khẩu mới cần từ 10 đến 128 ký tự.'},400);
 if(p.newPassword!==p.confirmPassword)return json({error:'Mật khẩu nhập lại chưa khớp.'},400);
 if(p.newPassword===p.currentPassword)return json({error:'Mật khẩu mới cần khác mật khẩu hiện tại.'},400);
 const verified=await call('/auth/v1/token?grant_type=password','POST',{email:`${me.username}@vptct.internal`,password:p.currentPassword},key);
 if(!verified.ok)return json({error:verified.status===429?'Bạn thử quá nhiều lần. Vui lòng chờ rồi thử lại.':'Mật khẩu hiện tại chưa đúng hoặc chưa xác minh được. Mật khẩu chưa thay đổi.'},verified.status===429?429:400);
 const fresh=await verified.json();if(fresh.user?.id!==me.id||!fresh.access_token)return json({error:'Không xác minh được đúng tài khoản.'},403);
 const changed=await call('/auth/v1/user','PUT',{password:p.newPassword},fresh.access_token);
 if(!changed.ok)return json({error:'Chưa đổi được mật khẩu. Kiểm tra yêu cầu mật khẩu của hệ thống hoặc liên hệ cán bộ phụ trách.'},400);
 // Revoke refresh sessions where possible. Already-issued access JWTs expire normally.
 try{await call('/auth/v1/logout?scope=global','POST',undefined,fresh.access_token);}catch{}
 const response=json({ok:true,message:'Đã đổi mật khẩu. Vui lòng đăng nhập lại bằng mật khẩu mới.'});response.cookies.delete('learning_session');return response;
 }catch{return json({error:'Chưa hoàn tất yêu cầu. Nếu kết nối bị ngắt sau khi lưu, thử đăng nhập bằng mật khẩu mới trước khi đổi lại.'},400);}
}
