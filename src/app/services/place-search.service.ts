import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { LatLng } from './route.service';

export interface PlaceSuggestion {
  title: string;
  // Texto que vai para o campo ao escolher a sugestão
  label: string;
  subtitle: string;
  position: LatLng;
}

const MAX_SUGGESTIONS = 5;

// Sugestões enquanto o usuário digita (Photon: busca gratuita sobre dados do OpenStreetMap,
// feita para autocomplete — o Nominatim não permite esse uso)
@Injectable({
  providedIn: 'root'
})
export class PlaceSearchService {

  constructor(private http: HttpClient) {}

  async suggest(query: string, near?: LatLng): Promise<PlaceSuggestion[]> {
    let params = new HttpParams().set('q', query).set('limit', '15');
    if (near) {
      params = params.set('lat', near[0]).set('lon', near[1]);
    }
    const response: any = await firstValueFrom(
      this.http.get('https://photon.komoot.io/api/', { params }).pipe(timeout(8000))
    );

    // O Photon devolve um resultado por trecho de rua; agrupamos pelo texto exibido
    const suggestions: PlaceSuggestion[] = [];
    for (const { properties: p, geometry } of response.features) {
      if (p.countrycode !== 'BR') {
        continue;
      }
      const street = [p.street, p.housenumber].filter(Boolean).join(', ');
      const title = p.name && street && p.name !== p.street ? p.name : (p.name || street);
      const subtitle = [p.name ? street : '', p.district, p.city]
        .filter((part, index, all) => part && part !== title && all.indexOf(part) === index)
        .join(', ');
      if (!title || suggestions.some(s => s.title === title && s.subtitle === subtitle)) {
        continue;
      }
      const [lng, lat] = geometry.coordinates;
      suggestions.push({ title, subtitle, label: [title, p.city].filter(Boolean).join(', '), position: [lat, lng] });
      if (suggestions.length === MAX_SUGGESTIONS) {
        break;
      }
    }
    return suggestions;
  }
}
