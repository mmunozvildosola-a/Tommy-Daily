// Presentation-only sorting. Never recalculate official positions.
export const defaultSort={key:'rank',direction:'asc'};
const columns=['rank','name','total','victories','podiums','played','average','best'];
export function toggleSort(current,key){
 if(!columns.includes(key))return current;
 return {key,direction:current.key===key?(current.direction==='asc'?'desc':'asc'):key==='rank'||key==='name'?'asc':'desc'};
}
export function sortLeaderboard(rows,{key,direction}=defaultSort){
 if(!columns.includes(key))return [...rows];
 const sign=direction==='desc'?-1:1;
 return [...rows].sort((a,b)=>{
  const av=a[key],bv=b[key];
  if(av==null&&bv!=null)return 1;
  if(bv==null&&av!=null)return -1;
  const cmp=av==null&&bv==null?0:key==='name'?String(av).localeCompare(String(bv),'es',{sensitivity:'base',numeric:true}):Number(av)-Number(bv);
  return sign*cmp||a.rank-b.rank||String(a.name).localeCompare(String(b.name),'es')||String(a.id).localeCompare(String(b.id));
 });
}
