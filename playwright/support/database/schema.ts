import type { ColumnType, Generated } from 'kysely';

export type OrderStatus = 'APROVADO' | 'REPROVADO' | 'EM_ANALISE';

export type OrdersTable = {
  id: Generated<string>;
  order_number: string;
  color: string;
  wheel_type: string;
  optionals: string[] | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  customer_cpf: string;
  payment_method: string;
  total_price: ColumnType<string, number | string, number | string>;
  status: OrderStatus;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
};

export type Database = {
  orders: OrdersTable;
};

export type TestOrder = {
  order_number: string;
  status: OrderStatus;
  color: string;
  wheel_type: string;
  optionals?: string[];
  customer_name: string;
  customer_email: string;
  customer_phone?: string;
  customer_cpf?: string;
  payment_method?: 'avista' | 'financiamento';
  total_price?: number;
};