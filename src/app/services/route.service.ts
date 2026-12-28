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
  source: 'live' | 'demo';
  origin: string;
  destination: string;
  distance: number; // metros
  duration: number; // segundos
  path: LatLng[];
  steps: RouteStep[];
  floodPoints: FloodPoint[];
}

@Injectable({
  providedIn: 'root'
})
export class RouteService {
  current?: RouteResult;

  constructor(private http: HttpClient) {}

  // Tenta o backend real; se ele falhar ou demorar demais, usa a rota de demonstração.
  async plan(origin: string, destination: string, time?: string): Promise<RouteResult> {
    let params = new HttpParams().set('origin', origin).set('destination', destination);
    if (time) {
      params = params.set('time', time.replace(':', ''));
    }

    try {
      const response = await firstValueFrom(
        this.http.post(`${environment.apiUrl}/get_route`, null, { params }).pipe(timeout(15000))
      );
      this.current = this.parseBackend(response);
    } catch (error) {
      console.warn('Backend indisponível, usando rota de demonstração', error);
      this.current = DEMO_ROUTE;
    }
    return this.current;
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
