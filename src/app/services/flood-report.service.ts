import { Injectable } from '@angular/core';
import { distance } from '../shared/geo';
import { FloodPoint, LatLng } from './route.service';
import { SIMULATED_REPORTS } from './simulated-reports';

const STORAGE_KEY = 'secou.reports';
// Relatos a menos disso um do outro são considerados o mesmo ponto
const SAME_SPOT_METERS = 60;
const REPORT_TTL_MS = 6 * 60 * 60 * 1000;

// Relatos de alagamento conhecidos: simulados + os feitos neste aparelho
@Injectable({
  providedIn: 'root'
})
export class FloodReportService {
  private readonly loadedAt = Date.now();

  // Pontos alagados ativos. O relato mais recente de cada ponto prevalece,
  // então um relato "Seco" remove o alagamento daquele lugar.
  active(extra: FloodPoint[] = []): FloodPoint[] {
    const simulated: FloodPoint[] = SIMULATED_REPORTS.map(({ minutesAgo, ...report }) => ({
      ...report,
      reportedAt: this.loadedAt - minutesAgo * 60000,
      simulated: true,
    }));
    const all = [...extra, ...simulated, ...this.userReports()]
      .sort((a, b) => (b.reportedAt ?? 0) - (a.reportedAt ?? 0));

    const latest: FloodPoint[] = [];
    for (const report of all) {
      if (!latest.some(other => distance(other.position, report.position) < SAME_SPOT_METERS)) {
        latest.push(report);
      }
    }
    return latest.filter(report => report.level !== 1);
  }

  add(street: string, level: number, position: LatLng) {
    const reports = [...this.userReports(), { street, level, position, reportedAt: Date.now() }];
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
    } catch (error) {
      console.error('Could not save report', error);
    }
  }

  private userReports(): FloodPoint[] {
    try {
      const reports: FloodPoint[] = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      return reports.filter(report => Date.now() - (report.reportedAt ?? 0) < REPORT_TTL_MS);
    } catch {
      return [];
    }
  }
}
