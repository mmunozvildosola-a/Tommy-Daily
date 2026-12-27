export const statsCommands=['stats','stats krill','stats size','stats map','stats orbs'];
// Legacy full names remain valid at the backend for already-running gateways.
export const acceptedStatsCommands=[...statsCommands,'stats krillion','stats magnitudle','stats maptap'];
const aliases=new Map([
  ['games','stats'],['krill','stats krill'],['krillion','stats krill'],['size','stats size'],
  ['size it up','stats size'],['magnitudle','stats size'],
  ['map','stats map'],['maptap','stats map'],['daily orbs','stats orbs'],
  ['dailyorbs','stats orbs'],['orbs','stats orbs']
]);
export function parseStatsCommand(value){
  if(typeof value!=='string')return null;
  const m=value.trim().toLowerCase().replace(/\s+/g,' ').match(/^!stats(?: (.+))?$/);
  return m?(m[1]?aliases.get(m[1])||null:'stats'):null;
}
export function statsGame(command){
  return ({'stats krill':'krillion','stats size':'magnitudle','stats map':'maptap','stats orbs':'orbs','stats krillion':'krillion','stats magnitudle':'magnitudle','stats maptap':'maptap'})[command]||null;
}
