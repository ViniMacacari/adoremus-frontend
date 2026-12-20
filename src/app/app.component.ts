import { Component } from '@angular/core'
import { ActivatedRoute, Router, RouterOutlet, NavigationEnd } from '@angular/router'
import { filter } from 'rxjs/operators'
import { MenuComponent } from "./components/menu/menu.component"
import { FooterComponent } from "./components/footer/footer.component"
import { ModalLoadingComponent } from "./components/modal-loading/modal-loading.component"
import { ModalComponent } from "./components/modal/modal.component"
import { SeoService } from './services/seo/seo.service'

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, MenuComponent, FooterComponent, ModalLoadingComponent, ModalComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  title = 'adoremus'
  showBackground: boolean = true

  private blockedRoutes = [
    '/sobre',
  ]

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private seo: SeoService
  ) {
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe((event: any) => {
        this.showBackground = !this.blockedRoutes.includes(event.urlAfterRedirects)
        this.atualizarSeo(event.urlAfterRedirects)
      })
  }

  // Título e descrição da página, a partir dos dados da rota.
  // Páginas com conteúdo próprio (artigo do blog, santo) definem os seus depois de carregar.
  private atualizarSeo(url: string): void {
    let rota = this.route.snapshot
    while (rota.firstChild) {
      rota = rota.firstChild
    }

    const titulo = rota.data['titulo']
    if (titulo) {
      this.seo.definir({ titulo, descricao: rota.data['descricao'] || '', caminho: url.split('?')[0] })
    }
  }
}
