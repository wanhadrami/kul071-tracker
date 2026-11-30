import {backup} from './backup.mjs';
// Every Sunday 23:00 MYT (15:00 UTC).
export default async()=>{console.log('backup',await backup('auto'));return new Response('ok')};
export const config={schedule:'0 15 * * 0'};
