import type { OrderDetails } from '../actions/orderLookupActions';
import { getDatabase } from './database';
import type { OrderStatus, TestOrder } from './schema';

export type SeedOrder = OrderDetails & {
  customer: OrderDetails['customer'] & {
    document?: string;
    phone?: string;
  };
  optionals?: string[];
  total_price?: number;
  customer_phone?: string;
  customer_cpf?: string;
  payment_method?: 'avista' | 'financiamento';
};

const exteriorColors: Record<string, string> = {
  'Glacier Blue': 'glacier-blue',
  'Lunar White': 'lunar-white',
  'Midnight Black': 'midnight-black',
};

export async function insertOrder(order: SeedOrder): Promise<void> {
  const database = getDatabase();
  const orderToInsert: TestOrder = {
    order_number: order.number,
    status: order.status as OrderStatus,
    color: exteriorColors[order.color] ?? order.color,
    wheel_type: order.wheels.replace(/ Wheels$/i, '').toLowerCase(),
    optionals: order.optionals ?? [],
    customer_name: order.customer.name,
    customer_email: order.customer.email,
    customer_phone: order.customer.phone ?? order.customer_phone ?? '(11) 99999-0000',
    customer_cpf: order.customer.document ?? order.customer_cpf ?? '000.000.000-00',
    payment_method:
      order.payment_method ??
      (order.payment === 'À Vista' ? 'avista' : 'financiamento'),
    total_price: order.total_price ?? 40000,
  };

  await database
    .insertInto('orders')
    .values(orderToInsert)
    .executeTakeFirstOrThrow();
}

export async function deleteOrderByNumber(orderNumber: string): Promise<void> {
  await getDatabase()
    .deleteFrom('orders')
    .where('order_number', '=', orderNumber)
    .execute();
}