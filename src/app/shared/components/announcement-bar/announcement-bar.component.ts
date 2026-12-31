import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE } from '../../../core/config/site.config';

@Component({
  selector: 'app-announcement-bar',
  imports: [RouterLink],
  templateUrl: './announcement-bar.component.html',
})
export class AnnouncementBarComponent {
  protected readonly site = SITE;
}
