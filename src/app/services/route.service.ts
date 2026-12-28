import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import { distanceToPath, offsetFromPath } from '../shared/geo';
import { DEMO_PLAN } from './demo-route';
import { FloodReportService } from './flood-report.service';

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
  reportedAt?: number;
  simulated?: boolean;
  position: LatLng;
}

export interface RouteOption {
  distance: number; // metros
  duration: number; // segundos
  path: LatLng[];
  steps: RouteStep[];
  // Pontos alagados por onde a rota passa
  floodPoints: FloodPoint[];
  // Quanto maior, mais perigosa (soma do peso de cada alagamento no caminho)
  risk: number;
}

export interface RoutePlan {
  // osm: rotas calculadas no OpenStreetMap · demo: rota fixa salva no app (sem internet)
  source: 'osm' | 'demo';
  origin: string;
  destination: string;
  // Da mais segura para a menos segura
  options: RouteOption[];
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
// Um alagamento a menos disso da rota conta como "no caminho"
const FLOOD_RADIUS_METERS = 35;
// Desvios mais longos que isso em relação à rota mais rápida são descartados
const MAX_DETOUR_RATIO = 2.2;
const MAX_OPTIONS = 3;
// Diferença de tempo que consideramos "praticamente igual"
const SAME_TIME_SECONDS = 120;

// Peso de cada nível de água no risco da rota (1 = seco não pesa)
function floodWeight(level?: number): number {
  return ({ 1: 0, 2: 1, 3: 3, 4: 6, 5: 10 } as Record<number, number>)[level ?? 3] ?? 3;
}

@Injectable({
  providedIn: 'root'
})
export class RouteService {
  current?: RoutePlan;
  selected = 0;

  constructor(private http: HttpClient, private reports: FloodReportService) {}

  get selectedOption(): RouteOption | undefined {
    return this.current?.options[this.selected];
  }

  // Calcula rotas alternativas que desviam dos pontos alagados conhecidos e as
  // ordena da mais segura para a menos segura. `near` prioriza endereços perto do usuário.
  async plan(origin: Place, destination: Place, time?: string, near?: LatLng): Promise<RoutePlan> {
    const [from, to, backendFloods] = await Promise.all([
      this.resolve(origin, near),
      this.resolve(destination, near),
      this.backendFloods(origin, destination, time),
    ]);
    const floods = this.reports.active(backendFloods);

    const direct = await this.osrm([from.position, to.position], true);
    if (!direct.length) {
      throw new RouteError('Não encontramos um caminho a pé entre esses endereços.');
    }
    const fastest = direct[0];

    // Tenta desviar dos alagamentos da rota mais rápida passando ao lado de cada um
    const hits = this.floodsOnPath(fastest.path, floods)
      .sort((a, b) => floodWeight(b.level) - floodWeight(a.level))
      .slice(0, 3);
    const waypoints: LatLng[] = hits.flatMap(hit => [250, -250].map(meters =>
      offsetFromPath(hit.position, fastest.path, Math.abs(meters), meters > 0 ? 1 : -1)));
    const detours = await Promise.all(
      waypoints.map(waypoint => this.osrm([from.position, waypoint, to.position], false).catch(() => []))
    );

    const candidates = [...direct, ...detours.flat()]
      .filter(route => route.duration <= fastest.duration * MAX_DETOUR_RATIO)
      .map(route => {
        const floodPoints = this.floodsOnPath(route.path, floods);
        return { ...route, floodPoints, risk: floodPoints.reduce((sum, flood) => sum + floodWeight(flood.level), 0) };
      })
      .sort((a, b) => a.duration - b.duration || a.risk - b.risk);

    // Só vale sugerir uma rota mais lenta se ela for mais segura que todas as mais rápidas
    const tradeoffs: RouteOption[] = [];
    for (const candidate of candidates) {
      if (tradeoffs.every(option => candidate.risk < option.risk)) {
        tradeoffs.push(candidate);
      }
    }
    // Descarta rotas para as quais existe outra mais segura praticamente tão rápida,
    // e ordena da mais segura para a mais rápida
    const options = tradeoffs
      .filter(route => !tradeoffs.some(other =>
        other.risk < route.risk && other.duration - route.duration <= SAME_TIME_SECONDS))
      .reverse();
    // Mantém sempre a mais rápida entre as opções exibidas
    const shown = [...new Set([...options.slice(0, MAX_OPTIONS - 1), options[options.length - 1]])];

    this.current = { source: 'osm', origin: from.label, destination: to.label, options: shown };
    this.selected = 0;
    return this.current;
  }

  useDemoFallback(): RoutePlan {
    this.current = DEMO_PLAN;
    this.selected = 0;
    return this.current;
  }

  floodsOnPath(path: LatLng[], floods: FloodPoint[]): FloodPoint[] {
    return floods.filter(flood => distanceToPath(flood.position, path) <= FLOOD_RADIUS_METERS);
  }

  private async resolve(place: Place, near?: LatLng): Promise<{ label: string, position: LatLng }> {
    return place.position ? { label: place.text, position: place.position } : this.geocode(place.text, near);
  }

  // O backend do Secou informa quais ruas estão alagando; se estiver fora do ar, seguimos sem esses dados
  private async backendFloods(origin: Place, destination: Place, time?: string): Promise<FloodPoint[]> {
    let params = new HttpParams()
      .set('origin', origin.position ? origin.position.join(',') : origin.text)
      .set('destination', destination.position ? destination.position.join(',') : destination.text);
    if (time) {
      params = params.set('time', time.replace(':', ''));
    }
    try {
      // Resposta: [statusDeAlagamentoPorRua, rotasDoGoogle, coordenadasPorRua]
      const [floodStatus, , streetsGeolocation]: any = await firstValueFrom(
        this.http.post(`${environment.apiUrl}/get_route`, null, { params }).pipe(timeout(8000))
      );
      return Object.keys(streetsGeolocation)
        .filter(street => floodStatus[street])
        .map(street => ({
          street,
          reportedAt: Date.now(),
          position: [streetsGeolocation[street].lat, streetsGeolocation[street].lng],
        }));
    } catch (error) {
      console.warn('Backend indisponível, usando só os relatos conhecidos', error);
      return [];
    }
  }

  private async osrm(points: LatLng[], alternatives: boolean): Promise<Omit<RouteOption, 'floodPoints' | 'risk'>[]> {
    const coords = points.map(([lat, lng]) => `${lng},${lat}`).join(';');
    let response: any;
    try {
      response = await firstValueFrom(this.http.get(
        `${OSRM_URL}/${coords}?overview=full&geometries=geojson&steps=true&alternatives=${alternatives}`
      ).pipe(timeout(15000)));
    } catch (error) {
      console.error('OSRM route failed', error);
      throw new RouteError('Não foi possível calcular a rota agora. Tente novamente.');
    }

    return (response.routes ?? []).map((route: any) => {
      const steps: RouteStep[] = [];
      for (const step of route.legs.flatMap((leg: any) => leg.steps)) {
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
        distance: Math.round(route.distance),
        duration: Math.round(route.duration),
        path: route.geometry.coordinates.map(([lng, lat]: LatLng) => [lat, lng]),
        steps,
      };
    });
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
}
