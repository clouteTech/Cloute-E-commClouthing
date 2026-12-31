import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PincodeMaster, PincodeOverlay, loadPincodeMaster } from '../data/pincode-master';

/**
 * The Pincode Master as customers' address forms use it: the JSON file with the pincodes administrators added, edited
 * or deleted. Without those changes (the API does not answer), the file alone is used.
 */
@Injectable({ providedIn: 'root' })
export class PincodeDirectoryService {
  private readonly http = inject(HttpClient);

  async load(): Promise<PincodeMaster> {
    const master = await loadPincodeMaster();
    try {
      return master.withOverlay(await firstValueFrom(this.http.get<PincodeOverlay>('/api/pincodes/overlay')));
    } catch {
      return master;
    }
  }
}
