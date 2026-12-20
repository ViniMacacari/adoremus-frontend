import { Component } from '@angular/core'
import { RouterLink } from '@angular/router'

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss'
})
export class FooterComponent {
  colunas = [
    {
      titulo: 'Navegar',
      links: [
        { texto: 'Início', rota: '/' },
        { texto: 'Calendário Litúrgico', rota: '/ano-liturgico' },
        { texto: 'Santos', rota: '/santos' },
        { texto: 'Blog', rota: '/blog' },
        { texto: 'Mais', rota: '/mais' }
      ]
    },
    {
      titulo: 'Rezar',
      links: [
        { texto: 'Orações', rota: '/oracoes' },
        { texto: 'Lectio Divina', rota: '/lectio-divina' },
        { texto: 'Liturgia das Horas', rota: '/liturgia-das-horas' },
        { texto: 'Missal', rota: '/missal' },
        { texto: 'Exame de Consciência', rota: '/exame-de-consciencia' }
      ]
    },
    {
      titulo: 'Projeto',
      links: [
        { texto: 'Sobre o Adoremus', rota: '/sobre' },
        { texto: 'API', rota: '/api' }
      ]
    }
  ]
}
