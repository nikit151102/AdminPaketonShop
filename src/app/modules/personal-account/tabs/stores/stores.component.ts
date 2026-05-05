import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime, distinctUntilChanged, takeUntil, catchError, finalize, of, forkJoin } from 'rxjs';
import { environment } from '../../../../../environment';

// Интерфейсы
interface ProductPlace {
  id: string;
  isDeleted: boolean;
  shortName: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  productPlaceType: number;
  getInstructions: string[];
  advantageList: string[];
  address?: Address;
  partner?: Partner;
  storeSchedule?: StoreSchedule;
  imageInstanceLinks: string[];
  imageInstances: ImageInstance[];
}

interface Address {
  id: string;
  isDeleted: boolean;
  country?: string;
  region: string;
  area: string;
  city: string;
  street: string;
  house: string;
  housing: string;
  floorNumber: string;
  office: string;
  postIndex: string;
  latitude: number;
  longitude: number;
  system: string;
  transportCompanyType: number;
}

interface CreateAddressDto {
  country?: string;
  region: string;
  area: string;
  city: string;
  street: string;
  house: string;
  housing: string;
  floorNumber: string;
  office: string;
  postIndex: string;
  latitude: number;
  longitude: number;
  system: string;
  transportCompanyType: number;
}

interface UpdateAddressDto {
  id: string;
  idFrom1C?: string;
  updaterId: string;
  removeOldImages?: boolean;
  region: string;
  area: string;
  city: string;
  street: string;
  house: string;
  housing: string;
  floorNumber: string;
  office: string;
  postIndex: string;
  latitude: number;
  longitude: number;
  system: string;
  transportCompanyType: number;
}

interface Partner {
  id: string;
  isDeleted: boolean;
  shortName: string;
  fullName: string;
  inn: string;
  ogrn: string;
  email: string;
  registerDateTime: string;
  typeOfActivity: string;
}

interface StoreSchedule {
  id: string;
  isDeleted: boolean;
  storeId: string;
  workingHours: WorkingHour[];
  exceptionDays: ExceptionDay[];
}

interface WorkingHour {
  id: string;
  isDeleted: boolean;
  dateTime: string;
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
}

interface ExceptionDay {
  id: string;
  isDeleted: boolean;
  date: string;
  isClosed: boolean;
  openTime: string;
  closeTime: string;
}

interface ImageInstance {
  id: string;
  imageType: number;
  fileInfoId: string;
  resolutionWidth: number;
  resolutionHeight: number;
  url?: string;
}

interface CreateProductPlaceDto {
  shortName: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  productPlaceType: number;
  addressId?: string;
  partnerId?: string;
  getInstructions: string[];
  advantageList: string[];
}

interface UpdateProductPlaceDto {
  id: string;
  idFrom1C?: string;
  updaterId: string;
  removeOldImages: boolean;
  shortName: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  productPlaceType: number;
  addressId?: string;
  partnerId?: string;
  getInstructions: string[];
  advantageList: string[];
  imageInstances: string[];
}

interface FilterRequest {
  filters: any[];
  sorts: any[];
  page: number;
  pageSize: number;
}

interface ApiResponse<T> {
  message: string;
  status: number;
  data: T;
  pageCount?: number;
  totalCount?: number;
  page?: number;
  pageSize?: number;
  breadCrumbs?: any[];
}

@Component({
  selector: 'app-stores',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './stores.component.html',
  styleUrls: ['./stores.component.scss']
})
export class StoresComponent implements OnInit {
  @ViewChild('fileInput') fileInput!: ElementRef;
  @ViewChild('addressFileInput') addressFileInput!: ElementRef;

  // Основные данные
  stores: ProductPlace[] = [];
  filteredStores: ProductPlace[] = [];
  selectedStore: ProductPlace | null = null;
  selectedAddress: Address | null = null;

  // Статистика
  stats = {
    total: 0,
    active: 0,
    deleted: 0,
    withAddress: 0,
    withPartner: 0
  };

  // Типы магазинов
  storeTypes = [
    { value: 0, label: 'Розничный магазин', icon: 'store' },
    { value: 1, label: 'Пункт выдачи', icon: 'package' },
    { value: 2, label: 'Склад', icon: 'warehouse' },
    { value: 3, label: 'Аптека', icon: 'pharmacy' },
    { value: 4, label: 'Магазин партнера', icon: 'handshake' }
  ];

  // Состояния
  isLoading = false;
  isCreating = false;
  isEditing = false;
  isEditingAddress = false;
  showDeleteConfirm = false;
  showAddressModal = false;
  showPartnerModal = false;
  showScheduleModal = false;
  showImagePreview = false;
  isShowQuickView = false;
  showModal = false;

  // Поиск и фильтрация
  searchQuery = '';

  // Пагинация
  currentPage = 1;
  itemsPerPage = 12;
  totalPages = 1;
  Math = Math;

  // Форма создания/редактирования
  formData: any = {
    id: '',
    updaterId: '',
    removeOldImages: false,
    shortName: '',
    fullName: '',
    email: '',
    phoneNumber: '',
    productPlaceType: 0,
    addressId: undefined,
    partnerId: undefined,
    getInstructions: [],
    advantageList: [],
    imageInstances: []
  };

  // Форма адреса
  addressForm: CreateAddressDto = {
    country: 'Россия',
    region: '',
    area: '',
    city: '',
    street: '',
    house: '',
    housing: '',
    floorNumber: '',
    office: '',
    postIndex: '',
    latitude: 0,
    longitude: 0,
    system: 'yandex',
    transportCompanyType: 0
  };

  // Списки
  getInstructions: string[] = [];
  advantageList: string[] = [];
  newGetInstruction = '';
  newAdvantage = '';

  // Изображения
  selectedFiles: { file: File; preview: string }[] = [];
  imagesToDelete: string[] = [];

  // Ошибки
  errors: any = {};

  // Быстрый просмотр
  quickViewData: { store?: ProductPlace } = {};

  // Поиск
  private searchSubject = new Subject<string>();
  private destroy$ = new Subject<void>();

  constructor(private http: HttpClient) { }

  ngOnInit(): void {
    this.loadStores();

    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntil(this.destroy$)
    ).subscribe(query => {
      this.filterStores(query);
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // Загрузка магазинов
  loadStores(): void {
    this.isLoading = true;

    const filterRequest: FilterRequest = {
      filters: [],
      sorts: [],
      page: 0,
      pageSize: 100
    };

    this.http.post<ApiResponse<ProductPlace[]>>(`${environment.production}/api/Entities/ProductPlace/Filter`, filterRequest)
      .pipe(
        catchError(error => {
          console.error('Ошибка загрузки магазинов:', error);
          return of({} as ApiResponse<ProductPlace[]>);
        }),
        finalize(() => this.isLoading = false)
      )
      .subscribe((response: any) => {
        if (response && response.data) {
          this.stores = response.data;
          this.filteredStores = [...this.stores];
          this.calculateStats();
          this.updatePagination();
        }
      });
  }

  // Загрузка деталей магазина
  loadStoreDetails(id: string): Promise<ProductPlace> {
    return new Promise((resolve, reject) => {
      this.http.get<ApiResponse<ProductPlace>>(`${environment.production}/api/Entities/ProductPlace/${id}`)
        .subscribe({
          next: (response) => {
            if (response.data) {
              const index = this.stores.findIndex(s => s.id === id);
              if (index !== -1) {
                this.stores[index] = response.data;
              }
              if (this.selectedStore?.id === id) {
                this.selectedStore = response.data;
              }
              resolve(response.data);
            } else {
              reject('No data');
            }
          },
          error: (error) => {
            console.error('Ошибка загрузки деталей:', error);
            reject(error);
          }
        });
    });
  }

  // Расчет статистики
  calculateStats(): void {
    this.stats.total = this.stores.length;
    this.stats.active = this.stores.filter(s => !s.isDeleted).length;
    this.stats.deleted = this.stores.filter(s => s.isDeleted).length;
    this.stats.withAddress = this.stores.filter(s => s.address).length;
    this.stats.withPartner = this.stores.filter(s => s.partner).length;
  }

  // Выбор магазина
  selectStore(store: ProductPlace): void {
    this.selectedStore = store;
    this.loadStoreDetails(store.id);
  }

  // ==================== УПРАВЛЕНИЕ АДРЕСАМИ ====================
  
  // Открыть модальное окно адреса
  openAddressModal(): void {
    if (this.isEditing && this.selectedStore?.address) {
      // Редактирование существующего адреса
      this.isEditingAddress = true;
      this.addressForm = {
        country: this.selectedStore.address.country || 'Россия',
        region: this.selectedStore.address.region || '',
        area: this.selectedStore.address.area || '',
        city: this.selectedStore.address.city || '',
        street: this.selectedStore.address.street || '',
        house: this.selectedStore.address.house || '',
        housing: this.selectedStore.address.housing || '',
        floorNumber: this.selectedStore.address.floorNumber || '',
        office: this.selectedStore.address.office || '',
        postIndex: this.selectedStore.address.postIndex || '',
        latitude: this.selectedStore.address.latitude || 0,
        longitude: this.selectedStore.address.longitude || 0,
        system: this.selectedStore.address.system || 'yandex',
        transportCompanyType: this.selectedStore.address.transportCompanyType || 0
      };
    } else {
      // Создание нового адреса
      this.isEditingAddress = false;
      this.addressForm = {
        country: 'Россия',
        region: '',
        area: '',
        city: '',
        street: '',
        house: '',
        housing: '',
        floorNumber: '',
        office: '',
        postIndex: '',
        latitude: 0,
        longitude: 0,
        system: 'yandex',
        transportCompanyType: 0
      };
    }
    this.showAddressModal = true;
  }

  // Сохранить адрес
  saveAddress(): void {
    if (!this.validateAddressForm()) return;

    this.isLoading = true;

    if (this.isEditingAddress && this.selectedStore?.address?.id) {
      // Обновление существующего адреса
      const updateDto: UpdateAddressDto = {
        id: this.selectedStore.address.id,
        updaterId: this.selectedStore.id,
        region: this.addressForm.region,
        area: this.addressForm.area,
        city: this.addressForm.city,
        street: this.addressForm.street,
        house: this.addressForm.house,
        housing: this.addressForm.housing,
        floorNumber: this.addressForm.floorNumber,
        office: this.addressForm.office,
        postIndex: this.addressForm.postIndex,
        latitude: this.addressForm.latitude,
        longitude: this.addressForm.longitude,
        system: this.addressForm.system,
        transportCompanyType: this.addressForm.transportCompanyType
      };

      this.http.put<ApiResponse<Address>>(`${environment.production}/api/Entities/Address/${this.selectedStore.address.id}`, updateDto)
        .pipe(finalize(() => this.isLoading = false))
        .subscribe({
          next: (response) => {
            if (response.data) {
              this.showAddressModal = false;
              // Обновляем данные магазина
              if (this.selectedStore) {
                this.loadStoreDetails(this.selectedStore.id);
              }
            }
          },
          error: (error) => {
            console.error('Ошибка обновления адреса:', error);
          }
        });
    } else {
      // Создание нового адреса
      this.http.post<ApiResponse<Address>>(`${environment.production}/api/Entities/Address`, this.addressForm)
        .pipe(finalize(() => this.isLoading = false))
        .subscribe({
          next: (response) => {
            if (response.data) {
              this.formData.addressId = response.data.id;
              this.showAddressModal = false;
            }
          },
          error: (error) => {
            console.error('Ошибка создания адреса:', error);
          }
        });
    }
  }

  // Валидация формы адреса
  validateAddressForm(): boolean {
    this.errors = {};

    if (!this.addressForm.region?.trim()) {
      this.errors.region = 'Регион обязателен';
    }
    if (!this.addressForm.city?.trim()) {
      this.errors.city = 'Город обязателен';
    }
    if (!this.addressForm.street?.trim()) {
      this.errors.street = 'Улица обязательна';
    }
    if (!this.addressForm.house?.trim()) {
      this.errors.house = 'Дом обязателен';
    }

    return Object.keys(this.errors).length === 0;
  }

  // ==================== УПРАВЛЕНИЕ МАГАЗИНАМИ ====================

  // Создание магазина
  startCreate(): void {
    this.resetForm();
    this.isCreating = true;
    this.isEditing = false;
    this.selectedStore = null;
  }

  // Редактирование магазина
  startEdit(store: ProductPlace): void {
    this.selectedStore = store;
    this.formData = {
      id: store.id,
      updaterId: store.id,
      removeOldImages: false,
      shortName: store.shortName,
      fullName: store.fullName,
      email: store.email || '',
      phoneNumber: store.phoneNumber || '',
      productPlaceType: store.productPlaceType,
      addressId: store.address?.id,
      partnerId: store.partner?.id,
      getInstructions: store.getInstructions || [],
      advantageList: store.advantageList || [],
      imageInstances: store.imageInstanceLinks || []
    };
    this.getInstructions = [...(store.getInstructions || [])];
    this.advantageList = [...(store.advantageList || [])];
    this.isEditing = true;
    this.isCreating = false;
    this.showModal = true;
  }

  // Отмена
  cancelEdit(): void {
    this.isCreating = false;
    this.isEditing = false;
    this.showModal = false;
    this.showAddressModal = false;
    this.selectedFiles = [];
    this.imagesToDelete = [];
    this.selectedStore = null;
    this.resetForm();
  }

  // Валидация формы
  validateForm(): boolean {
    this.errors = {};

    if (!this.formData.shortName?.trim()) {
      this.errors.shortName = 'Короткое название обязательно';
    }

    if (!this.formData.fullName?.trim()) {
      this.errors.fullName = 'Полное название обязательно';
    }

    if (this.formData.email && !this.isValidEmail(this.formData.email)) {
      this.errors.email = 'Некорректный email';
    }

    if (this.formData.phoneNumber && !this.isValidPhone(this.formData.phoneNumber)) {
      this.errors.phoneNumber = 'Некорректный телефон';
    }

    return Object.keys(this.errors).length === 0;
  }

  isValidEmail(email: string): boolean {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  }

  isValidPhone(phone: string): boolean {
    const re = /^[\d\s\-+()]+$/;
    return re.test(phone);
  }

  // Создание магазина
  createStore(): void {
    if (!this.validateForm()) return;

    this.isLoading = true;
    const payload: CreateProductPlaceDto = {
      shortName: this.formData.shortName,
      fullName: this.formData.fullName,
      email: this.formData.email,
      phoneNumber: this.formData.phoneNumber,
      productPlaceType: this.formData.productPlaceType,
      addressId: this.formData.addressId,
      partnerId: this.formData.partnerId,
      getInstructions: this.getInstructions.filter(i => i.trim()),
      advantageList: this.advantageList.filter(a => a.trim())
    };

    this.http.post<ApiResponse<ProductPlace>>(`${environment.production}/api/Entities/ProductPlace`, payload)
      .pipe(finalize(() => this.isLoading = false))
      .subscribe({
        next: (response) => {
          if (response.data) {
            if (this.selectedFiles.length > 0) {
              this.uploadImages(response.data.id);
            } else {
              this.loadStores();
              this.cancelEdit();
            }
          }
        },
        error: (error) => {
          console.error('Ошибка создания:', error);
        }
      });
  }

  // Обновление магазина
  updateStore(): void {
    if (!this.validateForm()) return;

    this.isLoading = true;
    const payload: UpdateProductPlaceDto = {
      id: this.formData.id!,
      updaterId: this.formData.id!,
      removeOldImages: this.imagesToDelete.length > 0,
      shortName: this.formData.shortName,
      fullName: this.formData.fullName,
      email: this.formData.email,
      phoneNumber: this.formData.phoneNumber,
      productPlaceType: this.formData.productPlaceType,
      addressId: this.formData.addressId,
      partnerId: this.formData.partnerId,
      getInstructions: this.getInstructions.filter(i => i.trim()),
      advantageList: this.advantageList.filter(a => a.trim()),
      imageInstances: this.formData.imageInstances.filter((img: string) => !this.imagesToDelete.includes(img))
    };

    this.http.put<ApiResponse<ProductPlace>>(`${environment.production}/api/Entities/ProductPlace/${this.formData.id}`, payload)
      .pipe(finalize(() => this.isLoading = false))
      .subscribe({
        next: (response) => {
          if (this.selectedFiles.length > 0) {
            this.uploadImages(response.data.id);
          } else {
            this.loadStores();
            if (this.selectedStore?.id === this.formData.id) {
              this.loadStoreDetails(this.formData.id!);
            }
            this.cancelEdit();
          }
        },
        error: (error) => {
          console.error('Ошибка обновления:', error);
        }
      });
  }

  // Загрузка изображений
  uploadImages(id: string): void {
    const formData = new FormData();

    this.selectedFiles.forEach(file => {
      formData.append('ImageInstances', file.file);
    });
    formData.append('Id', id);
    
    this.http.put<any>(`${environment.production}/api/Entities/ProductPlace/UpdateImages/${id}`, formData)
      .subscribe({
        next: () => {
          this.loadStores();
          if (this.selectedStore?.id === id) {
            this.loadStoreDetails(id);
          }
          this.selectedFiles = [];
          this.cancelEdit();
        },
        error: (error) => {
          console.error('Ошибка загрузки изображений:', error);
        }
      });
  }

  // Удаление магазина
  deleteStore(): void {
    if (!this.selectedStore) return;

    this.isLoading = true;
    this.http.delete(`${environment.production}/api/Entities/ProductPlace/${this.selectedStore.id}`)
      .pipe(finalize(() => {
        this.isLoading = false;
        this.showDeleteConfirm = false;
      }))
      .subscribe({
        next: () => {
          this.loadStores();
          this.selectedStore = null;
        },
        error: (error) => {
          console.error('Ошибка удаления:', error);
        }
      });
  }

  // Удаление изображения
  deleteImage(imageId: string): void {
    if (!this.selectedStore) return;

    this.imagesToDelete.push(imageId);

    this.http.delete(`${environment.production}/api/Entities/ProductPlace/DeleteImages/${this.selectedStore.id}`, {
      body: [imageId]
    }).subscribe({
      next: () => {
        this.loadStoreDetails(this.selectedStore!.id);
      },
      error: (error) => {
        console.error('Ошибка удаления изображения:', error);
      }
    });
  }

  // Добавление инструкции
  addGetInstruction(): void {
    if (this.newGetInstruction.trim()) {
      this.getInstructions.push(this.newGetInstruction.trim());
      this.newGetInstruction = '';
    }
  }

  removeGetInstruction(index: number): void {
    this.getInstructions.splice(index, 1);
  }

  addAdvantage(): void {
    if (this.newAdvantage.trim()) {
      this.advantageList.push(this.newAdvantage.trim());
      this.newAdvantage = '';
    }
  }

  removeAdvantage(index: number): void {
    this.advantageList.splice(index, 1);
  }

  // Выбор файлов
  onFileSelected(event: any): void {
    const files = Array.from(event.target.files) as File[];

    files.forEach(file => {
      if (!file.type.startsWith('image/')) return;

      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.selectedFiles.push({
          file,
          preview: e.target.result
        });
      };
      reader.readAsDataURL(file);
    });

    event.target.value = '';
  }

  removeFile(index: number): void {
    this.selectedFiles.splice(index, 1);
  }

  resetForm(): void {
    this.formData = {
      id: '',
      updaterId: '',
      removeOldImages: false,
      shortName: '',
      fullName: '',
      email: '',
      phoneNumber: '',
      productPlaceType: 0,
      addressId: undefined,
      partnerId: undefined,
      getInstructions: [],
      advantageList: [],
      imageInstances: []
    };
    this.getInstructions = [];
    this.advantageList = [];
    this.selectedFiles = [];
    this.imagesToDelete = [];
    this.errors = {};
  }

  // Поиск
  onSearchChange(): void {
    this.searchSubject.next(this.searchQuery);
  }

  filterStores(query: string): void {
    if (!query.trim()) {
      this.filteredStores = [...this.stores];
    } else {
      const searchLower = query.toLowerCase();
      this.filteredStores = this.stores.filter(store =>
        store.shortName.toLowerCase().includes(searchLower) ||
        store.fullName.toLowerCase().includes(searchLower) ||
        store.email?.toLowerCase().includes(searchLower) ||
        store.phoneNumber?.includes(searchLower) ||
        store.address?.city?.toLowerCase().includes(searchLower) ||
        store.address?.street?.toLowerCase().includes(searchLower)
      );
    }
    this.currentPage = 1;
    this.updatePagination();
  }

  // Получение типа магазина
  getStoreTypeLabel(type: number): string {
    const storeType = this.storeTypes.find(t => t.value === type);
    return storeType ? storeType.label : 'Неизвестно';
  }

  getStoreTypeIcon(type: number): string {
    const storeType = this.storeTypes.find(t => t.value === type);
    return storeType ? storeType.icon : 'store';
  }

  // Получение полного адреса
  getFullAddress(address?: Address): string {
    if (!address) return 'Адрес не указан';

    const parts = [
      address.country,
      address.region,
      address.area,
      address.city,
      address.street,
      address.house,
      address.housing ? `корп. ${address.housing}` : '',
      address.floorNumber ? `эт. ${address.floorNumber}` : '',
      address.office ? `оф. ${address.office}` : ''
    ].filter(p => p && p.trim());

    return parts.join(', ') || 'Адрес не указан';
  }

  // Получение URL изображения (заглушка - нужно заменить на реальный URL)
  getImageUrl(fileInfoId: string): string {
    // Здесь должен быть реальный URL для получения изображения
    // Например: `${environment.production}/api/Files/${fileInfoId}`
    return `https://placehold.co/300x200/337321/white?text=Store`;
  }

  // Пагинация
  updatePagination(): void {
    this.totalPages = Math.ceil(this.filteredStores.length / this.itemsPerPage);
    this.currentPage = Math.min(this.currentPage, this.totalPages || 1);
  }

  getCurrentPageStores(): ProductPlace[] {
    const start = (this.currentPage - 1) * this.itemsPerPage;
    return this.filteredStores.slice(start, start + this.itemsPerPage);
  }

  goToPage(page: any): void {
    if (typeof page === 'number' && page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }

  getPaginationPages(): (number | string)[] {
    const pages: (number | string)[] = [];
    const maxVisible = 5;

    if (this.totalPages <= maxVisible) {
      for (let i = 1; i <= this.totalPages; i++) pages.push(i);
    } else {
      if (this.currentPage <= 3) {
        for (let i = 1; i <= 4; i++) pages.push(i);
        pages.push('...');
        pages.push(this.totalPages);
      } else if (this.currentPage >= this.totalPages - 2) {
        pages.push(1);
        pages.push('...');
        for (let i = this.totalPages - 3; i <= this.totalPages; i++) pages.push(i);
      } else {
        pages.push(1);
        pages.push('...');
        pages.push(this.currentPage - 1);
        pages.push(this.currentPage);
        pages.push(this.currentPage + 1);
        pages.push('...');
        pages.push(this.totalPages);
      }
    }

    return pages;
  }

  // Быстрый просмотр
  showQuickView(store: ProductPlace): void {
    this.loadStoreDetails(store.id).then(detailedStore => {
      this.quickViewData = { store: detailedStore };
      this.isShowQuickView = true;
    }).catch(() => {
      this.quickViewData = { store };
      this.isShowQuickView = true;
    });
  }


  // Экспорт данных
  exportData(): void {
    const data = this.filteredStores.map(store => ({
      'Название': store.shortName,
      'Полное название': store.fullName,
      'Тип': this.getStoreTypeLabel(store.productPlaceType),
      'Телефон': store.phoneNumber || '-',
      'Email': store.email || '-',
      'Адрес': this.getFullAddress(store.address),
      'Статус': store.isDeleted ? 'Удален' : 'Активен'
    }));

    if (data.length === 0) {
      return;
    }

    const headers = Object.keys(data[0]).join(';');
    const rows = data.map(obj => Object.values(obj).map(val => `"${val}"`).join(';'));
    const csv = [headers, ...rows].join('\n');

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stores_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

}