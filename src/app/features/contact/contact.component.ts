import { ChangeDetectionStrategy, Component, computed, inject, signal, ElementRef } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Check, Loader2, LucideAngularModule } from 'lucide-angular';

import { ContactService } from '../../core/services/contact.service';
import { ShopService } from '../../core/services/shop.service';
import { parseApiError } from '../../core/utils/api-error';
import { EMAIL_PATTERN } from '../../core/utils/validators';

/** Contact : formulaire (`POST /public/contact`) + coordonnées issues de `PublicShop`. */
@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [ReactiveFormsModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contact.component.html',
})
export class ContactComponent {
  private readonly contact = inject(ContactService);
  private readonly shopService = inject(ShopService);
  readonly shop = this.shopService.view;

  readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN), Validators.maxLength(180)]],
    subject: ['', [Validators.required, Validators.maxLength(160)]],
    message: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(4000)]],
  });

  readonly sending = signal(false);
  readonly sent = signal(false);
  readonly error = signal<string | null>(null);

  readonly icCheck = Check;
  readonly icLoader = Loader2;

  readonly socials = computed(() => {
    const shop = this.shop();
    return [
      { label: 'Instagram', url: shop.instagramUrl },
      { label: 'TikTok', url: shop.tiktokUrl },
      { label: 'Facebook', url: shop.facebookUrl },
    ].filter((s): s is { label: string; url: string } => !!s.url && /^https?:\/\//i.test(s.url));
  });

  readonly hasDetails = computed(() => {
    const shop = this.shop();
    return !!(shop.contactEmail || shop.contactPhone || shop.contactAddress);
  });

  constructor() {
    this.shopService.load().subscribe();
  }

  /** `tel:` sans espaces ni ponctuation. */
  phoneHref(phone: string): string {
    return `tel:${phone.replace(/[^\d+]/g, '')}`;
  }

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  invalid(name: 'name' | 'email' | 'subject' | 'message'): boolean {
    const control = this.form.controls[name];
    return control.invalid && control.touched;
  }

  submit(): void {
    if (this.sending()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      // Le focus va sur le premier champ en erreur (clavier, lecteur d'écran).
      setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('.ng-invalid[formControlName]')?.focus());
      return;
    }
    const value = this.form.getRawValue();
    this.sending.set(true);
    this.error.set(null);
    this.contact
      .send({
        name: value.name.trim(),
        email: value.email.trim(),
        subject: value.subject.trim(),
        message: value.message.trim(),
      })
      .subscribe({
        next: () => {
          this.sending.set(false);
          this.sent.set(true);
          this.form.reset();
        },
        error: (err: unknown) => {
          this.sending.set(false);
          this.error.set(parseApiError(err, 'Votre message n’a pas pu être envoyé. Merci de réessayer dans quelques instants.').message);
        },
      });
  }

  writeAgain(): void {
    this.sent.set(false);
  }
}
