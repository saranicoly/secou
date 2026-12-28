import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class FloodService {

  constructor(private http: HttpClient) { }

  sendFlood(payload: { street: string, level: number }): Observable<any> {
    return this.http.post(`${environment.apiUrl}/flooding`, payload);
  }
}
