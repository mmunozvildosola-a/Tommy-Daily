// Public aliases may be chosen by the sender, never derived from their phone number.
export function publicAlias(value){
  if(typeof value!=='string')return null;
  const name=value.normalize('NFKC').trim().replace(/[^\S\r\n]+/gu,' ');
  if(!name||[...name].length>60||/[\p{Cc}\p{Cf}]/u.test(name)||/\S+@\S+\.\S+|https?:\/\/|\b\d(?:[\s()+.-]*\d){6,}\b/iu.test(name))return null;
  return name;
}
export function registrationCommand(value){
  if(typeof value!=='string')return null;
  const m=value.trim().match(/^!(?:register|registro)(?:[ \t]+([^\r\n]*))?$/i);
  return m?{name:publicAlias(m[1])}:null;
}
export function whatsappSender(value){return typeof value==='string'&&/^\d{1,25}@(s\.whatsapp\.net|lid)$/.test(value)}
