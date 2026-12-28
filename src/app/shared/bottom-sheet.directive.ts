import { Directive, ElementRef, EventEmitter, HostListener, Input, Output } from '@angular/core';

// Painel inferior que pode ser arrastado para baixo para mostrar o mapa.
// Só elementos marcados com `sheetHandle` iniciam o arraste; um toque neles abre/fecha o painel.
// Recolhido, só ficam visíveis os elementos marcados com `sheetPeek`.
@Directive({
  selector: '[appBottomSheet]',
  exportAs: 'bottomSheet',
  standalone: true,
})
export class BottomSheetDirective {
  // Altura (px) que continua visível com o painel recolhido
  @Input() peek = 76;
  @Output() collapsedChange = new EventEmitter<boolean>();

  collapsed = false;

  private offset = 0;
  private startY = 0;
  private startOffset = 0;
  private dragging = false;
  private moved = false;

  constructor(private element: ElementRef<HTMLElement>) {}

  private get maxOffset(): number {
    return Math.max(0, this.element.nativeElement.offsetHeight - this.peek);
  }

  @HostListener('pointerdown', ['$event'])
  onPointerDown(event: PointerEvent) {
    if (!(event.target as HTMLElement).closest('[sheetHandle]')) {
      return;
    }
    const sheet = this.element.nativeElement;
    this.dragging = true;
    this.moved = false;
    this.startY = event.clientY;
    this.startOffset = this.offset;
    sheet.setPointerCapture(event.pointerId);
    sheet.classList.add('sheet--dragging');
  }

  @HostListener('pointermove', ['$event'])
  onPointerMove(event: PointerEvent) {
    if (!this.dragging) {
      return;
    }
    const delta = event.clientY - this.startY;
    if (Math.abs(delta) > 4) {
      this.moved = true;
    }
    this.offset = Math.min(this.maxOffset, Math.max(0, this.startOffset + delta));
    this.apply();
  }

  @HostListener('pointerup')
  @HostListener('pointercancel')
  onPointerUp() {
    if (!this.dragging) {
      return;
    }
    this.dragging = false;
    this.element.nativeElement.classList.remove('sheet--dragging');
    // Toque sem arraste alterna; arraste decide pelo lado em que o painel foi solto
    this.setCollapsed(this.moved ? this.offset > this.maxOffset / 2 : !this.collapsed);
  }

  setCollapsed(collapsed: boolean) {
    const changed = collapsed !== this.collapsed;
    this.collapsed = collapsed;
    this.offset = collapsed ? this.maxOffset : 0;
    this.element.nativeElement.classList.toggle('sheet--collapsed', collapsed);
    this.apply();
    if (changed) {
      this.collapsedChange.emit(collapsed);
    }
  }

  private apply() {
    this.element.nativeElement.style.transform = this.offset ? `translateY(${this.offset}px)` : '';
  }
}
