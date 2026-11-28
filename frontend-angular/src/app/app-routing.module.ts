import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { adminGuard } from './admin.guard';
import { PanelComponent } from './panel.component';

const routes: Routes = [
  { path: 'login', component: PanelComponent },
  { path: 'panel', component: PanelComponent, canActivate: [adminGuard] },
  { path: '', redirectTo: 'panel', pathMatch: 'full' },
  { path: '**', redirectTo: 'panel' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule {}