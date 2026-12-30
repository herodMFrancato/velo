import { describe, expect, it } from 'vitest';
import { calculateInstallment, resolveCreditStatus } from './financing';

describe('calculateInstallment', () => {
  it('calculates 12 Price installments at 2% compound monthly interest', () => {
    expect(calculateInstallment(40000)).toBe(3782.38);
    expect(calculateInstallment(30000)).toBe(2836.79);
  });

  it('returns zero for a zero principal', () => {
    expect(calculateInstallment(0)).toBe(0);
  });

  it('rejects negative or non-finite principals', () => {
    expect(() => calculateInstallment(-1)).toThrow(RangeError);
    expect(() => calculateInstallment(Number.NaN)).toThrow(RangeError);
  });
});

describe('resolveCreditStatus', () => {
  it('approves scores above 700', () => {
    expect(resolveCreditStatus(701, 0, 40000)).toBe('APROVADO');
  });

  it('keeps scores 501 through 700 under analysis without the down-payment exception', () => {
    expect(resolveCreditStatus(501, 0, 40000)).toBe('EM_ANALISE');
    expect(resolveCreditStatus(700, 0, 40000)).toBe('EM_ANALISE');
  });

  it('rejects scores at or below 500 without the down-payment exception', () => {
    expect(resolveCreditStatus(500, 0, 40000)).toBe('REPROVADO');
  });

  it('approves a down payment of at least 50% regardless of score', () => {
    expect(resolveCreditStatus(700, 20000, 40000)).toBe('APROVADO');
    expect(resolveCreditStatus(300, 20000, 40000)).toBe('APROVADO');
    expect(resolveCreditStatus(300, 20001, 40000)).toBe('APROVADO');
  });

  it('does not apply the down-payment exception below 50%', () => {
    expect(resolveCreditStatus(500, 19999, 40000)).toBe('REPROVADO');
  });
});