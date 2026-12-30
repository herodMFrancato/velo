export type CreditStatus = 'APROVADO' | 'REPROVADO' | 'EM_ANALISE';

export function calculateInstallment(principal: number): number {
  if (!Number.isFinite(principal) || principal < 0) {
    throw new RangeError('Principal must be a finite non-negative number.');
  }
  if (principal === 0) {
    return 0;
  }

  const monthlyRate = 0.02;
  const months = 12;
  const rateFactor = Math.pow(1 + monthlyRate, months);
  const installment = (principal * monthlyRate * rateFactor) / (rateFactor - 1);

  return Math.round(installment * 100) / 100;
}

export function resolveCreditStatus(
  score: number,
  downPayment: number,
  totalPrice: number
): CreditStatus {
  if (!Number.isFinite(score) || !Number.isFinite(downPayment) || totalPrice <= 0) {
    throw new RangeError('Score, down payment, and total price must be valid numbers.');
  }

  if (downPayment / totalPrice >= 0.5) {
    return 'APROVADO';
  }
  if (score > 700) {
    return 'APROVADO';
  }
  if (score >= 501) {
    return 'EM_ANALISE';
  }
  return 'REPROVADO';
}