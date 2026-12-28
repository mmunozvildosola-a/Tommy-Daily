// Draws count as half a win when measuring how evenly matched two players are.
// Keep the dropdown alphabetical; only its default selection is ranked here.
export function selectRival(rivals=[],preferredId=''){
  const preferred=rivals.find(r=>r.id===preferredId);
  if(preferred)return preferred;
  const matches=r=>r.won+r.lost+r.tied;
  const gap=r=>Math.abs(r.won-r.lost);
  return rivals.reduce((best,r)=>{
    if(matches(r)===0)return best;
    if(!best)return r;
    // Compare exact fractions rather than rounding percentages.
    const diff=gap(r)*matches(best)-gap(best)*matches(r);
    if(diff<0||(diff===0&&(matches(r)>matches(best)||(matches(r)===matches(best)&&r.name.localeCompare(best.name)<0))))return r;
    return best;
  },undefined);
}
