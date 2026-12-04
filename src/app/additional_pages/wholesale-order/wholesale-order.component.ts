import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { WholesaleOrderService, WholesaleOrderDetail } from './wholesale-order.service';

@Component({
  selector: 'app-wholesale-order',
  standalone: true,
  imports: [CommonModule, FormsModule], // Добавлен FormsModule
  templateUrl: './wholesale-order.component.html',
  styleUrl: './wholesale-order.component.scss'
})
export class WholesaleOrderComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private orderService = inject(WholesaleOrderService);

  orderId: string = '';
  order: any | null = null;
  isLoading = true;
  isUploading = false;
  readonly maxContractFileSize = 20 * 1024 * 1024;
  readonly allowedContractExtensions = ['pdf', 'doc', 'docx'];
  contractFileError = '';

  // Дополнительные документы: типы взяты из используемой формы регистрации
  // и из существующей логики договора/проверки СБ.
  readonly additionalDocumentTypes = [
    { id: 1, name: 'Решение о создании ООО' },
    { id: 2, name: 'Устав' },
    { id: 3, name: 'Решение о назначении директора' },
    { id: 5, name: 'Карточка предприятия' },
    { id: 6, name: 'Свидетельство ОГРН' },
    { id: 7, name: 'Свидетельство ИНН/КПП' },
    { id: 8, name: 'Свидетельство ОГРНИП' },
    { id: 9, name: 'Паспорт' },
    { id: 98, name: 'Документ проверки СБ' },
    { id: 99, name: 'Документ (тип 99)' },
    { id: 100, name: 'Договор' }
  ];
  additionalDocumentType = 1;
  additionalFiles: File[] = [];
  additionalFileError = '';
  private submitInProgress = false;

  // Свойства модальных окон
  showContractModal = false;
  modalMode: 'contract' | 'security' = 'contract';
  selectedViewPriceType: number | null = null;
  salePercentInput: number | null = null;
  contractFile: File | null = null;

  selectedPrepaymentType: number | null = null;
  prepaymentPercentInput: number | null = null;
  selectedPaymentDeferralType: number | null = null;
  paymentDeferralDaysInput: number | null = null;
  securityCheckFile: File | null = null;

  ngOnInit(): void {
    this.orderId = this.route.snapshot.paramMap.get('id') || '';
    if (this.orderId) {
      this.loadOrderDetails();
    }
  }

  loadOrderDetails(): void {
    this.isLoading = true;
    this.orderService.authenticate().subscribe(() => {
      this.orderService.getOrder(this.orderId).subscribe({
        next: (res) => {
          this.order = res.data;
          this.isLoading = false;
        },
        error: (err) => {
          console.error('Ошибка загрузки заявки', err);
          this.isLoading = false;
        }
      });
    });
  }

  /** Управление документами доступно только при наличии токена в localStorage. */
  hasStoredToken(): boolean {
    return typeof localStorage !== 'undefined' && !!localStorage.getItem('super_token');
  }

  downloadDocument(url: string, fileName: string): void {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.target = '_blank';
    link.click();
  }

  deleteDocument(id: string) {
    if (!this.hasStoredToken()) return;
    this.orderService.deleteDocument(this.orderId, id).subscribe({
      next: () => {
        alert('Документ успешно удалён!');
        this.loadOrderDetails();
      },
      error: (err) => {
        console.error('Ошибка удаления документа', err);
        alert('Ошибка при удалении документа');
      }
    });
  }

  // --- Договор ---
  openContractModal(): void {
    this.modalMode = 'contract';
    this.showContractModal = true;
    this.selectedViewPriceType = this.order?.viewPriceType ?? null;
    this.salePercentInput = this.order?.salePercent != null ? this.order.salePercent * 100 : null;
    this.contractFile = null;
    this.contractFileError = '';
  }

  openSecurityCheckModal(): void {
    this.modalMode = 'security';
    this.showContractModal = true;
    this.selectedPrepaymentType = this.order?.prepaymentType ?? null;
    this.prepaymentPercentInput = this.order?.prepaymentPercent != null
      ? this.order.prepaymentPercent * 100
      : null;
    this.selectedPaymentDeferralType = this.order?.paymentDeferralType ?? null;
    this.paymentDeferralDaysInput = this.order?.paymentDeferralDaysCount ?? null;
    this.securityCheckFile = null;
  }

  closeContractModal(): void {
    this.showContractModal = false;
  }


  private getFileExtension(fileName: string): string {
    return fileName.split('.').pop()?.toLowerCase() || '';
  }

  private validateContractFile(file: File): string {
    if (!this.allowedContractExtensions.includes(this.getFileExtension(file.name))) {
      return 'Поддерживаются только файлы PDF, DOC и DOCX.';
    }
    if (file.size > this.maxContractFileSize) return 'Размер договора не должен превышать 20 МБ.';
    if (!file.size) return 'Выбран пустой файл.';
    return '';
  }

  onContractFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.contractFileError = '';
    if (!file) return;
    const error = this.validateContractFile(file);
    if (error) {
      this.contractFile = null;
      this.contractFileError = error;
      input.value = '';
      return;
    }
    this.contractFile = file;
  }

  onSecurityCheckFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.securityCheckFile = input.files?.[0] ?? null;
  }

  isContractFormValid(): boolean {
    return this.selectedViewPriceType !== null &&
      this.salePercentInput !== null &&
      this.salePercentInput >= 0 &&
      this.salePercentInput <= 8 &&
      this.contractFile !== null &&
      !this.validateContractFile(this.contractFile) &&
      !this.contractFileError;
  }

  isSecurityFormValid(): boolean {
    const prepaymentValid =
      this.selectedPrepaymentType !== null &&
      (this.selectedPrepaymentType !== 1 ||
        (this.prepaymentPercentInput !== null &&
          this.prepaymentPercentInput >= 0 &&
          this.prepaymentPercentInput <= 100));

    const deferralValid =
      this.selectedPaymentDeferralType !== null &&
      (this.selectedPaymentDeferralType !== 0 ||
        (this.paymentDeferralDaysInput !== null &&
          Number.isInteger(this.paymentDeferralDaysInput) &&
          this.paymentDeferralDaysInput >= 0));

    return prepaymentValid && deferralValid && this.securityCheckFile !== null;
  }

  submitContract(): void {
    if (this.submitInProgress || !this.isContractFormValid() || !this.contractFile) return;
    if (!confirm('Проверьте тип цены, скидку и файл договора. Отправить договор?')) return;

    this.submitInProgress = true;
    this.isUploading = true;
    const payload = {
      id: this.orderId,
      viewPriceType: this.selectedViewPriceType,
      salePercent: Number(((this.salePercentInput ?? 0) / 100).toFixed(4))
    };

    this.orderService.updateOrder(this.orderId, payload).subscribe({
      next: () => {
        this.orderService.addDocuments(this.orderId, [this.contractFile!], [100]).subscribe({
          next: () => {
            alert('Договор успешно подписан и загружен!');
            this.closeContractModal();
            this.loadOrderDetails();
            this.isUploading = false;
            this.submitInProgress = false;
          },
          error: (err) => {
            console.error('Ошибка загрузки договора', err);
            alert('Данные договора сохранены, но файл загрузить не удалось. Повторите отправку.');
            this.isUploading = false;
            this.submitInProgress = false;
          }
        });
      },
      error: (err) => {
        console.error('Ошибка обновления договора', err);
        alert('Не удалось сохранить данные договора.');
        this.isUploading = false;
        this.submitInProgress = false;
      }
    });
  }

  submitSecurityCheck(): void {
    if (!this.isSecurityFormValid() || !this.securityCheckFile) return;

    this.isUploading = true;

    // PUT содержит только id и четыре поля условий оплаты.
    const payload = {
      id: this.orderId,
      prepaymentType: this.selectedPrepaymentType,
      prepaymentPercent: this.selectedPrepaymentType === 1
        ? Number(((this.prepaymentPercentInput ?? 0) / 100).toFixed(4))
        : null,
      paymentDeferralType: this.selectedPaymentDeferralType,
      paymentDeferralDaysCount: this.selectedPaymentDeferralType === 0
        ? this.paymentDeferralDaysInput
        : null
    };

    this.orderService.updateOrder(this.orderId, payload).subscribe({
      next: () => {
        // Файл проверки СБ загружается отдельным multipart-запросом.
        this.orderService.addDocuments(this.orderId, [this.securityCheckFile!], [98]).subscribe({
          next: () => {
            alert('Проверка СБ и условия оплаты сохранены.');
            this.closeContractModal();
            this.loadOrderDetails();
            this.isUploading = false;
          },
          error: (err) => {
            console.error('Ошибка загрузки файла проверки СБ', err);
            alert('Условия оплаты сохранены, но файл проверки СБ загрузить не удалось.');
            this.closeContractModal();
            this.loadOrderDetails();
            this.isUploading = false;
          }
        });
      },
      error: (err) => {
        console.error('Ошибка обновления условий заявки', err);
        alert('Не удалось сохранить условия оплаты.');
        this.isUploading = false;
      }
    });
  }

  hasDocument(type: number): boolean {
    return !!this.order?.orderDocuments?.some((doc: any) => doc.orderDocumentType === type);
  }

  hasContract(): boolean {
    return this.hasDocument(100) || this.hasDocument(99);
  }

  hasSecurityCheck(): boolean {
    return this.hasDocument(98);
  }

  // --- Загрузка других документов ---
  uploadDocument(type: number, event: Event): void {
    if (!this.hasStoredToken()) return;
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const files = Array.from(input.files);
    this.isUploading = true;

    this.orderService.addDocuments(this.orderId, files, files.map(() => type)).subscribe({
      next: () => {
        alert('Документ успешно загружен!');
        this.loadOrderDetails();
        input.value = '';
        this.isUploading = false;
      },
      error: (err) => {
        console.error('Ошибка загрузки файла', err);
        alert('Ошибка при загрузке файла');
        this.isUploading = false;
      }
    });
  }

  onAdditionalFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    this.additionalFileError = '';

    if (!files.length) {
      this.additionalFiles = [];
      return;
    }

    const allowedExtensions = ['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx'];
    const maxSize = 10 * 1024 * 1024;
    const invalidFile = files.find(file => {
      const extension = this.getFileExtension(file.name);
      return !allowedExtensions.includes(extension) || file.size === 0 || file.size > maxSize;
    });

    if (invalidFile) {
      const extension = this.getFileExtension(invalidFile.name);
      if (!allowedExtensions.includes(extension)) {
        this.additionalFileError = `Файл «${invalidFile.name}»: разрешены PDF, JPG, PNG, DOC и DOCX.`;
      } else if (!invalidFile.size) {
        this.additionalFileError = `Файл «${invalidFile.name}» пустой.`;
      } else {
        this.additionalFileError = `Файл «${invalidFile.name}» превышает 10 МБ.`;
      }
      this.additionalFiles = [];
      input.value = '';
      return;
    }

    this.additionalFiles = files;
  }

  uploadAdditionalDocuments(): void {
    if (!this.hasStoredToken()) return;
    if (this.isUploading || !this.orderId || !this.additionalFiles.length) return;

    this.isUploading = true;
    const files = [...this.additionalFiles];
    // Для каждого файла передаём соответствующий тип документа.
    const documentTypes = files.map(() => Number(this.additionalDocumentType));

    this.orderService.addDocuments(this.orderId, files, documentTypes).subscribe({
      next: () => {
        alert('Файлы успешно добавлены к заявке!');
        this.additionalFiles = [];
        this.additionalFileError = '';
        this.isUploading = false;
        this.loadOrderDetails();
      },
      error: (err) => {
        console.error('Ошибка добавления документов', err);
        alert('Не удалось добавить файлы. Попробуйте ещё раз.');
        this.isUploading = false;
      }
    });
  }

  activate(): void {
    if (!confirm('Вы уверены, что хотите разблокировать заявку?')) return;
    this.orderService.activateOrder(this.orderId).subscribe({
      next: () => {
        alert('Заявка разблокирована');
        this.loadOrderDetails();
      },
      error: (err) => console.error('Ошибка активации', err)
    });
  }

  deactivate(): void {
    if (!confirm('Вы уверены, что хотите ЗАБЛОКИРОВАТЬ заявку?')) return;
    this.orderService.deactivateOrder(this.orderId).subscribe({
      next: () => {
        alert('Заявка заблокирована');
        this.loadOrderDetails();
      },
      error: (err) => console.error('Ошибка деактивации', err)
    });
  }

  getFullName(): string {
    if (!this.order?.userInstance) return '';

    const u = this.order.userInstance;
    const parts = [u.lastName, u.firstName, u.middleName]
      .filter(part => part != null && part !== '')
      .join(' ');

    return parts;
  }

  getEmail(): string {
    if (!this.order?.userInstance) return '';
    const u = this.order.userInstance;
    return `${u.email}`;
  }

  getPhone(): string {
    if (!this.order?.userInstance) return '';
    const u = this.order.userInstance;
    return `${u.phoneNumber}`;
  }

}
