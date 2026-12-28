import { Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import * as L from 'leaflet';
import { DEMO_TRIP } from '../services/demo-route';
import { PlaceSearchService, PlaceSuggestion } from '../services/place-search.service';
import { LatLng, Place, RouteError, RouteService } from '../services/route.service';
import { createMap, locationIcon, RECIFE } from '../shared/map';

type Field = 'saida' | 'destino';

const SUGGEST_DELAY_MS = 300;
const SUGGEST_MIN_CHARS = 3;

@Component({
  selector: 'app-tab1',
  templateUrl: 'tab1.page.html',
  styleUrls: ['tab1.page.scss']
})
export class Tab1Page implements OnDestroy {
  @ViewChild('map', { static: true }) mapElement!: ElementRef<HTMLElement>;

  saida = '';
  destino = '';
  horario = '';
  loading = false;
  locating = false;

  // Autocomplete
  activeField?: Field;
  suggestions: PlaceSuggestion[] = [];
  searching = false;

  private map?: L.Map;
  private marker?: L.Marker;
  private position: LatLng = RECIFE;
  private hasGps = false;
  // Coordenadas exatas do GPS ou da sugestão escolhida; somem quando o usuário edita o campo
  private positions: Partial<Record<Field, LatLng>> = {};
  private suggestTimer?: ReturnType<typeof setTimeout>;
  private suggestRequest = 0;

  constructor(
    private router: Router,
    private routeService: RouteService,
    private placeSearch: PlaceSearchService,
    private toastController: ToastController
  ) {}

  ionViewDidEnter() {
    if (!this.map) {
      this.map = createMap(this.mapElement.nativeElement, this.position, 16);
      this.marker = L.marker(this.position, { icon: locationIcon() }).addTo(this.map);
      this.useCurrentLocation();
    }
    this.map.invalidateSize();
  }

  ngOnDestroy() {
    this.map?.remove();
  }

  useCurrentLocation() {
    if (!navigator.geolocation) {
      return;
    }
    this.locating = true;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        this.position = [position.coords.latitude, position.coords.longitude];
        this.hasGps = true;
        this.positions.saida = this.position;
        this.marker?.setLatLng(this.position);
        this.map?.setView(this.position, 16);
        this.reverseGeocode(this.position);
      },
      (error) => {
        this.locating = false;
        console.error('Error getting location', error);
      },
      { timeout: 8000 }
    );
  }

  // Geocodificação reversa gratuita (OpenStreetMap / Nominatim)
  async reverseGeocode([lat, lng]: LatLng) {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`;
      const { address } = await (await fetch(url)).json();
      this.saida = [address.road, address.house_number, address.city].filter(Boolean).join(', ');
    } catch (error) {
      console.error('Reverse geocode failed', error);
    } finally {
      this.locating = false;
    }
  }

  onType(field: Field) {
    delete this.positions[field];
    this.activeField = field;
    clearTimeout(this.suggestTimer);

    const query = this[field].trim();
    if (query.length < SUGGEST_MIN_CHARS) {
      this.suggestions = [];
      this.searching = false;
      return;
    }
    this.searching = true;
    this.suggestTimer = setTimeout(async () => {
      // Ignora respostas que chegarem depois de uma busca mais nova
      const request = ++this.suggestRequest;
      try {
        const suggestions = await this.placeSearch.suggest(query, this.position);
        if (request === this.suggestRequest) {
          this.suggestions = suggestions;
        }
      } catch (error) {
        console.error('Autocomplete failed', error);
      } finally {
        if (request === this.suggestRequest) {
          this.searching = false;
        }
      }
    }, SUGGEST_DELAY_MS);
  }

  choose(field: Field, suggestion: PlaceSuggestion) {
    this[field] = suggestion.label;
    this.positions[field] = suggestion.position;
    this.closeSuggestions();
  }

  onSheetCollapsed(collapsed: boolean) {
    if (collapsed) {
      this.closeSuggestions();
      (document.activeElement as HTMLElement | null)?.blur();
    }
  }

  // Espera um pouco para o toque numa sugestão ser registrado antes de fechar a lista
  onBlur() {
    setTimeout(() => this.closeSuggestions(), 150);
  }

  private closeSuggestions() {
    clearTimeout(this.suggestTimer);
    this.suggestRequest++;
    this.activeField = undefined;
    this.suggestions = [];
    this.searching = false;
  }

  async onSearch() {
    this.closeSuggestions();
    const destino = this.destino.trim();
    if (!destino) {
      this.showToast('Tell us where you are going.');
      return;
    }
    const saida = this.saida.trim();
    if (!saida && !this.hasGps) {
      this.showToast('Tell us where you are starting from.');
      return;
    }
    const origin: Place = saida
      ? { text: saida, position: this.positions.saida }
      : { text: 'My location', position: this.position };
    const destination: Place = { text: destino, position: this.positions.destino };

    this.loading = true;
    try {
      await this.routeService.plan(origin, destination, this.horario, this.position);
      this.router.navigateByUrl('/tabs/tab2');
    } catch (error) {
      this.showToast(error instanceof RouteError ? error.message : 'Something went wrong while planning the route.');
    } finally {
      this.loading = false;
    }
  }

  async openDemo() {
    this.loading = true;
    try {
      await this.routeService.plan(DEMO_TRIP.origin, DEMO_TRIP.destination);
    } catch (error) {
      console.warn('Sem conexão, usando a rota de demonstração salva', error);
      this.routeService.useDemoFallback();
    } finally {
      this.loading = false;
    }
    this.router.navigateByUrl('/tabs/tab2');
  }

  private async showToast(message: string) {
    const toast = await this.toastController.create({ message, duration: 3000, position: 'top', cssClass: 'secou-toast' });
    await toast.present();
  }
}
