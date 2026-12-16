import { rmSync } from 'node:fs';
export default async function(){if(process.env.XV_E2E_DIR)rmSync(process.env.XV_E2E_DIR,{recursive:true,force:true});}
