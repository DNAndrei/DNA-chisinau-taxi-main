// Reader for binary glTF 2.0: triangles with position, normal and one UV set, embedded images and
// base colours. No Draco, meshopt, skins or animations; a file that needs an extension is refused.
const SIZE={SCALAR:1,VEC2:2,VEC3:3,VEC4:4},TYPE={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}
const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
function times(a,b){const m=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)m[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return m}
function local(n){
 if(n.matrix)return n.matrix
 const [x,y,z,w]=n.rotation||[0,0,0,1],[a,b,c]=n.scale||[1,1,1],[p,q,r]=n.translation||[0,0,0]
 return [(1-2*(y*y+z*z))*a,2*(x*y+z*w)*a,2*(x*z-y*w)*a,0,2*(x*y-z*w)*b,(1-2*(x*x+z*z))*b,2*(y*z+x*w)*b,0,2*(x*z+y*w)*c,2*(y*z-x*w)*c,(1-2*(x*x+y*y))*c,0,p,q,r,1]
}
/** {json, parts:[{position,normal,uv,index,material}], images:[{mime,bytes}]}, vertices in scene space. */
export function readGlb(buffer){
 const view=new DataView(buffer)
 if(buffer.byteLength<20||view.getUint32(0,true)!==0x46546C67||view.getUint32(4,true)!==2)throw Error('GLB: antet invalid')
 let json,bin
 for(let at=12;at+8<=buffer.byteLength;){
  const length=view.getUint32(at,true),type=view.getUint32(at+4,true),data=new Uint8Array(buffer,at+8,length)
  if(type===0x4E4F534A)json=JSON.parse(new TextDecoder().decode(data))
  else if(type===0x004E4942)bin=data
  at+=8+length
 }
 if(!json||!bin)throw Error('GLB: lipsesc datele')
 if(json.extensionsRequired?.length)throw Error('GLB: extensii neacceptate '+json.extensionsRequired)
 const bytes=i=>{const v=json.bufferViews[i];return bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength)}
 function accessor(i){
  const a=json.accessors[i],v=json.bufferViews[a.bufferView],Kind=TYPE[a.componentType],n=SIZE[a.type]
  const size=Kind.BYTES_PER_ELEMENT*n,stride=v.byteStride||size,start=bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0)
  if(stride===size)return new Kind(buffer.slice(start,start+size*a.count))
  const out=new Kind(a.count*n)
  for(let k=0;k<a.count;k++)out.set(new Kind(buffer.slice(start+k*stride,start+k*stride+size)),k*n)
  return out
 }
 const parts=[]
 function visit(id,parent){
  const node=json.nodes[id],m=times(parent,local(node))
  if(node.mesh!==undefined)for(const p of json.meshes[node.mesh].primitives){
   if((p.mode??4)!==4)continue
   const position=accessor(p.attributes.POSITION),normal=accessor(p.attributes.NORMAL),count=position.length/3
   for(let i=0;i<count*3;i+=3){
    const [x,y,z]=[position[i],position[i+1],position[i+2]],[u,v,w]=[normal[i],normal[i+1],normal[i+2]]
    for(let k=0;k<3;k++){position[i+k]=m[k]*x+m[4+k]*y+m[8+k]*z+m[12+k];normal[i+k]=m[k]*u+m[4+k]*v+m[8+k]*w}
    const l=Math.hypot(normal[i],normal[i+1],normal[i+2])||1
    for(let k=0;k<3;k++)normal[i+k]/=l
   }
   parts.push({position,normal,uv:accessor(p.attributes.TEXCOORD_0),index:p.indices===undefined?null:accessor(p.indices),material:json.materials[p.material]||{}})
  }
  for(const child of node.children||[])visit(child,m)
 }
 for(const id of json.scenes[json.scene||0].nodes)visit(id,identity)
 return {json,parts,images:(json.images||[]).map(i=>({mime:i.mimeType,bytes:bytes(i.bufferView)}))}
}
