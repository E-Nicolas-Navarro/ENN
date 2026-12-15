import fs from 'node:fs';
import { Matrix4, Quaternion, Vector3, Box3 } from 'three';
export function knifeGeometry() {
  const bytes=fs.readFileSync('public/models/knife-low.glb');
  const n=bytes.readUInt32LE(12), doc=JSON.parse(bytes.subarray(20,20+n).toString());
  const binary=bytes.subarray(28+n);
  const points:Vector3[]=[];const blade:Vector3[]=[];
  for(const node of doc.nodes) {
    if(node.mesh===undefined)continue;
    const matrix=new Matrix4().compose(new Vector3(...(node.translation||[0,0,0])),new Quaternion(...(node.rotation||[0,0,0,1])),new Vector3(...(node.scale||[1,1,1])));
    for(const primitive of doc.meshes[node.mesh].primitives) {
      const a=doc.accessors[primitive.attributes.POSITION],v=doc.bufferViews[a.bufferView];
      const start=(v.byteOffset||0)+(a.byteOffset||0),stride=v.byteStride||12;
      for(let i=0;i<a.count;i++) {
        const offset=start+i*stride;
        const p=new Vector3(binary.readFloatLE(offset),binary.readFloatLE(offset+4),binary.readFloatLE(offset+8)).applyMatrix4(matrix);
        points.push(p);if(node.name.trim()==='SM_Blade')blade.push(p);
      }
    }
  }
  const bounds=new Box3().setFromPoints(points),center=bounds.getCenter(new Vector3()),size=bounds.getSize(new Vector3());
  const scale=4.7/Math.max(size.x,size.y,size.z);
  const tip=blade.reduce((a,b)=>a.x<b.x?a:b).clone().sub(center).multiplyScalar(scale);
  return {points:points.map(p=>p.sub(center).multiplyScalar(scale)),tip};
}
