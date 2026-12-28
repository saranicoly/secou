import * as L from 'leaflet';
import { LatLng } from '../services/route.service';
import { waterLevel } from './water-levels';

export const RECIFE: LatLng = [-8.0631, -34.8711];

// Mapa OpenStreetMap (gratuito, sem chave de API)
export function createMap(element: HTMLElement, center: LatLng = RECIFE, zoom = 15): L.Map {
  const map = L.map(element, { zoomControl: false, zoomSnap: 0.25 }).setView(center, zoom);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  return map;
}

export function locationIcon(): L.DivIcon {
  return L.divIcon({ className: 'map-pin map-pin--me', html: '<span></span>', iconSize: [22, 22] });
}

export function destinationIcon(): L.DivIcon {
  return L.divIcon({
    className: 'map-pin map-pin--destination',
    html: '<span></span>',
    iconSize: [30, 40],
    iconAnchor: [15, 38],
  });
}

export function floodIcon(level?: number): L.DivIcon {
  return L.divIcon({
    className: 'map-pin map-pin--flood',
    html: `<span style="--level-color: ${waterLevel(level).color}"><img src="assets/floaded_point.png" alt=""></span>`,
    iconSize: [28, 28],
  });
}
