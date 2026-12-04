import {NextResponse} from 'next/server';
function retired(){return NextResponse.json({error:'Lịch CTĐ, CTCT đã chuyển sang Kế hoạch công tác.',url:'/cong-cu/lich-ctd-ctct'},{status:410,headers:{'Cache-Control':'no-store'}});}
export const GET=retired;
export const POST=retired;
