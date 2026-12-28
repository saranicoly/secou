import { Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import * as L from 'leaflet';
import { FloodReportService } from '../services/flood-report.service';
import { FloodService } from '../services/flood.service';
import { FloodPoint, RouteOption, RoutePlan, RouteService } from '../services/route.service';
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
  plan?: RoutePlan;
  selectedLevel?: number;

  private map?: L.Map;
  private routeLayer = L.layerGroup();

  constructor(
    private routeService: RouteService,
    private floodService: FloodService,
    private floodReports: FloodReportService,
    private router: Router
  ) {}

  get selected(): number {
    return this.routeService.selected;
  }

  get option(): RouteOption | undefined {
    return this.routeService.selectedOption;
  }

  get ruaAtual(): string {
    return this.plan?.origin.split(',')[0] ?? '';
  }

  get proximoPasso() {
    return this.option?.steps[0];
  }

  get hasSimulatedAlerts(): boolean {
    return !!this.plan?.options.some(option => option.floodPoints.some(flood => flood.simulated));
  }

  get selectedDescription(): string {
    return waterLevel(this.selectedLevel).description;
  }

  private get quickest(): RouteOption | undefined {
    return this.plan?.options.reduce((a, b) => (b.duration < a.duration ? b : a));
  }

  ionViewDidEnter() {
    if (!this.map) {
      this.map = createMap(this.mapElement.nativeElement);
      this.routeLayer.addTo(this.map);
    }
    this.map.invalidateSize();

    // Redesenha só quando uma nova rota foi calculada na aba de busca
    if (this.routeService.current && this.routeService.current !== this.plan) {
      this.plan = this.routeService.current;
      this.selectedLevel = undefined;
      this.drawRoutes(true);
    }
  }

  ngOnDestroy() {
    this.map?.remove();
  }

  select(index: number) {
    this.routeService.selected = index;
    this.drawRoutes(false);
  }

  optionLabel(option: RouteOption, index: number): string {
    const quickest = this.quickest!;
    if (index === 0 && option !== quickest && option.risk < quickest.risk) {
      return 'Mais segura';
    }
    if (index === 0) {
      return 'Recomendada';
    }
    return option === quickest ? 'Mais rápida' : 'Alternativa';
  }

  // "+5 min" em relação à rota mais rápida
  extraTime(option: RouteOption): string {
    const minutes = Math.round((option.duration - this.quickest!.duration) / 60);
    return minutes > 0 ? `+${minutes} min` : '';
  }

  alertSummary(option: RouteOption): string {
    if (!option.floodPoints.length) {
      return 'Sem alertas';
    }
    const count = option.floodPoints.length;
    const worst = Math.max(...option.floodPoints.map(flood => flood.level ?? 0));
    const text = `${count} ${count === 1 ? 'alerta' : 'alertas'}`;
    return worst > 1 ? `${text} · até ${waterLevel(worst).label.toLowerCase()}` : text;
  }

  distance(option: RouteOption): string {
    return option.distance >= 1000 ? `${(option.distance / 1000).toFixed(1).replace('.', ',')} km` : `${option.distance} m`;
  }

  duration(option: RouteOption): string {
    const minutes = Math.max(1, Math.round(option.duration / 60));
    if (minutes < 60) {
      return `${minutes} min`;
    }
    const rest = minutes % 60;
    return `${Math.floor(minutes / 60)} h${rest ? ` ${rest}` : ''}`;
  }

  private drawRoutes(fit: boolean) {
    const plan = this.plan!;
    const selected = plan.options[this.selected];
    this.routeLayer.clearLayers();

    // Alternativas em cinza por baixo; tocar numa delas a seleciona
    plan.options.forEach((option, index) => {
      if (index !== this.selected) {
        L.polyline(option.path, { color: '#8b95ad', weight: 6, opacity: 0.75, dashArray: '2 10', lineCap: 'round' })
          .on('click', () => this.select(index))
          .addTo(this.routeLayer);
      }
    });
    L.polyline(selected.path, { color: '#ffffff', weight: 10, opacity: 0.9 }).addTo(this.routeLayer);
    L.polyline(selected.path, { color: '#3d6cf2', weight: 6 }).addTo(this.routeLayer);

    L.marker(selected.path[0], { icon: locationIcon() }).addTo(this.routeLayer);
    L.marker(selected.path[selected.path.length - 1], { icon: destinationIcon() }).addTo(this.routeLayer);

    const floods = new Set<FloodPoint>(plan.options.flatMap(option => option.floodPoints));
    for (const flood of floods) {
      L.marker(flood.position, { icon: floodIcon(flood.level) })
        .bindPopup(this.floodPopup(flood))
        .addTo(this.routeLayer);
    }

    if (fit) {
      // Espaço para o cartão de navegação (topo) e o painel inferior, que só é
      // renderizado no próximo ciclo depois que `plan` é definido
      const bounds = L.latLngBounds(plan.options.flatMap(option => option.path));
      setTimeout(() => {
        const sheetHeight = this.mapElement.nativeElement.parentElement?.querySelector('.sheet')?.clientHeight ?? 320;
        this.map!.fitBounds(bounds, { paddingTopLeft: [32, 130], paddingBottomRight: [32, sheetHeight + 32] });
      });
    }
  }

  private floodPopup(flood: FloodPoint): string {
    const description = waterLevel(flood.level).description;
    const minutes = flood.reportedAt ? Math.max(1, Math.round((Date.now() - flood.reportedAt) / 60000)) : undefined;
    const details = [minutes && `Relatado há ${minutes} min`, flood.simulated && 'simulado'].filter(Boolean).join(' · ');
    return `<strong>${flood.street}</strong>${description.charAt(0).toUpperCase() + description.slice(1)}`
      + (details ? `<br><small>${details}</small>` : '');
  }

  selectLevel(level: number) {
    this.selectedLevel = level;
    if (level) {
      // Fica valendo nas próximas buscas deste aparelho (um relato "Seco" remove o alerta)
      this.floodReports.add(this.ruaAtual, level, this.option!.path[0]);
    }
    const payload = { street: this.ruaAtual, level: level };
    this.floodService.sendFlood(payload).subscribe(response => {
      console.log('Response:', response);
    }, error => {
      console.error('Error:', error);
    });
  }

  newRoute() {
    this.router.navigateByUrl('/tabs/tab1');
  }
}
