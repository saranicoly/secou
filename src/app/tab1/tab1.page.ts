import { Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import * as L from 'leaflet';
import { LatLng, RouteService } from '../services/route.service';
import { createMap, locationIcon, RECIFE } from '../shared/map';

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

  private map?: L.Map;
  private marker?: L.Marker;
  private position: LatLng = RECIFE;

  constructor(
    private router: Router,
    private routeService: RouteService,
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
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=pt-BR`;
      const { address } = await (await fetch(url)).json();
      this.saida = [address.road, address.house_number].filter(Boolean).join(', ')
        + (address.city ? ` - ${address.city}` : '');
    } catch (error) {
      console.error('Reverse geocode failed', error);
    } finally {
      this.locating = false;
    }
  }

  async onSearch() {
    if (!this.destino.trim()) {
      this.showToast('Informe para onde você vai.');
      return;
    }
    this.loading = true;
    const origin = this.saida.trim() || this.position.join(',');
    const route = await this.routeService.plan(origin, this.destino.trim(), this.horario);
    this.loading = false;

    if (route.source === 'demo') {
      this.showToast('Servidor indisponível no momento — mostrando a rota de demonstração.');
    }
    this.router.navigateByUrl('/tabs/tab2');
  }

  openDemo() {
    this.routeService.useDemo();
    this.router.navigateByUrl('/tabs/tab2');
  }

  private async showToast(message: string) {
    const toast = await this.toastController.create({ message, duration: 3000, position: 'top', cssClass: 'secou-toast' });
    await toast.present();
  }
}
