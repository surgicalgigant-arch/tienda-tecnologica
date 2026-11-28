import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class SesionService {
  token = '';

  get activa(): boolean {
    return this.token !== '';
  }
}
