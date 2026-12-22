// One connected surface from the northern junction to the Grigore Vieru fork.
// Use the same lateral terrain samples as the visual road, including sidewalks.
// A horizontal box at centreline height would expose a vertical face on a slope.
export function prepareRenasterii(streets,H,lift){
 const ids=[3248,31,32,45,44,7208]
 const parts=ids.map(id=>streets.find(s=>s.way===id))
 if(parts.some((s,i)=>!s?.profile||!s.n.includes('Renașterii')||
  i&&Math.hypot(s.a[0]-parts[i-1].b[0],s.a[1]-parts[i-1].b[1])>.01))return
 const positions=[],indices=[],cols=9
 for(const s of parts){
  const n=Math.ceil(s.l/2)
  for(let i=positions.length?1:0;i<=n;i++){
   const d=s.l*i/n,h=lift(s,d),base=positions.length/3
   // Leave the flat approach to the terrain collider. Begin with a flush row.
   if(!base&&!h&&i<n&&!lift(s,s.l*(i+1)/n))continue
   for(let j=0;j<cols;j++){
    const r=(j/(cols-1)-.5)*(s.w+3.34)
    const x=s.a[0]+s.u*d-s.v*r,z=s.a[1]+s.v*d+s.u*r
    positions.push(x,H(x,z)+h+.16,z)
    const k=base+j
    if(base&&j)indices.push(k-cols-1,k-cols,k,k-cols-1,k,k-1)
   }
  }
 }
 const mesh={key:'renasterii',label:'Pod Renașterii Naționale',positions,indices}
 for(const s of parts)s.deckMesh=mesh
 return mesh
}
