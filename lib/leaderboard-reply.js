import {reportTables,monthlyRankMovement} from './server.js';
import {formatLeaderboard} from './commands.js';
import {renderLeaderboardImage} from './leaderboard-image.js';
import {decodeReportImage,closingCelebration} from './report.js';

// Manual commands never include the closing-report movement column.
export async function leaderboardReply({command,client,date,closing=false,renderer=renderLeaderboardImage}){
  const tables=await reportTables(client,command,date);
  if(closing&&command==='daily'){
    try{tables.overall=await monthlyRankMovement(client,date,tables.overall);}
    catch{console.error('Monthly rank comparison unavailable; sending daily report without movement.');}
  }
  const celebration=closing?closingCelebration(date,command,tables.overall||[]):'';
  const text=(celebration?celebration+'\n\n':'')+formatLeaderboard(date,command,tables);
  try{
    const png=await renderer(date,command,tables,{celebration});
    if(!Buffer.isBuffer(png)||png.length>2*1024*1024)throw Error('Invalid PNG');
    const image={mimeType:'image/png',base64:png.toString('base64')};
    if(!decodeReportImage(image))throw Error('Invalid PNG');
    return {status:'reply',text,image};
  }catch{console.error('Leaderboard image rendering failed; using text fallback.');return {status:'reply',text};}
}
