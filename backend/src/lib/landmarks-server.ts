// Fetches landmarks around a property for the Buyer API, so phones do not have to ask the free public map servers themselves.
// Overpass is asked first (small answer). If it is unreachable, OpenStreetMap's own map-data service is used instead.
import { landmarkDistance, landmarkPlaces, osmApiBoxes, overpassQuery, overpassServers, parseOsmXml, type LandmarkElement, type LandmarkPlace } from '../../../frontend/shared/landmarks';

const agent = 'AgentMart/1.0 (property listing app)';

async function within<T>(ms: number, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), ms);
  try { return await run(controller.signal); } finally { clearTimeout(timer); }
}

async function overpassElements(server: string, lat: number, lon: number, radius: number): Promise<LandmarkElement[]> {
  return within(9000, async signal => {
    const response = await fetch(server, { method: 'POST', signal, headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', 'User-Agent': agent }, body: 'data=' + encodeURIComponent(overpassQuery(lat, lon, radius)) });
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    const data = await response.json() as { elements?: unknown; remark?: unknown };
    // Overpass reports a busy or timed-out server in "remark" while still answering with partial or empty data.
    if (data.remark && /timed out|out of memory|too busy/i.test(String(data.remark))) throw Error('the server was too busy');
    if (!Array.isArray(data.elements)) throw Error('unexpected answer');
    return data.elements as LandmarkElement[];
  });
}

async function mapDataElements(lat: number, lon: number, radius: number): Promise<LandmarkElement[]> {
  const get = (box: string) => within(15000, async signal => {
    const response = await fetch(`https://api.openstreetmap.org/api/0.6/map?bbox=${box}`, { signal, headers: { Accept: 'application/xml', 'User-Agent': agent } });
    if (response.status === 400) throw Object.assign(Error('the area has too many map objects'), { tooLarge: true });
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    return parseOsmXml(await response.text());
  });
  const merge = (lists: LandmarkElement[][]) => {
    const seen = new Set<string>(), all: LandmarkElement[] = [];
    for (const element of lists.flat()) { const key = `${element.type}/${element.id}`; if (!seen.has(key)) { seen.add(key); all.push(element); } }
    return all;
  };
  const parts = radius > 3500 ? 4 : 1;
  try { return merge(await Promise.all(osmApiBoxes(lat, lon, radius, parts).map(get))); }
  catch (error) {
    // The service refuses a box with too many objects: ask for the four quarters instead.
    if (parts === 1 && (error as { tooLarge?: boolean }).tooLarge) return merge(await Promise.all(osmApiBoxes(lat, lon, radius, 4).map(get)));
    throw error;
  }
}

const why = (error: unknown) => (error as Error).name === 'AbortError' ? 'timed out' : (error as Error).message;

export async function fetchLandmarks(lat: number, lon: number, radius: number): Promise<{ places: LandmarkPlace[]; source: string }> {
  const problems: string[] = [];
  // Ask every Overpass mirror at once and use the first good answer: some mirrors are blocked or slow on a given network.
  try {
    const first = await Promise.any(overpassServers.map(async server => {
      try { return { elements: await overpassElements(server, lat, lon, radius), source: new URL(server).hostname }; }
      catch (error) { problems.push(`${new URL(server).hostname}: ${why(error)}`); throw error; }
    }));
    return { places: landmarkPlaces(first.elements, lat, lon, radius), source: first.source };
  } catch { /* every mirror failed: fall back to the OpenStreetMap map-data service below */ }
  try { return { places: landmarkPlaces(await mapDataElements(lat, lon, radius), lat, lon, radius), source: 'api.openstreetmap.org' }; }
  catch (error) { problems.push(`api.openstreetmap.org: ${why(error)}`); }
  console.error('Landmark sources failed:', problems.join('; '));
  throw Object.assign(new Error('The free map data services are not answering right now. Try again in a minute.'), { status: 502 });
}

// --- Google Places (optional) ---
// Used only when GOOGLE_PLACES_API_KEY is set on the server. Its places are added to the OpenStreetMap ones; if Google fails, the OpenStreetMap list is still returned.
// Google returns at most 20 places per request, so several searches (one per group of place types) are made.
const googleGroups: string[][] = [
  ['school', 'primary_school', 'secondary_school', 'university'],
  ['hospital', 'pharmacy', 'doctor', 'dentist'],
  ['bank', 'atm', 'post_office'],
  ['bus_station', 'bus_stop', 'train_station', 'transit_station', 'subway_station'],
  ['hindu_temple', 'mosque', 'church', 'place_of_worship'],
  ['supermarket', 'grocery_store', 'shopping_mall', 'convenience_store'],
  ['police', 'fire_station', 'gas_station', 'library'],
  ['park', 'movie_theater', 'restaurant', 'lodging'],
];
const googleCategory: Record<string, string> = {
  school: 'school', primary_school: 'school', secondary_school: 'school', university: 'university', hospital: 'hospital', pharmacy: 'pharmacy', doctor: 'clinic', dentist: 'clinic',
  bank: 'bank', atm: 'bank', bus_station: 'bus_station', bus_stop: 'bus_stop', train_station: 'railway_station', transit_station: 'bus_stop', subway_station: 'railway_station',
  hindu_temple: 'place_of_worship', mosque: 'place_of_worship', church: 'place_of_worship', place_of_worship: 'place_of_worship', supermarket: 'supermarket', grocery_store: 'supermarket',
  shopping_mall: 'mall', convenience_store: 'x:shop', police: 'police', fire_station: 'x:amenity', gas_station: 'fuel', library: 'library', park: 'park', movie_theater: 'cinema',
  post_office: 'x:amenity', restaurant: 'x:food', lodging: 'x:tourism',
};

async function googlePlaces(lat: number, lon: number, radius: number, key: string): Promise<LandmarkPlace[]> {
  const answers = await Promise.all(googleGroups.map(types => within(10000, async signal => {
    const response = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'places.id,places.displayName,places.location,places.primaryType,places.types' },
      body: JSON.stringify({ includedTypes: types, maxResultCount: 20, rankPreference: 'DISTANCE', locationRestriction: { circle: { center: { latitude: lat, longitude: lon }, radius } } }),
    });
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    const data = await response.json() as { places?: { id?: string; displayName?: { text?: string }; location?: { latitude?: number; longitude?: number }; primaryType?: string; types?: string[] }[] };
    return data.places || [];
  }).catch(error => { console.error('Google Places search failed:', why(error)); return []; })));
  const seen = new Set<string>(), places: LandmarkPlace[] = [];
  for (const place of answers.flat()) {
    const point = place.location, name = place.displayName?.text?.trim() || '';
    if (!place.id || !name || typeof point?.latitude !== 'number' || typeof point?.longitude !== 'number' || seen.has(place.id)) continue;
    const type = [place.primaryType, ...(place.types || [])].find(item => item && googleCategory[item]);
    if (!type) continue;
    const distanceM = landmarkDistance(lat, lon, point.latitude, point.longitude);
    if (distanceM > radius) continue;
    seen.add(place.id);
    places.push({ id: `g/${place.id}`.slice(0, 60), name: name.slice(0, 200), category: googleCategory[type], lat: point.latitude, lon: point.longitude, distanceM });
  }
  return places;
}

const normal = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// Adds Google places that are not already listed (same category and name within 150 m, or the same category within 25 m).
function addGoogle(osm: LandmarkPlace[], google: LandmarkPlace[]): LandmarkPlace[] {
  const all = [...osm];
  for (const place of google) {
    const twin = all.some(other => other.category === place.category && (landmarkDistance(other.lat, other.lon, place.lat, place.lon) < 25 || (other.name && normal(other.name) === normal(place.name) && landmarkDistance(other.lat, other.lon, place.lat, place.lon) < 150)));
    if (!twin) all.push(place);
  }
  return all.sort((a, b) => a.distanceM - b.distanceM);
}

// Landmarks for a listing: OpenStreetMap first, then Google Places on top when a key is configured.
export async function fetchLandmarksWithGoogle(lat: number, lon: number, radius: number): Promise<{ places: LandmarkPlace[]; source: string }> {
  const key = process.env.GOOGLE_PLACES_API_KEY?.trim();
  if (!key) return fetchLandmarks(lat, lon, radius);
  const [osm, google] = await Promise.allSettled([fetchLandmarks(lat, lon, radius), googlePlaces(lat, lon, radius, key)]);
  const base = osm.status === 'fulfilled' ? osm.value : null, extra = google.status === 'fulfilled' ? google.value : [];
  if (!base && !extra.length) { if (osm.status === 'rejected') throw osm.reason; throw Object.assign(new Error('No landmark source answered. Try again in a minute.'), { status: 502 }); }
  return { places: addGoogle(base?.places || [], extra), source: [base?.source, extra.length ? 'google places' : ''].filter(Boolean).join(' + ') };
}
