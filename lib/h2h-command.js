import {publicAlias} from './identity.js';
export function parseH2HCommand(value){
  if(typeof value!=='string')return null;
  const match=value.trim().match(/^!h2h(?:[ \t]+([^\r\n]*))?$/i);
  if(!match)return null;
  const name=publicAlias(match[1]);
  return name?'h2h '+name:'h2h';
}
export function isH2HCommand(value){
  return typeof value==='string'&&value.length<=124&&parseH2HCommand('!'+value)===value;
}
export const h2hTarget=command=>isH2HCommand(command)&&command!=='h2h'?command.slice(4):null;
