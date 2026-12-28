// cuba-geo.js: true-scale shapes for the Cuba worlds. Natural Earth (world-atlas) and Census (us-atlas), public domain.
const d=require('d3-geo'),t=require('topojson-client'),fs=require('fs'),w=require('world-atlas/countries-10m.json'),u=require('us-atlas/states-10m.json');
const C=t.feature(w,w.objects.countries).features,cu=C.find(f=>f.properties.name=='Cuba'),ba=C.find(f=>f.properties.name=='Bahamas'),S=t.feature(u,u.objects.states).features;
const mi=(a,b)=>d.geoDistance(a,b)*3958.8,KW=[-81.78,24.555],HAV=[-82.366,23.137],MIA=[-80.194,25.774];
const m=d.geoMercator().center([-81.35,24.42]).scale(270*180/Math.PI).translate([540,960]).clipExtent([[-20,-20],[1100,1940]]),P=d.geoPath(m),r=s=>s&&s.replace(/\d+\.\d+/g,x=>(+x).toFixed(1));
let best=[1e9];for(const p of S.find(f=>f.properties.name=='Florida').geometry.coordinates.flat(2))if(p[1]<24.9)for(const q of cu.geometry.coordinates.flat(2)){const k=mi(p,q);if(k<best[0])best=[k,p,q];}
const chart={us:r(P({type:'FeatureCollection',features:S.filter(f=>f.properties.name=='Florida')})),cu:r(P(cu)),ba:r(P(ba)),kw:m(KW),hav:m(HAV),mia:m(MIA),dMia:mi(KW,MIA),dHav:mi(KW,HAV),min:best[0],a:m(best[1]),b:m(best[2]),lon:[-83,-82,-81,-80].map(l=>[l,m([l,24])[0]]),lat:[22,23,24,25,26,27].map(l=>[l,m([-81,l])[1]])};
// same scale everywhere: equal-area projections, each centred on what it draws. px per mile = K/3958.8
const K=4300,eq=(c)=>d.geoAzimuthalEqualArea().rotate([-c[0],-c[1]]).scale(K).translate([0,0]);
const us=eq([-80.8,39.6]),uP=d.geoPath(us),cc=d.geoCentroid(cu),ce=eq(cc),pts=cu.geometry.coordinates.flat(2),W=pts.reduce((a,b)=>a[0]<b[0]?a:b),E=pts.reduce((a,b)=>a[0]>b[0]?a:b);
const va=S.find(f=>f.properties.name=='Virginia'),size={states:S.filter(f=>!['Alaska','Hawaii','Puerto Rico','Guam','American Samoa','United States Virgin Islands','Commonwealth of the Northern Mariana Islands'].includes(f.properties.name)).map(f=>({n:f.properties.name,d:r(uP(f))})),cuba:r(d.geoPath(ce)(cu)),W:ce(W),E:ce(E),ny:us([-74.006,40.713]),chi:us([-87.63,41.878]),va:uP.centroid(va),len:mi(W,E),nyc:mi([-74.006,40.713],[-87.63,41.878]),pxmi:K/3958.8};
fs.writeFileSync(__dirname + '/cuba-geo.js','window.GEO='+JSON.stringify({chart,size})+';');console.log(best,size.W,size.E,size.ny,size.chi,size.va,size.len,size.nyc,chart.kw,chart.hav,chart.mia);
