import { Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import * as L from 'leaflet';
import { FloodService } from '../services/flood.service';
import { RouteResult, RouteService } from '../services/route.service';
import { createMap, destinationIcon, floodIcon, locationIcon } from '../shared/map';
import { WATER_LEVELS, waterLevel } from '../shared/water-levels';

@Component({
  selector: 'app-tab2',
  templateUrl: 'tab2.page.html',
  styleUrls: ['tab2.page.scss']
})
export class Tab2Page implements OnDestroy {
  @ViewChild('map', { static: true }) mapElement!: ElementRef<HTMLElement>;

  readonly levels = WATER_LEVELS;
  route?: RouteResult;
  selectedLevel?: number;

  private map?: L.Map;
  private routeLayer = L.layerGroup();

  constructor(
    private routeService: RouteService,
    private floodService: FloodService,
    private router: Router
  ) {}

  get ruaAtual(): string {
    return this.route?.origin.split(',')[0] ?? '';
  }

  get proximoPasso() {
    return this.route?.steps[0];
  }

  get distancia(): string {
    const meters = this.route?.distance ?? 0;
    return meters >= 1000 ? `${(meters / 1000).toFixed(1).replace('.', ',')} km` : `${meters} m`;
  }

  get duracao(): string {
    const minutes = Math.max(1, Math.round((this.route?.duration ?? 0) / 60));
    if (minutes < 60) {
      return `${minutes} min`;
    }
    const rest = minutes % 60;
    return `${Math.floor(minutes / 60)} h${rest ? ` ${rest}` : ''}`;
  }

  get selectedDescription(): string {
    return waterLevel(this.selectedLevel).description;
  }

  ionViewDidEnter() {
    if (!this.map) {
      this.map = createMap(this.mapElement.nativeElement);
      this.routeLayer.addTo(this.map);
    }
    this.map.invalidateSize();

    // Redesenha só quando uma nova rota foi calculada na aba de busca
    if (this.routeService.current && this.routeService.current !== this.route) {
      this.route = this.routeService.current;
      this.selectedLevel = undefined;
      this.drawRoute(this.route);
    }
  }

  ngOnDestroy() {
    this.map?.remove();
  }

  private drawRoute(route: RouteResult) {
    this.routeLayer.clearLayers();

    L.polyline(route.path, { color: '#ffffff', weight: 10, opacity: 0.9 }).addTo(this.routeLayer);
    const line = L.polyline(route.path, { color: '#3d6cf2', weight: 6 }).addTo(this.routeLayer);

    L.marker(route.path[0], { icon: locationIcon() }).addTo(this.routeLayer);
    L.marker(route.path[route.path.length - 1], { icon: destinationIcon() }).addTo(this.routeLayer);

    for (const point of route.floodPoints) {
      const level = waterLevel(point.level);
      const when = point.reportedAgo ? `<br><small>Relatado ${point.reportedAgo}</small>` : '';
      L.marker(point.position, { icon: floodIcon(point.level) })
        .bindPopup(`<strong>${point.street}</strong>${this.capitalize(level.description)}${when}`)
        .addTo(this.routeLayer);
    }

    // Espaço para o cartão de navegação (topo) e o painel inferior, que só é
    // renderizado no próximo ciclo depois que `route` é definido
    setTimeout(() => {
      const sheetHeight = this.mapElement.nativeElement.parentElement?.querySelector('.sheet')?.clientHeight ?? 320;
      this.map!.fitBounds(line.getBounds(), { paddingTopLeft: [32, 130], paddingBottomRight: [32, sheetHeight + 32] });
    });
  }

  selectLevel(level: number) {
    this.selectedLevel = level;
    const payload = { street: this.ruaAtual, level: level };
    this.floodService.sendFlood(payload).subscribe(response => {
      console.log('Response:', response);
    }, error => {
      console.error('Error:', error);
    });
  }

  private capitalize(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  newRoute() {
    this.router.navigateByUrl('/tabs/tab1');
  }
}
