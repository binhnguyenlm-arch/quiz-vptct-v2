'use client';
import {useState} from 'react';
import {WorkPerson} from '../lib/work-planning';
import s from './WorkPlanning.module.css';
export default function ScheduleManagerGrant({people,granted,onSave}:{people:WorkPerson[];granted:string[];onSave:()=>Promise<void>}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 return <details className={s.admin}><summary>Phân quyền Người quản lý lịch</summary><p className={s.hint}>Được xem và chỉnh sửa các đầu việc của toàn Văn phòng tại Lịch công tác tổng hợp. Quyền này không cấp quản trị tài khoản hoặc phân hệ khác.</p><div className={s.helpers}>{people.map(p=><label className={s.check} key={p.id}><input type="checkbox" disabled={busy} checked={granted.includes(p.id)} onChange={async e=>{const enabled=e.target.checked;setBusy(true);setMessage('');try{const r=await fetch('/api/ke-hoach-cong-tac',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'setScheduleManager',person_id:p.id,enabled})});const d=await r.json();if(!r.ok)throw Error(d.error);await onSave();setMessage('Đã cập nhật quyền cho '+p.name+'.');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}}/>{p.name}</label>)}</div>{message&&<p role="status">{message}</p>}</details>;
}
