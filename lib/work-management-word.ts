import JSZip from 'jszip';
import type {WorkItem,WorkPerson,WorkCategory} from './work-planning';
import {workStates,vietnamDate} from './work-planning';
import {workStats} from './work-management';
import {buildWorkWord} from './work-word';
const escapeXml=(v:string)=>v.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
export async function buildManagementWord(rows:WorkItem[],people:WorkPerson[],categories:WorkCategory[],period:{from:string;to:string},scope:string,carry:boolean){
 const unique=[...new Map(rows.map(t=>[t.id,t])).values()];
 const details=unique.map(t=>({...t,title:t.title+'\nMảng: '+(categories.find(c=>c.id===t.field_id)?.name||'Chưa xác định')+(t.category_id?'\nQuy trình/chuyên ngành: '+(categories.find(c=>c.id===t.category_id)?.name||''):'')+(t.info.priority?'\nMức độ: '+t.info.priority:''),result:[workStates[t.state],t.result||'Chưa cập nhật kết quả',t.completed_at?'Xác nhận hoàn thành: '+new Date(t.completed_at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):''].filter(Boolean).join('\n')}));
 const zip=await JSZip.loadAsync(await buildWorkWord(details,people,categories,period));
 const stats=workStats(unique,vietnamDate());
 const p=(text:string)=>'<w:p><w:pPr><w:spacing w:after="100"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="22"/></w:rPr><w:t xml:space="preserve">'+escapeXml(text)+'</w:t></w:r></w:p>';
 let xml=await zip.file('word/document.xml')!.async('string');
 xml=xml.replace('KẾ HOẠCH VÀ KẾT QUẢ CÔNG TÁC','BÁO CÁO CHI TIẾT CÔNG VIỆC');
 xml=xml.replace('<w:tbl>',p('Phạm vi: '+scope)+p(`Tổng ${stats.total} việc (đã loại trùng); đã xác nhận hoàn thành: ${stats.done}; đang làm/chờ xác nhận: ${stats.active}; dự kiến: ${stats.planned}; đang trễ: ${stats.late}.`)+p('Đúng hạn: '+(stats.rate===null?'Chưa đủ dữ liệu':`${stats.rate}% (${stats.ontime}/${stats.assessed} việc đã hoàn thành có đủ mốc thời gian)`)+'. Tính theo thời điểm xác nhận, giờ Việt Nam.')+p('Lọc theo ngày thực hiện hoặc ngày xác nhận hoàn thành'+(carry?'; bao gồm việc chưa hoàn thành từ kỳ trước.':'; không gồm việc chuyển tiếp ngoài kỳ.')+' Công việc của ban gồm thực hiện, chủ trì và phối hợp. Cảnh báo đang trễ tính tại ngày xuất báo cáo.')+'<w:tbl>');
 zip.file('word/document.xml',xml);return zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
}
export async function downloadManagementWord(rows:WorkItem[],people:WorkPerson[],categories:WorkCategory[],period:{from:string;to:string},scope:string,carry:boolean){
 const bytes=await buildManagementWord(rows,people,categories,period,scope,carry);
 const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));
 const a=document.createElement('a');a.href=url;a.download=`Bao-cao-cong-viec_${scope.replace(/[^\p{L}\p{N} -]/gu,'').slice(0,60)}_${period.from}_${period.to}.docx`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
