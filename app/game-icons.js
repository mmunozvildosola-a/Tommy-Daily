// Original geometric marks identifying the games, not their official artwork.
import {GameMark} from '../lib/game-marks.js';
export function BrandMark(){return <span className="brandmark" aria-hidden="true">D</span>}
export function GameIcon({game}){
 return <span className={'gameicon gameicon-'+game} aria-hidden="true"><GameMark game={game}/></span>;
}
