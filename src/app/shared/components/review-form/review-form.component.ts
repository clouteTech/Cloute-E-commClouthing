import { Component, OnDestroy, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { LucideImagePlus, LucideStar, LucideX } from '@lucide/angular';
import { REVIEW_SETTINGS } from '../../../core/config/review-settings';
import { Order } from '../../../core/models/order.model';
import { CartLine } from '../../../core/models/product.model';
import { ProductReview, ReviewImage } from '../../../core/models/review.model';
import { ReviewService, photoError } from '../../../core/services/review.service';
import { ToastService } from '../../../core/services/toast.service';
import { ModalComponent } from '../modal/modal.component';

interface NewPhoto {
  file: File;
  url: string;
}

/** Rate & Review dialog for one delivered product: stars, written review and photos with previews. */
@Component({
  selector: 'app-review-form',
  imports: [ModalComponent, LucideImagePlus, LucideStar, LucideX],
  templateUrl: './review-form.component.html',
})
export class ReviewFormComponent implements OnInit, OnDestroy {
  private readonly reviews = inject(ReviewService);
  private readonly toast = inject(ToastService);

  readonly order = input.required<Order>();
  readonly line = input.required<CartLine>();
  /** The customer's earlier review of this product: the form edits it. */
  readonly existing = input<ProductReview | undefined>();
  readonly closed = output<void>();
  readonly saved = output<ProductReview>();

  protected readonly settings = REVIEW_SETTINGS;
  protected readonly stars = [1, 2, 3, 4, 5];
  protected readonly labels = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

  protected readonly rating = signal(0);
  protected readonly hover = signal(0);
  protected readonly text = signal('');
  protected readonly keep = signal<ReviewImage[]>([]);
  protected readonly added = signal<NewPhoto[]>([]);
  protected readonly photoErrors = signal<string[]>([]);
  protected readonly attempted = signal(false);
  protected readonly saving = signal(false);

  protected readonly photoCount = computed(() => this.keep().length + this.added().length);
  protected readonly room = computed(() => this.settings.maxImages - this.photoCount());
  protected readonly errors = computed(() =>
    this.reviews.validate({ rating: this.rating(), text: this.text(), keep: this.keep(), files: this.added().map((p) => p.file) }),
  );
  protected readonly error = (field: string) => (this.attempted() ? this.errors().find((e) => e.field === field)?.message : undefined);
  protected readonly photoUrl = (id: string) => this.reviews.photoUrl(id);

  /** Fills the form from the earlier review, when there is one. */
  ngOnInit(): void {
    const review = this.existing();
    if (!review) return;
    this.rating.set(review.rating);
    this.text.set(review.text);
    this.keep.set([...review.images]);
  }

  protected choose(stars: number): void {
    this.rating.set(stars);
  }

  /** Adds the chosen files that pass the checks; the others are listed with the reason. */
  protected pick(input: HTMLInputElement): void {
    const files = Array.from(input.files ?? []);
    input.value = ''; // the same file can be chosen again after removing it
    const problems: string[] = [];
    const accepted: NewPhoto[] = [];
    for (const file of files) {
      const problem = photoError(file);
      if (problem) problems.push(problem);
      else if (accepted.length >= this.room()) problems.push(`${file.name} was not added. A review can have up to ${this.settings.maxImages} photos.`);
      else accepted.push({ file, url: URL.createObjectURL(file) });
    }
    this.added.update((list) => [...list, ...accepted]);
    this.photoErrors.set(problems);
  }

  protected removeNew(photo: NewPhoto): void {
    URL.revokeObjectURL(photo.url);
    this.added.update((list) => list.filter((p) => p !== photo));
    this.photoErrors.set([]);
  }

  protected removeKept(image: ReviewImage): void {
    this.keep.update((list) => list.filter((i) => i.id !== image.id));
    this.photoErrors.set([]);
  }

  protected async submit(): Promise<void> {
    this.attempted.set(true);
    if (this.errors().length || this.saving()) return;
    this.saving.set(true);
    try {
      const review = await this.reviews.submit(this.order(), this.line(), {
        rating: this.rating(),
        text: this.text(),
        keep: this.keep(),
        files: this.added().map((p) => p.file),
      });
      this.toast.success(this.existing() ? 'Your review has been updated.' : 'Thank you! Your review has been published.');
      this.saved.emit(review);
    } catch (error) {
      this.toast.error(error instanceof Error ? error.message : 'Your review could not be saved. Please try again.');
    } finally {
      this.saving.set(false);
    }
  }

  ngOnDestroy(): void {
    for (const photo of this.added()) URL.revokeObjectURL(photo.url);
  }
}
