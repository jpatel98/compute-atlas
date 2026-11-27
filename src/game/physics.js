export function blocked(world,x,z,feet,radius=.25){
 const [width,depth]=world.size;if(Math.abs(x)>width/2-radius||Math.abs(z)>depth/2-radius)return true;
 return world.colliders.some(c=>feet<c.top-.03&&feet+1.65>c.bottom+.03&&x+radius>c.x-c.w/2&&x-radius<c.x+c.w/2&&z+radius>c.z-c.d/2&&z-radius<c.z+c.d/2);
}
export function movePlayer(world,player,dx,dz){
 // Substeps prevent sprinting through narrow cabinets at a low frame rate.
 const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.12));
 for(let i=0;i<steps;i++){
  if(!blocked(world,player.x+dx/steps,player.z,player.y-1.68))player.x+=dx/steps;
  if(!blocked(world,player.x,player.z+dz/steps,player.y-1.68))player.z+=dz/steps;
 }
}
export function safeSpawn(world,desired){
 if(!blocked(world,desired[0],desired[2],desired[1]-1.68))return desired;
 for(let r=.5;r<6;r+=.5)for(let i=0;i<16;i++){const a=i*Math.PI/8,x=desired[0]+Math.sin(a)*r,z=desired[2]+Math.cos(a)*r;if(!blocked(world,x,z,0))return [x,1.68,z]}
 return world.spawn;
}
export function verticalStep(world,player,velocity,dt){
 const previous=player.y-1.68;let next=previous+velocity*dt,ground=0;
 for(const c of world.colliders){
  if(player.x<c.x-c.w/2-.2||player.x>c.x+c.w/2+.2||player.z<c.z-c.d/2-.2||player.z>c.z+c.d/2+.2)continue;
  if(velocity<=0&&c.top<=previous+.04&&c.top>=next)ground=Math.max(ground,c.top);
  if(velocity>0&&previous+1.8<=c.bottom&&next+1.8>=c.bottom){next=c.bottom-1.8;velocity=0}
 }
 const grounded=velocity<=0&&next<=ground;player.y=1.68+(grounded?ground:next);
 return {velocity:grounded?0:velocity,grounded};
}
export function occluded(world,from,to){
 // Segment/AABB intersection keeps interaction prompts on the visible side of hardware.
 return world.colliders.some(c=>{
  let lo=0,hi=1;const a=[from.x,from.y,from.z],b=[to.x,to.y,to.z],min=[c.x-c.w/2,c.bottom,c.z-c.d/2],max=[c.x+c.w/2,c.top,c.z+c.d/2];
  for(let k=0;k<3;k++){const d=b[k]-a[k];if(Math.abs(d)<1e-9){if(a[k]<min[k]||a[k]>max[k])return false;continue}let t1=(min[k]-a[k])/d,t2=(max[k]-a[k])/d;if(t1>t2)[t1,t2]=[t2,t1];lo=Math.max(lo,t1);hi=Math.min(hi,t2);if(lo>hi)return false}
  return lo>.001&&lo<.98&&hi>.001;
 });
}
