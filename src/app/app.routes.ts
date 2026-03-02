import { Routes } from '@angular/router';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { LoginComponent } from './components/login/login.component';
import { RegisterComponent } from './components/register/register.component';
import { AddTransactionComponent } from './components/add-transaction/add-transaction.component';
import { TransactionsListComponent } from './components/transactions-list/transactions-list.component';
import { BudgetManagementComponent } from './components/budget-management/budget-management.component';
import { SettingsComponent } from './components/settings/settings.component';
import { AuthGuard } from './guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: 'login',
    component: LoginComponent
  },
  {
    path: 'register',
    component: RegisterComponent
  },
  {
    path: 'dashboard',
    component: DashboardComponent,
    canActivate: [AuthGuard]
  },
  {
    path: 'add',
    component: AddTransactionComponent,
    canActivate: [AuthGuard]
  },
  {
    path: 'transactions',
    component: TransactionsListComponent,
    canActivate: [AuthGuard]
  },
  {
    path: 'budget',
    component: BudgetManagementComponent,
    canActivate: [AuthGuard]
  },
  {
    path: 'settings',
    component: SettingsComponent,
    canActivate: [AuthGuard]
  }
];
