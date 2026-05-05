// products.component.ts
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, ElementRef, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Subject, debounceTime, distinctUntilChanged, takeUntil, catchError, finalize, of, forkJoin } from 'rxjs';
import { environment } from '../../../../../environment';

// Интерфейсы
interface ProductInstance {
  id: string;
  isDeleted: boolean;
  createDateTime: string;
  changeDateTime: string;
  idFrom1C?: string;
  codeFrom1c?: string;
  nameFrom1C?: string;
  article: string;
  shortName: string;
  fullName: string;
  manufacturer?: string;
  description?: string;
  viewPriceSale?: number;
  viewPrice?: number;
  retailPrice: number;
  retailPriceDest?: number;
  wholesalePrice?: number;
  wholesalePriceDest?: number;
  packCount?: number;
  h1Title?: string;
  keywords?: string;
  grossWeight?: number;
  height?: number;
  width?: number;
  depth?: number;
  mainProductCategoryId?: string;
  productImageLinks: string[];
  isFavorite?: boolean;
  isComparing?: boolean;
  countInActiveBasket?: number;
  measurementUnit?: MeasurementUnit;
  saleType?: SaleType;
  remains: Remain[];
  productProperties: ProductProperty[];
  imageInstances: ImageInstance[];
  productCategories: ProductCategory[];
  productNiches?: any[];
  productKeyNames?: ProductKeyName[];
  priceChangeHistory?: any[];
}

interface MeasurementUnit {
  id: string;
  isDeleted: boolean;
  code: number;
  name: string;
  shortName: string;
  coef: number;
  numerator: number;
  denominator: number;
  code1c: string;
  internationalCode: string;
}

interface SaleType {
  id: string;
  code: number;
  fullName: string;
  shortName: string;
}

interface Remain {
  id: string;
  count: number;
  productInstanceId: string;
  productInstanceName: string;
  productPlaceId: string;
  productPlaceName: string;
}

interface ProductProperty {
  id: string;
  isDeleted: boolean;
  value: string;
  rate: number;
  productPropertyId: string;
  productInstanceId: string;
  propertyName: string;
  measurementUnitName: string;
  filterType: number;
}

interface ImageInstance {
  id: string;
  imageType: number;
  fileInfoId: string;
  resolutionWidth: number;
  resolutionHeight: number;
  url?: string;
}

interface ProductCategory {
  id: string;
  name: string;
  shortName: string;
  imageInstanceLink?: string;
  backgroundImageLink?: string;
  productCount?: number;
  viewType?: number;
}

interface ProductKeyName {
  id: string;
  isDeleted: boolean;
  keyValue: string;
}

interface CreateProductDto {
  article: string;
  shortName: string;
  fullName: string;
  description: string;
  retailPrice: number;
  retailPriceDest: number;
  wholesalePrice: number;
  wholesalePriceDest: number;
  measurementUnitId?: string;
  saleTypeId?: string;
  productProperties: string[];
  imageInstances: ImageInstanceInput[];
  productCategories: string[];
  productKeyNames: string[];
}

interface ImageInstanceInput {
  imageType: number;
  fileInfoId: string;
  resolutionWidth: number;
  resolutionHeight: number;
}

interface UpdateProductDto {
  id: string;
  idFrom1C?: string;
  updaterId: string;
  removeOldImages: boolean;
  article: string;
  shortName: string;
  fullName: string;
  description: string;
  retailPrice: number;
  retailPriceDest: number;
  wholesalePrice: number;
  wholesalePriceDest: number;
  measurementUnitId?: string;
  saleTypeId?: string;
  remainsId?: string;
  createDateTime?: string;
  changeDateTime?: string;
  productProperties: string[];
  imageInstances: string[];
  productCategories: string[];
  productKeyNames: string[];
}

interface FilterRequest {
  filters: Filter[];
  sorts: Sort[];
  storeIds?: string[];
  page: number;
  pageSize: number;
}

interface Filter {
  field: string;
  values: string[];
  type: number;
}

interface Sort {
  field: string;
  direction: 'asc' | 'desc';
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
  selector: 'app-products',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './products.component.html',
  styleUrls: ['./products.component.scss']
})
export class ProductsComponent implements OnInit, OnDestroy {
  @ViewChild('fileInput') fileInput!: ElementRef;
  @ViewChild('imageUpload') imageUpload!: ElementRef;

  // Данные
  products: ProductInstance[] = [];
  filteredProducts: ProductInstance[] = [];
  selectedProduct: ProductInstance | null = null;
  categories: ProductCategory[] = [];
  measurementUnits: MeasurementUnit[] = [];
  saleTypes: SaleType[] = [];
  keyNames: ProductKeyName[] = [];

  // Состояния
  isLoading = false;
  isCreating = false;
  isEditing = false;
  isViewingDetails = false;
  showDeleteConfirm = false;
  isUploadingImage = false;
  showKeyNameModal = false;
  showCategoryModal = false;

  // Пагинация и поиск
  searchQuery = '';
  currentPage = 0;
  pageSize = 50;
  totalPages = 0;
  totalProducts = 0;

  // Фильтры
  selectedCategoryId: string = '';
  selectedMeasurementUnitId: string = '';
  priceMin: number = 0;
  priceMax: number = 100000;
  sortField = 'fullName';
  sortDirection: 'asc' | 'desc' = 'asc';
  showFilters = false;

  // Формы
  newProduct: CreateProductDto = {
    article: '',
    shortName: '',
    fullName: '',
    description: '',
    retailPrice: 0,
    retailPriceDest: 0,
    wholesalePrice: 0,
    wholesalePriceDest: 0,
    measurementUnitId: '',
    saleTypeId: '',
    productProperties: [],
    imageInstances: [],
    productCategories: [],
    productKeyNames: []
  };

  editProduct: UpdateProductDto = {
    id: '',
    updaterId: '',
    removeOldImages: false,
    article: '',
    shortName: '',
    fullName: '',
    description: '',
    retailPrice: 0,
    retailPriceDest: 0,
    wholesalePrice: 0,
    wholesalePriceDest: 0,
    measurementUnitId: '',
    saleTypeId: '',
    productProperties: [],
    imageInstances: [],
    productCategories: [],
    productKeyNames: []
  };

  // Загружаемые изображения
  uploadedImages: { id: string; url: string; file?: File; preview?: string }[] = [];
  imagesToDelete: string[] = [];

  // Свойства товара
  productProperties: { key: string; value: string; propertyId?: string }[] = [];

  // Ключевые слова
  newKeyName: string = '';
  selectedKeyNames: string[] = [];

  // Выбранные категории
  selectedCategories: string[] = [];

  // Выбранные товары для массовых действий
  selectedProducts: string[] = [];
  bulkAction: string = '';

  // Режим отображения
  viewMode: 'grid' | 'list' = 'grid';

  // Поиск с debounce
  private searchSubject = new Subject<string>();
  private destroy$ = new Subject<void>();

  constructor(private http: HttpClient) { }

  ngOnInit(): void {
    this.loadProducts();
    this.loadCategories();
    this.loadMeasurementUnits();
    this.loadSaleTypes();
    this.loadKeyNames();

    this.searchSubject.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      takeUntil(this.destroy$)
    ).subscribe(query => {
      this.searchQuery = query;
      this.currentPage = 0;
      this.loadProducts();
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ==================== ЗАГРУЗКА ДАННЫХ ====================

  loadProducts(): void {
    this.isLoading = true;

    const filters: Filter[] = [];

    if (this.searchQuery) {
      filters.push({
        field: 'searchQuery',
        values: [this.searchQuery],
        type: 0
      });
    }

    if (this.selectedCategoryId) {
      filters.push({
        field: 'categoryId',
        values: [this.selectedCategoryId],
        type: 0
      });
    }

    if (this.selectedMeasurementUnitId) {
      filters.push({
        field: 'measurementUnitId',
        values: [this.selectedMeasurementUnitId],
        type: 0
      });
    }

    if (this.priceMin > 0) {
      filters.push({
        field: 'priceMin',
        values: [this.priceMin.toString()],
        type: 0
      });
    }

    if (this.priceMax < 100000) {
      filters.push({
        field: 'priceMax',
        values: [this.priceMax.toString()],
        type: 0
      });
    }

    const sorts: Sort[] = [{
      field: this.sortField,
      direction: this.sortDirection
    }];

    const request: FilterRequest = {
      filters,
      sorts,
      page: this.currentPage,
      pageSize: this.pageSize
    };

    this.http.post<ApiResponse<ProductInstance[]>>(`${environment.production}/api/Entities/ProductInstance/Filter`, request)
      .pipe(
        catchError(error => {
          console.error('Ошибка загрузки товаров:', error);
          this.showNotification('Ошибка загрузки товаров', 'error');
          return of({} as ApiResponse<ProductInstance[]>);
        }),
        finalize(() => this.isLoading = false)
      )
      .subscribe((response: any) => {
        if (response && response.data) {
          this.products = response.data;
          this.filteredProducts = [...this.products];
          this.totalPages = response.pageCount || 0;
          this.totalProducts = response.totalCount || 0;
        }
      });
  }

  loadCategories(): void {
    this.http.post<ApiResponse<ProductCategory[]>>(`${environment.production}/api/Entities/ProductCategory/Filter`, {
      filters: [],
      sorts: [],
      page: 0,
      pageSize: 100
    }).subscribe({
      next: (response: any) => {
        this.categories = response.data || [];
      },
      error: (error) => {
        console.error('Ошибка загрузки категорий:', error);
      }
    });
  }

  loadMeasurementUnits(): void {
    this.http.post<ApiResponse<MeasurementUnit[]>>(`${environment.production}/api/Entities/MeasurementUnit/Filter`, {
      filters: [],
      sorts: [],
      page: 0,
      pageSize: 100
    }).subscribe({
      next: (response: any) => {
        this.measurementUnits = response.data || [];
      },
      error: (error) => {
        console.error('Ошибка загрузки единиц измерения:', error);
      }
    });
  }

  loadSaleTypes(): void {
    this.http.post<ApiResponse<SaleType[]>>(`${environment.production}/api/Entities/SaleType/Filter`, {
      filters: [],
      sorts: [],
      page: 0,
      pageSize: 100
    }).subscribe({
      next: (response: any) => {
        this.saleTypes = response.data || [];
      },
      error: (error) => {
        console.error('Ошибка загрузки типов продаж:', error);
      }
    });
  }

  loadKeyNames(): void {
    this.http.post<ApiResponse<ProductKeyName[]>>(`${environment.production}/api/Entities/ProductKeyName/Filter`, {
      filters: [],
      sorts: [],
      page: 0,
      pageSize: 100
    }).subscribe({
      next: (response: any) => {
        this.keyNames = response.data || [];
      },
      error: (error) => {
        console.error('Ошибка загрузки ключевых слов:', error);
      }
    });
  }

  loadProductDetails(id: string): Promise<ProductInstance> {
    return new Promise((resolve, reject) => {
      this.http.get<ApiResponse<ProductInstance>>(`${environment.production}/api/Entities/ProductInstance/${id}`)
        .subscribe({
          next: (response) => {
            if (response.data) {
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

  // ==================== ПОИСК И ФИЛЬТРАЦИЯ ====================

  onSearchChange(query: string): void {
    this.searchSubject.next(query);
  }

  applyFilters(): void {
    this.currentPage = 0;
    this.loadProducts();
  }

  clearFilters(): void {
    this.searchQuery = '';
    this.selectedCategoryId = '';
    this.selectedMeasurementUnitId = '';
    this.priceMin = 0;
    this.priceMax = 100000;
    this.currentPage = 0;
    this.loadProducts();
  }

  sortBy(field: string): void {
    if (this.sortField === field) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortField = field;
      this.sortDirection = 'asc';
    }
    this.loadProducts();
  }

  toggleFilters(): void {
    this.showFilters = !this.showFilters;
  }

  // ==================== УПРАВЛЕНИЕ ТОВАРАМИ ====================

  selectProduct(product: ProductInstance): void {
    console.log('product', product)
    this.loadProductDetails(product.id).then(detailedProduct => {
      this.selectedProduct = detailedProduct;
      console.log('selectedProduct', this.selectedProduct)
      this.isViewingDetails = true;
    }).catch(() => {
      this.selectedProduct = product;
      this.isViewingDetails = true;
    });
  }

  closeDetails(): void {
    this.isViewingDetails = false;
    this.selectedProduct = null;
  }

  startCreate(): void {
    this.isCreating = true;
    this.resetForms();
  }

  startEdit(product: ProductInstance): void {
    this.selectedProduct = product;
    this.isEditing = true;

    this.editProduct = {
      id: product.id,
      updaterId: product.id,
      removeOldImages: false,
      article: product.article,
      shortName: product.shortName || product.fullName.substring(0, 50),
      fullName: product.fullName,
      description: product.description || '',
      retailPrice: product.retailPrice,
      retailPriceDest: product.retailPriceDest || product.retailPrice,
      wholesalePrice: product.wholesalePrice || product.retailPrice * 0.8,
      wholesalePriceDest: product.wholesalePriceDest || product.retailPrice * 0.8,
      measurementUnitId: product.measurementUnit?.id,
      saleTypeId: product.saleType?.id,
      productProperties: [],
      imageInstances: product.imageInstances?.map(img => img.id) || [],
      productCategories: product.productCategories?.map(cat => cat.id) || [],
      productKeyNames: product.productKeyNames?.map(key => key.id) || []
    };

    this.selectedCategories = [...this.editProduct.productCategories];
    this.selectedKeyNames = [...this.editProduct.productKeyNames];

    // Конвертируем свойства
    this.productProperties = (product.productProperties || []).map(prop => ({
      key: prop.propertyName,
      value: prop.value,
      propertyId: prop.id
    }));

    if (this.productProperties.length === 0) {
      this.productProperties = [{ key: '', value: '' }];
    }

    // Загружаем изображения
    this.uploadedImages = (product.imageInstances || []).map(img => ({
      id: img.id,
      url: this.getImageUrl(img.fileInfoId),
      file: undefined
    }));
  }

  cancelCreate(): void {
    this.isCreating = false;
    this.resetForms();
  }

  cancelEdit(): void {
    this.isEditing = false;
    this.resetForms();
  }

  resetForms(): void {
    this.newProduct = {
      article: '',
      shortName: '',
      fullName: '',
      description: '',
      retailPrice: 0,
      retailPriceDest: 0,
      wholesalePrice: 0,
      wholesalePriceDest: 0,
      measurementUnitId: '',
      saleTypeId: '',
      productProperties: [],
      imageInstances: [],
      productCategories: [],
      productKeyNames: []
    };

    this.editProduct = {
      id: '',
      updaterId: '',
      removeOldImages: false,
      article: '',
      shortName: '',
      fullName: '',
      description: '',
      retailPrice: 0,
      retailPriceDest: 0,
      wholesalePrice: 0,
      wholesalePriceDest: 0,
      measurementUnitId: '',
      saleTypeId: '',
      productProperties: [],
      imageInstances: [],
      productCategories: [],
      productKeyNames: []
    };

    this.uploadedImages = [];
    this.imagesToDelete = [];
    this.productProperties = [{ key: '', value: '' }];
    this.selectedCategories = [];
    this.selectedKeyNames = [];
    this.selectedProduct = null;
  }

  validateProduct(product: any): boolean {
    if (!product.article?.trim()) {
      this.showNotification('Артикул обязателен', 'error');
      return false;
    }

    if (!product.fullName?.trim()) {
      this.showNotification('Название товара обязательно', 'error');
      return false;
    }

    if (product.retailPrice <= 0) {
      this.showNotification('Цена должна быть больше 0', 'error');
      return false;
    }

    return true;
  }

  createProduct(): void {
    if (!this.validateProduct(this.newProduct)) return;

    this.isLoading = true;

    // Подготавливаем свойства
    const propertyIds: string[] = [];
    for (const prop of this.productProperties) {
      if (prop.key && prop.value) {
        propertyIds.push(prop.propertyId || '');
      }
    }

    const payload: any = {
      article: this.newProduct.article,
      shortName: this.newProduct.shortName || this.newProduct.fullName.substring(0, 50),
      fullName: this.newProduct.fullName,
      description: this.newProduct.description,
      retailPrice: this.newProduct.retailPrice,
      retailPriceDest: this.newProduct.retailPriceDest || this.newProduct.retailPrice,
      wholesalePrice: this.newProduct.wholesalePrice || this.newProduct.retailPrice * 0.8,
      wholesalePriceDest: this.newProduct.wholesalePriceDest || this.newProduct.retailPrice * 0.8,
      // imageInstances: this.uploadedImages.map(img => ({
      //   imageType: 0,
      //   fileInfoId: img.id,
      //   resolutionWidth: 800,
      //   resolutionHeight: 600
      // })),
      productCategories: this.selectedCategories,
      productKeyNames: this.selectedKeyNames
    };

    const validProperties = propertyIds.filter(prop => prop && prop.trim() !== '');
    if (validProperties.length > 0) {
      payload.productProperties = validProperties;
    }

    if (this.newProduct.measurementUnitId && this.newProduct.measurementUnitId.trim() !== '') {
      payload.measurementUnitId = this.newProduct.measurementUnitId;
    }

    if (this.newProduct.saleTypeId && this.newProduct.saleTypeId.trim() !== '') {
      payload.saleTypeId = this.newProduct.saleTypeId;
    }

    this.http.post<ApiResponse<ProductInstance>>(`${environment.production}/api/Entities/ProductInstance`, payload)
      .pipe(finalize(() => this.isLoading = false))
      .subscribe({
        next: (response) => {
          this.showNotification('Товар создан', 'success');
          this.loadProducts();
          this.cancelCreate();
        },
        error: (error) => {
          console.error('Ошибка создания:', error);
          this.showNotification(error.error?.message || 'Ошибка создания товара', 'error');
        }
      });
  }

  uploadNewImages(productId: string): void {
    const formData = new FormData();
    const newImages = this.uploadedImages.filter(img => img.file);

    newImages.forEach(img => {
      if (img.file) {
        formData.append('ImageInstances', img.file);
      }
    });
    formData.append('RemoveOldImages', 'false');

    this.http.put<any>(`${environment.production}/api/Entities/ProductInstance/UpdateImages/${productId}`, formData)
      .subscribe({
        next: () => {
          this.showNotification('Изображения загружены', 'success');
          this.loadProducts();
          this.cancelEdit();
        },
        error: (error) => {
          console.error('Ошибка загрузки изображений:', error);
          this.showNotification('Ошибка загрузки изображений', 'error');
        }
      });
  }

  deleteProduct(): void {
    if (!this.selectedProduct) return;

    this.isLoading = true;
    this.http.delete(`${environment.production}/api/Entities/ProductInstance/${this.selectedProduct.id}`)
      .pipe(finalize(() => {
        this.isLoading = false;
        this.showDeleteConfirm = false;
      }))
      .subscribe({
        next: () => {
          this.showNotification('Товар удален', 'success');
          this.loadProducts();
          this.closeDetails();
          this.selectedProduct = null;
        },
        error: (error) => {
          console.error('Ошибка удаления:', error);
          this.showNotification('Ошибка удаления товара', 'error');
        }
      });
  }

  get activeProductsCount(): number {
    return this.products?.filter(p => !p.isDeleted).length || 0;
  }

  // ==================== ИЗОБРАЖЕНИЯ ====================

  onImageUpload(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;

    const files = Array.from(input.files);

    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        this.showNotification('Пожалуйста, выберите изображение', 'error');
        continue;
      }

      if (file.size > 5 * 1024 * 1024) {
        this.showNotification('Файл не должен превышать 5MB', 'error');
        continue;
      }

      this.isUploadingImage = true;

      const uploadFormData = new FormData();
      uploadFormData.append('file', file);

      this.http.post<any>(`${environment.production}/api/Files/Upload`, uploadFormData)
        .subscribe({
          next: (response) => {
            const reader = new FileReader();
            reader.onload = (e: any) => {
              this.uploadedImages.push({
                id: response.id || response.data?.id,
                url: e.target.result,
                file: file,
                preview: e.target.result
              });
            };
            reader.readAsDataURL(file);
            this.isUploadingImage = false;
          },
          error: (error) => {
            console.error('Ошибка загрузки изображения:', error);
            this.showNotification('Ошибка загрузки изображения', 'error');
            this.isUploadingImage = false;
          }
        });
    }

    input.value = '';
  }

  removeImage(index: number): void {
    const image = this.uploadedImages[index];
    if (image.id && !image.file) {
      this.imagesToDelete.push(image.id);
    }
    this.uploadedImages.splice(index, 1);
  }



  getImageUrl(fileInfoId: string): string {
    return `${environment.production}/api/Files/${fileInfoId}`;
  }

  // ==================== СВОЙСТВА ТОВАРА ====================

  addProperty(): void {
    this.productProperties.push({ key: '', value: '' });
  }

  removeProperty(index: number): void {
    if (this.productProperties.length > 1) {
      this.productProperties.splice(index, 1);
    }
  }

  // ==================== КЛЮЧЕВЫЕ СЛОВА ====================

  openKeyNameModal(): void {
    this.newKeyName = '';
    this.showKeyNameModal = true;
  }

  createKeyName(): void {
    if (!this.newKeyName.trim()) {
      this.showNotification('Введите ключевое слово', 'error');
      return;
    }

    this.http.post<ApiResponse<ProductKeyName>>(`${environment.production}/api/Entities/ProductKeyName`, {
      keyValue: this.newKeyName.trim()
    }).subscribe({
      next: (response) => {
        this.showNotification('Ключевое слово создано', 'success');
        this.loadKeyNames();
        this.showKeyNameModal = false;
        this.selectedKeyNames.push(response.data.id);
      },
      error: (error) => {
        console.error('Ошибка создания:', error);
        this.showNotification('Ошибка создания ключевого слова', 'error');
      }
    });
  }

  toggleKeyName(keyId: string): void {
    const index = this.selectedKeyNames.indexOf(keyId);
    if (index > -1) {
      this.selectedKeyNames.splice(index, 1);
    } else {
      this.selectedKeyNames.push(keyId);
    }
  }

  // ==================== КАТЕГОРИИ ====================

  toggleCategory(categoryId: string): void {
    const index = this.selectedCategories.indexOf(categoryId);
    if (index > -1) {
      this.selectedCategories.splice(index, 1);
    } else {
      this.selectedCategories.push(categoryId);
    }
  }

  getCategoryName(categoryId: string): string {
    const category = this.categories.find(c => c.id === categoryId);
    return category?.name || '';
  }

  getMeasurementUnitName(unitId?: string): string {
    const unit = this.measurementUnits.find(u => u.id === unitId);
    return unit?.shortName || unit?.name || '';
  }

  // ==================== МАССОВЫЕ ДЕЙСТВИЯ ====================

  toggleProductSelection(productId: string): void {
    const index = this.selectedProducts.indexOf(productId);
    if (index > -1) {
      this.selectedProducts.splice(index, 1);
    } else {
      this.selectedProducts.push(productId);
    }
  }

  selectAllProducts(): void {
    if (this.selectedProducts.length === this.filteredProducts.length) {
      this.selectedProducts = [];
    } else {
      this.selectedProducts = this.filteredProducts.map(p => p.id);
    }
  }

  executeBulkAction(): void {
    if (!this.bulkAction || this.selectedProducts.length === 0) return;

    switch (this.bulkAction) {
      case 'delete':
        if (confirm(`Удалить ${this.selectedProducts.length} товаров?`)) {
          const deletions = this.selectedProducts.map(id =>
            this.http.delete(`${environment.production}/api/Entities/ProductInstance/${id}`).toPromise()
          );
          Promise.all(deletions).then(() => {
            this.showNotification(`${this.selectedProducts.length} товаров удалено`, 'success');
            this.selectedProducts = [];
            this.loadProducts();
          }).catch(error => {
            console.error('Ошибка массового удаления:', error);
            this.showNotification('Ошибка при удалении', 'error');
          });
        }
        break;
    }

    this.bulkAction = '';
  }

  // ==================== ПАГИНАЦИЯ ====================

  nextPage(): void {
    if (this.currentPage < this.totalPages - 1) {
      this.currentPage++;
      this.loadProducts();
    }
  }

  prevPage(): void {
    if (this.currentPage > 0) {
      this.currentPage--;
      this.loadProducts();
    }
  }

  goToPage(page: number | string): void {
    const pageNumber = typeof page === 'string' ? parseInt(page, 10) : page;
    if (pageNumber >= 0 && pageNumber < this.totalPages) {
      this.currentPage = pageNumber;
      this.loadProducts();
    }
  }

  generatePageNumbers(): (number | string)[] {
    const pages: (number | string)[] = [];
    const total = this.totalPages;
    const current = this.currentPage + 1;
    const delta = 2;

    if (total <= 7) {
      for (let i = 1; i <= total; i++) pages.push(i);
    } else {
      if (current > 4) {
        pages.push(1);
        pages.push('...');
      }
      for (let i = Math.max(2, current - delta); i <= Math.min(total - 1, current + delta); i++) {
        pages.push(i);
      }
      if (current < total - 3) {
        pages.push('...');
        pages.push(total);
      }
    }
    return pages;
  }

  // ==================== ВСПОМОГАТЕЛЬНЫЕ МЕТОДЫ ====================

  getProductCategories(product: ProductInstance): string {
    if (!product.productCategories?.length) return 'Без категории';
    return product.productCategories.map(cat => cat.name).join(', ');
  }

  getTotalStock(product: ProductInstance): number {
    if (!product.remains) return 0;
    return product.remains.reduce((sum, remain) => sum + remain.count, 0);
  }

  formatPrice(price: number): string {
    return new Intl.NumberFormat('ru-RU').format(price) + ' ₽';
  }

  formatDate(date: string): string {
    if (!date) return '';
    return new Date(date).toLocaleDateString('ru-RU');
  }

  showNotification(message: string, type: 'success' | 'error' | 'info' = 'info'): void {
    const container = document.getElementById('notification-stack');
    if (!container) return;

    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
      <div class="notification-content">${message}</div>
      <button class="notification-close">✕</button>
    `;

    container.appendChild(notification);

    const closeBtn = notification.querySelector('.notification-close');
    closeBtn?.addEventListener('click', () => {
      notification.classList.add('hide');
      setTimeout(() => notification.remove(), 300);
    });

    setTimeout(() => {
      notification.classList.add('hide');
      setTimeout(() => notification.remove(), 300);
    }, 3000);
  }

  // Экспорт данных
  exportToCSV(): void {
    const data = this.filteredProducts.map(product => ({
      'Артикул': product.article,
      'Название': product.fullName,
      'Цена': product.retailPrice,
      'Категории': this.getProductCategories(product),
      'Остатки': this.getTotalStock(product),
      'Статус': product.isDeleted ? 'Удален' : 'Активен'
    }));

    if (data.length === 0) {
      this.showNotification('Нет данных для экспорта', 'info');
      return;
    }

    const headers = Object.keys(data[0]).join(';');
    const rows = data.map(obj => Object.values(obj).map(val => `"${val}"`).join(';'));
    const csv = [headers, ...rows].join('\n');

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `products_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    this.showNotification('Экспорт завершен', 'success');
  }

  importFromCSV(): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv';
    input.onchange = (event: any) => {
      const file = event.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (e: any) => {
        const content = e.target.result;
        const lines = content.split('\n');
        const headers = lines[0].split(';');

        for (let i = 1; i < lines.length; i++) {
          if (!lines[i].trim()) continue;
          const values = lines[i].split(';');
          const product: any = {};
          headers.forEach((header: string, index: number) => {
            product[header.trim()] = values[index]?.replace(/"/g, '').trim();
          });

          // Создаем товар из CSV
          this.newProduct = {
            article: product['Артикул'] || '',
            shortName: product['Название']?.substring(0, 50) || '',
            fullName: product['Название'] || '',
            description: '',
            retailPrice: parseFloat(product['Цена']) || 0,
            retailPriceDest: parseFloat(product['Цена']) || 0,
            wholesalePrice: parseFloat(product['Цена']) * 0.8 || 0,
            wholesalePriceDest: parseFloat(product['Цена']) * 0.8 || 0,
            measurementUnitId: '',
            saleTypeId: '',
            productProperties: [],
            imageInstances: [],
            productCategories: [],
            productKeyNames: []
          };
          this.createProduct();
        }
      };
      reader.readAsText(file, 'UTF-8');
    };
    input.click();
  }

  // Получение иконки категории
  getCategoryIcon(categoryName: string): string {
    const icons: Record<string, string> = {
      'Электроника': '📱',
      'Одежда': '👕',
      'Обувь': '👟',
      'Аксессуары': '💍',
      'Дом': '🏠',
      'Спорт': '⚽',
      'Детям': '🧸'
    };
    return icons[categoryName] || '📦';
  }

  // Удаление изображения при редактировании
  deleteImage(imageId: string): void {
    if (!this.selectedProduct) return;

    this.imagesToDelete.push(imageId);

    // Удаляем из локального отображения
    if (this.selectedProduct.imageInstances) {
      this.selectedProduct.imageInstances = this.selectedProduct.imageInstances.filter(img => img.id !== imageId);
    }

    this.showNotification('Изображение будет удалено при сохранении', 'info');
  }

  // Также нужно обновить метод updateProduct для учета удаленных изображений:
  updateProduct(): void {
    if (!this.validateProduct(this.editProduct)) return;

    this.isLoading = true;

    const propertyIds: string[] = [];
    for (const prop of this.productProperties) {
      if (prop.key && prop.value) {
        // Здесь нужно создать свойства через API при необходимости
        propertyIds.push(prop.propertyId || '');
      }
    }

    // Получаем ID существующих изображений, которые не были удалены
    const existingImageIds = this.selectedProduct?.imageInstances
      ?.filter(img => !this.imagesToDelete.includes(img.id))
      .map(img => img.id) || [];

    const payload: UpdateProductDto = {
      id: this.editProduct.id,
      updaterId: this.editProduct.id,
      removeOldImages: this.imagesToDelete.length > 0,
      article: this.editProduct.article,
      shortName: this.editProduct.shortName,
      fullName: this.editProduct.fullName,
      description: this.editProduct.description,
      retailPrice: this.editProduct.retailPrice,
      retailPriceDest: this.editProduct.retailPriceDest,
      wholesalePrice: this.editProduct.wholesalePrice,
      wholesalePriceDest: this.editProduct.wholesalePriceDest,
      measurementUnitId: this.editProduct.measurementUnitId,
      saleTypeId: this.editProduct.saleTypeId,
      productProperties: propertyIds,
      imageInstances: [...existingImageIds, ...this.uploadedImages.filter(img => img.id && !img.file).map(img => img.id)],
      productCategories: this.selectedCategories,
      productKeyNames: this.selectedKeyNames
    };

    this.http.put<ApiResponse<ProductInstance>>(`${environment.production}/api/Entities/ProductInstance/${this.editProduct.id}`, payload)
      .pipe(finalize(() => this.isLoading = false))
      .subscribe({
        next: (response) => {
          // Если есть новые файлы для загрузки
          if (this.uploadedImages.some(img => img.file)) {
            this.uploadNewImages(this.editProduct.id);
          } else {
            this.showNotification('Товар обновлен', 'success');
            this.loadProducts();
            this.cancelEdit();
          }
        },
        error: (error) => {
          console.error('Ошибка обновления:', error);
          this.showNotification(error.error?.message || 'Ошибка обновления товара', 'error');
        }
      });
  }


  // Общее количество товаров
  get totalProductsCount(): number {
    return this.totalProducts;
  }

  // Количество выбранных товаров
  get selectedProductsCount(): number {
    return this.selectedProducts.length;
  }

  // Все ли товары выбраны
  get isAllProductsSelected(): boolean {
    return this.selectedProducts.length === this.filteredProducts.length && this.filteredProducts.length > 0;
  }

}