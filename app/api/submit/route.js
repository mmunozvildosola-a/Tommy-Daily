import {parseRounds} from '../../../lib/rounds.js';
import {db,member,today,fail,anchors,body,storeScore,HttpError} from '../../../lib/server.js';
import {validateSubmission} from '../../../lib/submission.js';
export async function POST(request){
  try{
    const client=db(), player=await member(request,client), input=await body(request);
    const parsed=validateSubmission(input.text,today(),{anchors:anchors(),ocr:input.ocr===true});
    if(parsed.error) throw new HttpError(400,parsed.error);
    const status=await storeScore(client,player.id,parsed.score,input.ocr===true?'web-ocr':'web-text',parseRounds(input.text,parsed.score,{ocr:input.ocr===true}));
    return Response.json({status,score:parsed.score},{status:status==='conflict'?409:200});
  }catch(e){return fail(e)}
}
