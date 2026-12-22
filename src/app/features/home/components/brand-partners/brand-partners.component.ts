import { Component } from '@angular/core';

@Component({
  selector: 'app-brand-partners',
  templateUrl: './brand-partners.component.html',
  host: { class: 'block' },
})
export class BrandPartnersComponent {
  // The SVG files are square canvases, so each mark is sized individually. caption = symbol-only file, name printed below.
  protected readonly brands = [
    { name: 'Nike', file: 'nike.svg', size: 'h-[34px] w-[64px] object-cover', caption: true },
    { name: 'Adidas', file: 'adidas.svg', size: 'h-[34px] w-[46px] object-cover', caption: true },
    { name: 'Puma', file: 'puma.svg', size: 'h-[36px] w-[40px] object-cover', caption: true },
    { name: 'Samsung', file: 'samsung.svg', size: 'size-[90px] lg:size-[112px]' },
    { name: 'Lenovo', file: 'lenovo.svg', size: 'w-[78px] lg:w-[96px]' },
    { name: 'Sony', file: 'sony.svg', size: 'size-[78px] lg:size-[94px]' },
  ];

}
