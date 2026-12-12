import ActivityEvent from '../models/ActivityEvent.js';
export function recordActivity(owner,action,{fileId=null,size=0}={}){const hour=new Date().getUTCHours();return ActivityEvent.create({owner,action,fileId,size,hour}).catch(error=>{console.error('Activity record failed',error.message);return null})}
