import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight } from '@lucide/angular';

@Component({
  selector: 'app-promotional-banners',
  imports: [RouterLink, LucideArrowRight],
  templateUrl: './promotional-banners.component.html',
  host: { class: 'block' },
})
export class PromotionalBannersComponent {}
