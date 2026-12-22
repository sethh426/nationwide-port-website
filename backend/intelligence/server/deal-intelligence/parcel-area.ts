import {hazardQuery,type Geometry} from "./hazard-screen.js";
export function cadastralArea(g:Geometry){
 if(g.kind!=="parcel")return null;
 hazardQuery("flood",g);
 const rad=Math.PI/180,R=6371008.8;
 let sum=0;
 for(const ring of g.rings){
 let a=0;
 for(let i=1;i<ring.length;i++){
 const [x,y]=ring[i-1],[xx,yy]=ring[i];
 if(Math.abs(xx-x)>180)throw Error("Antimeridian geometry unsupported");
 a+=(xx-x)*rad*(Math.sin(y*rad)+Math.sin(yy*rad));
 }
 sum+=a;
 }
 const squareMeters=Math.abs(sum)*R*R/2;
 if(!Number.isFinite(squareMeters)||squareMeters<=0)return null;
 return {squareMeters,squareFeet:squareMeters/0.09290304,acres:squareMeters/4046.8564224,method:"spherical signed-ring estimate",surveyVerified:false as const};
}
