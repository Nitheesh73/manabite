export interface MapPoint { id: string; name: string; lat: number; lng: number }

/** JSON that is safe to inline inside a <script> tag (no </script>, no U+2028/9). */
export const safeJson = (v: unknown) =>
  JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

/** Free, keyless vector tiles (OpenStreetMap data). openstreetmap.org's own tile servers forbid app use. */
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

/** Self-contained MapLibre + OpenFreeMap page. Marker taps post `{id}` to the React Native side. Free, no API key. */
export function osmMapHtml(points: MapPoint[], accent = '#C2410C'): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@5.6.0/dist/maplibre-gl.css">
<style>html,body,#m{height:100%;margin:0}body{font-family:system-ui,sans-serif}.pin{width:20px;height:20px;border-radius:50%;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);cursor:pointer;box-sizing:border-box}</style></head>
<body><div id="m"></div>
<script src="https://unpkg.com/maplibre-gl@5.6.0/dist/maplibre-gl.js"></script>
<script>
var pts=${safeJson(points)};var accent=${safeJson(accent)};
var map=new maplibregl.Map({container:'m',style:${safeJson(MAP_STYLE_URL)},center:[-98.35,39.5],zoom:3,attributionControl:{compact:true}});
map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-left');
var bounds=new maplibregl.LngLatBounds();
pts.forEach(function(p){
  var el=document.createElement('div');el.className='pin';el.style.background=accent;el.title=p.name;
  el.addEventListener('click',function(){var m=JSON.stringify({id:p.id});if(window.ReactNativeWebView){window.ReactNativeWebView.postMessage(m)}else if(window.parent!==window){window.parent.postMessage(m,'*')}});
  new maplibregl.Marker({element:el}).setLngLat([p.lng,p.lat]).addTo(map);
  bounds.extend([p.lng,p.lat]);});
var moved=false;map.on('movestart',function(e){if(e.originalEvent)moved=true});
new ResizeObserver(function(){map.resize();if(!moved)fit()}).observe(document.getElementById('m'));
function fit(){if(pts.length){map.fitBounds(bounds,{padding:{top:64,bottom:72,left:56,right:56},maxZoom:15,duration:0})}}
fit();map.once('load',function(){map.resize();if(!moved)fit()});
</script></body></html>`;
}
