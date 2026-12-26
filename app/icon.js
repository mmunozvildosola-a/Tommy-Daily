import {ImageResponse} from 'next/og';
export const size={width:64,height:64};
export const contentType='image/png';
export default function Icon(){
 return new ImageResponse(<div style={{display:'flex',width:'100%',height:'100%',background:'#e6e9e7',color:'#202422',alignItems:'center',justifyContent:'center',fontSize:48,fontWeight:900,borderRadius:14}}>D</div>,size);
}
