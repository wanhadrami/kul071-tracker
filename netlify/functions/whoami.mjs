import {auth,deny} from './_auth.mjs';
export default async req=>{const a=await auth(req);return a?Response.json({role:a.r,name:a.n}):deny()};
export const config={path:'/api/whoami'};
