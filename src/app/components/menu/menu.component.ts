import { Component, HostListener, ElementRef } from '@angular/core'
import { RouterLink, RouterLinkActive } from '@angular/router'

@Component({
  selector: 'app-menu',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './menu.component.html',
  styleUrl: './menu.component.scss'
})
export class MenuComponent {
  aberto = false
  rolado = false

  links = [
    { texto: 'Início', rota: '/', exato: true },
    { texto: 'Calendário', rota: '/ano-liturgico', exato: false },
    { texto: 'Mais', rota: '/mais', exato: false },
    { texto: 'Blog', rota: '/blog', exato: false }
  ]

  constructor(private el: ElementRef) { }

  alternar(): void {
    this.aberto = !this.aberto
  }

  fechar(): void {
    this.aberto = false
  }

  @HostListener('window:scroll')
  aoRolar(): void {
    this.rolado = window.scrollY > 12
  }

  @HostListener('document:keydown.escape')
  aoApertarEsc(): void {
    this.fechar()
  }

  @HostListener('document:click', ['$event'])
  clickFora(event: Event): void {
    if (this.aberto && !this.el.nativeElement.contains(event.target as Node)) {
      this.fechar()
    }
  }
}
