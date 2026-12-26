// Original geometric marks identifying the games, not their official artwork.
export function BrandMark(){return <span className="brandmark" aria-hidden="true">D</span>}
export function GameIcon({game}){
 return <span className={'gameicon gameicon-'+game} aria-hidden="true">
   {game==='krillion'?<span className="krill-mark"><i className="krill-body"/><i className="krill-tail"/><i className="krill-antenna"/><i className="krill-eye"/></span>:
    game==='magnitudle'?<span className="scale-mark"><i/><i/><i className="scale-arrow"/></span>:
    game==='maptap'?<span className="globe-mark"><i className="globe-meridian"/><i className="globe-latitude"/><i className="globe-pin"/></span>:
    <span className="orbs-wheel"/>}
 </span>;
}
