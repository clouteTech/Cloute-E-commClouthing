import { Component } from '@angular/core';

@Component({
  selector: 'app-brand-partners',
  templateUrl: './brand-partners.component.html',
  host: { class: 'block' },
})
export class BrandPartnersComponent {
  // The SVG files are square canvases, so each mark is sized individually to match the design.
  protected readonly brands = [
    { name: 'Nike', file: 'nike.svg', size: 'size-[60px] lg:size-[74px]' },
    { name: 'Adidas', file: 'adidas.webp', size: 'w-[70px] lg:w-[86px]' },
    { name: 'Puma', file: 'puma.webp', size: 'w-[70px] lg:w-[84px]' },
    { name: 'Samsung', file: 'samsung.svg', size: 'size-[90px] lg:size-[112px]' },
    { name: 'Lenovo', file: 'lenovo.webp', size: 'w-[84px] lg:w-[100px]' },
    { name: 'Sony', file: 'sony.svg', size: 'size-[78px] lg:size-[94px]' },
  ];

}
