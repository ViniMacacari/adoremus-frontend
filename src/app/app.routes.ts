import { Routes } from '@angular/router'

import { HomeComponent } from './pages/home/home.component'
import { LiturgicalCalendarComponent } from './pages/liturgical-calendar/liturgical-calendar.component'
import { PrayersComponent } from './pages/prayers/prayers.component'
import { LectioDivinaComponent } from './pages/lectio-divina/lectio-divina.component'
import { NewLectioComponent } from './pages/new-lectio/new-lectio.component'
import { MoreInfoComponent } from './pages/more-info/more-info.component'
import { NotFoundComponent } from './pages/not-found/not-found.component'
import { ExaminationConscienceComponent } from './pages/examination-conscience/examination-conscience.component'
import { MissalComponent } from './pages/missal/missal.component'
import { BlogComponent } from './pages/blog/blog.component'
import { NewBlogPostComponent } from './pages/new-blog-post/new-blog-post.component'
import { BlogPostComponent } from './pages/blog-post/blog-post.component'
import { ApiComponent } from './pages/api/api.component'
import { AboutComponent } from './pages/about/about.component'
import { DocsComponent } from './pages/docs/docs.component'
import { NewBreviaryComponent } from './pages/new-breviary/new-breviary.component'
import { BreviaryComponent } from './pages/breviary/breviary.component'
import { SaintComponent } from './pages/saint/saint.component'
import { SaintsComponent } from './pages/saints/saints.component'
import { ApiDocsComponent } from './pages/api-docs/api-docs.component'

export const routes: Routes = [
    { path: '', component: HomeComponent, data: { titulo: 'Adoremus', descricao: 'Liturgia diária, orações, Liturgia das Horas, missal, santos e artigos para viver a fé católica com profundidade, clareza e fidelidade.' } },
    { path: 'ano-liturgico', component: LiturgicalCalendarComponent, data: { titulo: 'Calendário Litúrgico', descricao: 'Calendário litúrgico do Brasil (CNBB): solenidades, festas, memórias, tempos litúrgicos e dias de preceito.' } },
    { path: 'oracoes', component: PrayersComponent, data: { titulo: 'Orações', descricao: 'As orações centrais da fé católica, em português e em latim.' } },
    { path: 'lectio-divina', component: LectioDivinaComponent, data: { titulo: 'Lectio Divina', descricao: 'Evangelho do dia com uma reflexão para ler, meditar, rezar e contemplar.' } },
    { path: 'nova-lectio', component: NewLectioComponent },
    { path: 'mais', component: MoreInfoComponent, data: { titulo: 'Mais opções', descricao: 'Terço, exame de consciência, missal, Liturgia das Horas, orações, santos e Lectio Divina.' } },
    { path: 'exame-de-consciencia', component: ExaminationConscienceComponent, data: { titulo: 'Exame de Consciência', descricao: 'Exame de consciência pelos dez mandamentos, para preparar a Confissão.' } },
    { path: 'missal', component: MissalComponent, data: { titulo: 'Missal Romano', descricao: 'O Ordinário da Missa no Rito Ordinário, em português e em latim.' } },
    { path: 'liturgia-das-horas', component: BreviaryComponent, data: { titulo: 'Liturgia das Horas', descricao: 'Ofício de Leituras, Laudes, Tércia, Sexta, Noa, Vésperas e Completas de cada dia, em português e em latim.' } },
    { path: 'blog', component: BlogComponent, data: { titulo: 'Blog', descricao: 'Reflexões e artigos que protegem a fé católica com base no Magistério, na Sagrada Tradição e nas Escrituras.' } },
    { path: 'documentos-magisteriais', component: DocsComponent },
    { path: 'blog/:slug', component: BlogPostComponent },
    { path: 'novo-post', component: NewBlogPostComponent },
    { path: 'novo-oficio', component: NewBreviaryComponent },
    { path: 'api', component: ApiComponent, data: { titulo: 'API', descricao: 'API pública e gratuita do Adoremus para integrar conteúdos católicos em aplicações e sites.' } },
    { path: 'api/documentacao', component: ApiDocsComponent, data: { titulo: 'Documentação da API', descricao: 'Todas as rotas da API pública do Adoremus, com parâmetros, exemplos e respostas.' } },
    { path: 'sobre', component: AboutComponent, data: { titulo: 'Sobre o Adoremus', descricao: 'O que é o Adoremus, por que foi criado e quem o mantém.' } },
    { path: 'santos', component: SaintsComponent, data: { titulo: 'Santos', descricao: 'Conheça a vida dos santos da Igreja Católica.' } },
    { path: 'santo/:id', component: SaintComponent },
    { path: '404', component: NotFoundComponent, data: { titulo: 'Página não encontrada', descricao: 'Esta página não existe ou está em manutenção.' } },
    { path: '**', redirectTo: '/404' }
]