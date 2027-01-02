// B: a compressed excerpt of the existing original Whiplash capture.
// 60 Hz samples, beginning mid-kick (original frame 19) and reaching the
// original landing before the last sample restores the idle guard.
const IAP_QUICK_KICK_SOURCE_FRAMES=[19,20,21,22,23,24,25,27,29,31,34,36,39,47,60,70,77,80,80];
const IAP_QUICK_KICK_STRETCH=[.55,.82,1,1,.85,.60,.30,.08,0,0,0,0,0,0,0,0,0,0,0];
function createIAPQuickKick(kick,idle,geo,facing,sampleMotion){
 const count=idle.length/3, weights=new Float32Array(count),foot=[],hip=[];
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 const f=facing,right={x:f.z,z:-f.x},mat=new Uint8Array(count);
 for(const g of geo.geometry.groups)for(let i=g.start;i<g.start+g.count;i++)mat[geo.map[geo.geometry.index.array[i]]]=g.materialIndex;
 for(let i=0;i<count;i++){
  if(mat[i]!==0)continue;
  const j=i*3,x=idle[j]*right.x+idle[j+2]*right.z,y=idle[j+1],z=idle[j]*f.x+idle[j+2]*f.z;
  // Whiplash's rear leg is the kicking leg; its forward foot stays planted.
  weights[i]=(1-smooth((y-.17)/.13))*(1-smooth((z-.085)/.12));
  if(y<.075&&z<.06)foot.push(i);
  if(y>=.265&&Math.hypot(x+.082,y-.268,z-.022)<.11)hip.push(i);
 }
 if(foot.length<30||hip.length<20)throw Error('Quick-kick rig landmarks missing');
 const center=(p,ids)=>{const v=[0,0,0];for(const i of ids)for(let k=0;k<3;k++)v[k]+=p[3*i+k]/ids.length;return v};
 const pose=new Float32Array(idle.length),q=new Int16Array(idle.length*IAP_QUICK_KICK_SOURCE_FRAMES.length);
 const step=kick.step;
 for(let frame=0;frame<IAP_QUICK_KICK_SOURCE_FRAMES.length;frame++){
  sampleMotion(kick,IAP_QUICK_KICK_SOURCE_FRAMES[frame]/kick.fps,pose);
  const h=center(pose,hip),toe=center(pose,foot),axis=toe.map((x,k)=>x-h[k]),length=Math.hypot(...axis);
  for(let k=0;k<3;k++)axis[k]/=Math.max(.001,length);
  const extend=IAP_QUICK_KICK_STRETCH[frame]/3,reset=smooth((frame-14)/4);
  for(let i=0;i<count;i++){
   const j=i*3;
   // Axial extension about the hip, not an enlargement of the leg's girth.
   // The smooth proximal mask prevents separation of the thigh from the body.
   const depth=(pose[j]-h[0])*axis[0]+(pose[j+1]-h[1])*axis[1]+(pose[j+2]-h[2])*axis[2],push=Math.max(0,depth)*extend*weights[i];
   for(let k=0;k<3;k++)q[frame*idle.length+j+k]=Math.round(((pose[j+k]+axis[k]*push)*(1-reset)+idle[j+k]*reset)/step);
  }
 }
 return {q,stride:idle.length,frames:IAP_QUICK_KICK_SOURCE_FRAMES.length,fps:60,duration:(IAP_QUICK_KICK_SOURCE_FRAMES.length-1)/60,step,travel:kick.travel.clone().multiplyScalar(0),config:{quick:true}};
}
