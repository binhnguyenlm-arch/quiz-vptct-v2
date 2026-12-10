'use client';
import {useState} from 'react';
import WorkCreateForm from './WorkCreateForm';
import WorkGroupForm from './WorkGroupForm';
import type {WorkPerson,WorkCategory} from '../lib/work-planning';
import s from './WorkGroupForm.module.css';
export type AssignmentData={me:{id:string};admin:boolean;profile:{unit_id:string;level:string}|null;people:WorkPerson[];categories:WorkCategory[]};
export default function WorkAssignmentForm({data,busy,politicalOnly,onSave}:{data:AssignmentData;busy:boolean;politicalOnly:boolean;onSave:(v:Record<string,unknown>)=>Promise<boolean>}){
 const [mode,setMode]=useState('single'),[opened,setOpened]=useState(false);
 const allowed=data.admin||['manager','command'].includes(data.profile?.level||'');
 return <div>{allowed&&<div className={s.switcher} aria-label="Cách giao việc"><button type="button" disabled={busy} aria-pressed={mode==='single'} onClick={()=>setMode('single')}>Một công việc</button><button type="button" disabled={busy} aria-pressed={mode==='group'} onClick={()=>{setMode('group');setOpened(true);}}>Nhóm việc theo quy trình</button><span>Chọn mẫu đã lưu để giao lại nhanh.</span></div>}<div hidden={mode!=='single'}><WorkCreateForm data={data} busy={busy} politicalOnly={politicalOnly} onSave={v=>onSave({...v,op:'create'})}/></div>{allowed&&opened&&<div hidden={mode!=='group'}><WorkGroupForm data={data} busy={busy} politicalOnly={politicalOnly} onSave={onSave}/></div>}</div>;
}
