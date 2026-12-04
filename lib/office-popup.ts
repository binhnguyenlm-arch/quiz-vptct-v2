export type PopupRoom={key:string;name:string;kind:'group'|'personal';unread:number};
export type PopupMessage={id:number;sender:string;name:string;body:string;created_at:string};
export type PopupNotice={id:number;work_id:string;title:string;kind:'assigned'|'due';created_at:string;read_at:string|null;due_date:string|null;work_date:string;state:string};
export function validPopupDate(value:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const d=new Date(value+'T12:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===value;
}
export function parseWorkSyntax(text:string){
 const values:Record<string,string>={},errors:string[]=[];
 const fields:Record<string,string>={'nội dung':'subject','ngày':'date','hạn':'due','địa điểm':'place','ghi chú':'note'};
 for(const raw of text.split(/\r?\n/)){const line=raw.trim();if(!line)continue;const index=line.indexOf(':');const key=line.slice(0,index).trim().toLocaleLowerCase('vi');const value=line.slice(index+1).trim();const field=fields[key];
 if(index<0||!field){errors.push('Chưa nhận diện dòng: '+line);continue;}
 if((field==='date'||field==='due')&&value&&!validPopupDate(value)){errors.push('Ngày chưa hợp lệ: '+value);continue;}
 if(value.length>(field==='subject'?350:500)){errors.push('Nội dung quá dài ở dòng: '+key);continue;}
 values[field]=value;
 }return {values,errors};
}
