export default {
  // Navigation
  nav: {
    overview: 'Overview',
    inventory: 'Inventory',
    orders: 'Orders',
    finance: 'Finance',
    demandForecast: 'Demand Forecast',
    restocking: 'Restocking',
    reports: 'Reports',
    companyName: 'Catalyst Components',
    subtitle: 'Inventory Management System'
  },

  // Dashboard
  dashboard: {
    title: 'Overview',
    kpi: {
      title: 'Key Performance Indicators',
      inventoryTurnover: 'Inventory Turnover Rate',
      ordersFulfilled: 'Orders Fulfilled',
      orderFillRate: 'Order Fill Rate',
      revenue: 'Revenue (Orders)',
      revenueYTD: 'Revenue (Orders) YTD',
      revenueMTD: 'Revenue (Orders) MTD',
      avgProcessingTime: 'Avg Processing Time (Days)',
      goal: 'Goal'
    },
    summary: {
      title: 'Summary'
    },
    orderHealth: {
      title: 'Order Health',
      totalOrders: 'Total Orders',
      revenue: 'Revenue',
      avgOrderValue: 'Avg Order Value',
      onTimeRate: 'On-Time Rate',
      avgFulfillmentDays: 'Avg Fulfillment (Days)',
      total: 'Total'
    },
    ordersByMonth: {
      title: 'Orders by Month'
    },
    inventoryValue: {
      title: 'Inventory Value by Category'
    },
    inventoryShortages: {
      title: 'Inventory Shortages',
      noShortages: 'No inventory shortages - all orders can be fulfilled!',
      noData: 'No inventory data for selected filters',
      orderId: 'Order ID',
      sku: 'SKU',
      itemName: 'Item Name',
      quantityNeeded: 'Quantity Needed',
      quantityAvailable: 'Quantity Available',
      shortage: 'Shortage',
      daysDelayed: 'Days Delayed',
      priority: 'Priority',
      unitsShort: 'units short',
      days: 'days',
      actions: 'Actions'
    },
    topProducts: {
      title: 'Top Products by Revenue',
      sku: 'SKU',
      product: 'Product',
      category: 'Category',
      warehouse: 'Warehouse',
      stockStatus: 'Stock Status',
      revenue: 'Revenue',
      unitsOrdered: 'Units Ordered',
      firstOrder: 'First Order',
      inStock: 'In Stock',
      lowStock: 'Low Stock'
    }
  },

  // Inventory
  inventory: {
    title: 'Inventory',
    description: 'Track and manage all inventory items',
    stockLevels: 'Stock Levels',
    skus: 'SKUs',
    searchPlaceholder: 'Search by item name...',
    clearSearch: 'Clear search',
    exportCsv: 'Export CSV',
    exportCsvEmpty: 'No rows to export',
    totalItems: 'Total Items',
    totalValue: 'Total Value',
    lowStockItems: 'Low Stock Items',
    warehouses: 'Warehouses',
    table: {
      sku: 'SKU',
      itemName: 'Item Name',
      name: 'Name',
      category: 'Category',
      warehouse: 'Warehouse',
      quantity: 'Quantity',
      quantityOnHand: 'Quantity on Hand',
      reorderPoint: 'Reorder Point',
      unitCost: 'Unit Cost',
      unitCostUsd: 'Unit Cost (USD)',
      unitPrice: 'Unit Price',
      totalValue: 'Total Value',
      totalValueUsd: 'Total Value (USD)',
      location: 'Location',
      status: 'Status'
    }
  },

  // Orders
  orders: {
    title: 'Orders',
    description: 'View and manage customer orders',
    allOrders: 'All Orders',
    submittedOrders: {
      title: 'Submitted Orders',
      submittedDate: 'Submitted',
      totalCost: 'Total Cost',
      leadTime: 'Lead Time',
      days: '{count} days',
      statusSubmitted: 'Submitted'
    },
    totalOrders: 'Total Orders',
    totalRevenue: 'Total Revenue',
    avgOrderValue: 'Avg Order Value',
    onTimeDelivery: 'On-Time Delivery',
    itemsCount: '{count} items',
    quantity: 'Qty',
    table: {
      orderNumber: 'Order Number',
      orderId: 'Order ID',
      orderDate: 'Order Date',
      date: 'Date',
      customer: 'Customer',
      category: 'Category',
      warehouse: 'Warehouse',
      items: 'Items',
      value: 'Value',
      totalValue: 'Total Value',
      status: 'Status',
      expectedDelivery: 'Expected Delivery',
      actualDelivery: 'Actual Delivery'
    }
  },

  // Restocking
  restocking: {
    title: 'Restocking',
    description: 'Build a restocking order from demand forecasts within a budget',
    budget: 'Budget',
    budgetHelp: 'Drag to set the maximum amount to spend. Items are funded in priority order.',
    budgetMax: 'Max: {amount}',
    itemsSelected: 'Items Selected',
    totalCost: 'Total Cost',
    budgetRemaining: 'Budget Remaining',
    longestLeadTime: 'Longest Lead Time',
    days: '{count} days',
    recommendations: 'Recommendations',
    noRecommendations: 'No items can be funded with the current budget.',
    placeOrder: 'Place Order',
    placingOrder: 'Placing order...',
    partial: 'partial',
    recommendedQty: 'recommended {count}',
    reasonNotFunded: 'Not funded: budget exhausted',
    reasonDecreasing: 'Not recommended: demand decreasing',
    reasonExcluded: 'Excluded from order',
    orderSuccess: 'Order {orderNumber} submitted',
    orderSuccessDetail: 'Lead time: {leadTime}. Expected delivery: {date}.',
    orderFailed: 'Failed to place order',
    loadFailed: 'Failed to load forecasts',
    table: {
      include: 'Include',
      sku: 'SKU',
      item: 'Item',
      trend: 'Trend',
      quantity: 'Quantity',
      unitCost: 'Unit Cost',
      lineTotal: 'Line Total',
      leadTime: 'Lead Time',
      note: 'Note'
    }
  },

  // Finance/Spending
  finance: {
    title: 'Finance Dashboard',
    description: 'Track revenue, costs, and financial performance',
    totalRevenue: 'Total Revenue',
    totalCosts: 'Total Costs',
    netProfit: 'Net Profit',
    avgOrderValue: 'Avg Order Value',
    fromOrders: 'From {count} orders',
    costBreakdown: 'Procurement + Operational + Labor + Overhead',
    margin: 'margin',
    perOrderRevenue: 'Per order revenue',
    revenueVsCosts: {
      title: 'Monthly Revenue vs Costs',
      revenue: 'Revenue',
      costs: 'Total Costs'
    },
    monthlyCostFlow: {
      title: 'Monthly Cost Flow',
      procurement: 'Procurement',
      operational: 'Operational',
      labor: 'Labor',
      overhead: 'Overhead'
    },
    categorySpending: {
      title: 'Spending by Category',
      ofTotal: 'of total'
    },
    transactions: {
      title: 'Recent Transactions',
      id: 'ID',
      description: 'Description',
      vendor: 'Vendor',
      date: 'Date',
      amount: 'Amount'
    }
  },

  // Demand Forecast
  demand: {
    title: 'Demand Forecast',
    description: 'Analyze demand trends and forecasts',
    increasingDemand: 'Increasing Demand',
    stableDemand: 'Stable Demand',
    decreasingDemand: 'Decreasing Demand',
    itemsCount: '{count} items',
    more: 'more...',
    demandForecasts: 'Demand Forecasts',
    table: {
      sku: 'SKU',
      itemName: 'Item Name',
      currentDemand: 'Current Demand',
      forecastedDemand: 'Forecasted Demand',
      change: 'Change',
      trend: 'Trend',
      period: 'Period'
    }
  },

  // Filters
  filters: {
    timePeriod: 'Time Period',
    location: 'Location',
    category: 'Category',
    orderStatus: 'Order Status',
    all: 'All',
    allMonths: 'All Months',
    resetAll: 'Reset all filters'
  },

  // Statuses
  status: {
    delivered: 'Delivered',
    shipped: 'Shipped',
    processing: 'Processing',
    backordered: 'Backordered',
    inStock: 'In Stock',
    lowStock: 'Low Stock',
    adequate: 'Adequate',
    outOfStock: 'Out of Stock',
    unknown: 'Unknown',
    completed: 'Completed',
    overdue: 'Overdue',
    dueSoon: 'Due Soon',
    upcoming: 'Upcoming'
  },

  // Trends
  trends: {
    increasing: 'increasing',
    stable: 'stable',
    decreasing: 'decreasing'
  },

  // Priority
  priority: {
    high: 'High',
    medium: 'Medium',
    low: 'Low'
  },

  // Categories
  categories: {
    circuitBoards: 'Circuit Boards',
    sensors: 'Sensors',
    actuators: 'Actuators',
    controllers: 'Controllers',
    powerSupplies: 'Power Supplies'
  },

  // Spending Categories
  spendingCategories: {
    rawMaterials: 'Raw Materials',
    components: 'Components',
    equipment: 'Equipment',
    consumables: 'Consumables'
  },

  // Warehouses
  warehouses: {
    sanFrancisco: 'San Francisco',
    london: 'London',
    tokyo: 'Tokyo'
  },

  // Months
  months: {
    jan: 'Jan',
    feb: 'Feb',
    mar: 'Mar',
    apr: 'Apr',
    may: 'May',
    jun: 'Jun',
    jul: 'Jul',
    aug: 'Aug',
    sep: 'Sep',
    oct: 'Oct',
    nov: 'Nov',
    dec: 'Dec',
    january: 'January',
    february: 'February',
    march: 'March',
    april: 'April',
    june: 'June',
    july: 'July',
    august: 'August',
    september: 'September',
    october: 'October',
    november: 'November',
    december: 'December'
  },

  // Profile Menu
  profile: {
    profileDetails: 'Profile Details',
    myTasks: 'My Tasks',
    logout: 'Logout'
  },

  // Profile Details Modal
  profileDetails: {
    title: 'Profile Details',
    email: 'Email',
    department: 'Department',
    location: 'Location',
    phone: 'Phone',
    joinDate: 'Join Date',
    employeeId: 'Employee ID',
    close: 'Close'
  },

  // Tasks Modal
  tasks: {
    title: 'My Tasks',
    taskTitle: 'Task Title',
    taskTitlePlaceholder: 'Enter task title...',
    priority: 'Priority',
    dueDate: 'Due Date',
    addTask: 'Add Task',
    deleteTask: 'Delete task',
    noTasks: 'No tasks yet. Add your first task above!'
  },

  // Language
  language: {
    english: 'English',
    japanese: 'Japanese',
    selectLanguage: 'Select Language'
  },

  theme: {
    toggle: 'Toggle dark mode',
    switchToDark: 'Switch to dark mode',
    switchToLight: 'Switch to light mode'
  },

  // Reports
  reports: {
    title: 'Performance Reports',
    description: 'View quarterly performance metrics and monthly trends',
    loading: 'Loading reports...',
    loadFailed: 'Failed to load reports',
    quarterLabel: 'Q{quarter}-{year}',
    monthLabel: '{month} {year}',
    notAvailable: 'N/A',
    noData: 'No orders match the current filters.',
    barLabel: '{month}: {revenue}',
    quarterly: {
      title: 'Quarterly Performance',
      quarter: 'Quarter',
      totalOrders: 'Total Orders',
      totalRevenue: 'Total Revenue',
      avgOrderValue: 'Avg Order Value',
      fulfillmentRate: 'Fulfillment Rate'
    },
    trend: {
      title: 'Monthly Revenue Trend'
    },
    mom: {
      title: 'Month-over-Month Analysis',
      month: 'Month',
      orders: 'Orders',
      revenue: 'Revenue',
      change: 'Change',
      growthRate: 'Growth Rate'
    },
    summary: {
      totalRevenue: 'Total Revenue (YTD)',
      avgMonthlyRevenue: 'Avg Monthly Revenue',
      totalOrders: 'Total Orders (YTD)',
      bestQuarter: 'Best Performing Quarter'
    }
  },

  // Purchase Orders
  purchaseOrder: {
    createPO: 'Create PO',
    viewPO: 'View PO',
    createTitle: 'Create Purchase Order',
    viewTitle: 'Purchase Order',
    item: 'Item',
    sku: 'SKU',
    supplierName: 'Supplier Name',
    supplierPlaceholder: 'Enter supplier name',
    quantity: 'Quantity',
    unitCost: 'Unit Cost',
    unitCostUsd: 'Unit Cost (USD)',
    totalCost: 'Total Cost',
    totalCostUsd: 'Total (USD)',
    expectedDelivery: 'Expected Delivery Date',
    notes: 'Notes (optional)',
    notesPlaceholder: 'Add any notes for this order',
    submit: 'Create Purchase Order',
    submitting: 'Submitting...',
    cancel: 'Cancel',
    close: 'Close',
    loading: 'Loading purchase order...',
    notFound: 'No purchase order exists for this item.',
    loadFailed: 'Failed to load purchase order',
    createFailed: 'Failed to create purchase order',
    alreadyExists: 'A purchase order already exists for this item.',
    poId: 'PO Number',
    status: 'Status',
    createdDate: 'Created',
    statusPending: 'Pending',
    validation: {
      supplierRequired: 'Supplier name is required.',
      quantityInvalid: 'Quantity must be a whole number greater than 0.',
      unitCostInvalid: 'Unit cost must be greater than 0.',
      dateRequired: 'Expected delivery date is required.',
      datePast: 'Expected delivery date cannot be in the past.'
    }
  },

  // Detail Modals
  modals: {
    backlog: {
      title: 'Inventory Shortage Details',
      priorityBadge: '{priority} Priority',
      shortageAmount: 'Shortage Amount',
      daysDelayed: 'Days Delayed',
      orderId: 'Order ID',
      itemSku: 'Item SKU',
      quantityNeeded: 'Quantity Needed',
      quantityAvailable: 'Quantity Available',
      expectedDate: 'Expected Date',
      status: 'Status'
    },
    cost: {
      title: '{month} Cost Breakdown',
      totalCosts: 'Total Costs',
      procurement: 'Procurement',
      operational: 'Operational',
      labor: 'Labor',
      overhead: 'Overhead',
      percentOfTotal: '{percent}% of total'
    },
    inventory: {
      title: 'Inventory Item Details',
      quantityOnHand: 'Quantity on Hand',
      stockLevel: 'Stock Level',
      vsReorderPoint: 'vs. reorder point',
      category: 'Category',
      location: 'Location',
      reorderPoint: 'Reorder Point',
      unitsRemaining: 'Units Remaining',
      unitCost: 'Unit Cost',
      totalValue: 'Total Value',
      warehouse: 'Warehouse',
      status: 'Status'
    },
    product: {
      title: 'Product Details',
      category: 'Category',
      warehouse: 'Warehouse',
      unitsOrdered: 'Units Ordered',
      totalRevenue: 'Total Revenue',
      currentStock: 'Current Stock',
      reorderPoint: 'Reorder Point',
      firstOrderDate: 'First Order Date',
      stockStatus: 'Stock Status'
    }
  },

  // Common
  common: {
    loading: 'Loading...',
    error: 'Error',
    noData: 'No data available',
    viewDetails: 'View Details',
    close: 'Close',
    save: 'Save',
    cancel: 'Cancel',
    search: 'Search',
    filter: 'Filter',
    export: 'Export',
    items: 'items',
    notAvailable: 'N/A',
    unitsCount: '{count} units',
    daysCount: '{count} days'
  }
}
