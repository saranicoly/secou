import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import { DEMO_ROUTE } from './demo-route';

export type LatLng = [number, number];

export interface RouteStep {
  instruction: string;
  street: string;
  distance: number;
  position: LatLng;
}

export interface FloodPoint {
  street: string;
  // Escala 1-5 (seco → cintura). Ausente quando o backend só informa que a rua alaga.
  level?: number;
  reportedAgo?: string;
  position: LatLng;
}

export interface RouteResult {
  // live: backend do Secou (com alagamentos) · osm: rota calculada no OpenStreetMap · demo: rota fixa de Recife
  source: 'live' | 'osm' | 'demo';
  origin: string;
  destination: string;
  distance: number; // metros
  duration: number; // segundos
  path: LatLng[];
  steps: RouteStep[];
  floodPoints: FloodPoint[];
}

export interface Place {
  text: string;
  // Coordenadas exatas, quando o endereço veio do GPS
  position?: LatLng;
}

// Erro com mensagem pronta para mostrar ao usuário
export class RouteError extends Error {}

// Roteamento a pé gratuito (OSRM sobre dados do OpenStreetMap)
const OSRM_URL = 'https://routing.openstreetmap.de/routed-foot/route/v1/foot';

@Injectable({
  providedIn: 'root'
})
export class RouteService {
  current?: RouteResult;

  constructor(private http: HttpClient) {}

  // Tenta o backend do Secou (que traz os alagamentos); se ele falhar, calcula a rota
  // direto no OpenStreetMap. `near` prioriza endereços perto do usuário.
  async plan(origin: Place, destination: string, time?: string, near?: LatLng): Promise<RouteResult> {
    try {
      this.current = await this.planWithBackend(origin, destination, time);
    } catch (error) {
      console.warn('Backend indisponível, calculando rota pelo OpenStreetMap', error);
      this.current = await this.planWithOsm(origin, destination, near);
    }
    return this.current;
  }

  private async planWithBackend(origin: Place, destination: string, time?: string): Promise<RouteResult> {
    let params = new HttpParams()
      .set('origin', origin.position ? origin.position.join(',') : origin.text)
      .set('destination', destination);
    if (time) {
      params = params.set('time', time.replace(':', ''));
    }
    const response = await firstValueFrom(
      this.http.post(`${environment.apiUrl}/get_route`, null, { params }).pipe(timeout(8000))
    );
    return this.parseBackend(response);
  }

  private async planWithOsm(origin: Place, destination: string, near?: LatLng): Promise<RouteResult> {
    const [from, to] = await Promise.all([
      origin.position ? { label: origin.text, position: origin.position } : this.geocode(origin.text, near),
      this.geocode(destination, near),
    ]);

    let route;
    try {
      const coords = [from.position, to.position].map(([lat, lng]) => `${lng},${lat}`).join(';');
      const response: any = await firstValueFrom(
        this.http.get(`${OSRM_URL}/${coords}?overview=full&geometries=geojson&steps=true`).pipe(timeout(15000))
      );
      route = response.routes[0];
    } catch (error) {
      console.error('OSRM route failed', error);
      throw new RouteError('Não foi possível calcular a rota agora. Tente novamente.');
    }
    if (!route) {
      throw new RouteError('Não encontramos um caminho a pé entre esses endereços.');
    }

    const steps: RouteStep[] = [];
    for (const step of route.legs[0].steps) {
      const { type, modifier, location } = step.maneuver;
      if (!step.name || type === 'depart' || type === 'arrive' || steps[steps.length - 1]?.street === step.name) {
        continue;
      }
      steps.push({
        instruction: this.osrmInstruction(type, modifier),
        street: step.name,
        distance: Math.round(step.distance),
        position: [location[1], location[0]],
      });
    }

    return {
      source: 'osm',
      origin: from.label,
      destination: to.label,
      distance: Math.round(route.distance),
      duration: Math.round(route.duration),
      path: route.geometry.coordinates.map(([lng, lat]: LatLng) => [lat, lng]),
      steps,
      floodPoints: [],
    };
  }

  // Busca de endereços gratuita (OpenStreetMap / Nominatim)
  private async geocode(query: string, near?: LatLng): Promise<{ label: string, position: LatLng }> {
    let params = new HttpParams()
      .set('format', 'jsonv2')
      .set('q', query)
      .set('countrycodes', 'br')
      .set('accept-language', 'pt-BR')
      .set('addressdetails', '1')
      .set('limit', '1');
    if (near) {
      const [lat, lng] = near;
      params = params.set('viewbox', [lng - 0.3, lat + 0.3, lng + 0.3, lat - 0.3].join(','));
    }

    let results: any[];
    try {
      results = await firstValueFrom(
        this.http.get<any[]>('https://nominatim.openstreetmap.org/search', { params }).pipe(timeout(10000))
      );
    } catch (error) {
      console.error('Geocoding failed', error);
      throw new RouteError('Não foi possível buscar o endereço agora. Tente novamente.');
    }
    if (!results.length) {
      throw new RouteError(`Não encontramos "${query}". Tente incluir o bairro ou a cidade.`);
    }

    const { name, address, lat, lon } = results[0];
    const street = [address?.road, address?.house_number].filter(Boolean).join(', ');
    return {
      label: [name || street || query, address?.city ?? address?.town].filter(Boolean).join(', '),
      position: [Number(lat), Number(lon)],
    };
  }

  private osrmInstruction(type: string, modifier?: string): string {
    if (type === 'continue' || type === 'new name' || modifier === 'straight' || modifier === 'uturn') {
      return 'Siga em frente';
    }
    if (modifier?.startsWith('slight')) {
      return modifier.endsWith('left') ? 'Mantenha-se à esquerda' : 'Mantenha-se à direita';
    }
    if (modifier?.endsWith('left')) {
      return 'Vire à esquerda';
    }
    if (modifier?.endsWith('right')) {
      return 'Vire à direita';
    }
    return 'Siga';
  }

  useDemo(): RouteResult {
    this.current = DEMO_ROUTE;
    return this.current;
  }

  // Resposta do backend: [statusDeAlagamentoPorRua, rotasDoGoogle, coordenadasPorRua]
  private parseBackend(data: any): RouteResult {
    const [floodStatus, routes, streetsGeolocation] = data;
    const leg = routes[0].legs[0];

    const steps: RouteStep[] = leg.steps.map((step: any) => {
      const bold = this.textsBetweenTags(step.html_instructions, 'b');
      const street = bold.length > 1 ? bold[bold.length - 1] : '';
      const text = step.html_instructions.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const streetIndex = street ? text.lastIndexOf(street) : -1;
      return {
        // "Vire à direita na Rua X" → instrução "Vire à direita", rua "Rua X"
        instruction: streetIndex > 0
          ? text.slice(0, streetIndex).replace(/\s+(na|no|em|pela|pelo|para a|para o)\s*$/, '').trim()
          : text,
        street,
        distance: step.distance.value,
        position: [step.start_location.lat, step.start_location.lng],
      };
    });

    const floodPoints: FloodPoint[] = Object.keys(streetsGeolocation)
      .filter(street => floodStatus[street])
      .map(street => ({
        street,
        position: [streetsGeolocation[street].lat, streetsGeolocation[street].lng],
      }));

    return {
      source: 'live',
      origin: leg.start_address,
      destination: leg.end_address,
      distance: leg.distance.value,
      duration: leg.duration.value,
      path: leg.steps.flatMap((step: any) => this.decodePolyline(step.polyline.points)),
      steps: steps.slice(1),
      floodPoints,
    };
  }

  private textsBetweenTags(html: string, tag: string): string[] {
    const regex = new RegExp(`<${tag}>(.*?)<\/${tag}>`, 'g');
    const matches: string[] = [];
    let match;
    while ((match = regex.exec(html)) !== null) {
      matches.push(match[1]);
    }
    return matches;
  }

  // Algoritmo de polyline codificada do Google
  private decodePolyline(encoded: string): LatLng[] {
    const points: LatLng[] = [];
    let index = 0, lat = 0, lng = 0;
    while (index < encoded.length) {
      for (const axis of [0, 1]) {
        let result = 0, shift = 0, byte;
        do {
          byte = encoded.charCodeAt(index++) - 63;
          result |= (byte & 0x1f) << shift;
          shift += 5;
        } while (byte >= 0x20);
        const delta = result & 1 ? ~(result >> 1) : result >> 1;
        if (axis === 0) lat += delta; else lng += delta;
      }
      points.push([lat / 1e5, lng / 1e5]);
    }
    return points;
  }
}
