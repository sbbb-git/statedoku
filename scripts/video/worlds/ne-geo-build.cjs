// ne-geo.js: New England at true shape (Census, us-atlas), two framings: the board and Vermont close up.
const d=require('d3-geo'),t=require('topojson-client'),fs=require('fs'),u=require('us-atlas/states-10m.json');const S=t.feature(u,u.objects.states).features,g=n=>S.find(f=>f.properties.name==n),r=s=>s.replace(/\d+\.\d+/g,x=>(+x).toFixed(1));
const N=['New York','Vermont','New Hampshire','Massachusetts','Connecticut','Rhode Island','Maine'],F=(l,b)=>({type:'FeatureCollection',features:l.map(g)});
const mk=(fit,box,l,pad)=>{const m=d.geoMercator().fitExtent(box,F(fit)).clipExtent(pad),P=d.geoPath(m);return Object.fromEntries(l.map(n=>[n,{d:r(P(g(n))||''),c:P.centroid(g(n))}]))};
fs.writeFileSync('../worlds/ne-geo.js','window.NE='+JSON.stringify({board:mk(['Vermont','New Hampshire'],[[330,470],[830,1130]],N,[[70,410],[1022,1222]]),near:mk(['Vermont'],[[510,520],[930,1190]],['Vermont'],[[-50,-50],[1130,1970]])})+';');
