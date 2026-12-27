export const statsCommands=['stats','stats krillion','stats magnitudle','stats maptap','stats orbs'];
const aliases=new Map([
  ['games','stats'],['krillion','stats krillion'],['size','stats magnitudle'],
  ['size it up','stats magnitudle'],['magnitudle','stats magnitudle'],
  ['map','stats maptap'],['maptap','stats maptap'],['daily orbs','stats orbs'],
  ['dailyorbs','stats orbs'],['orbs','stats orbs']
]);
export function parseStatsCommand(value){
  if(typeof value!=='string')return null;
  const m=value.trim().toLowerCase().replace(/\s+/g,' ').match(/^!stats(?: (.+))?$/);
  return m?(m[1]?aliases.get(m[1])||null:'stats'):null;
}
export function statsGame(command){
  return statsCommands.includes(command)?command.split(' ')[1]||null:null;
}
