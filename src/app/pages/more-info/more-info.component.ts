import { Component } from '@angular/core'
import { CommonModule } from '@angular/common'
import { RouterLink } from '@angular/router'

interface Option {
  title: string
  description: string
  icon?: string
  route?: string
  href?: string
}

@Component({
  selector: 'app-more-info',
  imports: [CommonModule, RouterLink],
  standalone: true,
  templateUrl: './more-info.component.html',
  styleUrl: './more-info.component.scss'
})
export class MoreInfoComponent {
  prayer: Option[] = [
    {
      title: 'Rezar o Terço',
      description: 'Contemple os mistérios de Cristo com Nossa Senhora.',
      icon: '/img/rosary.png',
      href: 'https://terco.adoremus.com.br'
    },
    {
      title: 'Exame de Consciência',
      description: 'Prepare-se bem para o sacramento da Confissão.',
      icon: '/img/conscience.png',
      route: '/exame-de-consciencia'
    },
    {
      title: 'Missal Rito Ordinário',
      description: 'Acompanhe as orações e as partes da Santa Missa.',
      icon: '/img/missal.png',
      route: '/missal'
    },
    {
      title: 'Liturgia das Horas',
      description: 'Santifique o dia com a oração oficial da Igreja.',
      icon: '/img/clock.png',
      route: '/liturgia-das-horas'
    },
    {
      title: 'Orações',
      description: 'As orações centrais da fé, em português e em latim.',
      icon: '/img/letter.png',
      route: '/oracoes'
    },
    {
      title: 'Santos',
      description: 'Conheça a vida dos santos e peça a sua intercessão.',
      icon: '/img/church.png',
      route: '/santos'
    },
    {
      title: 'Lectio Divina',
      description: 'Leia, medite e reze a Palavra de Deus de cada dia.',
      icon: '/img/bible.png',
      route: '/lectio-divina'
    }
  ]

  project: Option[] = [
    { title: 'Sobre o Adoremus', description: 'Conheça o propósito do projeto.', route: '/sobre' },
    { title: 'API', description: 'Use os dados litúrgicos no seu próprio projeto.', route: '/api' }
  ]
}
