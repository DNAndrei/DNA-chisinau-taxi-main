// The only limit of the city: the outer edge of the drawn land. Roads, fields, woods, parks and
// lakes inside it are all open. Pure.
export const CELL=200,CENTRE=950,MARGIN=9
const key=(i,j)=>i*4096+j
/** has(key) = that 200 m cell is drawn. */
export const onLand=(x,z,has)=>Math.max(Math.abs(x),Math.abs(z))<=CENTRE||has(key(Math.floor(x/CELL),Math.floor(z/CELL)))
/** Room for a whole car: the land must reach MARGIN metres around it. */
export function insideCity(x,z,has){
 return onLand(x-MARGIN,z-MARGIN,has)&&onLand(x+MARGIN,z-MARGIN,has)&&onLand(x-MARGIN,z+MARGIN,has)&&onLand(x+MARGIN,z+MARGIN,has)
}
