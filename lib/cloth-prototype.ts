/** Small CPU PBD research solver. No browser/GPU performance claim.
 * Z-up meters, same coordinates as the Blender hood cage.
 * Structural/shear/bend constraints + analytic collision; no self-collision yet.
 */
export interface ClothCage { positions:number[][]; grid:number[]; pinned:number[]; colliders:{type:string;center:number[];radii:number[]}[]; }
export function createClothPrototype(cage:ClothCage){
 const count=cage.positions.length,positions=new Float64Array(cage.positions.flat()),previous=positions.slice(),rest=positions.slice();
 const fixed=new Set(cage.pinned);const constraints:{a:number;b:number;rest:number;stiffness:number}[]=[];
 const [width,height]=cage.grid;
 if(width*height!==count)throw new Error('Invalid cloth grid');
 function add(a:number,b:number,stiffness:number){const i=a*3,j=b*3;constraints.push({a,b,rest:Math.hypot(rest[i]-rest[j],rest[i+1]-rest[j+1],rest[i+2]-rest[j+2]),stiffness});}
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const a=y*width+x;
  if(x+1<width)add(a,a+1,.95);if(y+1<height)add(a,a+width,.95);
  if(x+1<width&&y+1<height){add(a,a+width+1,.8);add(a+1,a+width,.8);}
  if(x+2<width)add(a,a+2,.24);if(y+2<height)add(a,a+width*2,.24);
 }
 function collide(){
  for(let a=0;a<count;a++){
   if(fixed.has(a))continue;const i=a*3;
   for(const c of cage.colliders){
    const rx=c.radii[0]+.008,ry=c.radii[1]+.008,rz=c.radii[2]+.008;
    const x=(positions[i]-c.center[0])/rx,y=(positions[i+1]-c.center[1])/ry,z=(positions[i+2]-c.center[2])/rz;
    const length=Math.hypot(x,y,z);
    if(length<1){const inv=1/Math.max(length,1e-8);positions[i]=c.center[0]+x*rx*inv;positions[i+1]=c.center[1]+y*ry*inv;positions[i+2]=c.center[2]+z*rz*inv;}
   }
  }
 }
 function step(dt=1/120,wind=0){
  dt=Math.min(Math.max(dt,0),1/120);
  for(let a=0;a<count;a++){
   if(fixed.has(a))continue;const i=a*3;
   for(let k=0;k<3;k++){
    const value=positions[i+k],velocity=(value-previous[i+k])*.975;
    previous[i+k]=value;positions[i+k]+=velocity+(k===2?-9.81:k===1?wind:0)*dt*dt;
   }
  }
  for(let iteration=0;iteration<12;iteration++){
   for(const c of constraints){
    const i=c.a*3,j=c.b*3,wa=fixed.has(c.a)?0:1,wb=fixed.has(c.b)?0:1;if(!wa&&!wb)continue;
    const x=positions[j]-positions[i],y=positions[j+1]-positions[i+1],z=positions[j+2]-positions[i+2];
    const length=Math.hypot(x,y,z);if(length<1e-10)continue;
    const correction=(length-c.rest)/length*c.stiffness/(wa+wb);
    positions[i]+=x*correction*wa;positions[i+1]+=y*correction*wa;positions[i+2]+=z*correction*wa;
    positions[j]-=x*correction*wb;positions[j+1]-=y*correction*wb;positions[j+2]-=z*correction*wb;
   }
   collide();
  }
 }
 return{positions,rest,step,constraintCount:constraints.length,metrics(){
  let maxPinError=0,maxDisplacement=0,maxStructuralStrain=0,minColliderDistance=Infinity;
  for(let a=0;a<count;a++){
   const i=a*3,d=Math.hypot(positions[i]-rest[i],positions[i+1]-rest[i+1],positions[i+2]-rest[i+2]);
   maxDisplacement=Math.max(maxDisplacement,d);if(fixed.has(a))maxPinError=Math.max(maxPinError,d);
   if(!fixed.has(a))for(const c of cage.colliders){const q=Math.hypot(...c.radii.map((r,k)=>(positions[i+k]-c.center[k])/(r+.008)));minColliderDistance=Math.min(minColliderDistance,q);}
  }
  for(const c of constraints){if(c.stiffness<.9)continue;const i=c.a*3,j=c.b*3;const distance=Math.hypot(positions[i]-positions[j],positions[i+1]-positions[j+1],positions[i+2]-positions[j+2]);maxStructuralStrain=Math.max(maxStructuralStrain,Math.abs(distance/c.rest-1));}
  return{finite:positions.every(Number.isFinite),maxPinError,maxDisplacement,maxStructuralStrain,minColliderDistance};
 }};
}
