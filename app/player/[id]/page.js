import PlayerProfile from './player-profile.js';
export default async function Page({params,searchParams}){
  const {id}=await params; const query=await searchParams;
  return <PlayerProfile id={id} initialGame={query?.game}/>;
}
