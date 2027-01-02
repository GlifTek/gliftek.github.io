// Circular analog thumb pad. Dead zone is removed and the remainder
// rescaled so the stick moves proportionally at every angle.
function sampleThumbPad(dx,dz,radius,dead=.12){
 const safe=Math.max(1,radius),distance=Math.hypot(dx,dz);
 if(!distance||!Number.isFinite(distance))return {x:0,z:0,knobX:0,knobZ:0};
 const radial=Math.min(1,distance/safe),power=Math.max(0,(radial-dead)/(1-dead));
 return {x:dx/distance*power,z:dz/distance*power,knobX:dx/distance*radial*safe,knobZ:dz/distance*radial*safe};
}
function bindThumbPad(button,onChange,onStart=()=>{}){
 let pointer=null;
 const set=(v,notify=true,force=false)=>{
  button.style.setProperty('--thumb-x',v.knobX+'px');button.style.setProperty('--thumb-z',v.knobZ+'px');
  button.classList.toggle('vthumb-active',pointer!==null);onChange({x:v.x,z:v.z},notify,force);
 };
 const reset=(notify=true)=>{
  const id=pointer;pointer=null;
  if(id!==null&&button.hasPointerCapture?.(id))try{button.releasePointerCapture(id)}catch{}
  set({x:0,z:0,knobX:0,knobZ:0},notify,true);
 };
 const move=(e,force=false)=>{
  if(e.pointerId!==pointer)return;
  e.preventDefault();
  const r=button.getBoundingClientRect(),radius=Math.min(r.width,r.height)*.33;
  set(sampleThumbPad(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2,radius),true,force);
 };
 button.addEventListener('pointerdown',e=>{
  if(pointer!==null||e.button!==0||button.disabled)return;
  e.preventDefault();onStart();pointer=e.pointerId;try{button.setPointerCapture?.(pointer)}catch{}move(e,true);
 });
 button.addEventListener('pointermove',move);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,e=>{if(e.pointerId===pointer)reset()});
 return reset;
}
