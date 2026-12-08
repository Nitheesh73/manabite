export interface MapPoint { id: string; name: string; lat: number; lng: number }

/** JSON that is safe to inline inside a <script> tag (no </script>, no U+2028/9). */
export const safeJson = (v: unknown) =>
  JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

/** Self-contained Leaflet + OpenStreetMap page. Marker taps post `{id}` to the React Native side. Free, no API key. */
export function osmMapHtml(points: MapPoint[], accent = '#C2410C'): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>html,body,#m{height:100%;margin:0}.leaflet-container{font-family:system-ui,sans-serif}</style></head>
<body><div id="m"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
var pts=${safeJson(points)};var accent=${safeJson(accent)};
var map=L.map('m',{zoomControl:true});
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);
var b=[];pts.forEach(function(p){
  var mk=L.circleMarker([p.lat,p.lng],{radius:10,color:'#fff',weight:2,fillColor:accent,fillOpacity:1}).addTo(map);
  mk.bindTooltip(p.name);
  mk.on('click',function(){var m=JSON.stringify({id:p.id});if(window.ReactNativeWebView){window.ReactNativeWebView.postMessage(m)}else if(window.parent!==window){window.parent.postMessage(m,'*')}});
  b.push([p.lat,p.lng]);});
if(b.length){map.fitBounds(b,{padding:[40,40],maxZoom:15})}else{map.setView([39.5,-98.35],4)}
</script></body></html>`;
}
