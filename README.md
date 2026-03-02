# ExpenSense - Expense Manager Application

ExpenSense is a comprehensive Angular application for managing personal finances. It provides functionality for tracking expenses and income, categorizing transactions, and managing monthly budgets with a visual dashboard.

## Features

### 1. **Dashboard**
- Real-time summary of income, expenses, and net balance
- Monthly budget status by category with visual progress bars
- Recent transactions display
- Month navigation to view different time periods
- Quick access buttons to add transactions and manage budgets

### 2. **Add Transactions**
- Easy-to-use form for adding expenses or income
- Multiple pre-defined categories for both expense and income types
- Date picker for transaction date
- Currency support with proper formatting
- Form validation and error handling

### 3. **Transaction Management**
- View all transactions in a sortable table format
- Filter by:
  - Month
  - Transaction type (Expense/Income)
  - Category
  - Search by description or category
- View summary totals (Income, Expenses, Net)
- Delete transactions with confirmation
- Responsive table design

### 4. **Budget Management**
- Set monthly budgets for each category
- Visual progress bars showing spending vs budget
- Real-time spent amount calculation
- Warning for over-budget categories
- Edit or delete budgets
- Total budget overview

## Project Structure

```
src/
├── app/
│   ├── components/
│   │   ├── dashboard/              # Main dashboard view
│   │   ├── add-transaction/        # Transaction form
│   │   ├── transactions-list/      # Transactions table view
│   │   ├── budget-management/      # Budget management view
│   │   └── navbar/                 # Navigation bar
│   ├── models/
│   │   ├── transaction.model.ts    # Transaction interfaces
│   │   └── budget.model.ts         # Budget interfaces
│   ├── services/
│   │   ├── transaction.service.ts  # Transaction management
│   │   └── budget.service.ts       # Budget management
│   ├── app.component.ts            # Root component
│   ├── app.routes.ts               # Route configuration
│   └── app.component.html
├── main.ts                         # Application bootstrap
├── index.html                      # HTML template
└── styles.scss                     # Global styles
```

## Installation

### Prerequisites
- Node.js (v18 or higher)
- npm (v9 or higher)
- Angular CLI (optional but recommended)

### Setup Steps

1. **Navigate to the project directory**
   ```bash
   cd ExpenSense
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the development server**
   ```bash
   npm start
   ```
   Or using Angular CLI:
   ```bash
   ng serve
   ```

4. **Open in browser**
   - Navigate to `http://localhost:4200/`
   - The application will automatically reload when you make changes

## Usage

### Adding a Transaction
1. Click the "+ Add Transaction" button on the Dashboard
2. Select transaction type (Expense or Income)
3. Choose a category
4. Enter the amount
5. Select the date
6. Add a description
7. Click "Add Transaction"

### Viewing Transactions
1. Go to "Transactions" from the navbar
2. Use filters to narrow down:
   - Select a month
   - Filter by type
   - Filter by category
   - Search by description
3. Click the delete button (🗑️) to remove a transaction

### Managing Budget
1. Go to "Budget" from the navbar
2. Select the month
3. Enter a category and budget amount
4. Click "Set Budget"
5. View all budgets with spending progress
6. Warning appears if you exceed the budget

### Dashboard Insights
1. View summary cards showing:
   - Total Income
   - Total Expenses
   - Net Balance
   - Total Budget
2. Check budget status by category
3. Review recent transactions
4. Navigate between months using Previous/Next buttons

## Data Storage

The application uses **LocalStorage** to persist data:
- Transactions are stored in `localStorage['transactions']`
- Budgets are stored in `localStorage['budgets']`

**Note:** Data is stored locally in the browser and will not sync across different browsers or devices.

## Technology Stack

- **Angular 17.3**: Modern web framework
- **TypeScript**: Type-safe programming language
- **RxJS**: Reactive programming library
- **SCSS**: Advanced CSS styling
- **LocalStorage API**: Client-side data persistence

## Key Components

### DashboardComponent
- Displays financial overview
- Shows monthly summary
- Lists recent transactions
- Displays budget status

### AddTransactionComponent
- Reactive form for transaction input
- Category selection based on type
- Date picker
- Form validation

### TransactionsListComponent
- Table view of all transactions
- Multiple filter options
- Search functionality
- Delete capability

### BudgetManagementComponent
- Set budget limits per category
- Visual progress indicators
- Budget summary
- Delete budget functionality

## Services

### TransactionService
- `getTransactions()`: Get all transactions
- `addTransaction()`: Add new transaction
- `updateTransaction()`: Update existing transaction
- `deleteTransaction()`: Remove transaction
- `getTransactionsByMonth()`: Filter by month
- `getExpensesByMonth()`: Get monthly expenses
- `getIncomeByMonth()`: Get monthly income
- `getExpensesByCategory()`: Get expenses by category

### BudgetService
- `getBudgets()`: Get all budgets
- `setBudget()`: Create or update budget
- `deleteBudget()`: Remove budget
- `getBudgetSummary()`: Get month summary

## Build for Production

```bash
npm run build
```

The build artifacts will be stored in the `dist/` directory.

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## Future Enhancements

- [ ] Data export (CSV, PDF)
- [ ] Monthly/yearly reports
- [ ] Budget notifications/alerts
- [ ] Multiple user accounts
- [ ] Cloud synchronization
- [ ] Advanced analytics and charts
- [ ] Recurring transactions
- [ ] Receipt image attachment
- [ ] Dark mode
- [ ] Multi-currency support

## License

This project is open source and available under the MIT License.

## Support

For issues or feature requests, please create an issue in the project repository.

## Author

Built with ❤️ for better expense management
