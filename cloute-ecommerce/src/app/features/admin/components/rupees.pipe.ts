import { Pipe, PipeTransform } from '@angular/core';
import { formatRupees } from '../data/month.utils';

@Pipe({ name: 'rupees' })
export class RupeesPipe implements PipeTransform {
  transform(value: number): string {
    return formatRupees(value);
  }
}
