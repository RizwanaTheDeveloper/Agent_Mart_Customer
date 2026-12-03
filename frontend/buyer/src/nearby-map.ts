// Map geometry for the nearby-landmarks map: which OpenStreetMap tiles to show and where each pin goes.
// Pure functions only, so they can be tested without a screen.
export const TILE = 256;
export const MIN_ZOOM = 10, MAX_ZOOM = 19; // OpenStreetMap tiles exist up to zoom 19

const earth = 156543.03392; // metres per pixel at zoom 0 on the equator
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export type MapView = {
  zoom: number;
  metersPerPixel: number;
  ringRadiusPx: number;
  tiles: { key: string; url: string; left: number; top: number }[];
  point: (latitude: number, longitude: number) => { x: number; y: number };
};

export function tileUrl(zoom: number, x: number, y: number) { return `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`; }

// zoomBy: whole zoom steps away from the zoom that fits the ring. panX/panY: how far the map was dragged, in pixels at the final zoom.
export function mapView({ latitude, longitude, radius, width, height, zoomBy = 0, panX = 0, panY = 0 }: { latitude: number; longitude: number; radius: number; width: number; height: number; zoomBy?: number; panX?: number; panY?: number }): MapView {
  const metersZero = earth * Math.cos((latitude * Math.PI) / 180);
  // Largest zoom at which the whole radius circle still fits inside the map with a small margin.
  const room = Math.max(20, Math.min(width, height) / 2 - 14);
  const fit = clamp(Math.floor(Math.log2((room * metersZero) / radius)), MIN_ZOOM, 18), zoom = clamp(fit + zoomBy, MIN_ZOOM, MAX_ZOOM);
  const size = TILE * 2 ** zoom, count = 2 ** zoom;
  const world = (lat: number, lon: number) => {
    const sin = Math.sin((clamp(lat, -85, 85) * Math.PI) / 180);
    return { x: ((lon + 180) / 360) * size, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size };
  };
  const middle = world(latitude, longitude), left = middle.x - width / 2 + panX, top = middle.y - height / 2 + panY;
  const tiles: MapView['tiles'] = [];
  for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + height - 1) / TILE); ty++) {
    if (ty < 0 || ty >= count) continue;
    for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + width - 1) / TILE); tx++) {
      const wrapped = ((tx % count) + count) % count;
      tiles.push({ key: `${zoom}/${tx}/${ty}`, url: tileUrl(zoom, wrapped, ty), left: tx * TILE - left, top: ty * TILE - top });
    }
  }
  const metersPerPixel = metersZero / 2 ** zoom;
  return {
    zoom, metersPerPixel, ringRadiusPx: radius / metersPerPixel, tiles,
    point: (lat, lon) => { const p = world(lat, lon); return { x: p.x - left, y: p.y - top }; },
  };
}

const groups: [string, string[]][] = [
  ['#dc2626', ['hospital', 'clinic', 'pharmacy']],
  ['#2563eb', ['school', 'kindergarten', 'college', 'university', 'library']],
  ['#0F766E', ['bus_station', 'bus_stop', 'railway_station', 'fuel']],
  ['#A9771F', ['marketplace', 'supermarket', 'mall', 'bank', 'x:shop', 'x:food']],
];

// One colour per kind of place, so a glance at the map shows what is where.
export function pinColor(category: string) {
  for (const [color, keys] of groups) if (keys.includes(category)) return color;
  return '#64748b';
}
