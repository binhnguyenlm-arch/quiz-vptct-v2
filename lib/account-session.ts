// Fixed session duration from sign-in, not a sliding inactivity timer.
export const ACCOUNT_SESSION_SECONDS=60*60;
export function accountCookieAge(expiresIn:unknown){
 const seconds=Number(expiresIn);
 return Math.min(ACCOUNT_SESSION_SECONDS,Number.isFinite(seconds)&&seconds>0?Math.floor(seconds):ACCOUNT_SESSION_SECONDS);
}
