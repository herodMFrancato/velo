export function generateOrderNumber(): string {
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

  const randomCode = Array.from({ length: 6 }, () =>
    characters[Math.floor(Math.random() * characters.length)]
  ).join('');

  return `VLO-${randomCode}`;
}